// Browser check: a new lead gets only the welcome; Day 1 is a separate, later message and waits when the welcome failed. Starts its own mock server (port 3113).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), cp = require('child_process');
const U = 'http://localhost:3113', out = [];
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT: '3113' } });
srv.stdout.on('data', (d) => String(d).split('\n').filter((x) => x.startsWith('OUT ')).forEach((x) => out.push(JSON.parse(x.slice(4)))));
(async () => {
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1360, height: 900 } }), errors = []; p.on('pageerror', (e) => errors.push(String(e)));
  await p.clock.install(); await p.goto(U); await p.waitForTimeout(500);
  await p.fill('#pwIn', 'pw123'); await p.click('#fPw .btn.primary'); await p.waitForTimeout(400);
  // the welcome is the video one, so there has to be a video
  await p.goto(U + '/#content'); await p.click('.nav-sub [data-ch="videos"]'); await p.click('[data-vadd="service"]'); await p.fill('#vaN', 'AIQR'); await p.click('#fVadd .primary');
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[aria-label="Add a video for AIQR, Any business"]')]);
  await fc.setFiles({ name: 'v.mp4', mimeType: 'video/mp4', buffer: Buffer.concat([Buffer.from([0, 0, 0, 8]), Buffer.from('ftypisom')]) }); await p.waitForSelector('[aria-label^="Watch AIQR, Any business"]'); await p.goto(U + '/#leads');
  const run = async (ms) => { for (let i = 0; i < ms; i += 5000) { await p.clock.runFor(5000); await p.waitForTimeout(60); } };
  const add = async (n, ph) => { await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); openAdd(); }); await p.fill('#aName', n); await p.fill('#aPhone', ph); await p.click('#wzNext'); await p.fill('#aBiz', 'Biz'); await p.fill('#aIndQ', 'salon'); await p.click('#wzNext'); console.log('note:', await p.innerText('#realNote')); await p.click('#wzAdd'); };
  const st = (n) => p.evaluate((n) => (window.dispatchEvent(new Event('beforeunload')), JSON.parse(localStorage.getItem('amuwa_sales_proto_v1'))).leads.find((l) => l.name === n).steps.slice(0, 4).map((s) => `${s.ch}${s.day}:${s.status}`).join(' '), n);
  const wa = (ph) => out.filter((o) => String(o.body.phone).endsWith(ph)).map((o) => (/welcome$/.test(o.url) ? 'welcome' : 'day' + o.body.stage_day));
  await add('Asha One', '9876500001'); await run(60000);
  assert.deepEqual(wa('9876500001'), ['welcome'], 'only the welcome in the first minute'); console.log(await st('Asha One'));
  await p.screenshot({ path: path.join(process.env.SHOTS || '/tmp', 'welcome-first.png') });
  await run(75000); assert.deepEqual(wa('9876500001'), ['welcome'], 'the welcome replaces WhatsApp Day 1'); assert.match(await st('Asha One'), /^whatsapp0:sent whatsapp1:skipped ai_call2:/); console.log(await st('Asha One'));
  // the welcome fails: Day 1 waits, and goes one step after the retry
  await p.route('**/api/send', (r) => (r.request().postDataJSON().video ? r.fulfill({ json: { ok: false, error: 'refused' } }) : r.continue()));
  await add('Asha Two', '9876500002'); await run(150000);
  assert.deepEqual(wa('9876500002').filter((x) => x === 'day1'), []); assert.match(await st('Asha Two'), /^whatsapp0:failed whatsapp1:held/);
  await p.unroute('**/api/send'); await p.click('[data-retry]'); await run(30000); assert.deepEqual(wa('9876500002').filter((x) => /welcome|day1/.test(x)), ['welcome']);
  await run(110000); assert.deepEqual(wa('9876500002').filter((x) => /welcome|day1/.test(x)), ['welcome'], 'Day 1 is dropped once the retried welcome went'); assert.match(await st('Asha Two'), /^whatsapp0:sent whatsapp1:skipped/);
  // simulated lead from before there was a video: no welcome, Day 1 two minutes later
  const sim = await p.evaluate(() => { window.dispatchEvent(new Event('beforeunload')); const l = JSON.parse(localStorage.getItem('amuwa_sales_proto_v1')).leads.find((x) => x.name === 'Kavya Rao'); return l.msgs.slice(0, 2).map((m) => m.title + '@' + (m.at - l.createdAt)); }); console.log(sim); assert.match(sim[0], /Day 1.*@120000$/);
  // a lead saved by the older page (welcome inside Day 1) is split when the page opens
  const q = await (await b.newContext()).newPage(); q.on('pageerror', (e) => errors.push(String(e))); await q.goto(U); await q.waitForTimeout(500);
  const data = await q.evaluate(() => { window.dispatchEvent(new Event('beforeunload')); return JSON.parse(localStorage.getItem('amuwa_sales_proto_v1')); });
  data.mode = 'off'; data.pausedAt = Date.now(); const o = data.leads[0]; o.steps = [{ id: 'x', stage: 'awareness', day: 1, ch: 'whatsapp', dueAt: 5e12, status: 'waiting', welcome: true }];
  const c2 = await b.newContext(); await c2.addInitScript((d) => { if (!localStorage.getItem('amuwa_sales_proto_v1')) localStorage.setItem('amuwa_sales_proto_v1', d); }, JSON.stringify(data));
  const w = await c2.newPage(); w.on('pageerror', (e) => errors.push(String(e))); await w.goto(U); await w.waitForTimeout(500);
  const old = await w.evaluate((id) => { window.dispatchEvent(new Event('beforeunload')); return JSON.parse(localStorage.getItem('amuwa_sales_proto_v1')).leads.find((l) => l.id === id).steps.map((s) => `${s.day}:${!!s.welcome}:${s.dueAt - 5e12}`); }, o.id);
  assert.deepEqual(old, ['0:true:0', '1:false:120000']);
  assert.deepEqual(errors, []); await b.close(); srv.kill(); console.log('welcome-first checks passed');
})().catch((e) => { console.error(e); srv.kill(); process.exit(1); });
