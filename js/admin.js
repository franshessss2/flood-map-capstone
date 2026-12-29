import { API } from "./api.js";
import { resetAdvisoryEditor, showAdvisoryEditor } from "./advisories.js";
import { live, REVIEWER_PASSWORD_MIN_LENGTH } from "./config.js";
import { $, button, dd, finallyPromise, fmt, node, options, toast } from "./dom.js";
import { csvCell, dateBoundary } from "./domain.js";
import { barangayNames } from "./map.js";
import { rain } from "./stats.js";

const PAGE = 25;
const MAX_EXPORT_ROWS = 10_000;
const statusNames = ["pending", "verified", "rejected"];
let authed = false;
let passwordRecovery = false;
let focusSignIn = false;
let rows = [];
let page = 0;
let count = 0;
let selected = null;
const checked = new Set();
let viewVersion = 0;
let detailVersion = 0;
let unread = 0;
let signOutInFlight = false;
let disconnect;
let notificationTimer;
let photoUrl;
let busy = false;
let reviewIds = [];
let bulkRequest = null;
let verificationRequest = null;
let deleteReportRequest = null;
let dialogTrigger = null;
let photoTrigger = null;
let mfaPrompt = null;
let sessionVersion = 0;
let adminViewVersion = 0;

function currentSession(version) {
  return authed && version === sessionVersion;
}

function adminIsVisible() {
  return !$("#v-admin").hidden;
}

function filters() {
  const from = dateBoundary($("#filter-from").value);
  const to = dateBoundary($("#filter-to").value, true);
  if (from && to && from >= to) throw new Error("The end date must be on or after the start date.");
  return { status: $("#filter-status").value, barangay: $("#filter-barangay").value, from, to };
}

function selectionControls() {
  const eligible = rows.filter(row => row.status === "pending");
  $("#all-reports").disabled = eligible.length === 0;
  $("#all-reports").checked = eligible.length > 0 && eligible.every(row => checked.has(row.id));
  $("#all-reports").indeterminate = checked.size > 0 && !$("#all-reports").checked;
  $("#bulk-verify").disabled = $("#bulk-reject").disabled = !checked.size || busy;
  $("#selection-count").textContent = checked.size + " selected";
}

function focusReviewResult(trigger) {
  if (!adminIsVisible()) return;
  if (trigger instanceof HTMLElement && trigger.isConnected) {
    trigger.focus();
    return;
  }
  // A completed review rerenders the row and removes its Verify or Reject button.
  // Keep keyboard focus in the refreshed details instead of leaving it on the document.
  const heading = $("#dt h3");
  if (heading instanceof HTMLElement && heading.isConnected) {
    heading.focus();
    return;
  }
  $("#filter-status").focus();
}

function statusTag(value) {
  const tag = node("span", value, "tag " + (statusNames.includes(value) ? value : ""));
  const symbol = node("span", { pending: "◷", verified: "✓", rejected: "×" }[value] ?? "•", "status-mark");
  symbol.setAttribute("aria-hidden", "true");
  tag.prepend(symbol);
  return tag;
}

function pendingAge(createdAt) {
  const elapsed = Date.now() - Date.parse(createdAt);
  if (!Number.isFinite(elapsed) || elapsed < 60_000) return "under a minute";
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 60) return minutes + (minutes === 1 ? " minute" : " minutes");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + (hours === 1 ? " hour" : " hours");
  const days = Math.floor(hours / 24);
  return days + (days === 1 ? " day" : " days");
}

function updateQueueSummary() {
  const pending = rows.filter(row => row.status === "pending");
  const oldest = pending.reduce((value, row) => !value || Date.parse(row.created_at) < Date.parse(value.created_at) ? row : value, null);
  const message = pending.length
    ? pending.length + " pending " + (pending.length === 1 ? "report" : "reports") + " on this page; oldest is " + pendingAge(oldest.created_at) + " old."
    : "No pending reports on this page.";
  $("#queue-summary").textContent = "On this page: " + message;
}

