// Browser check: is the page fit to show to a customer? Starts its own mock server (port 3115), nothing real is sent.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), fs = require('fs'), cp = require('child_process');
const U = 'http://localhost:3115', out = [], html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8'), KEY = html.match(/KEY='([^']+)'/)[1];
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT: '3115' } });
srv.stderr.on('data', (d) => process.stderr.write(d));
srv.stdout.on('data', (d) => String(d).split('\n').filter((x) => x.startsWith('OUT ')).forEach((x) => out.push(JSON.parse(x.slice(4)))));
const problems = [];
const VIEWS = ['leads', 'report', 'analytics', 'content', 'library', 'campaigns', 'timeline', 'guide', 'services', 'integrations'];
const INSIDE = /prototype|vercel|readme|redis|bolify|resend|booking_service|not built|main app|real app|nothing here is invented|13 sample|\bundefined\b|\bNaN\b|\[object|crocodial call/i;
(async () => {
  for (let i = 0; i < 50; i++) { try { await fetch(U); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  const b = await chromium.launch(), errors = problems;
  const open = async (o = {}) => { const c = await b.newContext({ viewport: { width: 1360, height: 860 }, ...o }), p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => errors.push(String(e))); return p; };
  const saved = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const words = async (p, where) => { const t = await p.evaluate(() => document.body.innerText), m = t.match(INSIDE); assert.ok(!m, `${where}: a customer would read "${m && m[0]}" in "${m && t.slice(Math.max(0, m.index - 40), m.index + 40)}"`); };
  const tour = async (p, what) => { for (const v of VIEWS) { await p.goto(U + '/#' + v); await p.waitForTimeout(150); await words(p, `${what} ${v}`); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${what} ${v}: sideways scroll`); } };
  const sample = async (p) => { await p.goto(U + '/#leads'); await p.waitForSelector('#dlgPw[open]'); await p.click('#pwSkip'); };

  // Sample mode: asked once, not again after a reload; every page in words a customer understands
  const computer = async () => {
    const p = await open(); await sample(p); await p.goto(U + '/?r=1#leads'); await p.waitForTimeout(500);
    assert.equal(await p.$('#dlgPw[open]'), null, 'the password is not asked again'); await tour(p, 'computer');
    const s = await saved(p); assert.ok(s.leads.every((l) => l.industry), 'every sample lead has a kind of business');
    assert.ok(!/double ho|40 nayi|30 din|slots bhar|amuwa\.com\/(app|start)|48 ghante/.test(JSON.stringify(s.cards)), 'no made-up results, promises or dead links');
    await p.goto(U + '/#library'); await p.waitForTimeout(200);
    assert.ok(await p.$$eval('.pg-table tbody th', (e) => e.every((x) => x.scrollWidth <= x.clientWidth + 1)), 'no name runs under the boxes');
  };
  const phone = async () => {
    const p = await open({ viewport: { width: 390, height: 800 } }); await sample(p); await tour(p, 'phone');
    await p.goto(U + '/#leads'); await p.click('#view tbody tr'); await p.waitForSelector('#dlgLead[open]'); await p.waitForTimeout(500); await words(p, 'phone lead');
    assert.ok(await p.evaluate(() => { const r = document.getElementById('dlgLead').getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; }), 'the lead panel fits');
  };
  // A browser that still holds the old sample words gets the new ones; the team's own words stay
  const older = async () => {
    const p = await open(); await sample(p); const src = html.match(/const OLD_WA=(\[[\s\S]*?\]);\n/)[1];
    await p.evaluate(([k, o]) => { const s = JSON.parse(localStorage.getItem(k)), w = eval(o); s.cards.whatsapp_awareness_15.parts = w.find((x) => x[0] === 'How the services help').slice(1); s.cards.whatsapp_awareness_3.parts = ['Our own', 'words', 'here']; localStorage.setItem('t', JSON.stringify(s)); }, [KEY, src]);
    await p.addInitScript((k) => { const t = localStorage.getItem('t'); if (t) { localStorage.setItem(k, t); localStorage.removeItem('t'); } }, KEY);
    await p.goto(U + '/?r=2#leads'); await p.waitForTimeout(300); const c = (await saved(p)).cards;
    assert.match(c.whatsapp_awareness_15.parts[2], /https:\/\/amuwa\.com$/); assert.equal(c.whatsapp_awareness_3.parts[0], 'Our own');
  };
  // Real sending on: a list from Excel arrives whole, and made-up sample numbers are never messaged
  const upload = async () => {
    const p = await open(); await p.goto(U + '/#leads'); await p.waitForSelector('#dlgPw[open]'); await p.fill('#pwIn', 'pw123'); await p.keyboard.press('Enter'); await p.waitForSelector('#dlgPw[open]', { state: 'hidden' });
    const up = async (t) => { await p.goto(U + '/#leads'); await p.click('.page-head button:has-text("Upload CSV")'); await p.fill('#cText', t); await p.click('#fCsv .dlg-f .primary'); await p.waitForTimeout(300); };
    await up('Full Name;Mobile No.;Company;City;E-mail;Service\n"Shah; Anil";+91 98765 43210;"Shah ""Best"" Stores";Pune;anil@x.test;seo\nBad;123;No;Pune;;\nDup;09876543210;Dup;Pune;;\nलीना;919876543211;लीना ब्यूटी;Pune;not-an-email;\n');
    let l = (await saved(p)).leads.filter((x) => /^98765432/.test(x.phone));
    assert.deepEqual(l.map((x) => [x.name, x.business, x.email, x.service]).sort(), [['Shah; Anil', 'Shah "Best" Stores', 'anil@x.test', 'SEO'], ['लीना', 'लीना ब्यूटी', '', '']].sort());
    assert.match(await p.innerText('body'), /2 leads uploaded, 1 already a lead, 1 without a valid phone number/);
    const n = (await saved(p)).batches.length; await up('Bad,1,x,y'); assert.equal((await saved(p)).batches.length, n, 'an empty list makes no batch'); await p.click('#dlgCsv [data-close]');
    await up('name,phone,business,city\nRohan Bhosale,9000011201,Bhosale Mobiles,Pune'); await p.goto(U + '/#campaigns');
    for (let i = 0; i < 3; i++) { const t = p.locator('[data-trig]:not([disabled])'); if (!(await t.count())) break; await t.last().click(); await p.click('dialog[open] .btn.primary'); await p.waitForTimeout(200); }
    for (let i = 0; i < 3; i++) { await p.click('#bRun'); await p.waitForTimeout(1200); }
    l = (await saved(p)).leads; assert.ok(l.find((x) => x.phone === '9000011201').steps.some((x) => x.status === 'sent')); const text = JSON.stringify(out);
    assert.ok(text.includes('919876543210'), 'the real list is messaged'); assert.ok(!/900001[01]\d{3}/.test(text), 'no made-up number is messaged'); assert.ok(text.includes('/amuwa-banner.png'));
    assert.ok(!/Bolify/.test(JSON.stringify((await saved(p)).leads)), 'a real call is noted in plain words');
  };
  // A long demo, fast-forwarded 45 minutes: a lead goes the whole way, nothing hangs
  const long = async () => {
    const p = await open(); await p.clock.install(); await p.goto(U + '/#leads'); await p.clock.runFor(500); await p.waitForSelector('#dlgPw[open]'); await p.click('#pwSkip'); await p.evaluate(() => openAdd());
    await p.fill('#aName', 'Ravi Kulkarni'); await p.fill('#aPhone', '9876512345'); await p.click('#wzNext'); await p.fill('#aBiz', 'Kulkarni Sweets'); await p.fill('#aEmail', 'ravi@x.test'); await p.fill('#aIndQ', 'sweets'); await p.clock.runFor(200); await p.click('#aBiz'); await p.click('#wzNext'); await p.selectOption('#aSvc', 'SEO'); await p.click('#wzAdd'); await p.clock.runFor(500);
    const me = async () => (await saved(p)).leads.find((l) => l.phone === '9876512345'), on = (ms) => p.clock.runFor(ms);
    await on(270000); await p.click('[data-r="yes"]'); await on(1500); assert.equal((await me()).stage, 'conversation'); await on(5000); await p.click('[data-r="yes"]'); await on(1500); assert.equal((await me()).stage, 'conversion');
    await p.click('[data-r="paid"]'); await on(1500); assert.ok((await me()).onboarded); await words(p, 'lead panel'); await p.click('#pClose');
    for (let i = 0; i < 9; i++) await on(300000);
    const s = await saved(p), end = Math.max(...s.events.map((e) => e.at));
    assert.equal(s.leads.flatMap((l) => l.steps.filter((x) => x.status === 'sending' || (x.status === 'waiting' && x.dueAt < end - 600000))).length, 0, 'nothing hangs');
    assert.ok(!(await me()).steps.some((x) => x.status === 'waiting'), 'a customer who paid gets nothing more');
  };
  await Promise.all([computer(), phone(), older(), upload(), long()]);
  assert.deepEqual(errors, []); console.log('demo ready checks passed'); await b.close(); srv.kill();
})().catch((e) => { console.error(e, problems); srv.kill(); process.exit(1); });
