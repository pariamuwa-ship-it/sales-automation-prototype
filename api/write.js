const L = require("./_lib");
const I = require("./_industry");

// Writes the words of ONE card with Claude. Only the card's place in the flow is sent: never a lead's name, number or email.
const STAGE_BRIEF = {
  awareness: {
    1: "Teaser. Reveals nothing about the service. Creates curiosity only.",
    2: "Supporting message.", 3: "Hint. A small hint of what is possible, still not the service.",
    4: "Business insight email.", 5: "Short nudge with the web app link.",
    7: "Reveals the services (website, Google profile, WhatsApp automation) in a friendly way.",
    8: "Educational email about how the services work.", 11: "Thank them for their time and show the easiest first step. Never say a phone call happened: it may not have.",
    12: "Packages overview.", 15: "How the services help a business like theirs, with a real-feeling benefit.",
    18: "Final reminder email.", 19: "Gentle nudge to open the web app.", 21: "Last message. Polite, no pressure, door stays open.",
  },
  conversation: { 1: "Thank them for replying and give their personal web app link.", 3: "What Amuwa does for businesses like theirs.", 7: "Real results, before and after.", 15: "Push to decide, a gentle deadline feeling.", 21: "Last reminder, door stays open." },
  conversion: { 1: "They are ready to buy but have not paid. Say what the next step is.", 3: "Steps to get started.", 7: "What they get first.", 15: "Check-in: any question left?", 21: "Last step before the plan is released." },
};
const LANG = { hinglish: "Hinglish (Hindi written in English letters)", english: "simple English", hindi: "Hindi in Devanagari", marathi: "Marathi in Devanagari" };

// "Rewrite with AI": the wishes a person can tap. Only these keys are accepted.
const WISHES = {
  shorter: "make it clearly shorter than it is now", funnier: "make it light and funny, in a way a shop owner relates to", simpler: "use very simple everyday words",
  curious: "make them more curious to reply, without giving everything away", question: "start with a short question", fresh: "drop the current idea and use a completely different one",
};
const wishesOf = (b) => (Array.isArray(b.wishes) ? b.wishes : []).filter((w) => typeof w === "string" && Object.hasOwn(WISHES, w)).map((w) => WISHES[w]);
/** The words on screen now, as one text ("" when the message is empty). */
function currentText(b, ch) {
  const c = b.current && typeof b.current === "object" ? b.current : {};
  return ch === "email" ? [cut(c.subject, 150) && `Subject: ${cut(c.subject, 150)}`, cut(c.body, 1200)].filter(Boolean).join("\n") : (Array.isArray(c.parts) ? c.parts : []).slice(0, 3).map((p) => cut(p, 260)).filter(Boolean).join("\n");
}

// Message library cards are written for ONE kind of business and kind of seller. Without them the writer must not guess the reader's trade.
function audience(b) {
  const ind = I.industryName(b.industry), cat = I.category(b.category);
  if (!ind) return "2. NEVER guess what kind of business the reader runs (no clinic, salon, shop, restaurant...). Speak to small business owners in general, or use {business} only as their name.";
  return `2. Every reader of this message runs a business of this kind: ${ind}${cat ? `, and is a ${cat.name.toLowerCase()} (${cat.how})` : ""}. Speak to that trade and its everyday situations in simple words. Do not mention other trades. Never invent numbers, results or customer stories.`;
}

