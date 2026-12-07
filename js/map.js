import {CFG, $, D, BRGY, dd, esc} from "./config.js";
import {cutoff, fmt, imgTag} from "./dom.js";
import {API} from "./api.js";
function mkMap(el){const m=L.map(el).setView(CFG.CENTER,12);L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"&copy; OpenStreetMap contributors"}).addTo(m);return m}
let layer,zone;
function popup(r){return `<b>Brgy. ${esc(r.barangay)}</b><br>${dd(r.depth)[0]}<br><small>${fmt(r.created_at)}</small>${r.note?"<br>"+esc(r.note):""}${imgTag(r.photo)?"<br>"+imgTag(r.photo).replace("<img",'<img style="max-width:200px"'):""}`}
export async function drawMap(){
  const ver=(await API.list(false)).filter(r=>r.status==="verified");
  const cut=cutoff($("#per").value),dep=$("#dep").value,br=$("#brg").value;
  const rows=ver.filter(r=>+new Date(r.created_at)>=cut&&(!dep||r.depth===dep)&&(!br||r.barangay===br));
  layer.clearLayers();zone.clearLayers();
  const cells={},c90=Date.now()-90*864e5;
  ver.filter(r=>+new Date(r.created_at)>=c90).forEach(r=>{const k=Math.round(r.lat/CFG.CELL)+","+Math.round(r.lng/CFG.CELL);(cells[k]=cells[k]||[]).push(r)});
  Object.values(cells).filter(c=>c.length>=CFG.PRONE_MIN).forEach(c=>{
    const la=c.reduce((s,r)=>s+r.lat,0)/c.length,ln=c.reduce((s,r)=>s+r.lng,0)/c.length;
    L.circle([la,ln],{radius:450,color:"#dc3b3b",weight:1,fillOpacity:.14}).bindTooltip(`Flood-prone area: ${c.length} verified reports in 90 days`).addTo(zone)});
  rows.forEach(r=>L.circleMarker([r.lat,r.lng],{radius:8,color:"#fff",weight:1.5,fillColor:dd(r.depth)[1],fillOpacity:.95}).bindPopup(popup(r)).addTo(layer));
  const by={};rows.forEach(r=>by[r.barangay]=(by[r.barangay]||0)+1);
  const top=Object.entries(by).sort((a,b)=>b[1]-a[1])[0];
  $("#k1").textContent=rows.length;$("#k2").textContent=Object.keys(by).length;$("#k3").textContent=top?top[0]:"-";
  const names=[...new Set([...BRGY,...ver.map(r=>r.barangay)])].sort(),cur=$("#brg").value;
  $("#brg").innerHTML='<option value="">All barangays</option>'+names.map(n=>`<option>${esc(n)}</option>`).join("");$("#brg").value=cur;
  $("#bl").innerHTML=names.map(n=>`<option value="${esc(n)}">`).join("");
}
export const mainMap=mkMap("map"), reportMap=mkMap("pin");
layer=L.layerGroup().addTo(mainMap);zone=L.layerGroup().addTo(mainMap);
