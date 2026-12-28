// Cloudflare calls this named callback after its explicit-rendering API has finished
// loading. Keeping the callback in a same-origin script avoids an inline handler and
// gives the report SPA a reliable boundary without using turnstile.ready().
if (globalThis.__ppfmTurnstileLoaded !== true) globalThis.__ppfmTurnstileLoaded = false;
globalThis.ppfmTurnstileLoaded = () => {
  globalThis.__ppfmTurnstileLoaded = true;
};
