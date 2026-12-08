import { CFG, D, acceptsPhotos, live, usesChallenge } from "./config.js";
import { API } from "./api.js";
import { $, button, fmt, loadScript, node, toast } from "./dom.js";
import { validLocation, validateReport } from "./domain.js";
import { loadBarangays, lookupBarangay } from "./geo.js";
import { L, reportMap } from "./map.js";
import { queue } from "./queue.js";

const form = $("#f");
const target = live ? CFG.SUPABASE_URL + "|" + CFG.REPORT_MODE : "demo";
const entries = $("#queue-list");
let pinMarker;
let lastDetected;
let pinChange = 0;
let widget;
let widgetLoading;
let challenge;
let sending = false;
let activeStep = 1;
let photoPreview;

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
  if (!choices.length) return normalized.length >= 2 ? value.trim() : null;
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

async function setPin(lat, lng) {
  if (!validLocation(lat, lng)) {
    const manualEntry = Boolean($("#lat").value && $("#lng").value) &&
      Number($("#lat").value) === lat && Number($("#lng").value) === lng;
    setLocationError("Choose a location inside the Puerto Princesa reporting area.", manualEntry ? ["lat", "lng"] : []);
    return;
  }
  clearLocationError(true);
  const request = ++pinChange;
  $("#lat").value = lat.toFixed(6);
  $("#lng").value = lng.toFixed(6);
  if (pinMarker) pinMarker.setLatLng([lat, lng]);
  else pinMarker = L.marker([lat, lng], { alt: "Selected flood location" }).addTo(reportMap);
  reportMap.setView([lat, lng], Math.max(reportMap.getZoom(), 15), { animate: false });

  const field = $("#fb");
  const before = field.value;
  const geometry = await loadBarangays().catch(() => null);
  if (request !== pinChange) return;
  const detected = geometry ? lookupBarangay(geometry, lat, lng) : null;
  if (detected && field.value === before) field.value = detected;
  if (!detected && field.value === lastDetected) field.value = "";
  if (detected) clearBarangayError();
  $("#pin-status").textContent = detected ? "Boundary match: " + detected + ". You can change the barangay."
    : "Pin set. Choose the barangay manually if you know the location is within the city.";
  lastDetected = detected;
}

async function shrink(file) {
  if (!file) return null;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12_000_000) {
    throw new Error("Choose a JPEG, PNG, or WebP photo up to 12 MB.");
  }
  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    await image.decode().catch(() => { throw new Error("The selected image could not be opened."); });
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

function updateConnection() {
  $("#queue-connection").textContent = navigator.onLine
    ? (usesChallenge ? "Complete the security check to send a saved report." : "Saved reports retry while this app is open.")
    : "Offline. Reports can be saved on this device.";
}

async function ensureWidget() {
  if (!usesChallenge || widget != null || !navigator.onLine || widgetLoading) return;
  if (!CFG.TURNSTILE_SITE_KEY) {
    $("#challenge-msg").textContent = "Live submissions need a Turnstile site key.";
    return;
  }
  widgetLoading = true;
  try {
    await loadScript("https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit", () => Boolean(globalThis.turnstile));
    widget = globalThis.turnstile.render("#turnstile", {
      sitekey: CFG.TURNSTILE_SITE_KEY,
      action: "submit_report",
      callback: token => {
        challenge = { token, expires: Date.now() + 240_000 };
        $("#challenge-msg").textContent = "Security check complete.";
        void retryQueued();
      },
      "expired-callback": () => {
        challenge = null;
        $("#challenge-msg").textContent = "The security check expired. Complete it again.";
      },
      "error-callback": () => {
        challenge = null;
        $("#challenge-msg").textContent = "Security check unavailable. Reconnect or reload to try again.";
      }
    });
  } catch (error) {
    $("#challenge-msg").textContent = error.message;
  } finally {
    widgetLoading = false;
  }
}

function challengeToken() {
  return challenge && challenge.expires > Date.now() ? challenge.token : null;
}

async function renderQueue() {
  updateConnection();
  const pending = await queue.list(target);
  $("#queue-count").textContent = pending.length ? " (" + pending.length + ")" : "";
  $("#queue-panel").hidden = !pending.length && navigator.onLine;
  entries.replaceChildren(...pending.map(entry => {
    const item = node("li", null, "queue-item");
    item.append(node("span", entry.report.barangay + " · " + fmt(entry.enqueued)),
      node("small", entry.error || "Waiting to send"),
      button("Discard saved report", async () => {
        if (sending || !confirm("Discard this saved report from this device?")) return;
        try {
          await queue.remove(entry.id);
          await renderQueue();
        } catch (error) { toast(error.message); }
      }));
    return item;
  }));
  return pending;
}

