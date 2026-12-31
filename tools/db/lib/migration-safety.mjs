// Offline Zero-Downtime migration guard (G1, expand -> backfill -> contract).
//
// Why: the API and the database are deployed separately, so a migration that drops/renames a
// column, rewrites a column type, or adds a NOT NULL column without a default breaks the
// previous application version during a rolling deploy (or takes a blocking lock on a large
// table). This scanner inspects the `Up` body of EF Core migration classes and fails on those
// operations. Existing legacy migrations are grandfathered through an explicit baseline file;
// any new migration must be additive or carry a reviewed `// migration-safety: allow <reason>`
// annotation on the invocation line (or the line directly above it).
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DESTRUCTIVE_METHODS = new Map([
  ['DropTable', 'drops a table'],
  ['DropColumn', 'drops a column'],
  ['RenameTable', 'renames a table'],
  ['RenameColumn', 'renames a column'],
  ['AlterColumn', 'alters a column (type/constraint rewrite)'],
  ['DropIndex', 'drops an index'],
  ['DropPrimaryKey', 'drops a primary key constraint'],
  ['DropForeignKey', 'drops a foreign key constraint'],
  ['DropUniqueConstraint', 'drops a unique constraint'],
  ['DropCheckConstraint', 'drops a check constraint'],
  ['DropSchema', 'drops a schema'],
  ['DropSequence', 'drops a sequence'],
  ['DropView', 'drops a view'],
  ['DropTrigger', 'drops a trigger'],
  ['DropFunction', 'drops a function'],
]);

const DESTRUCTIVE_SQL =
  /\b(DROP\s+(TABLE|COLUMN|INDEX|SCHEMA|CONSTRAINT|SEQUENCE|TYPE|TRIGGER|VIEW|FUNCTION|PRIMARY\s+KEY|FOREIGN\s+KEY)|ALTER\s+(COLUMN|TYPE)|ALTER\s+TABLE\b[^;]*\bDROP\b|TRUNCATE|RENAME\s+(TABLE|COLUMN|CONSTRAINT)|DELETE\s+FROM)\b/i;
const ALLOW_PATTERN = /migration-safety:\s*allow\s+([^\n*/]{8,})/i;

/**
 * If `source[index]` starts a C# comment or string/char literal, returns the index just after
 * it. Otherwise returns `null`. Handles line/block comments, regular and verbatim strings,
 * raw string literals (3+ quotes) and char literals so braces/parentheses inside them never
 * confuse the structural parsers below.
 */
function skipNonCode(source, index) {
  const ch = source[index];
  const next = source[index + 1];

  if (ch === '/' && next === '/') {
    let end = index + 2;
    while (end < source.length && source[end] !== '\n') end += 1;
    return end;
  }

  if (ch === '/' && next === '*') {
    const close = source.indexOf('*/', index + 2);
    return close < 0 ? source.length : close + 2;
  }

  // Verbatim string: @"..." (and $@"..." / @$"..." where the quote is preceded by @).
  if (ch === '@' && next === '"') {
    let cursor = index + 2;
    while (cursor < source.length) {
      if (source[cursor] === '"') {
        if (source[cursor + 1] === '"') {
          cursor += 2;
          continue;
        }
        return cursor + 1;
      }
      cursor += 1;
    }
    return source.length;
  }

  if (ch === '"') {
    // Raw string literal: """ ... """ (with at least three consecutive quotes).
    let quoteCount = 0;
    while (source[index + quoteCount] === '"') quoteCount += 1;
    if (quoteCount >= 3) {
      const delimiter = '"'.repeat(quoteCount);
      const close = source.indexOf(delimiter, index + quoteCount);
      return close < 0 ? source.length : close + quoteCount;
    }

    // Regular string literal with backslash escapes.
    let cursor = index + 1;
    while (cursor < source.length) {
      if (source[cursor] === '\\') {
        cursor += 2;
        continue;
      }
      if (source[cursor] === '"') return cursor + 1;
      cursor += 1;
    }
    return source.length;
  }

  // Interpolated regular string: $"..."
  if (ch === '$' && next === '"') {
    return skipRegularString(source, index + 1);
  }

  // Interpolated verbatim string: $@"..."
  if (ch === '$' && next === '@' && source[index + 2] === '"') {
    return skipNonCode(source, index + 1);
  }

  if (ch === "'") {
    let cursor = index + 1;
    while (cursor < source.length) {
      if (source[cursor] === '\\') {
        cursor += 2;
        continue;
      }
      if (source[cursor] === "'") return cursor + 1;
      cursor += 1;
    }
    return source.length;
  }

  return null;
}

