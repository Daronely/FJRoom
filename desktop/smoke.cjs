// The workflow enables a local inspection port only for its disposable runner.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const pause = ms => new Promise(done => setTimeout(done, ms));

async function check() {
  const endpoint = 'http://127.0.0.1:9227';
  for (let i = 0; i < 45; i++) {
    const pages = await fetch(endpoint + '/json/list').then(r => r.json()).catch(() => []);
    if (pages.some(p => p.url.startsWith('https://fj.jx3.ir/'))) break;
    await pause(1000);
  }
  const browser = await chromium.connectOverCDP(endpoint);
  try {
    const page = browser.contexts().flatMap(c => c.pages()).find(p => p.url().startsWith('https://fj.jx3.ir/'));
    assert(page, 'FJRoom origin missing');
    await page.waitForSelector('#start:enabled');
    const initial = await page.locator('html').getAttribute('lang');
    await page.click('#language');
    assert.notEqual(await page.locator('html').getAttribute('lang'), initial);
    await page.click('#settings');
    await page.waitForSelector('#gain');
    await page.click('#closeSound');
    assert(await page.evaluate(() => !!(navigator.mediaDevices?.getUserMedia && window.RTCPeerConnection && window.indexedDB)));
  } finally {
    await browser.close();
  }
}
check().catch(e => {
  console.error('::error::' + e.message.split('\n')[0].slice(0, 160));
  process.exit(1);
});