function renderRows() {
  const body = $("#tb");
  body.replaceChildren(...rows.map(row => {
    const item = node("tr", null, row.id === selected ? "sel" : null);
    item.dataset.id = row.id;
    const checkboxCell = node("td");
    const check = node("input");
    check.type = "checkbox";
    check.disabled = row.status !== "pending";
    check.checked = checked.has(row.id);
    check.setAttribute("aria-label", "Select report in " + row.barangay);
    check.onchange = () => {
      if (check.checked) checked.add(row.id);
      else checked.delete(row.id);
      selectionControls();
    };
    checkboxCell.append(check);
    const place = node("td");
    place.append(node("span", "Barangay", "mobile-cell-label visually-hidden"));
    const placeButton = button(row.barangay, () => {
      selected = row.id;
      body.querySelector(".sel")?.classList.remove("sel");
      item.classList.add("sel");
      void showDetails(row, true);
    }, "row-link");
    placeButton.dataset.noTranslate = "";
    place.append(placeButton);
    const depth = node("td");
    depth.append(node("span", "Depth", "mobile-cell-label visually-hidden"), dd(row.depth)[0]);
    const time = node("td");
    time.append(node("span", "Time (Manila)", "mobile-cell-label visually-hidden"), fmt(row.created_at));
    const status = node("td");
    status.append(node("span", "Status", "mobile-cell-label visually-hidden"), statusTag(row.status));
    item.append(checkboxCell, place, depth, time, status);
    return item;
  }));
  if (!rows.length) {
    const empty = node("tr");
    const cell = node("td", "No reports match these filters.");
    cell.colSpan = 5;
    empty.append(cell);
    body.append(empty);
  }
  selectionControls();
}

function revokePhoto() {
  if ($("#photo-dialog")?.open) {
    photoTrigger = null;
    $("#photo-dialog").close();
  }
  if (photoUrl?.startsWith("blob:")) URL.revokeObjectURL(photoUrl);
  photoUrl = null;
}

function openPhoto(trigger) {
  if (!photoUrl) return;
  photoTrigger = trigger;
  $("#photo-large").src = photoUrl;
  $("#photo-dialog").showModal();
  $("#photo-close").focus();
}

function openDeleteReport(row, trigger = document.activeElement) {
  if (!row || busy) return;
  deleteReportRequest = { row, trigger };
  $("#delete-report-copy").textContent =
    "You are about to permanently delete the " + row.status + " report from Brgy. " + row.barangay + ".";
  $("#delete-report-reason").value = "";
  $("#delete-report-confirmation").value = "";
  $("#delete-report-dialog").showModal();
  $("#delete-report-reason").focus();
}

async function loadPossibleDuplicates(row, version, panel) {
  let candidates;
  try {
    candidates = await API.possibleDuplicates(row.id);
  } catch {
    return;
  }
  if (version !== detailVersion || !panel.isConnected) return;
  const section = node("div", null, "possible-duplicates");
  section.append(node("h4", "Possible duplicates"));
  if (!candidates.length) {
    section.append(node("p", "No recent reports nearby at the same depth.", "muted"));
    panel.append(section);
    return;
  }
  const list = node("ul");
  for (const candidate of candidates) {
    const item = node("li");
    const label = candidate.barangay + " · " + dd(candidate.depth)[0] + " · " + fmt(candidate.created_at)
      + " · " + candidate.status + " · ~" + candidate.distance_m + " m"
      + (candidate.same_cell ? " · same cell" : "");
    item.append(node("span", label));
    item.append(button("Open", () => {
      selected = candidate.id;
      void showDetails(candidate, true);
    }));
    item.append(button("Reject as duplicate", () => rejectWithReason([row.id], document.activeElement,
      "Duplicate of " + candidate.barangay + " report " + candidate.id.slice(0, 8) + " nearby at same depth")));
    list.append(item);
  }
  section.append(list);
  panel.append(section);
}

async function showDetails(row, focus = false) {
  const version = ++detailVersion;
  const panel = $("#dt");
  revokePhoto();
  if (!row) {
    panel.replaceChildren(node("p", "Select a report to review its location, photo, and notes.", "muted"));
    return;
  }
  const heading = node("h3", "Brgy. " + row.barangay);
  heading.dataset.noTranslate = "";
  heading.tabIndex = -1;
  const meta = node("p", dd(row.depth)[0] + " · " + fmt(row.created_at));
  const location = node("p", Number(row.lat).toFixed(6) + ", " + Number(row.lng).toFixed(6), "muted");
  const photo = node("img");
  photo.alt = "Resident-submitted flood photo";
  photo.hidden = true;
  const photoPreview = button("Open photo preview", () => openPhoto(photoPreview), "photo-preview");
  photoPreview.setAttribute("aria-label", "Open larger flood photo preview");
  photoPreview.hidden = true;
  photoPreview.replaceChildren(photo);
  const note = node("p", row.note, "notice-body");
  note.dataset.noTranslate = "";
  panel.replaceChildren(heading, meta, location, photoPreview, note);
  if (row.status === "pending") {
    const actions = node("div", null, "bar detail-actions");
    actions.append(button("Verify", () => openVerification([row.id], { row, trigger: document.activeElement }), "p"),
      button("Reject", () => rejectWithReason([row.id])),
      button("Delete report permanently", () => openDeleteReport(row), "danger-action"));
    panel.append(actions);
    void loadPossibleDuplicates(row, version, panel);
  } else {
    const audit = node("dl", null, "audit");
    for (const [label, value] of [["Status", row.status], ["Reviewed", fmt(row.reviewed_at)],
      ["Reviewer", row.reviewed_by ?? "Unavailable for this record"],
      ["Public release", fmt(row.publication_updated_at)],
      ["Release reviewer", row.publication_updated_by ?? "Unavailable for this record"],
      ["Reject reason", row.reject_reason],
      ["Public location", row.location_visibility === "approximate" ? "Approximate map location" : "Withheld"],
      ["Public photo", row.photo_visibility === "public" ? "Published" : "Withheld"],
      ["Public note", row.note_visibility === "original" ? "Published original" : row.note_visibility === "redacted" ? "Published redaction" : "Withheld"]]) {
      if (value) audit.append(node("dt", label), node("dd", value));
    }
    panel.append(audit);
    const actions = node("div", null, "bar detail-actions");
    if (row.status === "verified") {
      actions.append(button("Change public release", () => openVerification([row.id], {
        mode: "publication", row, trigger: document.activeElement
      })));
    }
    actions.append(button("Delete report permanently", () => openDeleteReport(row), "danger-action"));
    panel.append(actions);
  }
  if (focus) heading.focus();
  try {
    const url = await API.photo(row, true);
    if (!url) {
      // A photo that was downloaded but failed the type/size check must not look
      // like a report with no photo at all; moderators need to know inspection failed.
      if (version === detailVersion && row.photo_path) panel.append(node("small", "Photo unavailable.", "muted"));
      return;
    }
    if (version !== detailVersion) { if (url.startsWith("blob:")) URL.revokeObjectURL(url); return; }
    photoUrl = url;
    photo.src = url;
    photo.hidden = false;
    photoPreview.hidden = false;
  } catch {
    if (version === detailVersion && row.photo_path) panel.append(node("small", "Photo unavailable.", "muted"));
  }
}

