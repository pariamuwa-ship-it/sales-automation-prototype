// Browser check: the welcome with a video. Starts its own mock server (port 3112), nothing real is sent. Needs ffmpeg.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const dir = process.env.SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'vw-')), out = [], U = 'http://localhost:3112';
const clip = (n, src, rate) => { const f = path.join(dir, n); cp.execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', src, '-t', '3', '-pix_fmt', 'yuv420p', '-b:v', rate, '-minrate', rate, '-maxrate', rate, '-bufsize', rate, f]); return f; };
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT: '3112' } });
srv.stdout.on('data', (d) => String(d).split('\n').filter((x) => x.startsWith('OUT ')).forEach((x) => out.push(JSON.parse(x.slice(4)))));
(async () => {
  const cloth = clip('cloth.mp4', 'nullsrc=s=640x360:r=25,geq=random(1)*255:128:128', '6M'), salon = clip('salon.mp4', 'testsrc=s=320x180:r=10', '200k');
  assert.ok(fs.statSync(cloth).size > 800 * 1024, 'the big clip needs more than one piece: ' + fs.statSync(cloth).size);
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1360, height: 900 } })).newPage(); p.setDefaultTimeout(8000);
  const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(U + '/#content'); await p.waitForSelector('#dlgPw[open]'); await p.fill('#pwIn', 'pw123'); await p.keyboard.press('Enter'); await p.waitForSelector('#dlgPw[open]', { state: 'hidden' });
  await p.click('.nav-sub [data-ch="videos"]');
  const plus = async (what, n) => { await p.click(`[data-vadd="${what}"]`); await p.fill('#vaN', n); await p.click('#fVadd .primary'); };
  await plus('service', 'AIQR'); await plus('industry', 'Pet shop');
  const add = async (label, f) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click(`[aria-label="Add a video for ${label}"]`)]); await fc.setFiles(f); await p.waitForSelector(`[aria-label^="Watch ${label}"]`); };
  await add('AIQR, Clothing and saree shop', cloth); await add('AIQR, Salon and beauty', salon); await add('AIQR, Any business', { name: 'any.mp4', mimeType: 'video/mp4', buffer: fs.readFileSync(salon) }); await add('AIQR, Pet shop', { name: 'pets.mp4', mimeType: 'video/mp4', buffer: fs.readFileSync(salon) });
  await p.goto(U + '/#leads'); let n = 0;
  const lead = async (industry, service, aware, note) => {
    n++; await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); openAdd(); });
    await p.fill('#aName', 'Test ' + n); await p.fill('#aPhone', '987650000' + n); await p.click('#wzNext'); await p.fill('#aBiz', 'Biz');
    await p.fill('#aIndQ', industry); await p.waitForTimeout(150); await p.click('#aBiz'); await p.click('#wzNext');
    await p.selectOption('#aSvc', service); await p.selectOption('#aAware', aware); assert.match(await p.innerText('#vidNote'), note);
    if (n === 1) await p.screenshot({ path: path.join(dir, 'add.png') });
    const from = out.length; await p.click('#wzAdd'); for (let i = 0; i < 80 && out.length === from; i++) await p.waitForTimeout(100); return out[from];
  };
  const a = await lead('clothing', 'AIQR', 'yes', /AIQR · Clothing and saree shop \(cloth\.mp4\)/);
  assert.match(a.url, /welcome$/); assert.equal(a.body.template_name, 'service_update'); assert.equal(a.body.phone, '919876500001'); assert.match(a.body.var_3, /^Clothing shop walon/);
  const same = async (o, f) => { const u = new URL(o.body.video_url); const r = await fetch(U + u.pathname + u.search); assert.ok(Buffer.from(await r.arrayBuffer()).equals(fs.readFileSync(f)), 'WhatsApp fetches the right video'); };
  await same(a, cloth);
  await p.waitForSelector('[data-watch]'); await p.locator('[data-watch]').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(dir, 'lead.png') });
  await p.click('[data-watch]'); await p.waitForSelector('#dlgVid video');
  const s = await lead('salon', 'AIQR', 'yes', /AIQR · Salon and beauty \(salon\.mp4\)/); await same(s, salon); assert.match(s.body.var_3, /^Salon walon/); assert.deepEqual([s.body.var_2, s.body.var_4], [a.body.var_2, a.body.var_4]);
  const again = await lead('salon', 'SEO', 'no', /salon\.mp4/); assert.equal(again.body.video_url, s.body.video_url, 'put online once');
  const pet = await lead('Pet shop', 'AIQR', 'yes', /AIQR · Pet shop \(pets\.mp4\)/); assert.match(pet.body.video_url, /api\/video/); assert.match(pet.body.var_3, /^Pet shop walon/); assert.deepEqual([a, s, pet].map((x) => x.body.business_type), ['Clothing shop', 'Salon', 'Pet shop']);
  assert.match((await lead('gym', 'AIQR', '', /Any business \(any\.mp4\)/)).body.video_url, /api\/video/);
  const none = await lead('clothing', 'SEO', 'yes', /no video for SEO yet/); assert.equal(none, undefined, 'no video = no welcome');
  // the welcome replaces WhatsApp Day 1: pressing "Send next step now" goes on to the next step (the AI call), not to Day 1
  assert.equal(out.filter((o) => o.body.phone === "919876500001").length, 1); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close())); await p.getByText('Test 1', { exact: true }).first().click(); await p.click('[data-act="skip"]');
  await p.waitForTimeout(3000);
  assert.deepEqual(out.filter((o) => o.body.phone === '919876500001').map((o) => o.body.template_name || o.body.channel), ['service_update'], 'no Day 1 WhatsApp after the welcome');
  const d1 = await p.evaluate(() => { window.dispatchEvent(new Event('beforeunload')); const l = JSON.parse(localStorage.getItem('amuwa_sales_proto_v1')).leads.find((x) => x.name === 'Test 1'); return l.steps.find((x) => x.ch === 'whatsapp' && x.day === 1).status; }); assert.equal(d1, 'skipped');
  assert.deepEqual(errors, []); await b.close(); srv.kill(); console.log('video welcome checks passed', dir);
})().catch((e) => { console.error(e); srv.kill(); process.exit(1); });
