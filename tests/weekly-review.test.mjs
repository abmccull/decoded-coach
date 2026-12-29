import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { loadCompanyContext } from "../scripts/coach/weekly-review/company-context.mjs";
import { gradeAppointment } from "../scripts/coach/weekly-review/grade-appointment.mjs";
import { IN_HOME_RUBRIC_KEYS } from "../scripts/coach/weekly-review/rubric.mjs";
import { renderWeeklyReportHtml, renderWeeklyReportMarkdown } from "../scripts/coach/weekly-review/render.mjs";
import { loadTranscriptFolder } from "../scripts/coach/weekly-review/transcripts.mjs";
import { buildWeeklyRepReport } from "../scripts/coach/weekly-review/weekly-report.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SAMPLE_WEEK = path.join(ROOT, "data", "examples", "plank-and-go", "weekly-review", "week-of-2026-12-14");
const SAMPLE_PREVIOUS = path.join(ROOT, "data", "examples", "plank-and-go", "weekly-review", "week-of-2026-12-07");
const tempDirs = [];

function makeTempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "plank-weekly-review-"));
  tempDirs.push(dir);
  return dir;
}

after(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("sample transcripts are labeled as example data", () => {
  const appointments = loadTranscriptFolder(SAMPLE_WEEK, { week: "2026-12-14" });
  assert.equal(appointments.length, 6);
  for (const appointment of appointments) {
    assert.equal(appointment.example_data, true);
    assert.match(appointment.example_label, /EXAMPLE DATA/);
  }
});

test("company context uses fallback when plank-and-go.json is absent", () => {
  const context = loadCompanyContext({
    root: ROOT,
    profilePath: path.join("config", "companies", "does-not-exist-plank-and-go.json")
  });
  assert.equal(context.profilePresent, false);
  assert.equal(context.source, "fallback");
  assert.equal(context.companyName, "Plank & Go");
});

test("company context loads config/companies/plank-and-go.json when present", () => {
  const dir = makeTempDir();
  const profilePath = path.join(dir, "plank-and-go.json");
  fs.writeFileSync(
    profilePath,
    JSON.stringify({
      id: "plank-and-go",
      companyName: "Plank & Go",
      salesMotion: { primaryChannel: "Utah in-home consultations" },
      offers: [{ name: "Waterproof LVP" }],
      qualification: { discoveryQuestions: ["Which rooms are failing?"] },
      objections: [{ objection: "Need to talk to a spouse" }]
    })
  );

  const context = loadCompanyContext({ root: dir, profilePath });
  assert.equal(context.profilePresent, true);
  assert.equal(context.source, "profile");
  assert.equal(context.salesMotion.primaryChannel, "Utah in-home consultations");
  assert.deepEqual(context.offers, ["Waterproof LVP"]);
});

test("mock grader scores every in-home dimension and quotes transcript moments", async () => {
  const [appointment] = loadTranscriptFolder(SAMPLE_WEEK, { week: "2026-12-14", repId: "jordan-hale" });
  const scorecard = await gradeAppointment(appointment, {
    provider: "mock",
    companyContext: loadCompanyContext({ root: ROOT })
  });

  for (const key of IN_HOME_RUBRIC_KEYS) {
    assert.equal(Number.isFinite(scorecard.scores[key]), true);
    assert.ok(scorecard.scores[key] >= 1 && scorecard.scores[key] <= 10);
  }
  assert.equal(scorecard.grader_provider, "mock");
  assert.ok(scorecard.strengths[0].quote.length > 0);
  assert.ok(scorecard.fixes[0].quote.length > 0);
  assert.match(scorecard.strengths.find((item) => item.dimension === "needs_discovery")?.quote || "", /who uses the main floor/i);
  assert.match(scorecard.strengths.find((item) => item.dimension === "measure_quote_walkthrough")?.quote || "", /square feet/i);
  assert.match(appointment.recording_transcript.utterances.map((item) => item.text).join(" "), /thanks for having me/i);
});

test("stronger sample rep scores above weaker sample rep", async () => {
  const context = loadCompanyContext({ root: ROOT });
  const jordan = loadTranscriptFolder(SAMPLE_WEEK, { week: "2026-12-14", repId: "jordan-hale" });
  const sam = loadTranscriptFolder(SAMPLE_WEEK, { week: "2026-12-14", repId: "sam-rivera" });
  const jordanScores = [];
  const samScores = [];
  for (const appointment of jordan) {
    jordanScores.push((await gradeAppointment(appointment, { provider: "mock", companyContext: context })).overall_score);
  }
  for (const appointment of sam) {
    samScores.push((await gradeAppointment(appointment, { provider: "mock", companyContext: context })).overall_score);
  }
  const avg = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
  assert.ok(avg(jordanScores) > avg(samScores));
});

test("weekly report includes trend, strengths, quoted fixes, and one drill", async () => {
  const context = loadCompanyContext({ root: ROOT });
  const appointments = loadTranscriptFolder(SAMPLE_WEEK, { week: "2026-12-14", repId: "sam-rivera" });
  const previous = loadTranscriptFolder(SAMPLE_PREVIOUS, { week: "2026-12-07", repId: "jordan-hale" });
  const scorecards = [];
  for (const appointment of appointments) {
    scorecards.push(await gradeAppointment(appointment, { provider: "mock", companyContext: context }));
  }
  const previousScorecards = [];
  for (const appointment of previous) {
    previousScorecards.push(await gradeAppointment(appointment, { provider: "mock", companyContext: context }));
  }

  const report = buildWeeklyRepReport({
    repId: "sam-rivera",
    repName: "Sam Rivera",
    weekStart: "2026-12-14",
    weekEnd: "2026-12-20",
    scorecards,
    companyContext: context,
    previousScorecards
  });

  assert.equal(report.draft, true);
  assert.equal(report.sent, false);
  assert.equal(report.top_strengths.length, 3);
  assert.equal(report.top_fixes.length, 3);
  assert.ok(report.top_fixes.every((item) => item.quote));
  assert.match(
    report.top_fixes.find((item) => item.dimension === "close_next_step")?.quote || report.top_fixes[0].quote,
    /email something later|follow up sometime|PDF|Bye/i
  );
  assert.ok(report.next_week_drill.length > 20);
  assert.equal(report.scores_trend.appointments.length, 3);

  const markdown = renderWeeklyReportMarkdown(report);
  const html = renderWeeklyReportHtml(report);
  for (const output of [markdown, html]) {
    assert.match(output, /DRAFT/);
    assert.match(output, /never sent/);
    assert.match(output, /Scores trend/);
    assert.match(output, /Top 3 strengths/);
    assert.match(output, /Top 3 fixes/);
    assert.match(output, /Drill for next week/);
    assert.match(output, /EXAMPLE DATA/);
  }
});

test("CLI writes local markdown and html drafts and does not send them", () => {
  const outDir = makeTempDir();
  const result = spawnSync(
    process.execPath,
    [
      "scripts/coach/weekly-review/run.mjs",
      "--input",
      SAMPLE_WEEK,
      "--week",
      "2026-12-16",
      "--provider",
      "mock",
      "--out-dir",
      outDir,
      "--previous",
      SAMPLE_PREVIOUS
    ],
    { cwd: ROOT, encoding: "utf8" }
  );

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.ok, true);
  assert.equal(payload.draft, true);
  assert.equal(payload.sent, false);
  assert.equal(payload.reports.length, 2);

  const jordanMarkdown = fs.readFileSync(path.join(outDir, "2026-12-14", "jordan-hale", "draft.md"), "utf8");
  const samHtml = fs.readFileSync(path.join(outDir, "2026-12-14", "sam-rivera", "draft.html"), "utf8");
  assert.match(jordanMarkdown, /Jordan Hale/);
  assert.match(jordanMarkdown, /Quoted moment/);
  assert.match(samHtml, /Sam Rivera/);
  assert.match(samHtml, /DRAFT/);
  assert.doesNotMatch(result.stdout, /slack|email sent|posted/i);
});
