// Daily OpenAI report for the 14 Snow Pass partner resorts.
// Called by api/daily-report.js, which Vercel Cron hits once each morning and
// the CDN caches until the next morning.
const {resorts}=require("../resorts.js");
const {generateNotes}=require("./resort-notes.js");
// Only resorts whose official site blocks direct reads (Cloudflare bot check on
// the ORDA sites) are looked up with paid AI web search. Everything else is read
// directly and for free by api/reports.js. Override with SNOWGO_AI_RESORTS=a,b,c.
const DEFAULT_AI_RESORTS=["gore","belleayre","whiteface"];
const aiIds=(process.env.SNOWGO_AI_RESORTS||"").split(",").map(s=>s.trim()).filter(Boolean);
const partners=resorts.filter(r=>r.pass&&(aiIds.length?aiIds:DEFAULT_AI_RESORTS).includes(r.id));
const validIds=new Set(partners.map(r=>r.id));
const domainsFor=r=>[r.url,r.reportUrl].filter(Boolean).flatMap(u=>{try{return [new URL(u).hostname.replace(/^www\./,"")]}catch{return []}});

function etDay(date=new Date()){
  return new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
}
function unknown(r,note="当日官方雪报待确认"){
  return {id:r.id,name:r.name,status:"unknown",trails:null,lifts:null,openTrails:[],openLifts:[],reportedAt:null,reportDay:null,stale:true,source:r.reportUrl||r.url,note};
}
function textOf(response){
  if(typeof response.output_text==="string") return response.output_text;
  for(const item of response.output||[]) for(const part of item.content||[]) if(part.type==="output_text"&&typeof part.text==="string") return part.text;
  return "";
}
// Evidence URLs: inline url_citation annotations plus the pages web search
// actually opened (web_search_call.action.sources). Structured JSON output
// usually carries no inline citations, so sources must be read as well.
function citationsOf(response){
  const out=[];
  for(const item of response.output||[]){
    for(const part of item.content||[]) for(const a of part.annotations||[]) if(a.type==="url_citation"&&typeof a.url==="string") out.push(a.url);
    if(item.type==="web_search_call") for(const src of item.action?.sources||[]) if(typeof src?.url==="string") out.push(src.url);
  }
  return [...new Set(out)];
}
function parseDay(s){
  if(typeof s!=="string") return null;
  const m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if(m) return m[1]+"-"+m[2]+"-"+m[3];
  const t=Date.parse(s);
  return Number.isFinite(t)?new Date(t).toISOString().slice(0,10):null;
}
// Drop inline markdown citation links the model appends, e.g. " ([site.com](https://...))".
function cleanNote(t){return t.replace(/\s*\(?\[[^\]]*\]\([^)]*\)\)?/g,"").replace(/\s+/g," ").trim().slice(0,220)}
function normalize(parsed,citations,now=new Date()){
  const byId=new Map();
  for(const x of Array.isArray(parsed?.reports)?parsed.reports:[]){
    if(!x||!validIds.has(x.id)||byId.has(x.id)) continue;
    const r=partners.find(y=>y.id===x.id),allowed=new Set(domainsFor(r));
    const official=u=>{try{return allowed.has(new URL(u).hostname.replace(/^www\./,""))}catch{return false}};
    const strip=u=>{try{const c=new URL(u);return c.origin+c.pathname}catch{return u}};
    const claimed=typeof x.sourceUrl==="string"&&official(x.sourceUrl)?citations.find(u=>official(u)&&strip(u)===strip(x.sourceUrl)):null;
    const citation=claimed||citations.find(official);
    if(!citation) continue;
    let source=citation;
    try{const c=new URL(citation);source=c.origin+c.pathname}catch{}
    const reportDay=parseDay(x.reportDay||x.reportedAt);
    const instant=typeof x.reportedAt==="string"?Date.parse(x.reportedAt):NaN;
    const fresh=Number.isFinite(instant)?now.getTime()-instant>=-86400000&&now.getTime()-instant<=86400000:reportDay===etDay(now);
    const status=["open","closed","planned","unknown"].includes(x.status)?x.status:"unknown";
    const safeNames=v=>Array.isArray(v)?[...new Set(v.filter(n=>typeof n==="string"&&n.trim()).map(n=>n.trim().slice(0,100)))].slice(0,100):[];
    const count=v=>Number.isInteger(v)&&v>=0&&v<=500?v:null;
    byId.set(x.id,{id:x.id,name:r.name,status,trails:count(x.trailsOpen),lifts:count(x.liftsOpen),openTrails:safeNames(x.openTrails),openLifts:safeNames(x.openLifts),reportedAt:typeof x.reportedAt==="string"?x.reportedAt:null,reportDay,stale:!fresh,source,note:typeof x.note==="string"?cleanNote(x.note):"OpenAI 搜索雪场官方当日运营信息；请以官网现场公告为准",message:typeof x.message==="string"?cleanNote(x.message).slice(0,80):"",messageEn:typeof x.messageEn==="string"?cleanNote(x.messageEn).slice(0,140):"",openingDate:typeof x.openingDate==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x.openingDate)&&x.openingDate>=etDay(now)?x.openingDate:null});
  }
  return Object.fromEntries(partners.map(r=>[r.id,byId.get(r.id)||unknown(r)]));
}
const SCHEMA={type:"object",additionalProperties:false,properties:{
  status:{type:"string",enum:["open","closed","planned","unknown"]},
  trailsOpen:{type:["integer","null"]},
  liftsOpen:{type:["integer","null"]},
  openTrails:{type:"array",items:{type:"string"}},
  openLifts:{type:"array",items:{type:"string"}},
  reportedAt:{type:["string","null"]},
  reportDay:{type:["string","null"]},
  sourceUrl:{type:["string","null"]},
  note:{type:"string"},
  message:{type:"string"},
  messageEn:{type:"string"},
  openingDate:{type:["string","null"]}
},required:["status","trailsOpen","liftsOpen","openTrails","openLifts","reportedAt","reportDay","sourceUrl","note","message","messageEn","openingDate"]};

