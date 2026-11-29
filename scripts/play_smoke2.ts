/**
 * 第二轮：进地点 → 结束第 1 月 → 月报。只本地验证，不进产物。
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
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  await page.goto(pathToFileURL(INDEX).href);
  await page.waitForTimeout(1000);
  await page.getByText('开始新局', { exact: false }).first().click();
  await page.waitForTimeout(1400);
  await page.getByText('以此开局', { exact: false }).first().click();
  await page.waitForTimeout(1600);

  // 进酒馆：地图上的地点块是 button，文字里带「酒馆」
  const tavern = page.locator('button', { hasText: '酒馆' }).first();
  let tavernOk = false;
  try {
    await tavern.waitFor({ state: 'visible', timeout: 4000 });
    await tavern.click();
    tavernOk = true;
  } catch {
    tavernOk = false;
  }
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, '06_tavern.png') });

  // 返回地图，结束第 1 月
  const back = page.locator('button', { hasText: '返回' }).first();
  if (await back.count()) {
    await back.click();
    await page.waitForTimeout(900);
  }
  const endMonth = page.locator('button', { hasText: '结束第' }).first();
  let endOk = false;
  if (await endMonth.count()) {
    await endMonth.click();
    endOk = true;
    await page.waitForTimeout(2000);
  }
  await page.screenshot({ path: path.join(OUT, '07_month_report.png') });

  console.log(JSON.stringify({ tavernOk, endOk, errors: errors.slice(0, 8) }, null, 1));
  await browser.close();
}

main().catch((e) => {
  console.error('FAILED', e);
  process.exit(1);
});
