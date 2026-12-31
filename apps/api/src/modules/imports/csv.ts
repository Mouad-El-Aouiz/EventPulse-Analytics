export interface CsvRecord {
  values: string[];
  line: number;
}

const BOM = '\uFEFF';

export function stripBom(value: string): string {
  return value.startsWith(BOM) ? value.slice(1) : value;
}

export function normalizeCsvText(value: string): string {
  return stripBom(value)
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n');
}

export function detectDelimiter(text: string): ',' | ';' {
  const firstLineEnd = text.indexOf('\n');
  const firstLine = firstLineEnd === -1 ? text : text.slice(0, firstLineEnd);

  let comma = 0;
  let semicolon = 0;
  let quoted = false;

  for (let index = 0; index < firstLine.length; index += 1) {
    const char = firstLine[index];

    if (char === '"') {
      if (quoted && firstLine[index + 1] === '"') {
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted) {
      if (char === ',') {
        comma += 1;
      } else if (char === ';') {
        semicolon += 1;
      }
    }
  }

  return semicolon > comma ? ';' : ',';
}

// Character-level state machine so quoted fields may contain delimiters, CRLF
// and embedded newlines without loading the whole document as an array.
export function* parseCsvRecords(text: string, delimiter: ',' | ';'): Generator<CsvRecord> {
  let field = '';
  let row: string[] = [];
  let quoted = false;
  let line = 1;
  let rowStartLine = 1;
  let atRowStart = true;

  const flushRow = (): CsvRecord | null => {
    // Empty lines are ignored, as spreadsheet exports commonly leave them
    // between sections; a row with delimiters (even empty cells) is kept.
    if (row.length === 0 && field.length === 0) {
      atRowStart = true;
      return null;
    }

    row.push(field);
    const record: CsvRecord = { values: row, line: rowStartLine };
    field = '';
    row = [];
    atRowStart = true;
    return record;
  };

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];

    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        if (char === '\n') {
          line += 1;
        }
        field += char;
      }

      continue;
    }

    if (char === '"') {
      if (atRowStart && field.length === 0) {
        quoted = true;
        atRowStart = false;
        continue;
      }

      // A quote inside an unquoted field is accepted literally; strict header
      // validation will reject the resulting value when it matters.
      field += char;
      atRowStart = false;
      continue;
    }

    if (char === delimiter) {
      row.push(field);
      field = '';
      atRowStart = true;
      continue;
    }

    if (char === '\n') {
      const record = flushRow();

      if (record !== null) {
        yield record;
      }

      line += 1;
      rowStartLine = line;
      continue;
    }

    if (char === '\r') {
      continue;
    }

    if (field.length === 0 && atRowStart && char !== undefined && char.trim().length === 0) {
      continue;
    }

    field += char;
    atRowStart = false;
  }

  if (quoted) {
    throw new CsvParseError('Unterminated quoted field');
  }

  const record = flushRow();

  if (record !== null) {
    yield record;
  }
}

export class CsvParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CsvParseError';
  }
}

function escapeCsvCell(value: string): string {
  // Prefix formula-like values to reduce spreadsheet formula-injection risk.
  const dangerous = /^[=+\-@\t\r]/.test(value);
  const escaped = dangerous ? `'${value}` : value;

  if (/[",;\r\n]/.test(escaped)) {
    return `"${escaped.replace(/"/g, '""')}"`;
  }

  return escaped;
}

export function serializeCsv(rows: readonly (readonly string[])[]): string {
  return rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(';')).join('\r\n');
}
