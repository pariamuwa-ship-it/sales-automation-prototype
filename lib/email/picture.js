// Draws the email picture (1200 x 800 PNG) with the exact words: the same layout as the main Amuwa Sales Admin.
// The words are real text, so they are never misspelled. Vercel has no fonts, so the Inter letters are kept in fonts.js.
const fs = require("fs"), os = require("os"), path = require("path");
const { Resvg } = require("@resvg/resvg-js");
const { AC, BR, CREAM, SOFT, ART } = require("./art");
const { INTER_FONTS_BASE64 } = require("./fonts");
const { LOGO_PNG_BASE64 } = require("./logo");
const words = require("./words");

const WIDTH = 1200, HEIGHT = 800, COL = 620, TEXT = "#2B1D14", MUTED = "#6B5646", FOOT = "#8A7766", LOWEST = 668;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Google Search and Maps: a map with a pin and the card of a shop.
const GOOGLE = `<rect x="38" y="64" width="340" height="432" rx="26" fill="#fff"/><rect x="58" y="84" width="300" height="46" rx="23" fill="#F0F0F0"/><circle cx="84" cy="106" r="9" fill="none" stroke="${BR}" stroke-width="4"/><path d="M91 113l9 9" stroke="${BR}" stroke-width="4" stroke-linecap="round"/><text x="112" y="113" font-size="17" fill="#6b6b6b">shop near me</text>
<rect x="58" y="146" width="300" height="190" rx="16" fill="#E9EFE4"/><path d="M58 250h300M150 146v190M270 146v190" stroke="#fff" stroke-width="16"/><path d="M58 190L358 310" stroke="#F0CFAF" stroke-width="12"/>
<path d="M210 296c-36-46-46-62-46-84a46 46 0 0 1 92 0c0 22-10 38-46 84z" fill="${AC}"/><circle cx="210" cy="212" r="17" fill="#fff"/>
<rect x="58" y="354" width="170" height="16" rx="8" fill="${BR}"/><rect x="58" y="382" width="230" height="10" rx="5" fill="#D6CCBD"/><rect x="58" y="402" width="190" height="10" rx="5" fill="#D6CCBD"/>
<rect x="58" y="432" width="138" height="42" rx="21" fill="${AC}"/><text x="127" y="459" font-size="17" font-weight="700" fill="#fff" text-anchor="middle">Call</text><rect x="210" y="432" width="148" height="42" rx="21" fill="#fff" stroke="${AC}" stroke-width="2"/><text x="284" y="459" font-size="17" font-weight="700" fill="${AC}" text-anchor="middle">Directions</text>`;

let fontFiles = null;
function fonts() {
  if (fontFiles) return fontFiles;
  const dir = path.join(os.tmpdir(), "amuwa-picture-fonts"); fs.mkdirSync(dir, { recursive: true });
  return (fontFiles = Object.entries(INTER_FONTS_BASE64).map(([n, b64]) => { const f = path.join(dir, `inter-${n}.otf`); if (!fs.existsSync(f) || !fs.statSync(f).size) fs.writeFileSync(f, Buffer.from(b64, "base64")); return f; }));
}
const options = () => ({ font: { fontFiles: fonts(), loadSystemFonts: false, defaultFontFamily: "Inter", sansSerifFamily: "Inter" }, fitTo: { mode: "width", value: WIDTH } });
const png = (svg) => Buffer.from(new Resvg(svg, options()).render().asPng());
function measure(text, size, weight, spacing = 0) {
  const b = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="200"><text x="0" y="100" font-family="Inter" font-size="${size}" font-weight="${weight}" letter-spacing="${spacing}">${esc(text)}</text></svg>`, options()).getBBox();
  return b ? b.width : text.length * size * 0.6;
}
function wrap(text, max, width) {
  const out = []; let cur = "";
  for (const w of String(text).split(" ")) { const next = cur ? `${cur} ${w}` : w; if (cur && width(next) > max) { out.push(cur); cur = w; } else cur = next; }
  if (cur) out.push(cur);
  return out;
}
const page = (inner, button, y) => {
  const bw = Math.ceil(measure(`${button} →`, 27, 700)) + 68;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" font-family="Inter"><rect width="${WIDTH}" height="${HEIGHT}" fill="${CREAM}"/>
<image x="64" y="34" width="46" height="46" xlink:href="data:image/png;base64,${LOGO_PNG_BASE64}"/><text x="124" y="68" font-size="28" font-weight="700" fill="${BR}">Amuwa Corporation</text>
${inner}
<rect x="64" y="${y}" width="${bw}" height="62" rx="31" fill="${BR}"/><text x="${64 + bw / 2}" y="${y + 40}" font-size="27" font-weight="700" fill="#fff" text-anchor="middle">${esc(button)} →</text>
<text x="1136" y="${y + 38}" font-size="22" font-style="italic" fill="${FOOT}" text-anchor="end">We Help The World To Find You.</text></svg>`;
};

