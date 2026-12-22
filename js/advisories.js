import { API } from "./api.js";
import { $, button, fmt, hasOwn, node, toast } from "./dom.js";

const severities = { info: "Information", watch: "Watch", warning: "Warning" };
const severityMarks = { info: "ℹ", watch: "▲", warning: "!" };
let editing = null;
let request = 0;
let publicRequest = 0;
let expiryTimer;

function notice(row) {
  const article = node("article", null, "notice pan");
  const severity = hasOwn(severities, row.severity) ? row.severity : "info";
  const label = node("span", severities[severity], "tag severity-" + severity);
  const mark = node("span", severityMarks[severity], "status-mark");
  mark.setAttribute("aria-hidden", "true");
  label.prepend(mark);
  const body = node("p", row.body, "notice-body");
  body.dataset.noTranslate = "";
  const expiry = node("small", "Expires " + fmt(row.expires_at) + " (Manila time)", "muted");
  const title = node("h3", row.title);
  title.dataset.noTranslate = "";
  article.append(label, title, body, expiry);
  return article;
}

export async function showAdvisories() {
  const version = ++publicRequest;
  clearTimeout(expiryTimer);
  const retriedFromError = document.activeElement?.id === "retry-advisories";
  $("#advisories-error").hidden = true;
  const loading = node("p", "Loading advisories", "skeleton");
  loading.setAttribute("role", "status");
  $("#notices").replaceChildren(loading);
  let rows;
  try {
    rows = await API.advisories();
  } catch {
    if (version !== publicRequest) return;
    // An empty advisory list and a failed request look identical to a resident, and this
    // view is about safety. Say which one happened and offer the retry.
    $("#notices").replaceChildren();
    $("#advisories-error").hidden = false;
    return;
  }
  if (version !== publicRequest) return;
  function renderActive() {
    if (version !== publicRequest) return;
    clearTimeout(expiryTimer);
    const now = Date.now();
    const active = rows.filter(row => Date.parse(row.expires_at) > now);
    $("#notices").replaceChildren(...(active.length ? active.map(notice) : [node("p", "No active advisories.")]));
    const nearest = active.reduce((delay, row) => Math.min(delay, Date.parse(row.expires_at) - now), Infinity);
    if (Number.isFinite(nearest)) {
      expiryTimer = setTimeout(() => {
        if (version === publicRequest) renderActive();
      }, Math.min(nearest + 20, 2_147_483_647));
    }
  }
  renderActive();
  if (retriedFromError) {
    const heading = $("#notices-title");
    if (heading instanceof HTMLElement) {
      heading.tabIndex = -1;
      heading.focus();
    }
  }
}

function clearEditor() {
  // Cancel any pending editor mutation before clearing the visible form. The next
  // continuation must not restore a toast or rerender over a newer editor choice.
  request++;
  editing = null;
  $("#advisory-form").reset();
  $("#advisory-save").disabled = false;
  $("#advisory-save").textContent = "Publish advisory";
  $("#advisory-cancel").hidden = true;
}

function adminEditorVisible() {
  return !$("#v-admin").hidden && !$("#ad").hidden;
}

function focusAdvisoryAfterDelete(index) {
  // The deleted card's controls no longer exist after the list rerenders. Continue with
  // the nearest remaining card, or with the editor when the list has become empty.
  const cards = Array.from($("#admin-notices").querySelectorAll(".notice"));
  const nextCard = cards[Math.min(index, cards.length - 1)];
  const target = nextCard?.querySelector("button") ?? $("#at");
  if (target instanceof HTMLElement && target.isConnected) target.focus();
}

export async function showAdvisoryEditor() {
  const version = ++request;
  const rows = await API.advisories(true);
  if (version !== request || !adminEditorVisible()) return false;
  const cards = rows.map((row, index) => {
    const item = notice(row);
    if (Date.parse(row.expires_at) <= Date.now()) item.append(node("span", "Expired", "tag rejected"));
    const actions = node("div", null, "bar");
    const edit = button("Edit", () => {
      // Choosing another card supersedes any pending save for the previous editor.
      request++;
      editing = row.id;
      $("#advisory-save").disabled = false;
      $("#at").value = row.title;
      $("#ab").value = row.body;
      $("#as").value = row.severity;
      $("#ae").value = new Date(Date.parse(row.expires_at) + 8 * 3_600_000).toISOString().slice(0, 16);
      $("#advisory-save").textContent = "Save advisory";
      $("#advisory-cancel").hidden = false;
      $("#at").focus();
    });
    edit.setAttribute("aria-label", "Edit advisory: " + row.title);
    const remove = button("Delete", async () => {
      if (!confirm("Delete this advisory?")) return;
      const actionVersion = request;
      const editorId = editing;
      try {
        await API.deleteAdvisory(row.id);
        if (actionVersion !== request || editing !== editorId || !adminEditorVisible()) return;
        if (editing === row.id) clearEditor();
        const rendered = await showAdvisoryEditor();
        if (!rendered || !adminEditorVisible()) return;
        focusAdvisoryAfterDelete(index);
        toast("Advisory deleted.");
      } catch (error) {
        if (actionVersion === request && adminEditorVisible()) toast(error.message);
      }
    });
    remove.setAttribute("aria-label", "Delete advisory: " + row.title);
    actions.append(edit, remove);
    item.append(actions);
    return item;
  });
  $("#admin-notices").replaceChildren(...(cards.length ? cards : [node("p", "No advisories yet.")]));
  return true;
}

export function resetAdvisoryEditor() {
  request++;
  clearEditor();
  $("#admin-notices").replaceChildren();
}

export function initAdvisories() {
  $("#retry-advisories").onclick = () => void showAdvisories();
  $("#advisory-cancel").onclick = clearEditor;
  $("#advisory-form").onsubmit = async event => {
    event.preventDefault();
    const title = $("#at").value.trim();
    const body = $("#ab").value.trim();
    const date = new Date($("#ae").value + ":00+08:00");
    if (title.length < 3 || body.length < 3 || !Number.isFinite(+date) || date <= new Date()) {
      toast("Enter a title and message of at least three characters, and an expiry in the future.");
      return;
    }
    const actionVersion = request;
    const editingId = editing;
    $("#advisory-save").disabled = true;
    try {
      await API.saveAdvisory(editingId, { title, body, severity: $("#as").value, expires_at: date.toISOString() });
      if (actionVersion !== request || editing !== editingId || !adminEditorVisible()) return;
      toast(editingId ? "Advisory updated." : "Advisory published.");
      clearEditor();
      await showAdvisoryEditor();
    } catch (error) {
      if (actionVersion === request && adminEditorVisible()) toast(error.message);
    } finally {
      if (actionVersion === request && editing === editingId) $("#advisory-save").disabled = false;
    }
  };
}