async function loadPage() {
  const session = sessionVersion;
  const version = ++viewVersion;
  const query = filters();
  const result = await API.listAdmin(query, page * PAGE, PAGE);
  if (version !== viewVersion || !currentSession(session)) return;
  count = result.count ?? 0;
  if (page > 0 && page * PAGE >= count) {
    page = Math.max(0, Math.ceil(count / PAGE) - 1);
    await loadPage();
    return;
  }
  rows = result.rows;
  updateQueueSummary();
  const eligible = new Set(rows.filter(row => row.status === "pending").map(row => row.id));
  for (const id of checked) if (!eligible.has(id)) checked.delete(id);
  renderRows();
  $("#page-info").textContent = count ? (page * PAGE + 1) + "–" + (page * PAGE + rows.length) + " of " + count : "0 reports";
  $("#previous-page").disabled = page === 0;
  $("#next-page").disabled = (page + 1) * PAGE >= count;
  const detail = rows.find(row => row.id === selected);
  if (!detail) selected = null;
  if (detail) await showDetails(detail);
  else void showDetails(null);
}

async function counts() {
  const session = sessionVersion;
  const view = adminViewVersion;
  const values = await API.adminCounts();
  if (currentSession(session) && view === adminViewVersion && adminIsVisible()) {
    values.forEach((value, index) => { $("#a" + (index + 1)).textContent = value ?? "—"; });
  }
  return values;
}

function updatePage() {
  const session = sessionVersion;
  const view = adminViewVersion;
  return loadPage().catch(error => {
    if (currentSession(session) && view === adminViewVersion) toast(error.message);
  });
}

async function review(ids, status, reason = null, publication = null) {
  if (!ids.length || busy) return;
  const session = sessionVersion;
  const view = adminViewVersion;
  busy = true;
  selectionControls();
  try {
    const changed = await API.review(ids, status, reason, publication);
    if (!currentSession(session) || view !== adminViewVersion || !adminIsVisible()) return;
    checked.clear();
    toast(changed ? changed + (changed === 1 ? " report " : " reports ") + status + "." : "The selected reports were already reviewed.");
    await Promise.all([loadPage(), counts()]);
  } catch (error) {
    if (currentSession(session) && view === adminViewVersion && adminIsVisible()) toast(error.message);
  } finally {
    if (session === sessionVersion && view === adminViewVersion) {
      busy = false;
      if (adminIsVisible()) selectionControls();
    }
  }
}

function rowsFor(ids) {
  const wanted = new Set(ids);
  return rows.filter(row => wanted.has(row.id));
}

