// One saved copy of the daily report per day in Supabase (table sg_daily_report).
// Reading is free; the paid OpenAI lookup only runs when today's copy is missing.
// If the table has not been created yet, everything quietly falls back to the old
// behaviour (CDN cache only).
const {publicConfig}=require("../api/cloud-config.js");
const REFRESH_MINUTE=7*60+40; // new report each day after 7:40 a.m. New York time
// The report "day" starts at 7:40 a.m. ET: before that, yesterday's copy is used.
function reportSlot(now=new Date()){
  return new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(now.getTime()-REFRESH_MINUTE*60000));
}
function headers(key){return {apikey:key,"Content-Type":"application/json",Accept:"application/json"}}
async function load(day,fetchImpl=fetch,cfg=publicConfig()){
  if(!cfg.url)return null;
  try{
    const r=await fetchImpl(cfg.url+"/rest/v1/sg_daily_report?select=data&day=eq."+encodeURIComponent(day),{headers:headers(cfg.key),signal:AbortSignal.timeout(5000)});
    if(!r.ok)return null;
    const rows=await r.json();
    return Array.isArray(rows)&&rows[0]&&rows[0].data&&typeof rows[0].data==="object"?rows[0].data:null;
  }catch{return null}
}
async function save(day,data,fetchImpl=fetch,cfg=publicConfig()){
  if(!cfg.url)return false;
  try{
    const r=await fetchImpl(cfg.url+"/rest/v1/rpc/sg_save_daily_report",{method:"POST",headers:headers(cfg.key),body:JSON.stringify({p_day:day,p_data:data}),signal:AbortSignal.timeout(5000)});
    return r.ok&&(await r.json())===true;
  }catch{return false}
}
module.exports={reportSlot,load,save,REFRESH_MINUTE};
