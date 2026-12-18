// Test helper: starts the app with every outside service replaced by a recorder. Prints each outgoing call as one JSON line.
process.env.DEMO_PASSWORD = "pw123";
process.env.PANEL_SEND_WEBHOOK_URL = "https://panel.example/send";
process.env.PANEL_WELCOME_WEBHOOK_URL = "https://panel.example/welcome";
process.env.BOLIFY_API_KEY = "bk"; process.env.BOLIFY_ASSISTANT_ID = "usual"; process.env.BOLIFY_DIALER_ID = "dial"; process.env.BOLIFY_EARLY_CALL_ASSISTANT_ID = "early";
process.env.ANTHROPIC_API_KEY = "ak"; process.env.RESEND_API_KEY = "rk"; process.env.EMAIL_FROM_ADDRESS = "hello@example.com";
process.env.REPLY_SECRET = "sec"; process.env.UPSTASH_REDIS_REST_URL = "https://redis.example"; process.env.UPSTASH_REDIS_REST_TOKEN = "rt";
const fakeRedis = require("./fake-redis");
const real = global.fetch;
global.fetch = async (url, o = {}) => {
  const u = String(url);
  if (/redis\.example/.test(u)) return new Response(JSON.stringify(fakeRedis(JSON.parse(o.body))), { status: 200 });
  if (/anthropic/.test(u)) return new Response(JSON.stringify({ content: [{ type: "text", text: '{"parts":["Namaste {name} ji, AI likha part 1.","{business} ke liye part 2.","Part 3: Yes dabaiye."]}' }] }), { status: 200 });
  if (/panel\.example|bolifyai|resend/.test(u)) {
    console.log("OUT " + JSON.stringify({ url: u, headers: o.headers, body: JSON.parse(o.body || "{}") }));
    return new Response(JSON.stringify(/bolifyai/.test(u) ? { status: "ok" } : /resend/.test(u) ? { id: "em_1" } : { message_id: "wamid.1" }), { status: 200 });
  }
  return real(url, o);
};
require("../dev-server.js");
