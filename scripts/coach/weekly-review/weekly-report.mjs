import { average } from "../shared.mjs";
import {
  IN_HOME_DRILLS,
  IN_HOME_RUBRIC_KEYS,
  IN_HOME_THEMES,
  labelForDimension
} from "./rubric.mjs";

function round1(value) {
  return Math.round((value || 0) * 10) / 10;
}

function dimensionAverages(scorecards) {
  return Object.fromEntries(
    IN_HOME_RUBRIC_KEYS.map((key) => [
      key,
      round1(average(scorecards.map((scorecard) => Number(scorecard.scores?.[key]))) || 0)
    ])
  );
}

function collectMoments(scorecards, field) {
  const moments = [];
  for (const scorecard of scorecards) {
    for (const item of scorecard[field] || []) {
      moments.push({
        ...item,
        appointment_id: scorecard.appointment_id,
        appointment_at: scorecard.appointment_at,
        city: scorecard.city,
        score: scorecard.scores?.[item.dimension] ?? null
      });
    }
  }
  return moments;
}

function uniqueTopMoments(moments, direction) {
  const ranked = [...moments].sort((a, b) => {
    const scoreDelta = direction === "high" ? (b.score || 0) - (a.score || 0) : (a.score || 0) - (b.score || 0);
    return scoreDelta;
  });
  const seen = new Set();
  const selected = [];
  for (const moment of ranked) {
    if (seen.has(moment.dimension)) continue;
    seen.add(moment.dimension);
    selected.push(moment);
    if (selected.length === 3) break;
  }
  return selected;
}

function trendArrow(delta) {
  if (delta > 0.2) return "up";
  if (delta < -0.2) return "down";
  return "flat";
}

export function buildWeeklyRepReport({
  repId,
  repName,
  weekStart,
  weekEnd,
  scorecards,
  companyContext,
  previousScorecards = []
}) {
  if (!scorecards.length) {
    throw new Error(`No graded appointments for ${repName || repId} in week ${weekStart}`);
  }

  const ordered = [...scorecards].sort((a, b) => String(a.appointment_at || "").localeCompare(String(b.appointment_at || "")));
  const averages = dimensionAverages(ordered);
  const weekAverage = round1(average(ordered.map((scorecard) => scorecard.overall_score)) || 0);
  const firstScore = ordered[0].overall_score;
  const lastScore = ordered.at(-1).overall_score;
  const previousAverage = previousScorecards.length
    ? round1(average(previousScorecards.map((scorecard) => scorecard.overall_score)) || 0)
    : null;
  const weakestDimension = [...IN_HOME_RUBRIC_KEYS].sort((a, b) => averages[a] - averages[b] || IN_HOME_RUBRIC_KEYS.indexOf(a) - IN_HOME_RUBRIC_KEYS.indexOf(b))[0];
  const strengths = uniqueTopMoments(collectMoments(ordered, "strengths"), "high");
  const fixes = uniqueTopMoments(collectMoments(ordered, "fixes"), "low");
  const exampleData = ordered.some((scorecard) => scorecard.example_data);

  return {
    draft: true,
    sent: false,
    delivery: "local_draft_only",
    example_data: exampleData,
    company_id: companyContext.id,
    company_name: companyContext.companyName,
    company_context_source: companyContext.source,
    company_profile_path: companyContext.profilePath,
    company_profile_present: companyContext.profilePresent,
    rep_id: repId,
    rep_name: repName,
    week_start: weekStart,
    week_end: weekEnd,
    appointment_count: ordered.length,
    week_average: weekAverage,
    previous_week_average: previousAverage,
    scores_trend: {
      first_appointment: firstScore,
      last_appointment: lastScore,
      first_to_last_delta: round1(lastScore - firstScore),
      first_to_last_direction: trendArrow(lastScore - firstScore),
      vs_previous_week_delta: previousAverage == null ? null : round1(weekAverage - previousAverage),
      appointments: ordered.map((scorecard) => ({
        appointment_id: scorecard.appointment_id,
        appointment_at: scorecard.appointment_at,
        city: scorecard.city,
        overall_score: scorecard.overall_score,
        scores: scorecard.scores
      })),
      dimension_averages: averages
    },
    top_strengths: strengths.map((item) => ({
      dimension: item.dimension,
      label: labelForDimension(item.dimension),
      summary: item.summary,
      quote: item.quote,
      appointment_id: item.appointment_id,
      city: item.city
    })),
    top_fixes: fixes.map((item) => ({
      dimension: item.dimension,
      label: labelForDimension(item.dimension),
      summary: item.summary || IN_HOME_THEMES[item.dimension],
      quote: item.quote,
      better_language: item.better_language,
      appointment_id: item.appointment_id,
      city: item.city
    })),
    next_week_drill: IN_HOME_DRILLS[weakestDimension],
    weakest_dimension: weakestDimension,
    scorecards: ordered
  };
}
