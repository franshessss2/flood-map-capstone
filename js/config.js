export const CFG={
  SUPABASE_URL:"",            // e.g. https://xxxx.supabase.co  (empty = demo mode)
  SUPABASE_KEY:"",            // anon public key
  DEMO_ADMIN_PASSWORD:"cdrrmo-demo", // demo mode only. Not security.
  CENTER:[9.7392,118.7353],
  BOUNDS:[[9.3,118.2],[10.3,119.3]],
  PRONE_MIN:3,                // verified reports in one cell within 90 days => flood-prone
  CELL:0.005                  // ~550 m
};
export const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
export const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const D={ankle:["Ankle","#c58a2b"],knee:["Knee","#f0a53a"],waist:["Waist","#e9692c"],chest:["Chest or higher","#dc3b3b"]};
export const dd=k=>D[k]||D.ankle;
export const BRGY=["San Manuel","Sicsican","Bancao-Bancao","Mandaragat","Tiniguiban","San Pedro"];
export const live=!!CFG.SUPABASE_URL;
