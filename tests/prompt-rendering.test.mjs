import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { renderPromptText } from "../scripts/profile-tool.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

describe("renderPromptText", () => {
  it("replaces company, methodology, and profile placeholders from mock inputs", () => {
    const rendered = renderPromptText("fixture-co", "default", {
      defaults: {
        activeCompanyId: "fixture-co",
        methodologyPath: "unused.json",
        promptTemplates: { default: "unused.md" }
      },
      profile: {
        id: "fixture-co",
        companyName: "Fixture Co",
        offers: [{ id: "offer-1", name: "Primary Offer" }]
      },
      methodology: { id: "decoded", name: "Decoded Methodology" },
      template: "Coach {{companyName}}\n{{methodology}}\n{{companyProfile}}"
    });

    assert.match(rendered, /Coach Fixture Co/);
    assert.match(rendered, /"name": "Decoded Methodology"/);
    assert.match(rendered, /"companyName": "Fixture Co"/);
    assert.doesNotMatch(rendered, /\{\{companyName\}\}/);
    assert.doesNotMatch(rendered, /\{\{methodology\}\}/);
    assert.doesNotMatch(rendered, /\{\{companyProfile\}\}/);
  });

  it("renders the default Plank & Go coach prompt from repo files", () => {
    const rendered = renderPromptText("plank-and-go", "default");
    const profile = readJson(path.join(root, "config", "companies", "plank-and-go.json"));

    assert.match(rendered, /You are Decoded Coach for Plank & Go/);
    assert.match(rendered, /"id": "plank-and-go"/);
    assert.match(rendered, /click-lock LVP/);
    assert.match(rendered, /waterproof laminate/);
    assert.match(rendered, /TODO for Alec/);
    assert.match(rendered, /"id": "decoded"/);
    assert.equal(rendered.includes(JSON.stringify(profile, null, 2)), true);
    assert.doesNotMatch(rendered, /\{\{companyProfile\}\}/);
  });

  it("renders the live-call Plank & Go prompt from repo files", () => {
    const rendered = renderPromptText("plank-and-go", "live_call");
    assert.match(rendered, /You are Decoded Coach for Plank & Go, operating in live-call mode/);
    assert.match(rendered, /"companyName": "Plank & Go"/);
    assert.match(rendered, /In-home consultation/);
    assert.doesNotMatch(rendered, /\{\{companyName\}\}/);
  });

  it("throws when a prompt mode is not configured", () => {
    assert.throws(
      () =>
        renderPromptText("fixture-co", "missing-mode", {
          defaults: {
            activeCompanyId: "fixture-co",
            methodologyPath: "config/methodology.decoded.json",
            promptTemplates: { default: "prompts/coach-system.md" }
          },
          profile: { id: "fixture-co", companyName: "Fixture Co" },
          methodology: { id: "decoded" },
          template: "unused"
        }),
      /No prompt template configured for mode: missing-mode/
    );
  });
});

describe("profile-tool CLI", () => {
  it("validates profiles and renders the Plank & Go prompt", () => {
    const validate = spawnSync(process.execPath, ["scripts/profile-tool.mjs", "validate"], {
      cwd: root,
      encoding: "utf8"
    });
    assert.equal(validate.status, 0, validate.stderr);
    assert.match(validate.stdout, /OK plank-and-go/);

    const render = spawnSync(process.execPath, ["scripts/profile-tool.mjs", "render", "plank-and-go"], {
      cwd: root,
      encoding: "utf8"
    });
    assert.equal(render.status, 0, render.stderr);
    assert.match(render.stdout, /You are Decoded Coach for Plank & Go/);
    assert.match(render.stdout, /TODO for Alec/);
  });

  it("fails closed for an unknown company id", () => {
    const result = spawnSync(
      process.execPath,
      ["scripts/profile-tool.mjs", "render", "does-not-exist"],
      {
        cwd: root,
        encoding: "utf8"
      }
    );

    assert.notEqual(result.status, 0);
    assert.match(`${result.stderr}${result.stdout}`, /No company profile found for id: does-not-exist/);
  });
});
