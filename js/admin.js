import {CFG, $, dd, esc, live} from "./config.js";
import {fmt, imgTag, toast} from "./dom.js";
import {API, ok, clearSession} from "./api.js";
let authed=false,sel=null;
async function rain(){
  try{
    const j=await (await ok(await fetch("https://api.open-meteo.com/v1/forecast?latitude="+CFG.CENTER[0]+"&longitude="+CFG.CENTER[1]+"&hourly=precipitation&past_days=1&forecast_days=1&timezone=Asia%2FManila"))).json();
    const now=new Date().toLocaleString("sv",{timeZone:"Asia/Manila"}).slice(0,13).replace(" ","T"),i=j.hourly.time.findIndex(t=>t.startsWith(now));
    if(i<0)throw 0;$("#a4").textContent=j.hourly.precipitation.slice(Math.max(0,i-23),i+1).reduce((s,x)=>s+(x||0),0).toFixed(0)+" mm";
  }catch{$("#a4").textContent="n/a"}
}
let rowsA=[];
export async function drawAdmin(){
  $("#lf").hidden=authed;$("#ad").hidden=!authed;$("#le").hidden=!live;
  if(!authed)return;
  rowsA=await API.list(true);
  const c=s=>rowsA.filter(r=>r.status===s).length;$("#a1").textContent=c("pending");$("#a2").textContent=c("verified");$("#a3").textContent=c("rejected");
  $("#tb").innerHTML=rowsA.slice(0,200).map(r=>`<tr class="r${r.id===sel?" sel":""}" data-id="${esc(r.id)}"><td>${esc(r.barangay)}</td><td>${dd(r.depth)[0]}</td><td>${fmt(r.created_at)}</td><td><span class="tag ${esc(r.status)}">${esc(r.status)}</span></td></tr>`).join("")||'<tr><td colspan="4">No reports.</td></tr>';
  const r=rowsA.find(x=>x.id===sel);
  $("#dt").innerHTML=r?`${imgTag(r.photo)}<p><b>Brgy. ${esc(r.barangay)}</b><br>${dd(r.depth)[0]}<br>${fmt(r.created_at)}<br>Lat ${(+r.lat).toFixed(4)}, Lng ${(+r.lng).toFixed(4)}<br>${esc(r.note||"")}</p><button data-s="verified" class="p">Verify</button> <button data-s="rejected">Reject</button>`:"Select a report.";
  rain();
}
$("#tb").onclick=e=>{const t=e.target.closest("tr[data-id]");if(t){sel=t.dataset.id;drawAdmin()}};
$("#dt").onclick=async e=>{const b=e.target.closest("button[data-s]");if(!b||!sel)return;b.disabled=true;try{await API.setStatus(sel,b.dataset.s);toast(b.dataset.s==="verified"?"Verified":"Rejected");await drawAdmin()}catch(err){toast(err.message)}};
$("#lf").onsubmit=async e=>{e.preventDefault();try{await API.login($("#lem").value,$("#lpw").value);authed=true;$("#lpw").value="";drawAdmin()}catch(err){toast(err.message)}};
$("#lo").onclick=()=>{authed=false;clearSession();sel=null;drawAdmin()};
