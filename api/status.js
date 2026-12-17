const L = require("./_lib");

// Tells the page which channels are connected (never the keys themselves).
module.exports = async (req, res) => {
  res.setHeader("cache-control", "no-store");
  if (!L.env("DEMO_PASSWORD")) return res.status(200).json({ configured: false, reason: "DEMO_PASSWORD is not set, so nothing real is sent." });
  if (!L.authorised(req)) return res.status(401).json({ error: "Password needed" });
  return res.status(200).json(L.status());
};
