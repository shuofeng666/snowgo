// Vercel-compatible API; used by the local server too. Fail closed on missing data.
const {resorts}=require("../resorts.js");
const decode=s=>s.replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#(?:39|8217);|&apos;|&rsquo;/gi,"’").replace(/&nbsp;/gi," ").replace(/&lt;/gi,"<").replace(/&gt;/gi,">");
function plain(html){return decode(html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi," ").replace(/<[^>]+>/g," ")).replace(/\s+/g," ").trim()}
function parse(r,html,now=Date.now()){
 const t=plain(html),get=re=>t.match(re)?.[1]??null,num=re=>{const v=get(re);return v===null?null:Number(v)};
 let trails=null,lifts=null,base=null,reportedAt=null,openTrails=[],openLifts=[];
 if(r.adapter==="orda"){
  trails=num(/\bTrails Open\s*:?\s*(\d+)\b/i)??num(/\bTrails\s+(\d+)\s+of\s+\d+/i);lifts=num(/\bLifts Open\s*:?\s*(\d+)\b/i)??num(/\bLifts\s+(\d+)\s+of\s+\d+/i);
  base=get(/Base Depth\s*:\s*(\d+(?:\.\d+)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?\s*(?:in\.?|"))/i);
  reportedAt=get(/Reported Conditions for\s+([A-Za-z]+,\s+[A-Za-z]+\s+\d{1,2},\s+\d{4}\s+at\s+\d{1,2}:\d{2}\s+[ap]m)/i)??get(/(\d{1,2}:\d{2}\s*[AP]M\s*,\s*[A-Za-z]+\s+\d{1,2},\s+\d{4})/i);
  // ORDA printable report has status icon alt text: "Trail name is open".
  const tags=[...html.matchAll(/<img\b[^>]*\balt\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/gi)].map(m=>decode(m[1]??m[2]));
  const cut=tags.findIndex(s=>/^Easier$/i.test(s)||/^More Difficult$/i.test(s));
  if(cut>=0){const collect=a=>[...new Set(a.map(s=>s.match(/^(.+?) is open$/i)?.[1]).filter(Boolean))];openLifts=collect(tags.slice(0,cut));openTrails=collect(tags.slice(cut))}
 }else if(r.adapter==="oak"){
  trails=num(/Total Trails Open\s*:?\s*(\d+)/i);lifts=num(/Total Lifts Open\s*:?\s*(\d+)/i);
  base=get(/Base Depth Range\s*:?\s*(\d+(?:\s*[-–]\s*\d+)?)/i);if(base!==null)base+='″';
  reportedAt=get(/Date\s*\/\s*Time\s*(\d{1,2}\.\d{1,2}\.\d{4})/i);
 }else if(r.adapter==="butternut"){
  trails=num(/\bOpen Trails\s*:?\s*(\d+)\b/i);lifts=num(/\bOpen Lifts\s*:?\s*(\d+)\b/i);
  base=get(/Base Depth\s*:?\s*(\d+(?:\s*[-–]\s*\d+)?\s*")/i);
  reportedAt=get(/Last Updated\s*:?\s*(\d{1,2}\/\d{1,2}\/\d{4}\s+\d{1,2}:\d{2}\s*[AP]M)/i);
 }else if(r.adapter==="southington"){
  trails=num(/Trails Open\s*:\s*(\d+)\s*\//i);lifts=num(/Lifts Open\s*:\s*(\d+)\s*\//i);
  reportedAt=get(/LAST UPDATED:\s*(\d{1,2}:\d{2}\s*[AP]M\s+\d{1,2}\s*\/\s*\d{1,2}\s*\/\s*\d{4})/i);
 }else if(r.adapter==="monarch"){
  trails=num(/Trails Open\s*:\s*(\d+)\s+of/i);lifts=num(/Lifts Open\s*:\s*(\d+)\s+of/i);
  reportedAt=get(/Last Updated:\s*([A-Za-z]+\s+\d{1,2},\s+\d{4}\s*-\s*\d{1,2}:\d{2}\s*[AP]M)/i);
 }
 let date=null;if(reportedAt){const m=reportedAt.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);date=m?Date.UTC(+m[3],+m[1]-1,+m[2]):Date.parse(reportedAt.replace(" at "," ").replace(" - "," ").replace(/\s*\/\s*/g,"/"))}
 // Dates have resort-local time but no offset; use conservative date freshness.
 const stale=!Number.isFinite(date)||now-date>36*3600000||date-now>24*3600000;
 const reportDay=Number.isFinite(date)?new Date(date).toISOString().slice(0,10):null;return {trails,lifts,base,reportedAt,reportDay,stale,openTrails,openLifts,source:r.reportUrl,note:stale?"雪报时间未确认或超过36小时":"官方报告（不是实时运行保证）"};
}
async function collect(){const supported=resorts.filter(r=>["orda","oak","monarch","butternut","southington"].includes(r.adapter));const pairs=await Promise.all(supported.map(async r=>{for(const url of [...new Set([r.reportUrl,r.url])]){try{const res=await fetch(url,{signal:AbortSignal.timeout(6500),headers:{"User-Agent":"Mozilla/5.0 (compatible; SnowGo/0.3; +https://github.com/shuofeng666/snowgo)"}});if(!res.ok)continue;const x=parse(r,await res.text());if(x.reportedAt)return [r.id,{...x,source:url}]}catch{}}return [r.id,{source:r.url,stale:true,note:"官方雪报读取失败，请查看官网"}]}));return {fetchedAt:new Date().toISOString(),reports:Object.fromEntries(pairs)}}
module.exports=async(req,res)=>{res.setHeader("Cache-Control","public, s-maxage=900, stale-while-revalidate=300");res.status(200).json(await collect())};module.exports.collect=collect;module.exports.parse=parse;
