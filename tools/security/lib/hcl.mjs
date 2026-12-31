// Minimal HCL block extractor for text-level security guardrails.
// Extracts a top-level `resource "type" "name" { ... }` / `data "type" "name" { ... }`
// block (with balanced braces, skipping strings and comments) so assertions can be
// scoped to a single resource instead of matching anywhere in the file.

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function hclBlock(text, header) {
  if (typeof text !== 'string' || typeof header !== 'string') return null;
  const pattern = new RegExp(`^[ \\t]*${escapeRegExp(header)}[ \\t]*\\{`, 'm');
  const match = pattern.exec(text);
  if (!match) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = match.index; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i += 1;
      }
      continue;
    }
    if (inString) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        escaped = true;
        continue;
      }
      if (ch === '"') inString = false;
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '#' || (ch === '/' && next === '/')) {
      inLineComment = true;
      if (ch === '/') i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i += 1;
      continue;
    }

    if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(match.index, i + 1);
    }
  }

  return null;
}
