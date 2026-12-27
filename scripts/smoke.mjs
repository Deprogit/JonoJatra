import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { server } from './serve.mjs';

const site = server('dist', '/JonoJatra/').listen(0, '127.0.0.1');
let browser;
try {
  await once(site, 'listening');
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
  await page.goto('http://127.0.0.1:' + site.address().port + '/JonoJatra/');
  await page.locator('#choices').getByText('৫৯ মিনিট').waitFor();
  await page.locator('#choices').getByText('৯৭ মিনিট').click();
  await page.locator('#totals').getByText(/৳৩৯/).waitFor();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.locator('#choices').getByText('৫৯ মিনিট').waitFor();
  for (const file of ['dhaka', 'district-map']) {
    assert.ok(await page.evaluate(async name =>
      (await fetch('./data/' + name + '.json')).ok, file), file);
  }
  assert.deepEqual(errors, []);
  console.log('Mobile route selection and offline reload passed under /JonoJatra/');
} finally {
  await browser?.close();
  site.close();
}
