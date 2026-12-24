// Browser check: every lead row says where the lead stopped (reply, or last message sent when there is no reply). Own mock server (port 3118).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), cp = require('child_process');
const U = 'http://localhost:3118';
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT: '3118' } });
(async () => {
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1360, height: 900 } }), errors = []; p.on('pageerror', (e) => errors.push(String(e)));
  await p.clock.install(); await p.goto(U); await p.waitForTimeout(500);
  await p.fill('#pwIn', 'pw123'); await p.click('#fPw .btn.primary'); await p.waitForTimeout(400);
  const run = async (ms) => { for (let i = 0; i < ms; i += 1000) { await p.clock.runFor(1000); await p.waitForTimeout(30); } };
  const add = async (n, ph) => { await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); openAdd(); }); await p.fill('#aName', n); await p.fill('#aPhone', ph); await p.click('#wzNext'); await p.fill('#aBiz', 'Biz'); await p.fill('#aIndQ', 'salon'); await p.click('#wzNext'); await p.click('#wzAdd'); await p.waitForTimeout(150); };
  const rowOf = async (n) => { await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); }); return (await p.locator('tr', { hasText: n }).first().innerText()).replace(/\s+/g, ' '); };
  await p.evaluate(() => { location.hash = '#leads'; });
  await add('Quiet Quinn', '9876500031'); await add('Yes Yara', '9876500032'); await run(150000);
  const q = await rowOf('Quiet Quinn'); console.log(q);
  assert.match(q, /No reply yet: last sent .*Day \d/, 'a lead with no reply shows the last message sent');
  // Yara taps Yes: Interested, with the point where she stopped
  await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); const id = [...document.querySelectorAll('tr[data-id]')].find((r) => r.innerText.includes('Yes Yara')).dataset.id; openLead(id); });
  await p.click('[data-r="yes"]'); await p.waitForTimeout(300);
  const panel = await p.innerText('#dlgLead'); assert.match(panel, /Where they are: Said Yes after .*Awareness.*: Engagement messages go now/);
  await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  await p.click('#tabs [data-t="conversation"]'); await p.waitForTimeout(200);
  const y = await rowOf('Yes Yara'); console.log(y); assert.match(y, /Interested/); assert.match(y, /Said Yes after .*Awareness.*Engagement messages go now/);
  assert.deepEqual(errors, []); await b.close(); srv.kill(); console.log('stopped-tag checks passed');
})().catch((e) => { console.error(e); srv.kill(); process.exit(1); });
