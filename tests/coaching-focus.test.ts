import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  chooseCoachingFocus,
  strongestScoreDimension,
  weakestScoreDimension
} from "../src/lib/coaching-focus";
import type { RubricKey } from "../src/lib/types";

function scores(overrides: Partial<Record<RubricKey, number>> = {}): Record<RubricKey, number> {
  return {
    opening: 8,
    qualification: 8,
    discovery: 8,
    quantification: 8,
    solution_to_pain: 8,
    feature_dump_control: 8,
    close_or_next_step: 8,
    compliance: 8,
    ...overrides
  };
}

describe("score dimension helpers", () => {
  it("returns the lowest and highest rubric scores", () => {
    const sample = scores({ discovery: 4.2, close_or_next_step: 9.4 });
    assert.equal(weakestScoreDimension(sample), "discovery");
    assert.equal(strongestScoreDimension(sample), "close_or_next_step");
  });
});

describe("chooseCoachingFocus", () => {
  it("prioritizes severe compliance risk over upstream selling gaps", () => {
    const focus = chooseCoachingFocus(scores({ compliance: 5.1, qualification: 4 }), 4, 2);
    assert.equal(focus.primaryDimension, "compliance");
    assert.deepEqual(focus.dimensions, ["compliance"]);
    assert.match(focus.rationale, /Compliance is the coaching focus/);
  });

  it("selects the highest-leverage upstream gap when compliance is healthy", () => {
    const focus = chooseCoachingFocus(
      scores({
        qualification: 5,
        quantification: 7.6,
        discovery: 7.8,
        opening: 6
      })
    );
    assert.equal(focus.primaryDimension, "qualification");
    assert.equal(focus.dimensions[0], "qualification");
  });

  it("combines adjacent high-leverage gaps when the secondary deficit is close", () => {
    const focus = chooseCoachingFocus(
      scores({
        qualification: 6.1,
        quantification: 6.2,
        discovery: 8,
        opening: 8
      })
    );
    assert.deepEqual(focus.dimensions, ["qualification", "quantification"]);
    assert.match(focus.headline, /qualification and quantify/i);
  });

  it("does not treat a single moderate compliance dip as the primary focus", () => {
    const focus = chooseCoachingFocus(scores({ compliance: 6.4, discovery: 5.5 }), 1, 4);
    assert.notEqual(focus.primaryDimension, "compliance");
    assert.equal(focus.primaryDimension, "discovery");
  });
});