function updatePublicationControlState(hasPhoto, hasNote, canRedact) {
  const location = $("#verify-location").value;
  const photo = $("#verify-photo");
  const note = $("#verify-note");
  const redactionOption = note.querySelector('option[value="redacted"]');
  const canPublishPhoto = hasPhoto && location === "approximate";

  photo.disabled = !canPublishPhoto;
  if (!canPublishPhoto) photo.checked = false;
  $("#verify-photo-help").textContent = !hasPhoto
    ? "This selection has no attached photo. Any photo remains private."
    : location !== "approximate"
      ? "Photos stay private unless an approximate map location is also released."
      : "Photos remain private unless this is selected. Check for faces, plates, addresses, and other identifying details first.";

  note.disabled = !hasNote;
  redactionOption.disabled = !hasNote || !canRedact;
  if (!hasNote) note.value = "withheld";
  else if (!canRedact && note.value === "redacted") note.value = "withheld";
  const showRedaction = hasNote && canRedact && note.value === "redacted";
  const redaction = $("#verify-note-redaction");
  redaction.disabled = !showRedaction;
  $("#verify-note-redaction-row").hidden = !showRedaction;
  if (!showRedaction) redaction.value = "";
  $("#verify-note-help").textContent = !hasNote
    ? "This selection has no resident note. Any public note remains withheld."
    : !canRedact
      ? "For a bulk review, withhold notes or publish their original text. Redact one report at a time."
      : "Notes stay private unless you explicitly publish the original text or enter a redacted public version.";
}

function openVerification(ids, { mode = "review", row = null, trigger = document.activeElement } = {}) {
  if (!ids.length || busy) return;
  verificationRequest = { ids, mode, trigger };
  const selectedRows = row ? [row] : rowsFor(ids);
  const hasPhoto = selectedRows.some(item => item.photo_path);
  const hasNote = selectedRows.some(item => typeof item.note === "string" && item.note.trim());
  const canRedact = ids.length === 1;
  const isPublicationChange = mode === "publication";
  $("#verify-title").textContent = isPublicationChange ? "Change public release" : "Verify reports";
  $("#verify-copy").textContent = isPublicationChange
    ? "Choose what the public can see for this verified report."
    : "Before verification, choose what the public can see for " + ids.length + (ids.length === 1 ? " report." : " reports.");
  $("#verify-location").value = isPublicationChange ? (row?.location_visibility ?? "withheld") : "";
  $("#verify-photo").checked = isPublicationChange && row?.photo_visibility === "public";
  $("#verify-note").value = hasNote
    ? isPublicationChange ? (row?.note_visibility ?? "withheld") : ""
    : "withheld";
  $("#verify-note-redaction").value = isPublicationChange && row?.note_visibility === "redacted"
    ? row.public_note ?? "" : "";
  const syncControls = () => updatePublicationControlState(hasPhoto, hasNote, canRedact);
  $("#verify-location").onchange = syncControls;
  $("#verify-note").onchange = syncControls;
  syncControls();
  $("#verify-confirm").textContent = isPublicationChange ? "Save public release" : "Verify with these settings";
  $("#verify-dialog").showModal();
  $("#verify-location").focus();
}

async function submitVerification() {
  const request = verificationRequest;
  const session = sessionVersion;
  const view = adminViewVersion;
  const location = $("#verify-location").value;
  const noteSelect = $("#verify-note");
  const note = noteSelect.disabled ? "withheld" : noteSelect.value;
  if (!request || !location) {
    toast("Choose whether to publish an approximate location or withhold it.");
    $("#verify-location").focus();
    return;
  }
  if (!note) {
    toast("Choose whether to publish, redact, or withhold the resident note.");
    noteSelect.focus();
    return;
  }
  const publicNote = note === "redacted" ? $("#verify-note-redaction").value.trim() : null;
  if (note === "redacted" && (publicNote.length < 1 || publicNote.length > 500)) {
    toast("Enter a redacted public note of 1 to 500 characters.");
    $("#verify-note-redaction").focus();
    return;
  }
  const publication = {
    location,
    photo: $("#verify-photo").checked ? "public" : "withheld",
    note,
    publicNote
  };
  $("#verify-dialog").close("confirm");
  busy = true;
  selectionControls();
  try {
    const changed = request.mode === "publication"
      ? await API.setPublication(request.ids, publication)
      : await API.review(request.ids, "verified", null, publication);
    if (!currentSession(session) || view !== adminViewVersion || !adminIsVisible()) return;
    checked.clear();
    toast(changed ? changed + (changed === 1 ? " report " : " reports ")
      + (request.mode === "publication" ? "public release updated." : "verified.")
      : "The selected reports were already reviewed.");
    await Promise.all([loadPage(), counts()]);
  } catch (error) {
    if (currentSession(session) && view === adminViewVersion && adminIsVisible()) toast(error.message);
  } finally {
    if (session === sessionVersion && view === adminViewVersion) {
      busy = false;
      if (adminIsVisible()) selectionControls();
      focusReviewResult(request.trigger);
    }
  }
}

