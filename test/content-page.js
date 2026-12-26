// Browser check of the Content plan: what a person writes, approves, draws and sees. Starts its own server.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), { spawn } = require('child_process');
const PORT = 3127, U = `http://localhost:${PORT}`, openPage = require('./open-page');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT }, stdio: 'ignore' }); process.on('exit', () => srv.kill());
  for (let i = 0; i < 50; i++) { try { await fetch(U); break; } catch (e) { await new Promise((r) => setTimeout(r, 100)); } }
  const b = await chromium.launch(); let failed = 0;
  const part = async (name, fn, w = 1360) => {
    const c = await b.newContext({ viewport: { width: w, height: 860 } }); await openPage(c, U); const p = await c.newPage(); p.setDefaultTimeout(8000); const err = []; p.on('pageerror', (e) => err.push(String(e)));
    // the AI: each answer waits until the check lets it go
    const ai = { n: 0, asked: [], hold: false, free: [] }; await p.route('**/api/write', async (r) => { ai.asked.push(r.request().postDataJSON()); const k = ++ai.n; if (ai.hold) await new Promise((ok) => ai.free.push(ok)); await r.fulfill({ json: { ok: true, parts: r.request().postDataJSON().channel === 'rcs' ? [`AI ${k}`] : [`AI ${k} one`, 'two', 'three'], subject: 'S', body: 'B' } }).catch(() => {}); });
    ai.go = async () => { while (!ai.free.length) await p.waitForTimeout(20); ai.free.shift()(); await p.waitForTimeout(150); };
    const card = (k) => p.evaluate((k) => JSON.parse(JSON.stringify(cardAt(k))), k), open = (k) => p.click(`.ct-card[data-k="${k}"]`), shut = () => p.waitForSelector('#dlgCard[open]', { state: 'hidden' });
    const T = 'whatsapp_awareness_1', H = 'whatsapp_awareness_3', L = 'whatsapp_awareness_21';
    try {
      await p.goto(U + '/#content'); await p.waitForSelector('#dlgPw[open]'); await p.fill('#pwIn', 'pw123'); await p.keyboard.press('Enter'); await p.waitForSelector('#dlgPw[open]', { state: 'hidden' }); await p.evaluate(() => { location.hash = '#content'; }); await p.waitForSelector('.ct-card');
      await fn({ p, ai, card, open, shut, T, H, L }); assert.deepEqual(err, []); console.log('ok   ' + name);
    } catch (e) { failed++; console.log(`FAIL ${name}: ${String(e.stack).slice(0, 700)}\n${err.join('\n')}`); }
    await c.close();
  };
  const all = [
    ['AI words are never live before a person saves them', async ({ p, card, open, shut, T }) => {
      const was = await card(T); await open(T); await p.click('#kAiOpen'); await p.click('#kAi'); await p.waitForFunction(() => kP0.value.startsWith('AI ')); assert.deepEqual(await card(T), was, 'the stored message is untouched'); assert.match(await p.innerText('#kPill'), /not saved/i);
      await p.click('#kUndo'); assert.equal(await p.inputValue('#kP0'), was.parts[0]); assert.ok(await p.isDisabled('#kOk'), 'nothing left to save');
      await p.fill('#kP0', 'My words'); await p.keyboard.press('Escape'); await p.waitForSelector('#dlgConfirm[open]'); await p.click('#cfNo'); assert.equal(await p.inputValue('#kP0'), 'My words');
      await p.click('#kNextC'); await p.waitForSelector('#dlgConfirm[open]'); await p.click('#cfYes'); assert.equal(await p.innerText('#kTitle'), 'Hint'); assert.deepEqual(await card(T), was); await p.click('#kX'); await shut();
    }],
    ['rewrite one message: wishes, the words on screen, try again, the old words back', async ({ p, ai, card, open, shut, T }) => {
      const was = await card(T); await open(T); assert.match(await p.innerText('#kAiOpen'), /Rewrite with AI/); await p.fill('#kP0', 'On screen'); await p.click('#kAiOpen'); assert.match(await p.innerText('#kAiMsg'), /approved/);
      await p.click('[data-wish="shorter"]'); await p.click('[data-wish="fresh"]'); await p.click('[data-wish="fresh"]'); await p.fill('#kExtra', 'price seekers'); await p.selectOption('#kAbout', { index: 1 }); const svc = await p.inputValue('#kAbout'); await p.press('#kExtra', 'Enter'); await p.waitForFunction(() => kP0.value === 'AI 1 one');
      const a = ai.asked[0]; assert.deepEqual([a.wishes, a.extra, a.service, a.current.parts[0]], [['shorter'], 'price seekers', svc, 'On screen']); assert.ok(svc && a.others.length > 3 && !a.others.some((x) => x.startsWith(was.parts[0])));
      assert.match(await p.innerText('#kPrev'), /AI 1 one/); assert.equal(await p.innerText('#kAi'), 'Try again'); await p.click('#kAi'); await p.waitForFunction(() => kP0.value === 'AI 2 one'); await p.click('#kUndo'); assert.equal(await p.inputValue('#kP0'), 'On screen', 'back to the first words, not the AI ones'); assert.equal(await p.innerText('#kAi'), 'Rewrite'); assert.deepEqual(await card(T), was);
      await p.click('#kAi'); await p.waitForFunction(() => kP0.value === 'AI 3 one'); await p.click('#kDraft'); await shut(); assert.equal((await card(T)).parts[0], 'AI 3 one'); await open(T); assert.ok(await p.isHidden('#kAiBox')); await p.click('#kAiOpen'); assert.equal(await p.locator('[data-wish][aria-pressed="true"]').count(), 0); assert.ok(await p.isHidden('#kUndo'));
    }],
    ['an answer for a closed or other message is thrown away', async ({ p, ai, card, open, shut, T, H }) => {
      ai.hold = true; const h = await card(H); await open(T); await p.click('#kAiOpen'); await p.click('#kAi'); await p.click('#kX'); await shut(); await open(H); assert.ok(await p.isHidden('#kAiBox'), 'closed on the next message'); await p.click('#kAiOpen'); assert.ok(await p.isDisabled('#kAi')); await ai.go(); assert.equal(await p.inputValue('#kP0'), h.parts[0]); assert.ok(await p.isEnabled('#kAi'));
      await p.click('#kAi'); await p.click('#kX'); await shut(); await ai.go(); assert.equal(await p.$('#dlgCard[open]'), null, 'it does not open again'); assert.deepEqual(await card(H), h);
    }],
    ['save, filter, approve only what is shown', async ({ p, card, open, shut, T, H, L }) => {
      await open(T); await p.fill('#kP0', 'New {business}'); assert.match(await p.innerText('#kPrev'), /New Rao Traders/); await p.click('#kDraft'); await shut(); assert.equal((await card(T)).status, 'draft'); assert.equal(await p.innerText('#ctabs [data-c="whatsapp"] .ct-n'), '1');
      await open(H); await p.fill('#kP1', ''); assert.ok(await p.isDisabled('#kOk')); assert.match(await p.innerText('#kWhy'), /Part 2/); await p.click('#kDraft'); await shut(); await open(L); await p.click('#kRev'); await shut();
      await p.evaluate(() => { S.cards.email_awareness_4.status = 'draft'; commit(); });
      await p.click('[data-f="in_review"]'); assert.equal(await p.locator('.ct-card').count(), 1); await p.click('[data-f=""]');
      await p.click('#apAll'); const say = await p.innerText('#cfB'); assert.match(say, /Teaser/); assert.match(say, /Last message/); assert.ok(!/Hint/.test(say)); await p.click('#cfYes');
      assert.deepEqual([(await card(T)).status, (await card(H)).status, (await card(L)).status, (await card('email_awareness_4')).status], ['approved', 'draft', 'approved', 'draft'], 'the unfinished one and the email stay');
    }],
    ['read and approve one after another', async ({ p, card, shut, T, H }) => {
      await p.evaluate(([a, b]) => { S.cards[a].status = 'draft'; S.cards[b].status = 'in_review'; commit(); }, [T, H]); await p.click('#rdAll'); assert.match(await p.innerText('#kSub'), /^1 of 2/); assert.equal(await p.innerText('#kOk'), 'Approve, next'); await p.click('#kOk'); assert.match(await p.innerText('#kSub'), /^2 of 2/); assert.equal(await p.innerText('#kTitle'), 'Hint'); await p.click('#kOk'); await shut();
      assert.equal((await card(H)).status, 'approved'); assert.equal(await p.$('#rdAll'), null);
    }],
    ['write the empty ones: once each, on another tab too, and Stop', async ({ p, ai, card, T, H, L }) => {
      ai.hold = true; await p.evaluate((k) => { for (const x of k) Object.assign(S.cards[x], { status: 'missing', parts: ['', '', ''] }); commit(); }, [T, H, L]); await p.click('#wrAll'); assert.match(await p.innerText('.ct-run'), /1 of 3/); assert.equal(await p.$('#wrAll'), null, 'no second run');
      await p.click('#ctabs [data-c="email"]'); assert.equal(await p.$('.ct-run'), null); await ai.go(); await p.click('#ctabs [data-c="whatsapp"]'); assert.match(await p.innerText('.ct-run'), /2 of 3/); await p.click('#wrStop'); await ai.go(); await p.waitForSelector('#wrAll');
      assert.equal(ai.n, 2); assert.deepEqual([(await card(T)).status, (await card(H)).status, (await card(L)).status], ['draft', 'draft', 'missing']);
    }],
    ['RCS: one box, one message, days that are free', async ({ p, ai, card, shut }) => {
      await p.click('#ctabs [data-c="rcs"]'); assert.match(await p.innerText('.ct-none'), /not sent by the app yet/); await p.click('#addFirst'); await p.selectOption('#nDay', '5'); await p.click('#fNew .primary'); await p.waitForSelector('#dlgCard[open]'); assert.equal(await p.locator('#kBody textarea').count(), 1);
      assert.match(await p.innerText('#kAiOpen'), /Write it with AI/); await p.click('#kAiOpen'); assert.equal(await p.locator('[data-wish="fresh"]').count(), 0); await p.click('#kAi'); await p.waitForFunction(() => kP0.value === 'AI 1'); assert.equal(ai.asked[0].current, undefined); assert.equal(ai.asked[0].channel, 'rcs'); await p.click('#kOk'); await shut(); assert.deepEqual((await card('rcs_awareness_5')).parts, ['AI 1']);
      await p.click('#addCard'); assert.ok(await p.$eval('#nDay option[value="5"]', (o) => o.disabled)); await p.click('#dlgNew [data-close]'); await p.click('.ct-card'); await p.click('#kDel'); await p.click('#cfYes'); await shut(); await p.waitForSelector('.ct-none');
    }],
    ['an own picture: used after saving, put online when it is sent', async ({ p, card, open, shut, T }) => {
      await open(T); const pick = async (f) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#kPicUp')]); await fc.setFiles(f); };
      await pick({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('x') }); await p.waitForFunction(() => /PNG, JPG/.test(kPicMsg.textContent)); await pick({ name: 'a.png', mimeType: 'image/png', buffer: PNG }); await p.waitForSelector('#kPicRm'); assert.equal((await card(T)).img, undefined);
      await p.click('#kOk'); await shut(); const id = (await card(T)).img; assert.match(id, /^p-/); const on = await p.evaluate((x) => picOnline(x), id); assert.ok(on && !on.startsWith('p-')); assert.equal(await p.evaluate((x) => picOnline(x), id), on, 'only put online once');
      const files = () => p.evaluate(() => vidStore('readonly', (s) => s.getAllKeys())); assert.ok((await files()).includes(id)); await open(T); await p.click('#kPicRm'); await p.click('#kOk'); await shut(); await p.waitForTimeout(200); assert.ok(!(await files()).includes(id), 'the unused file is removed');
    }],
    ['as a customer sees it: the messages the sender would choose', async ({ p, card, open, H }) => {
      await p.evaluate(() => { libSet('salon', 'retailer', true); Object.assign(cardAt('lib|salon|retailer|awareness|7'), { parts: ['Salon one', 'Salon two', 'Salon three'], status: 'approved' }); S.cards.whatsapp_awareness_3.status = 'draft'; commit(); });
      await p.click('[data-v="customer"]'); let t = await p.innerText('.cu-chat'); assert.match(t, /“Hint” is not approved/); assert.ok(!/Salon one/.test(t)); assert.match(t, /Market badal raha hai, Asha/); assert.match(t, /No welcome video/);
      await p.selectOption('#cuBiz', 'salon|retailer'); t = await p.innerText('.cu-chat'); assert.match(t, /Salon one/); assert.match(t, /from the Message library/);
      await p.evaluate(() => { const s = S.services.find((x) => normInd(x.n).replace(/ /g, '') === 'aiqr') || (S.services.push({ id: 'aiqrx', n: 'AIQR' }), S.services.at(-1)); s.id = s.id || 'aiqrx'; S.vids = { ...S.vids, ['any|' + s.id]: { name: 'v.mp4' } }; commit(); planDraw(); });
      t = await p.innerText('.cu-chat'); assert.match(t, /Chai phir thandi/); assert.ok(!/Market badal raha hai/.test(t), 'the welcome takes the place of Day 1');
      await p.click('[data-cs="conversation"]'); t = await p.innerText('.cu-chat'); assert.ok(!/Chai phir thandi|Carousel/.test(t)); await p.locator('.cu-when .linkbtn').first().click(); await p.waitForSelector('#dlgCard[open]');
    }],
    ['updates do not disturb the page; Day 1 stays; library sets work the same', async ({ p, card, open, shut, T }) => {
      await p.evaluate(() => { document.querySelector('.ct-card').mark = 1; commit(); }); assert.ok(await p.evaluate(() => document.querySelector('.ct-card').mark === 1), 'not redrawn when nothing changed');
      await p.focus('.ct-card >> nth=3'); const k = await p.evaluate(() => document.activeElement.dataset.k); await p.evaluate(() => { S.cards.whatsapp_conversation_1.status = 'draft'; commit(); }); assert.equal(await p.evaluate(() => document.activeElement.dataset.k), k, 'the keyboard keeps its place');
      await open(T); await p.click('#kDel'); assert.equal(await p.$('#dlgConfirm[open]'), null); await p.click('#kX'); await shut();
      await p.goto(U + '/#library'); await p.waitForSelector('.lib3'); await p.locator('.lib3 .pg-slot').first().click(); await p.waitForSelector('.ct-card.missing'); await p.locator('.ct-card').first().click(); assert.ok(await p.isHidden('#kDel')); for (const i of [0, 1, 2]) await p.fill('#kP' + i, 'Part ' + i); await p.click('#kOk'); await shut(); await p.waitForFunction(() => /^1 of 15/.test(document.querySelector('.ct-prog').innerText));
    }],
    ['phone', async ({ p, open, shut, T }) => {
      const fits = async (n) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#dlgCard[open] .dlg-b > *, #dlgCard[open] .ce-form > *')].every((e) => { const r = e.getBoundingClientRect(); return !r.width || (r.left >= 8 && r.right <= innerWidth - 8); })), n);
      await fits('cards'); await open(T); await p.waitForTimeout(700); await fits('window'); await p.click('#kAiOpen'); await fits('rewrite'); await p.click('#kX'); await shut(); await p.click('[data-v="customer"]'); await fits('customer'); assert.ok(await p.$eval('.ct-seg', (e) => e.offsetHeight < 60));
    }, 390],
  ];
  for (let i = 0; i < all.length; i += 4) await Promise.all(all.slice(i, i + 4).map((x) => part(...x)));
  await b.close(); srv.kill(); if (failed) process.exit(1); console.log('content plan check passed');
})();
