// The words of the emails: what each service does, what the AI is asked, and the checks its answer must pass.
// Same rules as the main Amuwa Sales Admin: one email per lead, no prices, no made-up facts, simple Hinglish. No network here.
const I = require("../../api/_industry");

const key = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const W = (art, line, benefits, short) => ({ art, line, benefits, short });
// Only what a service does: no prices, numbers, offers or promises. line: 70 letters at most, benefits: 45, short: about 34.
const website = W("aiwebtara", "A ready-made website for your business, built with AI", ["Shows your products and services", "Customers can contact you in one tap", "Looks good on phone and laptop"], "Your website, built with AI");
const whatsapp = W("whatsappapi", "Automatic WhatsApp messages for your business", ["Order updates and booking confirmations", "Payment links sent automatically", "Replies to customers at any hour"], "Automatic replies and updates");
const chatbot = W("aichatbot", "An AI assistant that answers your customers", ["Answers on your website and WhatsApp", "Works day and night", "Customers don't wait for a reply"], "Answers customers day and night");
const rcs = W("rcsmessaging", "Rich messages straight to customers' phones", ["Big pictures and cards, not plain text", "Tap buttons to reply or book", "Looks professional in the inbox"], "Picture messages with buttons");
const social = W("socialmediamanagement", "Regular, good-looking posts for your page", ["Posts planned and published regularly", "Your page looks professional", "More time to run your business"], "Regular posts for your page");
const SERVICES = {
  aiwebsite: website, aiwebtara: website, website, whatsappautomation: whatsapp, whatsappapi: whatsapp, chatbot, aichatbot: chatbot, rcsmessages: rcs, rcsmessaging: rcs, rcs,
  socialmediamarketing: social, socialmediamanagement: social,
  googlebusinessprofile: W("google", "Your business on Google Search and Maps", ["Address, timings and phone in one place", "Customers can call or get directions", "A place to collect and answer reviews"], "Be seen on Google Maps"),
  seo: W("google", "Helps customers find you on Google Search", ["Your services in words people search for", "Pages that Google can read easily", "A website that is easier to find"], "Be easier to find on Google"),
  metaads: W("metaads", "Facebook and Instagram ads for your business", ["Reach new customers online", "Turn views into enquiries", "Show your offer to the right people"], "Facebook and Instagram ads"),
  bulkwhatsapp: W("whatsappapi", "One WhatsApp update to your customer list", ["Festival wishes and new arrivals", "Customers can reply in one tap", "Goes to people who agreed to get it"], "One update to all customers"),
  onlinestore: W("aiwebtara", "Your own shop on the internet", ["Products and pictures in one place", "Customers can order from their phone", "Your shop link is easy to share"], "Your own shop on the internet"),
  branding: W("socialmediamanagement", "One clear look for your business everywhere", ["A logo and colours that suit your work", "The same look in shop and online", "Easier for customers to remember"], "One clear look everywhere"),
  aicalling: W("aicalling", "An AI voice assistant that phones your leads", ["Calls leads and customers for you", "Asks the right questions", "Books demos for your team"], "An AI voice calls your leads"),
  aiqr: W("aiqr", "A smart QR code your customers can scan", ["Show offers, menu or reviews", "Customers can book instantly", "Easy for customers: just scan"], "One scan: offers, reviews, booking"),
  appointo: W("appointo", "Online appointment booking for your business", ["Clients pick a time that suits them", "Bookings are confirmed clearly", "Made for salons, clinics and services"], "Online appointment booking"),
  automation: W("automation", "Follow-ups and daily tasks that run by themselves", ["Automatic follow-ups to your leads", "Daily tasks done without reminders", "Saves your team's time"], "Follow-ups by themselves"),
  blueprintverdict: W("blueprintverdict", "A clear digital report for your business", ["See your strengths online", "Spot the gaps to fix", "Know what to improve first"], "A digital report of your business"),
};
const known = (service) => SERVICES[key(service)] || null;
const wordingFor = (service) => known(service) || W("automation", `${service} for your business`.slice(0, 70), ["Made for small businesses", "Easy to understand and use", "Ask us how it fits your business"], "");

const KIND = { clothing: "clothing shop", salon: "salon", food: "food business", grocery: "grocery shop", health: "clinic", jewellery: "jewellery shop", electronics: "electronics shop", education: "coaching class", fitness: "gym", property: "property business", auto: "auto business", home: "furniture shop", services: "service business" };

