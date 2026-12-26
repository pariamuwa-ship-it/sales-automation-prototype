const L = require("./_lib");
const M = require("../lib/email/mail");

const post = async (url, headers, body) => {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  return { status: r.status, text: (await r.text()).slice(0, 600) };
};

async function welcome(lead) {
  const url = L.env("PANEL_WELCOME_WEBHOOK_URL");
  if (!url) return { ok: true, skipped: true };
  const r = await post(url, {}, { name: L.cleanVar(lead.name, "there"), phone: L.fullPhone(lead), lead_id: lead.id });
  const a = L.readPanelAnswer(r.status, r.text);
  return a.accepted ? { ok: true } : { ok: false, error: a.detail };
}

// Same body the main app hands to the panel (contract version 1, three parts): template booking_service with an image on top, or service_update with a video on top (the welcome with a video).
async function whatsapp(req, b) {
  // The welcome with a video goes to the panel's own "welcome" workflow (it has a path for service_update); without that address, to the usual one.
  const url = (b.video && L.env("PANEL_WELCOME_WEBHOOK_URL")) || L.env("PANEL_SEND_WEBHOOK_URL");
  if (!url) return { ok: false, error: "The WhatsApp panel address is not set up" };
  const parts = Array.isArray(b.parts) ? b.parts.map((p) => String(p || "").trim()) : [];
  if (parts.length !== 3 || parts.some((p) => !p)) return { ok: false, error: "Write all 3 parts of the message first" };
  const lead = b.lead, video = L.videoUrl(req, b.video);
  if (b.video && !video) return { ok: false, error: "The video has no web address" };
  const body = {
    contract_version: 1, idempotency_key: String(b.key || ""), lead_id: lead.id, batch_id: "sales-automation-prototype", campaign: "Sales automation prototype",
    stage: String(b.stage || ""), stage_day: Number(b.day) || 0, group: "unengaged",
    name: L.cleanVar(lead.name, "there"), phone: L.fullPhone(lead), business: L.cleanVar(lead.business), business_type: L.cleanVar(lead.type, "Business"),
    template_name: video ? "service_update" : "booking_service", language: "en", text: "", link: "", media_url: video, media_kind: video ? "video" : "",
    image_url: video ? "" : L.imageUrl(req, b.image), video_url: video, var_1: L.cleanVar(lead.name, "there"), var_2: parts[0].slice(0, 250), var_3: parts[1].slice(0, 250), var_4: parts[2].slice(0, 250),
  };
  const r = await post(url, {}, body);
  const a = L.readPanelAnswer(r.status, r.text);
  return a.accepted ? { ok: true, ref: a.id } : { ok: false, error: a.detail };
}

