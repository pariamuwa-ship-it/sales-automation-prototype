// Browser check: emails written for each lead (preview, sending, unsubscribe, card window, an older browser's cards). Starts its own mock server (port 3114), nothing real is sent.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs'), os = require('os'), cp = require('child_process');
const dir = process.env.SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'em-')), U = 'http://localhost:3114', out = [];
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT: '3114' } });
srv.stderr.on('data', (d) => process.stderr.write(d));
srv.stdout.on('data', (d) => String(d).split('\n').filter((x) => x.startsWith('OUT ')).forEach((x) => out.push(JSON.parse(x.slice(4)))));
const mails = () => out.filter((o) => /resend/.test(o.url)).map((o) => o.body);
const until = async (f, what) => { for (let i = 0; i < 150; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 100)); } throw new Error('waited too long: ' + what); };
(async () => {
  await until(() => fetch(U + '/').then(() => true, () => false), 'server');
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1360, height: 900 } }), p = await ctx.newPage(); p.setDefaultTimeout(8000);
  const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
  const KEY = await fs.promises.readFile(path.join(__dirname, '../public/index.html'), 'utf8').then((t) => t.match(/KEY='([^']+)'/)[1]);
  const saved = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  await p.goto(U + '/#leads'); await p.waitForSelector('#dlgPw[open]'); await p.fill('#pwIn', 'pw123'); await p.keyboard.press('Enter'); await p.waitForSelector('#dlgPw[open]', { state: 'hidden' });
  // A browser with the old cards: untouched ones become "written for each lead", the team's own words stay, the note for the team is gone
  await p.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)), N = "One clickable picture for the service this lead needs. A click opens the web app with the lead's own link.";
    const set = (d, o) => { const c = s.cards['email_awareness_' + d]; delete c.own; Object.assign(c, { body: N, status: 'approved' }, o); };
    set(4, { subject: 'Why customers cannot find {business} online' }); set(8, { subject: 'Our own subject {name}' }); set(11, { subject: 'Thanks for your time on the call, {name}', title: 'After the call' }); set(18, { subject: 'One last note for {business}' });
    s.stepMs = 120000; window.onbeforeunload = null; localStorage.setItem(k + '_t', JSON.stringify(s)); }, KEY);
  await p.addInitScript((k) => { const t = localStorage.getItem(k + '_t'); if (t) { localStorage.setItem(k, t); localStorage.removeItem(k + '_t'); } }, KEY);
  await p.goto(U + '/?again=1#content'); await p.waitForSelector('#ctabs');
  let cards = (await saved()).cards; assert.deepEqual([4, 8, 11, 18].map((d) => cards['email_awareness_' + d].own), [false, true, false, false]); assert.ok(!JSON.stringify(cards).includes('One clickable picture')); assert.equal(cards.email_awareness_11.title, 'Thank you and first step');
  // Card window
  await p.click('#ctabs [data-c="email"]'); await p.waitForSelector('text=Written for each lead'); await p.click('[data-k="email_awareness_4"]');
  await p.waitForSelector('[data-sample]'); await until(() => p.$eval('[data-sample]', (i) => i.naturalWidth === 1200), 'example picture'); assert.equal(await p.isVisible('#kAiBox'), false); assert.equal(await p.isVisible('#kPic'), false); assert.equal(await p.isVisible('#kS'), false);
  await p.screenshot({ path: path.join(dir, 'card.png') });
  await p.selectOption('#kMode', 'own'); assert.ok(await p.isVisible('#kS') && await p.isVisible('#kAiBox') && await p.isVisible('#kPic')); await p.selectOption('#kMode', 'lead'); await p.click('#dlgCard .dlg-f .primary'); await p.waitForSelector('#dlgCard[open]', { state: 'hidden' });
  assert.equal((await saved()).cards.email_awareness_4.own, false);
  // Add a lead, read the email, then let it go
  await p.goto(U + '/?again=1#leads'); await p.evaluate(() => openAdd());
  await p.fill('#aName', 'Asha Rao'); await p.fill('#aPhone', '9876500001'); await p.click('#wzNext'); await p.fill('#aBiz', 'Asha Salon'); await p.fill('#aEmail', 'asha@shop.test'); await p.fill('#aIndQ', 'salon'); await p.waitForTimeout(150); await p.click('#aBiz'); await p.click('#wzNext');
  await p.selectOption('#aSvc', 'AI Website'); await p.click('#wzAdd'); await p.waitForSelector('#pMail'); await p.click('#pMail');
  await until(() => p.$eval('#mBody img', (i) => i.naturalWidth === 1200).catch(() => false), 'the email picture'); assert.match(await p.innerText('#mBody'), /Asha Salon ke customers online/); await p.screenshot({ path: path.join(dir, 'preview.png') });
  const shown = await p.getAttribute('#mBody img', 'src'); assert.equal(mails().length, 0, 'reading it sends nothing'); await p.click('#dlgMail .dlg-f .primary');
  const next = async () => { await p.waitForSelector('[data-act="skip"]'); await p.click('[data-act="skip"]'); await p.waitForTimeout(1600); };
  for (let i = 0; i < 6 && !mails().length; i++) await next();
  assert.equal(mails().length, 1); const m = mails()[0]; assert.ok(m.html.includes(shown), 'the email that was shown is the one that went'); assert.deepEqual(m.to, ['asha@shop.test']); assert.equal(m.subject, 'Asha Salon ke customers online kya dekhte hain');
  await until(() => p.$('.wa-bubble img[src*="email-picture"]'), 'the email in What they received'); await p.locator('.wa-bubble img[src*="email-picture"]').scrollIntoViewIfNeeded(); await p.waitForTimeout(500); await p.screenshot({ path: path.join(dir, 'lead.png') });
  const q = await ctx.newPage(); await q.setViewportSize({ width: 640, height: 640 }); await q.setContent(m.html.replace(/https:\/\/localhost:3114/g, U)); await q.waitForLoadState('networkidle'); await q.screenshot({ path: path.join(dir, 'mail.png') });
  // The customer unsubscribes: the next email is not sent, WhatsApp goes on
  const u = new URL(m.headers['List-Unsubscribe'].slice(1, -1)); await q.goto(U + u.pathname + u.search); await q.screenshot({ path: path.join(dir, 'unsub.png') }); await q.click('button'); await q.waitForSelector('text=You are unsubscribed'); await q.close();
  const wa = () => out.filter((o) => /panel/.test(o.url)).length, before = wa(); for (let i = 0; i < 5 && !(await p.$('text=They unsubscribed from emails')); i++) await next();
  assert.equal(mails().length, 1); assert.ok(wa() > before, 'WhatsApp still goes'); assert.ok(await p.$('#dlgLead .pill:has-text("Unsubscribed")'));
  // A made-up lead is never sent anything for real
  await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); await p.goto(U + '/?again=1#integrations'); await p.click('[data-sim="meta_ads"]'); await p.waitForTimeout(1200);
  const phone = (await saved()).leads[0].phone, made = async () => (await saved()).leads.find((l) => l.phone === phone); await p.goto(U + '/?again=1#campaigns');
  for (let i = 0; i < 4 && !(await made()).steps.some((s) => s.ch === 'email' && s.status === 'sent'); i++) { await p.click('#bRun'); await p.waitForTimeout(1300); }
  const x = await made(); assert.equal(x.demo, true); assert.ok(x.steps.some((s) => s.ch === 'email' && s.status === 'sent'), 'its steps are shown as done'); assert.ok(!JSON.stringify(out).includes(phone), 'nothing really went to the made-up number'); assert.equal(mails().length, 1);
  // Phone width
  await p.setViewportSize({ width: 390, height: 800 }); await p.goto(U + '/?again=1#content'); await p.click('#ctabs [data-c="email"]'); await p.waitForTimeout(300); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll'); await p.click('[data-k="email_awareness_4"]'); await p.waitForTimeout(400); await p.screenshot({ path: path.join(dir, 'phone.png') });
  assert.deepEqual(errors, []); console.log('email page checks passed', dir); await b.close(); srv.kill();
})().catch((e) => { console.error(e); srv.kill(); process.exit(1); });
