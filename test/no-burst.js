// Browser check (owner, 26 Dec): messages never go out all together. (1) After a person decides about an unclear reply the waiting steps go one by one; (2) the same after the computer slept
// with the page open, also while paused; (3) cards approved late; (4) typed "More", "Check" and "I want website" are a Yes; (5) a second Yes counts only 2 minutes after the first Engagement message.
// Own mock server (port PORT, default 3125), nothing real is sent.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), cp = require('child_process');
const PORT = process.env.PORT || '3125', U = 'http://localhost:' + PORT, K = 'amuwa_sales_proto_v1', only = process.argv[2];
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT } });
(async () => {
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1360, height: 900 } }), errors = []; p.on('pageerror', (e) => errors.push(String(e))); p.setDefaultTimeout(8000);
  await p.clock.install(); const tapped = {}, fails = [];
  await p.route('**/api/replies', async (r) => { const a = await r.fetch(), j = await a.json(); for (const x of j.replies || []) x.at = tapped[x.id]; j.now = await p.evaluate(() => Date.now()); await r.fulfill({ response: a, json: j }); });
  await p.goto(U); await p.waitForTimeout(500); await p.fill('#pwIn', 'pw123'); await p.click('#fPw .btn.primary'); await p.waitForTimeout(400);
  const run = async (s) => { for (let i = 0; i < s; i += 5) { await p.clock.runFor(5000); await p.waitForTimeout(40); } };
  const shut = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
  const add = async (n, ph) => { await shut(); await p.evaluate(() => openAdd()); await p.fill('#aName', n); await p.fill('#aPhone', ph); await p.click('#wzNext'); await p.fill('#aBiz', 'Biz'); await p.fill('#aEmail', 'x' + ph + '@example.com'); await p.fill('#aIndQ', 'salon'); await p.click('#wzNext'); await p.click('#wzAdd'); await p.waitForSelector('#dlgLead[open]'); await shut(); };
  const lead = (n) => p.evaluate(([K, n]) => (window.dispatchEvent(new Event('beforeunload')), JSON.parse(localStorage.getItem(K))).leads.find((l) => l.name === n), [K, n]);
  let k = 0; const say = async (ph, text, type = 'text') => { const id = 'wamid.b' + ++k; tapped[id] = await p.evaluate(() => Date.now()); await fetch(U + '/api/reply?key=sec', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ id, from: '91' + ph, type, ...(type === 'text' ? { text: { body: text } } : { button: { text } }) }] } }] }] }) }); };
  // the lead's sent steps are at least a minute and a half apart
  const spaced = async (n, from) => { const s = (await lead(n)).steps.filter((x) => x.sentAt >= from).sort((a, c) => a.sentAt - c.sentAt); for (let i = 1; i < s.length; i++) assert.ok(s[i].sentAt - s[i - 1].sentAt >= 90000, `${n}: ${s[i - 1].ch} Day ${s[i - 1].day} and ${s[i].ch} Day ${s[i].day} went ${Math.round((s[i].sentAt - s[i - 1].sentAt) / 1000)} s apart`); return s; };
  const part = async (name, fn) => { if (only && only !== name) return; try { await fn(); console.log('ok   ' + name); } catch (e) { fails.push(name); console.log('FAIL ' + name + ': ' + String(e.message).split('\n')[0]); } };
  const at = () => p.evaluate(() => Date.now());

  await part('review', async () => {
    await add('Review', '9876500071'); await run(150); await say('9876500071', 'kal batata hu'); await run(700); assert.equal((await lead('Review')).eng, 'review');
    const t = await at(); await shut(); await p.click('#tabs [data-t="review"]'); await p.locator('tr', { hasText: 'Review' }).first().click(); await p.click('[data-act="notyet"]'); await run(10);
    let s = await spaced('Review', t); assert.equal(s.length, 1, 'the next step goes now, only that one'); await run(380); s = await spaced('Review', t); assert.ok(s.length >= 3, 'the rest goes on, ' + s.length);
    const w = (await lead('Review')).steps.filter((x) => x.ch === 'whatsapp' && x.status === 'sent').sort((a, c) => a.sentAt - c.sentAt).map((x) => x.day); assert.deepEqual(w, w.slice().sort((a, c) => a - c)); await shut(); await p.click('#tabs [data-t="awareness"]');
    assert.ok(!(await lead('Review')).steps.some((x) => /needs review/.test(x.note || '')), 'no step still says it waits for a review');
  });
  await part('sleep', async () => {
    await add('Sleeper', '9876500072'); await run(150); const t = await at(); await p.clock.fastForward(1200000); await p.waitForTimeout(300); await run(10);
    let s = await spaced('Sleeper', t); assert.ok(s.length <= 1, s.length + ' steps at once after the sleep'); await run(300); s = await spaced('Sleeper', t); assert.ok(s.length >= 2, 'goes on after the sleep');
  });
  await part('paused', async () => {
    await add('Paused', '9876500073'); await run(150); await p.goto(U + '/#campaigns'); await p.click('#bMode'); const t = await at(); await run(60); await p.clock.fastForward(900000); await p.waitForTimeout(200); await p.click('#bMode');
    await run(10); assert.ok((await spaced('Paused', t)).length <= 1); await run(280); const s = await spaced('Paused', t); assert.ok(s.length >= 2, 'goes on after Resume, ' + s.length); await p.goto(U + '/#leads');
  });
  await part('cards', async () => {
    const card = (st) => p.evaluate(([K, st]) => { window.dispatchEvent(new Event('beforeunload')); const s = JSON.parse(localStorage.getItem(K)); for (const c of Object.values(s.cards)) if (c.stage === 'awareness' && c.ch === 'whatsapp' && [3, 7].includes(c.day)) c.status = st; localStorage.setItem(K, JSON.stringify(s)); Storage.prototype.setItem = function () {}; }, [K, st]);
    await card('draft'); await p.reload(); await p.waitForTimeout(500); await add('Cards', '9876500074'); await run(900);
    const l = await lead('Cards'); assert.equal(l.steps.filter((x) => x.status === 'held').length, 2, 'two cards wait for approval'); const t = await at();
    await card('approved'); await p.reload(); await p.waitForTimeout(500); await run(300); const s = await spaced('Cards', t); assert.ok(s.length >= 2, 'both go after the approval');
  });
  await part('words', async () => {
    for (const [i, w] of ['More', 'Check', 'I want website'].entries()) { await add('Word' + i, '987650008' + i); await say('987650008' + i, w); } await run(20);
    for (const i of [0, 1, 2]) assert.equal((await lead('Word' + i)).stage, 'conversation');
  });
  await part('second', async () => {
    await add('Second', '9876500075'); await say('9876500075', 'Check now', 'button'); await run(40); await say('9876500075', 'More info'); await run(20);
    let l = await lead('Second'); assert.equal(l.stage, 'conversation', 'a Yes 40 seconds later stays in Engagement'); assert.ok(l.hist.some((h) => /stays in Engagement/.test(h.text)));
    await run(120); await say('9876500075', 'Yes, start'); await run(20); l = await lead('Second'); assert.equal(l.stage, 'conversion', 'a later Yes moves on');
  });
  assert.deepEqual(errors, []); await b.close(); srv.kill(); if (fails.length) { console.log('no-burst FAILED: ' + fails.join(', ')); process.exit(1); } console.log('no-burst checks passed');
})().catch((e) => { console.error(e); srv.kill(); process.exit(1); });
