import {$} from "./config.js";
let toastT;export const toast=m=>{const t=$("#toast");t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,3500)};
export function cutoff(p){const n=new Date();if(p==="day")return new Date(n.getFullYear(),n.getMonth(),n.getDate()).getTime();return p==="week"?Date.now()-7*864e5:p==="month"?Date.now()-30*864e5:0}
export const fmt=t=>new Date(t).toLocaleString([], {month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
export const imgTag=p=>typeof p==="string"&&p.startsWith("data:image/jpeg;base64,")?`<img alt="Flood photo" src="${p}">`:"";
