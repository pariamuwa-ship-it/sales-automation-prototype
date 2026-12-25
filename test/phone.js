// Browser check: the phone layout. Bottom bar, menu, lead cards, and no page wider than the screen. Own mock server (port 3137).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), cp = require('child_process'), U = 'http://localhost:3137';
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT: '3137' }, stdio: 'ignore' });
(async () => {
  await new Promise((r) => setTimeout(r, 900));
  const b = await chromium.launch(), errors = [];
  const c = await b.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true }); c.setDefaultTimeout(8000);
  const p = await c.newPage(); p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(U + '/#leads'); await p.waitForTimeout(1200); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  for (const v of ['leads', 'report', 'analytics', 'content', 'library', 'campaigns', 'timeline', 'guide', 'services', 'integrations']) {
    await p.evaluate((x) => { location.hash = x; }, v); await p.waitForTimeout(250);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 360, v + ' is wider than the screen');
  }
  for (const [t, v, h] of [['Content', 'content', 'Content plan'], ['Campaign', 'campaigns', 'Campaign plan'], ['Report', 'report', 'Report'], ['Leads', 'leads', 'Leads']]) {
    await p.locator('.phone-bar a', { hasText: t }).tap(); await p.waitForFunction((x) => document.querySelector('.page-head h1')?.textContent === x, h); assert.equal(await p.evaluate(() => location.hash), '#' + v);
    assert.equal(await p.locator('.phone-bar [aria-current="page"]').innerText().then((s) => s.replace(/[^A-Za-z]/g, '')), t);
  }
  await p.locator('#pbMore').tap(); await p.waitForSelector('.side.open'); await p.locator('#nav a', { hasText: 'Timeline' }).tap(); await p.waitForFunction(() => location.hash === '#timeline' && !document.querySelector('.side.open'));
  await p.locator('.phone-bar a', { hasText: 'Leads' }).tap();
  const card = p.locator('.stage-table tbody tr').first(); assert.match(await card.locator('.lead-line').innerText(), / · /); assert.ok(await card.locator('[data-label="Next action"]').isVisible()); assert.ok(!await card.locator('[data-label="Business"]').isVisible());
  await card.tap(); await p.waitForSelector('#dlgLead[open]');
  await p.setViewportSize({ width: 1360, height: 860 }); await p.evaluate(() => document.getElementById('dlgLead').close());
  assert.ok(!await p.locator('.phone-bar').isVisible(), 'the bar is for phones only'); assert.ok(!await p.locator('.lead-line').first().isVisible());
  assert.deepEqual(errors, []); console.log('phone layout: ok'); await b.close(); srv.kill(); process.exit(0);
})().catch((e) => { console.error(e); srv.kill(); process.exit(1); });
