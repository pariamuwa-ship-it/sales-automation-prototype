// Browser check: Anaya, the assistant. Starts its own mock server (port 3117), nothing real is sent.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), cp = require('child_process'), U = 'http://localhost:3117', asks = [], errors = [];
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT: '3117' } });
let buf = ''; srv.stderr.on('data', (d) => process.stderr.write(d)); srv.stdout.on('data', (d) => { buf += d; const l = buf.split('\n'); buf = l.pop(); l.filter((x) => x.startsWith('ASK ')).forEach((x) => asks.push(JSON.parse(x.slice(4)))); });
const SHOT = process.env.SHOT_DIR, KEY = require('fs').readFileSync(path.join(__dirname, '../public/index.html'), 'utf8').match(/KEY='([^']+)'/)[1];
const saved = (p) => p.evaluate((k) => { save(); return JSON.parse(localStorage.getItem(k)); }, KEY), rest = (s) => JSON.stringify([s.leads.length, s.cards, s.tl, s.lib]);
(async () => {
  for (let i = 0; i < 50; i++) { try { await fetch(U); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  const b = await chromium.launch();
  const open = async (w, h) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }), p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => errors.push(String(e))); await p.goto(U + '/#leads'); await p.waitForSelector('#dlgPw[open]'); return p; };
  const shot = (p, n) => (SHOT ? p.screenshot({ path: path.join(SHOT, n + '.png') }) : null), last = (p) => p.locator('.ask-r').last().innerText();
  // Sample mode (a customer looks on): the four ready questions are answered by the page, a typed one offers the password
  const sample = async (w, h, n) => {
    const p = await open(w, h); await p.click('#pwSkip'); await p.waitForTimeout(500); assert.ok(await p.isVisible('#askOpen')); assert.ok(await p.isHidden('#ask')); await shot(p, n + '1');
    assert.ok(await p.$eval('#askOpen img', (e) => e.naturalWidth > 0), 'her picture loads');
    await p.click('#askOpen'); assert.ok(await p.isHidden('#askOpen')); await shot(p, n + '2');
    for (let i = 0; i < 4; i++) { if (i) await p.click('#askNew'); await p.click(`[data-idea="${i}"]`); const t = await last(p); assert.ok(t.length > 30 && !/undefined|NaN|\[object|\]\(/.test(t), t); if (n === 's') console.log(`${i}: ${t.replace(/\n+/g, ' / ').slice(0, 230)}`); }
    await p.click('#askNew'); await p.fill('#askT', 'How many leads do I have?'); await p.keyboard.press('Enter'); assert.match(await last(p), /enter the password/); await p.click('[data-ask="#password"]'); await p.waitForSelector('#dlgPw[open]'); await p.click('#pwSkip');
    await p.press('#askT', 'Escape'); assert.ok(await p.isVisible('#askOpen')); assert.ok(await p.isHidden('#ask'));
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll'); assert.equal(asks.length, 0, 'the AI is not used in sample mode'); };
  await Promise.all([sample(1366, 800, 's'), sample(360, 740, 'm')]);
  // Connected: the question goes to the AI with the page's data, never a phone number or email address
  const p = await open(1366, 800); await p.fill('#pwIn', 'pw123'); await p.keyboard.press('Enter'); await p.waitForSelector('#dlgPw[open]', { state: 'hidden' });
  const before = rest(await saved(p));
  await p.click('#askOpen'); await p.fill('#askT', 'Who first? My number is 9876543210'); await p.click('#askGo'); await p.waitForSelector('.ask-a b'); await shot(p, 'live');
  const body = asks[0], sent = body.messages[body.messages.length - 1].content, data = JSON.parse(sent.match(/<live_data>\n([\s\S]*)\n<\/live_data>/)[1]);
  assert.equal(data.totals.leads, (await saved(p)).leads.length); assert.equal(data.leads.length, data.leadsShown); assert.ok(data.timeline.Awareness['Day 1'].length && data.contentPlan.length && data.lists.length);
  const secrets = (await saved(p)).leads.flatMap((l) => [String(l.phone).replace(/\D/g, '').slice(-10), l.email]).filter(Boolean); assert.ok(secrets.length > 5); for (const x of secrets) assert.ok(!sent.includes(x), 'no phone or email goes to the AI: ' + x);
  assert.match(sent, /Question: Who first\?/);
  assert.equal(await p.$$eval('.ask-a img, .ask-a a[href^="http"]', (e) => e.length), 0, 'nothing but text and links inside the app');
  await p.click('.ask-a [data-ask^="#lead-"]'); await p.waitForSelector('#dlgLead[open]'); await p.click('#pClose'); await p.click('.ask-a [data-ask="#campaigns"]'); await p.waitForFunction(() => /Needs your attention/.test(document.getElementById('view').innerText)); assert.ok(await p.isVisible('#ask'), 'the chat stays open');
  assert.equal(rest(await saved(p)), before, 'she changes nothing');
  await p.reload(); await p.click('#askOpen'); assert.equal(await p.locator('.ask-q').count(), 1, 'the chat is still there after a reload');
  assert.deepEqual(errors, []); await b.close(); srv.kill(); console.log('Anaya checks passed');
})().catch((e) => { console.error(e); srv.kill(); process.exit(1); });
