import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Page } from 'playwright';

const DIST_HTML = path.resolve(process.cwd(), 'dist', 'index.html');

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
      console.log(`[verify-p2] Launched browser via ${candidate.label}`);
      return browser;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

async function waitForUiSettled(page: Page): Promise<void> {
  // AnimationDirector briefly locks pointer events while playing ritual/card animations.
  await page.waitForFunction(
    () => {
      const lockEl = document.querySelector('[aria-busy="true"]');
      return !lockEl;
    },
    { timeout: 10000 },
  );
  await page.waitForTimeout(80);
}

async function main(): Promise<void> {
  if (!fs.existsSync(DIST_HTML)) {
    throw new Error(`Missing ${DIST_HTML}; run npm run build first.`);
  }

  const fileUrl = pathToFileURL(DIST_HTML).href;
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
    await waitForUiSettled(page);

    // 1. MainMenu -> LineageSelect
    await page.getByRole('button', { name: /开始新局|New Run/ }).click();
    await waitForUiSettled(page);

    // 2. LineageSelect -> GameMap (Month 1)
    await page.getByRole('button', { name: /直接盖印入局/ }).click();
    await waitForUiSettled(page);
    await page.getByRole('button', { name: /结束第 1 月/ }).waitFor({ timeout: 5000 });
    console.log('[verify-p2] Reached Month 1 GameMap');

    // 3. Open LocationDetail ("酒馆"), commit an action card into an empty slot, return to map
    const tavernNode = page.locator('button[data-drop-slot="loc:tavern"]').first();
    await tavernNode.waitFor({ timeout: 5000 });
    await tavernNode.click();
    await waitForUiSettled(page);

    // Click first empty slot in LocationDetail (commits action card directly)
    const emptySlot = page.locator('.fs-slot--empty').first();
    await emptySlot.waitFor({ timeout: 5000 });
    await emptySlot.click();
    await waitForUiSettled(page);

    // Verify slot is now occupied in the rendered LocationDetailScreen
    await page.getByText(/已置「/).first().waitFor({ timeout: 5000 });

    // Return to GameMap
    await page.getByRole('button', { name: /返回舆图|Back to Map/ }).click();
    await waitForUiSettled(page);
    await page.getByRole('button', { name: /结束第 1 月/ }).waitFor({ timeout: 5000 });
    console.log('[verify-p2] Committed card at LocationDetail & returned to GameMap');

    // 4. Advance Month 1 -> Month 2 -> Month 3 -> Month 4
    for (const month of [1, 2, 3]) {
      const endBtn = page.getByRole('button', { name: new RegExp(`结束第\\s*${month}\\s*月`) });
      await endBtn.waitFor({ timeout: 5000 });
      await endBtn.click();
      await waitForUiSettled(page);

      // Drain any month events (select first enabled option, then execute check or confirm) until MonthReport appears
      const nextMonthBtn = page.getByRole('button', { name: new RegExp(`步入第\\s*${month + 1}\\s*月`) });
      for (let guard = 0; guard < 16; guard++) {
        if (await nextMonthBtn.isVisible().catch(() => false)) {
          break;
        }
        const enabledOpt = page.locator('.fs-event-opt:not([disabled])').first();
        if (await enabledOpt.isVisible().catch(() => false)) {
          const selectedDisabled = await page.locator('.fs-event-opt.is-selected[disabled]').isVisible().catch(() => false);
          const hasSelected = await page.locator('.fs-event-opt.is-selected').isVisible().catch(() => false);
          if (selectedDisabled || !hasSelected) {
            await enabledOpt.click();
            await waitForUiSettled(page);
          }
          const confirmBtn = page.getByRole('button', { name: /确认执行：/ });
          if (
            (await confirmBtn.isVisible().catch(() => false)) &&
            (await confirmBtn.isDisabled().catch(() => false))
          ) {
            await enabledOpt.click();
            await waitForUiSettled(page);
          }
        }

        const checkBtn = page.locator('.fs-check').getByRole('button', { name: /执行检定/ });
        if ((await checkBtn.isVisible().catch(() => false)) && (await checkBtn.isEnabled().catch(() => false))) {
          await checkBtn.click();
          await waitForUiSettled(page);
          continue;
        }
        const eventConfirmBtn = page.getByRole('button', { name: /确认执行：/ });
        if (
          (await eventConfirmBtn.isVisible().catch(() => false)) &&
          (await eventConfirmBtn.isEnabled().catch(() => false))
        ) {
          await eventConfirmBtn.click();
          await waitForUiSettled(page);
          continue;
        }
        await page.waitForTimeout(200);
      }

      try {
        await nextMonthBtn.waitFor({ timeout: 5000 });
      } catch (err) {
        const text = await page.locator('#root').innerText();
        throw new Error(`Month ${month} did not reach MonthReport. Page text:\n${text}`, {
          cause: err,
        });
      }
      await nextMonthBtn.click();
      await waitForUiSettled(page);
      console.log(`[verify-p2] Completed Month ${month} -> entered Month ${month + 1}`);
    }

    // 5. Verify Month 4 Map is active & test PauseMenu overlay
    await page.getByRole('button', { name: /结束第 4 月/ }).waitFor({ timeout: 5000 });
    await page.getByRole('button', { name: /卷宗 \/ 暂停/ }).click();
    await waitForUiSettled(page);
    await page.getByRole('button', { name: /继续此局/ }).click();
    await waitForUiSettled(page);
    await page.getByRole('button', { name: /结束第 4 月/ }).waitFor({ timeout: 5000 });
    console.log('[verify-p2] Verified Month 4 GameMap + PauseMenu toggle');

    if (consoleErrors.length > 0 || pageErrors.length > 0 || failedRequests.length > 0) {
      throw new Error(
        [
          'Playwright playthrough reported runtime errors:',
          ...consoleErrors.map((e) => `  [console.error] ${e}`),
          ...pageErrors.map((e) => `  [pageerror] ${e}`),
          ...failedRequests.map((e) => `  [requestfailed] ${e}`),
        ].join('\n'),
      );
    }

    console.log('[verify-p2] Playthrough passed with 0 console/page/request errors.');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
