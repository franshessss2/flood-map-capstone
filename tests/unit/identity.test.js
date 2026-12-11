import assert from "node:assert/strict";
import test from "node:test";
import { CFG } from "../../js/config.js";
import { portalIdentity } from "../../js/identity.js";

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
