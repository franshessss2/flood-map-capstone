import { CFG, D, acceptsPhotos, usesChallenge } from "./config.js";
import { API } from "./api.js";
import { $, node, toast } from "./dom.js";
import { validLocation, validateReport } from "./domain.js";
import { loadBarangays, lookupBarangay } from "./geo.js";
import { isSourceImageWithinLimit, sourceImageDimensions } from "./photo.js";
import { L, reportMap } from "./map.js";
import {
  clearPublicResume,
  clearReportDraft,
  readPublicResume,
  readReportDraft,
  rememberPublicRoute,
  saveReportDraft
} from "./session-state.js";

const form = $("#f");
let pinMarker;
let lastDetected;
let pinChange = 0;
// Location permission can resolve long after a resident has placed a manual pin.
// Keep its result from replacing the newer, deliberate location choice.
let locationSelection = 0;
let widget;
let widgetLoading;
let challenge;
let sending = false;
let activeStep = 1;
let photoPreview;
let photoSelection = 0;

function localPhotoUrl(value) {
  if (typeof value !== "string" || !value.startsWith("blob:")) return null;
  try {
    const url = new URL(value);
    return url.protocol === "blob:" && url.origin === globalThis.location?.origin ? url.href : null;
  } catch {
    return null;
  }
}
// Keep an attempted report's UUID in memory and with the session draft, so a
// reload during an unclear network failure reuses the same submission ID.
// The ID is cleared whenever the payload changes (invalidateReportRetry) and
// never outlives the tab session: the draft lives in sessionStorage only.
let reportRequestId;
let reportVersion = 0;
let draftHydrated = false;
let draftVisible = false;
let draftRestored = false;

function createRequestId() {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === "function") return cryptoApi.randomUUID();
  if (typeof cryptoApi?.getRandomValues !== "function") {
    throw new Error("Report security could not start. Reload the page and try again.");
  }
  // randomUUID() is missing from older Android WebViews, but getRandomValues() is
  // available there. Keep the same RFC 4122 v4 shape for the server UUID contract.
  const bytes = new Uint8Array(16);
  cryptoApi.getRandomValues(bytes);
  bytes[6] = bytes[6] & 0x0f | 0x40;
  bytes[8] = bytes[8] & 0x3f | 0x80;
  const hex = Array.from(bytes, byte => {
    const value = byte.toString(16);
    return (byte < 16 ? "0" : "") + value;
  }).join("");
  return hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-" + hex.slice(12, 16) + "-" +
    hex.slice(16, 20) + "-" + hex.slice(20);
}

function invalidateReportRetry() {
  reportVersion++;
  reportRequestId = null;
  clearStoredRequestId();
}

function clearStoredRequestId() {
  const draft = readReportDraft();
  if (draft?.requestId) saveReportDraft({ ...draft, requestId: "" });
}

function reportDraftHasFields() {
  return Boolean($("#lat").value || $("#lng").value || $("#fb").value.trim() ||
    $('#fd input[name="depth"]:checked') || $("#fn").value);
}

function updateDraftPanel() {
  const panel = $("#report-draft-panel");
  const message = $("#report-draft-message");
  const photoMessage = $("#photo-draft-note");
  if (!panel) return;
  panel.hidden = !draftVisible;
  if (message) {
    message.textContent = draftRestored
      ? "Your unfinished report was restored for this browser tab. Location, barangay, depth, notes, and the current step are kept only until this tab session ends."
      : "Your unfinished report is kept only in this browser tab until you submit or clear it.";
  }
  if (photoMessage) photoMessage.hidden = !draftRestored;
}

function persistReportDraft() {
  if (!draftHydrated) return;
  if (!reportDraftHasFields()) {
    clearReportDraft();
    clearPublicResume();
    draftVisible = false;
    draftRestored = false;
    updateDraftPanel();
    return;
  }
  saveReportDraft({
    step: activeStep,
    lat: $("#lat").value,
    lng: $("#lng").value,
    barangay: $("#fb").value,
    depth: $('#fd input[name="depth"]:checked')?.value ?? "",
    note: $("#fn").value,
    requestId: reportRequestId ?? ""
  });
  draftVisible = true;
  updateDraftPanel();
  rememberPublicRoute("report", activeStep);
}

