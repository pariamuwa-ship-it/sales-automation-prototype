// Shared helpers for the two functions. No secrets are ever written to the answer.
const crypto = require("crypto");

const clean = (s) => String(s == null ? "" : s).replace(/https?:\/\/\S+/g, "[link]").replace(/\s+/g, " ").trim().slice(0, 240);
const env = (k) => (process.env[k] || "").trim();

// The sender address for emails. Resend wants "a@b.com" or "Name <a@b.com>"; a value pasted into Vercel often has quotes,
// angle brackets without a name, or "Name a@b.com". Tidy those; return "" when no address can be read from it.
function fromAddress(raw) {
  let v = String(raw || "").trim().replace(/^["'`]+|["'`]+$/g, "").trim();
  const m = /^(.*?)<\s*([^<>\s@]+@[^<>\s@]+\.[^<>\s@]+)\s*>$/.exec(v) || /^(.*?)\s*([^<>\s@"']+@[^<>\s@"']+\.[^<>\s@"']+)$/.exec(v);
  if (!m) return "";
  const name = m[1].replace(/["<>]/g, "").trim();
  return name ? `${name} <${m[2]}>` : m[2];
}

function authorised(req) {
  const want = env("DEMO_PASSWORD");
  if (!want) return false;
  const got = String(req.headers["x-demo-password"] || "");
  const a = Buffer.from(got), b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// The small store for replies: Upstash Redis (the Vercel Storage "Upstash Redis" integration sets these names).
const redisUrl = () => env("UPSTASH_REDIS_REST_URL") || env("KV_REST_API_URL");
const redisToken = () => env("UPSTASH_REDIS_REST_TOKEN") || env("KV_REST_API_TOKEN");
async function redis(commands) {
  const r = await fetch(redisUrl().replace(/\/$/, "") + "/pipeline", { method: "POST", headers: { authorization: "Bearer " + redisToken(), "content-type": "application/json" }, body: JSON.stringify(commands) });
  if (!r.ok) throw new Error("The reply store answered " + r.status);
  return (await r.json()).map((x) => { if (x && x.error) throw new Error("The reply store refused: " + String(x.error).slice(0, 80)); return x.result; });
}

// The four values of the panel's "Session Messaging" address. The carousel goes there straight, not through a workflow (same as the main app).
const PANEL_API = ["PANEL_API_URL", "PANEL_API_VERSION", "PANEL_PHONE_NUMBER_ID", "PANEL_ACCESS_TOKEN"];

function status() {
  return {
    configured: true,
    whatsapp: !!env("PANEL_SEND_WEBHOOK_URL"),
    welcome: !!env("PANEL_WELCOME_WEBHOOK_URL"),
    ai_call: !!(env("BOLIFY_API_KEY") || env("Bolify_API_KEY")),
    email: !!(env("RESEND_API_KEY") && env("EMAIL_FROM_ADDRESS")),
    carousel: PANEL_API.every((k) => env(k)),
    early_script: !!env("BOLIFY_EARLY_CALL_ASSISTANT_ID"),
    ai: !!env("ANTHROPIC_API_KEY"),
    replies: !!(redisUrl() && redisToken() && env("REPLY_SECRET")),
    reply_store: !!(redisUrl() && redisToken()),
    test_only: env("TEST_NUMBERS") ? env("TEST_NUMBERS").split(",").filter((x) => x.trim()).length : 0,
  };
}

const tenDigits = (p) => String(p || "").replace(/\D/g, "").slice(-10);
const countryCode = (lead) => String((lead && lead.cc) || "91").replace(/\D/g, "").slice(0, 4) || "91";
const fullPhone = (lead) => countryCode(lead) + tenDigits(lead && lead.phone);
const allowedNumber = (p) => {
  const list = env("TEST_NUMBERS").split(",").map(tenDigits).filter((x) => x.length === 10);
  return !list.length || list.includes(tenDigits(p));
};
const cleanVar = (s, fallback = "") => String(s == null ? "" : s).replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim().slice(0, 60) || fallback;

// Same reading of the panel's answer as the main app: any 2xx is accepted unless the body says error / ok false / success false.
function readPanelAnswer(status, text) {
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = null; }
  const o = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const said = String(o.status == null ? "" : o.status).toLowerCase();
  const refused = said === "error" || said === "failed" || said === "fail" || o.ok === false || o.success === false;
  const message = [o.message, o.error, o.detail].find((v) => typeof v === "string" && v.trim()) || "";
  const detail = clean(message || (text && !body ? text : ""));
  if (status < 200 || status >= 300) return { accepted: false, detail: detail || `The panel answered ${status}` };
  if (refused) return { accepted: false, detail: detail || "The panel said it could not send it" };
  const id = [o.message_id, o.messageId, o.wamid, o.id].find((v) => typeof v === "string" && v.trim());
  return { accepted: true, id: id || null, detail };
}

const originOf = (req) => `https://${req.headers["x-forwarded-host"] || req.headers.host}`;
const imageUrl = (req, id) => (id && /^[a-f0-9]{16,40}$/.test(String(id)) ? `${originOf(req)}/api/image?id=${id}` : env("IMAGE_URL") || `${originOf(req)}/amuwa-banner.png`);
const videoUrl = (req, id) => (/^[a-f0-9]{24}$/.test(String(id || "")) ? `${originOf(req)}/api/video?id=${id}&name=video.mp4` : "");
const webAppLink = (id) => `${env("WEB_APP_URL") || "https://customer-qualification.pages.dev/"}${(env("WEB_APP_URL") || "https://customer-qualification.pages.dev/").includes("?") ? "&" : "?"}lead=${encodeURIComponent(id)}`;


// One call to Claude. Thinking is switched off (it can use up the room meant for the answer); if the service
// does not accept that setting, the same call is repeated without it. Returns {ok, status, message, text, tool, stop}.
async function claude(key, body, timeoutMs) {
  const send = (b) => fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify(b), signal: AbortSignal.timeout(timeoutMs || 45000),
  });
  let r = await send({ ...body, thinking: { type: "disabled" } });
  let raw = await r.text();
  if (r.status === 400 && /thinking/i.test(raw)) { r = await send(body); raw = await r.text(); }
  let j = null; try { j = JSON.parse(raw); } catch { /* not JSON */ }
  if (!r.ok) return { ok: false, status: r.status, message: (j && j.error && j.error.message) || "", text: "", stop: "" };
  const text = ((j && j.content) || []).filter((c) => c.type === "text" || c.text).map((c) => c.text || "").join("");
  const tool = ((j && j.content) || []).find((c) => c.type === "tool_use") || null;
  return { ok: true, status: r.status, message: "", text, tool, stop: (j && j.stop_reason) || "" };
}

module.exports = { PANEL_API, claude, clean, env, authorised, status, redis, redisUrl, redisToken, tenDigits, countryCode, fullPhone, allowedNumber, cleanVar, readPanelAnswer, originOf, imageUrl, videoUrl, webAppLink, fromAddress };
