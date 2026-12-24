const L = require("./_lib");
const M = require("../lib/email/mail");
const words = require("../lib/email/words");
const picture = require("../lib/email/picture");

// The picture of one email. Public: mail apps must be able to open it (the id is a long random code). ?sample=1 shows an example for the card window.
module.exports = async (req, res) => {
  if (req.method !== "GET") return res.status(405).end("GET only");
  const q = req.query || {};
  try {
    let pic = null;
    if (q.sample) { const f = words.factsOf({ name: "Asha Rao", business: "Asha Beauty Salon", city: "Pune", industry: "salon", service: "AI Website" }); pic = { ...words.standardWords(f, "hello"), service: f.service, ...words.pictureLabels(f, "hello") }; }
    else { const m = await M.load(q.id); pic = m && m.pic; }
    if (!pic) return res.status(404).end("Not found");
    const png = picture.draw(pic);
    res.setHeader("content-type", "image/png");
    res.setHeader("cache-control", "public, max-age=604800, s-maxage=604800");
    return res.status(200).end(png);
  } catch (e) { console.error("email picture", L.clean(e && e.message)); return res.status(502).end("The picture could not be made"); }
};
