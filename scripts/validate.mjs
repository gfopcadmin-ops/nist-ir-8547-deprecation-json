// Dependency-free checks on the published flat file. Runs in CI before anything
// is tagged, and locally as `npm run validate`.

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const flat = JSON.parse(await readFile(join(root, "data", "deprecations.flat.json"), "utf8"));
const source = JSON.parse(await readFile(join(root, "data", "deprecations.json"), "utf8"));

const REQUIRED = [
  "id",
  "category",
  "family",
  "strength",
  "strengthBitsMinimum",
  "examples",
  "status",
  "notAffected",
  "deprecatedAfter",
  "disallowedAfter",
];
const CATEGORIES = new Set(["signature", "key-establishment", "symmetric", "hash", "aead"]);
const STATUSES = new Set(["deprecated", "disallowed", "already-disallowed", "not-affected"]);
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const problems = [];
const seen = new Set();

for (const row of flat) {
  const label = row.id ?? JSON.stringify(row).slice(0, 40);

  if (Object.keys(row).length !== REQUIRED.length || REQUIRED.some((k) => !(k in row))) {
    problems.push(`${label}: field set does not match the schema`);
  }
  if (!ID.test(row.id ?? "")) problems.push(`${label}: id is not a slug`);
  if (seen.has(row.id)) problems.push(`${label}: duplicate id`);
  seen.add(row.id);
  if (!CATEGORIES.has(row.category)) problems.push(`${label}: unknown category ${row.category}`);
  if (!STATUSES.has(row.status)) problems.push(`${label}: unknown status ${row.status}`);
  if (!Array.isArray(row.examples)) problems.push(`${label}: examples is not an array`);

  if (row.status === "deprecated") {
    if (row.deprecatedAfter == null || row.disallowedAfter == null) {
      problems.push(`${label}: deprecated rows need both dates`);
    } else if (row.deprecatedAfter >= row.disallowedAfter) {
      problems.push(`${label}: deprecation year is not before disallowance year`);
    }
  }
  if (row.status === "not-affected" && (row.notAffected !== true || row.deprecatedAfter || row.disallowedAfter)) {
    problems.push(`${label}: not-affected row carries dates`);
  }
  if (row.strength && row.strengthBitsMinimum == null) {
    problems.push(`${label}: strength without strengthBitsMinimum`);
  }
}

const sourceRows = source.tables.reduce((n, table) => n + table.rows.length, 0);
if (flat.length !== sourceRows) {
  problems.push(`flat file has ${flat.length} records, source has ${sourceRows} rows`);
}

if (problems.length) {
  console.error(problems.map((p) => `  - ${p}`).join("\n"));
  console.error(`\n${problems.length} problem(s)`);
  process.exit(1);
}

const dated = flat.filter((r) => r.disallowedAfter).length;
console.log(`ok: ${flat.length} records, ${dated} with a disallowance year, ${sourceRows} source rows matched`);