import {$, $$, D, live} from "./config.js";
import {toast} from "./dom.js";
import {LS,seed} from "./api.js";
import {drawMap, mainMap as M, reportMap as R} from "./map.js";
import {drawStats} from "./stats.js";
import {drawAdmin} from "./admin.js";
import "./report.js";
const V=["map","report","stats","admin"];
function route(){
  const v=V.includes(location.hash.slice(1))?location.hash.slice(1):"map";
  V.forEach(x=>$("#v-"+x).hidden=x!==v);$$("nav a").forEach(a=>a.classList.toggle("on",a.hash==="#"+v));
  ({map:()=>{M.invalidateSize();return drawMap()},report:async()=>R.invalidateSize(),stats:drawStats,admin:drawAdmin})[v]().catch(e=>toast(e.message));
}
$("#fd").innerHTML=Object.entries(D).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join("");
$("#dep").innerHTML='<option value="">All depths</option>'+Object.entries(D).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join("");
$("#lg").innerHTML=Object.values(D).map(v=>`<span><i style="background:${v[1]}"></i>${v[0]}</span>`).reverse().join("")+'<span>Red shading: flood-prone area</span>';
["per","brg","dep"].forEach(i=>$("#"+i).onchange=()=>drawMap().catch(e=>toast(e.message)));
if(!live){$("#demo").hidden=false;if(!LS.get().length)seed()}
addEventListener("hashchange",route);route();
