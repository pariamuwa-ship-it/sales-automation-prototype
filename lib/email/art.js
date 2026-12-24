var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var art_exports = {};
__export(art_exports, {
  AC: () => AC,
  ART: () => ART,
  BR: () => BR,
  CREAM: () => CREAM,
  GREEN: () => GREEN,
  SOFT: () => SOFT
});
module.exports = __toCommonJS(art_exports);
const BR = "#5B3A29", AC = "#C7782E", CREAM = "#F7F3EC", SOFT = "#F2E7DD", GREEN = "#2E8B57";
const phone = (inner, title = "") => `
<rect x="78" y="30" width="260" height="500" rx="38" fill="#2B1D14"/>
<rect x="88" y="42" width="240" height="476" rx="30" fill="#fff"/>
<rect x="168" y="48" width="80" height="8" rx="4" fill="#2B1D14"/>
${title ? `<rect x="88" y="62" width="240" height="46" fill="${BR}"/><text x="108" y="92" font-size="18" font-weight="700" fill="#fff">${title}</text>` : ""}
${inner}`;
const bubble = (x, y, w, h, color, text, tc = "#2B1D14") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${color}"/><text x="${x + 14}" y="${y + h / 2 + 6}" font-size="16" fill="${tc}">${text}</text>`;
const btn = (x, y, w, t, c = AC) => `<rect x="${x}" y="${y}" width="${w}" height="40" rx="20" fill="${c}"/><text x="${x + w / 2}" y="${y + 26}" font-size="16" font-weight="700" fill="#fff" text-anchor="middle">${t}</text>`;
const qrMods = () => {
  let s = "";
  const seed = [1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0];
  let i = 0;
  for (let r = 0; r < 11; r++) for (let c = 0; c < 11; c++) {
    const inFinder = r < 4 && c < 4 || r < 4 && c > 6 || r > 6 && c < 4;
    if (inFinder) continue;
    if (seed[i++ % seed.length]) s += `<rect x="${118 + c * 16}" y="${150 + r * 16}" width="14" height="14" fill="#2B1D14"/>`;
  }
  const f = (x, y) => `<rect x="${x}" y="${y}" width="64" height="64" fill="#2B1D14"/><rect x="${x + 10}" y="${y + 10}" width="44" height="44" fill="#fff"/><rect x="${x + 20}" y="${y + 20}" width="24" height="24" fill="#2B1D14"/>`;
  return s + f(118, 150) + f(118 + 7 * 16, 150) + f(118, 150 + 7 * 16);
};
const ART = {
  whatsappapi: phone(
    bubble(104, 124, 170, 40, "#F0F0F0", "Hi, I want to order") + bubble(150, 178, 164, 58, "#DCF8C6", "Order confirmed") + bubble(104, 250, 180, 40, "#F0F0F0", "How do I pay?") + `<rect x="132" y="304" width="184" height="96" rx="14" fill="#DCF8C6"/><text x="146" y="334" font-size="16" fill="#2B1D14">Pay securely here:</text>${btn(146, 348, 156, "Pay now", GREEN)}` + bubble(104, 418, 200, 40, "#F0F0F0", "Thank you!"),
    "WhatsApp"
  ),
  aiwebtara: `
<rect x="28" y="80" width="360" height="380" rx="18" fill="#fff" stroke="#D6CCBD" stroke-width="2"/>
<rect x="28" y="80" width="360" height="40" rx="18" fill="${BR}"/><rect x="28" y="102" width="360" height="18" fill="${BR}"/>
<circle cx="52" cy="100" r="6" fill="#E8A15C"/><circle cx="72" cy="100" r="6" fill="#F0CFAF"/><circle cx="92" cy="100" r="6" fill="#F7F3EC"/>
<rect x="52" y="142" width="130" height="14" rx="7" fill="${BR}"/><rect x="52" y="166" width="220" height="10" rx="5" fill="#D6CCBD"/>
<rect x="52" y="186" width="180" height="10" rx="5" fill="#D6CCBD"/>${btn(52, 214, 130, "Contact us")}
<rect x="52" y="274" width="96" height="96" rx="12" fill="${SOFT}"/><rect x="160" y="274" width="96" height="96" rx="12" fill="#FBEBD9"/><rect x="268" y="274" width="96" height="96" rx="12" fill="${SOFT}"/>
<circle cx="100" cy="322" r="22" fill="${AC}"/><rect x="186" y="300" width="44" height="44" rx="8" fill="${BR}"/><path d="M296 346l22-44 22 44z" fill="${AC}"/>
<rect x="52" y="384" width="96" height="10" rx="5" fill="#D6CCBD"/><rect x="160" y="384" width="96" height="10" rx="5" fill="#D6CCBD"/><rect x="268" y="384" width="96" height="10" rx="5" fill="#D6CCBD"/>
<rect x="150" y="468" width="116" height="14" rx="7" fill="#D6CCBD"/><rect x="100" y="482" width="216" height="12" rx="6" fill="${BR}"/>`,
  aichatbot: phone(
    bubble(104, 124, 190, 40, "#F0F0F0", "Hi, is this in stock?") + `<circle cx="120" cy="210" r="14" fill="${AC}"/><text x="120" y="216" font-size="14" font-weight="700" fill="#fff" text-anchor="middle">AI</text>` + bubble(144, 190, 172, 40, SOFT, "Yes, it is in stock.") + bubble(104, 252, 200, 40, "#F0F0F0", "Do you deliver?") + bubble(144, 316, 172, 40, SOFT, "Yes, we deliver.") + `<rect x="104" y="440" width="200" height="40" rx="20" fill="#F0F0F0"/><text x="124" y="466" font-size="15" fill="#8a8a8a">Type a message…</text><circle cx="284" cy="460" r="14" fill="${AC}"/>`,
    "AI Chatbot"
  ),
  aicalling: phone(
    `<circle cx="208" cy="190" r="50" fill="${SOFT}"/><circle cx="208" cy="178" r="16" fill="${BR}"/><path d="M178 222c4-22 56-22 60 0z" fill="${BR}"/>
<text x="208" y="276" font-size="20" font-weight="700" fill="#2B1D14" text-anchor="middle">AI Voice Assistant</text><text x="208" y="302" font-size="15" fill="#6b6b6b" text-anchor="middle">Calling your lead…</text>
${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
      const h = [20, 40, 28, 56, 34, 60, 26, 44, 22][i];
      return `<rect x="${126 + i * 18}" y="${360 - h / 2}" width="8" height="${h}" rx="4" fill="${AC}"/>`;
    }).join("")}
<circle cx="150" cy="450" r="26" fill="${GREEN}"/><circle cx="266" cy="450" r="26" fill="#C0392B"/><rect x="254" y="446" width="24" height="8" rx="4" fill="#fff"/><rect x="138" y="446" width="24" height="8" rx="4" fill="#fff" transform="rotate(-45 150 450)"/>`,
    ""
  ),
  rcsmessaging: phone(
    `<rect x="104" y="124" width="208" height="210" rx="16" fill="#fff" stroke="#D6CCBD" stroke-width="2"/>
<rect x="104" y="124" width="208" height="120" rx="16" fill="${SOFT}"/><rect x="104" y="200" width="208" height="44" fill="${SOFT}"/>
<circle cx="170" cy="182" r="30" fill="${AC}"/><rect x="214" y="160" width="62" height="44" rx="8" fill="${BR}"/>
<rect x="120" y="258" width="130" height="14" rx="7" fill="${BR}"/><rect x="120" y="282" width="170" height="10" rx="5" fill="#D6CCBD"/>
<rect x="120" y="344" width="84" height="38" rx="19" fill="#fff" stroke="${AC}" stroke-width="2"/><text x="162" y="368" font-size="15" font-weight="700" fill="${AC}" text-anchor="middle">View</text>
<rect x="212" y="344" width="84" height="38" rx="19" fill="${AC}"/><text x="254" y="368" font-size="15" font-weight="700" fill="#fff" text-anchor="middle">Book</text>`,
    "Message"
  ),
  metaads: phone(
    `<circle cx="118" cy="130" r="14" fill="${AC}"/><rect x="142" y="120" width="100" height="10" rx="5" fill="${BR}"/><rect x="142" y="136" width="60" height="8" rx="4" fill="#D6CCBD"/>
<rect x="100" y="158" width="216" height="170" rx="10" fill="${SOFT}"/><circle cx="170" cy="240" r="34" fill="${AC}"/><path d="M220 290l36-70 36 70z" fill="${BR}"/>
<path d="M112 350c-6-10 8-18 14-8 6-10 20-2 14 8l-14 14z" fill="#C0392B"/><rect x="156" y="346" width="24" height="18" rx="4" fill="#D6CCBD"/>${btn(100, 380, 216, "Send message")}
<rect x="100" y="436" width="216" height="40" rx="12" fill="#fff" stroke="${GREEN}" stroke-width="2"/><circle cx="122" cy="456" r="8" fill="${GREEN}"/><text x="140" y="462" font-size="15" font-weight="700" fill="#2B1D14">New enquiry</text>`,
    ""
  ),
  aiqr: `
<rect x="70" y="70" width="276" height="340" rx="24" fill="#fff" stroke="#D6CCBD" stroke-width="2"/>
<rect x="100" y="120" width="216" height="216" rx="12" fill="#fff"/>${qrMods()}
<text x="208" y="376" font-size="26" font-weight="700" fill="${BR}" text-anchor="middle">Scan me</text>
<rect x="188" y="410" width="40" height="60" fill="#8A5A3F"/><rect x="138" y="470" width="140" height="16" rx="8" fill="${BR}"/>`,
  appointo: phone(
    `<text x="108" y="140" font-size="18" font-weight="700" fill="${BR}">December</text>
${["M", "T", "W", "T", "F", "S", "S"].map((d, i) => `<text x="${116 + i * 33}" y="172" font-size="13" fill="#8a8a8a" text-anchor="middle">${d}</text>`).join("")}
${Array.from({ length: 21 }, (_, i) => {
      const x = 116 + i % 7 * 33, y = 202 + Math.floor(i / 7) * 34;
      const sel = i === 10;
      return `${sel ? `<circle cx="${x}" cy="${y - 5}" r="15" fill="${AC}"/>` : ""}<text x="${x}" y="${y}" font-size="14" fill="${sel ? "#fff" : "#2B1D14"}" text-anchor="middle">${i + 8}</text>`;
    }).join("")}
