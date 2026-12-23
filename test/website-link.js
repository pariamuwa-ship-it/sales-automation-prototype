// Browser check: a Yes or More Info gets the website link; a browser with the old sample words is updated, words the team wrote are kept. Own mock server (port 3114).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), cp = require('child_process');
const U = 'http://localhost:3114', K = 'amuwa_sales_proto_v1';
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT: '3114' }, stdio: 'ignore' });
(async () => {
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch(), errors = [];
  const read = (p) => p.evaluate((k) => { window.dispatchEvent(new Event('beforeunload')); return JSON.parse(localStorage.getItem(k)); }, K);
  const open = async (d) => { const c = await b.newContext(); if (d) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [K, JSON.stringify(d)]); const p = await c.newPage(); p.on('pageerror', (e) => errors.push(String(e))); await p.goto(U); await p.waitForTimeout(500); return read(p); };
  const d = await open(), c = d.cards.whatsapp_conversation_1; assert.match(c.parts[2], /https:\/\/amuwa\.com$/); assert.equal(c.status, 'approved');
  const old = structuredClone(d); old.cards.whatsapp_conversation_1.parts = ['Shukriya {name} ji! Aapka personal link taiyaar hai.', '2 minute mein dekhiye {business} online kaise dikh raha hai.', 'Link: amuwa.com/app?lead={id}'];
  assert.deepEqual((await open(old)).cards.whatsapp_conversation_1.parts, c.parts, 'old sample words replaced');
  old.cards.whatsapp_conversation_1.parts[0] = 'Our own words'; assert.equal((await open(old)).cards.whatsapp_conversation_1.parts[0], 'Our own words');
  assert.deepEqual(errors, []); await b.close(); srv.kill(); console.log('website link checks passed');
})().catch((e) => { console.error(e); srv.kill(); process.exit(1); });