let retryTimer;

async function deliver(entry) {
  if (!navigator.onLine || (usesChallenge && !challengeToken())) return false;
  const token = challengeToken();
  challenge = null;
  try {
    await API.add(entry.report, token);
    await queue.remove(entry.id);
    toast("Report sent. CDRRMO will review it.");
    return true;
  } catch (error) {
    if (error.code === "duplicate") {
      await queue.remove(entry.id);
      toast(error.message);
      return false;
    }
    const permanent = error.status >= 400 && error.status < 500 &&
      ![408, 425, 429].includes(error.status) && !["challenge_required", "challenge_invalid"].includes(error.code);
    const backoff = error.status === 429 ? Math.max(60, error.retryAfter || 0) * 1000 : 15_000;
    await queue.save({ ...entry, error: error.message, blocked: permanent, nextRetry: Date.now() + backoff });
    toast(error.message);
    return false;
  } finally {
    if (widget != null) globalThis.turnstile.reset(widget);
  }
}

async function retryQueued() {
  if (sending) return;
  sending = true;
  clearTimeout(retryTimer);
  try {
    const pending = await renderQueue();
    if (!navigator.onLine || (usesChallenge && ($("#v-report").hidden || !challengeToken()))) return;
    for (const entry of pending) {
      if (entry.blocked) continue;
      if (entry.nextRetry > Date.now()) {
        retryTimer = setTimeout(retryQueued, entry.nextRetry - Date.now());
        break;
      }
      if (!await deliver(entry) || usesChallenge) {
        retryTimer = setTimeout(retryQueued, 15_000);
        break;
      }
    }
    await renderQueue();
  } catch (error) {
    $("#queue-connection").textContent = error.message;
  } finally {
    sending = false;
  }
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
    person.setAttribute("d", "M24 5a4 4 0 1 0 0 .01M24 14v15m-8-9 8-6 8 6m-8 9-6 8m6-8 6 8");
    person.classList.add("depth-person");

    const y = { ankle: 38, knee: 32, waist: 25, chest: 15 }[key] ?? 38;
    const water = document.createElementNS("http://www.w3.org/2000/svg", "path");
    water.setAttribute("d", "M0 " + y + " Q12 " + (y - 2.5) + " 24 " + y + " T48 " + y + " L48 48 L0 48 Z");
    water.classList.add("depth-water", "depth-" + key);

    illustration.append(ruler, ground, person, water);
    label.append(input, illustration, node("span", name));
    return label;
  }));
}

function setStep(step, focus = true) {
  activeStep = step;
  for (const number of [1, 2, 3]) {
    $("#report-step-" + number).hidden = number !== step;
    const indicator = $('#report-steps li[data-step="' + number + '"]');
    if (number === step) indicator.setAttribute("aria-current", "step");
    else indicator.removeAttribute("aria-current");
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
}

function updateSummary() {
  const selectedDepth = $('#fd input[name="depth"]:checked');
  $("#summary-barangay").textContent = $("#fb").value.trim() || "—";
  $("#summary-location").textContent = $("#lat").value + ", " + $("#lng").value;
  $("#summary-depth").textContent = selectedDepth ? D[selectedDepth.value][0] : "—";
  $("#summary-note").textContent = $("#fn").value.trim() || "No note provided";
  $("#summary-photo-text").textContent = $("#fp").files[0] ? "Photo attached" : "No photo attached";
  $("#summary-photo").hidden = !photoPreview;
  if (photoPreview) $("#summary-photo").src = photoPreview;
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
  form.reset();
  form.querySelectorAll("[aria-invalid]").forEach(field => field.removeAttribute("aria-invalid"));
  $("#depth-error").hidden = true;
  $("#depth-error").textContent = "";
  $("#manual-coordinates").open = false;
  updateNoteCount();
  $("#note-count-announcement").textContent = "";
  revokePhotoPreview();
  pinChange++;
  if (pinMarker) reportMap.removeLayer(pinMarker);
  pinMarker = null;
  clearLocationError(true);
  clearBarangayError();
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
    const buffer = node("textarea", id, "copy-buffer");
    buffer.setAttribute("readonly", "");
    document.body.append(buffer);
    buffer.select();
    const copied = document.execCommand("copy");
    buffer.remove();
    if (!copied) {
      toast("Could not copy the reference ID. Try again in a secure browser tab.");
      return;
    }
  }
  toast("Reference ID copied.");
}

