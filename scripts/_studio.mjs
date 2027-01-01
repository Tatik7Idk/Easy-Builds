import { chromium } from 'playwright';
/** opens the internal render stage and returns a `shot` helper */
export async function openStudio({ width = 1200, height = 800, url = process.env.STUDIO_URL ?? 'http://localhost:3000/studio' } = {}) {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('PAGE', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.error('CONSOLE', m.text()); });
  await page.goto(url); await page.waitForSelector('body[data-ready="1"]', { timeout: 30000, state: 'attached' }); await page.waitForTimeout(500);
  const shot = async (s, path, opt = {}) => { const r = await page.evaluate((q) => window.studio.shot(q), s); if (path) await page.screenshot({ path, ...opt }); return r; };
  return { browser, page, shot };
}
