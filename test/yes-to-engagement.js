// Browser check (owner, 24 Dec): the lead gets the welcome video and taps "Check now" = a positive reply. No Awareness message, call or email goes after that;
// the Engagement messages start at once and go on by themselves. Own mock server (port 3119), nothing real is sent.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), cp = require('child_process');
const U = 'http://localhost:3119', out = [];
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT: '3119' } });
srv.stdout.on('data', (d) => String(d).split('\n').filter((x) => x.startsWith('OUT ')).forEach((x) => out.push(JSON.parse(x.slice(4)))));
(async () => {
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1360, height: 900 } }), errors = []; p.on('pageerror', (e) => errors.push(String(e))); p.setDefaultTimeout(8000);
  await p.clock.install();
  // this check moves the page's clock forward, the server's clock stays: give each reply the page's time of the tap
  const tapped = {}; await p.route('**/api/replies', async (r) => { const a = await r.fetch(), j = await a.json(); for (const x of j.replies || []) x.at = tapped[x.id]; j.now = await p.evaluate(() => Date.now()); await r.fulfill({ response: a, json: j }); });
  await p.goto(U); await p.waitForTimeout(500); await p.fill('#pwIn', 'pw123'); await p.click('#fPw .btn.primary'); await p.waitForTimeout(400);
  await p.goto(U + '/#content'); await p.click('.nav-sub [data-ch="videos"]'); await p.click('[data-vadd="service"]'); await p.fill('#vaN', 'AIQR'); await p.click('#fVadd .primary');
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[aria-label="Add a video for AIQR, Any business"]')]);
  await fc.setFiles({ name: 'v.mp4', mimeType: 'video/mp4', buffer: Buffer.concat([Buffer.from([0, 0, 0, 8]), Buffer.from('ftypisom')]) }); await p.waitForSelector('[aria-label^="Watch AIQR, Any business"]'); await p.goto(U + '/#leads');
  const run = async (ms) => { for (let i = 0; i < ms; i += 5000) { await p.clock.runFor(5000); await p.waitForTimeout(50); } };
  const add = async (n, ph) => { await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); openAdd(); }); await p.fill('#aName', n); await p.fill('#aPhone', ph); await p.click('#wzNext'); await p.fill('#aBiz', 'Biz'); await p.fill('#aEmail', 'x' + ph + '@example.com'); await p.fill('#aIndQ', 'salon'); await p.click('#wzNext'); await p.click('#wzAdd'); await p.waitForTimeout(150); };
  const lead = (ph) => p.evaluate((ph) => (window.dispatchEvent(new Event('beforeunload')), JSON.parse(localStorage.getItem('amuwa_sales_proto_v1'))).leads.find((l) => l.phone === ph), ph);
  let k = 0; const tap = async (ph, text, type = 'button') => { const id = 'wamid.' + ++k; tapped[id] = await p.evaluate(() => Date.now()); await fetch(U + '/api/reply?key=sec', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ id, from: '91' + ph, type, ...(type === 'text' ? { text: { body: text } } : { button: { text } }) }] } }] }] }) }); };
  // everything that left the app for this number, in order
  const went = (ph) => out.filter((o) => JSON.stringify(o.body).includes(ph)).map((o) => (/bolify/.test(o.url) ? 'call' : /resend/.test(o.url) ? 'email' : /welcome$/.test(o.url) ? 'welcome' : `${o.body.stage} ${o.body.stage_day}`));

  // 1. the owner's case: video, then "Check now" within the 2 minutes
  await add('Check Now', '9876500041'); await run(30000); assert.deepEqual(went('9876500041'), ['welcome']);
  await tap('9876500041', 'Check now'); await run(20000);
  assert.deepEqual(went('9876500041'), ['welcome', 'conversation 1'], 'Engagement Day 1 goes at once');
  let l = await lead('9876500041'); assert.equal(l.stage, 'conversation'); assert.equal(l.eng, 'engaged');
  assert.deepEqual(l.steps.filter((s) => s.stage === 'awareness' && ['waiting', 'held', 'sending'].includes(s.status)), [], 'nothing of Awareness is left waiting');
  await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); await p.click('#tabs [data-t="conversation"]'); const row = (await p.locator('tr', { hasText: 'Check Now' }).first().innerText()).replace(/\s+/g, ' '); console.log(row);
  assert.match(row, /Interested/); assert.match(row, /Said Yes after WhatsApp · Welcome: Engagement messages go now/); assert.match(row, /Email · Day 4/);
  if (process.env.SHOTS) { await p.screenshot({ path: path.join(process.env.SHOTS, 'yes-row.png') }); await p.locator('tr', { hasText: 'Check Now' }).first().click(); await p.waitForTimeout(300); await p.screenshot({ path: path.join(process.env.SHOTS, 'yes-panel.png') }); }

  // 2. the same button twice in a row is one answer; the reply comes after the first Awareness call too
  await add('Double Tap', '9876500042'); await run(250000); assert.deepEqual(went('9876500042'), ['welcome', 'call']);
  await tap('9876500042', 'More info'); await run(10000); await tap('9876500042', 'More info'); await run(20000);
  l = await lead('9876500042'); assert.equal(l.stage, 'conversation', 'two quick taps do not jump to Qualification'); assert.deepEqual(went('9876500042'), ['welcome', 'call', 'conversation 1']);

  // 3. No keeps the Awareness flow; an unclear text holds it; STOP ends it
  await add('Says No', '9876500043'); await add('Asks', '9876500044'); await add('Stops', '9876500045'); await run(20000);
  await tap('9876500043', 'No'); await tap('9876500044', 'kal batata hu', 'text'); await tap('9876500045', 'Stop'); await run(260000);
  assert.deepEqual((await lead('9876500043')).stage, 'awareness'); assert.ok(went('9876500043').length > 1, 'No: messages continue'); assert.ok(!went('9876500043').some((x) => /conversation/.test(x)));
  assert.equal((await lead('9876500044')).eng, 'review'); assert.deepEqual(went('9876500044'), ['welcome']); assert.equal((await lead('9876500045')).stage, 'closed'); assert.deepEqual(went('9876500045'), ['welcome']);

  // 4. the rest of the flow: all Engagement days in order, never an Awareness message, call or email again; a Yes there moves on to Qualification
  await tap('9876500042', 'Yes'); await run(560000);
  console.log('Check Now got:', went('9876500041').join(', ')); console.log('Double Tap got:', went('9876500042').join(', '));
  assert.deepEqual(went('9876500041'), ['welcome', 'conversation 1', 'email', 'conversation 3', 'conversation 7', 'email', 'conversation 15', 'conversation 21']);
  const mails = (await lead('9876500041')).steps.filter((s) => s.ch === 'email'); assert.deepEqual(mails.map((s) => `${s.stage} ${s.day} ${s.status}`), ['awareness 4 cancelled', 'awareness 8 cancelled', 'awareness 11 cancelled', 'awareness 18 cancelled', 'conversation 4 sent', 'conversation 8 sent']);
  const q = went('9876500042'); assert.equal((await lead('9876500042')).stage, 'conversion'); assert.equal(q[q.findIndex((x) => /conversion/.test(x))], 'conversion 1'); assert.ok(!q.some((x) => /awareness/.test(x)));

  // 5. a lead left in Engagement with no messages by the earlier rule starts them with its next Yes; a Timeline saved before gets the Engagement emails once
  const K = 'amuwa_sales_proto_v1', emailDays = () => p.evaluate((K) => { window.dispatchEvent(new Event('beforeunload')); const c = JSON.parse(localStorage.getItem(K)).tl.conversation; return Object.keys(c).filter((d) => c[d].includes('email')).join(); }, K);
  // changes the saved data and opens the page again (the page must not save over it while it closes)
  const edit = async (fn) => { await p.evaluate(([K, f]) => { window.dispatchEvent(new Event('beforeunload')); const s = JSON.parse(localStorage.getItem(K)); (0, eval)('(' + f + ')')(s); localStorage.setItem(K, JSON.stringify(s)); Storage.prototype.setItem = function () {}; }, [K, fn.toString()]); await p.reload(); await p.waitForTimeout(500); };
  await add('Old Rule', '9876500046'); await run(10000);
  await edit((s) => { const l = s.leads.find((x) => x.phone === '9876500046'); l.stage = 'conversation'; l.eng = 'engaged'; l.lastReply = { kind: 'yes', text: 'Yes', at: Date.now() }; for (const x of l.steps) if (x.status === 'waiting') x.status = 'cancelled'; delete s.engMail; delete s.tl.conversation[4]; delete s.tl.conversation[8]; });
  assert.equal(await emailDays(), '4,8'); await run(15000); assert.deepEqual(went('9876500046'), ['welcome']);
  await tap('9876500046', 'Check now'); await run(150000); assert.deepEqual(went('9876500046'), ['welcome', 'conversation 1', 'email']);
  await edit((s) => { delete s.tl.conversation[4]; delete s.tl.conversation[8]; }); assert.equal(await emailDays(), '', 'emails the team switched off stay off');
  assert.deepEqual(errors, []); await b.close(); srv.kill(); console.log('yes-to-engagement checks passed');
})().catch((e) => { console.error(e); srv.kill(); process.exit(1); });
