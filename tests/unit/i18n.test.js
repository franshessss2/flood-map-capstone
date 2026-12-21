import assert from "node:assert/strict";
import test from "node:test";
import { D } from "../../js/config.js";
import { FILIPINO, depthLabel, translate } from "../../js/i18n.js";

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
  assert.equal(translate("Reports and advisories come from the live CDRRMO service, not this device.", "fil"),
    "Ang mga ulat at abiso ay nagmumula sa live na serbisyo ng CDRRMO, hindi sa device na ito.");
  assert.equal(translate("Map data is available.", "fil"), "Handa na ang datos ng mapa.");
  assert.equal(translate("Loading latest map data…", "fil"), "Nilo-load ang pinakabagong datos ng mapa…");
  assert.equal(translate("Filters", "fil"), "Mga filter");
  assert.equal(translate("Depth markers show reported water depth, not PAGASA warning levels.", "fil"),
    "Ang mga marker ng lalim ay nagpapakita ng iniulat na lalim ng tubig, hindi antas ng babala ng PAGASA.");
  assert.equal(translate("Do not enter or wade through floodwater to measure it. Select the closest depth you can safely observe; the illustrated bands are adult body references only.", "fil"),
    "Huwag pumasok o lumusong sa tubig-baha para sukatin ito. Piliin ang pinakamalapit na lalim na ligtas mong nakikita; gabay lamang ang mga ilustradong antas batay sa katawan ng nasa hustong gulang.");
  assert.equal(translate("Only take a photo from a safe place. JPEG, PNG, or WebP up to 12 MB and 16 megapixels. Resized in your browser to a stripped JPEG under 500 KB—avoid capturing faces or plates.", "fil"),
    "Kumuha lamang ng larawan mula sa ligtas na lugar. JPEG, PNG, o WebP na hanggang 12 MB at 16 megapixel. Pinapaliit ito ng browser sa JPEG na mas mababa sa 500 KB at inaalis ang metadata—iwasang makuhanan ang mga mukha o plaka.");
  assert.equal(translate("Share where flooding is happening and how deep the water is. CDRRMO reviewers check every report before choosing whether an approximate location appears on the public map.", "fil"),
    "Ibahagi kung saan may baha at gaano ito kalalim. Sinusuri ng mga tagasuri ng CDRRMO ang bawat ulat bago piliin kung lalabas ang tinatayang lokasyon sa pampublikong mapa.");
  assert.equal(translate("Help reviewers by placing an accurate pin, choosing the closest depth you can safely observe, and adding a landmark or road condition when it is safe to do so.", "fil"),
    "Tulungan ang mga tagasuri sa pamamagitan ng tumpak na pin, pagpili ng pinakamalapit na lalim na ligtas mong nakikita, at pagdaragdag ng palatandaan o kondisyon ng kalsada kung ligtas itong gawin.");
  assert.equal(translate("Map data fetched at 8 Dec 2026, 6:00 PM.", "fil"),
    "Nakuha ang data ng mapa noong 8 Dec 2026, 6:00 PM.");
  assert.equal(translate("Reports in this map area fetched at {date}.", "fil", { date: "8 Dec 2026, 6:00 PM" }),
    "Nakuha ang mga ulat sa bahaging ito ng mapa noong 8 Dec 2026, 6:00 PM.");
  assert.equal(translate("Updating reports in this map area…", "fil"),
    "Ina-update ang mga ulat sa bahaging ito ng mapa…");
  assert.equal(translate("On this page: 4 pending reports on this page; oldest is 2 minutes old.", "fil"),
    "Sa pahinang ito: 4 nakabinbing ulat; 2 minuto na ang pinakamatanda.");
  assert.equal(translate("13–25 of 31", "fil"), "13–25 sa 31");
  assert.equal(translate("Verified reports (all time)", "fil"), "Mga beripikadong ulat (lahat ng panahon)");
  assert.equal(translate("Choose a photo no larger than 16 megapixels.", "fil"),
    "Pumili ng larawang hindi lalampas sa 16 megapixel.");
  assert.equal(translate("Report details changed while the photo was processing. Review and submit again.", "fil"),
    "Nagbago ang detalye ng ulat habang pinoproseso ang larawan. Suriin at isumite itong muli.");
  assert.equal(translate("Use at least 12 characters for your new password.", "fil"),
    "Gumamit ng hindi bababa sa 12 character para sa bagong password.");
  assert.equal(translate("Use at least {count} characters for your new password.", "fil", { count: 12 }),
    "Gumamit ng hindi bababa sa 12 character para sa bagong password.");
  assert.equal(translate("Publish a redacted note", "fil"), "Ipakita ang tinanggalang tala");
  assert.equal(translate("Choose whether to publish, redact, or withhold the resident note.", "fil"),
    "Piliin kung ilalathala, tatanggalan ng detalye, o itatago ang tala ng residente.");
  assert.equal(translate("Filipino", "en"), "Filipino");
  assert.equal(translate("A user supplied report note", "fil"), "A user supplied report note");
});

test("depthLabel localizes every supported flood severity while keeping stored values intact", () => {
  const rows = Object.keys(D).map(depth => ({ barangay: "San Manuel", depth }));
  const expectedFil = {
    ankle: "Bukong-bukong",
    knee: "Tuhod",
    waist: "Baywang",
    chest: "Dibdib o mas mataas"
  };
  for (const row of rows) {
    assert.equal(depthLabel(row.depth, "fil"), expectedFil[row.depth]);
    assert.equal(depthLabel(row.depth, "en"), D[row.depth][0]);
    assert.equal(depthLabel(row.depth, "fil"), expectedFil[row.depth]);
  }
  assert.equal(depthLabel("unknown", "fil"), "Bukong-bukong");
  assert.deepEqual(rows.map(row => row.depth), ["ankle", "knee", "waist", "chest"]);
});

test("every resident and reviewer message raised in code has Filipino copy", async () => {
  const { readFile } = await import("node:fs/promises");
  const root = new URL("../../", import.meta.url);
  const files = ["js/app.js", "js/map.js", "js/report.js", "js/domain.js", "js/home.js", "js/api.js"];
  const sources = await Promise.all(files.map(file => readFile(new URL(file, root), "utf8")));

  const messages = new Set();
  for (const source of sources) {
    for (const match of source.matchAll(/(?:toast|setLocationError|setMapDataStatus|new Error|new RequestError)\(\s*"([^"]{12,180})"/g)) {
      // A message that ends mid-sentence is a prefix completed at runtime; its full
      // template lives in the dictionary instead.
      if (!match[1].endsWith(" ")) messages.add(match[1]);
    }
  }

  assert.ok(messages.size >= 25, "expected to find the raised messages");
  for (const message of messages) {
    assert.notEqual(translate(message, "fil"), message, `Missing Filipino copy for: ${message}`);
  }
});