// The carousel: one WhatsApp message with 2 to 10 cards (picture, title, button with a link). No template: WhatsApp takes it only within 24 hours of the person's own message.
// It goes straight to the panel's session address, the same body as the main app (web/lib/welcomeCarousel.ts).
const PICS = ["website", "google", "whatsapp", "aiqr", "chatbot", "social", "ads", "calling"];
async function carousel(req, b) {
  const missing = L.PANEL_API.filter((k) => !L.env(k));
  if (missing.length) return { ok: false, service: true, error: `Not set up yet: add ${missing.join(", ")} in Vercel` };
  const base = L.env("PANEL_API_URL").replace(/\/+$/, "");
  if (!base.startsWith("https://")) return { ok: false, service: true, error: "PANEL_API_URL must start with https://" };
  const list = Array.isArray(b.cards) ? b.cards : [];
  if (list.length < 2 || list.length > 10) return { ok: false, error: "A carousel needs 2 to 10 cards" };
  const cards = [];
  for (const c of list) {
    const pic = String(c.pic || ""), title = String(c.title || "").trim(), button = String(c.button || "").trim(), link = String(c.link || "").trim();
    const image = PICS.includes(pic) ? `${L.originOf(req)}/carousel/${pic}.jpg` : /^[a-f0-9]{24}$/.test(pic) ? L.imageUrl(req, pic) : "";
    if (!image || !title || title.length > 160 || !button || button.length > 20 || !/^https:\/\/\S+$/.test(link)) return { ok: false, error: `Card ${cards.length + 1} is not complete` };
    cards.push({ card_index: cards.length, type: "cta_url", header: { type: "image", image: { link: image } }, body: { text: title }, action: { name: "cta_url", parameters: { display_text: button, url: link } } });
  }
  const url = `${base}/${L.env("PANEL_API_VERSION").replace(/^\/+|\/+$/g, "")}/${L.env("PANEL_PHONE_NUMBER_ID")}/messages`;
  const body = { messaging_product: "whatsapp", recipient_type: "individual", to: L.fullPhone(b.lead), type: "interactive", interactive: { type: "carousel", body: { text: String(b.intro || "").trim().slice(0, 300) }, action: { cards } } };
  let r;
  try { r = await post(url, { authorization: `Bearer ${L.env("PANEL_ACCESS_TOKEN")}` }, body); }
  // No answer in time: it may have gone out, so it is never sent again by itself. Any other problem means it never left.
  catch (e) { return e && e.name === "TimeoutError" ? { ok: false, error: "The panel did not answer in time, so it is not known if it went out. Check the phone first" } : { ok: false, service: true, error: "Could not reach the panel" }; }
  let j = {}; try { j = JSON.parse(r.text) || {}; } catch { /* not JSON */ }
  const refused = !!j.error || j.success === false || j.ok === false || j.status === "error" || j.status === "failed";
  if (r.status >= 200 && r.status < 300 && !refused) return { ok: true };
  const said = typeof j.error === "string" ? j.error : j.error ? j.error.message : j.message;
  const service = [401, 403, 404, 408, 429].includes(r.status) || r.status >= 500;
  return { ok: false, service, error: `${L.clean(said || r.text) || "The panel said no"}${service ? ` (${r.status})` : ""}` };
}

async function aiCall(b) {
  const key = L.env("BOLIFY_API_KEY") || L.env("Bolify_API_KEY");
  if (!key) return { ok: false, error: "The AI calling key is not set up" };
  const early = b.stage === "awareness" && Number(b.day) < 10 && L.env("BOLIFY_EARLY_CALL_ASSISTANT_ID");
  const assistant = early ? L.env("BOLIFY_EARLY_CALL_ASSISTANT_ID") : L.env("BOLIFY_ASSISTANT_ID");
  const dialer = (early && L.env("BOLIFY_EARLY_CALL_DIALER_ID")) || L.env("BOLIFY_DIALER_ID");
  if (!assistant || !dialer) return { ok: false, error: "BOLIFY_ASSISTANT_ID and BOLIFY_DIALER_ID are not set up" };
  const words = String(b.lead.name || "").trim().split(/\s+/);
  const r = await post("https://api.bolifyai.com/api/v1/playground/call", { "x-api-key": key }, {
    first_name: words[0] || "there", last_name: words.slice(1).join(" ") || "-", email: "", phone_number: ["+" + L.fullPhone(b.lead)],
    assistant_id: assistant, dialer_id: dialer, description: "",
  });
  const text = L.clean(r.text);
  if (/busy/i.test(text)) return { ok: false, busy: true, error: "The phone line is busy" };
  if (r.status < 200 || r.status >= 300) return { ok: false, error: text || `Bolify answered ${r.status}` };
  return { ok: true, script: early ? "questions" : "usual" };
}

