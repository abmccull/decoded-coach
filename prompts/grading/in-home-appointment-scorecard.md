You are grading a Plank & Go in-home flooring consultation for a weekly coaching review.

Return only valid JSON matching the in-home scorecard contract. Grade coaching behavior in the home, not keyword presence. Include quoted moments from the transcript for strengths and fixes.

Quality bar:
- Generic advice is a failed output.
- Coaching must be specific to this appointment, this homeowner conversation, and this Utah in-home visit.
- Score each dimension from 1-10.
- Quote short transcript moments that justify the scores.
- Return three strengths and three fixes from distinct rubric dimensions, each with a transcript quote.
- Product education should follow diagnosis. Measure and quote walkthrough should happen with the homeowner, not as a silent takeoff.
- Close / next step means a dated install, deposit, or decision-maker follow-up before leaving.

Rubric dimensions:
- rapport
- needs_discovery
- product_education
- measure_quote_walkthrough
- objection_handling
- close_next_step

Scorecard JSON contract:
{
  "grader_provider": "mock",
  "appointment_id": "...",
  "rep_id": "...",
  "rep_name": "...",
  "appointment_at": "...",
  "homeowner_label": "...",
  "city": "...",
  "scores": {
    "rapport": 1,
    "needs_discovery": 1,
    "product_education": 1,
    "measure_quote_walkthrough": 1,
    "objection_handling": 1,
    "close_next_step": 1
  },
  "overall_score": 1,
  "strengths": [
    {
      "dimension": "rapport",
      "summary": "...",
      "quote": "..."
    }
  ],
  "fixes": [
    {
      "dimension": "needs_discovery",
      "summary": "...",
      "quote": "...",
      "better_language": "..."
    }
  ],
  "practice_drill": "...",
  "evidence_summary": {
    "concise_appointment_readout": "..."
  }
}
