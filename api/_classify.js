// How a reply is read: the word rules of the main app (clear yes, clear no, Stop, automated shop reply, anything else = unclear),
// and in this demo also "More", "Check" and "I want ..." typed by hand (owner, 26 Dec).
const word = (alts) => `(^|[^a-z0-9])(${alts})([^a-z0-9]|$)`;
const P = {
  automated: "(thank you|thanks|thankyou) (so much |very much )?for (contacting|connecting|reaching out|your message|messaging|getting in touch|writing|showing interest|visiting|your interest|your enquiry|your inquiry)"
    + "|(we will|we shall|we'll|our team will|our team shall|our executive will|our representative will) (get back|reply|respond|contact you|connect with you|call you|reach out)"
    + "|auto[- ]?(reply|response|responder)|automated (message|reply|response)|automatic (reply|response)|this is an automated"
    + "|we are (currently |right now |presently )?(closed|unavailable|away|out of office)|out of office|our (working|business|office) hours",
  link: "(https?://|www\\.)",
  optOut: word("stop|unsubscribe"),
  buttonRefusal: "^(no|nope|nahi|nahin|no thanks|no thank you|not interested|nahi chahiye|not interested thanks)$",
  typedRefusal: "^(i am |im |i m |i'm )?(not interested|no thanks|no thank you|nahi chahiye|mujhe nahi chahiye|mujhe interest nahi hai|interested nahi hu|interested nahi hoon)([^a-z0-9].*)?$",
  buttonPositive: "^(yes|yes please|interested|i am interested|register now|know more|more info|call me)$",
  positiveText: word("yes|yess|haan|haan ji|interested|tell me more|send details|send me details|share details|details|more info|information|price|pricing|cost|charges|rate|rates|how much|kitna|demo|call me|please call|services|service|plans|plan|chahiye"),
  typedInterest: "^(more|check|check now|(i |we )?(want|need) (a |an |the |your |my )?(new )?(website|web site|app|aiqr|ai qr|qr|qr code|crm|ai crm|ads|meta ads|video|ai video|whatsapp api|whatsapp|chatbot|automation|appointo|webtara|this|it|this service))( please| pls)?$",
  interestOther: word("yes|yess|haan|haan ji|tell me more|send details|send me details|share details|details|more info|information|price|pricing|cost|charges|rate|rates|how much|kitna|demo|call me|please call|services|service|plans|plan"),
  negation: word("not|no|nahi|nahin|nope|don't|dont|never|cant|can't|cannot|isn't|isnt|won't|wont|wrong"),
};
const has = (re, s) => new RegExp(re).test(s);
const norm = (m) => String(m == null ? "" : m).toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

// Answers the page understands: yes, no, stop, automated, unclear.
function classifyReply(message, isButton) {
  const t = norm(message);
  if (!t) return "unclear";
  if (has(P.automated, t) || (has(P.link, t) && (t.match(/\*/g) || []).length >= 3)) return "automated";
  if (has(P.optOut, t)) return "stop";
  if (isButton && has(P.buttonRefusal, t)) return "no";
  if (t.length <= 50 && !String(message).includes("?") && !has(P.interestOther, t) && has(P.typedRefusal, t)) return "no";
  // owner, 24 Dec: any button the lead taps (Check now, Know more, Register now, ...) means interested; only No / Stop buttons are different
  if (isButton) return "yes";
  if (t.length <= 60 && !has(P.link, t) && !has(P.negation, t) && (has(P.positiveText, t) || has(P.typedInterest, t))) return "yes";
  return "unclear";
}
module.exports = { classifyReply };