function skipRegularString(source, quoteIndex) {
  let cursor = quoteIndex + 1;
  while (cursor < source.length) {
    if (source[cursor] === '\\') {
      cursor += 2;
      continue;
    }
    if (source[cursor] === '"') return cursor + 1;
    cursor += 1;
  }
  return source.length;
}

/** Extracts the balanced `{ ... }` body of `Up(MigrationBuilder migrationBuilder)`. */
export function extractUpBody(source) {
  const signature = /void\s+Up\s*\(\s*MigrationBuilder\s+\w+\s*\)/.exec(source);
  if (!signature) return '';
  const open = source.indexOf('{', signature.index + signature[0].length);
  if (open < 0) return '';
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    const skipped = skipNonCode(source, index);
    if (skipped !== null) {
      index = skipped - 1;
      continue;
    }
    const ch = source[index];
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(open + 1, index);
    }
  }
  return '';
}

/**
 * Finds `migrationBuilder.<Method>(...)` invocations with balanced parentheses and returns
 * `{ method, args, index }` entries. Handles nested generic arguments, lambdas and string
 * literals (regular, verbatim, raw, interpolated) containing parentheses/braces.
 */
export function extractInvocations(body) {
  const results = [];
  const marker = 'migrationBuilder.';
  let cursor = 0;
  while (cursor < body.length) {
    const skipped = skipNonCode(body, cursor);
    if (skipped !== null) {
      cursor = skipped;
      continue;
    }
    const start = body.indexOf(marker, cursor);
    if (start < 0) break;
    // The marker itself must not be hidden inside a string/comment; advance one char at a time
    // until we find a marker that starts at a code position.
    let preceding = cursor;
    let found = null;
    while (preceding <= start) {
      const skip = skipNonCode(body, preceding);
      if (skip !== null) {
        preceding = skip;
        continue;
      }
      if (preceding === start) {
        found = start;
        break;
      }
      preceding += 1;
    }
    if (found === null) {
      cursor = start + marker.length;
      continue;
    }

    let index = start + marker.length;
    const nameMatch = /^[A-Za-z_][A-Za-z0-9_]*/.exec(body.slice(index));
    if (!nameMatch) {
      cursor = index;
      continue;
    }
    const method = nameMatch[0];
    index += method.length;
    // Optional generic argument list: <string>, <Guid>, etc.
    if (body[index] === '<') {
      let depth = 0;
      for (; index < body.length; index += 1) {
        if (body[index] === '<') depth += 1;
        else if (body[index] === '>') {
          depth -= 1;
          if (depth === 0) {
            index += 1;
            break;
          }
        }
      }
    }
    while (/\s/.test(body[index] ?? '')) index += 1;
    if (body[index] !== '(') {
      cursor = index;
      continue;
    }
    const argsStart = index + 1;
    let depth = 0;
    let end = -1;
    for (let scan = index; scan < body.length; scan += 1) {
      const skipped = skipNonCode(body, scan);
      if (skipped !== null) {
        scan = skipped - 1;
        continue;
      }
      const ch = body[scan];
      if (ch === '(') depth += 1;
      else if (ch === ')') {
        depth -= 1;
        if (depth === 0) {
          end = scan;
          break;
        }
      }
    }
    if (end < 0) break;
    results.push({ method, args: body.slice(argsStart, end), index: start });
    cursor = end + 1;
  }
  return results;
}

