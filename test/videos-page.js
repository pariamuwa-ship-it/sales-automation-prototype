// Browser check: Content plan > Videos. Run with test/mock-server.js on port 3111 (needs ffmpeg for a small test clip).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), fs = require('fs'), os = require('os'), path = require('path');
const dir = process.env.SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'vids-')), clip = path.join(dir, 'aiqr-clothing.mp4');
require('child_process').execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=s=640x360:d=3:r=12', '-pix_fmt', 'yuv420p', clip]);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
  const open = async () => { await p.goto('http://localhost:3111/#content'); await p.waitForTimeout(500); await p.evaluate(() => { const d = document.getElementById('dlgPw'); if (d.open) d.close(); }); await p.click('.nav-sub [data-ch="videos"]'); };
  const add = async (label, file) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click(`[aria-label="Add a video for ${label}"]`)]); await fc.setFiles(file); };
  const say = (t) => p.locator('.toast', { hasText: t }).first().waitFor();
  await open();
  assert.equal(await p.locator('.sv-has').count(), 0);
  await add('AI Website, Any business', { name: 'a.mov', mimeType: 'video/quicktime', buffer: Buffer.from('x') }); await say('only MP4');
  await add('AI Website, Any business', { name: 'big.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(16 * 1024 * 1024 + 1) }); await say('up to 16 MB');
  await p.click('[data-vadd="service"]'); await p.fill('#vaN', 'ai website'); await p.click('#fVadd .primary'); assert.match(await p.innerText('#vaErr'), /already/);
  await p.fill('#vaN', 'AIQR'); await p.click('#fVadd .primary'); await say('"AIQR" added');
  await p.click('[data-vadd="industry"]'); await p.fill('#vaN', 'Pet shop <b>'); await p.click('#fVadd .primary'); await say('Pet shop');
  await add('AIQR, Clothing and saree shop', clip); await say('Video saved');
  await add('AIQR, Pet shop <b>', clip); await add('AI Website, Any business', clip);
  await p.waitForFunction(() => document.querySelectorAll('.sv-has').length === 3);
  await p.click('[data-vdel]'); await say('still has 1 video');
  // survives a reload, plays, and a renamed service keeps its videos; one with videos cannot be removed
  await p.reload(); await open(); assert.equal(await p.locator('.sv-has').count(), 3);
  await p.goto('http://localhost:3111/#services'); assert.ok(await p.isDisabled('[aria-label="Remove AIQR"]'));
  await p.fill('[aria-label="Name of AIQR"]', 'AI QR'); await p.keyboard.press('Tab'); await p.goto('http://localhost:3111/#content');
  await p.waitForTimeout(700); await p.screenshot({ path: path.join(dir, 'videos.png') });
  await p.click('[aria-label^="Watch AI QR, Clothing"]');
  assert.ok(await p.evaluate(async () => { for (let i = 0; i < 40; i++) { const v = document.querySelector('#dlgVid video'); if (v) { v.muted = true; await v.play().catch(() => {}); if (v.currentTime > 0) return true; } await new Promise((r) => setTimeout(r, 100)); } return false; }), 'the video plays');
  await p.screenshot({ path: path.join(dir, 'watch.png') });
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#vRep')]); await fc.setFiles({ name: 'new.mp4', mimeType: 'video/mp4', buffer: fs.readFileSync(clip) });
  await p.click('[aria-label$="Clothing and saree shop: new.mp4"]'); await p.click('#vRm'); await p.click('#cfYes'); await say('Video removed'); assert.equal(await p.locator('.sv-has').count(), 2);
  // the other tabs still work, on a phone too
  await p.click('#ctabs [data-c="whatsapp"]'); assert.ok(await p.locator('.ct-card').count() > 5); await p.click('#ctabs [data-c="videos"]');
  await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(400); await p.screenshot({ path: path.join(dir, 'phone.png') });
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways page scroll'); await p.setViewportSize({ width: 1360, height: 860 });
  await p.click('#resetDemo'); await p.click('#cfYes'); await p.waitForFunction(() => document.querySelectorAll('.sv-has').length === 0);
  const left = await p.evaluate(() => new Promise((ok) => { const o = indexedDB.open('amuwa_sales_proto_videos', 1); o.onsuccess = () => { const r = o.result.transaction('files').objectStore('files').count(); r.onsuccess = () => ok(r.result); }; })); assert.equal(left, 0);
  assert.deepEqual(errors, []); await b.close(); console.log('videos page checks passed', dir);
})().catch((e) => { console.error(e); process.exit(1); });
