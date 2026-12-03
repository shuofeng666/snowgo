// "雪场说": a short Chinese summary of what each resort itself says today
// (why it is closed, when it plans to open, weather holds...).
// Pages are read directly for free; one small OpenAI call without web search
// turns the extracted sentences into one line per resort.
const {resorts}=require("../resorts.js");
const decode=s=>s.replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#(?:39|039|8217);|&apos;|&rsquo;|&lsquo;/gi,"’").replace(/&nbsp;/gi," ").replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/&#8211;|&ndash;/gi,"–").replace(/&#8212;|&mdash;/gi,"—");
function plain(html){return decode(String(html).replace(/<(script|style|noscript|svg|nav|footer|header|form)\b[^>]*>[\s\S]*?<\/\1>/gi," ").replace(/<(br|\/p|\/div|\/li|\/h\d)\b[^>]*>/gi,". ").replace(/<[^>]+>/g," ")).replace(/\s+/g," ").trim()}
const STRONG=/\b(closed|closing|opening day|open(?:ing)? (?:on|for|this|next|tomorrow|today|friday|saturday|sunday|monday|tuesday|wednesday|thursday)|reopen|delay|postpone|cancel|rain|wind hold|weather|snowmaking|making snow|temperatures?|season|stay tuned|first chair|hours today|operating|getting ready|around the corner|last updated|updated|we are open|we will be open|will open|open today|not open)\b/i;
const NOISE=/(sign up|newsletter|subscribe|cookie|privacy|gift card|shop now|buy now|copyright|all rights|follow us|careers|job|webcam|lodging|book now|season pass(?:es)? on sale|deals)/i;
// Pick the sentences most likely to carry today's message, capped for cost.
function snippets(html,limit=1400){
  const t=plain(html),seen=new Set();
  const list=t.split(/(?<=[.!?])\s+/).map(s=>s.trim()).filter(s=>s.length>=25&&s.length<=360&&!NOISE.test(s));
  const scored=list.map((s,i)=>({s,i,score:(STRONG.test(s)?3:0)+(/\b(today|tomorrow|this (?:week|weekend)|\d{1,2}\/\d{1,2}|(?:jan|feb|mar|apr|nov|dec)[a-z]*\.? \d{1,2})\b/i.test(s)?2:0)+(/\b(trail|lift|base|inches|snow)\b/i.test(s)?1:0)})).filter(x=>x.score>=3);
  scored.sort((a,b)=>b.score-a.score||a.i-b.i);
  const out=[];let n=0;
  for(const x of scored){const k=x.s.toLowerCase();if(seen.has(k))continue;seen.add(k);if(n+x.s.length>limit)break;out.push(x);n+=x.s.length}
  return out.sort((a,b)=>a.i-b.i).map(x=>x.s).join(" ");
}
const DEFAULT_SKIP=["gore","belleayre","whiteface"]; // these come from the web-search report
const targets=()=>resorts.filter(r=>r.pass&&!DEFAULT_SKIP.includes(r.id));
async function readPage(r,fetchImpl=fetch){
  for(const url of [...new Set([r.reportUrl,r.url].filter(Boolean))]){
    try{
      const res=await fetchImpl(url,{signal:AbortSignal.timeout(8000),headers:{"User-Agent":"Mozilla/5.0 (compatible; SnowGo/0.7; +https://github.com/shuofeng666/snowgo)"}});
      if(!res.ok)continue;
      const text=snippets(await res.text());
      if(text)return {url,text};
    }catch{}
  }
  return null;
}
const SCHEMA={type:"object",additionalProperties:false,properties:{resorts:{type:"array",items:{type:"object",additionalProperties:false,properties:{
  id:{type:"string"},message:{type:"string"},messageEn:{type:"string"},openingDate:{type:["string","null"]}
},required:["id","message","messageEn","openingDate"]}}},required:["resorts"]};
function prompt(pages,today){
  return [
   "Today is "+today+" (America/New_York). Below are sentences copied from each ski area's own official website.",
   "For each resort write `message`: ONE short plain Chinese sentence (at most 40 Chinese characters) saying what the resort itself says about operating now: whether it is open or closed today, the reason (rain, warm temperatures, wind, not enough snow, end of season…), or when it plans to open / reopen.",
   "`messageEn`: the same sentence in plain English (at most 15 words), or empty string when message is empty.",
   "Use only facts stated in that resort's text. No guesses, no marketing, no advice. If the text says nothing useful about current operations, return an empty string.",
   "Ignore statements that are clearly about a past date or a previous season.",
   "`openingDate`: YYYY-MM-DD only if the text explicitly gives a future (or today's) opening or reopening date for this season; otherwise null.",
   "Return every resort id exactly once.",
   ...pages.map(p=>"\n### id="+p.id+" ("+p.name+")\n"+p.text)
  ].join("\n");
}
const textOf=r=>typeof r.output_text==="string"?r.output_text:(r.output||[]).flatMap(i=>i.content||[]).find(c=>c.type==="output_text")?.text||"";
function clean(parsed,pages,today){
  const ok=new Map(pages.map(p=>[p.id,p])),out={};
  for(const x of Array.isArray(parsed?.resorts)?parsed.resorts:[]){
    if(!x||!ok.has(x.id)||out[x.id])continue;
    const message=typeof x.message==="string"?x.message.replace(/\s+/g," ").trim().slice(0,80):"";
    const openingDate=typeof x.openingDate==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x.openingDate)&&x.openingDate>=today?x.openingDate:null;
    const messageEn=message&&typeof x.messageEn==="string"?x.messageEn.replace(/\s+/g," ").trim().slice(0,140):"";
    if(!message&&!openingDate)continue;
    out[x.id]={message,messageEn,openingDate,source:ok.get(x.id).url,checkedDay:today};
  }
  return out;
}
async function generateNotes(apiKey,today,fetchImpl=fetch,model){
  const read=await Promise.all(targets().map(async r=>{const p=await readPage(r,fetchImpl);return p&&{id:r.id,name:r.name,...p}}));
  const pages=read.filter(Boolean);
  if(!pages.length)return {};
  const response=await fetchImpl("https://api.openai.com/v1/responses",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},signal:AbortSignal.timeout(45000),body:JSON.stringify({
    model,input:prompt(pages,today),max_output_tokens:1500,
    text:{format:{type:"json_schema",name:"snowgo_resort_notes",strict:true,schema:SCHEMA}}
  })});
  if(!response.ok)throw new Error("OpenAI notes "+response.status);
  return clean(JSON.parse(textOf(await response.json())),pages,today);
}
module.exports={snippets,plain,clean,prompt,targets,generateNotes};
