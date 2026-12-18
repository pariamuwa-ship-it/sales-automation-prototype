// Browser check: Make image in a card, then Use this picture. Run with test/mock-server.js on port 3111.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  const err = []; p.on('pageerror', e => err.push(String(e)));
  await p.goto('http://localhost:3111/#content'); await p.waitForTimeout(700);
  await p.fill('#pwIn', 'pw123'); await p.click('#fPw .btn.primary'); await p.waitForTimeout(800);
  await p.click('.pg-slot >> nth=0'); await p.waitForTimeout(300);
  await p.fill('#kPicIdea', 'a happy shopkeeper'); await p.click('#kPicMake'); await p.waitForSelector('#kPicUse', { timeout: 20000 });
  const src = await p.$eval('#kPic img', i => i.getAttribute('src')); console.log('new picture src:', src.replace(/id=.*/, 'id=…'));
  console.log('picture loads:', await p.$eval('#kPic img', i => new Promise(r => { if (i.complete) r(i.naturalWidth); else i.onload = () => r(i.naturalWidth); })));
  await p.click('#kPicUse'); await p.waitForTimeout(200);
  console.log('hint:', await p.$eval('#kPic .hint', h => h.textContent));
  console.log('preview uses it:', (await p.$eval('#kPrev img', i => i.getAttribute('src'))).startsWith('api/image?id='));
  await p.screenshot({ path: process.env.SHOT || '/tmp/pic.png' });
  console.log('errors', JSON.stringify(err)); await b.close();
})();
