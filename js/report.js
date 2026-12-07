import {CFG, $} from "./config.js";
import {toast} from "./dom.js";
import {API} from "./api.js";
import {reportMap as R} from "./map.js";
let pin=null,pinMk=null;
function shrink(f){return new Promise((res,rej)=>{if(!f)return res(null);if(!/^image\//.test(f.type))return rej(new Error("Choose an image file"));const i=new Image();i.onload=()=>{const k=Math.min(1,800/Math.max(i.width,i.height)),c=document.createElement("canvas");c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);c.getContext("2d").drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(i.src);res(c.toDataURL("image/jpeg",.7))};i.onerror=()=>rej(new Error("Unreadable image"));i.src=URL.createObjectURL(f)})} // re-encoding strips EXIF
function setPin(la,ln){pin={lat:la,lng:ln};if(pinMk)pinMk.setLatLng([la,ln]);else pinMk=L.marker([la,ln]).addTo(R);R.setView([la,ln],Math.max(R.getZoom(),15))}
$("#gps").onclick=()=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>setPin(p.coords.latitude,p.coords.longitude),()=>toast("Location blocked. Tap the map instead."),{enableHighAccuracy:true,timeout:10000}):toast("Geolocation not supported");
$("#f").onsubmit=async e=>{
  e.preventDefault();if($("#hp").value)return;
  const B=CFG.BOUNDS,last=+(()=>{try{return localStorage.getItem("ppl")}catch{return 0}})()||0;
  if(Date.now()-last<6e4)return toast("Wait 60 seconds between reports.");
  if(!pin)return toast("Pin the location on the map first.");
  if(pin.lat<B[0][0]||pin.lat>B[1][0]||pin.lng<B[0][1]||pin.lng>B[1][1])return toast("Location is outside the Puerto Princesa area.");
  const btn=e.submitter;btn.disabled=true;
  try{
    const photo=await shrink($("#fp").files[0]);
    await API.add({barangay:$("#fb").value.trim().slice(0,60),lat:+pin.lat.toFixed(6),lng:+pin.lng.toFixed(6),depth:$("#fd").value,note:$("#fn").value.trim().slice(0,500)||null,photo});
    try{localStorage.setItem("ppl",Date.now())}catch{}
    e.target.reset();if(pinMk){R.removeLayer(pinMk);pinMk=null}pin=null;
    toast("Report sent. CDRRMO will verify it.");location.hash="#map";
  }catch(err){toast(err.message)}finally{btn.disabled=false}
};
R.on("click",e=>setPin(e.latlng.lat,e.latlng.lng));
