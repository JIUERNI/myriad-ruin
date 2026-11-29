/**
 * 手动跑一把：file:// 打开 dist，点「开始新局」→ 选家世 → 进地图，截图 + 抓控制台错误。
 * 只在本地验证用，不进产物。
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';

const ROOT = path.resolve(process.cwd());
const INDEX = path.join(ROOT, 'dist', 'index.html');
const OUT = path.join(ROOT, 'artifacts');

async function main(): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  await page.goto(pathToFileURL(INDEX).href);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, '01_main_menu.png') });

  const clickByText = async (text: string, timeout = 6000): Promise<boolean> => {
    const el = page.getByText(text, { exact: false }).first();
    try {
      await el.waitFor({ state: 'visible', timeout });
      await el.click();
      return true;
    } catch {
      return false;
    }
  };

  const started = await clickByText('开始新局');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, '02_after_start.png') });

  // 家世页：选一张卡，再「以此开局」
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, '03_lineage.png') });
  const confirmed = await clickByText('以此开局');
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(OUT, '04_map.png') });

  // 地图上点一个地点
  const opened = await clickByText('酒馆');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, '05_location.png') });

  console.log(JSON.stringify({ started, confirmed, opened, errors: errors.slice(0, 8) }, null, 1));
  await browser.close();
}

main().catch((e) => {
  console.error('FAILED', e);
  process.exit(1);
});
