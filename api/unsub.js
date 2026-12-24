const L = require("./_lib");
const M = require("../lib/email/mail");

// The unsubscribe link of an email. Opening it only asks (mail scanners open every link); the button, or the mail app's own one-click button, unsubscribes.
const page = (title, text, button) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head>
<body style="margin:0;background:#f7f3ec;color:#2a1d14;font-family:Arial,Helvetica,sans-serif"><main style="max-width:440px;margin:12vh auto;padding:32px 24px;background:#fff;border-radius:14px;text-align:center"><h1 style="font-size:22px;margin:0 0 10px">${title}</h1><p style="line-height:1.55;margin:0">${text}</p>
${button ? `<form method="post" style="margin:22px 0 0"><button style="background:#5a3b27;color:#fff;border:0;border-radius:8px;padding:13px 22px;font-size:16px;cursor:pointer">${button}</button></form>` : ""}<p style="font-size:13px;color:#7a6a5c;margin:24px 0 0">Amuwa Corporation</p></main></body></html>`;
module.exports = async (req, res) => {
  res.setHeader("content-type", "text/html; charset=utf-8"); res.setHeader("cache-control", "no-store");
  if (req.method !== "GET" && req.method !== "POST") return res.status(405).end("Not allowed");
  const id = String((req.query && req.query.id) || "");
  try {
    const to = M.ID.test(id) && M.hasStore() ? (await L.redis([["GET", "proto:mailto:" + id]]))[0] : null;
    if (!to) return res.status(404).end(page("This link does not work", "Please use the Unsubscribe link in the newest email you got from us."));
    if (req.method === "GET") return res.status(200).end(page("Stop these emails?", "You will not get emails from Amuwa Corporation any more.", "Yes, unsubscribe me"));
    const [ok] = await L.redis([["SET", M.unsubKey(to), new Date().toISOString()]]);
    if (ok !== "OK") throw new Error("not saved");
    return res.status(200).end(page("You are unsubscribed", "You will not get emails from us any more."));
  } catch { return res.status(502).end(page("Something went wrong", "Please try again in a minute.")); }
};