async function submitDeleteReport() {
  const request = deleteReportRequest;
  if (!request || busy) return;
  const confirmation = $("#delete-report-confirmation").value.trim();
  if (confirmation !== "DELETE") {
    toast("Type DELETE to confirm permanent removal.");
    $("#delete-report-confirmation").focus();
    return;
  }
  const reason = $("#delete-report-reason").value.trim();
  if (reason.length < 1 || reason.length > 500) {
    toast("Enter a deletion reason of 1 to 500 characters.");
    $("#delete-report-reason").focus();
    return;
  }
  const session = sessionVersion;
  const view = adminViewVersion;
  $("#delete-report-dialog").close("confirm");
  busy = true;
  selectionControls();
  try {
    await API.deleteReport(request.row, reason);
    if (!currentSession(session) || view !== adminViewVersion || !adminIsVisible()) return;
    selected = null;
    checked.delete(request.row.id);
    toast("Report permanently deleted.");
    try {
      await Promise.all([loadPage(), counts()]);
    } catch {
      if (currentSession(session) && view === adminViewVersion && adminIsVisible()) {
        toast("Report permanently deleted. Refresh reports to update the queue.");
      }
    }
  } catch (error) {
    if (currentSession(session) && view === adminViewVersion && adminIsVisible()) toast(error.message);
  } finally {
    if (session === sessionVersion && view === adminViewVersion) {
      busy = false;
      if (adminIsVisible()) selectionControls();
      focusReviewResult(request.trigger);
    }
  }
}

function rejectWithReason(ids, trigger = document.activeElement, presetReason = "") {
  if (!ids.length || busy) return;
  reviewIds = ids;
  dialogTrigger = trigger;
  $("#reject-count").textContent = ids.length + (ids.length === 1 ? " report selected for rejection." : " reports selected for rejection.");
  $("#reject-reason").value = presetReason;
  $("#reject-dialog").showModal();
  $("#reject-reason").focus();
}

function confirmBulk(status, trigger) {
  const ids = [...checked];
  if (!ids.length || busy) return;
  if (status === "verified") {
    openVerification(ids, { trigger });
    return;
  }
  bulkRequest = { ids, status, trigger };
  $("#bulk-confirm-title").textContent = status === "verified" ? "Verify selected reports?" : "Continue to rejection?";
  $("#bulk-confirm-copy").textContent = status === "verified"
    ? "You are about to verify " + ids.length + (ids.length === 1 ? " selected report." : " selected reports.")
    : "You are about to reject " + ids.length + (ids.length === 1 ? " selected report." : " selected reports.") + " You will enter a reason next.";
  $("#bulk-confirm-action").textContent = status === "verified" ? "Confirm verification" : "Continue to rejection";
  $("#bulk-confirm-dialog").showModal();
  $("#bulk-confirm-action").focus();
}

async function downloadCsv() {
  const exportButton = $("#export-csv");
  const session = sessionVersion;
  const view = adminViewVersion;
  exportButton.disabled = true;
  try {
    const query = filters();
    const fields = ["id", "barangay", "lat", "lng", "depth", "status", "created_at", "reviewed_at", "reviewed_by", "reject_reason", "note"];
    const lines = [fields.map(csvCell).join(",")];
    for (let offset = 0; ; ) {
      const batch = await API.listAdmin(query, offset, 250);
      if (!currentSession(session) || view !== adminViewVersion || !adminIsVisible()) return;
      if (batch.count > MAX_EXPORT_ROWS) {
        throw new Error("Narrow the filters before exporting more than " + MAX_EXPORT_ROWS.toLocaleString() + " reports.");
      }
      for (const row of batch.rows) lines.push(fields.map(key => csvCell(row[key])).join(","));
      offset += batch.rows.length;
      if (!batch.rows.length || offset >= batch.count) break;
    }
    const file = new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = node("a");
    link.href = url;
    link.download = "flood-reports.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    if (currentSession(session) && view === adminViewVersion && adminIsVisible()) toast(error.message);
  } finally {
    if (session === sessionVersion && view === adminViewVersion) exportButton.disabled = false;
  }
}

async function populateBarangays() {
  const names = await barangayNames();
  if (authed) options($("#filter-barangay"), names.map(name => [name, name]), "All barangays");
}

function updateBadge() {
  $("#admin-badge").hidden = !unread;
  $("#admin-badge").textContent = unread ? String(unread) : "";
  $("#admin-badge").setAttribute("aria-label", unread + " new reports");
  $("#new-reports").hidden = !unread;
  $("#new-reports").textContent = unread ? unread + (unread === 1 ? " new report" : " new reports") : "";
}

function onNew(event) {
  if (!authed) return;
  const session = sessionVersion;
  if (live || event.type === "new-report") unread++;
  updateBadge();
  clearTimeout(notificationTimer);
  notificationTimer = setTimeout(() => {
    if (!currentSession(session)) return;
    void counts().catch(error => {
      if (currentSession(session) && adminIsVisible()) toast(error.message);
    });
    if (adminIsVisible()) void updatePage();
  }, 350);
}

