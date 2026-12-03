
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
  const friendDays=extra.friendDays||new Set();
  const defs=[
   ["days","滑雪日","🎿",days.size,[1,5,15,30],"滑雪天数"],
   ["resorts","雪场收藏家","🏔️",resortsSeen.size,[1,3,7,14],"去过的雪场"],
   ["pass","通票达人","🎫",passSeen.size,[1,4,8,14],"本季去过的 Snow Pass 雪场"],
   ["free","省钱高手","💰",visits.filter(v=>v.ticket==="free").length,[1,5,12,20],"兑换的通票免费日"],
   ["regular","老主顾","🏠",Math.max(0,...Object.values(per)),[2,5,10,20],"同一座雪场去的次数"],
   ["local","家门口","🏡",visits.filter(v=>dist(v.resort_id)<=100).length,[1,5,15,30],"100 公里内雪场的滑雪日"],
   ["far","远征","🧭",far.size,[1,2,4,6],"离家 150 公里以外的雪场"],
   ["states","跨州滑手","🗺️",states.size,[2,3,4,6],"滑过的州 / 省"],
   ["ny","纽约州","🗽",[...resortsSeen].filter(id=>stateOf(id)==="NY").length,[1,3,6,10],"纽约州的雪场"],
   ["ne","新英格兰","🍁",[...resortsSeen].filter(id=>NEW_ENGLAND.has(stateOf(id))).length,[1,3,6,10],"新英格兰（佛蒙特、麻省等）的雪场"],
   ["orda","州立三雄","⛰️",visits.filter(v=>ORDA.has(v.resort_id)).length,[1,5,15,30],"Gore / Whiteface / Belleayre 滑雪日"],
   ["indoor","室内雪场","🏢",visits.filter(v=>v.resort_id==="big-snow").length,[1,2,5,10],"Big SNOW 室内滑雪"],
   ["weekend","周末战士","🎉",[...days].filter(d=>[0,6].includes(dow(d))).length,[1,5,15,30],"周六、周日滑雪"],
   ["weekday","逃学日","🗓️",[...days].filter(d=>{const w=dow(d);return w>0&&w<6}).length,[1,3,10,20],"周一到周五滑雪"],
   ["streak","连滑","🔥",streak,[2,3,5,7],"连续滑雪的最多天数"],
   ["months","月月滑","📆",Math.max(0,...Object.values(monthsBySeason).map(s=>s.size)),[2,3,4,5],"一个雪季里滑过的月份"],
   ["early","开季先锋","🌨️",[...days].filter(d=>[11,12].includes(month(d))).length,[1,3,6,10],"11–12 月滑雪"],
   ["holiday","节日滑雪","🎄",[...days].filter(d=>md(d)>="12-24"||md(d)<="01-01").length,[1,2,4,6],"圣诞到元旦（12/24–1/1）滑雪"],
   ["deep","隆冬","❄️",[...days].filter(d=>[1,2].includes(month(d))).length,[1,5,12,25],"1–2 月滑雪"],
   ["spring","春雪","🌸",[...days].filter(d=>[3,4,5].includes(month(d))).length,[1,3,6,10],"3–5 月滑雪"],
   ["photo","摄影师","📷",visits.filter(v=>photoKeys.has(v.resort_id+"|"+v.day)).length,[1,5,15,30],"带照片的打卡"],
   ["notes","日记本","✍️",visits.filter(v=>String(v.note||"").trim()).length,[1,5,15,30],"写了备注的打卡"],
   ["buddy","结伴滑","🤝",[...days].filter(d=>friendDays.has(d)).length,[1,3,8,15],"和雪友同一天滑雪"],
   ["veteran","老炮","🎖️",new Set([...days].map(seasonOf)).size,[1,2,3,4],"滑过的雪季数"]
  ];
  return defs.map(([id,name,icon,value,steps,desc])=>{const tier=steps.filter(x=>value>=x).length;return {id,name,icon,value,steps,desc,tier,tierName:tier?TIERS[tier-1]:"",next:steps[tier]??null}});
 }
 function levelFor(xp){let L=1;while(L<50&&xp>=500*L*(L+1))L++;const lo=500*(L-1)*L,hi=500*L*(L+1);return {level:L,xp,progress:L>=50?1:(xp-lo)/(hi-lo),toNext:L>=50?0:hi-xp}}
 function progress(visits,registry,photoKeys=new Set(),extra={}){
  const m=medals(visits,registry,photoKeys,undefined,extra);
  let xp=visits.length*100+new Set(visits.map(v=>v.resort_id)).size*500+visits.filter(v=>photoKeys.has(v.resort_id+"|"+v.day)).length*50;
  for(const x of m)for(let i=0;i<x.tier;i++)xp+=TIER_XP[i];
  return {...levelFor(xp),medals:m};
 }
 const api={SEASON,seasonOf,summarize,validateVisit,medals,levelFor,progress};if(typeof module!=="undefined")module.exports=api;else root.SnowJournal=api;
})(typeof window!=="undefined"?window:this);
