/**
 * Production release packager:
 * 1. Runs `npm run build`
 * 2. Runs `npm run verify` (file:// Playwright verification)
 * 3. Audits dist/ for forbidden source maps / test artifacts
 * 4. Packages dist/* + bilingual README.txt at the root of release/fansheng-qianxiang-web.zip
 *
 * Usage: npm run package
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(WEB_ROOT, 'dist');
const RELEASE_DIR = path.join(WEB_ROOT, 'release');
const STAGING_DIR = path.join(RELEASE_DIR, '.staging');
const ZIP_PATH = path.join(RELEASE_DIR, 'fansheng-qianxiang-web.zip');

const README_TXT = `========================================================================
  繁生千相 · Myriad Ruin (Web Offline Edition)
========================================================================

【中文说明】
1. 压缩包结构：
   本压缩包根目录直接包含 index.html、css/、fonts/、js/ 与本 README.txt。
   请先将全部文件完整解压至任意本地文件夹，切勿只单独取出 index.html。

2. 如何游玩：
   解压后直接双击 index.html 即可在浏览器中离线运行（file:// 协议直开，
   无需启动任何本地服务器或安装额外依赖）。

3. 推荐浏览器：
   - Google Chrome 120+ / Microsoft Edge 120+ / Mozilla Firefox 120+
   - 推荐窗口或屏幕分辨率：1600 x 900 及以上桌面视口。

4. 存档与设置存放位置：
   - 自动/手动存档存放于当前浏览器本地存储（localStorage）：
     * 存档键：myriad_ruin.save.v1
     * 设置键：myriad_ruin.settings.v1（中/英文语言设置）
   - 若需跨浏览器、跨目录移动或长期备份进度，请在游戏中打开「卷宗 / 暂停」，
     使用「导出 JSON 存档」与「导入存档」功能。

5. 字体授权声明：
   - fonts/NotoSerifSC-Regular.woff2 由系统字体 Noto Serif CJK SC
     （思源宋体 / Source Han Serif SC，Regular 字重）按本项目实际文本字符子集化生成。
   - 授权协议：SIL Open Font License 1.1 (SIL OFL 1.1)。

------------------------------------------------------------------------

[English Guide]
1. Archive Layout:
   The root of this zip archive contains index.html, css/, fonts/, js/, and README.txt.
   Extract all files and subdirectories together into a folder before opening.

2. How to Play:
   Double-click index.html directly in your file manager to launch offline over file://
   (no local web server or runtime dependencies required).

3. Recommended Browsers:
   - Google Chrome 120+, Microsoft Edge 120+, or Mozilla Firefox 120+
   - Recommended viewport: 1600 x 900 or higher on desktop.

4. Save Data & Settings Storage:
   - Saves and language preferences are stored in browser localStorage:
     * Save slot key: myriad_ruin.save.v1
     * Settings key:  myriad_ruin.settings.v1
   - Notice: Some browsers isolate file:// localStorage per directory path. For
     portable backups, use "Export JSON Save" / "Import Save" in the Pause menu.

5. Font License Notice:
   - fonts/NotoSerifSC-Regular.woff2 is a character subset of Noto Serif CJK SC
     (Source Han Serif SC, Regular), licensed under the SIL Open Font License 1.1
     (SIL OFL 1.1).
========================================================================
`;

function runNpmScript(scriptName: string): void {
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  console.log(`[package] Running npm run ${scriptName}...`);
  execFileSync(npmCmd, ['run', scriptName], {
    cwd: WEB_ROOT,
    stdio: 'inherit',
  });
}

function walkFiles(dir: string, baseDir = dir): Array<{ rel: string; full: string; bytes: number }> {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: Array<{ rel: string; full: string; bytes: number }> = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, baseDir));
    } else if (entry.isFile()) {
      const stat = fs.statSync(full);
      results.push({
        rel: path.relative(baseDir, full).replaceAll('\\', '/'),
        full,
        bytes: stat.size,
      });
    }
  }
  return results.sort((a, b) => a.rel.localeCompare(b.rel));
}

function auditDist(): { files: Array<{ rel: string; full: string; bytes: number }>; totalBytes: number } {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error('dist/ directory missing after build.');
  }
  const files = walkFiles(DIST_DIR);
  const forbiddenPatterns = [/\.map$/i, /\.test\./i, /\.spec\./i, /vitest/i, /playwright/i, /\.ts$/i, /\.tsx$/i];

  let totalBytes = 0;
  for (const file of files) {
    totalBytes += file.bytes;
    for (const pattern of forbiddenPatterns) {
      if (pattern.test(file.rel)) {
        throw new Error(`Forbidden artifact found in dist/: ${file.rel}`);
      }
    }
  }

  const requiredFiles = ['index.html', 'js/app.js', 'css/app.css', 'fonts/NotoSerifSC-Regular.woff2'];
  const relSet = new Set(files.map((f) => f.rel));
  for (const req of requiredFiles) {
    if (!relSet.has(req)) {
      throw new Error(`Required production asset missing from dist/: ${req}`);
    }
  }

  console.log('[package] dist/ audit passed (no source maps or test artifacts):');
  for (const file of files) {
    console.log(`  - ${file.rel}: ${(file.bytes / 1024).toFixed(1)} KB`);
  }
  console.log(`[package] Total dist/ size: ${(totalBytes / 1024).toFixed(1)} KB (${(totalBytes / (1024 * 1024)).toFixed(2)} MB)`);
  return { files, totalBytes };
}

function createReleaseZip(): void {
  fs.mkdirSync(RELEASE_DIR, { recursive: true });
  fs.rmSync(STAGING_DIR, { recursive: true, force: true });
  fs.rmSync(ZIP_PATH, { force: true });

  fs.mkdirSync(STAGING_DIR, { recursive: true });
  try {
    fs.cpSync(DIST_DIR, STAGING_DIR, { recursive: true });
    fs.writeFileSync(path.join(STAGING_DIR, 'README.txt'), README_TXT, 'utf8');

    execFileSync('zip', ['-r', '-9', ZIP_PATH, '.'], {
      cwd: STAGING_DIR,
      stdio: 'inherit',
    });
    execFileSync('zip', ['-T', ZIP_PATH], {
      cwd: RELEASE_DIR,
      stdio: 'inherit',
    });
  } finally {
    fs.rmSync(STAGING_DIR, { recursive: true, force: true });
  }

  const zipBytes = fs.statSync(ZIP_PATH).size;
  console.log(
    `[package] Release archive ready: ${path.relative(WEB_ROOT, ZIP_PATH)} (${(zipBytes / 1024).toFixed(1)} KB / ${(zipBytes / (1024 * 1024)).toFixed(2)} MB)`,
  );
}

function main(): void {
  runNpmScript('build');
  runNpmScript('verify');
  auditDist();
  createReleaseZip();
}

main();
