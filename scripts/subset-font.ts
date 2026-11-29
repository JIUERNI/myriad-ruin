/**
 * Scans runtime project strings (i18n tables, bundled JSON data, and non-comment
 * TS/TSX/CSS/HTML string content) to subset Noto Serif CJK SC (Source Han Serif SC,
 * SIL OFL 1.1) into public/fonts/NotoSerifSC-Regular.woff2 (target <= 500 KB) for
 * offline file:// delivery.
 *
 * Usage: npm run subset-font
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_ROOT = path.resolve(__dirname, '..');

const TTC_REGULAR_PATH = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc';
// In NotoSerifCJK-Regular.ttc: 0=JP, 1=KR, 2=SC, 3=TC, 4=HK
const SC_FACE_INDEX = 2;

const OUTPUT_DIR = path.join(WEB_ROOT, 'public', 'fonts');
const REGULAR_OUT = path.join(OUTPUT_DIR, 'NotoSerifSC-Regular.woff2');
const MAX_TOTAL_BYTES = 500 * 1024;

const SCAN_ROOTS = [
  path.join(WEB_ROOT, 'index.html'),
  path.join(WEB_ROOT, 'src', 'data', 'raw'),
  path.join(WEB_ROOT, 'src', 'i18n'),
  path.join(WEB_ROOT, 'src', 'platform'),
  path.join(WEB_ROOT, 'src', 'core'),
  path.join(WEB_ROOT, 'src', 'ui'),
];

const EXCLUDED_SUBPATHS = [
  `${path.sep}showcase${path.sep}`,
  `${path.sep}mockData.ts`,
];

const SCAN_EXTENSIONS = new Set(['.ts', '.tsx', '.css', '.html', '.json']);

function isExcluded(filePath: string): boolean {
  return EXCLUDED_SUBPATHS.some((frag) => filePath.includes(frag));
}

function collectFiles(entry: string, out: string[]): void {
  if (!fs.existsSync(entry) || isExcluded(entry)) return;
  const stat = fs.statSync(entry);
  if (stat.isFile()) {
    if (SCAN_EXTENSIONS.has(path.extname(entry).toLowerCase())) {
      out.push(entry);
    }
    return;
  }
  if (stat.isDirectory()) {
    for (const name of fs.readdirSync(entry)) {
      if (name === 'node_modules' || name === 'dist') continue;
      collectFiles(path.join(entry, name), out);
    }
  }
}

function stripComments(source: string, ext: string): string {
  if (ext === '.json') return source;
  if (ext === '.html') {
    return source.replace(/<!--[\s\S]*?-->/g, '');
  }
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/**
 * Extracts a single standalone SFNT (.otf/.ttf) buffer from a TrueType Collection (.ttc).
 */
function extractSfntFromTtc(ttc: Buffer, faceIndex: number): Buffer {
  const sig = ttc.toString('ascii', 0, 4);
  if (sig !== 'ttcf') {
    throw new Error(`Expected ttcf header, got ${sig}`);
  }
  const numFonts = ttc.readUInt32BE(8);
  if (faceIndex < 0 || faceIndex >= numFonts) {
    throw new RangeError(`Face index ${faceIndex} out of bounds (numFonts=${numFonts})`);
  }
  const sfntOffset = ttc.readUInt32BE(12 + faceIndex * 4);
  const numTables = ttc.readUInt16BE(sfntOffset + 4);
  const headerSize = 12 + numTables * 16;

  interface TableEntry {
    tag: Buffer;
    checksum: number;
    srcOffset: number;
    length: number;
    dstOffset: number;
    paddedLength: number;
  }

  const tables: TableEntry[] = [];
  let dataSize = 0;
  for (let i = 0; i < numTables; i++) {
    const recOffset = sfntOffset + 12 + i * 16;
    const tag = ttc.subarray(recOffset, recOffset + 4);
    const checksum = ttc.readUInt32BE(recOffset + 4);
    const srcOffset = ttc.readUInt32BE(recOffset + 8);
    const length = ttc.readUInt32BE(recOffset + 12);
    const paddedLength = (length + 3) & ~3;
    tables.push({
      tag,
      checksum,
      srcOffset,
      length,
      dstOffset: headerSize + dataSize,
      paddedLength,
    });
    dataSize += paddedLength;
  }

  const sfnt = Buffer.alloc(headerSize + dataSize);
  ttc.copy(sfnt, 0, sfntOffset, sfntOffset + 12);
  for (let i = 0; i < tables.length; i++) {
    const table = tables[i]!;
    const recOffset = 12 + i * 16;
    table.tag.copy(sfnt, recOffset);
    sfnt.writeUInt32BE(table.checksum, recOffset + 4);
    sfnt.writeUInt32BE(table.dstOffset, recOffset + 8);
    sfnt.writeUInt32BE(table.length, recOffset + 12);
    ttc.copy(sfnt, table.dstOffset, table.srcOffset, table.srcOffset + table.length);
  }
  return sfnt;
}

function collectCharset(): string {
  const files: string[] = [];
  for (const root of SCAN_ROOTS) {
    collectFiles(root, files);
  }
  const chars = new Set<string>();

  for (let code = 0x20; code <= 0x7e; code++) {
    chars.add(String.fromCodePoint(code));
  }
  const extraCommon =
    '0123456789·—…≥≤±×÷→←↑↓•「」『』【】《》〈〉（）〔〕、。，．：；！？“”‘’％‰〇一二三四五六七八九十百千万';
  for (const ch of extraCommon) {
    chars.add(ch);
  }

  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    const raw = fs.readFileSync(file, 'utf8');
    const content = stripComments(raw, ext);
    for (const ch of content) {
      const code = ch.codePointAt(0);
      if (code !== undefined && code >= 0x20) {
        chars.add(ch);
      }
    }
  }
  return Array.from(chars).sort().join('');
}

async function main(): Promise<void> {
  if (!fs.existsSync(TTC_REGULAR_PATH)) {
    throw new Error(`Missing source font at ${TTC_REGULAR_PATH}`);
  }
  const charset = collectCharset();
  const cjkCount = Array.from(charset).filter((ch) => {
    const cp = ch.codePointAt(0) ?? 0;
    return cp >= 0x4e00 && cp <= 0x9fff;
  }).length;

  console.log(`[subset-font] Collected ${charset.length} unique characters (${cjkCount} CJK ideographs).`);
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const regularOtf = extractSfntFromTtc(fs.readFileSync(TTC_REGULAR_PATH), SC_FACE_INDEX);
  // noLayoutClosure avoids pulling unused pan-CJK vertical/GSUB alternate glyphs (~265 KB vs ~490+ KB)
  const regularWoff2 = await subsetFont(regularOtf, charset, {
    targetFormat: 'woff2',
    noLayoutClosure: true,
  });
  fs.writeFileSync(REGULAR_OUT, regularWoff2);

  const kb = (regularWoff2.length / 1024).toFixed(1);
  console.log(
    `[subset-font] Wrote ${path.relative(WEB_ROOT, REGULAR_OUT)} (${kb} KB; limit ${(MAX_TOTAL_BYTES / 1024).toFixed(0)} KB).`,
  );
  if (regularWoff2.length > MAX_TOTAL_BYTES) {
    throw new Error(`Subset font ${kb} KB exceeds ${(MAX_TOTAL_BYTES / 1024).toFixed(0)} KB limit`);
  }
  console.log('[subset-font] Source: Noto Serif CJK SC (Source Han Serif SC), License: SIL OFL 1.1.');
}

main().catch((err) => {
  console.error('[subset-font] Failed:', err);
  process.exitCode = 1;
});
