import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { parseCronBoolean, parseCronNumber, secretsMatch, validateCronSecret } from "../src/lib/cron/auth";

const originalSecret = process.env.CRON_SECRET;

afterEach(() => {
  if (originalSecret === undefined) {
    delete process.env.CRON_SECRET;
  } else {
    process.env.CRON_SECRET = originalSecret;
  }
});

describe("cron query parsers", () => {
  it("parses truthy flags and numeric query values", () => {
    assert.equal(parseCronBoolean(null, true), true);
    assert.equal(parseCronBoolean("yes"), true);
    assert.equal(parseCronBoolean("0"), false);
    assert.equal(parseCronNumber("12.5"), 12.5);
    assert.equal(parseCronNumber("nope"), null);
    assert.equal(parseCronNumber(null), null);
  });
});

describe("cron secret validation", () => {
  it("matches secrets without leaking length through early equality", () => {
    assert.equal(secretsMatch("same-secret", "same-secret"), true);
    assert.equal(secretsMatch("other-secret", "same-secret"), false);
    assert.equal(secretsMatch("short", "same-secret"), false);
    assert.equal(secretsMatch(null, "same-secret"), false);
  });

  it("rejects missing configuration and unauthorized requests", async () => {
    delete process.env.CRON_SECRET;
    const missing = validateCronSecret(new NextRequest("http://localhost/api/cron/grading"));
    assert.equal(missing?.status, 500);

    process.env.CRON_SECRET = "expected-cron-secret";
    const unauthorized = validateCronSecret(
      new NextRequest("http://localhost/api/cron/grading", {
        headers: { authorization: "Bearer wrong-secret" }
      })
    );
    assert.equal(unauthorized?.status, 401);
  });

  it("accepts a matching bearer token or x-cron-secret header", () => {
    process.env.CRON_SECRET = "expected-cron-secret";
    const bearer = validateCronSecret(
      new NextRequest("http://localhost/api/cron/grading", {
        headers: { authorization: "Bearer expected-cron-secret" }
      })
    );
    const header = validateCronSecret(
      new NextRequest("http://localhost/api/cron/grading", {
        headers: { "x-cron-secret": "expected-cron-secret" }
      })
    );
    assert.equal(bearer, null);
    assert.equal(header, null);
  });
});
