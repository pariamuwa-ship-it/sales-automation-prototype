// Browser check: Content plan > Carousel and sending it after the welcome. Own mock servers (3141 = carousel address set, 3142 = not set), nothing real is sent.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), openPage = require('./open-page'), cp = require('child_process'), outs = { 3141: [], 3142: [] }, errors = [];
const srv = [3141, 3142].map((port) => { const s = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT: String(port), CAROUSEL: port === 3141 ? '1' : '' } }); let buf = ''; s.stderr.on('data', (d) => process.stderr.write(d)); s.stdout.on('data', (d) => { buf += d; const l = buf.split('\n'); buf = l.pop(); l.filter((x) => x.startsWith('OUT ')).forEach((x) => outs[port].push(JSON.parse(x.slice(4)))); }); return s; });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
(async () => {
  for (const port of [3141, 3142]) for (let i = 0; i < 50; i++) { try { await fetch('http://localhost:' + port); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  const b = await chromium.launch();
  const open = async (port, pw, w = 1366) => { const c = await b.newContext({ viewport: { width: w, height: 820 }, isMobile: w < 700, hasTouch: w < 700 }); await openPage(c, 'http://localhost:' + port); const p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => errors.push(String(e))); await p.goto(`http://localhost:${port}/#content`); await p.waitForSelector('#dlgPw[open]'); if (pw) { await p.fill('#pwIn', 'pw123'); await p.keyboard.press('Enter'); await p.waitForFunction(() => SERVER === 'ok'); } else await p.click('#pwSkip'); await p.waitForSelector('#dlgPw[open]', { state: 'hidden' }); return p; };
  const page = (p) => p.click('#ctabs [data-c=carousel]'), pill = (p) => p.locator('#crHead .pill').innerText(), car = (p, k) => p.evaluate((x) => S.car[x], k);

  // the page: pick, edit, save, approve, own picture, unsaved changes
  const editor = async (w) => {
    const p = await open(3142, false, w); await page(p); assert.match(await pill(p), /Approved/); assert.equal(await p.locator('.cr-ed').count(), 5); assert.equal(await p.$$eval('.cr-ed img', (e) => e.filter((i) => i.naturalWidth > 0).length), 5);
    await p.selectOption('#crInd', 'jewellery'); assert.match(await p.locator('#crHead').innerText(), /Jewellery.*Retailer/); assert.equal(await p.locator('.cr-ed').count(), 0); assert.ok(await p.isDisabled('#crOk'));
    await p.click('#crAdd'); await p.keyboard.type('AIQR\nOne scan'); await p.fill('#crL0', 'http://amuwa.com'); assert.match(await p.locator('#crTodo').innerText(), /at least 2 cards.*add a picture/); await p.fill('#crL0', 'https://amuwa.com'); await p.click('#crAdd'); assert.equal(await p.inputValue('#crL1'), 'https://amuwa.com'); await p.fill('#crT1', 'Two <b>');
    for (const k of [0, 1]) { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click(`[data-cu="${k}"]`)]); await fc.setFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG }); await p.waitForFunction((n) => document.querySelectorAll('.cr-ed img').length > n, k); }
    // typing survives the page's own clock and other leads' messages
    await p.fill('#crIntro', 'Hi {name}!'); await p.focus('#crT0'); await p.keyboard.type('ZZ'); await p.evaluate(() => { commit(); commit(); }); assert.match(await p.inputValue('#crT0'), /ZZ/); assert.equal(await p.evaluate(() => document.activeElement.id), 'crT0'); assert.match(await p.locator('#crPrev').innerText(), /Hi Asha!/); assert.match(await pill(p), /unsaved/);
    await p.selectOption('#crInd', 'general'); await p.waitForSelector('dialog[open]'); await p.keyboard.press('Escape'); assert.match(await p.locator('#crHead').innerText(), /Jewellery/); assert.equal(await p.inputValue('#crInd'), 'jewellery');
    await p.click('#crOk'); assert.match(await pill(p), /^Approved$/); let z = await car(p, 'jewellery|retailer'); assert.equal(z.status, 'approved'); assert.equal(z.cards.length, 2); assert.match(z.cards[0].pic, /^p-/); assert.notEqual(z.cards[0].pic, z.cards[1].pic);
    await p.click('[data-cm="0"][data-d="1"]'); await p.fill('#crB0', 'See it'); await p.click('#crDraft'); z = await car(p, 'jewellery|retailer'); assert.equal(z.status, 'draft', 'a change makes it a draft again'); assert.equal(z.cards[0].title, 'Two <b>'); assert.equal(z.cards[0].button, 'See it');
    await p.reload(); await page(p); await p.selectOption('#crInd', 'jewellery'); await p.waitForFunction(() => [...document.querySelectorAll('.cr-ed img')].filter((i) => i.naturalWidth > 0).length === 2, null, { timeout: 5000 });
    const files = () => p.evaluate(() => vidStore('readonly', (s) => s.count())); assert.equal(await files(), 2); await p.click('[data-cx="1"]'); await p.click('#crDraft'); await p.waitForTimeout(200); assert.equal(await files(), 1, 'a picture no carousel uses is removed');
    assert.ok(await p.isVisible('#crPrev .cr-b'), 'the button of a card shows');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll'); await p.goto(p.url().replace(/#.*/, '#library')); await p.waitForFunction(() => /Carousel: approved/.test(document.getElementById('view').innerText) && /Carousel: draft/.test(document.getElementById('view').innerText)); };

  // sending, with the page's own clock moved by hand: a sample lead
  const rules = async () => {
    const p = await open(3142, false); const r = await p.evaluate(() => {
      const T = now(), out = {}, mk = (n, o = {}) => { const l = makeLead({ name: n, business: 'B', phone: '90000' + (55000 + S.leads.length), source: 'manual', industry: 'salon', category: 'retailer', demo: true, ...o }, T); S.leads.push(l); l.steps = []; return l; };
      const yes = (l, k = 'yes') => { l.lastReply = { kind: k, text: k, at: now() }; };
      let l = mk('Never'); carStart(l, T - 9e9 / 1000); out.never = carDue(l); out.neverText = carText(l);
      yes(l); out.late = carDue(l) - now(); out.which = carFor(l).name;
      l = mk('Soon'); carStart(l, T); yes(l); out.soon = carDue(l) - T; l.eng = 'review'; out.review = carDue(l); l.eng = ''; yes(l, 'no'); out.no = carDue(l); yes(l); l.consent = 'out'; out.stop = carDue(l); l.consent = 'in'; l.lastReply.at = now() - 864e5; l.car.from = 0; out.day = carDue(l);
      l = mk('Other', { industry: 'auto' }); carStart(l, T); out.general = carFor(l).name; const g = S.car['general|any'].status; S.car['general|any'].status = 'draft'; out.none = carFor(l); yes(l); out.noneText = carText(l); S.car['general|any'].status = g;
      l = mk('Uploaded', { source: 'csv' }); carStart(l, T); out.csv = !!l.car; S.carOn = false; l = mk('Off'); carStart(l, T); out.off = !!l.car; S.carOn = true;
      // a Yes moves the stage; the carousel still goes, once
      l = mk('Mover'); carStart(l, T); l.car.dueAt = T - 1; applyReply(l, 'yes', 'Yes', now()); out.stage = l.stage; out.kept = l.car.status; l.steps.forEach((s) => { s.status = 'cancelled'; }); l.lastReply.at = l.car.from; l.lastReply.at = now() - iv(); l.car.from = l.lastReply.at - 1; tick(); tick(); out.sent = l.car.status; out.msgs = l.msgs.filter((m) => m.cars).length; out.hist = l.hist.map((h) => h.text).join('|'); return { ...out, gap: carGap(), iv: iv() };
    });
    assert.equal(r.never, 0); assert.match(r.neverText, /first reply/); assert.equal(Math.round(r.late / 1000), Math.round(r.iv / 2000)); assert.match(r.which, /Salon/); assert.equal(r.soon, r.gap); assert.equal(r.review + r.no + r.stop + r.day, 0); assert.match(r.general, /General/); assert.equal(r.none, null); assert.match(r.noneText, /no approved carousel/); assert.equal(r.csv, false); assert.equal(r.off, false);
    assert.equal(r.stage, 'conversation'); assert.equal(r.kept, 'waiting'); assert.equal(r.sent, 'sent'); assert.equal(r.msgs, 1); assert.match(r.hist, /Carousel sent: Salon.*\(4 cards\)/);
    const id = await p.evaluate(() => S.leads.find((l) => l.name === 'Mover').id); await p.evaluate((i) => openLead(i), id); await p.waitForSelector('#dlgLead[open]'); assert.equal(await p.locator('#dlgLead .cr-card').count(), 4); assert.match(await p.locator('#carStep').innerText(), /Carousel, 30 minutes after the welcome/); if (process.env.SHOT_DIR) for (const [w, h] of [[1360, 900], [390, 844]]) { await p.setViewportSize({ width: w, height: h }); await p.locator('#dlgLead .cr-row').scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await p.screenshot({ path: path.join(process.env.SHOT_DIR, 'lead' + w + '.png') }); } };

  // a real lead: the exact message when the address is set; never "pretended" when it is not
  const real = async (port) => {
    const p = await open(port, true); await page(p); assert.match(await p.locator('#crSend').innerText(), port === 3141 ? /connected\. Leads you add/ : /not connected yet/); if (port === 3141) assert.equal(await p.locator('#crTest').count(), 1);
    const o = await p.evaluate(async () => { S.stepMs = 30000; const l = makeLead({ name: 'Real Person', business: 'RP', phone: '9876512345', source: 'manual', industry: 'food', category: 'retailer', real: true }, now()); S.leads.unshift(l); l.steps = []; carStart(l, now() - 1e6); l.lastReply = { kind: 'yes', text: 'Yes', at: now() - 9e4 };
      S.car['food|retailer'].cards[1].pic = 'p-own'; const cv = document.createElement('canvas'); cv.width = cv.height = 8; const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg')); await vidStore('readwrite', (st) => st.put(blob, 'p-own'));
      tick(); for (let i = 0; i < 80 && ['waiting', 'sending'].includes(l.car.status); i++) await new Promise((r) => setTimeout(r, 100)); tick(); return { s: l.car.status, n: l.car.note, m: l.msgs.filter((m) => m.cars).length }; });
    const sent = outs[port].filter((x) => x.body.interactive);
    if (port === 3142) { assert.equal(o.s, 'skipped'); assert.match(o.n, /not connected yet/); assert.equal(o.m, 0); assert.equal(sent.length, 0); return; }
    assert.deepEqual([o.s, o.m, sent.length], ['sent', 1, 1], JSON.stringify(o)); const x = sent[0]; assert.equal(x.url, 'https://panel.example/api/meta/v21.0/555/messages'); assert.equal(x.headers.authorization, 'Bearer tok'); assert.equal(x.body.to, '919876512345'); assert.equal(x.body.interactive.type, 'carousel'); assert.match(x.body.interactive.body.text, /^Hello Real,/);
    const cs = x.body.interactive.action.cards; assert.equal(cs.length, 4); assert.deepEqual(cs.map((c) => c.card_index), [0, 1, 2, 3]); assert.match(cs[0].header.image.link, /\/carousel\/aiqr\.jpg$/); assert.match(cs[1].header.image.link, /\/api\/image\?id=[a-f0-9]{24}$/); assert.deepEqual(cs[0].action, { name: 'cta_url', parameters: { display_text: 'Know more', url: 'https://amuwa.com' } });
    const img = await fetch(`http://localhost:${port}/api/image?id=` + cs[1].header.image.link.split('id=')[1]); assert.equal(img.headers.get('content-type'), 'image/jpeg'); };

  await Promise.all([editor(1366), editor(360), rules(), real(3141), real(3142)]);
  assert.deepEqual(errors, []); await b.close(); srv.forEach((s) => s.kill()); console.log('Carousel checks passed');
})().catch((e) => { console.error(e); srv.forEach((s) => s.kill()); process.exit(1); });
