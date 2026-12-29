import { IN_HOME_RUBRIC_KEYS, labelForDimension } from "./rubric.mjs";

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatScore(value) {
  return Number.isFinite(Number(value)) ? Number(value).toFixed(1) : "n/a";
}

function companyContextLine(report) {
  if (report.company_profile_present) {
    return `${report.company_name} profile loaded from ${report.company_profile_path}`;
  }
  return `${report.company_name} fallback context; ${report.company_profile_path} is not present`;
}

export function renderWeeklyReportMarkdown(report) {
  const lines = [
    "# DRAFT — Weekly Rep Call Review",
    "",
    "**Status:** Local draft only. This report was saved on disk and never sent.",
    `**Company:** ${companyContextLine(report)}`,
    `**Rep:** ${report.rep_name}`,
    `**Week:** ${report.week_start} to ${report.week_end}`,
    `**Appointments graded:** ${report.appointment_count}`,
    `**Week average:** ${formatScore(report.week_average)} / 10`
  ];

  if (report.example_data) {
    lines.push("", "> EXAMPLE DATA — fake transcripts for local testing. Not a real customer appointment.");
  }

  lines.push("", "## Scores trend", "");
  lines.push(`- First appointment: ${formatScore(report.scores_trend.first_appointment)}`);
  lines.push(`- Last appointment: ${formatScore(report.scores_trend.last_appointment)}`);
  lines.push(
    `- First-to-last movement: ${report.scores_trend.first_to_last_delta >= 0 ? "+" : ""}${formatScore(report.scores_trend.first_to_last_delta)} (${report.scores_trend.first_to_last_direction})`
  );
  if (report.previous_week_average != null) {
    lines.push(`- Previous week average: ${formatScore(report.previous_week_average)}`);
    lines.push(
      `- Versus previous week: ${report.scores_trend.vs_previous_week_delta >= 0 ? "+" : ""}${formatScore(report.scores_trend.vs_previous_week_delta)}`
    );
  }

  lines.push(
    "",
    "| Appointment | City | Overall | Rapport | Needs discovery | Product education | Measure / quote | Objection handling | Close / next step |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |"
  );
  for (const appointment of report.scores_trend.appointments) {
    lines.push(
      `| ${appointment.appointment_id} | ${appointment.city || "—"} | ${formatScore(appointment.overall_score)} | ${IN_HOME_RUBRIC_KEYS.map((key) => formatScore(appointment.scores[key])).join(" | ")} |`
    );
  }

  lines.push("", "### Dimension averages", "");
  for (const key of IN_HOME_RUBRIC_KEYS) {
    lines.push(`- ${labelForDimension(key)}: ${formatScore(report.scores_trend.dimension_averages[key])}`);
  }

  lines.push("", "## Top 3 strengths", "");
  report.top_strengths.forEach((item, index) => {
    lines.push(`${index + 1}. **${item.label}** — ${item.summary}`);
    lines.push(`   - Appointment: ${item.appointment_id}${item.city ? ` (${item.city})` : ""}`);
    lines.push(`   - Quoted moment: "${item.quote}"`);
  });

  lines.push("", "## Top 3 fixes", "");
  report.top_fixes.forEach((item, index) => {
    lines.push(`${index + 1}. **${item.label}** — ${item.summary}`);
    lines.push(`   - Appointment: ${item.appointment_id}${item.city ? ` (${item.city})` : ""}`);
    lines.push(`   - Quoted moment: "${item.quote}"`);
    if (item.better_language) lines.push(`   - Better language: ${item.better_language}`);
  });

  lines.push("", "## Drill for next week", "", report.next_week_drill, "", "---", "", "_Draft only. Do not send this report._", "");
  return lines.join("\n");
}

