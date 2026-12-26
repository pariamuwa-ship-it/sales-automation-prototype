const crypto = require("crypto");
const L = require("./_lib");

// Pictures for cards. GET /api/img?id=... serves a stored picture (public: WhatsApp and email clients must be able to open it, the id is a long random code).
// POST {upload} keeps a picture the page sends (a carousel card, shrunk in the browser). Any other POST makes a new one: Claude DRAWS a flat illustration as SVG (no words), the app turns it into a PNG and keeps it in the store (30 days).
const ID = /^[a-f0-9]{16,40}$/;
const KEEP_SECONDS = 60 * 60 * 24 * 30;

const BRIEF = {
  awareness: "first contact with a small business owner: curiosity, a hint that being easy to find online matters",
  conversation: "the owner replied: warm, friendly, helpful, showing what Amuwa does for businesses like theirs",
  conversion: "the owner is ready to start: confident next steps, a clear and calm path to getting started",
};

// Only a plain drawing is allowed: no scripts, no pictures or links, no words. Words are taken out and the drawing is kept.
function checkSvg(raw) {
  const m = String(raw).match(/<svg[\s\S]*<\/svg>/i);
  if (!m) throw new Error("The AI did not draw a picture. Try again.");
  const svg = m[0].replace(/<\s*text\b[\s\S]*?<\s*\/\s*text\s*>/gi, "").replace(/<\s*style\b[\s\S]*?<\s*\/\s*style\s*>/gi, "");
  if (/<\s*(script|image|foreignObject|text|tspan|style|iframe|use)\b/i.test(svg) || /\bon\w+\s*=/i.test(svg) || /(href|src)\s*=\s*["'](?!#)/i.test(svg) || /url\(\s*["']?(?!#)/i.test(svg))
    throw new Error("The drawing used something that is not allowed (text, links or scripts). Try again.");
  return svg;
}

function toPng(svg) {
  const { Resvg } = require("@resvg/resvg-js");
  return Buffer.from(new Resvg(svg, { fitTo: { mode: "width", value: 1200 }, font: { loadSystemFonts: false } }).render().asPng());
}

const SYSTEM = "You are an illustrator who draws clean, modern flat-style vector illustrations as SVG code for marketing messages. You answer with ONE complete <svg> element and nothing else (no explanation, no code fences).";
const TECH = [
  'Draw it as SVG with viewBox="0 0 1200 800" and width="1200" height="800".',
  "Never assume what kind of business it is: a plain small shopfront, a phone and a map pin are fine, but no medical crosses, no salon, restaurant or other specific trade unless the brief asks for it.",
  "Use only simple shapes, paths, gradients and groups. NO <text> elements, no letters or numbers anywhere, no <image>, no <style>, no <script>, no external links or fonts.",
];

function topic0(b) { return BRIEF[b.stage] ? `Moment in the flow: ${BRIEF[b.stage]}.` : ""; }
function userPrompt(b) {
  const msg = String(b.message || "").replace(/\s+/g, " ").trim().slice(0, 700);
  if (msg && !String(b.prompt || "").trim()) return [`Draw ONE picture that matches this message to a small business owner, so the picture and the words feel like one piece: "${msg}"`, "How to read it: the FIRST line is the hook, so draw that exact everyday situation (the scene the reader instantly recognises, e.g. a customer searching on a phone, an unanswered chat, an empty shop front). If a later line gives a tip, you may add one small visual hint of it. Show the problem or the moment, not an advertisement.", topic0(b), ...TECH, "Clear single focal point, a simple friendly flat-style scene, soft cream background with warm walnut and amber accents. No text, no logos."].filter(Boolean).join("\n");
  const idea = String(b.prompt || "").replace(/\s+/g, " ").trim().slice(0, 600);
  const topic = [`Message title: "${String(b.title || "").slice(0, 80)}".`, BRIEF[b.stage] ? `Moment: ${BRIEF[b.stage]}.` : ""].filter(Boolean).join(" ");
  if (idea) return [`The brief: ${idea}`, topic, ...TECH, "Follow the brief exactly: its subject, scene, colours, mood and style win. If the brief wants words or letters, leave that area clean (words cannot be drawn here)."].join("\n");
  return [`A picture for a message from Amuwa Corporation, which helps small Indian businesses be found online (websites, Google Business Profile, WhatsApp automation). ${topic}`, ...TECH,
    "Rich but calm composition: a soft cream background, one clear main subject centred, a few supporting shapes, soft shadows via gradients, warm walnut brown and amber accents. Characters, if any, are simple friendly flat figures without detailed faces."].join("\n");
}

async function draw(key, b, simpler) {
  const extra = simpler ? "\nMake it MUCH simpler: at most 25 shapes, no tiny details, so the whole drawing is short." : "\nKeep it compact: about 40 shapes at most and under 7000 characters in total.";
  const r = await L.claude(key, { model: L.env("ANTHROPIC_MODEL") || "claude-sonnet-5-5", max_tokens: 12000, system: SYSTEM, messages: [{ role: "user", content: userPrompt(b) + extra }] }, 55000);
  if (!r.ok) {
    const msg = r.message || "";
    if (r.status === 401) throw new Error("The AI key in Vercel (ANTHROPIC_API_KEY) is missing or wrong.");
    if (r.status === 402 || /credit balance|billing/i.test(msg)) throw new Error("The AI account has no credit left.");
    if (r.status === 429 || r.status === 529 || r.status >= 500) throw new Error("The AI service is busy for a moment. Try again in a minute.");
    throw new Error(L.clean(`The AI answered ${r.status}. ${msg}`));
  }
  if (r.stop === "max_tokens") {
    if (!simpler) return draw(key, b, true);
    throw new Error("The drawing came back unfinished twice. Try a simpler idea.");
  }
  return r.text;
}

module.exports = async (req, res) => {
  if (req.method === "GET") {
    const id = String((req.query && req.query.id) || "");
    if (!ID.test(id) || !L.redisUrl() || !L.redisToken()) return res.status(404).end("Not found");
    try {
      const [b64] = await L.redis([["GET", "proto:img:" + id]]);
      if (!b64) return res.status(404).end("Not found");
      const pic = Buffer.from(b64, "base64");
      res.setHeader("content-type", pic[0] === 0xff && pic[1] === 0xd8 ? "image/jpeg" : "image/png");
      res.setHeader("cache-control", "public, max-age=86400");
      return res.status(200).end(pic);
    } catch { return res.status(502).end("Store not reachable"); }
  }
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "GET or POST only" });
  if (!L.env("DEMO_PASSWORD")) return res.status(403).json({ ok: false, error: "DEMO_PASSWORD is not set" });
  if (!L.authorised(req)) return res.status(401).json({ ok: false, error: "Password needed" });
  if (!L.redisUrl() || !L.redisToken()) return res.status(200).json({ ok: false, error: "Pictures need the Redis store (Vercel > Storage). It is not connected." });
  const b = req.body && typeof req.body === "object" ? req.body : {};
  if (b.upload !== undefined) {
    const b64 = String(b.upload || ""), pic = Buffer.from(b64, "base64");
    if (!((pic[0] === 0xff && pic[1] === 0xd8) || (pic[0] === 0x89 && pic[1] === 0x50))) return res.status(400).json({ ok: false, error: "This is not a JPG or PNG picture" });
    if (b64.length > 900000) return res.status(400).json({ ok: false, error: "The picture is too large" });
    try {
      const id = crypto.randomBytes(12).toString("hex"), [saved] = await L.redis([["SET", "proto:img:" + id, pic.toString("base64"), "EX", String(KEEP_SECONDS)]]);
      return res.status(200).json(saved === "OK" ? { ok: true, id } : { ok: false, error: "The picture could not be put online" });
    } catch { return res.status(200).json({ ok: false, error: "The picture could not be put online" }); }
  }
  const key = L.env("ANTHROPIC_API_KEY");
  if (!key) return res.status(200).json({ ok: false, error: "The AI is not set up (ANTHROPIC_API_KEY is missing in Vercel)" });
  try {
    const png = toPng(checkSvg(await draw(key, b)));
    const id = crypto.randomBytes(12).toString("hex");
    const b64 = png.toString("base64");
    if (b64.length > 900000) throw new Error("The picture came out too large. Try a simpler idea.");
    const [saved] = await L.redis([["SET", "proto:img:" + id, b64, "EX", String(KEEP_SECONDS)]]);
    if (saved !== "OK") throw new Error("The picture could not be saved in the store.");
    return res.status(200).json({ ok: true, id });
  } catch (e) {
    return res.status(200).json({ ok: false, error: L.clean(e && e.name === "TimeoutError" ? "The drawing took too long. Try again, or use a simpler idea." : e && e.message ? e.message : "Could not make the picture") });
  }
};
module.exports.checkSvg = checkSvg;
module.exports.userPrompt = userPrompt;
