import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { validateAllProfiles, validateProfile } from "../scripts/profile-tool.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const plankProfilePath = path.join(root, "config", "companies", "plank-and-go.json");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function validBaseProfile(overrides = {}) {
  return {
    id: "fixture-co",
    companyName: "Fixture Co",
    positioning: {
      oneLiner: "Fixture company helps buyers do a job.",
      primaryOutcome: "A clear fixture outcome.",
      differentiators: ["A concrete fixture differentiator."]
    },
    icp: {
      bestFit: ["Best-fit fixture account."],
      poorFit: ["Poor-fit fixture account."],
      buyerPersonas: [
        {
          role: "Buyer",
          priorities: ["Priority"],
          pains: ["Pain"],
          commonObjections: ["Objection"]
        }
      ],
      triggerEvents: ["A fixture trigger."]
    },
    offers: [
      {
        id: "offer-1",
        name: "Primary Offer",
        problemsSolved: ["Solves a fixture problem."]
      }
    ],
    qualification: {
      mustHave: ["Must-have criterion."],
      discoveryQuestions: ["What problem are you solving?"]
    },
    voice: {
      tone: "direct, useful, specific"
    },
    ...overrides
  };
}

function collectStrings(value, acc = []) {
  if (typeof value === "string") {
    acc.push(value);
    return acc;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, acc);
    return acc;
  }
  if (value && typeof value === "object") {
    for (const nested of Object.values(value)) collectStrings(nested, acc);
  }
  return acc;
}

describe("validateProfile", () => {
  it("accepts a complete basic company profile", () => {
    assert.deepEqual(validateProfile(validBaseProfile()), []);
  });

  it("rejects missing required top-level fields", () => {
    const errors = validateProfile({ id: "broken" });
    assert.ok(errors.includes("missing required field: companyName"));
    assert.ok(errors.includes("missing required field: positioning"));
    assert.ok(errors.includes("offers must be a non-empty array"));
  });

  it("rejects empty positioning, ICP, offer, and voice fields", () => {
    const errors = validateProfile(
      validBaseProfile({
        companyName: "   ",
        positioning: {
          oneLiner: "",
          primaryOutcome: "",
          differentiators: []
        },
        icp: {
          bestFit: [],
          poorFit: [],
          buyerPersonas: [],
          triggerEvents: []
        },
        offers: [{ id: "", name: "", problemsSolved: [] }],
        qualification: {
          mustHave: [],
          discoveryQuestions: []
        },
        voice: { tone: "" }
      })
    );

    assert.ok(errors.includes("companyName must be a non-empty string"));
    assert.ok(errors.includes("positioning.oneLiner must be a non-empty string"));
    assert.ok(errors.includes("icp.bestFit must be a non-empty array"));
    assert.ok(errors.includes("offers[0].id must be a non-empty string"));
    assert.ok(errors.includes("qualification.discoveryQuestions must be a non-empty array"));
    assert.ok(errors.includes("voice.tone must be a non-empty string"));
  });

  it("requires enhanced sales-motion fields for plank-and-go", () => {
    const errors = validateProfile(
      validBaseProfile({
        id: "plank-and-go",
        companyName: "Plank & Go"
      })
    );

    assert.ok(errors.includes("salesMotion is required for enhanced company profiles"));
    assert.ok(errors.includes("callFlow is required for enhanced company profiles"));
    assert.ok(errors.includes("commercialModel is required for enhanced company profiles"));
    assert.ok(errors.includes("objections must be a non-empty array for enhanced company profiles"));
  });
});

describe("repo company profiles", () => {
  it("validates every profile in config/companies", () => {
    const results = validateAllProfiles();
    assert.ok(results.length >= 4);
    for (const result of results) {
      assert.deepEqual(result.errors, [], `${result.id} should validate`);
    }
  });

  it("loads a generic Plank & Go in-home consultation profile", () => {
    const profile = readJson(plankProfilePath);
    assert.equal(profile.id, "plank-and-go");
    assert.equal(profile.companyName, "Plank & Go");
    assert.match(profile.positioning.oneLiner, /Utah/);
    assert.match(profile.positioning.oneLiner, /click-lock LVP/);
    assert.match(profile.positioning.oneLiner, /waterproof laminate/);
    assert.match(profile.salesMotion.primaryChannel, /In-home consultation/);
    assert.deepEqual(validateProfile(profile), []);
  });

  it("marks Plank & Go pricing and policy fields as TODO for Alec", () => {
    const profile = readJson(plankProfilePath);
    const todoFields = [
      profile.salesMotion.averageContractValue,
      ...profile.offers.map((offer) => offer.price),
      ...profile.commercialModel.plans.map((plan) => plan.price),
      ...profile.commercialModel.guarantees,
      ...profile.commercialModel.financing,
      profile.commercialModel.promotions[0].name,
      profile.proof[0].claim
    ];

    for (const field of todoFields) {
      assert.match(field, /TODO for Alec/);
    }

    const inventedPrice = collectStrings(profile).find((text) => /\$\d/.test(text));
    assert.equal(inventedPrice, undefined);
  });
});
