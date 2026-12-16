#!/usr/bin/env node
// Builds the candidate-cap search SQL the PoC measures, against the PoC schema.
//
// It models the *proposed* production shape (ADR-005 follow-up, S-03): a bounded candidate set
// chosen by the cheap FTS + substring predicate, ranked afterwards — instead of sorting every
// matching row. It also drops the read-model JOIN and carries the filter columns on the document,
// because the join forced a plan the planner could not use. Production (VehicleSearchSql) still
// runs the unbounded joined form until ADR-005 accepts this shape; the WHERE/ORDER semantics
// (branches, ranking keys, visibility, facets) are kept identical so the measured plan transfers.

function from(table) {
  return `poc_search.${table}_documents d`;
}

/**
 * Candidate-cap tuning (ADR-005 follow-up, S-03).
 *
 * `candidateCap` bounds how many matching rows the page query is allowed to pull into the
 * ranking step. Postgres computes the relevance sort for *every* matching row, so a broad
 * single-token query (~100k rows on the 1M set) costs seconds; capping the pre-rank set keeps
 * the work bounded while the outer ORDER BY still ranks the retained candidates. Broad queries
 * are internally homogeneous (all matches share the brand/fuel token), so the retained subset
 * does not change the top page; selective multi-token queries never reach the cap and stay exact.
 *
 * `countCap` bounds `SELECT count(*)`: below the cap the total is exact, at the cap it means
 * "cap or more" (the endpoint reports it honestly).
 */
export const DEFAULT_CANDIDATE_CAP = 500;
export const DEFAULT_COUNT_CAP = 1000;

const CANDIDATE_COLUMNS =
  'd.vehicle_id, d.search_text, d.model_year, d.brand_name, d.brand_slug, d.model_name, d.model_slug, d.power_hp';

// Dollar-quote a value so Persian text and tsquery quotes need no escaping.
function lit(value) {
  return `$vlr$${value}$vlr$`;
}

export function tokensOf(normalized) {
  return normalized.split(/\s+/).filter(Boolean);
}

/**
 * The production predicate (ADR-032 + ADR-027 visibility), with the same branches.
 *
 * `includeTrigram` controls the single-token `<%` (word_similarity) branch. It is an
 * index-hostile OR that forces a scan (pg_trgm exposes `<%` through GiST only, and the read model
 * indexes trigrams with GIN), so it is the expensive branch. Production only needs it to recover
 * typos/short partials, and those result sets are tiny — so the broad path runs the cheap
 * FTS+substring predicate and only falls back to the trigram branch when that set is selective.
 */
export function predicate(
  entry,
  { table = 'scale', requirePublished = false, includeTrigram = true } = {},
) {
  const normalized = entry.normalized;
  const singleToken = tokensOf(normalized).length === 1;

  const parts = [];
  parts.push(`(to_tsvector('simple', d.search_text) @@ to_tsquery('simple', ${lit(entry.tsquery)})`);
  parts.push(`OR d.search_text LIKE ${lit(`%${normalized}%`)} ESCAPE '\\'`);
  if (singleToken && includeTrigram) {
    parts.push(`OR ${lit(normalized)} <% d.search_text`);
  }
  parts.push(')');

  parts.push(requirePublished
    ? "AND d.publication_status = 'Published'"
    : "AND d.publication_status <> 'Archived'");

  const filters = entry.filters ?? {};
  if (filters.brand) {
    parts.push(`AND (d.brand_slug = ${lit(filters.brand)} OR d.brand_name = ${lit(filters.brand)})`);
  }
  if (filters.bodyType) parts.push(`AND d.body_type = ${lit(filters.bodyType)}`);
  if (filters.fuelType) parts.push(`AND d.fuel_type = ${lit(filters.fuelType)}`);

  return parts.join(' ');
}

function orderOnCandidates(entry) {
  return `
    CASE WHEN to_tsvector('simple', search_text) @@ to_tsquery('simple', ${lit(entry.tsquery)}) THEN 1 ELSE 0 END DESC,
    ts_rank_cd(to_tsvector('simple', search_text), to_tsquery('simple', ${lit(entry.tsquery)})) DESC,
    word_similarity(${lit(entry.normalized)}, search_text) DESC,
    model_year DESC,
    vehicle_id ASC`;
}

