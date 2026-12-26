// Browser check (owner, 26 Dec): after a Yes no Awareness message, call or email goes any more, also when the look for replies fails, is slow, or this computer's clock runs ahead.
// Usage: node test/yes-stops-awareness.js [fails|slow|clock|two]. Own mock server (port PORT, default 3126), nothing real is sent.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const assert = require('node:assert/strict'), path = require('path'), cp = require('child_process');
const PORT = process.env.PORT || '3126', U = 'http://localhost:' + PORT, K = 'amuwa_sales_proto_v1', only = process.argv[2], out = [];
const srv = cp.spawn('node', [path.join(__dirname, 'mock-server.js')], { env: { ...process.env, PORT } });
srv.stdout.on('data', (d) => String(d).split('\n').filter((x) => x.startsWith('OUT ')).forEach((x) => out.push(JSON.parse(x.slice(4)))));
const post = (id, ph, text) => fetch(U + '/api/reply?key=sec', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ id, from: '91' + ph, type: 'button', button: { text } }] } }] }] }) });
const went = (ph) => out.filter((o) => JSON.stringify(o.body).includes(ph)).map((o) => (/bolify/.test(o.url) ? 'call' : /resend/.test(o.url) ? 'email' : `${o.body.stage} ${o.body.stage_day}`));
(async () => {
  await new Promise((r) => setTimeout(r, 800)); const b = await chromium.launch(), fails = [];
  const part = async (name, fn) => {
    if (only && only !== name) return;
    const c = await b.newContext({ viewport: { width: 1360, height: 900 } }), p = await c.newPage(), errors = [], net = { mode: 'ok', ahead: 0 }; p.on('pageerror', (e) => errors.push(String(e))); p.setDefaultTimeout(8000);
    await p.clock.install({ time: Date.now() });
    const tapped = {}; await p.route('**/api/replies', async (r) => {
      if (net.mode === 'fails') return r.fulfill({ status: 502, contentType: 'application/json', body: '{"ok":false,"error":"store"}' });
      if (net.mode === 'slow') await new Promise((x) => setTimeout(x, 1500)); // the page's clock runs much faster than this
      const a = await r.fetch(), j = await a.json(), now = await p.evaluate(() => Date.now()); for (const x of j.replies || []) x.at = (tapped[x.id] || now) - net.ahead; j.now = now - net.ahead; await r.fulfill({ response: a, json: j }).catch(() => {}); });
    const run = async (s, ms = 40) => { for (let i = 0; i < s; i += 5) { await p.clock.runFor(5000); await p.waitForTimeout(ms); } };
    const add = async (n, ph) => { await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); openAdd(); }); await p.fill('#aName', n); await p.fill('#aPhone', ph); await p.click('#wzNext'); await p.fill('#aBiz', 'Biz'); await p.fill('#aEmail', 'x' + ph + '@example.com'); await p.fill('#aIndQ', 'salon'); await p.click('#wzNext'); await p.click('#wzAdd'); await p.waitForTimeout(150); };
    const lead = (n) => p.evaluate(([K, n]) => (window.dispatchEvent(new Event('beforeunload')), JSON.parse(localStorage.getItem(K))).leads.find((l) => l.name === n), [K, n]);
    let k = 0; const yes = async (ph) => { const id = `wamid.${name}${++k}`; tapped[id] = await p.evaluate(() => Date.now()); await post(id, ph, 'Yes'); };
    try {
      await p.goto(U); await p.waitForTimeout(500); await p.fill('#pwIn', 'pw123'); await p.click('#fPw .btn.primary'); await p.waitForTimeout(400);
      await fn({ p, net, run, add, lead, yes }); assert.deepEqual(errors, []); console.log('ok   ' + name);
    } catch (e) { fails.push(name); console.log(`FAIL ${name}: ${String(e.message).replace(/\s+/g, ' ').slice(0, 330)}`); }
    await p.unrouteAll({ behavior: 'ignoreErrors' }); await c.close();
  };
  const noAwareness = (ph, before) => { const after = went(ph).slice(before); assert.ok(!after.some((x) => /awareness/.test(x)), 'went after the Yes: ' + after.join(', ')); return after; };

  await part('fails', async ({ net, run, add, lead, yes }) => {
    const ph = '9876500091'; await add('Fails', ph); await run(130); const n = went(ph).length; assert.ok(n >= 1); net.mode = 'fails'; await yes(ph); await run(400);
    assert.deepEqual(went(ph).slice(n), [], 'nothing goes while the replies cannot be read'); assert.match(JSON.stringify((await lead('Fails')).steps), /Waiting: replies cannot be checked/);
    net.mode = 'ok'; await run(30); assert.equal((await lead('Fails')).stage, 'conversation'); assert.deepEqual(noAwareness(ph, n), ['conversation 1']); await run(260); assert.ok(noAwareness(ph, n).length >= 2);
  });
  await part('silent', async ({ net, run, add, lead }) => { // no reply at all, the look fails for a while: the flow goes on afterwards, one by one
    const ph = '9876500092'; await add('Silent', ph); await run(130); const n = went(ph).length; net.mode = 'fails'; await run(500); net.mode = 'ok'; await run(400);
    const s = (await lead('Silent')).steps.filter((x) => x.status === 'sent').sort((a, c) => a.sentAt - c.sentAt); assert.ok(went(ph).length >= n + 2, 'goes on'); for (let i = 1; i < s.length; i++) assert.ok(s[i].sentAt - s[i - 1].sentAt >= 90000, 'not together');
  });
  await part('slow', async ({ net, run, add, lead, yes }) => {
    const ph = '9876500093'; await add('Slow', ph); await run(100); const n = went(ph).length; net.mode = 'slow'; await yes(ph); await run(120, 200); await run(40, 700);
    assert.equal((await lead('Slow')).stage, 'conversation'); noAwareness(ph, n);
  });
  await part('clock', async ({ net, run, add, lead, yes }) => { // this computer is 7 minutes ahead of the server
    const ph = '9876500094'; net.ahead = 420000; await add('Clock', ph); await run(20); const n = went(ph).length; await yes(ph); await run(300);
    assert.equal((await lead('Clock')).stage, 'conversation'); assert.ok(noAwareness(ph, n).length >= 2);
  });
  await b.close(); srv.kill(); if (fails.length) { console.log('yes-stops-awareness FAILED: ' + fails.join(', ')); process.exit(1); } console.log('yes-stops-awareness checks passed');
})().catch((e) => { console.error(e); srv.kill(); process.exit(1); });
