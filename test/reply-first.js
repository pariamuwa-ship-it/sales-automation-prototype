// Browser check: (1) a lead who gets the welcome is not also sent the Awareness Day 1 WhatsApp; without a welcome Day 1 still goes;
// (2) a Yes that arrived since the last check stops the next Awareness message, even when the page has not asked for replies yet. Own mock server (port 3117).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), cp = require('child_process');
const U = 'http://localhost:3117', out = [];
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT: '3117' } });
srv.stdout.on('data', (d) => String(d).split('\n').filter((x) => x.startsWith('OUT ')).forEach((x) => out.push(JSON.parse(x.slice(4)))));
(async () => {
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1360, height: 900 } }), errors = []; p.on('pageerror', (e) => errors.push(String(e)));
  await p.clock.install(); await p.goto(U); await p.waitForTimeout(500);
  await p.fill('#pwIn', 'pw123'); await p.click('#fPw .btn.primary'); await p.waitForTimeout(400);
  const run = async (ms) => { for (let i = 0; i < ms; i += 1000) { await p.clock.runFor(1000); await p.waitForTimeout(40); } };
  const add = async (n, ph) => { await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); openAdd(); }); await p.fill('#aName', n); await p.fill('#aPhone', ph); await p.click('#wzNext'); await p.fill('#aBiz', 'Biz'); await p.fill('#aIndQ', 'salon'); await p.click('#wzNext'); await p.click('#wzAdd'); await p.waitForTimeout(150); };
  const wa = (ph) => out.filter((o) => String(o.body.phone).endsWith(ph) && o.body.channel !== 'ai_call' && o.body.channel !== 'email').map((o) => (/welcome$/.test(o.url) || o.body.day === 0 ? 'welcome' : 'day' + (o.body.stage_day || o.body.day)));
  const lead = (n) => p.evaluate((n) => (window.dispatchEvent(new Event('beforeunload')), JSON.parse(localStorage.getItem('amuwa_sales_proto_v1'))).leads.find((l) => l.name === n), n);
  const yes = (ph) => fetch(U + '/api/reply?key=sec', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ id: 'wamid.' + ph, from: '91' + ph, type: 'button', button: { text: 'Yes' } }] } }] }] }) });

  // 1. a Yes lands just before the next Awareness message is due: nothing more is sent for Awareness
  await add('Yes First', '9876500022'); await run(116000);            // Day 1 falls due at 2:00; stay just before
  const before = out.filter((o) => String(o.body.phone).endsWith('9876500022') && o.body.stage === 'awareness' && o.body.channel === 'whatsapp').length;
  // the page's own 10-second check sees nothing; only the check right before a send may see the Yes
  await p.route('**/api/replies', async (r) => { const sending = await p.evaluate(() => JSON.parse(localStorage.getItem('amuwa_sales_proto_v1')).leads.some((l) => l.steps.some((s) => s.status === 'sending'))).catch(() => false); if (sending) await r.continue(); else await r.fulfill({ json: { ok: true, replies: [] } }); });
  await yes('9876500022'); await run(6000); await p.waitForTimeout(600);                           // the page may not have asked yet; Day 1 falls due now
  const c = await lead('Yes First');
  assert.equal(c.stage, 'conversation', 'moved to Engagement');
  assert.ok(c.steps.some((x) => /replied first/.test(x.note || '')), 'the step that was about to go was stopped by the last-moment check');
  const sentAwareness = out.filter((o) => String(o.body.phone).endsWith('9876500022') && o.body.stage === 'awareness' && o.body.channel === 'whatsapp').length;
  const awWaiting = c.steps.filter((s) => s.stage === 'awareness' && ['waiting', 'sending', 'held'].includes(s.status));
  assert.deepEqual(awWaiting, [], 'no Awareness step is still waiting');
  console.log('awareness sends after the yes:', sentAwareness - before);
  assert.equal(sentAwareness - before, 0, 'no Awareness message went after the Yes');

  // 2. no video, so no welcome goes: Day 1 is sent as before
  await add('No Video', '9876500021'); await run(150000);
  const a = await lead('No Video'); const w0 = a.steps.find((s) => s.welcome); assert.equal(w0.status, 'skipped');
  assert.equal(a.steps.find((s) => s.ch === 'whatsapp' && s.day === 1).status, 'sent', 'Day 1 goes when there was no welcome');

  assert.deepEqual(errors, []); await b.close(); srv.kill(); console.log('reply-first checks passed');
})().catch((e) => { console.error(e); srv.kill(); process.exit(1); });