<rect x="104" y="320" width="64" height="34" rx="17" fill="#fff" stroke="#D6CCBD" stroke-width="2"/><text x="136" y="343" font-size="14" fill="#2B1D14" text-anchor="middle">10:00</text>
<rect x="176" y="320" width="64" height="34" rx="17" fill="${SOFT}" stroke="${AC}" stroke-width="2"/><text x="208" y="343" font-size="14" font-weight="700" fill="${AC}" text-anchor="middle">11:30</text>
<rect x="248" y="320" width="64" height="34" rx="17" fill="#fff" stroke="#D6CCBD" stroke-width="2"/><text x="280" y="343" font-size="14" fill="#2B1D14" text-anchor="middle">1:00</text>
${btn(104, 394, 208, "Confirm booking", GREEN)}`,
    "Book a slot"
  ),
  automation: `
${[[80, 120, "msg"], [208, 280, "clock"], [336, 120, "tick"]].map(([x, y, k]) => `<circle cx="${x}" cy="${y + 40}" r="56" fill="${k === "tick" ? "#E6F4EC" : SOFT}" stroke="${k === "tick" ? GREEN : AC}" stroke-width="4"/>` + (k === "msg" ? `<rect x="${x - 26}" y="${y + 22}" width="52" height="34" rx="8" fill="${BR}"/><path d="M${x - 10} ${y + 56}l-4 12 16-12z" fill="${BR}"/>` : k === "clock" ? `<circle cx="${x}" cy="${y + 40}" r="26" fill="none" stroke="${BR}" stroke-width="5"/><path d="M${x} ${y + 24}v16l12 8" fill="none" stroke="${BR}" stroke-width="5" stroke-linecap="round"/>` : `<path d="M${x - 24} ${y + 40}l16 16 32-34" fill="none" stroke="${GREEN}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`)).join("")}
<path d="M128 190q40 90 20 100" fill="none" stroke="${AC}" stroke-width="4" stroke-dasharray="2 10" stroke-linecap="round"/><path d="M264 300q70-20 70-100" fill="none" stroke="${AC}" stroke-width="4" stroke-dasharray="2 10" stroke-linecap="round"/>
<rect x="88" y="400" width="240" height="70" rx="14" fill="#fff" stroke="#D6CCBD" stroke-width="2"/><text x="208" y="443" font-size="20" font-weight="700" fill="${BR}" text-anchor="middle">Runs by itself</text>`,
  socialmediamanagement: phone(
    `<circle cx="120" cy="132" r="18" fill="${AC}"/><rect x="146" y="120" width="110" height="10" rx="5" fill="${BR}"/><rect x="146" y="138" width="70" height="8" rx="4" fill="#D6CCBD"/>
