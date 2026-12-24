const L = require("./_lib");
const M = require("../lib/email/mail");

// Writes the email of ONE lead and keeps it, so it can be read before it goes and is then sent exactly as shown (api/send.js, channel email).
// Only the kind of business, kind of seller and service go to the AI: never a name, business name, number or email address.
module.exports = async (req, res) => {
  res.setHeader("cache-control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "POST only" });
  if (!L.env("DEMO_PASSWORD")) return res.status(403).json({ ok: false, error: "DEMO_PASSWORD is not set" });
  if (!L.authorised(req)) return res.status(401).json({ ok: false, error: "Password needed" });
  if (!M.hasStore()) return res.status(200).json({ ok: false, error: M.NO_STORE });
  const b = req.body && typeof req.body === "object" ? req.body : {};
  if (!b.lead || typeof b.lead !== "object") return res.status(400).json({ ok: false, error: "No lead" });
  try {
    const { id, mail } = await M.make({ lead: b.lead, role: b.role, services: b.services, earlier: b.earlier, guide: b.guide, own: b.own && typeof b.own === "object" ? b.own : null });
    return res.status(200).json({ ok: true, id, by: mail.by, why: mail.why, subject: mail.subject, headline: mail.pic.headline || "", note: mail.note, image: mail.image });
  } catch (e) { return res.status(200).json({ ok: false, error: L.clean(e && e.message ? e.message : "The email could not be written") }); }
};
