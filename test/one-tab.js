// Browser check: only one tab runs the flow. A second tab waits, takes over when asked or when the first is closed, and no message goes twice. Own mock server (port 3121).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), cp = require('child_process'), U = 'http://localhost:3121', K = 'amuwa_sales_proto_v1', PH = '9876500061', out = [], errors = [];
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT: '3121' } });
srv.stdout.on('data', (d) => String(d).split('\n').filter((x) => x.startsWith('OUT ')).forEach((x) => out.push(JSON.parse(x.slice(4)))));
(async () => {
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1360, height: 900 } }); c.setDefaultTimeout(12000); c.on('page', (x) => x.on('pageerror', (e) => errors.push(String(e))));
  const waits = (x) => x.waitForSelector('#dlgTab[open]'), runs = (x) => x.waitForSelector('#dlgTab[open]', { state: 'hidden' });
  const went = () => out.filter((o) => JSON.stringify(o.body).includes(PH)).map((o) => o.body.idempotency_key || 'call'), steps = (x) => x.evaluate(([K, PH]) => JSON.parse(localStorage.getItem(K)).leads.find((l) => l.phone === PH).steps, [K, PH]);
  // makes the first n waiting steps due in s seconds, in the tab that runs, and opens that page again
  const due = async (x, s, n) => { await x.evaluate(([K, PH, s, n]) => { window.dispatchEvent(new Event('beforeunload')); const d = JSON.parse(localStorage.getItem(K)); d.leads.find((l) => l.phone === PH).steps.filter((z) => z.status === 'waiting').slice(0, n).forEach((z) => { z.dueAt = Date.now() + s * 1000; }); localStorage.setItem(K, JSON.stringify(d)); Storage.prototype.setItem = function () {}; }, [K, PH, s, n]); await x.reload(); await x.waitForTimeout(700); };
  const a = await c.newPage(); await a.goto(U); await a.waitForSelector('#dlgPw[open]'); await a.fill('#pwIn', 'pw123'); await a.click('#fPw .btn.primary'); await a.waitForSelector('#dlgPw[open]', { state: 'hidden' });
  await a.evaluate(() => openAdd()); await a.fill('#aName', 'One Tab'); await a.fill('#aPhone', PH); await a.click('#wzNext'); await a.fill('#aBiz', 'Biz'); await a.fill('#aIndQ', 'salon'); await a.click('#wzNext'); await a.click('#wzAdd'); await a.waitForTimeout(1200);

  // 1. two tabs, one message
  await due(a, 5, 1); assert.equal(await a.locator('#dlgTab[open]').count(), 0, 'a tab that reloads goes on running');
  const p = await c.newPage(); await p.goto(U); await waits(p); assert.equal(await p.locator('#dlgPw[open]').count(), 0); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'one-tab.png') });
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await waits(p);
  await p.waitForTimeout(7000); assert.equal(went().length, 1, 'sent once: ' + went());
  await p.evaluate(() => window.dispatchEvent(new Event('beforeunload'))); assert.ok((await steps(p)).some((s) => s.status === 'sent'), 'the waiting tab never saves over the running one');

  // 2. Use this tab, while the first tab is in the middle of a send: that message is finished there and not sent again here
  let slow = 0; await a.route('**/api/send', async (r) => { slow++; await new Promise((z) => setTimeout(z, 3000)); await r.continue(); });
  await due(a, 2, 1); await a.waitForTimeout(2300); assert.equal(slow, 1, 'the first tab is sending'); await p.click('#tabUse'); await waits(a); await runs(p); await p.waitForTimeout(2500);
  assert.equal(went().length, 2, 'the message in the middle went once'); const s = (await steps(p)).filter((x) => x.status === 'sent').length; assert.ok(s >= 2, 'and the new tab knows it was sent'); assert.ok(!(await steps(p)).some((x) => x.status === 'failed'));

  // 3. the running tab is closed: the waiting one takes over by itself, and goes on sending
  await p.close(); await a.waitForTimeout(8000); await runs(a); assert.equal(went().length, 2);
  await a.unroute('**/api/send'); await due(a, 1, 2); await a.waitForTimeout(3500); assert.equal(went().length, 3, 'the flow goes on in the tab that is left');
  assert.equal(new Set(went().filter((x) => x !== 'call')).size, went().filter((x) => x !== 'call').length, 'no message twice');
  assert.deepEqual(errors, []); await b.close(); srv.kill(); console.log('one-tab checks passed');
})().catch((e) => { console.error(e); srv.kill(); process.exit(1); });
