// Tiny local server: serves public/ and the two functions, like Vercel does. Run: node dev-server.js (PORT optional).
const http = require("http"), fs = require("fs"), path = require("path");
const handlers = { "/api/status": require("./api/status"), "/api/send": require("./api/send"), "/api/write": require("./api/write"), "/api/ask": require("./api/ask"), "/api/email": require("./api/email"), "/api/email-picture": require("./api/email-picture"), "/api/unsub": require("./api/unsub"), "/api/reply": require("./api/reply"), "/api/image": require("./api/image"), "/api/video": require("./api/video"), "/api/replies": require("./api/replies") };
const types = { ".html": "text/html; charset=utf-8", ".png": "image/png", ".webp": "image/webp", ".js": "text/javascript", ".css": "text/css" };
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const h = handlers[url.pathname];
  if (h) {
    let raw = ""; for await (const c of req) raw += c;
    try { req.body = raw ? JSON.parse(raw) : {}; } catch { req.body = {}; }
    req.query = Object.fromEntries(url.searchParams);
    res.status = (n) => { res.statusCode = n; return res; };
    res.end = res.end.bind(res); res.json = (o) => { res.setHeader("content-type", "application/json"); res.end(JSON.stringify(o)); };
    return h(req, res);
  }
  const f = path.join(__dirname, "public", url.pathname === "/" ? "index.html" : url.pathname);
  if (!f.startsWith(path.join(__dirname, "public")) || !fs.existsSync(f)) { res.statusCode = 404; return res.end("Not found"); }
  res.setHeader("content-type", types[path.extname(f)] || "application/octet-stream"); res.end(fs.readFileSync(f));
}).listen(process.env.PORT || 3000, () => console.log("Prototype on http://localhost:" + (process.env.PORT || 3000)));
