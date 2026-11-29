import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_SOURCE_DATA_DIR = path.resolve(process.cwd(), '../../Myriad_Ruin/assets/data');
const TARGET_RAW_DIR = path.resolve(process.cwd(), 'src/data/raw');

function walkJsonFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkJsonFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.json')) {
      files.push(full);
    }
  }
  return files.sort();
}

function main(): void {
  const sourceDir = process.env.MYRIAD_RUIN_DATA_DIR
    ? path.resolve(process.env.MYRIAD_RUIN_DATA_DIR)
    : DEFAULT_SOURCE_DATA_DIR;

  if (!fs.existsSync(sourceDir)) {
    throw new Error(`Source data directory not found: ${sourceDir}`);
  }

  const sourceFiles = walkJsonFiles(sourceDir);
  if (sourceFiles.length !== 24) {
    throw new Error(`Expected 24 JSON files in ${sourceDir}, found ${sourceFiles.length}`);
  }

  fs.rmSync(TARGET_RAW_DIR, { recursive: true, force: true });
  fs.mkdirSync(TARGET_RAW_DIR, { recursive: true });

  for (const srcFile of sourceFiles) {
    const rel = path.relative(sourceDir, srcFile);
    const destFile = path.join(TARGET_RAW_DIR, rel);
    fs.mkdirSync(path.dirname(destFile), { recursive: true });
    const raw = fs.readFileSync(srcFile, 'utf8');
    // Validate JSON syntax during sync.
    JSON.parse(raw);
    fs.writeFileSync(destFile, raw, 'utf8');
  }

  console.log(`[sync-data] Synced ${sourceFiles.length} JSON files from ${sourceDir} -> ${TARGET_RAW_DIR}`);
}

main();
