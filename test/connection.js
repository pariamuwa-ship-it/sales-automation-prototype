// Browser check: a real lead is never marked "sent" without a real send. While the page is still connecting, offline, or waiting for the password, its steps wait;
// afterwards they go one by one, not in a burst. Own mock server (port 3122).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), cp = require('child_process'), U = 'http://localhost:3122', K = 'amuwa_sales_proto_v1', PH = '9876500071', out = [], errors = [];
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT: '3122' } });
srv.stdout.on('data', (d) => String(d).split('\n').filter((x) => x.startsWith('OUT ')).forEach((x) => out.push(JSON.parse(x.slice(4)))));
(async () => {
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1360, height: 900 } }); p.on('pageerror', (e) => errors.push(String(e))); p.setDefaultTimeout(10000);
  const went = () => out.filter((o) => JSON.stringify(o.body).includes(PH) || /real@biz/.test(JSON.stringify(o.body.to || ''))) , lead = () => p.evaluate(([K, PH]) => { window.dispatchEvent(new Event('beforeunload')); return JSON.parse(localStorage.getItem(K)).leads.find((l) => l.phone === PH); }, [K, PH]);
  const marked = async () => (await lead()).steps.filter((s) => s.status === 'sent').length;
  // the first n waiting steps fall due s seconds from now, then the page is opened again
  const due = async (s, n) => { await p.evaluate(([K, PH, s, n]) => { window.dispatchEvent(new Event('beforeunload')); const d = JSON.parse(localStorage.getItem(K)); d.leads.find((l) => l.phone === PH).steps.filter((z) => z.status === 'waiting').slice(0, n).forEach((z, i) => { z.dueAt = Date.now() + (s + i) * 1000; }); localStorage.setItem(K, JSON.stringify(d)); Storage.prototype.setItem = function () {}; }, [K, PH, s, n]); await p.reload(); };
  await p.goto(U); await p.waitForSelector('#dlgPw[open]'); await p.fill('#pwIn', 'pw123'); await p.click('#fPw .btn.primary'); await p.waitForSelector('#dlgPw[open]', { state: 'hidden' });
  await p.evaluate(() => openAdd()); await p.fill('#aName', 'Real Lead'); await p.fill('#aPhone', PH); await p.click('#wzNext'); await p.fill('#aBiz', 'Biz'); await p.fill('#aEmail', 'real@biz.test'); await p.fill('#aIndQ', 'salon'); await p.click('#wzNext'); await p.click('#wzAdd'); await p.waitForTimeout(1200);

  // 1. the page is slow to connect and a message is due meanwhile
  await p.route('**/api/status', async (r) => { await new Promise((z) => setTimeout(z, 3000)); await r.continue(); });
  await due(0, 1); await p.waitForTimeout(2200); assert.equal(await marked(), 0, 'nothing is marked sent while the page is still connecting');
  await p.waitForTimeout(3000); assert.equal(await marked(), 1); assert.equal(went().length, 1, 'sent once the page is connected');

  // 2. no internet when the page opens: it waits, tries again by itself, and does not send everything at once afterwards
  await p.unroute('**/api/status'); let off = true; await p.route('**/api/status', (r) => (off ? r.abort() : r.continue()));
  await due(1, 2); await p.waitForTimeout(6500); assert.equal(await marked(), 1, 'nothing is marked sent without a connection'); assert.equal(went().length, 1);
  assert.match(await p.innerText('#realBand'), /No connection/); await p.evaluate(() => { location.hash = '#leads'; }); assert.match((await p.locator('tr', { hasText: 'Real Lead' }).first().innerText()).replace(/\s+/g, ' '), /Waiting for the connection/);
  off = false; await p.waitForTimeout(11500); assert.equal(await marked(), went().length, 'every step marked sent really went'); assert.ok(went().length >= 2, 'the flow goes on by itself');

  // 3. the password is asked again: the lead waits until it is entered
  const n = went().length; await p.evaluate(() => { localStorage.setItem('amuwa_proto_pw', 'old'); }); await due(0, 2); await p.waitForSelector('#dlgPw[open]'); await p.waitForTimeout(2500); assert.equal(await marked(), n, 'waits for the password');
  await p.fill('#pwIn', 'pw123'); await p.click('#fPw .btn.primary'); await p.waitForTimeout(6000); assert.equal(await marked(), went().length); assert.ok(went().length > n);

  // 4. sample mode still plays the whole flow for a lead added there, without sending
  const s = await (await b.newContext()).newPage(); s.on('pageerror', (e) => errors.push(String(e))); await s.goto(U); await s.click('#pwSkip'); const m = out.length;
  await s.evaluate(() => { openAdd(); }); await s.fill('#aName', 'Sample Lead'); await s.fill('#aPhone', '9876500072'); await s.click('#wzNext'); await s.fill('#aBiz', 'Biz'); await s.fill('#aIndQ', 'salon'); await s.click('#wzNext'); await s.click('#wzAdd'); await s.waitForTimeout(800); await s.click('[data-act="skip"]'); await s.waitForTimeout(1500);
  assert.ok(await s.evaluate((K) => { window.dispatchEvent(new Event('beforeunload')); return JSON.parse(localStorage.getItem(K)).leads.find((l) => l.name === 'Sample Lead').steps.some((x) => x.status === 'sent'); }, K)); assert.equal(out.length, m);
  assert.deepEqual(errors, []); await b.close(); srv.kill(); console.log('connection checks passed');
})().catch((e) => { console.error(e); srv.kill(); process.exit(1); });
