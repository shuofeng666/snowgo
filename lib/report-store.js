// One saved copy of the daily report per day in Supabase (table sg_daily_report).
// Reading is free; the paid OpenAI lookup is off unless SNOWGO_REPORT_DAYS is set (see lookupDays).
// No paid lookup without a "yes" from the database (weekly cap); if the database
// cannot be reached, the app shows the last saved copy or "unconfirmed" instead.
const {publicConfig}=require("../api/cloud-config.js");
const REFRESH_MINUTE=7*60+40; // new report each day after 7:40 a.m. New York time
// The report "day" starts at 7:40 a.m. ET: before that, yesterday's copy is used.
const fmt=d=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
function reportDay(now=new Date()){return fmt(new Date(now.getTime()-REFRESH_MINUTE*60000))}
// Paid lookups are OFF by default (resort info is now checked by hand every 3 days and
// saved with sg_save_daily_report). To turn them back on, set SNOWGO_REPORT_DAYS to New York
// weekdays (0 = Sunday), e.g. SNOWGO_REPORT_DAYS=2,5, and add a cron back to vercel.json.
function lookupDays(env=process.env){if(!String(env.SNOWGO_REPORT_DAYS||"").trim())return [];const d=String(env.SNOWGO_REPORT_DAYS).split(",").map(Number).filter(n=>Number.isInteger(n)&&n>=0&&n<=6);return [...new Set(d)]}
// The most recent lookup day on or before today's report day.
function reportSlot(now=new Date(),days=lookupDays()){
  const today=reportDay(now);let d=new Date(today+"T12:00:00Z");
  for(let i=0;i<7;i++){if(days.includes(d.getUTCDay()))return d.toISOString().slice(0,10);d=new Date(d.getTime()-864e5)}
  return today;
}
function headers(key){return {apikey:key,"Content-Type":"application/json",Accept:"application/json"}}
async function load(day,fetchImpl=fetch,cfg=publicConfig()){
  if(!cfg.url)return null;
  try{
    const r=await fetchImpl(cfg.url+"/rest/v1/sg_daily_report?select=data&order=day.desc&limit=1&day=gte."+encodeURIComponent(day),{headers:headers(cfg.key),signal:AbortSignal.timeout(5000)});
    if(!r.ok)return null;
    const rows=await r.json();
    return Array.isArray(rows)&&rows[0]&&rows[0].data&&typeof rows[0].data==="object"?rows[0].data:null;
  }catch{return null}
}
// Latest saved copy of any day (used when no paid lookup is allowed).
async function latest(fetchImpl=fetch,cfg=publicConfig()){return load("2000-01-01",fetchImpl,cfg)}
// Ask the database for permission before a paid lookup. Hard rule: at most 2 per
// week and 1 per day, enforced in the database. Any problem means "no".
async function claim(fetchImpl=fetch,cfg=publicConfig()){
  if(!cfg.url)return false;
  try{
    const r=await fetchImpl(cfg.url+"/rest/v1/rpc/sg_claim_report_run",{method:"POST",headers:headers(cfg.key),body:"{}",signal:AbortSignal.timeout(5000)});
    return r.ok&&(await r.json())===true;
  }catch{return false}
}
async function save(day,data,fetchImpl=fetch,cfg=publicConfig()){
  if(!cfg.url)return false;
  try{
    const r=await fetchImpl(cfg.url+"/rest/v1/rpc/sg_save_daily_report",{method:"POST",headers:headers(cfg.key),body:JSON.stringify({p_day:day,p_data:data}),signal:AbortSignal.timeout(5000)});
    return r.ok&&(await r.json())===true;
  }catch{return false}
}
module.exports={reportSlot,reportDay,lookupDays,load,latest,claim,save,REFRESH_MINUTE};
