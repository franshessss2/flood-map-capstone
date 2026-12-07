import { API } from "./api.js";
import { resetAdvisoryEditor, showAdvisoryEditor } from "./advisories.js";
import { live } from "./config.js";
import { $, button, dd, fmt, node, options, toast } from "./dom.js";
import { csvCell, dateBoundary } from "./domain.js";
import { barangayNames } from "./map.js";
import { rain } from "./stats.js";

const PAGE = 25;
const statusNames = ["pending", "verified", "rejected"];
let authed = false;
let rows = [];
let page = 0;
let count = 0;
let selected = null;
const checked = new Set();
let viewVersion = 0;
let detailVersion = 0;
let unread = 0;
let disconnect;
let notificationTimer;
let photoUrl;
let busy = false;
let reviewIds = [];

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
    place.append(button(row.barangay, () => {
      selected = row.id;
      body.querySelector(".sel")?.classList.remove("sel");
      item.classList.add("sel");
      void showDetails(row, true);
    }, "row-link"));
    const status = node("td");
    status.append(node("span", row.status, "tag " + (statusNames.includes(row.status) ? row.status : "")));
    item.append(checkboxCell, place, node("td", dd(row.depth)[0]), node("td", fmt(row.created_at)), status);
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
  if (photoUrl?.startsWith("blob:")) URL.revokeObjectURL(photoUrl);
  photoUrl = null;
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
  heading.tabIndex = -1;
  const meta = node("p", dd(row.depth)[0] + " · " + fmt(row.created_at));
  const location = node("p", Number(row.lat).toFixed(6) + ", " + Number(row.lng).toFixed(6), "muted");
  const photo = node("img");
  photo.alt = "Resident-submitted flood photo";
  photo.hidden = true;
  panel.replaceChildren(heading, meta, location, photo, node("p", row.note, "notice-body"));
  if (row.status === "pending") {
    const actions = node("div", null, "bar");
    actions.append(button("Verify", () => void review([row.id], "verified"), "p"),
      button("Reject", () => rejectWithReason([row.id])));
    panel.append(actions);
  } else {
    const audit = node("dl", null, "audit");
    for (const [label, value] of [["Status", row.status], ["Reviewed", fmt(row.reviewed_at)],
      ["Reviewer", row.reviewed_by ?? "Unavailable for this record"], ["Reject reason", row.reject_reason]]) {
      if (value) audit.append(node("dt", label), node("dd", value));
    }
    panel.append(audit);
  }
  if (focus) heading.focus();
  try {
    const url = await API.photo(row, true);
    if (!url) return;
    if (version !== detailVersion) { if (url.startsWith("blob:")) URL.revokeObjectURL(url); return; }
    photoUrl = url;
    photo.src = url;
    photo.hidden = false;
  } catch {
    if (version === detailVersion && row.photo_path) panel.append(node("small", "Photo unavailable.", "muted"));
  }
}

async function loadPage() {
  const version = ++viewVersion;
  const query = filters();
  const result = await API.listAdmin(query, page * PAGE, PAGE);
  if (version !== viewVersion || !authed) return;
  count = result.count ?? 0;
  if (page > 0 && page * PAGE >= count) {
    page = Math.max(0, Math.ceil(count / PAGE) - 1);
    await loadPage();
    return;
  }
  rows = result.rows;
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
  const values = await API.adminCounts();
  if (authed) values.forEach((value, index) => { $("#a" + (index + 1)).textContent = value ?? "—"; });
}

function updatePage() { return loadPage().catch(error => toast(error.message)); }

async function review(ids, status, reason = null) {
  if (!ids.length || busy) return;
  busy = true;
  selectionControls();
  try {
    const changed = await API.review(ids, status, reason);
    checked.clear();
    toast(changed ? changed + (changed === 1 ? " report " : " reports ") + status + "." : "The selected reports were already reviewed.");
    await Promise.all([loadPage(), counts()]);
  } catch (error) {
    toast(error.message);
  } finally {
    busy = false;
    selectionControls();
  }
}

function rejectWithReason(ids) {
  if (!ids.length || busy) return;
  reviewIds = ids;
  $("#reject-reason").value = "";
  $("#reject-dialog").showModal();
  $("#reject-reason").focus();
}

async function downloadCsv() {
  const exportButton = $("#export-csv");
  exportButton.disabled = true;
  try {
    const query = filters();
    const fields = ["id", "barangay", "lat", "lng", "depth", "status", "created_at", "reviewed_at", "reviewed_by", "reject_reason", "note"];
    const lines = [fields.map(csvCell).join(",")];
    for (let offset = 0; ; ) {
      const batch = await API.listAdmin(query, offset, 250);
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
    toast(error.message);
  } finally {
    exportButton.disabled = false;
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
  if (live || event.type === "new-report") unread++;
  updateBadge();
  clearTimeout(notificationTimer);
  notificationTimer = setTimeout(() => {
    if (!authed) return;
    void counts().catch(error => toast(error.message));
    if (!$("#v-admin").hidden) void updatePage();
  }, 350);
}

export async function showAdmin() {
  $("#lf").hidden = authed;
  $("#ad").hidden = !authed;
  $("#le").hidden = !live;
  if (!authed) return;
  void rain().then(value => { if (authed) $("#a4").textContent = value; });
  await Promise.all([populateBarangays(), loadPage(), counts(), showAdvisoryEditor()]);
}

export function initAdmin() {
  $("#lf").onsubmit = async event => {
    event.preventDefault();
    const submit = event.submitter;
    submit.disabled = true;
    try {
      await API.login($("#lem").value.trim(), $("#lpw").value);
      authed = true;
      await Promise.all([showAdmin(), API.subscribe(onNew, status => {
        if (authed) $("#realtime-status").textContent =
          status === "SUBSCRIBED" ? "Live notifications connected" : "Live notifications unavailable. Use Refresh reports.";
      }).then(cleanup => {
        if (authed) disconnect = cleanup;
        else void cleanup();
      })]);
      $("#filter-status").focus();
    } catch (error) {
      toast(error.message);
    } finally {
      $("#lpw").value = "";
      submit.disabled = false;
    }
  };

  $("#lo").onclick = async () => {
    authed = false;
    viewVersion++;
    detailVersion++;
    clearTimeout(notificationTimer);
    void disconnect?.();
    disconnect = null;
    selected = null;
    page = 0;
    unread = 0;
    checked.clear();
    rows = [];
    revokePhoto();
    $("#tb").replaceChildren();
    $("#dt").replaceChildren();
    $("#filter-form").reset();
    $("#realtime-status").textContent = "";
    if ($("#reject-dialog").open) $("#reject-dialog").close();
    resetAdvisoryEditor();
    updateBadge();
    await showAdmin();
    $("#lpw").focus();
    await API.logout().catch(error => toast(error.message));
  };

  $("#filter-form").onsubmit = event => {
    event.preventDefault();
    page = 0;
    checked.clear();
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
  $("#bulk-verify").onclick = () => void review([...checked], "verified");
  $("#bulk-reject").onclick = () => rejectWithReason([...checked]);
  $("#reject-cancel").onclick = () => $("#reject-dialog").close();
  $("#reject-form").onsubmit = event => {
    event.preventDefault();
    const reason = $("#reject-reason").value.trim();
    if (!reason) { toast("Enter a reason for rejecting the report."); return; }
    $("#reject-dialog").close();
    void review(reviewIds, "rejected", reason);
  };
  $("#export-csv").onclick = () => void downloadCsv();
  $("#refresh-reports").onclick = () => void Promise.all([updatePage(), counts()]).catch(error => toast(error.message));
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
