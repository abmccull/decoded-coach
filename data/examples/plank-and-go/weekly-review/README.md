# EXAMPLE DATA — Plank & Go weekly review transcripts

These files are **fake sample transcripts** for local testing of the weekly rep call review pipeline.

They are not real customer appointments, not real homeowner conversations, and not production CRM exports.

Each JSON file is labeled with:

- `"example_data": true`
- `"example_label": "EXAMPLE DATA — fake transcript, not a real customer appointment"`

Use them with the mock grader:

```bash
npm run coach:weekly-review -- --input data/examples/plank-and-go/weekly-review/week-of-2026-12-14 --week 2026-12-14 --provider mock
```

Draft reports are written under `reports/weekly/plank-and-go/` and are never sent.
