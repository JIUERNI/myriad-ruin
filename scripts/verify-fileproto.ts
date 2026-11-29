import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const INDEX_HTML = path.join(DIST_DIR, 'index.html');

function walkFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(full));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

function assertStaticBundle(): void {
  if (!fs.existsSync(INDEX_HTML)) {
    throw new Error(`Missing build output: ${INDEX_HTML}. Run "npm run build" first.`);
  }

  const html = fs.readFileSync(INDEX_HTML, 'utf8');
  if (/type\s*=\s*["']module["']/i.test(html)) {
    throw new Error('dist/index.html still contains type="module", which breaks file:// loading.');
  }
  if (/\bcrossorigin\b/i.test(html)) {
    throw new Error('dist/index.html still contains crossorigin attribute.');
  }

  const allFiles = walkFiles(DIST_DIR);
  const textTargets = allFiles.filter((f) => /\.(html|js|css)$/i.test(f));

  const violations: string[] = [];
  for (const file of textTargets) {
    const rel = path.relative(DIST_DIR, file);
    const content = fs.readFileSync(file, 'utf8');

    // Check for fetch( calls in bundled assets (excluding harmless property names if preceded by dot).
    const fetchMatch = content.match(/(?<![\w$.])fetch\s*\(/);
    if (fetchMatch) {
      violations.push(`${rel}: detected runtime fetch() call (${fetchMatch[0]})`);
    }

    // Check HTML/CSS/JS asset paths starting with "/" (excluding "//" comments in JS or protocol-free text).
    if (file.endsWith('.html')) {
      const absHtmlAttr = content.match(/\b(?:src|href)\s*=\s*["']\/[^"']*["']/i);
      if (absHtmlAttr) {
        violations.push(`${rel}: detected root-relative HTML asset path (${absHtmlAttr[0]})`);
      }
    }
    if (file.endsWith('.css')) {
      const absCssUrl = content.match(/url\(\s*["']?\/[^)"']*["']?\s*\)/i);
      if (absCssUrl) {
        violations.push(`${rel}: detected root-relative CSS url() (${absCssUrl[0]})`);
      }
    }
  }

  if (violations.length > 0) {
    throw new Error(`file:// static verification failed:\n- ${violations.join('\n- ')}`);
  }

  console.log(`[verify-fileproto] Static checks passed (${textTargets.length} asset files checked).`);
}

async function launchBrowser() {
  const candidates: Array<{ label: string; options: Parameters<typeof chromium.launch>[0] }> = [
    { label: 'playwright-chromium', options: { headless: true } },
    {
      label: 'system-google-chrome',
      options: { headless: true, executablePath: '/usr/bin/google-chrome' },
    },
  ];

  let lastError: unknown;
  for (const candidate of candidates) {
    try {
      const browser = await chromium.launch(candidate.options);
      console.log(`[verify-fileproto] Launched browser via ${candidate.label}`);
      return browser;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

async function assertFileProtocolSmoke(): Promise<void> {
  const fileUrl = pathToFileURL(INDEX_HTML).href;
  const browser = await launchBrowser();
  try {
    const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    const page = await context.newPage();

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedRequests: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('requestfailed', (req) => {
      failedRequests.push(`${req.url()} (${req.failure()?.errorText ?? 'failed'})`);
    });

    await page.goto(fileUrl, { waitUntil: 'load' });
    await page.waitForSelector('#root > *', { timeout: 5000 });

    const rootText = await page.locator('#root').innerText();
    if (!rootText.trim()) {
      throw new Error('#root rendered empty under file://');
    }

    if (consoleErrors.length > 0 || pageErrors.length > 0 || failedRequests.length > 0) {
      throw new Error(
        [
          'Playwright file:// smoke test reported runtime errors:',
          ...consoleErrors.map((e) => `  [console.error] ${e}`),
          ...pageErrors.map((e) => `  [pageerror] ${e}`),
          ...failedRequests.map((e) => `  [requestfailed] ${e}`),
        ].join('\n'),
      );
    }

    console.log(`[verify-fileproto] file:// smoke passed (${fileUrl}).`);
  } finally {
    await browser.close();
  }
}

async function main(): Promise<void> {
  assertStaticBundle();
  await assertFileProtocolSmoke();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