function promptFor(r,today){
  return [
    "Find today's official operating status for one ski area: "+r.name+" ("+r.region+").",
    "Date reference: "+today+" (America/New_York); use the resort's local date when the source states one.",
    "Search the resort's official mountain/snow report or official operations page: "+(r.reportUrl||r.url)+" (official site: "+r.url+"). Use only the official resort domain.",
    "Treat this as evidence extraction, not prediction. Do not infer that trails or lifts are open from season-opening dates, forecasts, marketing text, old reports, or a resort being generally open.",
    "status=open only when an official source explicitly says the resort is operating/open for the report date (open lifts/trails listed for that date count). closed only when it explicitly says closed/not operating for that date. planned only for an explicit future opening plan. Otherwise unknown.",
    "Counts must be explicit numbers from the dated report; otherwise null. List only named trails/lifts explicitly reported open. Never invent a trail, lift, grooming status, queue time, or timestamp.",
    "reportedAt: the source's exact report timestamp when available, otherwise the report date as YYYY-MM-DD. reportDay: YYYY-MM-DD or null. If the source is older than today, set status unknown unless it explicitly reports the requested date.",
    "sourceUrl must be the official page you actually read. Keep note short and factual (Chinese preferred, at most one sentence).",
    "message: ONE plain Chinese sentence (at most 40 Chinese characters) with what the resort itself says now: open/closed today and the stated reason (rain, warm temperatures, wind, not enough snow…), or when it plans to open/reopen. Empty string if the official page says nothing about this. messageEn: the same sentence in plain English (at most 15 words). openingDate: YYYY-MM-DD only for an explicitly stated upcoming opening/reopening date this season, else null."
  ].join("\n");
}
const model=()=>process.env.OPENAI_MODEL||"gpt-6.1-terra";

async function askOne(r,apiKey,today,fetchImpl=fetch,timeoutMs=55000){
  const body={
    model:model(),
    tools:[{type:"web_search",search_context_size:"low",filters:{allowed_domains:domainsFor(r)}}],
    tool_choice:"required",
    max_tool_calls:1,
    include:["web_search_call.action.sources"],
    input:promptFor(r,today),
    text:{format:{type:"json_schema",name:"snowgo_resort_report",strict:true,schema:SCHEMA}}
  };
  const response=await fetchImpl("https://api.openai.com/v1/responses",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(timeoutMs)});
  if(!response.ok){
    const detail=(await response.text().catch(()=>"")).slice(0,300);
    throw Object.assign(new Error("OpenAI "+response.status+" for "+r.id+": "+detail),{status:response.status===429?429:502,reason:"HTTP "+response.status});
  }
  const payload=await response.json();
  let parsed;try{parsed=JSON.parse(textOf(payload))}catch{throw Object.assign(new Error("OpenAI returned invalid JSON for "+r.id),{status:502,reason:"invalid JSON"})}
  return {record:{...parsed,id:r.id},citations:citationsOf(payload)};
}

// One small request per resort, all in parallel: a slow or failing resort no
// longer turns the whole report into "unavailable", and total latency is the
// slowest single resort instead of 14 sequential searches.
async function generate(now=new Date(),fetchImpl=fetch){
  const apiKey=process.env.OPENAI_API_KEY;
  if(!apiKey) throw Object.assign(new Error("OpenAI API key is not configured"),{status:503});
  const today=etDay(now);
  const reasonOf=e=>e?.reason||(e?.name==="TimeoutError"||e?.name==="AbortError"?"timeout":"network");
  const records=[],citations=[],errors=[],reasons={};
  const run=async list=>{
    const results=await Promise.allSettled(list.map(r=>askOne(r,apiKey,today,fetchImpl)));
    const failed=[];
    results.forEach((x,i)=>{
      if(x.status==="fulfilled"){records.push(x.value.record);citations.push(...x.value.citations);delete reasons[list[i].id]}
      else{failed.push(list[i]);reasons[list[i].id]=reasonOf(x.reason);console.error("[daily-report]",list[i].id,reasons[list[i].id],x.reason?.message||"")}
    });
    return failed;
  };
  // "雪场说" for the other pass resorts: free page reads + one small call, never fatal.
  const notesJob=generateNotes(apiKey,today,fetchImpl,process.env.OPENAI_NOTES_MODEL||model()).catch(e=>{console.error("[daily-report] notes",e?.message||e);return {}});
  // Retry failed resorts once (timeouts and rate limits are usually transient).
  const retry=await run(partners);
  if(retry.length) for(const r of await run(retry)) errors.push(r.id);
  if(errors.length===partners.length) throw Object.assign(new Error("All resort lookups failed"),{status:502});
  const reports=normalize({reports:records},citations,now);
  for(const id of errors) reports[id]=unknown(partners.find(r=>r.id===id),"本次查询失败；开放状态待确认");
  const notes=await notesJob;
  for(const [id,x] of Object.entries(reports))if(x.message||x.openingDate)notes[id]={message:x.message||"",messageEn:x.messageEn||"",openingDate:x.openingDate||null,source:x.source,checkedDay:today};
  return {generatedAt:now.toISOString(),reportDay:today,source:"OpenAI web search restricted to official resort domains",failed:errors,errors:reasons,reports,notes};
}
module.exports={generate,normalize,unknown,etDay};
