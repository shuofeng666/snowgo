// Serves the daily Snow Pass report. Vercel Cron requests it once each morning
// (vercel.json); the CDN then caches it until the next morning, so normal app
// visits read the cached copy instead of calling OpenAI again.
const {generate,unknown,etDay}=require("../lib/daily-report");
const {resorts}=require("../resorts.js");
const store=require("../lib/report-store.js");
const REFRESH_MINUTE=7*60+40; // 7:40 a.m. New York time
function secondsUntilRefresh(now=new Date()){
  const p=Object.fromEntries(new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now).map(x=>[x.type,x.value]));
  const minute=Number(p.hour)*60+Number(p.minute);
  const wait=(REFRESH_MINUTE-minute+1440)%1440||1440;
  return Math.max(600,wait*60);
}
module.exports=async(req,res)=>{
  if(req.method!=="GET"){res.setHeader("Allow","GET");res.setHeader("Cache-Control","no-store");return res.status(405).json({error:"Method not allowed"})}
  if(typeof req.url!=="string"||new URL(req.url,"https://snowgo.invalid").search){res.setHeader("Cache-Control","no-store");return res.status(404).json({error:"Not found"})}
  try{
    // Latest copy from this week's lookup day saved? Serve it: no OpenAI call, whatever the CDN did.
    const slot=store.reportSlot();
    const saved=await store.load(slot);
    if(saved){res.setHeader("Cache-Control","public, s-maxage="+secondsUntilRefresh()+", stale-while-revalidate=0");return res.status(200).json(saved)}
    const data=await generate();
    const kept=await store.save(store.reportDay(),data);
    // Saved: done for the day. Not saved (table missing) and some resorts failed: retry in 2 hours.
    const ttl=!kept&&data.failed.length?Math.min(7200,secondsUntilRefresh()):secondsUntilRefresh();
    res.setHeader("Cache-Control","public, s-maxage="+ttl+", stale-while-revalidate=0");
    return res.status(200).json(data);
  }catch(e){
    console.error("[daily-report] failed:",e?.message||e);
    // Cache the failure for 3 hours so a broken setup cannot cause repeated billable retries.
    const data={generatedAt:new Date().toISOString(),reportDay:etDay(),source:"OpenAI daily report unavailable",error:"Daily report unavailable",failed:[],reports:Object.fromEntries(resorts.filter(r=>r.pass).map(r=>[r.id,unknown(r,"日报暂不可用；开放状态待确认")]))};
    res.setHeader("Cache-Control","public, s-maxage=10800, stale-while-revalidate=0");
    return res.status(200).json(data);
  }
};
module.exports.secondsUntilRefresh=secondsUntilRefresh;
