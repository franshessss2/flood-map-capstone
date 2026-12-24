/* global clearTimeout, document, setTimeout */
/* Local-only fixture controller. It deliberately has no network client, Auth, or storage path. */
const REPORTS = [
  {
    id: "REP-1048",
    barangay: "San Pedro",
    depth: "Waist",
    time: "08 Dec 2026 · 10:32",
    date: "2026-12-08",
    status: "Pending",
    statusClass: "pending",
    note: "Water reached the lower road beside the covered court. Resident reports from a safe place.",
    location: "9.7512, 118.7428",
    photo: "Attached privately"
  },
  {
    id: "REP-1047",
    barangay: "Sta. Lourdes",
    depth: "Ankle",
    time: "08 Dec 2026 · 09:18",
    date: "2026-12-08",
    status: "Pending",
    statusClass: "pending",
    note: "Slow-moving water near the drainage crossing after overnight rain.",
    location: "9.7901, 118.7613",
    photo: "No photo"
  },
  {
    id: "REP-1046",
    barangay: "Bancao-bancao",
    depth: "Knee",
    time: "07 Dec 2026 · 16:44",
    date: "2026-12-07",
    status: "Verified",
    statusClass: "verified",
    note: "Verified observation. Approximate location released; resident note withheld.",
    location: "9.7484, 118.7651",
    photo: "Withheld"
  },
  {
    id: "REP-1045",
    barangay: "Sicsican",
    depth: "Waist",
    time: "07 Dec 2026 · 12:07",
    date: "2026-12-07",
    status: "Rejected",
    statusClass: "rejected",
    note: "Duplicate of a previously reviewed report.",
    location: "9.7622, 118.7530",
    photo: "No photo"
  },
  {
    id: "REP-1044",
    barangay: "Tiniguiban",
    depth: "Ankle",
    time: "06 Dec 2026 · 08:56",
    date: "2026-12-06",
    status: "Verified",
    statusClass: "verified",
    note: "Verified. Approximate location released to the public map.",
    location: "9.7751, 118.7473",
    photo: "Published after review"
  }
];

const state = { selectedId: REPORTS[0].id, selected: new Set() };
const $ = selector => document.querySelector(selector);

function text(element, value) {
  element.textContent = value;
  return element;
}

function make(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined) text(element, value);
  return element;
}

function activeReports() {
  const status = $("#filter-status").value;
  const barangay = $("#filter-barangay").value;
  const from = $("#filter-from").value;
  const to = $("#filter-to").value;
  return REPORTS.filter(report => {
    if (status && report.status.toLowerCase() !== status) return false;
    if (barangay && report.barangay !== barangay) return false;
    if (from && report.date < from) return false;
    if (to && report.date > to) return false;
    return true;
  });
}

function statusTag(report) {
  const tag = make("span", `tag ${report.statusClass}`);
  tag.append(make("span", "status-mark", "●"), document.createTextNode(report.status));
  return tag;
}

function renderDetails(report) {
  const details = $("#dt");
  details.replaceChildren();
  const header = make("header");
  const heading = make("div");
  heading.append(make("p", "eyebrow", "Selected report"), make("h3", "", report.id));
  header.append(heading, statusTag(report));
  details.append(header, make("p", "muted", `${report.barangay} · ${report.depth} depth · ${report.time}`));

  const facts = make("dl", "audit");
  for (const [label, value] of [["Barangay", report.barangay], ["Location", report.location], ["Resident photo", report.photo]]) {
    facts.append(make("dt", "", label), make("dd", "", value));
  }
  const note = make("div", "admin-mock-detail-block");
  note.append(make("h4", "", "Resident note"), make("p", "", report.note));
  const actions = make("div", "admin-mock-detail-actions");
  actions.append(
    make("button", "p", "Open verification"),
    make("button", "", "Reject report")
  );
  actions.querySelectorAll("button").forEach(button => button.dataset.mockAction = "detail-action");
  details.append(facts, note, actions);
}