export async function showReport() {
  if (!form.hidden && activeStep === 1) reportMap.invalidateSize();
  if (activeStep === 3 && !form.hidden) await ensureWidget();
  await retryQueued();
}

export function initReport() {
  $("#challenge-box").hidden = !usesChallenge;
  $("#photo-row").hidden = !acceptsPhotos;
  renderDepthOptions();
  updateNoteCount();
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
      const latitude = $("#lat");
      const longitude = $("#lng");
      if (latitude.value && longitude.value && validLocation(latitude.valueAsNumber, longitude.valueAsNumber)) clearLocationError(true);
    };
  }
  $("#fb").oninput = clearBarangayError;
  $("#fb").onchange = () => {
    if (canonicalBarangay($("#fb").value)) validateBarangay();
  };
  $("#gps").onclick = () => navigator.geolocation
    ? navigator.geolocation.getCurrentPosition(location => void setPin(location.coords.latitude, location.coords.longitude),
      () => { $("#pin-status").textContent = "Location is unavailable. Use the map or enter coordinates."; },
      { enableHighAccuracy: true, timeout: 10000 })
    : ($("#pin-status").textContent = "This browser does not support geolocation.");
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
    if (!event.target.checked) return;
    $("#depth-error").textContent = "";
    $("#depth-error").hidden = true;
    $("#fd").removeAttribute("aria-invalid");
    $("#fd").querySelectorAll("input[aria-invalid]").forEach(field => field.removeAttribute("aria-invalid"));
  });
  $("#back-details").onclick = () => setStep(1);
  $("#back-review").onclick = () => setStep(2);
  $("#fn").oninput = () => updateNoteCount();
  $("#fn").onblur = () => updateNoteCount(true);
  $("#fp").onchange = () => {
    revokePhotoPreview();
    const file = $("#fp").files[0];
    if (!file) return;
    photoPreview = URL.createObjectURL(file);
  };
  $("#copy-report-reference").onclick = () => void copyReference();
  $("#report-another").onclick = () => {
    resetReport();
    form.hidden = false;
    $("#report-steps").hidden = false;
    $("#report-confirmation").hidden = true;
    setStep(1);
  };
  $("#report-back-map").onclick = () => { location.hash = "#map"; };
  form.onsubmit = async event => {
    event.preventDefault();
    if ($("#hp").value || sending) return;
    if (usesChallenge && navigator.onLine && !challengeToken()) {
      toast("Complete the security check before submitting.");
      return;
    }
    sending = true;
    $("#send-report").disabled = true;
    try {
      const data = validateReport({
        barangay: $("#fb").value, lat: $("#lat").valueAsNumber, lng: $("#lng").valueAsNumber,
        depth: $('#fd input[name="depth"]:checked')?.value ?? "", note: $("#fn").value
      });
      const id = crypto.randomUUID();
      const entry = {
        id, target, enqueued: Date.now(),
        report: { ...data, id, photo: acceptsPhotos ? await shrink($("#fp").files[0]) : null }
      };
      if ((await queue.list(target)).length >= 10) throw new Error("Send or discard a saved report before adding another.");
      await queue.save(entry);
      const online = navigator.onLine;
      const sent = await deliver(entry);
      if (!online) toast("Saved on this device. Your report is waiting to send.");
      resetReport();
      await renderQueue();
      if (sent) updateConfirmation(id);
      else setStep(1);
    } catch (error) {
      toast(error.message);
    } finally {
      sending = false;
      $("#send-report").disabled = false;
      if (navigator.onLine) {
        clearTimeout(retryTimer);
        retryTimer = setTimeout(retryQueued, 15000);
      }
    }
  };
  $("#retry-queue").onclick = async () => {
    if (usesChallenge && activeStep !== 3) setStep(3);
    await ensureWidget();
    await retryQueued();
  };
  window.addEventListener("online", () => {
    if (!$("#v-report").hidden) void showReport();
    else void retryQueued();
  });
  window.addEventListener("offline", () => void retryQueued());
  void retryQueued();
}
