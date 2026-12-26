// Test helper: starts the app with every outside service replaced by a recorder. Prints each outgoing call as one JSON line.
process.env.DEMO_PASSWORD = "pw123";
process.env.PANEL_SEND_WEBHOOK_URL = "https://panel.example/send";
process.env.PANEL_WELCOME_WEBHOOK_URL = "https://panel.example/welcome";
process.env.BOLIFY_API_KEY = "bk"; process.env.BOLIFY_ASSISTANT_ID = "usual"; process.env.BOLIFY_DIALER_ID = "dial"; process.env.BOLIFY_EARLY_CALL_ASSISTANT_ID = "early";
process.env.ANTHROPIC_API_KEY = "ak"; process.env.RESEND_API_KEY = "rk"; process.env.EMAIL_FROM_ADDRESS = "hello@example.com";
process.env.REPLY_SECRET = "sec"; process.env.UPSTASH_REDIS_REST_URL = "https://redis.example"; process.env.UPSTASH_REDIS_REST_TOKEN = "rt";
// The carousel's own address at the panel is optional: the tests that need it set CAROUSEL=1
if (process.env.CAROUSEL) { process.env.PANEL_API_URL = "https://panel.example/api/meta/"; process.env.PANEL_API_VERSION = "v21.0"; process.env.PANEL_PHONE_NUMBER_ID = "555"; process.env.PANEL_ACCESS_TOKEN = "tok"; }
const fakeRedis = require("./fake-redis");
const real = global.fetch;
global.fetch = async (url, o = {}) => {
  const u = String(url);
  if (/redis\.example/.test(u)) return new Response(JSON.stringify(fakeRedis(JSON.parse(o.body))), { status: 200 });
  // Tara's tool: a question "ACT {...}" is answered with that approval card
  const act = /anthropic/.test(u) && /You are Tara/.test(String(o.body)) && /ACT (\{.*\})/.exec(JSON.parse(o.body).messages.at(-1).content);
  if (act) { console.log("ASK " + o.body); return new Response(JSON.stringify({ stop_reason: "tool_use", content: [{ type: "text", text: "This card logs it." }, { type: "tool_use", id: "t1", name: "suggest_action", input: JSON.parse(act[1]) }] }), { status: 200 }); }
  if (/anthropic/.test(u) && /You are Tara/.test(String(o.body))) { console.log("ASK " + o.body); const id = (String(o.body).match(/\\"leads\\":\[\{\\"id\\":\\"([a-z0-9]+)/) || [])[1]; return new Response(JSON.stringify({ stop_reason: "end_turn", content: [{ type: "text", text: `Start with **one lead**:\n1. [First lead](#lead-${id}) said Yes.\n- Then open [Campaign plan](#campaigns).\n<img src=x onerror=alert(1)> [bad](https://evil.example)` }] }), { status: 200 }); }
  if (/anthropic/.test(u) && /illustrator/.test(String(o.body))) return new Response(JSON.stringify({ stop_reason: "end_turn", content: [{ type: "text", text: '<svg viewBox="0 0 1200 800" xmlns="http://www.w3.org/2000/svg"><rect width="1200" height="800" fill="#FBF6EE"/><circle cx="600" cy="400" r="200" fill="#A8742A"/></svg>' }] }), { status: 200 });
  if (/anthropic/.test(u) && /You write one short email/.test(String(o.body))) return new Response(JSON.stringify({ content: [{ type: "text", text: JSON.stringify({ subject: "{business} ke customers online kya dekhte hain", headline: "Aapka salon, phone par", line: "Ek website jahan log aapka kaam aur services dekh sakein", benefits: ["Services aur photos ek jagah", "Customers ek tap mein contact karein", "Phone aur laptop par saaf dikhe"] }) }] }), { status: 200 });
  if (/anthropic/.test(u)) return new Response(JSON.stringify({ content: [{ type: "text", text: '{"parts":["Namaste {name} ji, AI likha part 1.","{business} ke liye part 2.","Part 3: Yes dabaiye."]}' }] }), { status: 200 });
  if (/panel\.example|bolifyai|resend/.test(u)) {
    console.log("OUT " + JSON.stringify({ url: u, headers: o.headers, body: JSON.parse(o.body || "{}") }));
    return new Response(JSON.stringify(/bolifyai/.test(u) ? { status: "ok" } : /resend/.test(u) ? { id: "em_1" } : { message_id: "wamid.1" }), { status: 200 });
  }
  return real(url, o);
};
require("../dev-server.js");
