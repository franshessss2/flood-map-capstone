import {$, esc} from "./config.js";
import {cutoff} from "./dom.js";
import {API} from "./api.js";
function bars(sel,e){const mx=Math.max(1,...e.map(x=>x[1]));$(sel).innerHTML=e.map(([k,n])=>`<div class="br"><span>${esc(k)}</span><i style="width:${n/mx*100}%"></i><b>${n}</b></div>`).join("")||"<p>No verified reports yet.</p>"}
export async function drawStats(){
  const v=(await API.list(false)).filter(r=>r.status==="verified"),m=cutoff("month"),by={},mo={};
  v.filter(r=>+new Date(r.created_at)>=m).forEach(r=>by[r.barangay]=(by[r.barangay]||0)+1);
  v.forEach(r=>{const k=String(r.created_at).slice(0,7);mo[k]=(mo[k]||0)+1});
  bars("#sb",Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,10));bars("#sm",Object.entries(mo).sort().slice(-6));
}
