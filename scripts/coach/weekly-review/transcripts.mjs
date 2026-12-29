import fs from "node:fs";
import path from "node:path";
import { formatDateInTimeZone } from "../shared.mjs";

const PLANK_AND_GO_TIMEZONE = "America/Denver";

const TRANSCRIPT_EXTENSIONS = new Set([".json", ".md", ".txt"]);
const DOCUMENTATION_FILE_NAMES = new Set(["readme.md", "readme.txt", "license.md", "changelog.md"]);

function isDocumentationFile(filePath) {
  return DOCUMENTATION_FILE_NAMES.has(path.basename(filePath).toLowerCase());
}

function looksLikeTranscriptText(text) {
  const speakerLines = String(text || "")
    .split(/\r?\n/)
    .filter((line) => /^([^:]{1,40}):\s+\S/.test(line.trim()));
  return speakerLines.length >= 2;
}

function isTranscriptCandidate(filePath) {
  if (isDocumentationFile(filePath)) return false;
  const extension = path.extname(filePath).toLowerCase();
  if (!TRANSCRIPT_EXTENSIONS.has(extension)) return false;
  if (extension === ".json") return true;

  const text = fs.readFileSync(filePath, "utf8");
  const { meta, body } = parseFrontMatter(text);
  if (meta.appointment_id || meta.rep_id || meta.appointment_at || meta.week) return true;
  return looksLikeTranscriptText(body);
}

function walkFiles(dirPath) {
  if (!fs.existsSync(dirPath)) {
    throw new Error(`Transcript folder not found: ${dirPath}`);
  }

  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath));
      continue;
    }
    if (isTranscriptCandidate(fullPath)) {
      files.push(fullPath);
    }
  }
  return files.sort();
}

function parseFrontMatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { meta: {}, body: text };
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const separator = line.indexOf(":");
    if (separator === -1) continue;
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (value === "true") meta[key] = true;
    else if (value === "false") meta[key] = false;
    else meta[key] = value;
  }
  return { meta, body: match[2] };
}

function utterancesFromText(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/^([^:]{1,40}):\s*(.+)$/);
      if (!match) {
        return { speaker_label: "unknown", speaker_side: "unknown", text: line };
      }
      const speaker = match[1].trim();
      const speakerSide = /rep|consultant|sales/i.test(speaker) ? "rep" : "homeowner";
      return {
        speaker_label: speaker,
        speaker_side: speakerSide,
        text: match[2].trim()
      };
    });
}

function inferSpeakerSide(utterance) {
  if (utterance.speaker_side) return utterance.speaker_side;
  const label = utterance.speaker_label || utterance.speaker || "";
  if (!label) return null;
  return /rep|consultant|sales/i.test(label) ? "rep" : "homeowner";
}

function normalizeUtterances(raw) {
  const source = Array.isArray(raw?.utterances)
    ? raw.utterances
    : Array.isArray(raw?.recording_transcript?.utterances)
      ? raw.recording_transcript.utterances
      : null;
  if (source) {
    return source.map((utterance) => ({
      speaker_label: utterance.speaker_label || utterance.speaker || null,
      speaker_side: inferSpeakerSide(utterance),
      start: utterance.start ?? null,
      end: utterance.end ?? null,
      text: utterance.text || ""
    }));
  }
  if (typeof raw?.transcript === "string") return utterancesFromText(raw.transcript);
  if (typeof raw === "string") return utterancesFromText(raw);
  return [];
}

function inferFromPath(filePath) {
  const parts = filePath.split(path.sep);
  const fileName = path.basename(filePath, path.extname(filePath));
  const parent = parts.at(-2) || "";
  return {
    appointment_id: fileName,
    rep_id: parent && parent !== "." ? parent : "unknown-rep"
  };
}

