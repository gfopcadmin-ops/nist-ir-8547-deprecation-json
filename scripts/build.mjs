// Normalizes the published NIST IR 8547 table dump into one flat record per row.
// Input:  data/deprecations.json  (mirror of https://pqcmigration.online/data/deprecations.json)
// Output: data/deprecations.flat.json
//
// Every field is derived from the input. Nothing is added that the source does
// not state, and an unrecognised status string fails the build instead of
// guessing.

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(root, "data", "deprecations.json");
const OUT = join(root, "data", "deprecations.flat.json");

// Column names in the source differ per table; these are the three shapes it uses.
const GROUP_CATEGORY = {
  "Symmetric encryption": "symmetric",
  "112-bit symmetric standards": "symmetric",
  "Hash functions": "hash",
  "SHA-1 in FIPS modules": "hash",
  "AEAD / XOF": "aead",
};

function slug(s) {
  return String(s)
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/≥\s*/g, "")          // ">= 128-bit" and "≥ 128-bit" behave alike
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parseStatus(status) {
  const text = String(status).trim();

  if (text === "No replacement needed") {
    return { status: "not-affected", notAffected: true, deprecatedAfter: null, disallowedAfter: null };
  }
  if (text === "Already disallowed") {
    return { status: "already-disallowed", notAffected: false, deprecatedAfter: null, disallowedAfter: null };
  }

  const both = /^Deprecated (\d{4}) Disallowed (\d{4})$/.exec(text);
  if (both) {
    return {
      status: "deprecated",
      notAffected: false,
      deprecatedAfter: Number(both[1]),
      disallowedAfter: Number(both[2]),
    };
  }

  const only = /^Disallowed (\d{4})$/.exec(text);
  if (only) {
    return {
      status: "disallowed",
      notAffected: false,
      deprecatedAfter: null,
      disallowedAfter: Number(only[1]),
    };
  }

  throw new Error(`Unrecognised status string: ${JSON.stringify(text)}`);
}

function categoryFor(row, tableIndex) {
  if (tableIndex === 0) return "signature";
  if (tableIndex === 1) return "key-establishment";
  const mapped = GROUP_CATEGORY[row["Category"]];
  if (!mapped) throw new Error(`Unmapped category: ${JSON.stringify(row["Category"])}`);
  return mapped;
}

function familyFor(row, tableIndex) {
  // Tables 1 and 2 name the family in one of two columns; table 3 is category-level.
  return row["Algorithm family"] ?? row["Scheme"] ?? row["Category"];
}

function makeId({ category, family, strength, examples }) {
  // Public-key rows are told apart by family and strength; category-level rows
  // are told apart by what they list as examples.
  if (category === "signature" || category === "key-establishment") {
    return slug(`${category} ${family} ${strength ?? ""}`);
  }
  return slug(`${category} ${examples.length ? examples.join(" ") : family}`);
}

function examplesFor(value) {
  if (!value) return [];
  return String(value)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

const source = JSON.parse(await readFile(SRC, "utf8"));
const rows = [];

source.tables.forEach((table, tableIndex) => {
  for (const row of table.rows) {
    const category = categoryFor(row, tableIndex);
    const family = familyFor(row, tableIndex);
    const strength = row["Parameter strength"] ?? null;
    const strengths = strength ? /(\d+)/.exec(strength) : null;
    const examples = examplesFor(row["Examples"]);
    const parsed = parseStatus(row["Status"]);

    rows.push({
      id: makeId({ category, family, strength, examples }),
      category,
      family,
      strength,
      strengthBitsMinimum: strengths ? Number(strengths[1]) : null,
      examples,
      ...parsed,
    });
  }
});

// Stable order: by date, then category, then id — so diffs stay readable.
rows.sort((a, b) => {
  const da = a.disallowedAfter ?? 0;
  const db = b.disallowedAfter ?? 0;
  if (da !== db) return da - db;
  if (a.category !== b.category) return a.category.localeCompare(b.category);
  return a.id.localeCompare(b.id);
});

const out = JSON.stringify(rows, null, 2) + "\n";
const check = process.argv.includes("--check");

if (check) {
  const current = await readFile(OUT, "utf8").catch(() => "");
  if (current !== out) {
    console.error("data/deprecations.flat.json is stale — run `npm run build`");
    process.exit(1);
  }
  console.log(`flat data up to date (${rows.length} rows)`);
} else {
  await writeFile(OUT, out, "utf8");
  const dated = rows.filter((r) => r.disallowedAfter).length;
  console.log(`wrote ${rows.length} rows, ${dated} with a date, to data/deprecations.flat.json`);
}