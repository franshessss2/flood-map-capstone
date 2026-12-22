// MediaQueryList changed from the legacy addListener API to EventTarget listeners.
// Keep responsive behavior working in older Android System WebView builds while using
// the current API everywhere else.
export function listenToMediaQuery(query, listener) {
  if (typeof query?.addEventListener === "function") query.addEventListener("change", listener);
  else query?.addListener?.(listener);
}