function restoreReportDraft() {
  const draft = readReportDraft();
  draftHydrated = true;
  if (!draft) {
    const resume = readPublicResume();
    updateDraftPanel();
    if (resume?.route === "report") setStep(resume.reportStep, false);
    return;
  }
  draftVisible = true;
  draftRestored = true;
  $("#lat").value = draft.lat;
  $("#lng").value = draft.lng;
  $("#fb").value = draft.barangay;
  $("#fn").value = draft.note;
  reportRequestId = draft.requestId || null;
  const depth = Array.from(document.querySelectorAll('#fd input[name="depth"]')).find(input => input.value === draft.depth);
  if (depth) depth.checked = true;
  updateNoteCount();
  updateDraftPanel();
  if (validLocation(Number(draft.lat), Number(draft.lng))) {
    void setPin(Number(draft.lat), Number(draft.lng), { restoring: true });
  }
  setStep(draft.step, false);
}

function clearDraftAndStartFresh() {
  resetReport();
  setStep(1);
  persistReportDraft();
}

function clearLocationError(clearMessage = false) {
  $("#pin").removeAttribute("aria-invalid");
  for (const id of ["lat", "lng"]) $("#" + id).removeAttribute("aria-invalid");
  if (clearMessage) $("#pin-status").textContent = "";
}

function clearBarangayError() {
  const field = $("#fb");
  field.setCustomValidity("");
  field.removeAttribute("aria-invalid");
  $("#barangay-error").textContent = "";
  $("#barangay-error").hidden = true;
}

function canonicalBarangay(value) {
  const normalized = value.trim().toLocaleLowerCase("en-PH");
  const choices = Array.from($("#bl").options);
  return choices.find(option => option.value.toLocaleLowerCase("en-PH") === normalized)?.value ?? null;
}

function validateBarangay() {
  const field = $("#fb");
  const match = canonicalBarangay(field.value);
  if (match) {
    field.value = match;
    clearBarangayError();
    return true;
  }
  const message = "Choose a barangay from the city boundary list. Check the spelling or return to the location step.";
  field.setCustomValidity(message);
  field.setAttribute("aria-invalid", "true");
  $("#barangay-error").textContent = message;
  $("#barangay-error").hidden = false;
  return false;
}

function setLocationError(message, invalidFields = []) {
  $("#pin-status").textContent = message;
  $("#pin").setAttribute("aria-invalid", "true");
  for (const id of ["lat", "lng"]) {
    const field = $("#" + id);
    if (invalidFields.includes(id)) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
  }
}

async function setPin(lat, lng, { restoring = false } = {}) {
  locationSelection++;
  if (!validLocation(lat, lng)) {
    const manualEntry = Boolean($("#lat").value && $("#lng").value) &&
      Number($("#lat").value) === lat && Number($("#lng").value) === lng;
    setLocationError("Choose a location inside the Puerto Princesa reporting area.", manualEntry ? ["lat", "lng"] : []);
    return;
  }
  clearLocationError(true);
  // Redrawing a restored pin is not a resident edit, so the retry ID must survive.
  if (!restoring) invalidateReportRetry();
  const request = ++pinChange;
  $("#lat").value = lat.toFixed(6);
  $("#lng").value = lng.toFixed(6);
  persistReportDraft();
  if (pinMarker) pinMarker.setLatLng([lat, lng]);
  else pinMarker = L.marker([lat, lng], { alt: "Selected flood location" }).addTo(reportMap);
  reportMap.setView([lat, lng], Math.max(reportMap.getZoom(), 15), { animate: false });

  const field = $("#fb");
  const before = field.value;
  const wasAutoDetected = before === lastDetected;
  const geometry = await loadBarangays().catch(() => null);
  if (request !== pinChange) return;
  const detected = geometry ? lookupBarangay(geometry, lat, lng) : null;
  // Only replace or clear a value that the boundary lookup supplied. A resident's
  // manual barangay selection remains authoritative even if a later pin has no match.
  if (detected && field.value === before && (!before || wasAutoDetected)) {
    field.value = detected;
    lastDetected = detected;
  } else if (!detected && field.value === lastDetected) {
    field.value = "";
    lastDetected = null;
  }
  if (detected) clearBarangayError();
  $("#pin-status").textContent = detected ? "Boundary match: " + detected + ". You can change the barangay."
    : "Pin set. Choose the barangay manually if you know the location is within the city.";
  persistReportDraft();
}

