// Vercel-compatible API; used by the local server too. Fail closed on missing data.
const {resorts}=require("../resorts.js");
const decode=s=>s.replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#(?:39|8217);|&apos;|&rsquo;/gi,"’").replace(/&nbsp;/gi," ").replace(/&lt;/gi,"<").replace(/&gt;/gi,">");
function plain(html){return decode(html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi," ").replace(/<[^>]+>/g," ")).replace(/\s+/g," ").trim()}
// Manually verified historical reports, not a substitute for a current report.
const verifiedReports={
 whiteface:{reportDay:"2026-12-02",reportedAt:"December 2, 2026",trails:9,lifts:2,base:"12–32″",source:"https://whiteface.com/mountain/conditions/",openTrails:[],openLifts:[]},
 okemo:{reportDay:"2026-12-02",reportedAt:"December 2, 2026",trails:5,lifts:2,base:null,source:"https://www.okemo.com/the-mountain/mountain-conditions/snow-and-weather-report.aspx",openTrails:["Count Down","Upper World Cup","Drop Off","Buckhorn","Rimrock"],openLifts:["Sunburst Six","Glades Peak Quad"]},
 killington:{reportDay:"2026-12-02",reportedAt:"December 2, 2026 16:33",trails:9,lifts:3,base:null,source:"https://skivermont.com/conditions",openTrails:[],openLifts:[]}
};
function reportAge(day,now=Date.now()){const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/New_York"}).format(new Date(now));return (Date.parse(today)-Date.parse(day))/86400000}
function fallbackReport(id,now=Date.now()){const x=verifiedReports[id];if(!x||reportAge(x.reportDay,now)<0||reportAge(x.reportDay,now)>1)return null;return {...x,stale:false,verifiedSnapshot:true,note:"最近已核实的历史雪报；非今日营业保证"}}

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
 }else if(r.adapter==="okemo"){
  const section=t.match(/Mountain Updates\s+([A-Za-z]+\s+\d{1,2},\s+\d{4})([\s\S]{0,5000}?)(?:Weather is currently offline|Passes Go Off Sale|Lift Tickets|Resort Resources|$)/i);
  if(section){reportedAt=section[1];const body=section[2],word={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};const count=s=>s==null?null:/^\d+$/.test(s)?Number(s):word[s.toLowerCase()]??null;
   lifts=count(body.match(/(?:will be riding|are operating|will operate)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+lifts?/i)?.[1]);
   trails=count(body.match(/(?:currently have|have)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+trails?\s+open/i)?.[1]);
   const names=body.match(/trails?\s+open:\s*([^.!?]+)/i)?.[1];if(names&&trails>0){const list=names.split(/,\s*(?:and\s+)?|\s+and\s+/i).map(s=>s.trim()).filter(Boolean);if(list.length===trails)openTrails=list}
  }
 }else if(r.adapter==="killington"){
  // Parse the main Mountain Status block, not the cached navigation summary.
  const block=t.match(/(?:Mountain Status\s+Tap a status bar|Today.s Mountain Conditions)[\s\S]{0,4000}?Mountain Status\s+Tap a status bar[\s\S]{0,2500}/i)?.[0]||t.match(/Mountain Status\s+Tap a status bar[\s\S]{0,2500}/i)?.[0];
  if(block){trails=Number(block.match(/Open Trails\s+(\d+)\s*\/\s*\d+/i)?.[1]??NaN);lifts=Number(block.match(/(?:Scheduled|Open) Lifts\s+(\d+)\s*\/\s*\d+/i)?.[1]??NaN);if(!Number.isFinite(trails))trails=null;if(!Number.isFinite(lifts))lifts=null;reportedAt=block.match(/Daily Report\s+([A-Za-z]+\s+\d{1,2},\s+\d{4}\s+\d{1,2}:\d{2}\s*[AP]M)/i)?.[1]??null;
  // Scheduled lift count is a daily operating plan rather than live running lifts.
  }
 }else if(r.adapter==="monarch"){
  trails=num(/Trails Open\s*:\s*(\d+)\s+of/i);lifts=num(/Lifts Open\s*:\s*(\d+)\s+of/i);
  reportedAt=get(/Last Updated:\s*([A-Za-z]+\s+\d{1,2},\s+\d{4}\s*-\s*\d{1,2}:\d{2}\s*[AP]M)/i);
 }
 let date=null;if(reportedAt){const m=reportedAt.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);date=m?Date.UTC(+m[3],+m[1]-1,+m[2]):Date.parse(reportedAt.replace(" at "," ").replace(" - "," ").replace(/\s*\/\s*/g,"/"))}
 // Dates have resort-local time but no offset; use conservative date freshness.
 const stale=!Number.isFinite(date)||now-date>36*3600000||date-now>24*3600000;
 const reportDay=Number.isFinite(date)?new Date(date).toISOString().slice(0,10):null;return {trails,lifts,base,reportedAt,reportDay,stale,openTrails,openLifts,source:r.reportUrl,note:stale?"雪报时间未确认或超过36小时":"官方报告（不是实时运行保证）"};
}
async function collect(){const supported=resorts.filter(r=>["orda","oak","monarch","butternut","southington","okemo","killington"].includes(r.adapter));const pairs=await Promise.all(supported.map(async r=>{let lastSeen=null;for(const url of [...new Set([r.reportUrl,r.url])]){try{const res=await fetch(url,{signal:AbortSignal.timeout(6500),headers:{"User-Agent":"Mozilla/5.0 (compatible; SnowGo/0.3; +https://github.com/shuofeng666/snowgo)"}});if(!res.ok)continue;const x=parse(r,await res.text());if(x.reportedAt)lastSeen=lastSeen||x;if(x.reportedAt&&!x.stale&&(x.trails!==null||x.lifts!==null)){const fallback=fallbackReport(r.id);if(!fallback||x.reportDay>=fallback.reportDay)return [r.id,{...x,source:url,note:r.adapter==="killington"?"官方每日运营计划；缆车数可能为计划运行数":x.note}]}}catch{}}return [r.id,fallbackReport(r.id)||(lastSeen?{...lastSeen,trails:null,lifts:null,openTrails:[],openLifts:[],stale:true,source:r.reportUrl,note:"官网雪报最后更新："+lastSeen.reportedAt+"；今日尚无新雪报"}:{source:r.url,stale:true,note:"官方雪报读取失败，请查看官网"})]}));return {fetchedAt:new Date().toISOString(),reports:Object.fromEntries(pairs)}}
module.exports=async(req,res)=>{res.setHeader("Cache-Control","public, s-maxage=900, stale-while-revalidate=300");res.status(200).json(await collect())};module.exports.collect=collect;module.exports.parse=parse;module.exports.fallbackReport=fallbackReport;