// Sends an email that api/email.js wrote (b.mail is its code), exactly as it was shown. Nobody who unsubscribed gets one.
async function email(req, b) {
  const key = L.env("RESEND_API_KEY"), rawFrom = L.env("EMAIL_FROM_ADDRESS"), from = L.fromAddress(rawFrom);
  if (!key || !rawFrom) return { ok: false, error: "The email service is not set up" };
  if (!from) return { ok: false, error: "The sender address (EMAIL_FROM_ADDRESS in Vercel) is not a valid email. Use hello@yourdomain.com or Name <hello@yourdomain.com>" };
  const to = String(b.lead.email || "").trim();
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to)) return { ok: false, error: "This lead has no valid email address" };
  if (!M.hasStore()) return { ok: false, error: M.NO_STORE };
  const mail = await M.load(b.mail);
  if (!mail) return { ok: false, rewrite: true, error: "This email is not in the store any more. Press Try again and a new one is written (reload the page first if it was open for long)" };
  const who = M.hash(to);
  // The address code is saved first, so the unsubscribe link works the moment the email arrives.
  const [gone, saved] = await L.redis([["EXISTS", M.unsubKey(who)], ["SET", "proto:mailto:" + b.mail, who, "EX", String(M.KEEP)]]);
  if (gone) return { ok: true, skipped: true, reason: "They unsubscribed from emails" };
  if (saved !== "OK") return { ok: false, error: "The unsubscribe link could not be saved, so the email was not sent" };
  const site = L.originOf(req), unsub = `${site}/api/unsub?id=${b.mail}`;
  const { html, text } = M.layout(mail, { picture: mail.image ? L.imageUrl(req, mail.image) : `${site}/api/email-picture?id=${b.mail}`, link: L.webAppLink(b.lead.id), unsub });
  const go = () => post("https://api.resend.com/emails", { authorization: `Bearer ${key}`, "Idempotency-Key": String(b.key || "").slice(0, 200) },
    { from, to: [to], subject: mail.subject, html, text, headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } });
  let r = await go();
  // Busy for a moment (too many at once, or a fault at Resend): twice more. The same key means it can never arrive twice.
  for (const ms of [1200, 2500]) { if (r.status < 500 && !(r.status === 429 && !/quota/i.test(r.text))) break; await new Promise((x) => setTimeout(x, ms)); r = await go(); }
  if (r.status === 409) return { ok: false, error: "This email already reached Resend earlier, so it was not sent a second time" };
  if (r.status < 200 || r.status >= 300) {
    let why = ""; try { why = JSON.parse(r.text).message || ""; } catch { /* not JSON */ }
    return { ok: false, refused: r.status < 500, error: L.clean(why || r.text) || `Resend answered ${r.status}` };
  }
  let id = null; try { id = JSON.parse(r.text).id; } catch { /* not JSON */ }
  return { ok: true, ref: id };
}

module.exports = async (req, res) => {
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "POST only" });
  if (!L.env("DEMO_PASSWORD")) return res.status(403).json({ ok: false, error: "DEMO_PASSWORD is not set, so nothing real is sent" });
  if (!L.authorised(req)) return res.status(401).json({ ok: false, error: "Password needed" });
  const b = req.body && typeof req.body === "object" ? req.body : {};
  const lead = b.lead && typeof b.lead === "object" ? b.lead : null;
  if (!lead || !lead.id) return res.status(400).json({ ok: false, error: "No lead" });
  if (L.tenDigits(lead.phone).length !== 10) return res.status(400).json({ ok: false, error: "The phone number is not 10 digits" });
  if (!L.allowedNumber(lead.phone)) return res.status(403).json({ ok: false, error: "This number is not on the test list (TEST_NUMBERS)" });
  try {
    let out;
    if (b.channel === "welcome") out = await welcome(lead);
    else if (b.channel === "whatsapp") out = await whatsapp(req, b);
    else if (b.channel === "ai_call") out = await aiCall(b);
    else if (b.channel === "email") out = await email(req, b);
    else if (b.channel === "carousel") out = await carousel(req, b);
    else return res.status(400).json({ ok: false, error: "Unknown channel" });
    return res.status(200).json(out);
  } catch (e) {
    return res.status(200).json({ ok: false, error: L.clean(e && e.name === "TimeoutError" ? "No answer in 15 seconds" : "Could not reach the service") });
  }
};