function readFileBytes(file) {
  if (typeof file?.arrayBuffer === "function") {
    return file.arrayBuffer().then(buffer => new Uint8Array(buffer));
  }
  // Blob.arrayBuffer() arrived after the oldest Android WebView versions supported by
  // the wrapper. FileReader is the older equivalent and keeps the image-bomb preflight
  // ahead of any browser decode or preview.
  if (typeof globalThis.FileReader !== "function") {
    return Promise.reject(new Error("The selected image could not be opened."));
  }
  return new Promise((resolve, reject) => {
    const reader = new globalThis.FileReader();
    const finish = () => {
      reader.onload = null;
      reader.onerror = null;
      reader.onabort = null;
    };
    reader.onload = () => {
      const result = reader.result;
      finish();
      if (!result || typeof result.byteLength !== "number") {
        reject(new Error("The selected image could not be opened."));
        return;
      }
      resolve(new Uint8Array(result));
    };
    reader.onerror = reader.onabort = () => {
      finish();
      reject(new Error("The selected image could not be opened."));
    };
    reader.readAsArrayBuffer(file);
  });
}

async function inspectPhotoSource(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12_000_000) {
    throw new Error("Choose a JPEG, PNG, or WebP photo up to 12 MB.");
  }
  // A small compressed file can still expand to an enormous pixel buffer. Inspect its
  // header before assigning it to an image element or asking the browser to decode it.
  const sourceDimensions = sourceImageDimensions(await readFileBytes(file));
  if (!sourceDimensions) throw new Error("The selected image could not be opened.");
  if (!isSourceImageWithinLimit(sourceDimensions)) {
    throw new Error("Choose a photo no larger than 16 megapixels.");
  }
  return sourceDimensions;
}

async function decodeImage(image, source) {
  if (typeof image.decode === "function") {
    image.src = source;
    await image.decode().catch(() => { throw new Error("The selected image could not be opened."); });
    return;
  }
  // Android 8 is still the wrapper's minimum platform. Its unupdated WebView can lack
  // Image.decode(), so preserve photo reporting with the older load/error contract.
  await new Promise((resolve, reject) => {
    const clearHandlers = () => { image.onload = null; image.onerror = null; };
    image.onload = () => { clearHandlers(); resolve(); };
    image.onerror = () => {
      clearHandlers();
      reject(new Error("The selected image could not be opened."));
    };
    image.src = source;
  });
}

async function shrink(file) {
  if (!file) return null;
  await inspectPhotoSource(file);
  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    await decodeImage(image, source);
    // Headers are only a fast preflight. Re-check the decoded image because formats may
    // carry a later frame with different dimensions.
    if (!isSourceImageWithinLimit({ width: image.width, height: image.height })) {
      throw new Error("Choose a photo no larger than 16 megapixels.");
    }
    const scale = Math.min(1, 800 / Math.max(image.width, image.height));
    const canvas = node("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d", { alpha: false });
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL("image/jpeg", .72);
    if (Math.floor((photo.length - "data:image/jpeg;base64,".length) * .75) > CFG.MAX_PHOTO_BYTES) {
      throw new Error("The processed JPEG is too large. Try another photo.");
    }
    return photo;
  } finally {
    URL.revokeObjectURL(source);
  }
}