function scoreTableHtml(report) {
  const header = [
    "Appointment",
    "City",
    "Overall",
    ...IN_HOME_RUBRIC_KEYS.map((key) => labelForDimension(key))
  ]
    .map((cell) => `<th>${escapeHtml(cell)}</th>`)
    .join("");
  const rows = report.scores_trend.appointments
    .map((appointment) => {
      const cells = [
        appointment.appointment_id,
        appointment.city || "—",
        formatScore(appointment.overall_score),
        ...IN_HOME_RUBRIC_KEYS.map((key) => formatScore(appointment.scores[key]))
      ]
        .map((cell) => `<td>${escapeHtml(cell)}</td>`)
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("\n");
  return `<table><thead><tr>${header}</tr></thead><tbody>${rows}</tbody></table>`;
}

function momentListHtml(items, includeBetterLanguage) {
  return `<ol>${items
    .map((item) => {
      const better = includeBetterLanguage && item.better_language
        ? `<div>Better language: ${escapeHtml(item.better_language)}</div>`
        : "";
      return `<li><strong>${escapeHtml(item.label)}</strong> — ${escapeHtml(item.summary)}<div>Appointment: ${escapeHtml(item.appointment_id)}${item.city ? ` (${escapeHtml(item.city)})` : ""}</div><blockquote>${escapeHtml(item.quote)}</blockquote>${better}</li>`;
    })
    .join("")}</ol>`;
}

export function renderWeeklyReportHtml(report) {
  const exampleBanner = report.example_data
    ? `<blockquote>EXAMPLE DATA — fake transcripts for local testing. Not a real customer appointment.</blockquote>`
    : "";
  const previous = report.previous_week_average == null
    ? ""
    : `<li>Previous week average: ${escapeHtml(formatScore(report.previous_week_average))}</li>
       <li>Versus previous week: ${escapeHtml(`${report.scores_trend.vs_previous_week_delta >= 0 ? "+" : ""}${formatScore(report.scores_trend.vs_previous_week_delta)}`)}</li>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>DRAFT weekly review — ${escapeHtml(report.rep_name)}</title>
  <style>
    body { font-family: Georgia, serif; max-width: 960px; margin: 2rem auto; color: #1f2933; line-height: 1.5; }
    h1 { color: #9a3412; }
    blockquote { background: #fff7ed; border-left: 4px solid #c2410c; padding: 0.75rem 1rem; }
    table { border-collapse: collapse; width: 100%; margin: 1rem 0; font-size: 0.92rem; }
    th, td { border: 1px solid #d6d3d1; padding: 0.4rem 0.5rem; text-align: left; }
    .banner { background: #fff7ed; padding: 0.75rem 1rem; border: 1px solid #fdba74; }
  </style>
</head>
<body>
  <div class="banner">DRAFT — saved locally, never sent.</div>
  <h1>DRAFT — Weekly Rep Call Review</h1>
  ${exampleBanner}
  <p><strong>Status:</strong> Local draft only. This report was saved on disk and never sent.</p>
  <p><strong>Company:</strong> ${escapeHtml(companyContextLine(report))}</p>
  <p><strong>Rep:</strong> ${escapeHtml(report.rep_name)}</p>
  <p><strong>Week:</strong> ${escapeHtml(report.week_start)} to ${escapeHtml(report.week_end)}</p>
  <p><strong>Appointments graded:</strong> ${escapeHtml(String(report.appointment_count))}</p>
  <p><strong>Week average:</strong> ${escapeHtml(formatScore(report.week_average))} / 10</p>
  <h2>Scores trend</h2>
  <ul>
    <li>First appointment: ${escapeHtml(formatScore(report.scores_trend.first_appointment))}</li>
    <li>Last appointment: ${escapeHtml(formatScore(report.scores_trend.last_appointment))}</li>
    <li>First-to-last movement: ${escapeHtml(`${report.scores_trend.first_to_last_delta >= 0 ? "+" : ""}${formatScore(report.scores_trend.first_to_last_delta)}`)} (${escapeHtml(report.scores_trend.first_to_last_direction)})</li>
    ${previous}
  </ul>
  ${scoreTableHtml(report)}
  <h3>Dimension averages</h3>
  <ul>
    ${IN_HOME_RUBRIC_KEYS.map((key) => `<li>${escapeHtml(labelForDimension(key))}: ${escapeHtml(formatScore(report.scores_trend.dimension_averages[key]))}</li>`).join("\n")}
  </ul>
  <h2>Top 3 strengths</h2>
  ${momentListHtml(report.top_strengths, false)}
  <h2>Top 3 fixes</h2>
  ${momentListHtml(report.top_fixes, true)}
  <h2>Drill for next week</h2>
  <p>${escapeHtml(report.next_week_drill)}</p>
  <hr />
  <p><em>Draft only. Do not send this report.</em></p>
</body>
</html>
`;
}
