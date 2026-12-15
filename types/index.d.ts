/**
 * Types for data/deprecations.flat.json — NIST IR 8547 deprecation dates.
 *
 * import type { DeprecationRecord } from "./types/index.js";
 */

export type Category = "signature" | "key-establishment" | "symmetric" | "hash" | "aead";

export type Status = "deprecated" | "disallowed" | "already-disallowed" | "not-affected";

export interface DeprecationRecord {
  /** Stable slug: `<category>-<family>-<strength>` for public-key rows. */
  id: string;
  category: Category;
  /** Left-column label as printed in the report, e.g. "Elliptic-curve DH & MQV". */
  family: string;
  /** "112-bit" or "≥ 128-bit", verbatim from the report. Null on category-level rows. */
  strength: string | null;
  /** 112 or 128, parsed out of `strength`. */
  strengthBitsMinimum: number | null;
  /** Parameter sets named in the report. Not exhaustive. */
  examples: string[];
  status: Status;
  /** True for rows included only to record that no action is needed. */
  notAffected: boolean;
  /**
   * Year after which the algorithm is deprecated: 2030 means deprecated from
   * 1 January 2031. Not a deadline to finish by.
   */
  deprecatedAfter: number | null;
  /** Same convention: 2035 means disallowed from 1 January 2036. */
  disallowedAfter: number | null;
}