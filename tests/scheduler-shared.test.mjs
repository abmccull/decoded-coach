import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isFridayDate,
  isLastBusinessDayOfMonth,
  isLastBusinessDayOfQuarter,
  isWeekdayDate,
  periodRange
} from "../scripts/coach/scheduler-shared.mjs";

describe("coaching schedule helpers", () => {
  it("identifies weekdays, Fridays, and period-end business days", () => {
    assert.equal(isWeekdayDate("2026-12-29"), true);
    assert.equal(isWeekdayDate("2026-12-27"), false);
    assert.equal(isFridayDate("2026-12-25"), true);
    assert.equal(isLastBusinessDayOfMonth("2026-12-31"), true);
    assert.equal(isLastBusinessDayOfMonth("2026-05-29"), true);
    assert.equal(isLastBusinessDayOfQuarter("2026-12-31"), true);
    assert.equal(isLastBusinessDayOfQuarter("2026-11-30"), false);
  });

  it("builds daily, weekly, monthly, and quarterly period ranges", () => {
    assert.deepEqual(periodRange("2026-12-29", "daily"), { periodStart: "2026-12-29", periodEnd: "2026-12-29" });
    assert.deepEqual(periodRange("2026-12-29", "weekly"), { periodStart: "2026-12-28", periodEnd: "2027-01-03" });
    assert.deepEqual(periodRange("2026-12-29", "monthly"), { periodStart: "2026-12-01", periodEnd: "2026-12-31" });
    assert.deepEqual(periodRange("2026-12-29", "quarterly"), { periodStart: "2026-10-01", periodEnd: "2026-12-31" });
  });
});