export function normalizeAppointment(raw, filePath) {
  const inferred = inferFromPath(filePath);
  const utterances = normalizeUtterances(raw);
  const appointment = {
    appointment_id: raw.appointment_id || raw.id || inferred.appointment_id,
    rep_id: raw.rep_id || inferred.rep_id,
    rep_name: raw.rep_name || raw.rep_id || inferred.rep_id,
    week: raw.week || null,
    appointment_at: raw.appointment_at || raw.date || null,
    homeowner_label: raw.homeowner_label || "Homeowner",
    city: raw.city || "",
    duration_minutes: Number(raw.duration_minutes || 0) || null,
    example_data: Boolean(raw.example_data),
    example_label: raw.example_label || raw.label || (raw.example_data ? "EXAMPLE DATA" : ""),
    source_path: filePath,
    recording_transcript: {
      summary_text: raw.summary_text || null,
      utterances
    }
  };

  if (!appointment.appointment_id) {
    throw new Error(`Transcript is missing appointment_id: ${filePath}`);
  }
  if (!utterances.length) {
    throw new Error(`Transcript has no utterances: ${filePath}`);
  }
  return appointment;
}

function loadJsonAppointment(filePath) {
  const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(`Transcript JSON must be an appointment object: ${filePath}`);
  }
  if (!raw.transcript && !Array.isArray(raw.utterances) && !raw.recording_transcript) {
    throw new Error(`JSON file is not an appointment transcript: ${filePath}`);
  }
  return normalizeAppointment(raw, filePath);
}

function loadTextAppointment(filePath) {
  const text = fs.readFileSync(filePath, "utf8");
  const { meta, body } = parseFrontMatter(text);
  return normalizeAppointment({ ...meta, transcript: body }, filePath);
}

export function loadAppointmentFile(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === ".json") return loadJsonAppointment(filePath);
  return loadTextAppointment(filePath);
}

export function appointmentDate(appointment) {
  if (!appointment.appointment_at) return null;
  const raw = String(appointment.appointment_at);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  const localOffsetDate = raw.match(/^(\d{4}-\d{2}-\d{2})T.*[+-]\d{2}:?\d{2}$/);
  if (localOffsetDate) return localOffsetDate[1];

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw.slice(0, 10);
  return formatDateInTimeZone(date, PLANK_AND_GO_TIMEZONE);
}

export function weekStartMonday(dateString) {
  const date = new Date(`${dateString}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid week date: ${dateString}`);
  }
  const day = date.getUTCDay();
  const offset = day === 0 ? -6 : 1 - day;
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function weekEndSunday(weekStart) {
  const date = new Date(`${weekStart}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 6);
  return date.toISOString().slice(0, 10);
}

export function appointmentInWeek(appointment, weekStart) {
  if (appointment.week) {
    return weekStartMonday(appointment.week) === weekStartMonday(weekStart);
  }
  const date = appointmentDate(appointment);
  if (!date) return true;
  const start = weekStartMonday(weekStart);
  const end = weekEndSunday(start);
  return date >= start && date <= end;
}

export function loadTranscriptFolder(folderPath, { week = null, repId = null } = {}) {
  const files = walkFiles(folderPath);
  const appointments = files.map((filePath) => loadAppointmentFile(filePath));
  const weekStart = week ? weekStartMonday(week) : null;

  return appointments
    .filter((appointment) => (repId ? appointment.rep_id === repId : true))
    .filter((appointment) => (weekStart ? appointmentInWeek(appointment, weekStart) : true))
    .sort((a, b) => String(a.appointment_at || "").localeCompare(String(b.appointment_at || "")));
}

export function groupAppointmentsByRep(appointments) {
  const groups = new Map();
  for (const appointment of appointments) {
    const key = appointment.rep_id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(appointment);
  }
  return groups;
}

export function appointmentTranscriptText(appointment, maxChars = 120000) {
  const fullText = (appointment.recording_transcript?.utterances || [])
    .map((utterance) => `${utterance.speaker_label || utterance.speaker_side || "unknown"}: ${utterance.text || ""}`)
    .join("\n");
  if (fullText.length <= maxChars) return fullText;

  const marker = "\n\n[... middle of long appointment omitted; opening and close retained ...]\n\n";
  const available = Math.max(0, maxChars - marker.length);
  const headChars = Math.floor(available * 0.55);
  const tailChars = available - headChars;
  return `${fullText.slice(0, headChars)}${marker}${fullText.slice(-tailChars)}`;
}

export function appointmentLines(appointment) {
  return (appointment.recording_transcript?.utterances || []).map((utterance) => ({
    speaker: utterance.speaker_label || utterance.speaker_side || "unknown",
    speaker_side: utterance.speaker_side || "unknown",
    text: utterance.text || "",
    line: `${utterance.speaker_label || utterance.speaker_side || "unknown"}: ${utterance.text || ""}`
  }));
}
