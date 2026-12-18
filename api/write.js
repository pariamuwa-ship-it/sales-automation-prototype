const L = require("./_lib");

// Writes the words of ONE card with Claude. Only the card's place in the flow is sent: never a lead's name, number or email.
const STAGE_BRIEF = {
  awareness: {
    1: "Teaser. Reveals nothing about the service. Creates curiosity only.",
    2: "Supporting message.", 3: "Hint. A small hint of what is possible, still not the service.",
    4: "Business insight email.", 5: "Short nudge with the web app link.",
    7: "Reveals the services (website, Google profile, WhatsApp automation) in a friendly way.",
    8: "Educational email about how the services work.", 11: "Thank-you email after a call.",
    12: "Packages overview.", 15: "How the services help a business like theirs, with a real-feeling benefit.",
    18: "Final reminder email.", 19: "Gentle nudge to open the web app.", 21: "Last message. Polite, no pressure, door stays open.",
  },
  conversation: { 1: "Thank them for replying and give their personal web app link.", 3: "What Amuwa does for businesses like theirs.", 7: "Real results, before and after.", 15: "Push to decide, a gentle deadline feeling.", 21: "Last reminder, door stays open." },
  conversion: { 1: "They are ready to buy but have not paid. Say what the next step is.", 3: "Steps to get started.", 7: "What they get first.", 15: "Check-in: any question left?", 21: "Last step before the plan is released." },
};
const LANG = { hinglish: "Hinglish (Hindi written in English letters)", english: "simple English", hindi: "Hindi in Devanagari", marathi: "Marathi in Devanagari" };

function build(b) {
  const ch = b.channel === "email" ? "email" : "whatsapp";
  const brief = (STAGE_BRIEF[b.stage] || {})[Number(b.day)] || "";
  const lang = LANG[b.language] || LANG.hinglish;
  const rules = [
    `You write one marketing ${ch === "email" ? "email" : "WhatsApp message"} for Amuwa Corporation (tagline "We Help The World To Find You."), which helps small Indian businesses be found online: AI websites, Google Business Profile, WhatsApp automation, social media, SEO.`,
    `Language: ${lang}. Warm, short, respectful, like a helpful local expert. No pushy sales talk.`,
    "Never state a price, discount, guarantee or made-up number as a fact. Never invent customer names or testimonials.",
    "Use {name} for the person's first name and {business} for their business name exactly like that (curly braces). Do not use any other placeholder.",
    `The message is for the "${b.stage}" stage, day ${Number(b.day)}.${b.title ? ` Card title: "${String(b.title).slice(0, 80)}".` : ""}${brief ? ` Purpose: ${brief}` : ""}`,
  ];
  if (b.style && b.style !== "usual") rules.push(`Style: ${String(b.style).slice(0, 40)}.`);
  if (b.extra) rules.push(`Extra instructions from the team: ${String(b.extra).slice(0, 500)}`);
  const short = b.length !== "full";
  if (ch === "whatsapp") rules.push(short ? "Write exactly 3 parts. Keep it SHORT: each part is one sentence of at most 90 characters, with no line breaks, easy to read at a glance. Part 3 ends with a short call to action (for example: Yes dabaiye). At most 1 emoji per part." : "Write exactly 3 parts. Each part is one short paragraph of at most 230 characters, with no line breaks. Part 3 may end with a call to action (for example: Yes dabaiye). Emojis are fine, at most 2 per part.", 'Answer with JSON only, no other text: {"parts":["...","...","..."]}');
  else rules.push(short ? "Write a subject line (at most 60 characters) and ONE short sentence (at most 120 characters) for the note under a picture. The picture and the button come from the template, so do not describe them." : "Write a subject line (at most 70 characters) and 2 to 3 short sentences for the note under a picture. The picture and the button come from the template, so do not describe them.", 'Answer with JSON only, no other text: {"subject":"...","body":"..."}');
  return rules.join("\n");
}

const cut = (s, n) => { s = String(s || "").replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim(); if (s.length <= n) return s; const t = s.slice(0, n); const i = Math.max(t.lastIndexOf(". "), t.lastIndexOf("? "), t.lastIndexOf("! "), t.lastIndexOf(" ")); return (i > n * 0.5 ? t.slice(0, i) : t).trim(); };

function parse(text, channel, full) {
  const m = String(text).match(/\{[\s\S]*\}/);
  if (!m) throw new Error("The AI did not answer in the expected form");
  const o = JSON.parse(m[0]);
  if (channel === "email") {
    const subject = cut(o.subject, full ? 70 : 60), body = cut(o.body, full ? 400 : 140);
    if (!subject) throw new Error("The AI wrote no subject");
    return { subject, body };
  }
  const parts = Array.isArray(o.parts) ? o.parts.map((p) => cut(p, full ? 250 : 110)) : [];
  if (parts.length !== 3 || parts.some((p) => !p)) throw new Error("The AI did not write all 3 parts");
  return { parts };
}

module.exports = async (req, res) => {
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "POST only" });
  if (!L.env("DEMO_PASSWORD")) return res.status(403).json({ ok: false, error: "DEMO_PASSWORD is not set" });
  if (!L.authorised(req)) return res.status(401).json({ ok: false, error: "Password needed" });
  const key = L.env("ANTHROPIC_API_KEY");
  if (!key) return res.status(200).json({ ok: false, error: "The AI is not set up (ANTHROPIC_API_KEY is missing in Vercel)" });
  const b = req.body && typeof req.body === "object" ? req.body : {};
  if (!["awareness", "conversation", "conversion"].includes(b.stage) || !(Number(b.day) >= 1 && Number(b.day) <= 21)) return res.status(400).json({ ok: false, error: "Unknown stage or day" });
  const channel = b.channel === "email" ? "email" : "whatsapp";
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: L.env("ANTHROPIC_MODEL") || "claude-sonnet-5-5", max_tokens: 700, system: build({ ...b, channel }), messages: [{ role: "user", content: "Write it now." }] }),
      signal: AbortSignal.timeout(45000),
    });
    const text = await r.text();
    if (!r.ok) return res.status(200).json({ ok: false, error: L.clean(`The AI answered ${r.status}. ${(() => { try { return JSON.parse(text).error.message; } catch { return ""; } })()}`) });
    const out = JSON.parse(text).content.map((c) => c.text || "").join("");
    return res.status(200).json({ ok: true, ...parse(out, channel, b.length === "full") });
  } catch (e) {
    return res.status(200).json({ ok: false, error: L.clean(e && e.name === "TimeoutError" ? "The AI did not answer in time" : e && e.message ? e.message : "Could not reach the AI") });
  }
};
module.exports.build = build;
