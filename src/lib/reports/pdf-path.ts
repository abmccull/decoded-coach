import path from "node:path";

export function safePdfFilename(filePath: string) {
  return path.basename(filePath).replace(/[^a-zA-Z0-9._-]/g, "_");
}

export function resolveReportPath(storagePath: string, cwd = process.cwd()) {
  const outputRoot = path.resolve(cwd, "output", "pdf");
  if (path.isAbsolute(storagePath) || /^[a-zA-Z]:[\\/]/.test(storagePath)) {
    throw new Error("Absolute report paths are not allowed.");
  }
  const normalized = storagePath.replace(/\\/g, "/").replace(/^\/+/, "");
  const relativePath = normalized.startsWith("output/pdf/") ? normalized.slice("output/pdf/".length) : normalized;
  if (path.isAbsolute(relativePath)) {
    throw new Error("Absolute report paths are not allowed.");
  }
  const resolved = path.resolve(outputRoot, relativePath);
  if (!resolved.startsWith(outputRoot + path.sep) && resolved !== outputRoot) {
    throw new Error("Report path is outside the allowed PDF output directory.");
  }
  return resolved;
}
