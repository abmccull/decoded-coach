# Plank & Go Weekly Rep Call Review

This pipeline grades a week of recorded in-home sales appointment transcripts and writes a **local draft** coaching report for each rep.

Reports are saved on disk only. The weekly review command does not send Slack, email, or CRM updates.

## What It Grades

Each appointment is scored 1-10 on:

- Rapport
- Needs discovery
- Product education
- Measure / quote walkthrough
- Objection handling
- Close / next step

The weekly draft includes:

- Scores trend across the week's appointments
- Top 3 strengths
- Top 3 fixes with quoted moments
- One drill for next week

## Company Profile

The grader loads `config/companies/plank-and-go.json` for offers, discovery questions, objections, and in-home sales motion. If that profile is missing, the pipeline uses a built-in Plank & Go fallback context and keeps running.

## Local Mock Run

Sample transcripts in `data/examples/plank-and-go/weekly-review/` are fake and labeled `EXAMPLE DATA`.

```bash
npm run coach:weekly-review -- --input data/examples/plank-and-go/weekly-review/week-of-2026-12-14 --week 2026-12-14 --provider mock
```

Optional previous-week comparison:

```bash
npm run coach:weekly-review -- --input data/examples/plank-and-go/weekly-review/week-of-2026-12-14 --week 2026-12-14 --provider mock --previous data/examples/plank-and-go/weekly-review/week-of-2026-12-07
```

Drafts are written to:

```text
reports/weekly/plank-and-go/<week-start>/<rep-id>/draft.md
reports/weekly/plank-and-go/<week-start>/<rep-id>/draft.html
reports/weekly/plank-and-go/<week-start>/<rep-id>/draft.json
```

## Transcript Folder Shape

The CLI accepts `.json`, `.md`, and `.txt` appointment files. JSON files should include `appointment_id`, `rep_id`, `rep_name`, `appointment_at`, and either `transcript` text or `utterances`. Documentation files such as `README.md` are skipped. Long appointments keep both the opening and the close if a transcript exceeds the grading window.

## Tests

```bash
npm test
```

Tests use the mock grader and local sample transcripts only.
