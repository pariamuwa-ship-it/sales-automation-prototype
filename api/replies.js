const L = require("./_lib");

// The page asks for the replies kept in the last day (password needed). It skips the ones it has already used.
module.exports = async (req, res) => {
  res.setHeader("cache-control", "no-store");
  if (!L.env("DEMO_PASSWORD")) return res.status(200).json({ ok: true, replies: [], store: false });
  if (!L.authorised(req)) return res.status(401).json({ error: "Password needed" });
  if (!L.redisUrl() || !L.redisToken()) return res.status(200).json({ ok: true, replies: [], store: false });
  try {
    const [rows] = await L.redis([["LRANGE", "proto:replies", "0", "99"]]);
    const replies = (rows || []).map((x) => { try { return JSON.parse(x); } catch { return null; } }).filter(Boolean).reverse();
    return res.status(200).json({ ok: true, replies, store: true, now: Date.now() });
  } catch (e) { return res.status(502).json({ ok: false, error: String(e.message || e).slice(0, 120) }); }
};