function intakeUnavailableMessage() {
  return "Secure reporting is temporarily unavailable. Please try again later.";
}

const publishedReportOrigin = new URL(CFG.PASSWORD_RESET_REDIRECT_URL).origin;
// Browser tests explicitly opt into the seeded widget path. A real preview must not be
// treated as valid merely because the third-party script created a partial global.
const seededChallengeWidget = globalThis.__PPFM_TURNSTILE_TEST__ === true && Boolean(globalThis.turnstile);
const turnstileApiUrl = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let turnstileApiPromise;

function challengeOriginApproved() {
  return globalThis.location?.origin === publishedReportOrigin;
}

function challengeCanRunHere() {
  // An explicitly seeded widget is allowed only for automated tests; it never grants
  // server access because the Edge Function still verifies the token independently. The
  // real production widget remains restricted to the approved Pages origin.
  return challengeOriginApproved() || seededChallengeWidget;
}

function setChallengeMessage(message, showOriginLink = false) {
  $("#challenge-msg").textContent = message;
  const originLink = $("#challenge-origin-link");
  if (originLink) originLink.hidden = !showOriginLink;
}

function challengeUnavailableMessage() {
  if (!challengeOriginApproved()) {
    return "Secure reporting is available on the published site. This preview address cannot complete the security check.";
  }
  return "Security check unavailable. Reconnect or reload to try again.";
}

function waitForTurnstileRender() {
  // A complete widget seeded by an automated test is already past its load boundary.
  if (seededChallengeWidget && typeof globalThis.turnstile?.render === "function") {
    return Promise.resolve(globalThis.turnstile);
  }
  if (turnstileApiPromise) return turnstileApiPromise;
  turnstileApiPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    // This script is appended only when the resident reaches the review step. Explicitly
    // clear async/defer before assigning src so direct render follows the element's onload
    // boundary; ready() is not used because Cloudflare rejects it with async/defer races.
    script.async = false;
    script.defer = false;
    script.src = turnstileApiUrl;
    let loaded = false;
    let settled = false;
    let timeoutTimer;
    let pollTimer;
    const cleanup = () => {
      settled = true;
      clearTimeout(timeoutTimer);
      clearTimeout(pollTimer);
      script.onload = null;
      script.onerror = null;
    };
    const fail = () => {
      if (settled) return;
      cleanup();
      script.remove();
      turnstileApiPromise = null;
      reject(new Error(challengeUnavailableMessage()));
    };
    const check = () => {
      if (settled || !loaded) return;
      if (typeof globalThis.turnstile?.render === "function") {
        cleanup();
        resolve(globalThis.turnstile);
        return;
      }
      pollTimer = setTimeout(check, 25);
    };
    script.onload = () => {
      loaded = true;
      check();
    };
    script.onerror = fail;
    timeoutTimer = setTimeout(fail, 15_000);
    document.head.append(script);
  });
  return turnstileApiPromise;
}

