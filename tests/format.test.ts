import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatCurrency,
  formatPercent,
  formatScore,
  initials,
  outcomeLabel,
  titleCaseDimension
} from "../src/lib/format";

describe("format helpers", () => {
  it("title-cases rubric keys", () => {
    assert.equal(titleCaseDimension("solution_to_pain"), "Solution To Pain");
    assert.equal(titleCaseDimension("close_or_next_step"), "Close Or Next Step");
  });

  it("formats scores, percents, and currency", () => {
    assert.equal(formatScore(7), "7.0");
    assert.equal(formatScore("6.25"), "6.3");
    assert.equal(formatPercent(0.456), "46%");
    assert.equal(formatCurrency(12500), "$12,500");
    assert.equal(formatCurrency(null), "N/A");
  });

  it("builds initials and readable outcome labels", () => {
    assert.equal(initials("Jordan Hale"), "JH");
    assert.equal(initials("  Sam  "), "S");
    assert.equal(outcomeLabel("no_decision_timing"), "no decision timing");
    assert.equal(outcomeLabel(null), "Unknown");
  });
});
