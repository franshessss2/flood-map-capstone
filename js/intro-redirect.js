// A legacy version of the self-hosted walkthrough bundle contains an illustrative
// `#map` view. The live PPFM workspace is the application document, so preserve the
// intuitive same-origin handoff for old/shared intro URLs instead of ever showing it.
if (location.hash === "#map") location.replace("./index.html#map");
