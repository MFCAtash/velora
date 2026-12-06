/**
 * Minimal RFC 4180 CSV reader/writer used by the VELOXIA data tooling.
 *
 * It intentionally supports only what the price pipeline needs: quoted fields,
 * escaped quotes, embedded commas/newlines and CRLF or LF input. Keeping this
 * dependency-free avoids pulling a parser into the data tooling workspace.
 */

/** Parses a CSV document into an array of records keyed by the header row. */
export function parseCsv(text) {
  const rows = parseRows(text.replace(/^\uFEFF/, ''));
  if (rows.length === 0) {
    return { header: [], records: [] };
  }

  const header = rows[0].map((name) => name.trim());
  const records = rows
    .slice(1)
    .filter((row) => row.some((value) => value.trim() !== ''))
    .map((row) => {
      const record = {};
      for (let index = 0; index < header.length; index += 1) {
        record[header[index]] = (row[index] ?? '').trim();
      }
      return record;
    });

  return { header, records };
}

/** Serialises records using the provided header order. */
export function serializeCsv(header, records) {
  const lines = [header.map(escapeField).join(',')];
  for (const record of records) {
    lines.push(header.map((key) => escapeField(record[key] ?? '')).join(','));
  }
  return `${lines.join('\n')}\n`;
}

function parseRows(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let index = 0;

  while (index < text.length) {
    const char = text[index];

    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 2;
          continue;
        }
        quoted = false;
        index += 1;
        continue;
      }
      field += char;
      index += 1;
      continue;
    }

    if (char === '"') {
      quoted = true;
      index += 1;
      continue;
    }

    if (char === ',') {
      row.push(field);
      field = '';
      index += 1;
      continue;
    }

    if (char === '\r') {
      index += 1;
      continue;
    }

    if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      index += 1;
      continue;
    }

    field += char;
    index += 1;
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function escapeField(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Parses a boolean-ish CSV value, returning undefined when the cell is blank. */
export function parseOptionalBoolean(value) {
  if (value == null || String(value).trim() === '') {
    return undefined;
  }
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'yes', 'y'].includes(normalized)) {
    return true;
  }
  if (['false', '0', 'no', 'n'].includes(normalized)) {
    return false;
  }
  throw new Error(`Expected a boolean value but received "${value}".`);
}

/** Parses an optional non-negative amount. */
export function parseOptionalAmount(value, field) {
  if (value == null || String(value).trim() === '') {
    return null;
  }
  const normalized = String(value).replace(/[,$\s]/g, '');
  const amount = Number(normalized);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error(`${field} must be a non-negative number (received "${value}").`);
  }
  return amount;
}
