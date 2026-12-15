# NIST IR 8547 deprecation dates, as JSON

[![validate](https://github.com/gfopcadmin-ops/nist-ir-8547-deprecation-json/actions/workflows/validate.yml/badge.svg)](https://github.com/gfopcadmin-ops/nist-ir-8547-deprecation-json/actions/workflows/validate.yml)
[![rows](https://img.shields.io/badge/rows-16-0e7490)](data/deprecations.flat.json)
[![license](https://img.shields.io/badge/license-CC0--1.0-0e7490)](LICENSE)

> Used by the [pqcmigration.online](https://pqcmigration.online/) checker.

A machine-readable copy of the retirement schedule in **NIST IR 8547** (final, 27 October 2026) — the report that ends the approved life of RSA, ECDSA, EdDSA, DH and ECDH.

Maintained next to the interactive checker at [pqcmigration.online](https://pqcmigration.online/). If a vendor tells you "RSA-2048 is fine until further notice", this file is the part where the date is written down.

## What the report says

- **Deprecated after 2030.** Usable, at the data owner's risk, with a migration plan on paper.
- **Disallowed after 2035.** No longer approved for protecting data.
- Both dates apply to quantum-vulnerable public-key algorithms at **every** approved strength: RSA-2048 through RSA-4096, ECDSA P-224/P-256/P-384/P-521, Ed25519/Ed448, finite-field DH, ECDH and MQV. The 2024 draft left the 128-bit-and-up sets open; the final report puts them on the same clock.
- **AES, SHA-2, SHA-3 and Ascon are not on the list.** SHA-1 was already disallowed and stays that way. Existing 112-bit symmetric deployments get a 2030 date of their own.
- Replacements the report names: **ML-KEM** (FIPS 203) for key establishment; **ML-DSA** (FIPS 204) and **SLH-DSA** (FIPS 205) for signatures.

## Files

| Path | Contents |
| --- | --- |
| `data/deprecations.json` | Dataset as published on the site, with provenance fields (`source_url`, `updated`, `license`, `canonical_url`) |
| `data/deprecations.csv` | The same rows, spreadsheet-shaped |
| `data/deprecations.flat.json` | One record per algorithm row, generated from the file above |
| `schema/deprecations.schema.json` | JSON Schema (2020-12) for the flat file |
| `types/index.d.ts` | TypeScript types for the same records |
| `scripts/build.mjs` | Regenerates the flat file. `node scripts/build.mjs --check` exits non-zero when it is stale |
| `scripts/validate.mjs` | Field-level checks: ids, enums, dates against status, record count against the source |
| `.github/workflows/validate.yml` | Runs both scripts on every push to `main` — no dependencies, no build step |

The flat file is derived, never hand-edited. If a status string in the source does not match a known pattern, the build fails rather than guessing.

## Use it

```bash
curl -s https://raw.githubusercontent.com/gfopcadmin-ops/nist-ir-8547-deprecation-json/main/data/deprecations.flat.json \
  | jq -r '.[] | select(.category == "signature") | "\(.id)\t\(.disallowedAfter)"'
```

```js
import { readFile } from "node:fs/promises";

const rows = JSON.parse(await readFile("data/deprecations.flat.json", "utf8"));
const expiring = rows.filter((r) => r.disallowedAfter && r.disallowedAfter <= 2035);
```

## Fields

| Field | Meaning |
| --- | --- |
| `id` | Stable slug, `<category>-<family>-<strength>` for public-key rows, `<category>-<examples>` for category rows |
| `category` | `signature`, `key-establishment`, `symmetric`, `hash`, `aead` |
| `family` / `scheme` label | As printed in the report's left column, e.g. `Elliptic-curve DH & MQV` |
| `strength` | `112-bit` or `≥ 128-bit`, verbatim |
| `strengthBitsMinimum` | `112` or `128`, parsed out of `strength` |
| `examples` | Parameter sets named in the report. Not an exhaustive list of what exists |
| `status` | `deprecated`, `disallowed`, `already-disallowed`, `not-affected` |
| `deprecatedAfter` | Year. `2030` reads **"deprecated after 2030"** — deprecated from 1 January 2031 |
| `disallowedAfter` | Year, same convention: `2035` means disallowed from 1 January 2036 |
| `notAffected` | `true` for rows included only to say no action is needed |

One caution on the year fields: NIST writes "after 2030", not "by 2030". Code that treats `deprecatedAfter` as a deadline to finish by will be a year late.

## What is not here

- **No per-algorithm exceptions.** The report sets two dates, not a table of carve-outs.
- **No agency deadlines.** EO 14412 and OMB M-26-15 put US federal key establishment at 31 December 2030 and signatures at 31 December 2031 — earlier than IR 8547 and narrower in scope. CNSA 2.0 runs on its own 2027/2030/2035 milestones. Both are summarised at [pqcmigration.online/frameworks/](https://pqcmigration.online/frameworks/), not in this data.
- **No inventory mapping.** Deciding which of your endpoints is affected is a CBOM job; see [the CBOM guide](https://pqcmigration.online/guides/cbom-discovery-guide.html).

## Provenance

- Source: NIST IR 8547 (final), <https://csrc.nist.gov/pubs/ir/8547/final>, published 27 October 2026.
- Dataset updated 2026-12-05. This mirror 2026-12-15.
- If NIST revises the report, the site copy changes first and this repository follows.

## Not affiliated with NIST

An independent compilation of a public document. Read the report itself before you base a procurement decision on a JSON file, this one included.

## License

[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) — public domain. No attribution required; a link back is welcome.