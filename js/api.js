import {CFG, D, live} from "./config.js";
import {toast} from "./dom.js";
let token=null;
export function clearSession(){token=null}
export const LS={get(){try{return JSON.parse(localStorage.getItem("ppfm")||"[]")}catch{return[]}},set(a){try{localStorage.setItem("ppfm",JSON.stringify(a))}catch{toast("Browser storage full. Use smaller photos.")}}};
const H=()=>({apikey:CFG.SUPABASE_KEY,Authorization:"Bearer "+(token||CFG.SUPABASE_KEY),"Content-Type":"application/json"});
const U=p=>CFG.SUPABASE_URL+p;
export async function ok(r){if(!r.ok)throw new Error("Request failed ("+r.status+")");return r}
export const API={
  async list(admin){
    if(!live)return LS.get();
    const q=admin&&token?"":"&status=eq.verified";
    return (await ok(await fetch(U("/rest/v1/reports?select=*&order=created_at.desc&limit=2000"+q),{headers:H()}))).json();
  },
  async add(o){
    if(!live){const a=LS.get();a.unshift({...o,id:crypto.randomUUID(),status:"pending",created_at:new Date().toISOString()});return LS.set(a)}
    await ok(await fetch(U("/rest/v1/reports"),{method:"POST",headers:{...H(),Prefer:"return=minimal"},body:JSON.stringify({...o,status:"pending"})}));
  },
  async setStatus(id,status){
    if(!live){LS.set(LS.get().map(r=>r.id===id?{...r,status}:r));return}
    await ok(await fetch(U("/rest/v1/reports?id=eq."+encodeURIComponent(id)),{method:"PATCH",headers:{...H(),Prefer:"return=minimal"},body:JSON.stringify({status,reviewed_at:new Date().toISOString()})}));
  },
  async login(email,pw){
    if(!live){if(pw!==CFG.DEMO_ADMIN_PASSWORD)throw new Error("Wrong password");return}
    const r=await ok(await fetch(U("/auth/v1/token?grant_type=password"),{method:"POST",headers:{apikey:CFG.SUPABASE_KEY,"Content-Type":"application/json"},body:JSON.stringify({email,password:pw})}));
    token=(await r.json()).access_token;
  }
};
export function seed(){
  const b=[["San Manuel",9.7612,118.7421],["Sicsican",9.792,118.727],["Bancao-Bancao",9.733,118.748],["Mandaragat",9.748,118.751],["Tiniguiban",9.745,118.739],["San Pedro",9.755,118.733]]; // placeholder coordinates
  const w=[6,4,1,3,2,1];let s=7;const r=()=>(s=s*16807%2147483647)/2147483647,a=[];
  b.forEach((x,i)=>{for(let j=0;j<w[i];j++)a.push({id:crypto.randomUUID(),barangay:x[0],lat:x[1]+(r()-.5)*.004,lng:x[2]+(r()-.5)*.004,depth:Object.keys(D)[Math.floor(r()*4)],note:"Demo report",photo:null,status:r()<.8?"verified":"pending",created_at:new Date(Date.now()-r()*60*864e5).toISOString()})});
  LS.set(a);
}