function renderRows() {
  const rows = activeReports();
  const body = $("#tb");
  body.replaceChildren();
  rows.forEach(report => {
    const row = make("tr", "r");
    row.dataset.id = report.id;
    row.tabIndex = 0;
    row.addEventListener("click", event => {
      if (event.target.closest("input, button")) return;
      state.selectedId = report.id;
      renderRows();
      renderDetails(report);
    });
    row.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      state.selectedId = report.id;
      renderRows();
      renderDetails(report);
    });

    const selectCell = make("td");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = state.selected.has(report.id);
    checkbox.setAttribute("aria-label", `Select ${report.id}`);
    checkbox.addEventListener("click", event => event.stopPropagation());
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) state.selected.add(report.id);
      else state.selected.delete(report.id);
      updateSelection();
    });
    selectCell.append(checkbox);

    const barangayCell = make("td");
    const link = make("button", "row-link", report.barangay);
    link.type = "button";
    link.addEventListener("click", () => {
      state.selectedId = report.id;
      renderRows();
      renderDetails(report);
    });
    barangayCell.append(link);
    row.append(selectCell, barangayCell, make("td", "", report.depth), make("td", "", report.time));
    const statusCell = make("td");
    statusCell.append(statusTag(report));
    row.append(statusCell);
    if (report.id === state.selectedId) row.classList.add("sel");
    body.append(row);
  });
  $("#page-info").textContent = `${rows.length} report${rows.length === 1 ? "" : "s"}`;
  const pendingCount = rows.filter(report => report.status === "Pending").length;
  $("#queue-summary").replaceChildren(
    document.createTextNode("On this page: "),
    make("strong", "", `${pendingCount} pending fixture report${pendingCount === 1 ? "" : "s"}`),
    document.createTextNode(` · ${rows.length} report${rows.length === 1 ? "" : "s"} shown · review decisions stay private until released.`)
  );
  const selectedReport = REPORTS.find(report => report.id === state.selectedId) ?? rows[0] ?? REPORTS[0];
  if (selectedReport) renderDetails(selectedReport);
  updateSelection();
}

function updateSelection() {
  const count = state.selected.size;
  $("#selection-count").textContent = `${count} selected`;
  $("#bulk-verify").disabled = count === 0;
  $("#bulk-reject").disabled = count === 0;
  const visibleIds = activeReports().map(report => report.id);
  $("#all-reports").checked = visibleIds.length > 0 && visibleIds.every(id => state.selected.has(id));
  $("#all-reports").indeterminate = visibleIds.some(id => state.selected.has(id)) && !$("#all-reports").checked;
}

function showToast(message) {
  const toast = $("#mock-toast");
  toast.hidden = false;
  toast.textContent = message;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => { toast.hidden = true; }, 3200);
}

function populateBarangays() {
  const select = $("#filter-barangay");
  [...new Set(REPORTS.map(report => report.barangay))].sort().forEach(barangay => select.append(make("option", "", barangay)));
}

function handleAction(action) {
  const messages = {
    refresh: "Fixture queue refreshed — no live request was made.",
    export: "CSV export is disabled in the local mock.",
    logout: "Mock session ended visually; production Auth was never used.",
    "bulk-verify": "Mock only: choose release settings in the redesign before verifying.",
    "bulk-reject": "Mock only: rejection reasons are not submitted.",
    "edit-advisory": "Mock only: this advisory is fixture data.",
    "delete-advisory": "Mock only: fixture advisories cannot be deleted.",
    "detail-action": "Mock only: review mutations are disabled."
  };
  showToast(messages[action] ?? "Mock interaction — no production request was made.");
}

$("#filter-form").addEventListener("submit", event => {
  event.preventDefault();
  renderRows();
  showToast("Fixture filters applied.");
});

$("#all-reports").addEventListener("change", event => {
  activeReports().forEach(report => {
    if (event.target.checked) state.selected.add(report.id);
    else state.selected.delete(report.id);
  });
  renderRows();
});

document.addEventListener("click", event => {
  const action = event.target.closest("[data-mock-action]")?.dataset.mockAction;
  if (action) handleAction(action);
});

$("#advisory-form").addEventListener("submit", event => {
  event.preventDefault();
  showToast("Mock advisory saved locally for this page only.");
});

populateBarangays();
renderRows();
