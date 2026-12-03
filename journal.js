
(function(root){
 const SEASON="2026-27";
 function seasonOf(date){if(!/^\d{4}-\d{2}-\d{2}$/.test(date||""))return null;let y=+date.slice(0,4),month=+date.slice(5,7);if(month<1||month>12)return null;if(month<7)y--;return y+"-"+String(y+1).slice(-2)}
 function summarize(visits,season=SEASON){const list=visits.filter(v=>seasonOf(v.day)===season),used={},seen=new Set();for(const v of list){seen.add(v.resort_id);if(v.ticket==="free")used[v.resort_id]=(used[v.resort_id]||0)+1}return {visits:list.length,mountains:seen.size,days:new Set(list.map(v=>v.day)).size,points:list.length*10,used,remaining:id=>Math.max(0,2-(used[id]||0))}}
 function validateVisit(v,prior,registry){const resort=registry.find(r=>r.id===v.resort_id);if(!resort||!v.day||!seasonOf(v.day))return "请选择雪场和日期";if(prior.some(x=>x.resort_id===v.resort_id&&x.day===v.day))return "当天已经打卡，可先删除旧记录再更正";if(v.ticket==="free"&&(!resort.pass||seasonOf(v.day)!==SEASON||summarize(prior).remaining(v.resort_id)<=0))return "当前通票记录没有剩余免费次数";if(v.ticket==="discount"&&(!resort.pass||seasonOf(v.day)!==SEASON))return "不是当前雪季通票合作雪场";return ""}
 // Medals (bronze → silver → gold → platinum) and XP level, all computed from visits like Go Fish.
 const TIERS=["铜","银","金","白金"],TIER_XP=[500,1000,2500,5000];
 function km(a,b){const R=6371,t=x=>x*Math.PI/180,d1=t(b[0]-a[0]),d2=t(b[1]-a[1]);return 2*R*Math.asin(Math.sqrt(Math.sin(d1/2)**2+Math.cos(t(a[0]))*Math.cos(t(b[0]))*Math.sin(d2/2)**2))}
 const NEW_ENGLAND=new Set(["MA","CT","VT","NH","ME","RI"]),ORDA=new Set(["gore","whiteface","belleayre"]);
 // extra.friendDays: Set of days on which an accepted friend also checked in.
 function medals(visits,registry,photoKeys=new Set(),home=[42.6526,-73.7562],extra={}){
  const days=new Set(visits.map(v=>v.day)),resortsSeen=new Set(visits.map(v=>v.resort_id)),get=id=>registry.find(r=>r.id===id);
  const passSeen=new Set(visits.filter(v=>seasonOf(v.day)===SEASON&&get(v.resort_id)?.pass).map(v=>v.resort_id));
  const dist=id=>{const r=get(id);return r?km(home,[r.lat,r.lon]):0};
  const far=new Set([...resortsSeen].filter(id=>dist(id)>150));
  const dow=d=>new Date(d+"T12:00:00Z").getUTCDay(),month=d=>+d.slice(5,7),md=d=>d.slice(5);
  const stateOf=id=>String(get(id)?.region||"").split(/\s*\/\s*/)[0].trim();
  const states=new Set([...resortsSeen].map(stateOf).filter(Boolean));
  const per={};for(const v of visits)per[v.resort_id]=(per[v.resort_id]||0)+1;
  const sorted=[...days].sort();let streak=0,run=0,prev=null;for(const d of sorted){const t=Date.parse(d+"T12:00:00Z");run=prev!=null&&t-prev===864e5?run+1:1;streak=Math.max(streak,run);prev=t}
  const monthsBySeason={};for(const d of days){const s=seasonOf(d);(monthsBySeason[s]=monthsBySeason[s]||new Set()).add(d.slice(0,7))}
  const friendDays=extra.friendDays||new Set(),friendResortDays=extra.friendResortDays||new Set();
  const byState=st=>visits.filter(v=>stateOf(v.resort_id)===st).length;
  const ymdN=(y,m,d)=>y+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0");
  const nthDow=(y,m,dw,n)=>{const f=new Date(Date.UTC(y,m-1,1)).getUTCDay();return 1+((dw-f+7)%7)+7*(n-1)};
  const shift=(day,k)=>new Date(Date.parse(day+"T12:00:00Z")+k*864e5).toISOString().slice(0,10);
  const longWeekend=new Set(),thanks=new Set();
  for(const y of new Set([...days].map(d=>+d.slice(0,4)))){
   for(const m of [1,2]){const mon=ymdN(y,m,nthDow(y,m,1,3));[-2,-1,0].forEach(k=>longWeekend.add(shift(mon,k)))}
   const th=ymdN(y,11,nthDow(y,11,4,4));[0,1,2,3].forEach(k=>thanks.add(shift(th,k)));
  }
  let week=0;for(let i=0;i<sorted.length;i++){let j=i;while(j+1<sorted.length&&Date.parse(sorted[j+1])-Date.parse(sorted[i])<7*864e5)j++;week=Math.max(week,j-i+1)}
  const spans={};for(const d of days){const s=seasonOf(d),t=Date.parse(d);spans[s]=spans[s]||[t,t];spans[s][0]=Math.min(spans[s][0],t);spans[s][1]=Math.max(spans[s][1],t)}
  const perDay={};for(const v of visits)perDay[v.day]=(perDay[v.day]||0)+1;
  const freeBy={};for(const v of visits)if(v.ticket==="free"&&seasonOf(v.day)===SEASON)freeBy[v.resort_id]=(freeBy[v.resort_id]||0)+1;
  const sat=new Set([...days].filter(d=>dow(d)===6));
  const defs=[];const add=(group,id,name,icon,value,steps,desc,resort)=>defs.push([group,id,name,icon,value,steps,desc,resort]);
  for(const r of registry.filter(x=>x.pass))add("pass","r-"+r.id,r.name.replace(/\s+(Mountain|Ski Area|Ski Resort|American Dream)$/i,"").replace(/^(Ski|Mount)\s+/i,""),"🎫",per[r.id]||0,[1,2,4,8],"去 "+r.name+" 滑雪的天数",r.id);
  add("pass","pass","通票达人","🎫",passSeen.size,[1,4,8,14],"本季去过的 Snow Pass 雪场");
  add("pass","free","省钱高手","💰",visits.filter(v=>v.ticket==="free").length,[1,5,12,20],"兑换的通票免费日");
  add("pass","double","两次用满","✌️",Object.values(freeBy).filter(n=>n>=2).length,[1,3,7,14],"本季两次免费都用完的通票雪场");
  add("pass","discount","七折客","🏷️",visits.filter(v=>v.ticket==="discount").length,[1,3,6,10],"用通票折扣票的滑雪日");
  add("pass","paid","买票也要滑","💵",visits.filter(v=>v.ticket==="paid").length,[1,5,10,20],"买付费日票的滑雪日");
  add("pass","free-roam","自由行","🧳",visits.filter(v=>get(v.resort_id)&&!get(v.resort_id).pass).length,[1,3,6,12],"去非通票雪场的滑雪日");
  add("place","resorts","雪场收藏家","🏔️",resortsSeen.size,[1,3,7,14],"去过的雪场");
  add("place","regular","老主顾","🏠",Math.max(0,...Object.values(per)),[2,5,10,20],"同一座雪场去的次数");
  add("place","revisit","回头客","🔁",Object.values(per).filter(n=>n>=2).length,[1,3,6,10],"去过两次以上的雪场");
  add("place","local","家门口","🏡",visits.filter(v=>dist(v.resort_id)<=100).length,[1,5,15,30],"100 公里内雪场的滑雪日");
  add("place","far","远征","🧭",far.size,[1,2,4,6],"离家 150 公里以外的雪场");
  add("place","farthest","最远一次","📍",Math.round(Math.max(0,...[...resortsSeen].map(dist))),[100,200,400,1000],"去过最远的雪场有多少公里");
  add("place","road","公路旅行","🚗",Math.round(visits.reduce((s,v)=>s+2*dist(v.resort_id),0)),[500,2000,5000,10000],"往返里程合计（直线公里）");
  add("place","states","跨州滑手","🗺️",states.size,[2,3,4,6],"滑过的州 / 省");
  add("place","ny","纽约州","🗽",[...resortsSeen].filter(id=>stateOf(id)==="NY").length,[1,3,6,10],"纽约州的雪场");
  add("place","ne","新英格兰","🍁",[...resortsSeen].filter(id=>NEW_ENGLAND.has(stateOf(id))).length,[1,3,6,10],"新英格兰（佛蒙特、麻省等）的雪场");
  add("place","vt","佛蒙特","🐄",byState("VT"),[1,3,6,12],"佛蒙特州的滑雪日");
  add("place","ma","麻省","🦞",visits.filter(v=>/\bMA\b/.test(get(v.resort_id)?.region||"")).length,[1,3,6,12],"麻省的滑雪日");
  add("place","ct","康州","🌳",byState("CT"),[1,2,4,8],"康涅狄格州的滑雪日");
  add("place","north","北境","🧊",visits.filter(v=>(get(v.resort_id)?.lat||0)>=44).length,[1,3,6,10],"北纬 44° 以北雪场的滑雪日");
  add("place","west","西部大山","🤠",visits.filter(v=>["CO","WY","UT","MT","ID","CA"].includes(stateOf(v.resort_id))).length,[1,2,4,7],"去美国西部雪场滑雪");
  add("place","canada","加拿大","🇨🇦",visits.filter(v=>/Canada/.test(get(v.resort_id)?.region||"")).length,[1,2,3,5],"去加拿大雪场滑雪");
  add("place","orda","州立三雄","⛰️",visits.filter(v=>ORDA.has(v.resort_id)).length,[1,5,15,30],"Gore / Whiteface / Belleayre 滑雪日");
  add("place","indoor","室内雪场","🏢",visits.filter(v=>v.resort_id==="big-snow").length,[1,2,5,10],"Big SNOW 室内滑雪");
  add("place","two","一天两场","⚡",Object.values(perDay).filter(n=>n>=2).length,[1,2,3,5],"同一天打卡两座雪场");
  add("time","days","滑雪日","🎿",days.size,[1,5,15,30],"滑雪天数");
  add("time","weekend","周末战士","🎉",[...days].filter(d=>[0,6].includes(dow(d))).length,[1,5,15,30],"周六、周日滑雪");
  add("time","fullweekend","周末全勤","🗓️",[...sat].filter(d=>days.has(shift(d,1))).length,[1,3,6,10],"周六周日连着滑");
  add("time","weekday","逃学日","🏫",[...days].filter(d=>{const w=dow(d);return w>0&&w<6}).length,[1,3,10,20],"周一到周五滑雪");
  add("time","sevendays","一周七天","7️⃣",new Set([...days].map(dow)).size,[3,5,6,7],"滑过一周里的几种日子（周一…周日）");
  add("time","streak","连滑","🔥",streak,[2,3,5,7],"连续滑雪的最多天数");
  add("time","week","一周狂滑","🌪️",week,[2,3,4,5],"任意 7 天里最多滑了几天");
  add("time","months","月月滑","📆",Math.max(0,...Object.values(monthsBySeason).map(s=>s.size)),[2,3,4,5],"一个雪季里滑过的月份");
  add("time","span","全季在线","📏",Math.max(0,...Object.values(spans).map(([a,b])=>Math.round((b-a)/864e5)+1)),[7,30,60,100],"一个雪季第一滑到最后一滑隔了几天");
  add("time","early","开季先锋","🌨️",[...days].filter(d=>[11,12].includes(month(d))).length,[1,3,6,10],"11–12 月滑雪");
  add("time","thanks","感恩节","🦃",[...days].filter(d=>thanks.has(d)).length,[1,2,3,4],"感恩节长周末滑雪");
  add("time","holiday","节日滑雪","🎄",[...days].filter(d=>md(d)>="12-24"||md(d)<="01-01").length,[1,2,4,6],"圣诞到元旦（12/24–1/1）滑雪");
  add("time","nye","跨年","🎆",[...days].filter(d=>md(d)==="12-31"||md(d)==="01-01").length,[1,2,3,4],"12/31 或 1/1 滑雪");
  add("time","longweekend","长周末","🏖️",[...days].filter(d=>longWeekend.has(d)).length,[1,2,4,6],"马丁路德金日、总统日长周末滑雪");
  add("time","deep","隆冬","❄️",[...days].filter(d=>[1,2].includes(month(d))).length,[1,5,12,25],"1–2 月滑雪");
  add("time","valentine","情人节","💘",[...days].filter(d=>md(d)==="02-14").length,[1,2,3,4],"2/14 在雪场过");
  add("time","spring","春雪","🌸",[...days].filter(d=>[3,4,5].includes(month(d))).length,[1,3,6,10],"3–5 月滑雪");
  add("time","april","四月雪","🐣",[...days].filter(d=>month(d)===4).length,[1,2,3,5],"4 月还在滑");
  add("time","veteran","老炮","🎖️",new Set([...days].map(seasonOf)).size,[1,2,3,4],"滑过的雪季数");
  add("more","photo","摄影师","📷",visits.filter(v=>photoKeys.has(v.resort_id+"|"+v.day)).length,[1,5,15,30],"带照片的打卡");
  add("more","album","相册满满","🖼️",new Set(visits.filter(v=>photoKeys.has(v.resort_id+"|"+v.day)).map(v=>v.resort_id)).size,[1,3,6,10],"有照片的雪场");
  add("more","notes","日记本","✍️",visits.filter(v=>String(v.note||"").trim()).length,[1,5,15,30],"写了备注的打卡");
  add("more","buddy","结伴滑","🤝",[...days].filter(d=>friendDays.has(d)).length,[1,3,8,15],"和雪友同一天滑雪");
  add("more","together","同场相见","🫶",visits.filter(v=>friendResortDays.has(v.resort_id+"|"+v.day)).length,[1,3,8,15],"和雪友同一天在同一座雪场");
  add("more","friends","人缘王","👋",extra.friendCount||0,[1,3,6,10],"雪友人数");
  return defs.map(([group,id,name,icon,value,steps,desc,resort])=>{const tier=steps.filter(x=>value>=x).length;return {group,id,name,icon,value,steps,desc,resort,tier,tierName:tier?TIERS[tier-1]:"",next:steps[tier]??null}});
 }
 function levelFor(xp){let L=1;while(L<50&&xp>=500*L*(L+1))L++;const lo=500*(L-1)*L,hi=500*L*(L+1);return {level:L,xp,progress:L>=50?1:(xp-lo)/(hi-lo),toNext:L>=50?0:hi-xp}}
 function progress(visits,registry,photoKeys=new Set(),extra={}){
  const m=medals(visits,registry,photoKeys,undefined,extra);
  let xp=visits.length*100+new Set(visits.map(v=>v.resort_id)).size*500+visits.filter(v=>photoKeys.has(v.resort_id+"|"+v.day)).length*50;
  for(const x of m)for(let i=0;i<x.tier;i++)xp+=TIER_XP[i];
  return {...levelFor(xp),medals:m};
 }
 const GROUPS=[["pass","通票雪场"],["place","足迹"],["time","时间"],["more","记录和雪友"]];
 const api={GROUPS,SEASON,seasonOf,summarize,validateVisit,medals,levelFor,progress};if(typeof module!=="undefined")module.exports=api;else root.SnowJournal=api;
})(typeof window!=="undefined"?window:this);
