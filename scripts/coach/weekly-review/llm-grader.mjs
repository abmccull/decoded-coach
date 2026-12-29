import fs from "node:fs";
import path from "node:path";
import { ROOT, average } from "../shared.mjs";
import { IN_HOME_RUBRIC_KEYS } from "./rubric.mjs";
import { appointmentTranscriptText } from "./transcripts.mjs";

function readPrompt() {
  return fs.readFileSync(path.join(ROOT, "prompts", "grading", "in-home-appointment-scorecard.md"), "utf8");
}

function extractChatContent(response) {
  const content = response.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part?.type === "text" && typeof part.text === "string") return part.text;
        return "";
      })
      .join("\n");
  }
  return "";
}

function extractOutputText(response) {
  if (typeof response.output_text === "string") return response.output_text;
  const text = [];
  for (const item of response.output || []) {
    for (const content of item.content || []) {
      if (content.type === "output_text" && typeof content.text === "string") text.push(content.text);
    }
  }
  return text.join("\n");
}

export function validateInHomeScorecard(scorecard, appointment, providerName) {
  for (const key of IN_HOME_RUBRIC_KEYS) {
    const score = scorecard.scores?.[key];
    if (!Number.isFinite(score) || score < 1 || score > 10) {
      throw new Error(`${providerName} grader returned invalid ${key} score for appointment ${appointment.appointment_id}`);
    }
  }

  if (!Array.isArray(scorecard.strengths) || !Array.isArray(scorecard.fixes)) {
    throw new Error(`${providerName} grader returned incomplete strengths or fixes for ${appointment.appointment_id}`);
  }

  const distinctQuoted = (items) => {
    const dimensions = new Set();
    for (const item of items) {
      if (item?.dimension && String(item.quote || "").trim()) dimensions.add(item.dimension);
    }
    return dimensions.size;
  };
  if (distinctQuoted(scorecard.strengths) < 3 || distinctQuoted(scorecard.fixes) < 3) {
    throw new Error(`${providerName} grader must return three distinct quoted strengths and three distinct quoted fixes for ${appointment.appointment_id}`);
  }

  scorecard.grader_provider = providerName;
  scorecard.appointment_id = scorecard.appointment_id || appointment.appointment_id;
  scorecard.rep_id = scorecard.rep_id || appointment.rep_id;
  scorecard.rep_name = scorecard.rep_name || appointment.rep_name;
  scorecard.appointment_at = scorecard.appointment_at || appointment.appointment_at;
  scorecard.homeowner_label = scorecard.homeowner_label || appointment.homeowner_label;
  scorecard.city = scorecard.city || appointment.city;
  scorecard.example_data = Boolean(appointment.example_data);
  scorecard.example_label = appointment.example_label || "";
  scorecard.overall_score = Math.round((average(Object.values(scorecard.scores)) || 0) * 10) / 10;
  return scorecard;
}

function groundingPayload(appointment, companyContext) {
  return [
    readPrompt(),
    "# Company Context",
    JSON.stringify(
      {
        id: companyContext.id,
        companyName: companyContext.companyName,
        source: companyContext.source,
        profilePath: companyContext.profilePath,
        salesMotion: companyContext.salesMotion,
        offers: companyContext.offers,
        discoveryFocus: companyContext.discoveryFocus,
        objections: companyContext.objections
      },
      null,
      2
    ),
    "# Appointment Metadata",
    JSON.stringify(
      {
        appointment_id: appointment.appointment_id,
        rep_id: appointment.rep_id,
        rep_name: appointment.rep_name,
        appointment_at: appointment.appointment_at,
        homeowner_label: appointment.homeowner_label,
        city: appointment.city,
        example_data: appointment.example_data
      },
      null,
      2
    ),
    "# Transcript",
    appointmentTranscriptText(appointment)
  ].join("\n\n");
}

export async function gradeAppointmentOpenAi(appointment, companyContext) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is required for OpenAI grading. Use --provider mock for local runs.");
  }

  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      input: [
        {
          role: "system",
          content: [{ type: "input_text", text: "Grade the in-home appointment and return only JSON." }]
        },
        {
          role: "user",
          content: [{ type: "input_text", text: groundingPayload(appointment, companyContext) }]
        }
      ]
    })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`OpenAI in-home grader request failed (${response.status}): ${body.slice(0, 1000)}`);
  }

  const payload = await response.json();
  const outputText = extractOutputText(payload);
  if (!outputText) throw new Error(`OpenAI grader returned no output text for ${appointment.appointment_id}`);
  return validateInHomeScorecard(JSON.parse(outputText), appointment, "openai");
}

export async function gradeAppointmentOpenRouter(appointment, companyContext) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is required for OpenRouter grading. Use --provider mock for local runs.");
  }

  const model = process.env.OPENROUTER_MODEL || "anthropic/claude-sonnet-4.5";
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: "Grade the in-home appointment and return only JSON." },
        { role: "user", content: groundingPayload(appointment, companyContext) }
      ],
      temperature: 0.1
    })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`OpenRouter in-home grader request failed (${response.status}): ${body.slice(0, 1000)}`);
  }

  const payload = await response.json();
  const outputText = extractChatContent(payload);
  if (!outputText) throw new Error(`OpenRouter grader returned no output text for ${appointment.appointment_id}`);
  return validateInHomeScorecard(JSON.parse(outputText), appointment, "openrouter");
}
