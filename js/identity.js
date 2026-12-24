import { CFG } from "./config.js";
import { $, node } from "./dom.js";

function textValue(value) {
  return typeof value === "string" ? value.trim() : "";
}

function dialValue(value) {
  const label = textValue(value);
  const dial = label.replace(/[^\d+]/g, "");
  return /^\+?\d{7,15}$/.test(dial) ? { label, href: "tel:" + dial } : null;
}

function emailValue(value) {
  const label = textValue(value);
  if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/.test(label)) {
    return null;
  }
  // Keep the recipient separator but percent-encode URI delimiters in the local part.
  // Otherwise a configured value containing "?bcc=" or "#" could change the mailto URI.
  return { label, href: "mailto:" + encodeURIComponent(label).replace(/%40/g, "@") };
}

function webValue(value) {
  const label = textValue(value);
  try {
    const url = new URL(label);
    return url.protocol === "https:" && !url.username && !url.password
      ? { label, href: url.href }
      : null;
  } catch { return null; }
}

function sealValue(value, official, origin) {
  if (!official || !textValue(value)) return "";
  try {
    const url = new URL(value, origin);
    return url.origin === origin && ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch { return ""; }
}

export function portalIdentity(config = CFG, origin = globalThis.location?.origin ?? "https://localhost") {
  const official = config.OFFICIAL_PORTAL === true;
  const contact = config.CDRRMO_CONTACT ?? {};
  const updated = /^\d{4}-\d{2}-\d{2}$/.test(config.APP_UPDATED ?? "")
    ? config.APP_UPDATED
    : "";
  return {
    official,
    label: official ? "Official reporting portal" : "Community flood reporting system. Not an emergency dispatch or official warning channel.",
    organization: textValue(config.ORG_NAME),
    sealUrl: sealValue(config.SEAL_URL, official, origin),
    hotline: dialValue(config.EMERGENCY_HOTLINE),
    contacts: [
      ["Phone", dialValue(contact.phone)],
      ["Email", emailValue(contact.email)],
      ["Website", webValue(contact.website)]
    ].filter(([, value]) => value),
    updated
  };
}

function appendContacts(list, contacts) {
  list.replaceChildren(...contacts.map(([label, value]) => {
    const item = node("li");
    const link = node("a", label + ": " + value.label);
    link.href = value.href;
    if (value.href.startsWith("https:")) link.rel = "noopener noreferrer";
    item.append(link);
    return item;
  }));
  // Both contact lists start hidden in the static shell. Make configured, validated
  // contacts available rather than leaving the fallback copy as the only visible text.
  list.hidden = contacts.length === 0;
}

let emergencyDismissed = false;

function showEmergency(hotline) {
  const strip = $("#emergency-bar");
  if (!hotline || emergencyDismissed) return;
  const link = node("a", hotline.label);
  link.href = hotline.href;
  strip.replaceChildren(
    node("strong", "Life-threatening flooding?"),
    document.createTextNode(" Call "),
    link,
    document.createTextNode(" now. This site is not monitored in real time."),
    $("#emergency-dismiss")
  );
  strip.hidden = false;
  $("#emergency-dismiss").onclick = () => {
    emergencyDismissed = true;
    strip.hidden = true;
  };
}

export function initIdentity() {
  const settings = portalIdentity();
  const portalLabel = $("#portal-status");
  portalLabel.textContent = settings.label;
  portalLabel.classList.toggle("official-label", settings.official);

  const organization = $("#organization-name");
  if (settings.organization) {
    organization.textContent = settings.organization;
    organization.hidden = false;
  }
  const seal = $("#site-seal");
  const identity = $(".identity");
  identity?.classList.toggle("has-site-seal", Boolean(settings.sealUrl));
  if (settings.sealUrl) {
    seal.src = settings.sealUrl;
    seal.alt = "Seal of the City Government of Puerto Princesa";
    seal.hidden = false;
  }
  showEmergency(settings.hotline);

  appendContacts($("#footer-contact"), settings.contacts);
  $("#footer-contact-empty").hidden = settings.contacts.length > 0;
  appendContacts($("#accessibility-contact"), settings.contacts);
  $("#accessibility-contact-empty").hidden = settings.contacts.length > 0;
  const updated = settings.updated
    ? new Intl.DateTimeFormat("en-PH", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(settings.updated + "T00:00:00Z"))
    : "Date not configured";
  $("#accessibility-reviewed").textContent = "Last content review: " + updated + ". Manual assistive technology review is pending.";
}
