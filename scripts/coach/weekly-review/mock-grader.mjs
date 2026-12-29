import { average, clampScore } from "../shared.mjs";
import {
  IN_HOME_DRILLS,
  IN_HOME_RUBRIC_KEYS,
  IN_HOME_THEMES,
  labelForDimension
} from "./rubric.mjs";
import { appointmentLines, appointmentTranscriptText } from "./transcripts.mjs";

const DIMENSION_SIGNALS = {
  rapport: [
    /thanks for having me/i,
    /good to meet/i,
    /how('?s| is) the (house|home|family)/i,
    /beautiful (home|house|kitchen)/i
  ],
  needs_discovery: [
    /which rooms/i,
    /what('?s| is) not working/i,
    /who uses/i,
    /timeline|when do you/i,
    /budget/i,
    /who (else )?decides|who decides/i,
    /moisture|subfloor/i,
    /pets?|dogs?|kids?/i
  ],
  product_education: [
    /because you (said|mentioned)/i,
    /luxury vinyl|lvp|rigid[- ]core|waterproof/i,
    /hardwood|engineered/i,
    /wear layer|warranty/i,
    /this option/i
  ],
  measure_quote_walkthrough: [
    /i('ll| will) measure|let's measure|measure with you|measure together/i,
    /square (foot|feet|footage)/i,
    /transition/i,
    /line item/i,
    /\bquote\b/i
  ],
  objection_handling: [
    /i hear you/i,
    /what would need to be true/i,
    /fair concern/i
  ],
  close_next_step: [
    /install date/i,
    /deposit/i,
    /hold (thursday|friday|monday|tuesday|wednesday|saturday)/i,
    /can we (book|schedule|hold)/i,
    /next step/i
  ]
};

const OBJECTION_MOMENTS = [
  /talk to (my )?(husband|wife|spouse|partner)/i,
  /think about it/i,
  /cheaper|other bid|another bid/i,
  /\bprice\b/i
];

const MISS_SIGNALS = {
  rapport: [/i'll just start/i, /let's look at samples/i, /^hi\.?$/i, /hey, i'm/i],
  needs_discovery: [/i already know/i, /most .+ homes need/i, /samples are easier/i],
  product_education: [/we have a sale/i, /popular gray/i, /hardwood is what most people want/i, /usually\./i],
  measure_quote_walkthrough: [/estimate from/i, /ballpark/i, /price is usually/i, /i'll write a quote tonight/i],
  objection_handling: [/we're better/i, /you should just do it/i, /think about it and call me/i, /sale ends/i],
  close_next_step: [/email something later/i, /follow up sometime/i, /have a good night/i, /\bbye\b/i]
};

function countMatches(text, patterns) {
  return patterns.reduce((count, pattern) => count + (pattern.test(text) ? 1 : 0), 0);
}

function scoreDimension(text, key) {
  const hits = countMatches(text, DIMENSION_SIGNALS[key]);
  const misses = countMatches(text, MISS_SIGNALS[key] || []);
  const questionBonus = key === "needs_discovery" ? Math.min(2, (text.match(/\?/g) || []).length / 4) : 0;
  return clampScore(3 + hits + questionBonus - misses);
}

function preferredLines(lines) {
  return [
    ...lines.filter((line) => line.speaker_side === "rep"),
    ...lines.filter((line) => line.speaker_side !== "rep")
  ];
}

function findQuote(lines, patterns, fallback = "") {
  for (const line of preferredLines(lines)) {
    if (patterns.some((pattern) => pattern.test(line.text) || pattern.test(line.line))) {
      return line.line;
    }
  }
  return fallback;
}

function findMissQuote(lines, key, fallback) {
  const missQuote = findQuote(lines, MISS_SIGNALS[key] || []);
  if (missQuote) return missQuote;
  if (key === "close_next_step") {
    return [...lines].reverse().find((line) => line.speaker_side === "rep")?.line || fallback;
  }
  if (key === "rapport") {
    return lines.find((line) => line.speaker_side === "rep")?.line || fallback;
  }
  if (key === "objection_handling") {
    const objectionQuote = findQuote(lines, OBJECTION_MOMENTS);
    if (objectionQuote) return objectionQuote;
  }
  return findQuote(lines, DIMENSION_SIGNALS[key], fallback);
}

function rankedDimensions(scores, direction) {
  return [...IN_HOME_RUBRIC_KEYS].sort((a, b) => {
    const delta = direction === "high" ? scores[b] - scores[a] : scores[a] - scores[b];
    return delta || IN_HOME_RUBRIC_KEYS.indexOf(a) - IN_HOME_RUBRIC_KEYS.indexOf(b);
  });
}

export function gradeAppointmentMock(appointment, companyContext) {
  const text = appointmentTranscriptText(appointment);
  const lines = appointmentLines(appointment);
  const scores = Object.fromEntries(
    IN_HOME_RUBRIC_KEYS.map((key) => [key, scoreDimension(text, key)])
  );
  const strongest = rankedDimensions(scores, "high").slice(0, 3);
  const weakest = rankedDimensions(scores, "low").slice(0, 3);
  const fallbackQuote = lines.find((line) => line.speaker_side === "rep")?.line || lines[0]?.line || "";

  return {
    grader_provider: "mock",
    appointment_id: appointment.appointment_id,
    rep_id: appointment.rep_id,
    rep_name: appointment.rep_name,
    appointment_at: appointment.appointment_at,
    homeowner_label: appointment.homeowner_label,
    city: appointment.city,
    example_data: Boolean(appointment.example_data),
    example_label: appointment.example_label || "",
    company_id: companyContext.id,
    company_name: companyContext.companyName,
    company_context_source: companyContext.source,
    scores,
    overall_score: Math.round((average(Object.values(scores)) || 0) * 10) / 10,
    strengths: strongest.map((dimension) => ({
      dimension,
      summary: `${labelForDimension(dimension)} was a relative strength, shown by a specific in-home moment.`,
      quote: findQuote(lines, DIMENSION_SIGNALS[dimension], fallbackQuote)
    })),
    fixes: weakest.map((dimension) => ({
      dimension,
      summary: IN_HOME_THEMES[dimension],
      quote: findMissQuote(lines, dimension, fallbackQuote),
      better_language: IN_HOME_DRILLS[dimension]
    })),
    practice_drill: IN_HOME_DRILLS[weakest[0]],
    evidence_summary: {
      concise_appointment_readout: `${appointment.rep_name} in-home visit${appointment.city ? ` in ${appointment.city}` : ""} scored ${Math.round((average(Object.values(scores)) || 0) * 10) / 10}/10.`
    }
  };
}
