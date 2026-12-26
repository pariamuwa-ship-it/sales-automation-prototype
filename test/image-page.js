// Browser check: Make image in a card, save, and it is used. Run with test/mock-server.js on port 3111.
const { chromium } = require('/opt/node22/lib/node_modules/playwright'), assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  const err = []; p.on('pageerror', e => err.push(String(e)));
  await p.goto('http://localhost:3111/#content'); await p.waitForTimeout(700);
  await p.fill('#pwIn', 'pw123'); await p.click('#fPw .btn.primary'); await p.waitForTimeout(800);
  await p.click('.ct-card >> nth=0'); await p.waitForTimeout(300);
  await p.click('#kPic summary'); await p.fill('#kPicIdea', 'a happy shopkeeper'); await p.click('#kPicMake'); await p.waitForSelector('#kPicRm', { timeout: 20000 });
  await p.waitForFunction(() => document.querySelector('#kPic img').naturalWidth === 1200); assert.equal(await p.$eval('#kPrev img', (i) => i.naturalWidth), 1200, 'the preview shows the new picture');
  assert.match(await p.innerText('#kPicMsg'), /once you save/); await p.click('#kOk'); await p.waitForSelector('#dlgCard[open]', { state: 'hidden' });
  assert.match(await p.innerText('.ct-card >> nth=0'), /Own picture/); await p.click('.ct-card >> nth=0');
  await p.screenshot({ path: process.env.SHOT || '/tmp/pic.png' });
  assert.deepEqual(err, []); console.log('picture check passed'); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
