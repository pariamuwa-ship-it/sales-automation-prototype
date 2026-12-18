// Browser check: Report page and renamed stages. Run with test/mock-server.js on port 3111.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errors = []; p.on('pageerror', e => errors.push(String(e)));
  await p.goto('http://localhost:3111/#report'); await p.waitForTimeout(800); await p.evaluate(()=>{const d=document.getElementById('dlgPw');if(d&&d.open)d.close()});
  console.log('cards:', (await p.$$eval('.rp-l', n => n.map(x => x.textContent))).join(', '));
  console.log('values:', (await p.$$eval('.rp-v', n => n.map(x => x.textContent))).join(', '));
  for (const m of ['days', 'product', 'source']) { await p.click(`[data-by="${m}"]`); await p.waitForTimeout(150); console.log(m, 'rows:', await p.$$eval('.rp-table tbody tr', n => n.length)); }
  await p.screenshot({ path: process.env.SHOT || '/tmp/report.png' });
  await p.goto('http://localhost:3111/#leads'); await p.waitForTimeout(600);
  console.log('tabs:', (await p.$$eval('#tabs button', n => n.map(x => x.textContent.replace(/\s+/g, ' ').trim()))).join(' | '));
  console.log('tinted cards:', await p.$$eval('.src-card.tint', n => n.length));
  await p.screenshot({ path: (process.env.SHOT || '/tmp/report.png').replace('report', 'leads') });
  console.log('errors', JSON.stringify(errors)); await b.close();
})();
