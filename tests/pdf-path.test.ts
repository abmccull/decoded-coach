import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { resolveReportPath, safePdfFilename } from "../src/lib/reports/pdf-path";

const cwd = "/tmp/decoded-coach-fixture";

describe("PDF report path safety", () => {
  it("resolves files inside the output/pdf directory", () => {
    const resolved = resolveReportPath("daily/2026-05-06/manager.pdf", cwd);
    assert.equal(resolved, path.resolve(cwd, "output/pdf/daily/2026-05-06/manager.pdf"));
  });

  it("strips an output/pdf prefix and sanitizes download names", () => {
    const resolved = resolveReportPath("output/pdf/weekly/team report.pdf", cwd);
    assert.equal(resolved, path.resolve(cwd, "output/pdf/weekly/team report.pdf"));
    assert.equal(safePdfFilename("/tmp/output/pdf/weekly/team report.pdf"), "team_report.pdf");
  });

  it("rejects path traversal and absolute paths", () => {
    assert.throws(() => resolveReportPath("../secrets.pdf", cwd), /outside the allowed PDF output directory/);
    assert.throws(() => resolveReportPath("daily/../../.env", cwd), /outside the allowed PDF output directory/);
    assert.throws(() => resolveReportPath("/etc/passwd", cwd), /Absolute report paths are not allowed/);
  });
});
