import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_CSV_PATH = path.resolve(process.cwd(), '../../Myriad_Ruin/assets/i18n/ui.csv');
const TARGET_I18N_DIR = path.resolve(process.cwd(), 'src/i18n');

/**
 * RFC-4180 CSV parser supporting quoted fields, escaped quotes (""), CRLF/LF, and embedded newlines.
 */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const input = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (input[i + 1] === '\n') {
        i++;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

function main(): void {
  const csvPath = process.env.MYRIAD_RUIN_CSV_PATH
    ? path.resolve(process.env.MYRIAD_RUIN_CSV_PATH)
    : DEFAULT_CSV_PATH;

  if (!fs.existsSync(csvPath)) {
    throw new Error(`Source CSV not found: ${csvPath}`);
  }

  const rawCsv = fs.readFileSync(csvPath, 'utf8');
  const rows = parseCsv(rawCsv);
  if (rows.length < 2) {
    throw new Error(`CSV has no data rows: ${csvPath}`);
  }

  const header = rows[0]!;
  const keyIdx = header.indexOf('keys');
  const enIdx = header.indexOf('en');
  const zhIdx = header.indexOf('zh_CN');
  if (keyIdx < 0 || enIdx < 0 || zhIdx < 0) {
    throw new Error(`Unexpected CSV header: ${JSON.stringify(header)}`);
  }

  const zh: Record<string, string> = {};
  const en: Record<string, string> = {};

  for (let i = 1; i < rows.length; i++) {
    const cols = rows[i]!;
    const key = cols[keyIdx] ?? '';
    if (!key) {
      continue;
    }
    const zhVal = cols[zhIdx] ?? '';
    const enVal = cols[enIdx] ?? '';
    zh[key] = zhVal || key;
    en[key] = enVal || zhVal || key;
  }

  fs.mkdirSync(TARGET_I18N_DIR, { recursive: true });
  fs.writeFileSync(path.join(TARGET_I18N_DIR, 'zh.json'), `${JSON.stringify(zh, null, 2)}\n`, 'utf8');
  fs.writeFileSync(path.join(TARGET_I18N_DIR, 'en.json'), `${JSON.stringify(en, null, 2)}\n`, 'utf8');

  console.log(`[csv-to-i18n] Generated zh.json & en.json (${Object.keys(zh).length} keys) from ${csvPath}`);
}

main();
