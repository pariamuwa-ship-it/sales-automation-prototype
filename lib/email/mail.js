// One email for one lead: written (by the AI, or the standard words), kept in the Redis store, drawn and sent from there.
// What is kept: the words of the picture, under a long random code. The lead's address is never kept, only a one-way code of it.
const crypto = require("crypto");
const L = require("../../api/_lib");
const words = require("./words");
// The picture maker is loaded only when it is needed, so a problem there can never stop WhatsApp messages or calls.
const fits = (p) => require("./picture").fits(p);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const ID = /^[a-f0-9]{24}$/, KEEP = 60 * 60 * 24 * 400;
const NO_STORE = "Emails need the Redis store (Vercel > Storage). It is not connected.";
const hasStore = () => !!(L.redisUrl() && L.redisToken());
const hash = (email) => crypto.createHash("sha256").update(String(email).trim().toLowerCase()).digest("hex");
const plain = (e) => (e && e.name === "TimeoutError" ? "the AI did not answer in time" : L.clean((e && e.message) || "the AI could not be reached"));

/** Asks the AI at most twice. Gives {words} or {why}: the plain reason why the standard words are used. */
async function aiWords(facts, role, o) {
  const apiKey = L.env("ANTHROPIC_API_KEY");
  if (!apiKey) return { why: "the AI is not set up (ANTHROPIC_API_KEY)" };
  if (!facts.service && !facts.kind) return { why: "their service and kind of business are not known" };
  let problems = [];
  for (let i = 0; i < 2; i++) {
    try {
      const r = await L.claude(apiKey, { model: L.env("ANTHROPIC_MODEL") || "claude-sonnet-5-5", max_tokens: 1200, system: words.SYSTEM, messages: [{ role: "user", content: words.prompt(facts, role, { ...o, problems }) }] }, 22000);
      if (!r.ok && i === 0 && (r.status === 429 || r.status >= 500)) { await wait(1500); continue; } // busy for a moment: once more
      if (!r.ok) return { why: `the AI answered ${r.status}${r.message ? `: ${L.clean(r.message)}` : ""}` };
      const m = r.text.match(/\{[\s\S]*\}/); let json = null; try { json = m && JSON.parse(m[0]); } catch { /* not JSON */ }
      if (!json) { problems = ["It was not the JSON that was asked for."]; continue; }
      const c = words.check(json, facts);
      if (!c.errs.length && !fits({ ...c.words, service: facts.service, ...words.pictureLabels(facts, role) })) c.errs.push("The picture words are too long to fit. Make them shorter.");
      if (!c.errs.length) return { words: c.words };
      problems = c.errs;
    } catch (e) { return { why: plain(e) }; }
  }
  return { why: `the AI's words did not pass the checks (${problems[0]})` };
}

/** Makes one email and keeps it. `own` = the team's own words for this day (the same for everyone); else it is written for this lead. */
async function make({ lead, role: r, services, earlier, guide, own }) {
  const role = words.roleOf(r), facts = words.factsOf(lead), labels = words.pictureLabels(facts, role);
  const list = (Array.isArray(services) ? services : []).map((x) => words.tidy(x, 60)).filter((x) => x && words.LETTERS.test(x)).slice(0, 24);
  const past = (Array.isArray(earlier) ? earlier : []).map((x) => words.tidy(x, 90)).filter(Boolean).slice(-6);
  const got = own ? {} : await aiWords(facts, role, { guide, earlier: past });
  const w = got.words || words.standardWords(facts, role);
  const pic = w ? { headline: w.headline, line: w.line, benefits: w.benefits, service: facts.service, ...labels } : { names: list.length ? list : ["AI Website", "WhatsApp Automation", "Google Business Profile"] };
  const mail = { v: 1, by: own ? "team" : got.words ? "ai" : "standard", why: got.why || "", subject: own ? words.tidy(own.subject, 200) : w ? w.subject : words.subjectFor(facts, role), note: own ? String(own.body || "").trim().slice(0, 1500) : "", image: own && /^[a-f0-9]{16,40}$/.test(String(own.image || "")) ? own.image : "", pic };
  if (!mail.subject) throw new Error("Write the subject first");
  const id = crypto.randomBytes(12).toString("hex");
  const [ok] = await L.redis([["SET", "proto:mail:" + id, JSON.stringify(mail), "EX", String(KEEP)]]);
  if (ok !== "OK") throw new Error("The email could not be saved in the store");
  return { id, mail };
}
async function load(id) {
  if (!ID.test(String(id || "")) || !hasStore()) return null;
  const [raw] = await L.redis([["GET", "proto:mail:" + id]]);
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/** The email itself: the picture, the team's own words if any, a button and the unsubscribe line. Mail apps that block pictures still show the words. */
function layout(mail, { picture: img, link, unsub }) {
  const said = mail.pic.names ? ["Everything your business needs to grow online", ...mail.pic.names] : [mail.pic.headline, mail.pic.line, ...mail.pic.benefits];
  const button = "Open the Amuwa web app", alt = mail.image ? mail.subject : said.join(". ");
  const html = `<!doctype html><html><body style="margin:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#2a1d14">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td>
<a href="${esc(link)}" target="_blank" style="display:block;text-decoration:none;color:#2a1d14"><img src="${esc(img)}" alt="${esc(alt)}" width="560" style="display:block;width:100%;max-width:560px;height:auto;border:0;border-radius:12px;font-size:16px;line-height:1.5"></a>
${mail.note ? `<p style="font-size:16px;line-height:1.6;margin:18px 4px 0;white-space:pre-line">${esc(mail.note)}</p>` : ""}</td></tr>
<tr><td align="center" style="padding:20px 0 0"><a href="${esc(link)}" target="_blank" style="background:#5a3b27;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;display:inline-block;font-size:16px">${button}</a></td></tr></table>
<p style="font-size:12px;color:#7a6a5c;margin:18px 0 0">You get this because you showed interest in Amuwa. <a href="${esc(unsub)}" style="color:#7a6a5c">Unsubscribe</a></p>
</td></tr></table></body></html>`;
  const text = [...(mail.image ? [mail.subject] : said), "", ...(mail.note ? [mail.note, ""] : []), `${button}: ${link}`, "", "Team Amuwa Corporation", "", `Unsubscribe: ${unsub}`].join("\n");
  return { html, text };
}

const unsubKey = (h) => "proto:unsub:" + h;
module.exports = { ID, KEEP, NO_STORE, hasStore, hash, make, load, layout, unsubKey };
