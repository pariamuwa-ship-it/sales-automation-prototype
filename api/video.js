const L = require("./_lib");

// Videos for the welcome. The page keeps its videos in the browser; when one is needed it is put online here, in small pieces (a request to Vercel and to the store must stay small).
// GET /api/video?id=... serves it (public: WhatsApp must be able to fetch it, the id is a long random code). It is kept for 3 days, then the page puts it online again when needed.
const ID = /^[a-f0-9]{24}$/;
const KEEP = String(60 * 60 * 24 * 3), MAX = 16 * 1024 * 1024, PIECE = 700 * 1024;
const meta = (id) => "proto:vid:" + id, piece = (id, n) => `proto:vid:${id}:${n}`;

module.exports = async (req, res) => {
  const stored = !!(L.redisUrl() && L.redisToken());
  if (req.method === "GET" || req.method === "HEAD") {
    const id = String((req.query && req.query.id) || "");
    if (!ID.test(id) || !stored) return res.status(404).end("Not found");
    let started = false;
    try {
      const size = Number((await L.redis([["GET", meta(id)]]))[0]);
      if (!size) return res.status(404).end("Not found");
      const head = () => { res.status(200); res.setHeader("content-type", "video/mp4"); res.setHeader("content-length", String(size)); res.setHeader("cache-control", "public, max-age=86400"); };
      if (req.method === "HEAD") { head(); return res.end(); }
      for (let n = 0; n * PIECE < size; n++) {
        const [b64] = await L.redis([["GET", piece(id, n)]]);
        if (!b64) throw new Error("A piece is missing");
        if (!started) { head(); started = true; }
        res.write(Buffer.from(b64, "base64"));
      }
      return res.end();
    } catch { return started ? res.destroy() : res.status(502).end("Store not reachable"); }
  }
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "GET or POST only" });
  if (!L.env("DEMO_PASSWORD")) return res.status(403).json({ ok: false, error: "DEMO_PASSWORD is not set" });
  if (!L.authorised(req)) return res.status(401).json({ ok: false, error: "Password needed" });
  if (!stored) return res.status(200).json({ ok: false, error: "Videos need the Redis store (Vercel > Storage). It is not connected." });
  const b = req.body && typeof req.body === "object" ? req.body : {}, id = String(b.id || ""), size = Number(b.size);
  if (!ID.test(id)) return res.status(400).json({ ok: false, error: "Bad video code" });
  try {
    if (b.check) return res.status(200).json({ ok: true, there: !!(await L.redis([["GET", meta(id)]]))[0] });
    if (!Number.isInteger(size) || size < 1 || size > MAX) return res.status(400).json({ ok: false, error: "A video can be up to 16 MB" });
    const pieces = Math.ceil(size / PIECE);
    if (b.done) {
      const there = await L.redis(Array.from({ length: pieces }, (_, n) => ["EXISTS", piece(id, n)]));
      if (there.some((x) => !x)) return res.status(200).json({ ok: false, error: "The video did not arrive completely. Try again." });
      await L.redis([["SET", meta(id), String(size), "EX", KEEP]]);
      return res.status(200).json({ ok: true });
    }
    const n = Number(b.n), data = Buffer.from(String(b.data || ""), "base64");
    if (!Number.isInteger(n) || n < 0 || n >= pieces || data.length !== Math.min(PIECE, size - n * PIECE)) return res.status(400).json({ ok: false, error: "A piece of the video is not right" });
    if (n === 0 && data.toString("latin1", 4, 8) !== "ftyp") return res.status(400).json({ ok: false, error: "This file is not an MP4 video" });
    await L.redis([["SET", piece(id, n), data.toString("base64"), "EX", KEEP]]);
    return res.status(200).json({ ok: true });
  } catch (e) { return res.status(200).json({ ok: false, error: "The video could not be put online: " + L.clean(e && e.message) }); }
};