function hasAllowAnnotation(body, index) {
  const lineStart = body.lastIndexOf('\n', index) + 1;
  const sameLine = body.slice(lineStart, index);
  if (ALLOW_PATTERN.test(sameLine)) return true;
  const previousLineStart = body.lastIndexOf('\n', lineStart - 2) + 1;
  const previousLine = body.slice(previousLineStart, lineStart);
  return ALLOW_PATTERN.test(previousLine);
}

/** Scans one migration source and returns `{ violations, warnings }`. */
export function scanMigrationSource(source, fileName = 'migration.cs') {
  const violations = [];
  const warnings = [];
  const body = extractUpBody(source);
  if (!body) return { violations, warnings };

  for (const invocation of extractInvocations(body)) {
    const line = body.slice(0, invocation.index).split('\n').length;
    const allowed = hasAllowAnnotation(body, invocation.index);
    const location = `${fileName}:Up+${line}`;

    if (DESTRUCTIVE_METHODS.has(invocation.method)) {
      if (!allowed) {
        violations.push({
          rule: `destructive-${invocation.method}`,
          file: fileName,
          line,
          message: `${invocation.method} ${DESTRUCTIVE_METHODS.get(invocation.method)} in Up; use expand/contract (add new, backfill, drop in a later deploy) or annotate // migration-safety: allow <reason>.`,
        });
      }
      continue;
    }

    if (invocation.method === 'AddColumn') {
      const nonNullable = /\bnullable\s*:\s*false\b/.test(invocation.args);
      const hasDefault = /\bdefault(Value|ValueSql)\s*:/.test(invocation.args);
      if (nonNullable && !hasDefault && !allowed) {
        violations.push({
          rule: 'add-column-not-null-without-default',
          file: fileName,
          line,
          message: 'AddColumn with nullable: false and no defaultValue/defaultValueSql breaks the previous app version and existing rows; add a default, make it nullable, or backfill first.',
        });
      }
      continue;
    }

    if (invocation.method === 'Sql') {
      if (DESTRUCTIVE_SQL.test(invocation.args)) {
        if (!allowed) {
          violations.push({
            rule: 'destructive-raw-sql',
            file: fileName,
            line,
            message: 'Raw SQL in Up contains a destructive/blocking statement (DROP/ALTER COLUMN/TRUNCATE/RENAME); split into expand/contract or annotate // migration-safety: allow <reason>.',
          });
        }
      } else if (/\bCREATE\s+(UNIQUE\s+)?INDEX\b/i.test(invocation.args) && !/\bCONCURRENTLY\b/i.test(invocation.args)) {
        warnings.push({
          rule: 'create-index-not-concurrent',
          file: fileName,
          line,
          message: 'CREATE INDEX without CONCURRENTLY can block writes on a large table.',
        });
      }
    }
  }

  return { violations, warnings };
}

/** Lists migration `.cs` files (excluding Designer/snapshot) under a module migrations folder. */
export function listMigrationFiles(migrationsDir) {
  if (!existsSync(migrationsDir)) return [];
  return readdirSync(migrationsDir)
    .filter((name) => name.endsWith('.cs') && !name.endsWith('.Designer.cs') && !name.endsWith('ModelSnapshot.cs'))
    .sort();
}

/** Scans every migration directory; returns flattened violations/warnings with absolute context. */
export function scanMigrationDirectories(directories, baseline = []) {
  const baselined = new Set(baseline);
  const violations = [];
  const warnings = [];
  const scanned = [];
  for (const directory of directories) {
    for (const file of listMigrationFiles(directory)) {
      const source = readFileSync(join(directory, file), 'utf8');
      scanned.push(file);
      if (baselined.has(file)) continue;
      const result = scanMigrationSource(source, file);
      violations.push(...result.violations);
      warnings.push(...result.warnings);
    }
  }
  return { scanned, violations, warnings };
}
