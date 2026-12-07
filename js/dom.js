import { D } from "./config.js";

export const $ = selector => document.querySelector(selector);
export const $$ = selector => Array.from(document.querySelectorAll(selector));
export const dd = key => Object.hasOwn(D, key) ? D[key] : D.ankle;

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
export function toast(message) {
  const element = $("#toast");
  element.textContent = String(message);
  element.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove("visible"), 4800);
}

const manila = new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short"
});
export function fmt(value) {
  const date = new Date(value);
  return value && Number.isFinite(+date) ? manila.format(date) : "—";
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