/** One lead's picture. Long words are drawn a little smaller; `fits` says whether they stay above the button. */
function leadSvg(p) {
  const n = p.headline.length, size = n > 30 ? 52 : n > 16 ? 58 : 76;
  let body = "", y = 0;
  for (const sc of [1, 0.9, 0.82]) {
    const parts = [], top = p.top.toUpperCase(), ns = Math.round(size * sc), ls = Math.round(29 * sc), bs = Math.round(31 * sc), bh = Math.round(bs * 1.2); y = 112;
    let pill = 18; while (pill > 11 && measure(top, pill, 700, 1.4) > COL - 36) pill--;
    parts.push(`<rect x="64" y="${y}" width="${Math.ceil(measure(top, pill, 700, 1.4)) + 36}" height="38" rx="19" fill="#FBEBD9"/><text x="82" y="${y + 25}" font-size="${pill}" font-weight="700" letter-spacing="1.4" fill="${AC}">${esc(top)}</text>`); y += 60;
    for (const l of wrap(p.headline, COL, (s) => measure(s, ns, 800))) { y += Math.round(ns * 1.08); parts.push(`<text x="64" y="${y - Math.round(ns * 0.2)}" font-size="${ns}" font-weight="800" fill="${BR}">${esc(l)}</text>`); } y += 10;
    for (const l of wrap(p.line, COL, (s) => measure(s, ls, 400))) { y += Math.round(ls * 1.3); parts.push(`<text x="64" y="${y - Math.round(ls * 0.22)}" font-size="${ls}" fill="${MUTED}">${esc(l)}</text>`); } y += 42;
    let label = 19; while (label > 13 && measure(p.label.toUpperCase(), label, 700, 1.5) > COL) label--;
    parts.push(`<text x="64" y="${y}" font-size="${label}" font-weight="700" letter-spacing="1.5" fill="${AC}">${esc(p.label.toUpperCase())}</text>`); y += 12;
    for (const b of p.benefits) {
      y += 18; const cy = y + Math.round(bh * 0.6), lines = wrap(b, COL - 52, (s) => measure(s, bs, 600));
      parts.push(`<circle cx="81" cy="${cy}" r="17" fill="${AC}"/><path d="M72 ${cy + 1}l6 6 11-13" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`);
      lines.forEach((l, i) => parts.push(`<text x="110" y="${y + bh * (i + 1) - Math.round(bs * 0.22)}" font-size="${bs}" font-weight="600" fill="${TEXT}">${esc(l)}</text>`)); y += bh * lines.length;
    }
    body = parts.join("\n"); if (y <= LOWEST) break;
  }
  const w = p.service ? words.wordingFor(p.service) : { art: "blueprintverdict" }, art = w.art === "google" ? GOOGLE : ART[w.art] || ART.automation;
  return { fits: y <= LOWEST, svg: page(`${body}<clipPath id="card"><rect x="720" y="96" width="416" height="560" rx="40"/></clipPath><rect x="720" y="96" width="416" height="560" rx="40" fill="${SOFT}"/><g clip-path="url(#card)"><g transform="translate(720 96)">${art}</g></g>`, "See how it works", 688) };
}

/** Every service, by name, for a lead whose service is not known. */
function servicesSvg(names) {
  const cells = names.length > 12 ? [...names.slice(0, 11), "And more"] : names, CW = 344, CH = 104;
  const grid = cells.map((n, i) => {
    const x = 64 + (i % 3) * (CW + 20), y = 206 + Math.floor(i / 3) * (CH + 16), short = (words.known(n) || {}).short || "";
    let a = 28; while (a > 16 && measure(n, a, 700) > CW - 40) a--; let b = 20; while (b > 13 && short && measure(short, b, 400) > CW - 40) b--;
    return `<rect x="${x}" y="${y}" width="${CW}" height="${CH}" rx="18" fill="#fff" stroke="#E7D8C8" stroke-width="2"/><rect x="${x}" y="${y + 22}" width="6" height="${CH - 44}" rx="3" fill="${AC}"/><text x="${x + 22}" y="${y + (short ? 45 : 62)}" font-size="${a}" font-weight="700" fill="${BR}">${esc(n)}</text>${short ? `<text x="${x + 22}" y="${y + 78}" font-size="${b}" fill="${MUTED}">${esc(short)}</text>` : ""}`;
  }).join("\n");
  return page(`<text x="64" y="160" font-size="46" font-weight="800" fill="${BR}">Everything your business needs to grow online</text>${grid}`, "Open the web app", 700);
}
const fits = (p) => leadSvg(p).fits;
/** The PNG of a saved email: `{names}` = the all-services picture, else one lead's. */
const draw = (p) => png(p.names ? servicesSvg(p.names) : leadSvg(p).svg);
module.exports = { draw, fits };
