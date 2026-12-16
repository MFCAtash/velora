#!/usr/bin/env node
// Builds the exact SQL the catalog read path runs (VehicleSearchSql), against the PoC schema.
// Kept parallel to the production WHERE/ORDER so the measured plan is meaningful.

function from(table) {
  return `poc_search.${table}_documents d JOIN poc_search.${table}_vehicles v ON v.vehicle_id = d.vehicle_id`;
}

// Dollar-quote a value so Persian text and tsquery quotes need no escaping.
function lit(value) {
  return `$vlr$${value}$vlr$`;
}

export function tokensOf(normalized) {
  return normalized.split(/\s+/).filter(Boolean);
}

/** The production predicate (ADR-032 + ADR-027 visibility), with the same branches. */
export function predicate(entry, { table = 'scale', requirePublished = false } = {}) {
  const normalized = entry.normalized;
  const singleToken = tokensOf(normalized).length === 1;

  const parts = [];
  parts.push(`(to_tsvector('simple', d.search_text) @@ to_tsquery('simple', ${lit(entry.tsquery)})`);
  parts.push(`OR d.search_text LIKE ${lit(`%${normalized}%`)} ESCAPE '\\'`);
  if (singleToken) {
    parts.push(`OR ${lit(normalized)} <% d.search_text`);
  }
  parts.push(')');

  parts.push(requirePublished
    ? "AND v.publication_status = 'Published'"
    : "AND v.publication_status <> 'Archived'");

  const filters = entry.filters ?? {};
  if (filters.brand) {
    parts.push(`AND (v.brand_slug = ${lit(filters.brand)} OR v.brand_name = ${lit(filters.brand)})`);
  }
  if (filters.bodyType) parts.push(`AND v.body_type = ${lit(filters.bodyType)}`);
  if (filters.fuelType) parts.push(`AND v.fuel_type = ${lit(filters.fuelType)}`);

  return parts.join(' ');
}

function order(entry) {
  return `
    CASE WHEN to_tsvector('simple', d.search_text) @@ to_tsquery('simple', ${lit(entry.tsquery)}) THEN 1 ELSE 0 END DESC,
    ts_rank_cd(to_tsvector('simple', d.search_text), to_tsquery('simple', ${lit(entry.tsquery)})) DESC,
    word_similarity(${lit(entry.normalized)}, d.search_text) DESC,
    v.model_year DESC,
    v.vehicle_id ASC`;
}

export function countSql(entry, options = {}) {
  return `SELECT count(*) FROM ${from(options.table ?? 'scale')} WHERE ${predicate(entry, options)}`;
}

export function pageSql(entry, options = {}) {
  const take = options.take ?? 24;
  const skip = options.skip ?? 0;
  return `SELECT d.vehicle_id FROM ${from(options.table ?? 'scale')} WHERE ${predicate(entry, options)} ORDER BY ${order(entry)} LIMIT ${take} OFFSET ${skip}`;
}

/** Quality query: up to 20 ids (evaluated for Precision@10 and Recall@20). */
export function qualitySql(entry, options = {}) {
  return `SELECT d.vehicle_id FROM ${from(options.table ?? 'curated')} WHERE ${predicate(entry, options)} ORDER BY ${order(entry)} LIMIT 20`;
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