async function ensureWidget(force = false) {
  // A forced call is the resident asking for the check (or reconnecting), so it is not
  // dropped just because an earlier attempt is still loading.
  if (!usesChallenge) return;
  if (!force && (widgetLoading || !navigator.onLine)) return;
  if (widget != null) {
    // A widget that failed or expired while the device was offline is reset rather than
    // rendered a second time beside the first. Resetting also invalidates the previous
    // callback token; otherwise a reconnect could leave a stale token looking usable.
    if (force) {
      challenge = null;
      globalThis.turnstile?.reset?.(widget);
    }
    return;
  }
  if (!challengeCanRunHere()) {
    setChallengeMessage(challengeUnavailableMessage(), true);
    return;
  }
  if (!CFG.TURNSTILE_SITE_KEY) {
    setChallengeMessage(intakeUnavailableMessage());
    return;
  }
  widgetLoading = true;
  try {
    // The loader appends the API only for this report and waits for its element onload
    // boundary plus render method rather than calling ready(). The short poll covers a
    // partial global exposed just before the third-party script attaches its methods.
    const api = await waitForTurnstileRender();
    // A concurrent attempt may have rendered the widget while this one waited.
    if (widget != null) return;
    widget = api.render("#turnstile", {
      sitekey: CFG.TURNSTILE_SITE_KEY,
      action: "submit_report",
      callback: token => {
        challenge = { token, expires: Date.now() + 240_000 };
        setChallengeMessage("Security check complete.");
      },
      "expired-callback": () => {
        challenge = null;
        setChallengeMessage("The security check expired. Complete it again.");
      },
      "error-callback": error => {
        console.warn("PPFM Turnstile challenge error", error);
        challenge = null;
        setChallengeMessage(challengeUnavailableMessage(), !challengeOriginApproved());
      }
    });
  } catch (error) {
    console.warn("PPFM Turnstile failed to initialize", error);
    setChallengeMessage(challengeUnavailableMessage(), !challengeOriginApproved());
  } finally {
    widgetLoading = false;
  }
}

function challengeToken() {
  return challenge && challenge.expires > Date.now() ? challenge.token : null;
}

function syncDepthChoiceState() {
  $("#fd").querySelectorAll(".depth-choice").forEach(label => {
    label.classList.toggle("is-selected", Boolean(label.querySelector("input:checked")));
  });
}

function renderDepthOptions() {
  const fieldset = $("#fd");
  const legend = node("legend", "Water depth");
  fieldset.replaceChildren(legend, ...Object.entries(D).map(([key, [name]], index) => {
    const label = node("label", null, "depth-choice");
    const input = node("input");
    input.type = "radio";
    input.name = "depth";
    input.value = key;
    input.required = index === 0;
    const illustration = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    illustration.setAttribute("viewBox", "0 0 48 48");
    illustration.setAttribute("aria-hidden", "true");
    illustration.setAttribute("focusable", "false");
    illustration.classList.add("depth-graphic");

    const ruler = document.createElementNS("http://www.w3.org/2000/svg", "path");
    ruler.setAttribute("d", "M4 14h3 M4 25h3 M4 32h3 M4 38h3 M4 10v34");
    ruler.classList.add("depth-ruler");

    const ground = document.createElementNS("http://www.w3.org/2000/svg", "line");
    ground.setAttribute("x1", "2");
    ground.setAttribute("y1", "46");
    ground.setAttribute("x2", "46");
    ground.setAttribute("y2", "46");
    ground.classList.add("depth-ground");

    const person = document.createElementNS("http://www.w3.org/2000/svg", "path");
    // Begin the torso at the bottom of the head so the adult reference is a
    // connected silhouette at compact phone sizes, rather than a floating head.
    person.setAttribute("d", "M24 5a4 4 0 1 0 0 .01M24 9v20m-8-9 8-6 8 6m-8 9-6 8m6-8 6 8");
    person.classList.add("depth-person");

    const y = { ankle: 38, knee: 32, waist: 25, chest: 15 }[key] ?? 38;
    const water = document.createElementNS("http://www.w3.org/2000/svg", "path");
    water.setAttribute("d", "M0 " + y + " Q12 " + (y - 2.5) + " 24 " + y + " T48 " + y + " L48 48 L0 48 Z");
    water.classList.add("depth-water", "depth-" + key);

    illustration.append(ruler, ground, person, water);
    label.append(input, illustration, node("span", name));
    return label;
  }));
  syncDepthChoiceState();
}

function setStep(step, focus = true) {
  activeStep = step;
  for (const number of [1, 2, 3]) {
    $("#report-step-" + number).hidden = number !== step;
    const indicator = $('#report-steps li[data-step="' + number + '"]');
    if (number === step) indicator.setAttribute("aria-current", "step");
    else indicator.removeAttribute("aria-current");
    indicator.classList.toggle("is-complete", number < step);
  }
  if (step === 1) reportMap.invalidateSize();
  if (step === 3) {
    updateSummary();
    if (focus) void ensureWidget();
  }
  if (focus) {
    const heading = $("#report-step-" + step + " h3");
    heading.focus();
  }
  persistReportDraft();
}

