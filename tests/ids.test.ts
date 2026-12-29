import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { asUuid, isUuid } from "../src/lib/ids";

describe("UUID helpers", () => {
  it("accepts canonical UUIDs and rejects other identifiers", () => {
    const id = "3fa85f64-5717-4562-b3fc-2c963f66afa6";
    assert.equal(isUuid(id), true);
    assert.equal(asUuid(id), id);
    assert.equal(isUuid("jordan-hale"), false);
    assert.equal(asUuid("not-a-uuid"), null);
    assert.equal(asUuid(null), null);
  });
});
