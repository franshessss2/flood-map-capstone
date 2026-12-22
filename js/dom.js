import { D } from "./config.js";

export const $ = selector => document.querySelector(selector);
export const $$ = selector => Array.from(document.querySelectorAll(selector));
export const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
export const dd = key => hasOwn(D, key) ? D[key] : D.ankle;

// Element.replaceChildren() and Object.hasOwn() arrived after the oldest Android
// System WebView versions that can still host the wrapper. Keep the app's existing
// DOM construction calls and object guards usable when those convenience APIs are absent.
const LegacyElement = globalThis.Element;
if (typeof LegacyElement === "function" && typeof LegacyElement.prototype.replaceChildren !== "function") {
  LegacyElement.prototype.replaceChildren = function(...children) {
    while (this.firstChild) this.removeChild(this.firstChild);
    for (const child of children) this.appendChild(child);
  };
}

// Android 8 is still supported by the native wrapper, and its unupdated WebView can
// provide fetch and AbortController without the newer AbortSignal.timeout() helper.
// Returning undefined leaves fetch usable if a particularly old provider lacks both.
export function timeoutSignal(milliseconds) {
  const nativeTimeout = globalThis.AbortSignal?.timeout;
  if (typeof nativeTimeout === "function") return nativeTimeout.call(globalThis.AbortSignal, milliseconds);
  if (typeof globalThis.AbortController !== "function") return undefined;
  const controller = new globalThis.AbortController();
  setTimeout(() => controller.abort(), milliseconds);
  return controller.signal;
}

export function node(tag, text, className) {
  const item = document.createElement(tag);
  if (text != null) item.textContent = text;
  if (className) item.className = className;
  return item;
}

export function button(text, onClick, className) {
  const item = node("button", text, className);
  item.type = "button";
  item.addEventListener("click", onClick);
  return item;
}

export function options(select, entries, firstLabel) {
  const selected = select.value;
  const items = entries.map(([value, name]) => new Option(name, value));
  if (firstLabel != null) items.unshift(new Option(firstLabel, ""));
  select.replaceChildren(...items);
  if (items.some(item => item.value === selected)) select.value = selected;
}

let toastTimer;
let toastPreviousFocus;
export function toast(message) {
  const element = $("#toast");
  // A new status can arrive while the dismiss control has focus. Keep the original
  // trigger so dismissing the replacement message never leaves focus in hidden toast UI.
  if (document.activeElement !== $("#toast-dismiss")) toastPreviousFocus = document.activeElement;
  $("#toast-message").textContent = String(message);
  $("#toast-dismiss").disabled = false;
  element.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(dismissToast, 5000);
}

export function dismissToast() {
  const element = $("#toast");
  clearTimeout(toastTimer);
  toastTimer = null;
  element.classList.remove("visible");
  $("#toast-message").textContent = "";
  $("#toast-dismiss").disabled = true;
  if (document.activeElement === $("#toast-dismiss") && toastPreviousFocus?.isConnected) toastPreviousFocus.focus();
  toastPreviousFocus = null;
}

const manila = new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short"
});
const manilaDay = new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila", dateStyle: "medium"
});
export function fmt(value) {
  const date = new Date(value);
  return value && Number.isFinite(+date) ? manila.format(date) : "—";
}

// Public report records carry a reviewer-released reporting day, not the raw submission time.
export function fmtDay(value) {
  const date = new Date(value);
  return value && Number.isFinite(+date) ? manilaDay.format(date) : "—";
}

export function loadScript(url, ready) {
  if (ready()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = node("script");
    script.src = url;
    script.async = true;
    const timer = setTimeout(() => {
      script.remove();
      reject(new Error("A required service did not load. Try again online."));
    }, 15000);
    script.onload = () => {
      clearTimeout(timer);
      if (ready()) resolve();
      else reject(new Error("A required service could not initialize."));
    };
    script.onerror = () => {
      clearTimeout(timer);
      script.remove();
      reject(new Error("A required service could not load. Try again online."));
    };
    document.head.append(script);
  });
}