${Array.from({ length: 9 }, (_, i) => {
      const x = 104 + i % 3 * 72, y = 176 + Math.floor(i / 3) * 72;
      const cols = [SOFT, "#FBEBD9", "#E9D7C5", AC, SOFT, BR, "#FBEBD9", SOFT, "#E9D7C5"];
      return `<rect x="${x}" y="${y}" width="66" height="66" rx="8" fill="${cols[i]}"/>${i % 3 === 0 ? `<circle cx="${x + 33}" cy="${y + 33}" r="12" fill="#fff" opacity=".8"/>` : ""}`;
    }).join("")}
<rect x="104" y="404" width="208" height="14" rx="7" fill="#D6CCBD"/><rect x="104" y="428" width="140" height="10" rx="5" fill="#D6CCBD"/>`,
    "Your page"
  ),
  blueprintverdict: `
<rect x="60" y="40" width="296" height="420" rx="14" fill="#fff" stroke="#D6CCBD" stroke-width="2"/>
<rect x="84" y="66" width="150" height="14" rx="7" fill="${BR}"/><rect x="84" y="90" width="110" height="10" rx="5" fill="#D6CCBD"/>
<path d="M118 250a90 90 0 0 1 180 0" fill="none" stroke="#E9D7C5" stroke-width="22" stroke-linecap="round"/><path d="M118 250a90 90 0 0 1 150-67" fill="none" stroke="${GREEN}" stroke-width="22" stroke-linecap="round"/>
<text x="208" y="244" font-size="34" font-weight="700" fill="${BR}" text-anchor="middle">Score</text>
${[["Website", GREEN], ["Google profile", GREEN], ["Social media", GREEN], ["Online reviews", "#E0A100"]].map(([t, c], i) => `<circle cx="100" cy="${308 + i * 38}" r="12" fill="${c}"/>${c === GREEN ? `<path d="M94 ${308 + i * 38}l5 5 9-10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : `<rect x="98" y="${301 + i * 38}" width="4" height="9" rx="2" fill="#fff"/><circle cx="100" cy="${315 + i * 38}" r="2" fill="#fff"/>`}<text x="124" y="${314 + i * 38}" font-size="17" fill="#2B1D14">${t}</text>`).join("")}`
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  AC,
  ART,
  BR,
  CREAM,
  GREEN,
  SOFT
});
