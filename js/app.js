import { $, $$, node, options, toast } from "./dom.js";
import { CFG, D, live } from "./config.js";
import { seedDemo } from "./api.js";
import { drawMap, initNames } from "./map.js";
import { initReport, showReport } from "./report.js";
import { drawStats } from "./stats.js";
import { initAdmin, showAdmin } from "./admin.js";
import { initAdvisories, showAdvisories } from "./advisories.js";
import { initIdentity } from "./identity.js";

const views = {
  map: drawMap,
  report: showReport,
  stats: drawStats,
  advisories: showAdvisories,
  admin: showAdmin,
  privacy: () => {},
  accessibility: () => {}
};

function route(focus = false) {
  const hash = location.hash.slice(1);
  const current = Object.hasOwn(views, hash) ? hash : "map";
  for (const name of Object.keys(views)) $("#v-" + name).hidden = name !== current;
  for (const link of $$("nav a, footer a")) {
    if (link.hash === "#" + current) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (focus) {
    const heading = $("#v-" + current + " h2");
    heading.tabIndex = -1;
    heading.focus();
  }
  Promise.resolve(views[current]()).catch(error => toast(error.message));
}

const depths = Object.entries(D);
options($("#fd"), depths.map(([key, [name]]) => [key, name]));
options($("#dep"), depths.map(([key, [name]]) => [key, name]), "All depths");
const legend = depths.map(([key, [name]]) => {
  const item = node("span");
  const dot = node("i", null, "depth-" + key);
  dot.setAttribute("aria-hidden", "true");
  item.append(dot, name);
  return item;
});
$("#lg").append(...legend, node("span", "Numbered circles group nearby reports"),
  node("span", "Red shading: " + CFG.PRONE_MIN + "+ verified reports in " + CFG.PRONE_DAYS + " days"));

for (const id of ["per", "brg", "dep"]) $("#" + id).onchange = () => drawMap().catch(error => toast(error.message));
$("#skip").onclick = event => { event.preventDefault(); $("#main").focus(); };
$("#demo").hidden = live;
try { seedDemo(); } catch (error) { toast(error.message); }
initIdentity();
initReport();
initAdmin();
initAdvisories();
void initNames();
window.addEventListener("hashchange", () => route(true));
window.addEventListener("online", () => {
  if (!$("#v-map").hidden) void drawMap().catch(error => toast(error.message));
});
route();
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js", { type: "module" })
    .catch(error => console.warn("Offline app installation is unavailable.", error.message));
}
