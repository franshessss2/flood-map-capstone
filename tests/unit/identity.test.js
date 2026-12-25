import assert from "node:assert/strict";
import test from "node:test";
import { CFG } from "../../js/config.js";
import { initIdentity, portalIdentity } from "../../js/identity.js";

function fakeElement() {
  const classes = new Set();
  return {
    children: [],
    hidden: false,
    textContent: "",
    classList: {
      toggle(name, enabled) {
        if (enabled) classes.add(name);
        else classes.delete(name);
      }
    },
    append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children = children; }
  };
}

function fakeIdentityDocument() {
  const elements = new Map([
    "#portal-status", "#organization-name", "#site-seal", "#footer-contact", "#footer-contact-empty",
    "#accessibility-contact", "#accessibility-contact-empty", "#last-updated", "#accessibility-reviewed"
  ].map(selector => [selector, fakeElement()]));
  return {
    elements,
    document: {
      createElement: () => fakeElement(),
      querySelector: selector => elements.get(selector) ?? null
    }
  };
}

test("default shared-service identity cannot show official contact details or emergency claims", () => {
  const settings = portalIdentity(CFG, "https://preview.example");
  assert.equal(settings.official, false);
  assert.equal(settings.label, "Community flood reporting system. Not an emergency dispatch or official warning channel.");
  assert.equal(settings.sealUrl, "");
  assert.equal(settings.hotline, null);
  assert.deepEqual(settings.contacts, []);
});

test("configured official identity accepts only safe local seals and usable contacts", () => {
  const settings = portalIdentity({
    ...CFG,
    OFFICIAL_PORTAL: true,
    ORG_NAME: " Test Office ",
    SEAL_URL: "./icons/icon-192.png",
    EMERGENCY_HOTLINE: "+63 (900) 123-4567",
    CDRRMO_CONTACT: {
      phone: "+63 (900) 123-4567",
      email: "help@example.invalid",
      website: "https://example.invalid/contact"
    }
  }, "https://preview.example");
  assert.equal(settings.label, "Official reporting portal");
  assert.equal(settings.organization, "Test Office");
  assert.equal(settings.sealUrl, "https://preview.example/icons/icon-192.png");
  assert.equal(settings.hotline.href, "tel:+639001234567");
  assert.deepEqual(settings.contacts.map(([label]) => label), ["Phone", "Email", "Website"]);
});

test("a cross-origin seal, unsafe website and malformed hotline are ignored", () => {
  const settings = portalIdentity({
    ...CFG,
    OFFICIAL_PORTAL: true,
    SEAL_URL: "https://outside.example/seal.svg",
    EMERGENCY_HOTLINE: "call me now",
    CDRRMO_CONTACT: { phone: "", email: "", website: "javascript:alert(1)" }
  }, "https://preview.example");
  assert.equal(settings.sealUrl, "");
  assert.equal(settings.hotline, null);
  assert.deepEqual(settings.contacts, []);
});

test("email contact URI delimiters are encoded instead of becoming mailto parameters", () => {
  const settings = portalIdentity({
    ...CFG,
    OFFICIAL_PORTAL: true,
    CDRRMO_CONTACT: { phone: "", email: "help?bcc=attacker@example.invalid", website: "" }
  }, "https://preview.example");

  assert.equal(settings.contacts[0]?.[1].href, "mailto:help%3Fbcc%3Dattacker@example.invalid");
});

test("configured contact lists replace their hidden empty-state copy", () => {
  const originalDocument = globalThis.document;
  const originalOfficial = CFG.OFFICIAL_PORTAL;
  const originalContact = CFG.CDRRMO_CONTACT;
  const { document, elements } = fakeIdentityDocument();
  try {
    globalThis.document = document;
    CFG.OFFICIAL_PORTAL = true;
    CFG.CDRRMO_CONTACT = { phone: "", email: "help@example.invalid", website: "" };
    initIdentity();

    for (const prefix of ["#footer-contact", "#accessibility-contact"]) {
      assert.equal(elements.get(prefix).hidden, false);
      assert.equal(elements.get(prefix + "-empty").hidden, true);
      assert.equal(elements.get(prefix).children.length, 1);
    }
  } finally {
    CFG.OFFICIAL_PORTAL = originalOfficial;
    CFG.CDRRMO_CONTACT = originalContact;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});