export function getActiveReportStep() {
  return activeStep;
}

function updateSummary() {
  const selectedDepth = $('#fd input[name="depth"]:checked');
  $("#summary-barangay").textContent = $("#fb").value.trim() || "—";
  $("#summary-location").textContent = $("#lat").value + ", " + $("#lng").value;
  $("#summary-depth").textContent = selectedDepth ? D[selectedDepth.value][0] : "—";
  $("#summary-note").textContent = $("#fn").value.trim() || "No note provided";
  $("#summary-photo-text").textContent = $("#fp").files[0] ? "Photo attached" : "No photo attached";
  const safePreview = localPhotoUrl(photoPreview);
  $("#summary-photo").hidden = !safePreview;
  if (safePreview) $("#summary-photo").src = safePreview;
  else $("#summary-photo").removeAttribute("src");
}

function updateNoteCount(announce = false) {
  const count = $("#fn").value.length;
  $("#note-count").textContent = count + " of 500 characters";
  if (announce) $("#note-count-announcement").textContent = count + " of 500 characters used.";
}

function revokePhotoPreview() {
  if (photoPreview?.startsWith("blob:")) URL.revokeObjectURL(photoPreview);
  photoPreview = null;
  $("#summary-photo").removeAttribute("src");
  $("#summary-photo").hidden = true;
}

function resetReport() {
  invalidateReportRetry();
  photoSelection++;
  form.reset();
  form.querySelectorAll("[aria-invalid]").forEach(field => field.removeAttribute("aria-invalid"));
  $("#depth-error").hidden = true;
  $("#depth-error").textContent = "";
  $("#manual-coordinates").open = false;
  updateNoteCount();
  $("#note-count-announcement").textContent = "";
  revokePhotoPreview();
  pinChange++;
  locationSelection++;
  lastDetected = null;
  if (pinMarker) reportMap.removeLayer(pinMarker);
  pinMarker = null;
  clearLocationError(true);
  clearBarangayError();
  clearReportDraft();
  clearPublicResume();
  draftVisible = false;
  draftRestored = false;
  updateDraftPanel();
}

function validateLocationStep() {
  const latitude = $("#lat");
  const longitude = $("#lng");
  clearLocationError(true);
  if (!latitude.value || !longitude.value) {
    $("#manual-coordinates").open = true;
    const first = latitude.value ? longitude : latitude;
    setLocationError("Choose a location on the map or enter latitude and longitude.",
      [latitude.value ? "lng" : "lat", longitude.value ? "lat" : "lng"].filter((id, index, ids) => ids.indexOf(id) === index));
    first.reportValidity();
    first.focus();
    return false;
  }
  if (!validLocation(latitude.valueAsNumber, longitude.valueAsNumber)) {
    setLocationError("Choose a location inside the Puerto Princesa reporting area.", ["lat", "lng"]);
    $("#pin-status").focus();
    return false;
  }
  return true;
}

function updateConfirmation(id) {
  $("#report-reference").textContent = id.slice(0, 8).toUpperCase();
  $("#report-reference").dataset.fullId = id;
  form.hidden = true;
  $("#report-steps").hidden = true;
  $("#report-confirmation").hidden = false;
  $("#confirmation-title").focus();
}

async function copyReference() {
  const id = $("#report-reference").dataset.fullId;
  if (!id) return;
  try {
    await navigator.clipboard.writeText(id);
  } catch {
    // Older WebViews need execCommand. Selecting its temporary textarea moves focus, so
    // restore the copy trigger before raising the toast; its Dismiss action can then
    // return keyboard users to the button they activated.
    const trigger = document.activeElement;
    const buffer = node("textarea", id, "copy-buffer");
    buffer.setAttribute("readonly", "");
    document.body.append(buffer);
    buffer.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      // Keep the initialized false result when copying is unavailable.
    } finally {
      buffer.remove();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    }
    if (!copied) {
      toast("Could not copy the reference ID. Try again in a secure browser tab.");
      return;
    }
  }
  toast("Reference ID copied.");
}

