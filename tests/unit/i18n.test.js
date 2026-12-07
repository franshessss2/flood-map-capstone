import assert from "node:assert/strict";
import test from "node:test";
import { FILIPINO, translate } from "../../js/i18n.js";

test("Filipino UI copy has a value and matching interpolation keys", () => {
  assert.ok(Object.keys(FILIPINO).length >= 200);
  for (const [english, filipino] of Object.entries(FILIPINO)) {
    assert.ok(filipino.trim(), `Missing Filipino copy for: ${english}`);
    const keys = value => [...value.matchAll(/\{([a-zA-Z][\w]*)\}/g)].map(match => match[1]).sort();
    assert.deepEqual(keys(filipino), keys(english), `Interpolation keys differ for: ${english}`);
  }
});

test("translation helper covers fixed and changing UI text and keeps English fallback", () => {
  assert.equal(translate("Verified flood reports", "fil"), "Mga beripikadong ulat ng baha");
  assert.equal(translate("On this page: 4 pending reports on this page; oldest is 2 minutes old.", "fil"),
    "Sa pahinang ito: 4 nakabinbing ulat; 2 minuto na ang pinakamatanda.");
  assert.equal(translate("13–25 of 31", "fil"), "13–25 sa 31");
  assert.equal(translate("Filipino", "en"), "Filipino");
  assert.equal(translate("A user supplied report note", "fil"), "A user supplied report note");
});