/** Explicit sorts operate on the candidate columns; null means relevance. */
function sortOrder(sort) {
  switch (String(sort ?? '').trim().toLowerCase()) {
    case 'brand': return 'brand_name ASC, model_name ASC, model_year DESC, vehicle_id ASC';
    case 'model': return 'model_name ASC, brand_name ASC, model_year DESC, vehicle_id ASC';
    case 'year': return 'model_year DESC, brand_slug ASC, model_slug ASC, vehicle_id ASC';
    case 'power': return 'power_hp DESC NULLS LAST, brand_slug ASC, model_slug ASC, vehicle_id ASC';
    default: return null;
  }
}

function candidateCap(options) {
  return options.candidateCap === null ? null : (options.candidateCap ?? DEFAULT_CANDIDATE_CAP);
}

function countCap(options) {
  return options.countCap === null ? null : (options.countCap ?? DEFAULT_COUNT_CAP);
}

export function countSql(entry, options = {}) {
  const table = options.table ?? 'scale';
  const cap = countCap(options);
  const where = predicate(entry, { includeTrigram: false, ...options });
  if (cap === null) {
    return `SELECT count(*) FROM ${from(table)} WHERE ${where}`;
  }
  return `SELECT count(*) FROM (SELECT 1 FROM ${from(table)} WHERE ${where} LIMIT ${cap}) t`;
}

export function pageSql(entry, options = {}) {
  const take = options.take ?? 24;
  const skip = options.skip ?? 0;
  const table = options.table ?? 'scale';
  const cap = candidateCap(options);
  const where = predicate(entry, { includeTrigram: false, ...options });
  const base = `SELECT ${CANDIDATE_COLUMNS} FROM ${from(table)} WHERE ${where}`;
  const candidates = cap === null ? base : `${base} LIMIT ${cap}`;
  const order = sortOrder(entry.sort ?? options.sort) ?? orderOnCandidates(entry);
  return `WITH candidates AS (${candidates}) SELECT vehicle_id FROM candidates ORDER BY ${order} LIMIT ${take} OFFSET ${skip}`;
}

/** Quality query: up to 20 ids (evaluated for Precision@10 and Recall@20). */
export function qualitySql(entry, options = {}) {
  return pageSql(entry, { table: 'curated', take: 20, skip: 0, candidateCap: 5000, ...options, includeTrigram: options.includeTrigram ?? true });
}

export function explain(sql) {
  return `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${sql};`;
}

/** Extracts the top-level JSON arrays from psql output (one per EXPLAIN), string-aware. */
export function extractJsonBlocks(text) {
  const blocks = [];
  let index = 0;

  while (index < text.length) {
    const start = text.indexOf('[', index);
    if (start === -1) break;

    let depth = 0;
    let inString = false;
    let escaped = false;
    let end = -1;

    for (let cursor = start; cursor < text.length; cursor += 1) {
      const character = text[cursor];
      if (inString) {
        if (escaped) escaped = false;
        else if (character === '\\') escaped = true;
        else if (character === '"') inString = false;
        continue;
      }

      if (character === '"') inString = true;
      else if (character === '[' || character === '{') depth += 1;
      else if (character === ']' || character === '}') {
        depth -= 1;
        if (depth === 0) {
          end = cursor;
          break;
        }
      }
    }

    if (end === -1) break;
    blocks.push(text.slice(start, end + 1));
    index = end + 1;
  }

  return blocks;
}

/** Extracts `Execution Time` values from psql output (one JSON block per EXPLAIN). */
export function parseExplainTimes(text) {
  const times = [];
  for (const block of extractJsonBlocks(text)) {
    try {
      const plan = JSON.parse(block);
      const root = Array.isArray(plan) ? plan[0] : plan;
      const value = root?.['Execution Time'] ?? root?.Plan?.['Actual Total Time'];
      if (Number.isFinite(value)) times.push(value);
    } catch {
      // ignore malformed blocks
    }
  }
  return times;
}