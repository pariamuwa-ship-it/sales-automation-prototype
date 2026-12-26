// Browser check: many leads, random replies, failed sends, a busy phone line, reloads and lost connections, for 50 simulated minutes. Then every lead's flow must make sense.
// Own mock server (port PORT, default 3123). SEED=<n> repeats a run.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), cp = require('child_process'), PORT = process.env.PORT || '3123', U = 'http://localhost:' + PORT, K = 'amuwa_sales_proto_v1', out = [], errors = [];
let seed = Number(process.env.SEED) || 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648), pick = (a) => a[Math.floor(rnd() * a.length)];
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT } });
srv.stdout.on('data', (d) => String(d).split('\n').filter((x) => x.startsWith('OUT ')).forEach((x) => out.push(JSON.parse(x.slice(4)))));
(async () => {
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1360, height: 900 } }); p.on('pageerror', (e) => errors.push(String(e))); p.setDefaultTimeout(8000); await p.clock.install();
  const tapped = {}; let bad = 0, off = false;
  await p.route('**/api/replies', async (r) => { try { const a = await r.fetch(), j = await a.json(); for (const x of j.replies || []) x.at = tapped[x.id]; j.now = await p.evaluate(() => Date.now()); await r.fulfill({ response: a, json: j }); } catch { await r.abort().catch(() => {}); } });
  await p.route('**/api/status', (r) => (off ? r.abort() : r.continue()));
  await p.route('**/api/send', (r) => { const d = r.request().postDataJSON(), x = rnd(); if (d.channel === 'ai_call' && x < 0.3) return r.fulfill({ json: { ok: false, busy: true, error: 'busy' } }); if (x < 0.06) { bad++; return r.fulfill({ json: { ok: false, error: 'refused' } }); } return r.continue(); });
  await p.goto(U); await p.waitForTimeout(500); await p.fill('#pwIn', 'pw123'); await p.click('#fPw .btn.primary'); await p.waitForTimeout(400);
  const pageNow = () => p.evaluate(() => Date.now()), saved = () => p.evaluate((K) => { window.dispatchEvent(new Event('beforeunload')); return JSON.parse(localStorage.getItem(K)); }, K);
  const ph = (i) => '98765100' + String(10 + i), N = 14; let made = 0, k = 0;
  const add = async (i) => { await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); openAdd(); }); await p.fill('#aName', 'Soak ' + i); await p.fill('#aPhone', ph(i)); await p.click('#wzNext'); await p.fill('#aBiz', 'Biz ' + i); if (i % 4) await p.fill('#aEmail', `s${i}@biz.test`); await p.fill('#aIndQ', pick(['salon', 'clothing', 'gym', 'bakery'])); await p.click('#wzNext'); await p.click('#wzAdd'); await p.waitForTimeout(60); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); };
  const tap = async (i, [type, text]) => { const id = 'wamid.s' + ++k; tapped[id] = await pageNow(); await fetch(U + '/api/reply?key=sec', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ id, from: '91' + ph(i), type, ...(type === 'text' ? { text: { body: text } } : { button: { text } }) }] } }] }] }) }); };
  const WORDS = [['button', 'Check now'], ['button', 'Yes'], ['button', 'More info'], ['text', 'haan ji details bhejo'], ['button', 'No'], ['button', 'No'], ['button', 'Stop'], ['text', 'kal batata hu'], ['text', 'Thank you for contacting us, we will get back to you']];
  let offUntil = 0;
  for (let t = 0; t < 600; t++) {                                       // 600 x 5 seconds
    if (made < N && t % 6 === 0) await add(made++);
    if (t < 480 && rnd() < 0.05) await tap(Math.floor(rnd() * made), pick(WORDS));
    if (t % 150 === 149) { off = rnd() < 0.7; offUntil = t + 14; await p.reload(); await p.waitForTimeout(250); }
    if (off && t >= offUntil) off = false;
    await p.clock.runFor(5000); await p.waitForTimeout(35);
  }
  await p.waitForTimeout(500); const s = await saved(), end = await pageNow(), L = s.leads.filter((l) => /^Soak/.test(l.name)); assert.equal(L.length, N);
  const sum = {}, okOut = (l) => out.filter((o) => { const j = JSON.stringify(o.body); return j.includes(l.phone) || (l.email && j.includes(`"${l.email}"`)); });
  for (const l of L) {
    const at = (m) => `${l.name}: ${m}`, sent = l.steps.filter((x) => x.status === 'sent'), R = l.msgs.filter((m) => !m.me);
    const yes = R.find((m) => ['Check now', 'Yes', 'More info', 'haan ji details bhejo'].includes(m.text)), stop = R.find((m) => m.text === 'Stop');
    // the page is reloaded at random, also in the middle of a send: an email then goes again with the same key (Resend delivers it once), a WhatsApp or call says "not known if this went out"
    const idOf = (o) => (o.headers || {})['Idempotency-Key'], went = okOut(l).filter((o, i, a) => !idOf(o) || a.findIndex((x) => idOf(x) === idOf(o)) === i), unsure = l.steps.filter((x) => x.status === 'failed' && /not known if this went out/.test(x.note)).length;
    assert.ok(went.length >= sent.length && went.length <= sent.length + unsure, at(`${sent.length} marked sent, ${unsure} not known, ${went.length} really went`));
    const keys = went.map((o) => o.body.idempotency_key || (o.headers || {})['Idempotency-Key']).filter(Boolean); assert.equal(new Set(keys).size, keys.length, at('a message went twice'));
    if (yes) assert.deepEqual(l.steps.filter((x) => x.stage === 'awareness' && (['waiting', 'held', 'sending'].includes(x.status) || (x.status === 'sent' && x.sentAt > yes.at + 1000))), [], at('Awareness went on after a Yes'));
    if (stop) assert.ok(!sent.some((x) => x.sentAt > stop.at + 1000) && l.stage === 'closed' && l.consent === 'out', at('sent after Stop'));
    assert.ok(!l.steps.some((x) => x.status === 'sending'), at('a step hangs in sending'));
    assert.ok(!l.steps.some((x) => x.status === 'waiting' && x.dueAt < end - 60000), at('a step is overdue'));
    for (const x of l.steps.filter((z) => z.status === 'held')) assert.ok(l.eng === 'review' || /welcome/.test(x.note), at('held without a reason: ' + x.note));
    const w = sent.filter((x) => x.ch === 'whatsapp').sort((a, c) => a.sentAt - c.sentAt); for (let i = 1; i < w.length; i++) if (w[i].stage === w[i - 1].stage) { assert.ok(w[i].day > w[i - 1].day, at('days out of order')); assert.ok(w[i].sentAt - w[i - 1].sentAt > 90000, at(`two WhatsApp messages ${Math.round((w[i].sentAt - w[i - 1].sentAt) / 1000)} s apart`)); }
    sum[l.stage] = (sum[l.stage] || 0) + 1;
  }
  assert.deepEqual(errors, []); await b.close(); srv.kill(); console.log('soak checks passed', JSON.stringify(sum), `sent ${out.length}, refused ${bad}, replies ${k}`);
})().catch((e) => { console.error(String(e && e.stack || e).slice(0, 900)); srv.kill(); process.exit(1); });
