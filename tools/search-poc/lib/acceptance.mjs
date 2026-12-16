#!/usr/bin/env node
// ADR-005 acceptance criteria that Precision/Recall alone do not capture, computed from the raw
// quality rows so they can be recomputed without re-running the database benchmark.
//
//   aliasIdentical — «BMW» / «بی ام و» / «ب ام و» must return the same document set.
//   typoRecovery   — a one-character typo must not degrade results:
//                      * precision@5 == 1 (the top-5 carries no irrelevant document), and
//                      * when the ground truth is ≤ 5 documents, all of them are inside the top-5.

export const ALIAS_GROUP = ['q02', 'q03', 'q04'];
export const TYPO_GROUP = ['q07', 'q08'];

function signature(row) {
  return [...row.returned].sort().join('|');
}

export function aliasIdentical(rows) {
  const group = ALIAS_GROUP.map((id) => rows.find((row) => row.id === id)).filter(Boolean);
  const reference = group[0];
  const pass = group.length === ALIAS_GROUP.length
    && group.every((row) => signature(row) === signature(reference));
  return {
    pass,
    queries: group.map((row) => ({ id: row.id, query: row.query, results: row.returned.length })),
  };
}

export function typoRecovery(rows) {
  const queries = TYPO_GROUP.map((id) => rows.find((row) => row.id === id))
    .filter(Boolean)
    .map((row) => {
      const top5 = row.returned.slice(0, 5);
      const relevant = top5.filter((id) => row.expected.includes(id)).length;
      const precision5 = top5.length === 0 ? 0 : relevant / top5.length;
      const allExpectedInTop5 = row.expected.every((id) => top5.includes(id));
      return {
        id: row.id,
        query: row.query,
        expectedCount: row.expected.length,
        returnedInTop5: top5.length,
        precision5: round(precision5),
        allExpectedInTop5,
        pass: precision5 === 1 && (row.expected.length > 5 || allExpectedInTop5),
      };
    });

  return { pass: queries.length === TYPO_GROUP.length && queries.every((row) => row.pass), queries };
}

export function acceptance(rows) {
  const alias = aliasIdentical(rows);
  const typo = typoRecovery(rows);
  return { aliasIdentical: alias, typoRecovery: typo, pass: alias.pass && typo.pass };
}

function round(value) {
  return Math.round(value * 10000) / 10000;
}
