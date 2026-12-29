# Decoded Coach

Decoded Coach is a sales-coaching system. It keeps the reusable Decoded methodology separate from company-specific context (ICP, offers, proof, competitors, qualification, and sales motion), then uses that combined profile to grade calls, write coaching summaries, generate PDF reports, and power a Next.js control center for reps and managers.

The active runtime company is `enhancify`. Other profiles live in `config/companies/`, including `sales-collective` and `plank-and-go`.

## What you can run

| Surface | Purpose |
| --- | --- |
| Profile tooling | Validate company profiles and render coach prompts |
| Close CRM export | Pull call activity and lead context into local JSONL |
| Coaching pipeline | Grade calls and write daily/weekly/monthly/quarterly summaries |
| PDF reports | Build manager, rep, and scorecard packets from local outputs |
| Weekly in-home review | Draft Plank & Go appointment reviews from local transcripts |
| Web control center | Rep/manager dashboards backed by Neon Postgres and Neon Auth |

## Prerequisites

- Node.js 20 or newer (CI uses Node 22)
- npm 10+
- Python 3.12 if you generate PDFs
- Optional: a Neon Postgres database, Neon Auth project, Close API key, OpenRouter/OpenAI key, and Slack bot token

## Setup

```bash
git clone https://github.com/abmccull/decoded-coach.git
cd decoded-coach
npm ci
cp .env.example .env
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

Edit `.env` only with local or development credentials. `.env` is gitignored. Never commit live keys.

For PDF generation:

```bash
python3 -m pip install -r requirements.txt
```

## Local web app

The control center can start without a database. With no `DATABASE_URL`, dashboards render sample coaching data so you can review the UI.

```bash
npm run dev -- -p 3000
```

Open [http://localhost:3000/login](http://localhost:3000/login). Until Neon Auth is configured, development mode lets you open `/rep` and `/manager` with sample data. Production fails closed if auth is missing.

Useful routes:

- `/login` — OAuth entry
- `/rep`, `/rep/calls`, `/rep/summaries` — rep workspace
- `/manager`, `/manager/reps/[repId]`, `/manager/reports` — manager workspace
- `/settings/users` — admin role and Close-user mapping

## Database-backed setup

Set these in `.env`:

```dotenv
DATABASE_URL=postgresql://...
NEON_AUTH_BASE_URL=https://...
NEON_AUTH_COOKIE_SECRET=at-least-32-characters
CRON_SECRET=generate-a-random-secret
```

Then, against a **development** database only:

```bash
npm run db:migrate
npm run db:seed:sales-reps -- --manager-email manager@enhancify.example
npm run db:import:scorecards -- --file data/coach/codex-review/2026-05-06-over-10min/codex-scorecards.jsonl --calls-file data/close/calls-2026-05.jsonl --date 2026-05-06
npm run db:summarize -- --date 2026-05-06 --period all
```

Do not run migrations against production from this README. Role mapping lives in `app_users` and `manager_rep_assignments`. More detail is in `docs/web-control-center.md` and `docs/local-env.md`.

## Everyday commands

```bash
npm run lint
npm run typecheck
npm test
npm run build

npm run profiles:list
npm run profiles:validate
npm run prompt:render -- enhancify
npm run prompt:render -- enhancify live_call
npm run prompt:render -- plank-and-go

npm run close:check
npm run coach:interactive
npm run reports:pdf -- --date 2026-05-06 --variant codex-over-10min
npm run coach:weekly-review -- --input data/examples/plank-and-go/weekly-review/week-of-2026-12-14 --week 2026-12-14 --provider mock
```

`npm test` runs the Node test suite with local fixtures and mocks. It does not call Close, Slack, or a live model provider.

## Add a company profile

1. Copy `config/companies/template.json` to `config/companies/<company-id>.json`.
2. Replace placeholder ICP, offer, proof, objection, and qualification fields.
3. Keep company-specific facts inside that profile. Methodology, prompts, and tooling should stay generic.
4. Set `activeCompanyId` in `config/default.json` when that company should be the runtime default.
5. Run `npm run profiles:validate` and `npm run prompt:render -- <company-id>`.

Sales Collective context belongs only in `config/companies/sales-collective.json`. Enhancify context belongs only in `config/companies/enhancify.json`. Plank & Go context belongs only in `config/companies/plank-and-go.json`. Pricing and policy fields in the Plank & Go profile stay marked `TODO for Alec` until those details are confirmed.

See `docs/company-adaptation.md`.

## Coaching pipeline and reports

- Close exports: `docs/close-crm-ingestion.md`
- Interactive review packets: `docs/interactive-codex-coaching.md`
- Scheduled grading and summaries: `docs/automated-coaching-pipeline.md`
- PDF generation: `docs/pdf-report-generation.md`
- Report cadence: `docs/report-cadence.md`
- Plank & Go weekly drafts: `docs/plank-and-go-weekly-review.md`

Hosted cron routes live under `/api/cron/*` and require `CRON_SECRET`. Vercel sends `Authorization: Bearer <CRON_SECRET>` when that variable is set. Manual checks can also send `x-cron-secret`.

Slack delivery is optional. Use `npm run slack:check` before any send, and prefer `--dry-run` for summary delivery. This project should not post to Slack, email, or SMS unless a human explicitly asks.

## Project layout

```text
config/                 methodology, runtime defaults, company profiles
prompts/                coach, grading, and reporting templates
scripts/                CLI tooling for profiles, Close, coaching, PDFs
src/                    Next.js control center
drizzle/                SQL migrations
tests/                  unit tests for core logic
docs/                   operator and design notes
```

## CI

GitHub Actions runs install, lint, typecheck, tests, production build, `npm audit`, and `pip-audit` on pull requests and `main`.

## Health notes

The December 2026 repository health pass is in `docs/AUDIT-2026-12.md`. Production readiness gaps that still need environment-specific verification are listed in `docs/production-readiness.md`.
