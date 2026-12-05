#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { dotenvKeys } from "../src/dotenv.js";
import { readTemplate, repositoryRoot } from "../src/git.js";
import { compareTemplates, renderReport } from "../src/report.js";

const help = `Usage: envhandoff [options] <base> [head]

Compare dotenv key names between two Git revisions. Head defaults to HEAD.

  --template <path>         Tracked template relative to repo root (.env.example)
  --local <path>            Check newly added keys against a local dotenv file
  --format <format>         text, markdown, or json (text)
  --fail-on-missing         Exit 1 if added keys are missing from --local
  --help, -h                Show this help

Exit codes: 0 success, 1 missing local keys with --fail-on-missing, 2 error.`;

function localKeys(path) {
  let bytes;
  try {
    bytes = readFileSync(resolve(path));
  } catch {
    throw new Error("Cannot read the local dotenv file.");
  }
  return dotenvKeys(bytes, "Local dotenv file");
}

function main() {
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        template: { type: "string", default: ".env.example" },
        local: { type: "string" },
        format: { type: "string", default: "text" },
        "fail-on-missing": { type: "boolean" },
        help: { type: "boolean", short: "h" },
      },
    });
  } catch {
    throw new Error("Invalid arguments. Run envhandoff --help for usage.");
  }
  const { values, positionals } = parsed;
  if (values.help) {
    console.log(help);
    return 0;
  }
  if (positionals.length < 1 || positionals.length > 2 || positionals.includes("")) {
    throw new Error("Provide a base revision and optionally a head revision.");
  }
  const [base, head = "HEAD"] = positionals;
  if (!["text", "markdown", "json"].includes(values.format)) {
    throw new Error("Expected --format text, markdown, or json.");
  }
  if (values["fail-on-missing"] && !values.local) {
    throw new Error("--fail-on-missing requires --local.");
  }
  const path = values.template.replaceAll("\\", "/");
  if (path.includes(":") || path.split("/").some((part) => ["", ".", ".."].includes(part))) {
    throw new Error("--template must be a repo-relative file path.");
  }

  const root = repositoryRoot(process.cwd());
  const baseFile = readTemplate(root, base, path, "base");
  const headFile = readTemplate(root, head, path, "head");
  if (!baseFile && !headFile) {
    throw new Error("Template missing in both revisions. Check --template.");
  }
  const baseKeys = baseFile ? dotenvKeys(baseFile, "Base template") : new Set();
  const headKeys = headFile ? dotenvKeys(headFile, "Head template") : new Set();
  const local = values.local === undefined ? undefined : localKeys(values.local);
  const report = compareTemplates(baseKeys, headKeys, local);

  console.log(renderReport(report, values.format));
  return values["fail-on-missing"] && report.missingLocally.length ? 1 : 0;
}

try {
  process.exitCode = main();
} catch (error) {
  console.error(`envhandoff: ${error.message}`);
  process.exitCode = 2;
}
