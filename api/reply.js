const crypto = require("crypto");
const L = require("./_lib");
const { classifyReply } = require("./_classify");

const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

// The WhatsApp panel calls this when someone replies or taps a button (same message shape as the main app's reply address).
// The reply is read and kept for a day; the page picks it up and moves the lead. Address: /api/reply?key=<REPLY_SECRET>
module.exports = async (req, res) => {
  res.setHeader("cache-control", "no-store");
  const url = new URL(req.url || "/", "http://x");
  if (req.method === "GET") { const c = url.searchParams.get("challenge") || url.searchParams.get("challange") || url.searchParams.get("hub.challenge"); res.setHeader("content-type", "text/plain"); return res.status(200).end(c || "ok"); }
  if (req.method !== "POST") return res.status(405).json({ error: "method not allowed" });
  const secret = L.env("REPLY_SECRET");
  if (!secret || !same(url.searchParams.get("key") || "", secret)) return res.status(401).json({ error: "unauthorized" });
  if (!L.redisUrl() || !L.redisToken()) return res.status(503).json({ error: "The reply store is not connected" });
  let body = req.body; if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const out = [];
  for (const en of (body && body.entry) || []) for (const ch of en.changes || []) for (const m of (ch.value && ch.value.messages) || []) {
    let text = "", isButton = false;
    if (m.type === "text" && m.text) text = m.text.body || "";
    else if (m.type === "button" && m.button) { text = m.button.text || m.button.payload || ""; isButton = true; }
    else if (m.type === "interactive" && m.interactive) { const i = m.interactive; text = (i.button_reply && i.button_reply.title) || (i.list_reply && i.list_reply.title) || ""; isButton = true; }
    if (!text || !m.from) continue;
    out.push({ id: String(m.id || crypto.randomBytes(6).toString("hex")), phone: L.tenDigits(m.from), text: String(text).slice(0, 300), kind: classifyReply(text, isButton), isButton });
  }
  let kept = 0;
  try {
    for (const r of out) {
      const [first] = await L.redis([["SET", "proto:seen:" + r.id, "1", "NX", "EX", "86400"]]);
      if (first !== "OK") continue; // the panel may call twice for one message
      await L.redis([["LPUSH", "proto:replies", JSON.stringify({ ...r, at: Date.now() })], ["LTRIM", "proto:replies", "0", "299"], ["EXPIRE", "proto:replies", "86400"]]);
      kept++;
    }
  } catch (e) { return res.status(502).json({ error: String(e.message || e).slice(0, 120) }); }
  return res.status(200).json({ status: "success", kept });
};