export function cancelReportLocation() {
  // A report draft may remain available after navigation, but device-location and boundary
  // lookups belong to the visit that started them. Do not let a late prior-visit result
  // alter a form after the resident has left and returned.
  locationSelection++;
  pinChange++;
}

export async function showReport() {
  if (!form.hidden && activeStep === 1) reportMap.invalidateSize();
  if (activeStep === 3 && !form.hidden) await ensureWidget();
}

export function initReport() {
  $("#challenge-box").hidden = !usesChallenge;
  // The challenge widget is skipped while the device has no connection, and a script that
  // fails to load leaves the review step without one. Retry when the connection returns so
  // the resident is never stranded on a step whose only remaining control is a security
  // check that is not on the page. The retry is forced and delayed: it runs after the
  // browser has settled its own online state, and pressing send forces it again below.
  window.addEventListener("online", () => {
    setTimeout(() => {
      // The report step can remain selected while its route is hidden. Do not reset or
      // render the security widget into a view the resident has already left.
      if (!$("#v-report").hidden && !$("#report-step-3").hidden) void ensureWidget(true);
    }, 250);
  });
  $("#photo-row").hidden = !acceptsPhotos;
  renderDepthOptions();
  updateNoteCount();
  restoreReportDraft();
  $("#clear-report-draft").onclick = clearDraftAndStartFresh;
  reportMap.on("click", event => void setPin(event.latlng.lat, event.latlng.lng));
  $("#map-center").onclick = () => {
    const center = reportMap.getCenter();
    void setPin(center.lat, center.lng);
  };
  for (const field of [$("#lat"), $("#lng")]) {
    field.onchange = () => {
      if ($("#lat").value && $("#lng").value) void setPin($("#lat").valueAsNumber, $("#lng").valueAsNumber);
    };
    field.oninput = () => {
      invalidateReportRetry();
      const latitude = $("#lat");
      const longitude = $("#lng");
      if (latitude.value && longitude.value && validLocation(latitude.valueAsNumber, longitude.valueAsNumber)) clearLocationError(true);
      persistReportDraft();
    };
  }
  $("#fb").oninput = () => {
    // Datalist selection and typed text are resident choices, not lookup output.
    lastDetected = null;
    invalidateReportRetry();
    clearBarangayError();
    persistReportDraft();
  };
  $("#fb").onchange = () => {
    if (canonicalBarangay($("#fb").value)) validateBarangay();
    persistReportDraft();
  };
  $("#gps").onclick = () => {
    if (!navigator.geolocation) {
      $("#pin-status").textContent = "This browser does not support geolocation.";
      return;
    }
    const selection = ++locationSelection;
    navigator.geolocation.getCurrentPosition(location => {
      if (selection !== locationSelection || $("#v-report").hidden) return;
      void setPin(location.coords.latitude, location.coords.longitude);
    }, () => {
      if (selection === locationSelection && !$("#v-report").hidden) {
        $("#pin-status").textContent = "Location is unavailable. Use the map or enter coordinates.";
      }
    }, { enableHighAccuracy: true, timeout: 10000 });
  };
  $("#next-location").onclick = () => {
    if (validateLocationStep()) setStep(2);
  };
  $("#next-review").onclick = () => {
    const barangay = $("#fb");
    if (!validateBarangay() || !barangay.reportValidity()) {
      barangay.focus();
      return;
    }
    const firstDepth = $('#fd input[name="depth"]');
    if (!$('#fd input[name="depth"]:checked')) {
      $("#depth-error").textContent = "Choose a water depth before continuing.";
      $("#depth-error").hidden = false;
      $("#fd").setAttribute("aria-invalid", "true");
      firstDepth.reportValidity();
      return;
    }
    setStep(3);
  };
  $("#fd").addEventListener("input", event => {
    syncDepthChoiceState();
    if (!event.target.checked) return;
    invalidateReportRetry();
    persistReportDraft();
    $("#depth-error").textContent = "";
    $("#depth-error").hidden = true;
    $("#fd").removeAttribute("aria-invalid");
    $("#fd").querySelectorAll("input[aria-invalid]").forEach(field => field.removeAttribute("aria-invalid"));
  });
  $("#back-details").onclick = () => setStep(1);
  $("#back-review").onclick = () => setStep(2);
  $("#fn").oninput = () => {
    invalidateReportRetry();
    updateNoteCount();
    persistReportDraft();
  };
  $("#fn").onblur = () => updateNoteCount(true);
  $("#fp").onchange = async () => {
    invalidateReportRetry();
    persistReportDraft();
    revokePhotoPreview();
    const selection = ++photoSelection;
    const file = $("#fp").files[0];
    if (!file) return;
    try {
      // Do not turn an arbitrary selected file into a preview before its compact
      // header passes the same source-image limits used by submission processing.
      await inspectPhotoSource(file);
      if (selection !== photoSelection) return;
      photoPreview = URL.createObjectURL(file);
      if (activeStep === 3 && !form.hidden) updateSummary();
    } catch (error) {
      if (selection !== photoSelection) return;
      $("#fp").value = "";
      // Validation can finish after someone has moved to the review step. Refresh the
      // existing summary so it cannot continue to claim that a rejected file is attached.
      if (activeStep === 3 && !form.hidden) updateSummary();
      // A delayed file read can finish after the resident has left the report view. Keep
      // the hidden form corrected, but do not announce its old error over the new view.
      if (!$("#v-report").hidden) toast(error.message);
    }
  };
  $("#copy-report-reference").onclick = () => void copyReference();
  $("#report-another").onclick = () => {
    resetReport();
    form.hidden = false;
    $("#report-steps").hidden = false;
    $("#report-confirmation").hidden = true;
    setStep(1);
  };
  $("#report-back-map").onclick = () => { location.replace("./map"); };
  form.onsubmit = async event => {
    event.preventDefault();
    if ($("#hp").value || sending) return;
    if (!navigator.onLine) {
      toast("Connect to submit a report. Your unfinished fields stay only in this browser tab until you submit or clear them.");
      return;
    }
    if (usesChallenge && !challengeToken()) {
      // A resident who reached this step offline has no widget to complete; ask for one now
      // that they are trying to send.
      if (CFG.TURNSTILE_SITE_KEY) void ensureWidget(true);
      toast(CFG.TURNSTILE_SITE_KEY ? "Complete the security check before submitting." : intakeUnavailableMessage());
      return;
    }
    sending = true;
    $("#send-report").disabled = true;
    try {
      const version = reportVersion;
      const data = validateReport({
        barangay: $("#fb").value, lat: $("#lat").valueAsNumber, lng: $("#lng").valueAsNumber,
        depth: $('#fd input[name="depth"]:checked')?.value ?? "", note: $("#fn").value
      });
      const photo = acceptsPhotos ? await shrink($("#fp").files[0]) : null;
      if (version !== reportVersion) {
        throw new Error("Report details changed while the photo was processing. Review and submit again.");
      }
      // The Edge Function recognizes this UUID and matching payload as an idempotent
      // replay, which covers an ambiguous network failure after a server-side commit.
      const id = reportRequestId ??= createRequestId();
      persistReportDraft();
      await API.add({ ...data, id, photo }, challengeToken());
      challenge = null;
      if (widget != null) globalThis.turnstile.reset(widget);
      clearPublicResume();
      resetReport();
      updateConfirmation(id);
    } catch (error) {
      challenge = null;
      globalThis.turnstile?.reset?.(widget);
      toast(error.message);
    } finally {
      sending = false;
      $("#send-report").disabled = false;
    }
  };
}