export function leaveAdmin() {
  cancelMfaPrompt();
  adminViewVersion++;
  viewVersion++;
  detailVersion++;
  // A review request that belongs to the old route must not leave the newly opened
  // reviewer panel permanently locked while its stale promise is still pending.
  busy = false;
  verificationRequest = null;
  deleteReportRequest = null;
  bulkRequest = null;
  reviewIds = [];
  dialogTrigger = null;
  clearTimeout(notificationTimer);
  void disconnect?.();
  disconnect = null;
  selected = null;
  page = 0;
  count = 0;
  unread = 0;
  rows = [];
  checked.clear();
  revokePhoto();
  $("#export-csv").disabled = false;
  $("#tb").replaceChildren();
  $("#dt").replaceChildren();
  $("#filter-form").reset();
  $("#realtime-status").textContent = "";
  $("#queue-summary").textContent = "";
  $("#page-info").textContent = "";
  updateBadge();
  if ($("#verify-dialog").open) $("#verify-dialog").close("route");
  if ($("#bulk-confirm-dialog").open) $("#bulk-confirm-dialog").close("route");
  if ($("#reject-dialog").open) $("#reject-dialog").close("route");
  if ($("#delete-report-dialog").open) $("#delete-report-dialog").close("route");
  // Do not leave reviewer advisory text or an in-flight editor request in the hidden
  // admin view after routing to a public page.
  resetAdvisoryEditor();
}

function notifyAdminSession() {
  if (typeof globalThis.CustomEvent !== "function" || typeof globalThis.dispatchEvent !== "function") return;
  globalThis.dispatchEvent(new CustomEvent("ppfm:admin-session"));
}

function cancelMfaPrompt(message = "MFA verification was canceled.") {
  const request = mfaPrompt;
  if (!request) return;
  mfaPrompt = null;
  if ($("#mfa-dialog").open) $("#mfa-dialog").close("cancel");
  request.reject(new Error(message));
}

function requestMfa(factors) {
  const factorSelect = $("#mfa-factor");
  options(factorSelect, factors.map(factor => [factor.id, factor.label]));
  $("#mfa-factor-row").hidden = factors.length < 2;
  $("#mfa-code").value = "";
  $("#mfa-error").textContent = "";
  $("#mfa-error").hidden = true;
  $("#mfa-dialog").showModal();
  return new Promise((resolve, reject) => {
    mfaPrompt = { resolve, reject };
    $("#mfa-code").focus();
  });
}

async function submitMfa(event) {
  event.preventDefault();
  const request = mfaPrompt;
  if (!request) return;
  const code = $("#mfa-code").value.trim();
  if (!/^\d{6,8}$/.test(code)) {
    $("#mfa-error").textContent = "Enter the current 6 to 8 digit code from your authenticator app.";
    $("#mfa-error").hidden = false;
    $("#mfa-code").focus();
    return;
  }
  $("#mfa-confirm").disabled = true;
  try {
    await API.verifyMfa($("#mfa-factor").value, code);
    if (mfaPrompt !== request) return;
    mfaPrompt = null;
    $("#mfa-dialog").close("verified");
    request.resolve();
  } catch (error) {
    if (mfaPrompt === request) {
      $("#mfa-error").textContent = error.message;
      $("#mfa-error").hidden = false;
      $("#mfa-code").select();
    }
  } finally {
    if (mfaPrompt === request) $("#mfa-confirm").disabled = false;
  }
}

export function isAdminSessionActive() {
  return authed || passwordRecovery;
}

async function signOutAdmin(message = "") {
  if (signOutInFlight) return;
  signOutInFlight = true;
  authed = false;
  passwordRecovery = false;
  sessionVersion++;
  busy = false;
  clearTimeout(notificationTimer);
  void disconnect?.();
  disconnect = null;
  selected = null;
  page = 0;
  unread = 0;
  checked.clear();
  rows = [];
  $("#reset-password").value = "";
  $("#reset-password-confirm").value = "";
  leaveAdmin();
  $("#tb").replaceChildren();
  $("#dt").replaceChildren();
  void showDetails(null);
  $("#filter-form").reset();
  $("#realtime-status").textContent = "";
  resetAdvisoryEditor();
  updateBadge();
  // Hide both the old reviewer panel and the sign-in form until the SDK has
  // completed sign-out, so a fast second login cannot race the old logout.
  await showAdmin();
  try {
    await API.logout();
  } catch (error) {
    if (!message) toast(error.message);
  } finally {
    signOutInFlight = false;
  }
  notifyAdminSession();
  await showAdmin();
  if (adminIsVisible()) $("#lpw").focus();
  if (message) toast(message);
}

export async function expireAdminSession(message = "You were signed out after inactivity.") {
  if (!isAdminSessionActive()) return;
  await signOutAdmin(message);
}

