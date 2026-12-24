// Browser check: a lead on the do-not-contact list can be allowed again from its panel, without a reset (other leads and content stay). Starts its own mock server (port 3114).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), cp = require('child_process');
const U = 'http://localhost:3114';
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT: '3114' } });
(async () => {
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1360, height: 900 } }), errors = []; p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(U); await p.waitForTimeout(500);
  await p.fill('#pwIn', 'pw123'); await p.click('#fPw .btn.primary'); await p.waitForTimeout(1500);
  const add = async (n, ph) => { await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); openAdd(); }); await p.fill('#aName', n); await p.fill('#aPhone', ph); await p.click('#wzNext'); await p.fill('#aBiz', 'Biz'); await p.fill('#aIndQ', 'salon'); await p.click('#wzNext'); await p.click('#wzAdd'); await p.waitForTimeout(200); };
  const lead = (n) => p.evaluate((n) => (window.dispatchEvent(new Event('beforeunload')), JSON.parse(localStorage.getItem('amuwa_sales_proto_v1'))).leads.find((l) => l.name === n), n);
  const dnc = () => p.evaluate(() => (window.dispatchEvent(new Event('beforeunload')), JSON.parse(localStorage.getItem('amuwa_sales_proto_v1'))).dnc);
  const store = () => p.evaluate(() => (window.dispatchEvent(new Event('beforeunload')), JSON.parse(localStorage.getItem('amuwa_sales_proto_v1'))));
  const before = (await store()).leads.length;
  
  // a keeper lead that must survive, then a lead that types STOP, is deleted and is added again: it comes in Opted out
  await add('Keeper One', '9876500011');
  await add('Stop Test', '9876500012');
  const openByName = async (n) => { const id = (await lead(n)).id; await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); await p.waitForTimeout(150); await p.evaluate((id) => openLead(id), id); await p.waitForTimeout(200); };
  await openByName('Stop Test'); await p.click('[data-r="stop"]'); await p.waitForTimeout(200);
  await openByName('Stop Test'); await p.click('[data-act="del"]'); await p.click('#cfYes'); await p.waitForTimeout(300);
  assert.ok((await dnc()).includes('9876500012'), 'the number is on the do-not-contact list');
  await add('Stop Test', '9876500012');
  assert.equal((await lead('Stop Test')).consent, 'out', 'comes in Opted out');
  // open it: the button is there, the confirmation names what happens
  await openByName('Stop Test'); await p.waitForSelector('[data-act="allow"]');
  await p.click('[data-act="allow"]'); assert.match(await p.innerText('#cfB'), /do-not-contact list.*Opted in/);
  await p.click('#cfYes'); await p.waitForTimeout(300);
  const l = await lead('Stop Test');
  assert.equal(l.consent, 'in'); assert.equal(l.stage, 'awareness'); assert.ok(l.steps.length > 0, 'its flow starts');
  assert.ok(!(await dnc()).includes('9876500012'), 'number is off the list');
  assert.ok(l.hist.some((h) => /removed this number from the do-not-contact list/.test(h.text || h.t || JSON.stringify(h))), 'written in the journey');
  assert.equal((await store()).leads.length, before + 2, 'no other lead was touched');
  assert.equal((await lead('Keeper One')).consent, 'in');
  assert.equal(await p.locator('[data-act="allow"]').count(), 0, 'button is gone once allowed'); assert.match(await p.innerText('#dlgLead'), /Consent\s+Opted in/, 'the panel now says Opted in');
  assert.deepEqual(errors, []); await b.close(); srv.kill(); console.log('allow-again checks passed');
})().catch((e) => { console.error(e); srv.kill(); process.exit(1); });