function build(b) {
  const ch = ["email", "rcs"].includes(b.channel) ? b.channel : "whatsapp";
  const brief = (STAGE_BRIEF[b.stage] || {})[Number(b.day)] || "";
  const lang = LANG[b.language] || LANG.hinglish;
  const rules = [
    `You write one marketing ${ch === "email" ? "email" : ch === "rcs" ? "RCS message" : "WhatsApp message"} for Amuwa Corporation (tagline "We Help The World To Find You."), which helps small Indian businesses be found online: AI websites, Google Business Profile, WhatsApp automation, social media, SEO.`,
    `Language: ${lang}. Warm, short, respectful, like a helpful local expert. No pushy sales talk.`,
    "Never state a price, discount, guarantee or made-up number as a fact. Never invent customer names or testimonials.",
    "Use {name} for the person's first name and {business} for their business name exactly like that (curly braces). Do not use any other placeholder.",
    `The message is for the "${b.stage}" stage, day ${Number(b.day)}.${b.title ? ` Card title: "${String(b.title).slice(0, 80)}".` : ""}${brief ? ` Purpose: ${brief}` : ""}`,
  ];
  if (b.style && b.style !== "usual") rules.push(`Style: ${String(b.style).slice(0, 40)}.`);
  if (b.extra) rules.push(`Extra instructions from the team: ${String(b.extra).slice(0, 500)}`);
  if (b.service) rules.push(`The message is about this Amuwa service: ${cut(b.service, 60)}. The Purpose above still decides how much of it may be revealed.`);
  rules.push(
    "HOUSE RULES (always):",
    "1. The WhatsApp template already starts with \"Hello {name},\" and the email already greets the person, so NEVER start by greeting or naming them again (no Namaste/Hello/Hi + name). You may use {business} at most once.",
    audience(b),
    "3. Write natural, simple Hinglish the way an Indian small-business owner speaks and types: short everyday words, no textbook Hindi, no word-by-word translation of English. Read it aloud: if it sounds odd, rewrite it.",
    "4. One idea per part. No stacked claims, no list of services in one sentence, no fancy words. At most one emoji in the whole message.",
    "5. Do not claim to have already done something for them, and do not promise results.",
  );
  const guide = String(b.guide || "").replace(/[\r\t]+/g, " ").trim().slice(0, 4000);
  if (guide) rules.push("If the Purpose line above asks you to talk about the company or its services, follow the writing guide instead and talk about the reader's own problem or a useful tip.");
  if (guide) rules.push("The team's WRITING GUIDE (follow it; it beats the house style where they differ, but never the rules above about names, guessing the business, prices or promises):\n" + guide);
  const ex = (Array.isArray(b.examples) ? b.examples : []).slice(0, 3).map((e) => ch === "email" ? `Subject: ${cut(e.subject, 80)} | Note: ${cut(e.body, 200)}` : (Array.isArray(e.parts) ? e.parts.map((p) => cut(p, 260)).join(" / ") : "")).filter(Boolean);
  if (ex.length) rules.push("APPROVED EXAMPLES from the same team (match their voice and length; do NOT copy their sentences):\n" + ex.map((x, i) => `${i + 1}. ${x}`).join("\n"));
  const others = (Array.isArray(b.others) ? b.others : []).slice(0, 14).map((x) => cut(x, 160)).filter(Boolean);
  if (others.length) rules.push("THE OTHER MESSAGES OF THIS SET (do not repeat their idea or opening):\n" + others.map((x) => `- ${x}`).join("\n"));
  const now = currentText(b, ch), wishes = wishesOf(b);
  if (now) rules.push(`REWRITE this message. As it is now:\n"""\n${now}\n"""`, b.service ? "" : "Stay on the same product it talks about now; if it names none, name none.");
  if (wishes.length) rules.push(`What the team asked for this time (this matters most, unless it breaks a rule above): ${wishes.join("; ")}.`);
  if (now) rules.push(wishes.length || b.extra ? "Change what was asked, and keep what already works." : "The team gave no wish: keep the purpose and make it clearly better, with a fresh opening. Do not just swap words.");
  const short = b.length !== "full";
  if (ch === "whatsapp") rules.push(short ? "Write exactly 3 parts. Keep it SHORT: each part is one sentence of at most 90 characters, with no line breaks, easy to read at a glance. Part 3 ends with a short call to action (for example: Yes dabaiye). At most 1 emoji per part." : "Write exactly 3 parts. Each part is one short paragraph of at most 230 characters, with no line breaks. Part 3 may end with a call to action (for example: Yes dabaiye). Emojis are fine, at most 2 per part.", 'Answer with JSON only, no other text: {"parts":["...","...","..."]}');
  else if (ch === "rcs") rules.push(`Write ONE short message of at most ${short ? 160 : 240} characters, with no line breaks. It ends with a short call to action.`, 'Answer with JSON only, no other text: {"text":"..."}');
  else rules.push(short ? "Write a subject line (at most 60 characters) and ONE short sentence (at most 120 characters) for the note under a picture. The picture and the button come from the template, so do not describe them." : "Write a subject line (at most 70 characters) and 2 to 3 short sentences for the note under a picture. The picture and the button come from the template, so do not describe them.", 'Answer with JSON only, no other text: {"subject":"...","body":"..."}');
  return rules.filter(Boolean).join("\n");
}

const cut = (s, n) => { s = String(s || "").replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim(); if (s.length <= n) return s; const t = s.slice(0, n); const i = Math.max(t.lastIndexOf(". "), t.lastIndexOf("? "), t.lastIndexOf("! "), t.lastIndexOf(" ")); return (i > n * 0.5 ? t.slice(0, i) : t).trim(); };

function parse(text, channel, full) {
  const m = String(text).match(/\{\s*"[\s\S]*\}/);
  if (!m) throw new Error("The AI did not answer in the expected form");
  const o = JSON.parse(m[0]);
  if (channel === "email") {
    const subject = cut(o.subject, full ? 70 : 60), body = cut(o.body, full ? 400 : 140);
    if (!subject) throw new Error("The AI wrote no subject");
    return { subject, body };
  }
  if (channel === "rcs") { const t = cut(o.text || (Array.isArray(o.parts) ? o.parts.join(" ") : ""), 250); if (!t) throw new Error("The AI wrote nothing"); return { parts: [t] }; }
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
  const channel = ["email", "rcs"].includes(b.channel) ? b.channel : "whatsapp";
  try {
    let lastErr = "The AI did not answer in the expected form";
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await L.claude(key, { model: L.env("ANTHROPIC_MODEL") || "claude-sonnet-5-5", max_tokens: 1500, system: build({ ...b, channel }), messages: [{ role: "user", content: "Write it now. Answer with the JSON only." }] }, 40000);
      if (!r.ok) return res.status(200).json({ ok: false, error: L.clean(`The AI answered ${r.status}. ${r.message}`) });
      try { return res.status(200).json({ ok: true, ...parse(r.text, channel, b.length === "full") }); }
      catch (e) { lastErr = `${e.message}${r.stop ? ` (${r.stop})` : ""}${r.text ? `: "${L.clean(r.text).slice(0, 90)}"` : " (empty answer)"}`; }
    }
    return res.status(200).json({ ok: false, error: L.clean(lastErr) });
  } catch (e) {
    return res.status(200).json({ ok: false, error: L.clean(e && e.name === "TimeoutError" ? "The AI did not answer in time" : e && e.message ? e.message : "Could not reach the AI") });
  }
};
module.exports.build = build;