const LETTERS = /^[A-Za-z0-9 .,;:!?'’"“”()&%+\-/…→@#*]+$/; // what the picture's font can show
const tidy = (v, max) => String(v == null ? "" : v).normalize("NFKC").replace(/[\p{Extended_Pictographic}\u200d\ufe0f<>{}]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);

/** What we know about the lead. `kind` comes from our own list (it may go to the AI); `ownKind` is what a person typed (only shown on the picture). */
function factsOf(lead) {
  const first = (tidy(lead.name, 80).split(/[\s.,_]+/).find((p) => !/^(mr|mrs|ms|dr|shri|smt|adv|prof)$/i.test(p)) || "");
  const kind = KIND[lead.industry] || "", ownKind = kind ? "" : tidy(lead.industryOther, 40).toLowerCase();
  const cat = I.category(lead.category), service = tidy(lead.service, 60);
  return { firstName: /^[A-Za-z]{2,16}$/.test(first) ? first : "", business: tidy(lead.business, 40), city: tidy(lead.city, 30), kind, ownKind: LETTERS.test(ownKind) ? ownKind : "", seller: cat ? cat.name.toLowerCase() : "", service: LETTERS.test(service) ? service : "" };
}

const ROLES = {
  hello: { top: "Quick introduction", brief: "The first email: one everyday situation a business like theirs knows well, and how the service helps with it." },
  middle: { top: "How it helps you", brief: "A follow-up: a DIFFERENT benefit or use than the earlier emails, shown as a small, concrete example of a normal working day." },
  after_call: { top: "Thank you for your time", brief: "A warm follow-up. We may or may not have reached them by phone, so do not say a call happened. Thank them for their time and show the easiest first step." },
  last: { top: "Whenever you are ready", brief: "The last email of this series: soft and respectful, no pressure. Do not say it is the last one. Leave the door open." },
};
const roleOf = (r) => (Object.prototype.hasOwnProperty.call(ROLES, r) ? r : "middle");

/** The small top line and the label on the picture: who it was made for. */
function pictureLabels(f, role) {
  const who = f.business || (f.firstName ? `${f.firstName} ji` : ""), kind = f.kind || f.ownKind;
  const top = who ? `For ${who}${f.city && who.length + f.city.length < 34 ? `, ${f.city}` : ""}` : kind ? `For your ${kind}` : ROLES[role].top;
  const label = `${f.service || "Amuwa"}${kind ? ` for your ${kind}` : f.service ? ": what you get" : " for your business"}`;
  return { top: LETTERS.test(top) ? top : ROLES[role].top, label: label.length <= 46 ? label : `${f.service || "Amuwa"}: what you get` };
}

/** The words used when the AI cannot write: true for everyone, about the service they need (null = no service: the all-services email). */
function standardWords(f, role) {
  if (!f.service) return null;
  const w = wordingFor(f.service);
  return { subject: subjectFor(f, role), headline: f.service.slice(0, 44), line: w.line, benefits: w.benefits };
}
function subjectFor(f, role) {
  const s = f.service && f.service.length <= 26 ? f.service : "";
  return { hello: s ? `${s}: aapke business mein kaise kaam aata hai` : "Amuwa aapke business ke liye kya kar sakta hai", middle: s ? `${s} se roz ka kaam kaise aasaan hota hai` : "Amuwa ki saari services ek jagah",
    after_call: "Aapke time ke liye shukriya", last: "Jab bhi aap tayyar hon, Amuwa yahin hai" }[role];
}

const MAX = { subject: 70, headline: 44, line: 70, benefit: 45 };
const SYSTEM = `You write one short email for one Indian small-business owner on behalf of Amuwa Corporation (tagline "We Help The World To Find You."), which helps small businesses get found and grow online. The email is one picture: your words are printed on it exactly as you write them, with a button under it that opens the Amuwa web app.

Accuracy comes first:
- Use only the facts given. Never invent or guess anything about the person or their business: no city, name, product, problem, history or number.
- Never say that we looked at, checked or visited their business. Speak of everyday situations as situations, not as facts about them.
- No digits at all. No prices, discounts, free offers, trials, guarantees, percentages, customer stories or urgency.

Language and voice: simple Hinglish (Hindi in English letters, mixed with common English words), the way a helpful person writes to a shop owner. Warm, clear, respectful. Never Devanagari letters, no emojis, no greeting. The service description is given in English: say it in your own Hinglish words. Never guess whether the reader is a man or a woman: use "aap" and neutral respectful forms ("dekhna chahenge?"), never "chahengi" or "sakti hain".

Return JSON only, no other text: {"subject":"...","headline":"...","line":"...","benefits":["...","...","..."]}
- subject: at most ${MAX.subject} characters, about their work, honest, no shouting capitals.
- headline: the big words on the picture, 3 to 7 short words, at most ${MAX.headline} characters.
- line: one line that says plainly what the service does for a business like theirs, at most ${MAX.line} characters.
- benefits: exactly 3, each at most ${MAX.benefit} characters, each a different concrete thing this service really does.
Headline, line and benefits use plain English letters and simple punctuation only.`;

function prompt(f, role, o = {}) {
  const w = f.service ? wordingFor(f.service) : null;
  const canName = f.business && f.business.length <= 28;
  return [
    o.guide ? `The team's writing guide, for the voice only (the rules above win):\n"""\n${tidy(o.guide, 4000)}\n"""` : "",
    `Facts:\nKind of business: ${[f.seller, f.kind].filter(Boolean).join(", ") || "not known (do not guess it)"}\nService they need: ${f.service || "not known"}`,
    canName ? "In the subject you may write {business} once: the app puts the name of their business there." : "Do not use any placeholder.",
    f.service ? `What the service does: ${w.line}. ${w.benefits.join(". ")}.` : "No single service is known. Write about Amuwa as a whole for this kind of business: being found online, answering customers quickly, and keeping in touch with them.",
    `What this email is for: ${ROLES[role].brief}`,
    o.earlier && o.earlier.length ? `Subjects and headlines this person already got (write something different): ${o.earlier.map((x) => `"${x}"`).join("; ")}` : "",
    o.problems && o.problems.length ? `Your last answer was refused for these reasons. Fix every one:\n${o.problems.map((p) => `- ${p}`).join("\n")}` : "",
  ].filter(Boolean).join("\n\n");
}

const BANNED = [
  [/₹|\brs\.?\s|\brupee|\brupay/i, "a price"], [/%|\bper ?cent\b|\bdiscount\b|\bcashback\b|\bmuft\b|\bfree\b|\btrial\b/i, "a free offer, trial or discount"],
  [/\bguarantee|\bpakka result|\bno\.? ?1\b|\bnumber one\b|\bbest in\b/i, "a guarantee or a claim we cannot prove"],
  [/\bonly today\b|\bsirf aaj\b|\blast chance\b|\bhurry\b|\bjaldi karein\b|\blimited (time|seats|offer)\b|\baakhri mauka\b/i, "false urgency"],
  [/https?:|www\.|\.(com|in|dev|org)\b/i, "a web address"], [/[{}<>]/, "a bracket"], [/[\u0900-\u097f]/, "Devanagari letters"], [/\p{Extended_Pictographic}/u, "an emoji"],
  [/\b(humne|hum ne|hamne|hamari team ne|we)\b[^.!?]{0,40}\b(dekha|dekhi|dekhe|check|checked|reviewed|visited|looked|audit)\b/i, "a claim that we looked at their business"],
  [/\b(chahengi|chahogi|dekhengi|karengi|payengi)\b|\baap\s+(?:\w+\s+){0,3}(?:sakti|karti|chahti)\s+hain\b/i, "a form that guesses the reader is a woman"],
  [/\b(call ke baad|call par baat|phone par baat (hui|ki)|our call|the call)\b/i, "a phone call that may not have happened"],
  [/\b(mumbai|pune|nagpur|thane|nashik|delhi|bangalore|bengaluru|hyderabad|chennai|kolkata|ahmedabad|surat|jaipur|indore|lucknow)\b/i, "a city"],
];
/** Tidies the AI's answer and lists every reason it may not be used (none = fine). */
function check(raw, f) {
  const t = (s) => String(s == null ? "" : s).replace(/\s+/g, " ").replace(/[–—]/g, "-").trim();
  const o = raw && typeof raw === "object" ? raw : {};
  const w = { subject: t(o.subject), headline: t(o.headline).replace(/\.$/, ""), line: t(o.line), benefits: (Array.isArray(o.benefits) ? o.benefits : []).map((b) => t(b).replace(/\.$/, "")) };
  const errs = [], len = (n, s, a, b) => { if (s.length < a || s.length > b) errs.push(`The ${n} must be ${a} to ${b} characters (it is ${s.length}).`); };
  // Their own business name may hold a number or a city, so the words are checked before it is put in.
  const bare = w.subject.replace("{business}", f.business ? "X" : "{business}");
  if (f.business) w.subject = w.subject.replace("{business}", f.business);
  len("subject", w.subject, 8, MAX.subject + 8); len("headline", w.headline, 5, MAX.headline); len("line", w.line, 10, MAX.line);
  if (w.benefits.length !== 3 || w.benefits.some((b) => b.length < 5 || b.length > MAX.benefit)) errs.push(`There must be exactly 3 benefits of 5 to ${MAX.benefit} characters.`);
  if (new Set(w.benefits.map((b) => b.toLowerCase())).size !== w.benefits.length) errs.push("Two benefits are the same.");
  for (const x of [w.headline, w.line, ...w.benefits]) if (x && !LETTERS.test(x)) errs.push(`"${x}" has a letter the picture cannot show.`);
  const all = [bare, w.headline, w.line, ...w.benefits].join("\n");
  for (const [re, what] of BANNED) if (re.test(all)) errs.push(`It contains ${what}.`);
  if (/\d/.test(all)) errs.push("It contains a number.");
  return { words: w, errs };
}

module.exports = { key, known, wordingFor, factsOf, ROLES, roleOf, pictureLabels, standardWords, subjectFor, SYSTEM, prompt, check, LETTERS, tidy };
