// Browser check: Tara, the assistant. Starts its own mock server (port 3120), nothing real is sent.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), openPage = require('./open-page'), cp = require('child_process'), U = 'http://localhost:3120', asks = [], errors = [];
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT: '3120' } });
let buf = ''; srv.stderr.on('data', (d) => process.stderr.write(d)); srv.stdout.on('data', (d) => { buf += d; const l = buf.split('\n'); buf = l.pop(); l.filter((x) => x.startsWith('ASK ')).forEach((x) => asks.push(JSON.parse(x.slice(4)))); });
const SHOT = process.env.SHOT_DIR, KEY = require('fs').readFileSync(path.join(__dirname, '../public/index.html'), 'utf8').match(/KEY='([^']+)'/)[1];
const saved = (p) => p.evaluate((k) => { save(); return JSON.parse(localStorage.getItem(k)); }, KEY), rest = (s) => JSON.stringify([s.leads.length, s.cards, s.tl, s.lib]);
(async () => {
  for (let i = 0; i < 50; i++) { try { await fetch(U); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  const b = await chromium.launch();
  const open = async (w, h) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }); await openPage(c, U); const p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => errors.push(String(e))); await p.goto(U + '/#leads'); await p.waitForSelector('#dlgPw[open]'); return p; };
  const shot = (p, n) => (SHOT ? p.screenshot({ path: path.join(SHOT, n + '.png') }) : null), last = (p) => p.locator('.ask-r').last().innerText();
  // Sample mode (a customer looks on): the four ready questions are answered by the page, a simple request shows a card, any other typed question offers the password
  const sample = async (w, h, n) => {
    const p = await open(w, h); await p.click('#pwSkip'); await p.waitForTimeout(500); assert.ok(await p.isVisible('#askOpen')); assert.ok(await p.isHidden('#ask')); await shot(p, n + '1');
    assert.ok(await p.$eval('#askOpen img', (e) => e.naturalWidth > 0), 'her picture loads');
    await p.click('#askOpen'); assert.ok(await p.isHidden('#askOpen')); await shot(p, n + '2');
    for (let i = 0; i < 4; i++) { if (i) await p.click('#askNew'); await p.click(`[data-idea="${i}"]`); const t = await last(p); assert.ok(t.length > 30 && !/undefined|NaN|\[object|\]\(/.test(t), t); if (n === 's') console.log(`${i}: ${t.replace(/\n+/g, ' / ').slice(0, 230)}`); }
    await p.click('#askNew'); const eg = await p.locator('[data-try]').innerText(); assert.match(eg, /^Mark .+ as interested, wants a demo$/); await p.click('[data-try]'); await shot(p, n + '3'); assert.match(await last(p), /Awareness → Engagement/);
    await p.click('[data-ok]'); await shot(p, n + '4'); assert.match(await last(p), /Saved/); assert.equal(await p.evaluate((x) => S.leads.find((l) => x.includes(l.name)).stage, eg), 'conversation');
    for (const [q, re] of [['pause Leads added by hand', /Pause a batch/], ['Mark nobody here as interested', /Which lead\?/], ['mark Priya', /What should I log|Which one|Which lead/], ['add lead Asha Rao, Rao Mart', /Opens the Add lead window/]]) { await p.fill('#askT', q); await p.keyboard.press('Enter'); assert.match(await last(p), re, q); }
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
  assert.equal(rest(await saved(p)), before, 'a question changes nothing');
  // Approval cards. The mock AI answers "ACT {...}" with that action; the page writes the card from its own data.
  const act = async (a) => { const n = await p.locator('.ask-r').count(); await p.fill('#askT', 'ACT ' + JSON.stringify(a)); await p.keyboard.press('Enter'); await p.waitForFunction((k) => document.querySelectorAll('.ask-r').length > k && !document.querySelector('.ask-step'), n); return last(p); };
  const L = (id) => p.evaluate((i) => { const l = S.leads.find((x) => x.id === i); return { stage: l.stage, eng: l.eng, out: l.consent, on: !!l.onboarded, why: l.closedReason, h: l.hist.map((x) => x.text).join(' | ') }; }, id), tap = (w) => p.locator(`.ask-card [data-${w}]`).last().click(), id = (fn) => p.evaluate(`(${fn})(S.leads).id`), whole = () => p.evaluate(() => JSON.stringify(S.leads.map((l) => [l.id, l.stage, l.eng, l.consent]).concat(S.batches)));
  await p.evaluate(() => { S.mode = 'off'; S.pausedAt = now(); }); // nothing moves by itself during these checks
  const aw = await id((x) => x.find((l) => l.demo && l.stage === 'awareness' && l.eng !== 'review' && l.consent === 'in'));
  const w0 = await whole(); let t = await act({ action: 'log_contact', lead_id: aw, outcome: 'interested', channel: 'phone', note: 'wants a demo' });
  assert.match(t, /Log a contact result/); assert.match(t, /Interested reply · Phone call/); assert.match(t, /Awareness → Engagement/); assert.match(t, /wants a demo/); assert.match(t, /Sending is paused/); assert.equal(await whole(), w0, 'a card alone changes nothing');
  await p.fill('#askT', 'yes'); await p.keyboard.press('Enter'); await p.waitForFunction(() => !document.querySelector('.ask-step')); assert.equal(await whole(), w0, 'typing yes is not approval');
  assert.match(asks.at(-1).messages.map((m) => m.content).join(' '), /It is waiting for their Approve, nothing has changed/);
  await tap('no'); assert.match(await p.locator('.ac-state').last().innerText(), /Cancelled. Nothing was changed/); assert.equal(await whole(), w0);
  await act({ action: 'log_contact', lead_id: aw, outcome: 'interested', channel: 'phone', note: 'wants a demo' }); await p.locator('.ask-card [data-ok]').last().dblclick(); assert.match(await last(p), /Saved. The contact is in the lead's history/);
  let l = await L(aw); assert.equal(l.stage, 'conversation'); assert.equal(l.eng, 'engaged'); assert.equal(l.h.split('Contact logged by you, via Tara: Interested reply (Phone call). Note: “wants a demo”').length, 2, 'saved once: ' + l.h); assert.ok(await p.isVisible('#ask'));
  const rv = await id((x) => x.find((l) => l.eng === 'review')); assert.match(await act({ action: 'decide_review', lead_id: rv, interested: false }), /Not interested yet: Unengaged/); await tap('ok'); assert.equal((await L(rv)).eng, 'unengaged'); assert.match(await act({ action: 'decide_review', lead_id: rv, interested: true }), /not waiting for review/);
  await act({ action: 'move_back', lead_id: aw }); await tap('ok'); l = await L(aw); assert.equal(l.stage, 'awareness'); assert.match(l.h, /Moved back to Awareness by you, via Tara/);
  await p.evaluate((i) => { const x = S.leads.find((y) => y.id === i); closeLead(x, 'No reply after Day 21', now()); commit(); }, aw); assert.match(await act({ action: 'reopen', lead_id: aw }), /Closed → Awareness/); await tap('ok'); assert.equal((await L(aw)).stage, 'awareness');
  assert.match(await act({ action: 'log_contact', lead_id: aw, outcome: 'opted_out' }), /do-not-contact/); await tap('ok'); l = await L(aw); assert.equal(l.why, 'Opted out'); assert.equal(l.out, 'out'); assert.match(await act({ action: 'reopen', lead_id: aw }), /only leads that were closed for no reply/);
  const win = await id((x) => x.find((l) => l.demo && l.stage === 'conversation' && l.eng !== 'review')); assert.match(await act({ action: 'log_contact', lead_id: win, outcome: 'order_confirmed' }), /Win \(paid\)/); await tap('ok'); assert.ok((await L(win)).on);
  // a card shown before something changed no longer works; neither does an old one
  const o2 = await id((x) => x.find((l) => l.demo && l.stage === 'awareness' && l.eng !== 'review' && l.consent === 'in')); await act({ action: 'log_contact', lead_id: o2, outcome: 'declined' }); await p.evaluate((i) => { S.leads.find((y) => y.id === i).stage = 'conversation'; }, o2); await tap('ok'); assert.match(await last(p), /changed since I showed the card/); assert.equal((await L(o2)).stage, 'conversation');
  await act({ action: 'move_back', lead_id: o2 }); await p.evaluate(() => { askMsgs.at(-1).card.at -= 7e5; }); await tap('ok'); assert.match(await last(p), /older than 10 minutes/); assert.equal((await L(o2)).stage, 'conversation');
  await act({ action: 'pause_batch', batch_id: 'drip', paused: true }); await tap('ok'); assert.ok(await p.evaluate(() => S.batches.find((b) => b.id === 'drip').pausedAt)); await act({ action: 'pause_batch', batch_id: 'drip', paused: false }); await tap('ok'); assert.ok(!(await p.evaluate(() => S.batches.find((b) => b.id === 'drip').pausedAt)));
  // made-up values never become a card, and her text cannot carry markup
  const w1 = await whole(); for (const a of [{ action: 'log_contact', lead_id: 'nobody', outcome: 'interested' }, { action: 'delete_all' }, { action: 'log_contact', lead_id: o2, outcome: 'win' }, { action: 'pause_batch', batch_id: 'x' }]) { const n = await p.locator('.ask-card').count(); await act(a); assert.equal(await p.locator('.ask-card').count(), n, JSON.stringify(a)); } assert.equal(await whole(), w1);
  assert.match(await act({ action: 'add_lead', name: 'Asha <b>Rao</b>', business: 'Rao Mart' }), /Asha <b>Rao<\/b>/); const c0 = await p.evaluate(() => S.leads.length); await tap('ok'); await p.waitForSelector('#dlgAdd[open]'); assert.equal(await p.inputValue('#aName'), 'Asha <b>Rao</b>'); assert.equal(await p.inputValue('#aBiz'), 'Rao Mart'); assert.equal(await p.evaluate(() => S.leads.length), c0, 'nothing saved yet'); await p.evaluate(() => $('dlgAdd').close());
  await act({ action: 'move_back', lead_id: o2 }); const qs = await p.locator('.ask-q').count();
  await p.reload(); await p.click('#askOpen'); assert.equal(await p.locator('.ask-q').count(), Math.min(qs, 15), 'the chat is still there after a reload'); assert.equal(await p.locator('[data-ok]').count(), 0); assert.match(await last(p), /from before the page was reloaded/);
  assert.deepEqual(errors, []); await b.close(); srv.kill(); console.log('Tara checks passed');
})().catch((e) => { console.error(e); srv.kill(); process.exit(1); });
