#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ROOT,
  ensureDir,
  loadLocalEnv,
  sanitizeFileName,
  writeJson
} from "../shared.mjs";
import { loadCompanyContext } from "./company-context.mjs";
import { gradeAppointment } from "./grade-appointment.mjs";
import { renderWeeklyReportHtml, renderWeeklyReportMarkdown } from "./render.mjs";
import {
  groupAppointmentsByRep,
  loadTranscriptFolder,
  weekEndSunday,
  weekStartMonday
} from "./transcripts.mjs";
import { buildWeeklyRepReport } from "./weekly-report.mjs";

function parseArgs(argv) {
  const args = {
    input: null,
    week: null,
    rep: null,
    provider: "mock",
    outDir: path.join(ROOT, "reports", "weekly", "plank-and-go"),
    previous: null,
    profile: null
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = argv[index + 1];
    switch (arg) {
      case "--input":
        args.input = next;
        index += 1;
        break;
      case "--week":
        args.week = next;
        index += 1;
        break;
      case "--rep":
        args.rep = next;
        index += 1;
        break;
      case "--provider":
        args.provider = next;
        index += 1;
        break;
      case "--out-dir":
        args.outDir = next;
        index += 1;
        break;
      case "--previous":
        args.previous = next;
        index += 1;
        break;
      case "--profile":
        args.profile = next;
        index += 1;
        break;
      case "--help":
        args.help = true;
        break;
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return args;
}

function printHelp() {
  console.log(`Weekly Plank & Go rep call review (local drafts only)

Usage:
  node scripts/coach/weekly-review/run.mjs --input <transcript-folder> --week YYYY-MM-DD [--rep <rep-id>] [--provider mock]

Options:
  --input       Folder of appointment transcripts (.json, .md, .txt)
  --week        Any date in the target week; normalized to Monday
  --rep         Optional rep id filter
  --provider    mock (default), openai, or openrouter
  --out-dir     Local draft output directory
  --previous    Optional previous-week transcript folder for trend comparison
  --profile     Optional company profile path (defaults to config/companies/plank-and-go.json)

Reports are drafts saved locally. This command never sends Slack, email, or CRM updates.`);
}

function writeDraft(filePath, contents) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, contents, "utf8");
}

async function gradeBatch(appointments, { provider, companyContext }) {
  const scorecards = [];
  for (const appointment of appointments) {
    scorecards.push(await gradeAppointment(appointment, { provider, companyContext }));
  }
  return scorecards;
}

async function main() {
  loadLocalEnv();
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }
  if (!args.input) throw new Error("Pass --input with a folder of transcripts.");
  if (!args.week) throw new Error("Pass --week with a date in the target week.");

  const weekStart = weekStartMonday(args.week);
  const weekEnd = weekEndSunday(weekStart);
  const companyContext = loadCompanyContext({
    root: ROOT,
    profilePath: args.profile || undefined
  });
  const appointments = loadTranscriptFolder(path.resolve(args.input), {
    week: weekStart,
    repId: args.rep
  });
  if (!appointments.length) {
    throw new Error(`No transcripts found in ${args.input} for week ${weekStart}${args.rep ? ` and rep ${args.rep}` : ""}.`);
  }

  const previousAppointments = args.previous
    ? loadTranscriptFolder(path.resolve(args.previous), { repId: args.rep })
    : [];

  const grouped = groupAppointmentsByRep(appointments);
  const previousGrouped = groupAppointmentsByRep(previousAppointments);
  const written = [];

  for (const [repId, repAppointments] of grouped.entries()) {
    const scorecards = await gradeBatch(repAppointments, {
      provider: args.provider,
      companyContext
    });
    const previousScorecards = previousGrouped.has(repId)
      ? await gradeBatch(previousGrouped.get(repId), { provider: args.provider, companyContext })
      : [];
    const report = buildWeeklyRepReport({
      repId,
      repName: repAppointments[0].rep_name,
      weekStart,
      weekEnd,
      scorecards,
      companyContext,
      previousScorecards
    });

    const repDir = path.join(args.outDir, weekStart, sanitizeFileName(repId));
    const markdownPath = path.join(repDir, "draft.md");
    const htmlPath = path.join(repDir, "draft.html");
    const jsonPath = path.join(repDir, "draft.json");
    writeDraft(markdownPath, renderWeeklyReportMarkdown(report));
    writeDraft(htmlPath, renderWeeklyReportHtml(report));
    writeJson(jsonPath, report);
    written.push({
      rep_id: repId,
      markdown: path.relative(ROOT, markdownPath),
      html: path.relative(ROOT, htmlPath),
      json: path.relative(ROOT, jsonPath)
    });
  }

  console.log(JSON.stringify({
    ok: true,
    draft: true,
    sent: false,
    provider: args.provider,
    week_start: weekStart,
    week_end: weekEnd,
    company_context_source: companyContext.source,
    company_profile_present: companyContext.profilePresent,
    reports: written
  }, null, 2));
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

export { main, parseArgs };