async function leavePasswordRecovery(message = "") {
  passwordRecovery = false;
  $("#reset-password").value = "";
  $("#reset-password-confirm").value = "";
  await API.logout().catch(() => {});
  notifyAdminSession();
  await showAdmin();
  $("#lem").focus();
  if (message) toast(message);
}

export async function showAdmin() {
  $("#lf").hidden = authed || passwordRecovery || signOutInFlight;
  $("#password-recovery").hidden = !passwordRecovery || signOutInFlight;
  $("#ad").hidden = !authed || signOutInFlight;
  $("#le").hidden = !live || signOutInFlight;
  if (!authed) {
    if (signOutInFlight) return;
    if (passwordRecovery) $("#reset-password").focus();
    else if (focusSignIn) {
      focusSignIn = false;
      $("#lem").focus();
    }
    return;
  }
  const session = sessionVersion;
  const view = adminViewVersion;
  void rain().then(value => { if (currentSession(session) && view === adminViewVersion) $("#a4").textContent = value; });
  try {
    await Promise.all([populateBarangays(), loadPage(), counts(), showAdvisoryEditor()]);
  } catch (error) {
    if (currentSession(session) && view === adminViewVersion && adminIsVisible()) throw error;
  }
}

export function initAdmin() {
  const recoveryParameters = new URLSearchParams(location.hash.slice(1) || location.search.slice(1));
  const recoveryAttempted = recoveryParameters.get("type") === "recovery";
  const showInvalidRecovery = () => {
    passwordRecovery = false;
    focusSignIn = true;
    notifyAdminSession();
    if (location.hash !== "#admin") location.hash = "admin";
    else void showAdmin();
    toast("This password reset link is invalid or expired. Request a new reset email.");
  };
  void API.openPasswordRecovery().then(active => {
    if (!active) {
      if (recoveryAttempted) showInvalidRecovery();
      return;
    }
    passwordRecovery = true;
    notifyAdminSession();
    if (location.hash !== "#admin") location.hash = "admin";
    else void showAdmin();
  }).catch(() => { if (recoveryAttempted) showInvalidRecovery(); });

  $("#forgot-password").onclick = async event => {
    const email = $("#lem");
    if (!email.reportValidity()) return;
    const trigger = event.currentTarget;
    trigger.disabled = true;
    try {
      await API.requestPasswordReset(email.value.trim());
    } catch {
      // Keep this response identical so request errors cannot become an account-enumeration signal.
    } finally {
      toast("If this email is eligible for reviewer sign-in, reset instructions are on the way.");
      trigger.disabled = false;
    }
  };

  $("#password-recovery").onsubmit = async event => {
    event.preventDefault();
    const password = $("#reset-password").value;
    const confirmation = $("#reset-password-confirm").value;
    if (password.length < REVIEWER_PASSWORD_MIN_LENGTH) {
      toast("Use at least " + REVIEWER_PASSWORD_MIN_LENGTH + " characters for your new password.");
      $("#reset-password").focus();
      return;
    }
    if (password !== confirmation) {
      toast("Passwords do not match.");
      $("#reset-password-confirm").focus();
      return;
    }
    // Older Android WebViews may submit from Enter without exposing SubmitEvent.submitter.
    // Fall back to the form's only submit button instead of crashing before the request.
    const submit = event.submitter ?? $("#password-recovery button[type=\"submit\"]");
    submit.disabled = true;
    try {
      await API.updatePassword(password);
      await leavePasswordRecovery("Password updated. Sign in with your new password.");
    } catch {
      toast("Password update could not be completed. Request a new reset email and try again.");
    } finally {
      submit.disabled = false;
    }
  };
  $("#cancel-password-recovery").onclick = () => void leavePasswordRecovery();
  $("#mfa-form").onsubmit = event => void submitMfa(event);
  $("#mfa-cancel").onclick = () => cancelMfaPrompt();
  $("#mfa-dialog").addEventListener("cancel", event => {
    event.preventDefault();
    cancelMfaPrompt();
  });

  $("#lf").onsubmit = async event => {
    event.preventDefault();
    if (signOutInFlight) return;
    // Keyboard submission on older Android WebViews can leave SubmitEvent.submitter null.
    const submit = event.submitter ?? $("#lf button[type=\"submit\"]");
    let loginSession = null;
    let mfaPending = false;
    submit.disabled = true;
    try {
      const login = await API.login($("#lem").value.trim(), $("#lpw").value);
      if (login?.mfaRequired) {
        mfaPending = true;
        await requestMfa(login.factors);
        mfaPending = false;
      }
      loginSession = ++sessionVersion;
      authed = true;
      notifyAdminSession();
      await Promise.all([showAdmin(), API.subscribe(
        event => { if (currentSession(loginSession)) onNew(event); },
        status => {
          if (currentSession(loginSession)) $("#realtime-status").textContent =
            status === "SUBSCRIBED" ? "Live notifications connected" : "Live notifications unavailable. Use Refresh reports.";
        }
      ).then(cleanup => {
        if (currentSession(loginSession)) disconnect = cleanup;
        else void cleanup();
      })]);
      if (currentSession(loginSession) && adminIsVisible()) $("#filter-status").focus();
    } catch (error) {
      if (mfaPending) {
        await API.logout().catch(() => {});
      }
      if (adminIsVisible() && (loginSession === null || currentSession(loginSession))) toast(error.message);
    } finally {
      $("#lpw").value = "";
      submit.disabled = false;
    }
  };

  $("#lo").onclick = () => void signOutAdmin();

  $("#filter-form").onsubmit = event => {
    event.preventDefault();
    page = 0;
    checked.clear();
    toast("Admin filters applied.");
    void updatePage();
  };
  $("#all-reports").onchange = () => {
    const select = $("#all-reports").checked;
    checked.clear();
    if (select) rows.filter(row => row.status === "pending").forEach(row => checked.add(row.id));
    renderRows();
    $("#all-reports").focus();
  };
  $("#previous-page").onclick = () => { page--; checked.clear(); void updatePage(); };
  $("#next-page").onclick = () => { page++; checked.clear(); void updatePage(); };
  $("#bulk-verify").onclick = event => confirmBulk("verified", event.currentTarget);
  $("#bulk-reject").onclick = event => confirmBulk("rejected", event.currentTarget);
  $("#verify-cancel").onclick = () => $("#verify-dialog").close("cancel");
  $("#verify-confirm").onclick = () => void submitVerification();
  $("#verify-dialog").addEventListener("close", () => {
    const request = verificationRequest;
    verificationRequest = null;
    if ($("#verify-dialog").returnValue !== "confirm") request?.trigger?.focus();
  });
  $("#bulk-confirm-cancel").onclick = () => $("#bulk-confirm-dialog").close("cancel");
  $("#bulk-confirm-action").onclick = () => {
    if (!bulkRequest) return;
    const request = bulkRequest;
    bulkRequest = null;
    $("#bulk-confirm-dialog").close("confirm");
    if (request.status === "rejected") rejectWithReason(request.ids, request.trigger);
    else {
      const view = adminViewVersion;
      void finallyPromise(review(request.ids, request.status), () => {
        if (view === adminViewVersion) focusReviewResult(request.trigger);
      });
    }
  };
  $("#bulk-confirm-dialog").addEventListener("close", () => {
    if ($("#bulk-confirm-dialog").returnValue !== "confirm") bulkRequest?.trigger?.focus();
    bulkRequest = null;
  });
  $("#reject-cancel").onclick = () => $("#reject-dialog").close("cancel");
  $("#reject-dialog").addEventListener("close", () => {
    if ($("#reject-dialog").returnValue !== "confirm") dialogTrigger?.focus();
  });
  $("#delete-report-cancel").onclick = () => $("#delete-report-dialog").close("cancel");
  $("#delete-report-confirm").onclick = () => void submitDeleteReport();
  $("#delete-report-dialog").addEventListener("close", () => {
    const request = deleteReportRequest;
    deleteReportRequest = null;
    if ($("#delete-report-dialog").returnValue !== "confirm") request?.trigger?.focus();
  });
  $("#reject-presets").addEventListener("click", event => {
    const preset = event.target.closest("button[data-reason]");
    if (!preset) return;
    $("#reject-reason").value = preset.dataset.reason;
    $("#reject-reason").focus();
    $("#reject-reason").setSelectionRange(preset.dataset.reason.length, preset.dataset.reason.length);
  });
  $("#reject-form").onsubmit = event => {
    event.preventDefault();
    const reason = $("#reject-reason").value.trim();
    if (!reason) { toast("Enter a reason for rejecting the report."); return; }
    const ids = [...reviewIds];
    const trigger = dialogTrigger;
    const view = adminViewVersion;
    $("#reject-dialog").close("confirm");
    void finallyPromise(review(ids, "rejected", reason), () => {
      if (view === adminViewVersion) focusReviewResult(trigger);
    });
  };
  $("#photo-close").onclick = () => $("#photo-dialog").close();
  $("#photo-dialog").addEventListener("close", () => {
    $("#photo-large").removeAttribute("src");
    if (photoTrigger?.isConnected) photoTrigger.focus();
    photoTrigger = null;
  });
  $("#export-csv").onclick = () => void downloadCsv();
  $("#refresh-reports").onclick = () => {
    const session = sessionVersion;
    void Promise.all([updatePage(), counts()]).catch(error => {
      if (currentSession(session) && adminIsVisible()) toast(error.message);
    });
  };
  $("#new-reports").onclick = () => {
    unread = 0;
    page = 0;
    checked.clear();
    $("#filter-form").reset();
    $("#filter-status").value = "pending";
    updateBadge();
    void updatePage();
  };
}
