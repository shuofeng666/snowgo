
(()=>{"use strict";
const $=id=>document.getElementById(id),esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])),get=id=>resorts.find(r=>r.id===id);
const today=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"America/New_York"}).format(new Date());
const check=r=>{if(r.error)throw r.error;return r.data};
let stopping=false,sb=null,user=null,me=null,visitsReady=false,visits=[],friends=[],watch=null,timer=null,expiry=null,sharing=false,selectedResort=null,generation=0,pending=Promise.resolve(),lastSent=0,ownPos=null,friendMap=null,layer=null;
function msg(s){$("socialStatus").textContent=s}
function journalMsg(s){$("journalStatus").textContent=s}
function guest(){try{return JSON.parse(localStorage.getItem("snowgo-guest-visits")||"[]")}catch{return []}}
function saveGuest(){localStorage.setItem("snowgo-guest-visits",JSON.stringify(visits))}
// Hand-checked northeast resorts first, then every other US ski area grouped by state.
function options(){const opt=r=>'<option value="'+r.id+'">'+esc(r.name)+(r.pass?" · Pass":"")+'</option>',S=SnowJournal.STATES,by={};for(const r of resorts.filter(r=>r.us))(by[r.region]=by[r.region]||[]).push(r);
 return '<optgroup label="常去">'+resorts.filter(r=>!r.us).map(opt).join("")+'</optgroup>'+Object.keys(by).sort((a,b)=>(S[a]?.[1]||a).localeCompare(S[b]?.[1]||b)).map(st=>'<optgroup label="'+esc(S[st]?.[0]||st)+'">'+by[st].sort((a,b)=>a.name.localeCompare(b.name)).map(opt).join("")+'</optgroup>').join("")}
$("visitResort").innerHTML=options();$("liveResort").innerHTML=options();$("momentResort").innerHTML=options();$("momentDay").value=today();$("visitDate").value=today();
// Check-in photos stay on this device (small JPEGs in localStorage), keyed by resort|day.
function localPhotos(){try{return JSON.parse(localStorage.getItem("snowgo-visit-photos")||"{}")}catch{return {}}}
function photoMap(){const m=localPhotos();for(const v of visits)if(v.photo)m[v.resort_id+"|"+v.day]=v.photo;return m}
function savePhoto(key,data){const m=localPhotos();if(data)m[key]=data;else delete m[key];try{localStorage.setItem("snowgo-visit-photos",JSON.stringify(m));return true}catch{return false}}
function seasonVisits(id){return visits.filter(v=>v.resort_id===id&&SnowJournal.seasonOf(v.day)===SnowJournal.SEASON).sort((a,b)=>b.day.localeCompare(a.day))}
function latestPhoto(id){const m=photoMap();const v=visits.filter(x=>x.resort_id===id).sort((a,b)=>b.day.localeCompare(a.day)).find(x=>m[x.resort_id+"|"+x.day]);return v?{src:m[v.resort_id+"|"+v.day],day:v.day}:null}
function stampFor(r){const ph=latestPhoto(r.id),last=seasonVisits(r.id)[0];return SnowStamp.svg(r,ph?{state:"photo",photo:ph.src,day:ph.day}:last?{state:"inked",day:last.day}:{state:"locked"})}
// Season calendar: ski days show that day's photo, otherwise the resort's stamp.
let calMonth=null,calPick=null;
function ymd(d){return d.toISOString().slice(0,10)}
function drawCalendar(){
 const byDay={};for(const v of visits)(byDay[v.day]=byDay[v.day]||[]).push(v);
 if(!calMonth){const last=Object.keys(byDay).sort().pop();calMonth=(last||today()).slice(0,7)}
 const [y,m]=calMonth.split("-").map(Number),first=new Date(Date.UTC(y,m-1,1)),start=new Date(first);start.setUTCDate(1-first.getUTCDay());
 const photos=photoMap(),monthDays=Object.keys(byDay).filter(d=>d.startsWith(calMonth));
 $("calTitle").textContent=y+" 年 "+m+" 月";$("calSub").textContent=monthDays.length?monthDays.length+" 个滑雪日":"这个月还没滑";
 let html="";for(let i=0;i<42;i++){const d=new Date(start);d.setUTCDate(start.getUTCDate()+i);const key=ymd(d),list=byDay[key]||[],inMonth=key.startsWith(calMonth);if(i>=35&&!inMonth&&key>calMonth)break;
  const ph=list.map(v=>photos[v.resort_id+"|"+v.day]).find(Boolean),r=list[0]&&get(list[0].resort_id);
  html+='<button class="cal-cell'+(inMonth?"":" out")+(list.length?" has":"")+(key===today()?" today":"")+(key===calPick?" picked":"")+'" data-cal-day="'+key+'"'+(list.length?'':' tabindex="-1"')+'>'+(ph?'<img alt="" src="'+esc(ph)+'">':r?'<span class="cal-ink" style="--ink:'+SnowStamp.inkOf(r)+'"></span>':'')+'<span class="cal-num">'+d.getUTCDate()+'</span>'+(list.length>1?'<i>'+list.length+'</i>':'')+'</button>'}
 $("calGrid").innerHTML=html;
 const pick=calPick&&byDay[calPick];
 $("calDay").innerHTML=pick?'<h4>'+(+calPick.slice(5,7))+' 月 '+(+calPick.slice(8))+' 日</h4><div class="cal-day-stamps">'+pick.map(v=>{const r=get(v.resort_id);if(!r)return"";const p=photos[v.resort_id+"|"+v.day];return '<button class="cal-day-stamp" data-pass-resort="'+r.id+'">'+SnowStamp.svg(r,p?{state:"photo",photo:p,day:v.day}:{state:"inked",day:v.day})+'<b>'+esc(r.name)+'</b></button>'}).join("")+'</div>'+(user?pick.map(v=>'<button class="outline cal-share" data-share-day="'+esc(v.resort_id)+'|'+esc(v.day)+'">📷 分享这天'+(pick.length>1?' · '+esc(get(v.resort_id)?.name||""):'')+'</button>').join(""):""):"";
}
$("calPrev").onclick=()=>{const [y,m]=calMonth.split("-").map(Number),d=new Date(Date.UTC(y,m-2,1));calMonth=ymd(d).slice(0,7);calPick=null;drawCalendar()};
$("calNext").onclick=()=>{const [y,m]=calMonth.split("-").map(Number),d=new Date(Date.UTC(y,m,1));calMonth=ymd(d).slice(0,7);calPick=null;drawCalendar()};
$("calGrid").onclick=e=>{const b=e.target.closest(".cal-cell.has");if(!b)return;calPick=calPick===b.dataset.calDay?null:b.dataset.calDay;drawCalendar()};
$("calDay").onclick=e=>{const sd=e.target.closest("[data-share-day]");if(sd){const [r,d]=sd.dataset.shareDay.split("|");openMoment(r,d);return}const b=e.target.closest("[data-pass-resort]");if(b&&typeof showDetail==="function")showDetail(b.dataset.passResort)};
// Medal wall: bronze → silver → gold → platinum.
function medalIcon(x){const r=x.resort&&get(x.resort);return r?'<span class="medal-stamp">'+SnowStamp.svg(r,{state:x.tier?"inked":"locked",rough:false})+'</span>':'<span>'+x.icon+'</span>'}
function drawMedals(prog){
 $("medalCount").textContent=prog.medals.filter(x=>x.tier).length+" / "+prog.medals.length;
 // Share of the way from the current level to the next one (1 when maxed).
 const pct=x=>{if(!x.next)return 1;const lo=x.tier?x.steps[x.tier-1]:0;return Math.max(0,Math.min(1,(x.value-lo)/(x.next-lo)))};
 const bar=x=>'<i class="medal-bar"><b style="width:'+Math.round(pct(x)*100)+'%"></b></i>';
 const tile=x=>'<button class="medal t'+(x.steps.length===1&&x.tier?3:x.tier)+'" data-medal="'+x.id+'"><span class="medal-disc">'+medalIcon(x)+'</span><b>'+esc(x.name)+'</b>'+(x.next?bar(x):'')+'<small>'+(x.tier?x.tierName+" · ":"")+(x.next?x.value+" / "+x.next:"已满级")+'</small></button>';
 // Like Pokémon GO: the three closest to their next level, with how far along you are.
 const next=prog.medals.filter(x=>x.next).sort((a,b)=>pct(b)-pct(a)||a.next-b.next).slice(0,3);
 const row=x=>'<button class="medal-next" data-medal="'+x.id+'"><span class="medal-disc '+(x.tier?"":"locked")+'">'+medalIcon(x)+'</span><span class="mn-text"><b>'+esc(x.name)+'</b><small>'+esc(x.desc)+'</small>'+bar(x)+'</span><span class="mn-count">'+x.value+' / '+x.next+'<small>→ '+(["铜","银","金","白金"][x.tier]||"")+'</small></span></button>';
 const got=prog.medals.filter(x=>x.tier).sort((a,b)=>b.tier-a.tier||(b.steps.length>1)-(a.steps.length>1));
 const open=new Set([...document.querySelectorAll("#medalGrid details[open]")].map(d=>d.dataset.g));const info=$("medalInfo");if(info.closest("#medalGrid")){info.textContent="";$("medalGrid").after(info)}
 $("medalGrid").innerHTML='<h4 class="medal-group">下一步</h4><div class="medal-next-list">'+next.map(row).join("")+'</div>'
  +(got.length?'<h4 class="medal-group">已获得 <small>'+got.length+'</small></h4><div class="medal-row">'+got.slice(0,4).map(tile).join("")+'</div>'+(got.length>4?'<details class="medal-fold" data-g="got"'+(open.has("got")?" open":"")+'><summary><span>全部已获得 <small>'+got.length+'</small></span></summary><div class="medal-row">'+got.slice(4).map(tile).join("")+'</div></details>':''):'')
  +'<h4 class="medal-group">全部奖牌</h4>'+SnowJournal.GROUPS.map(([g,label])=>{const list=prog.medals.filter(x=>x.group===g);return '<details class="medal-fold" data-g="'+g+'"'+(open.has(g)?" open":"")+'><summary><span>'+label+' <small>'+list.filter(x=>x.tier).length+' / '+list.length+'</small></span><span class="fold-peek">'+list.slice(0,4).map(x=>'<i>'+medalIcon(x)+'</i>').join("")+'</span></summary><div class="medal-row">'+list.map(tile).join("")+'</div></details>'}).join("");
}
$("medalGrid").onclick=e=>{const b=e.target.closest("[data-medal]");if(!b)return;b.closest(".medal-row,.medal-next-list")?.after($("medalInfo"));const x=myProgress().medals.find(m=>m.id===b.dataset.medal);$("medalInfo").textContent=x.icon+" "+x.name+"："+x.desc+"。"+(x.steps.length===1?(x.tier?"已拿到纪念章。":"做到一次就拿到纪念章。"):x.steps.map((s,i)=>["铜","银","金","白金"][i]+" "+s).join(" · ")+"，现在 "+x.value+"。")};
function drawJournal(){const j=SnowJournal.summarize(visits);const prog=myProgress();$("journalStats").innerHTML='<div><b>'+j.days+'</b><small>滑雪日</small></div><div><b>'+j.mountains+'</b><small>解锁雪场</small></div><div><b>Lv.'+prog.level+'</b><small>'+(prog.toNext?"还差 "+prog.toNext.toLocaleString()+" 经验":"满级")+'</small></div>';drawCalendar();drawMedals(prog);
 const partners=resorts.filter(r=>r.pass),remaining=partners.reduce((s,r)=>s+j.remaining(r.id),0);$("passProgress").innerHTML='<b>'+(visitsReady?remaining+' / 28':'— / 28')+'</b><div><small>剩余免费次数</small><div class="progress-track"><i style="width:'+remaining/28*100+'%"></i></div></div>';
 $("levelChip").textContent=prog.level;$("headerXP").style.width=Math.round(prog.progress*100)+"%";
 $("passLedger").innerHTML=partners.map(r=>[r,visits.some(v=>v.resort_id===r.id&&SnowJournal.seasonOf(v.day)===SnowJournal.SEASON)]).sort((a,b)=>b[1]-a[1]).map(([r])=>{const n=visitsReady?j.remaining(r.id):null,visited=visits.some(v=>v.resort_id===r.id&&SnowJournal.seasonOf(v.day)===SnowJournal.SEASON);return '<button class="stamp-tile '+(visited?"inked":"locked")+'" data-pass-resort="'+r.id+'"><span class="passport-stamp">'+stampFor(r)+'<span class="stamp-count">'+(n==null?'—':n)+'/2</span></span><span>'+esc(r.name)+'</span></button>'}).join("");{const g=$("passLedger"),m=$("passMore");if(!g.dataset.fold)g.dataset.fold="1";g.classList.toggle("folded",g.dataset.fold==="1");m.hidden=partners.length<=6;m.textContent=g.dataset.fold==="1"?"展开全部 "+partners.length+" 家 ▾":"收起 ▴";m.onclick=()=>{g.dataset.fold=g.dataset.fold==="1"?"0":"1";g.classList.toggle("folded",g.dataset.fold==="1");m.textContent=g.dataset.fold==="1"?"展开全部 "+partners.length+" 家 ▾":"收起 ▴"}}
 $("passLedger").onclick=e=>{const b=e.target.closest("[data-pass-resort]");if(b&&typeof showDetail==="function")showDetail(b.dataset.passResort)};
 $("histEdit").hidden=!visits.length;{const h=$("visitHistory"),m=$("histMore"),n=visits.length;if(!h.dataset.fold)h.dataset.fold="1";const f=h.dataset.fold==="1";h.classList.toggle("hist-folded",f);m.hidden=n<=3;m.textContent=f?"全部 "+n+" 条 ▾":"收起 ▴";m.onclick=()=>{h.dataset.fold=h.dataset.fold==="1"?"0":"1";drawJournal()}}$("visitHistory").innerHTML=visits.length?[...visits].sort((a,b)=>b.day.localeCompare(a.day)).map(v=>{const r=get(v.resort_id),ph=photoMap()[v.resort_id+"|"+v.day];return '<div class="ledgerrow"><span class="hist-stamp">'+(r?SnowStamp.svg(r,ph?{state:"photo",photo:ph,day:v.day}:{state:"inked",day:v.day,rough:false}):"")+'</span><div><b>'+esc(get(v.resort_id)?.name||v.resort_id)+(isOnsite(v)?' <i class="onsite-tag">📍 实地</i>':'')+'</b><small>'+esc(v.day)+' · '+({free:"通票免费",discount:"通票折扣",paid:"付费日票",other:"其他 / 未兑换"}[v.ticket])+'</small><small data-noi18n>'+esc(v.note)+'</small></div>'+(user?'<button class="link-btn hist-share" data-share-day="'+esc(v.resort_id)+'|'+esc(v.day)+'">分享这天</button>':'')+(user&&v.photo?'<button class="outline share-btn" data-share-visit="'+esc(v.resort_id)+'|'+esc(v.day)+'" data-on="'+(v.share_photo?1:0)+'">'+(v.share_photo?"雪友可见 ✓":"给雪友看")+'</button>':'')+'<button class="outline" data-remove-visit="'+esc(v.resort_id)+'|'+esc(v.day)+'">删除</button></div>'}).join(""):'<p class="meta">还没有记录，去解锁第一座雪山吧。</p>';
 $("visitMode").textContent=user?"账号云端记录":"本机访客记录（不会自动合并到账号）";drawSocial();if(typeof render==="function")render();
}
// Last loaded check-ins (without photos) stay on this phone, so the passport still opens with no signal.
const visitsKey=()=>"snowgo-visits:"+user.id;
async function loadVisits(){if(!user){visits=guest();visitsReady=true;drawJournal();loadWeather();return}
 try{let r=await sb.from("sg_visits").select("resort_id,day,ticket,note,photo,share_photo,onsite");if(r.error)r=await sb.from("sg_visits").select("resort_id,day,ticket,note,photo,share_photo");if(r.error)r=await sb.from("sg_visits").select("resort_id,day,ticket,note,photo");visits=r.error?check(await sb.from("sg_visits").select("resort_id,day,ticket,note")):r.data||[];
  try{localStorage.setItem(visitsKey(),JSON.stringify(visits.map(({photo,...v})=>v)))}catch{}}
 catch(e){let saved=null;try{saved=JSON.parse(localStorage.getItem(visitsKey())||"null")}catch{}if(!saved)throw e;visits=saved}
 visitsReady=true;drawJournal();loadWeather()}
$("visitDate").onchange=drawJournal;
// "实地" check-ins: made from the at-the-resort reminder. Kept in the account (onsite column) and on this phone.
const ONSITE_KEY="snowgo-onsite";let pendingOnsite=null;
function onsiteSet(){try{return new Set(JSON.parse(localStorage.getItem(ONSITE_KEY)||"[]"))}catch{return new Set()}}
const isOnsite=v=>!!v.onsite||onsiteSet().has(v.resort_id+"|"+v.day);
async function insertVisit(o){let r=await sb.from("sg_visits").insert(o);if(r.error&&o.onsite&&/onsite/i.test(r.error.message||"")){const {onsite,...rest}=o;r=await sb.from("sg_visits").insert(rest)}return r}
$("visitForm").onsubmit=async e=>{e.preventDefault();if(!visitsReady){journalMsg("记录尚未加载，请稍后重试");return}const v={resort_id:$("visitResort").value,day:$("visitDate").value,ticket:$("visitTicket").value,note:$("visitNote").value.trim()};if(v.day>today()){journalMsg("不能提前打卡未来日期");return}const error=SnowJournal.validateVisit(v,visits,resorts);if(error){journalMsg(error);return}if(v.ticket==="free"||v.ticket==="discount"){const ps=passState(v.resort_id,v.day);if(!confirm((ps==="blocked"?"日期规则显示可能不可用。":ps==="verify"?"日期规则待核实。":"")+"确认你已实际在雪场兑换该票？此记录仅用于个人管理。"))return}
 let photo=null,photoNote="";const pf=$("visitPhoto").files[0];if(pf){try{photo=await compress(pf,480,90000)}catch(e){photoNote="（照片没存上："+e.message+"）"}}
 const onsite=pendingOnsite===v.resort_id+"|"+v.day;if(onsite){const s=onsiteSet();s.add(pendingOnsite);try{localStorage.setItem(ONSITE_KEY,JSON.stringify([...s]))}catch{}}
 try{if(user){const row={...v,user_id:user.id,...(onsite?{onsite:true}:{})};const share=!!photo&&$("visitSharePhoto").checked;let r=share?await insertVisit({...row,photo,share_photo:true}):null;if(share&&r.error){photoNote="（照片暂时没法给雪友看）"}if(photo&&(!r||r.error))r=await insertVisit({...row,photo});if(!r||r.error){check(await insertVisit(row));if(photo&&!savePhoto(v.resort_id+"|"+v.day,photo))photoNote="（照片太多，本机存不下了）"};await loadVisits()}else{visits.push(v);saveGuest();if(photo&&!savePhoto(v.resort_id+"|"+v.day,photo))photoNote="（照片太多，本机存不下了）";drawJournal()}$("visitNote").value="";$("visitPhoto").value="";$("visitSharePhoto").checked=false;drawJournal();journalMsg("打卡成功 · 盖章啦"+photoNote);if(typeof render==="function")render();$("visitSheet").close();switchTab("journalView")}catch(e){journalMsg("保存失败："+e.message)}};
$("histEdit").onclick=()=>{const h=$("visitHistory"),on=!h.classList.contains("editing");h.classList.toggle("editing",on);$("histEdit").textContent=on?"完成":"管理"};
$("visitHistory").onclick=async e=>{const sd=e.target.closest("[data-share-day]");if(sd){const [r,d]=sd.dataset.shareDay.split("|");openMoment(r,d);return}const sh=e.target.closest("[data-share-visit]");if(sh){const [id,day]=sh.dataset.shareVisit.split("|"),on=sh.dataset.on!=="1";sh.disabled=true;try{check(await sb.rpc("sg_set_photo_share",{resort:id,visit_day:day,share:on}));await loadVisits();journalMsg(on?"这张照片雪友能看到了":"这张照片只有你自己能看")}catch(x){journalMsg("没改成："+x.message)}finally{sh.disabled=false}return}const b=e.target.closest("[data-remove-visit]");if(!b||!confirm("删除这次记录？通票余额也将重新计算。"))return;const [id,day]=b.dataset.removeVisit.split("|");savePhoto(id+"|"+day,null);try{if(user){check(await sb.from("sg_visits").delete().eq("user_id",user.id).eq("resort_id",id).eq("day",day));await loadVisits()}else{visits=visits.filter(v=>v.resort_id!==id||v.day!==day);saveGuest();drawJournal()}journalMsg("记录已删除")}catch(e){journalMsg(e.message)}};
// ---------- 雪友证 / 好友（照 FishGo 钓鱼证的样子做）----------
const TITLES=[[50,"雪山之王"],[40,"传奇滑手"],[30,"雪场大师"],[20,"刻滑达人"],[10,"老雪友"],[5,"初级滑手"],[1,"新手雪友"]];
const titleOf=L=>TITLES.find(([m])=>L>=m)[1],nextTitle=L=>[...TITLES].reverse().find(([m])=>m>L);
const EMOJIS=["⛷️","🏂","🎿","🏔️","❄️","☃️","🐧","🦊","🐻","🐼","🐰","🦉","🐺","🐵","🌲","☕","🔥"];
const COLORS=["#326d86","#2f6f62","#5c7a3a","#b0782a","#a2532f","#8a3b4b","#7a4f8a","#263d47"];
const AV_KEY="snowgo-avatar",INV_KEY="snowgo-pending-invite",DEFAULT_AV="⛷️|#326d86";
let friendVisits=[],posts=[],meTab="me",avDraft=null,palOpen=null;
function parseAv(s){const m=/^([^|]{1,8})\|(#[0-9a-fA-F]{6})$/.exec(s||"")||/^([^|]{1,8})\|(#[0-9a-fA-F]{6})$/.exec(DEFAULT_AV);return {e:m[1],bg:m[2]}}
function localAv(){try{return localStorage.getItem(AV_KEY)||""}catch{return ""}}
function myAv(){return (user&&me?.avatar)||localAv()||DEFAULT_AV}
function frameOf(L){return L>=30?" f-plat":L>=20?" f-gold":L>=10?" f-silver":L>=5?" f-bronze":""}
function avHtml(s,L,cls=""){const a=parseAv(s);return '<span class="av '+cls+frameOf(L||1)+'" style="--av:'+a.bg+'"><span>'+esc(a.e)+'</span></span>'}
function myProgress(){let passCode=false;try{passCode=!!localStorage.getItem("snowgo-pass-code")}catch{}return SnowJournal.progress(visits.map(v=>isOnsite(v)?{...v,onsite:true}:v),resorts,new Set(Object.keys(photoMap())),{friendDays:new Set(friendVisits.map(v=>v.day)),friendResortDays:new Set(friendVisits.map(v=>v.resort_id+"|"+v.day)),friendCount:friends.filter(f=>f.accepted).length,weather:wxCache(),passCode,buddyXP:window.SnowBuddy?.xp()||0,posts:myPosts.posts,videos:myPosts.videos})}
// Weather on each ski day, for the weather medals. Fetched once per resort and day from Open-Meteo (free, no key) and kept on this phone.
const WX_KEY="snowgo-wx";let wxMem=null,wxBusy=false,myPosts={posts:0,videos:0};
function wxCache(){if(!wxMem){try{wxMem=JSON.parse(localStorage.getItem(WX_KEY)||"{}")}catch{wxMem={}}}return wxMem}
async function loadWeather(){if(wxBusy)return;const c=wxCache(),today=new Date().toLocaleDateString("en-CA",{timeZone:"America/New_York"}),need={};
 for(const v of visits){if(c[v.resort_id+"|"+v.day]||v.day>=today||!get(v.resort_id))continue;(need[v.resort_id]=need[v.resort_id]||[]).push(v.day)}
 const ids=Object.keys(need);if(!ids.length)return;wxBusy=true;let got=false;const recent=new Date(Date.now()-80*864e5).toISOString().slice(0,10);
 try{for(const id of ids.slice(0,12)){const r=get(id);for(const days of [need[id].filter(d=>d>=recent),need[id].filter(d=>d<recent)]){if(!days.length)continue;days.sort();
  const start=new Date(Date.parse(days[0]+"T12:00:00Z")-864e5).toISOString().slice(0,10),host=days[0]>=recent?"api.open-meteo.com/v1/forecast":"archive-api.open-meteo.com/v1/archive";
  try{const res=await fetch("https://"+host+"?latitude="+r.lat+"&longitude="+r.lon+"&start_date="+start+"&end_date="+days[days.length-1]+"&daily=snowfall_sum,temperature_2m_max,temperature_2m_min,rain_sum&timezone=America%2FNew_York");if(!res.ok)continue;const d=(await res.json()).daily;if(!d?.time)continue;
   for(const day of days){const i=d.time.indexOf(day);if(i<0||d.temperature_2m_max[i]==null)continue;c[id+"|"+day]={s:d.snowfall_sum[i]||0,s1:i>0?d.snowfall_sum[i-1]||0:0,tmax:d.temperature_2m_max[i],tmin:d.temperature_2m_min[i],r:d.rain_sum[i]||0};got=true}}catch{}}}}
 finally{wxBusy=false}if(got){try{localStorage.setItem(WX_KEY,JSON.stringify(c))}catch{}drawJournal()}}
async function loadMyPosts(){if(!user||!sb)return;const r=await sb.from("sg_moments").select("media").eq("user_id",user.id);if(r.error)return;const list=r.data||[];myPosts={posts:list.length,videos:list.reduce((n,m)=>n+(m.media||[]).filter(x=>x.type==="video").length,0)};drawJournal()}
const medalCount=p=>p.medals.reduce((s,x)=>s+x.tier,0);
function pendingInvite(){try{return localStorage.getItem(INV_KEY)||""}catch{return ""}}
function redirectTo(){const c=pendingInvite();return location.origin+"/"+(c?"?invite="+encodeURIComponent(c):"")}
// ?invite=CODE → remember it until the person is signed in, then add the friend automatically.
(()=>{const p=new URLSearchParams(location.search),c=(p.get("invite")||"").trim();if(!c)return;if(/^[0-9A-Za-z]{4,32}$/.test(c))try{localStorage.setItem(INV_KEY,c.toUpperCase())}catch{}p.delete("invite");const q=p.toString();history.replaceState(null,"",location.pathname+(q?"?"+q:"")+location.hash)})();
function friendName(id){return id===user?.id?me?.name||"我":friends.find(f=>f.user_id===id)?.name||"雪友"}
function friendStats(id){
 const vs=friendVisits.filter(v=>v.user_id===id),p=SnowJournal.progress(vs,resorts),s=SnowJournal.summarize(vs),mine=new Map();
 for(const v of visits){if(!mine.has(v.day))mine.set(v.day,new Set());mine.get(v.day).add(v.resort_id)}
 let together=0,sameResort=0;for(const d of new Set(vs.map(v=>v.day)))if(mine.has(d)){together++;if(vs.some(v=>v.day===d&&mine.get(d).has(v.resort_id)))sameResort++}
 return {vs,p,s,together,sameResort};
}
function showMeTab(t){meTab=["me","friends","settings"].includes(t)?t:"me";document.querySelectorAll("#meTabs button").forEach(b=>b.classList.toggle("active",b.dataset.t===meTab));document.querySelectorAll("#socialView .me-pane").forEach(p=>p.hidden=p.dataset.pane!==meTab);if(meTab==="friends"&&friendMap)setTimeout(()=>friendMap.invalidateSize(),50)}
$("meTabs").onclick=e=>{const b=e.target.closest("[data-t]");if(b)showMeTab(b.dataset.t)};
function drawCard(){
 const p=myProgress(),j=SnowJournal.summarize(visits),name=user?(me?.name||"雪友"):"访客",nt=nextTitle(p.level),accepted=friends.filter(f=>f.accepted).length;
 const ascii=/^[\x20-\x7e]+$/.test(name)?name.toUpperCase().replace(/[^A-Z0-9]+/g,"<"):"SNOWGO",mrz=x=>(x+"<".repeat(36)).slice(0,36);
 $("idCard").innerHTML='<div class="id-head"><span>SNOWGO · 雪友证</span><span>WINTER 26/27</span></div><div class="id-main"><button class="id-av" id="idAv" aria-label="换头像">'+avHtml(myAv(),p.level,"big")+'<i>✎</i></button><div class="id-fields"><small>姓名 NAME</small><b class="id-name" data-noi18n>'+esc(name)+'</b><span class="id-lv"><em>Lv.'+p.level+'</em>'+esc(titleOf(p.level))+'</span><div class="id-xp"><i style="width:'+Math.round(p.progress*100)+'%"></i></div><small>'+(p.toNext?"再得 "+p.toNext.toLocaleString()+" 经验升级"+(nt?" · Lv."+nt[0]+" 变「"+nt[1]+"」":""):"已满级")+'</small></div></div><div class="id-stats"><div><b>'+j.days+'</b><small>滑雪日</small></div><div><b>'+j.mountains+'</b><small>雪场</small></div><div><b>'+medalCount(p)+'</b><small>奖牌</small></div><div><b>'+(user?accepted:"—")+'</b><small>雪友</small></div></div><div class="mrz">'+esc(mrz("SG<<"+ascii))+'<br>'+esc(mrz((me?.code||"GUEST")+"<<LV"+p.level+"<<"+j.days+"<<"+j.mountains))+'</div>';
 $("idAv").onclick=()=>{showMeTab("settings");$("avatarCard").open=true;$("avatarCard").scrollIntoView({behavior:"smooth",block:"center"})};
 $("navAv").innerHTML=esc(parseAv(myAv()).e);$("profileNav").style.setProperty("--av",parseAv(myAv()).bg);
}
function drawMe(){
 const pics=Object.entries(photoMap()).map(([k,src])=>{const [id,day]=k.split("|");return {id,day,src}}).filter(x=>get(x.id)&&/^\d{4}-\d{2}-\d{2}$/.test(x.day)).sort((a,b)=>b.day.localeCompare(a.day));
 $("mePhotos").innerHTML=pics.length?pics.slice(0,9).map(x=>'<button class="ph-tile" data-pass-resort="'+x.id+'"><img alt="" loading="lazy" src="'+esc(x.src)+'"><span>'+esc(get(x.id).name)+' · '+(+x.day.slice(5,7))+'/'+(+x.day.slice(8))+'</span></button>').join(""):'<button class="empty-line" data-log>📷 <span>打卡时加张照片，就会出现在这里</span></button>';
 const seen=[...new Set([...visits].sort((a,b)=>b.day.localeCompare(a.day)).map(v=>v.resort_id))].map(get).filter(Boolean);
 $("meStamps").innerHTML=seen.length?seen.map(r=>'<button class="mini-stamp" data-pass-resort="'+r.id+'">'+stampFor(r)+'</button>').join(""):'<p class="meta">还没有印章。去任意雪场打卡，盖下第一枚。</p>';
 const got=myProgress().medals.filter(x=>x.tier).sort((a,b)=>b.tier-a.tier);$("meMedalsCount").textContent=got.length+" / "+myProgress().medals.length;$("meMedals").innerHTML=got.length?got.slice(0,8).map(x=>'<span class="medal t'+x.tier+'"><span class="medal-disc">'+medalIcon(x)+'</span><b>'+esc(x.name)+'</b></span>').join(""):'<p class="meta">还没有奖牌。打一次卡就能拿到第一枚。</p>';
}
function drawFriends(){
 const inc=friends.filter(f=>!f.accepted&&f.incoming),out=friends.filter(f=>!f.accepted&&!f.incoming),acc=friends.filter(f=>f.accepted);
 $("friendRequests").hidden=!(inc.length||out.length);
 $("friendRequests").innerHTML='<h3>好友请求</h3>'+inc.map(f=>'<div class="req-row">'+avHtml(f.avatar,1,"row")+'<b data-noi18n>'+esc(f.name)+'</b><button class="primary" data-friend-action="accept" data-id="'+f.user_id+'">接受</button><button class="outline" data-friend-action="remove" data-id="'+f.user_id+'">拒绝</button></div>').join("")+out.map(f=>'<div class="req-row">'+avHtml(f.avatar,1,"row")+'<b><span data-noi18n>'+esc(f.name)+'</span><small>等对方接受</small></b><button class="outline" data-friend-action="remove" data-id="'+f.user_id+'">取消</button></div>').join("");
 $("friendCount").textContent=acc.length||"";$("meFrDot").hidden=$("tabFrDot").hidden=!inc.length;
 $("myCode").textContent=me?.code||"········";
 $("friendsList").innerHTML=acc.length?acc.map(f=>{const st=friendStats(f.user_id),last=[...new Set([...st.vs].sort((a,b)=>b.day.localeCompare(a.day)).map(v=>v.resort_id))].slice(0,3).map(get).filter(Boolean);
  return '<button class="fr-card" data-pal="'+f.user_id+'">'+avHtml(f.avatar,st.p.level,"row")+'<span class="fr-who"><b data-noi18n>'+esc(f.name)+'</b><small><em class="lv-tag">Lv.'+st.p.level+'</em> '+esc(titleOf(st.p.level))+'</small><small>本季 '+st.s.days+' 天 · '+st.s.mountains+' 座雪场'+(st.together?' · 同滑 '+st.together+' 天':'')+'</small></span><span class="fr-stamps">'+last.map(r=>SnowStamp.svg(r,{state:"inked",rough:false})).join("")+'</span></button>'}).join(""):'<div class="empty-tile">🏂<span>还没有雪友。点「邀请好友」把链接发给朋友，对方登录后就自动加上。</span></div>';
}
const okPhoto=p=>typeof p.photo==="string"&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.photo);
function postTile(p){return '<figure class="ph-post">'+(okPhoto(p)?'<img alt="滑雪照片" loading="lazy" src="'+esc(p.photo)+'">':'')+'<figcaption><b data-noi18n>'+esc(friendName(p.user_id))+'</b> · '+esc(get(p.resort_id)?.name||"")+(p.caption?'<small data-noi18n>'+esc(p.caption)+'</small>':'')+'</figcaption>'+(p.user_id===user?.id?'<button class="ph-del" data-delete-post="'+p.id+'" aria-label="删除照片">✕</button>':'')+'</figure>'}
function drawAvatarEditor(){const a=parseAv(avDraft||myAv());$("avPreview").innerHTML=avHtml(a.e+"|"+a.bg,myProgress().level,"big");$("avEmojis").innerHTML=EMOJIS.map(e=>'<button type="button" data-e="'+e+'"'+(e===a.e?' class="on"':'')+'>'+e+'</button>').join("");$("avColors").innerHTML=COLORS.map(c=>'<button type="button" data-c="'+c+'"'+(c===a.bg?' class="on"':'')+' style="--av:'+c+'" aria-label="背景色 '+c+'"></button>').join("")}
function drawSocial(){drawCard();drawMe();drawFriends();drawAvatarEditor();$("shareVisits").checked=me?.share_visits!==false;if(palOpen&&$("palSheet").open)openPal(palOpen)}
function openPal(id){
 const f=friends.find(x=>x.user_id===id);if(!f)return;palOpen=id;const st=friendStats(id),since=f.since?new Date(f.since):null,ps=posts.filter(p=>p.user_id===id),latest=new Map();
 const pics=new Map();for(const v of [...st.vs].sort((a,b)=>a.day.localeCompare(b.day))){latest.set(v.resort_id,v.day);if(v.photo)pics.set(v.resort_id,{photo:v.photo,day:v.day})}
 $("palTitle").textContent=f.name;
 $("palBody").innerHTML='<div class="pal-hero">'+avHtml(f.avatar,st.p.level,"big")+'<div><b data-noi18n>'+esc(f.name)+'</b><span class="id-lv"><em>Lv.'+st.p.level+'</em>'+esc(titleOf(st.p.level))+'</span>'+(since&&!isNaN(since)?'<small>'+since.getFullYear()+' 年 '+(since.getMonth()+1)+' 月 '+since.getDate()+' 日成为雪友</small>':'')+'</div></div>'
  +'<div class="id-stats pal-stats"><div><b>'+st.s.days+'</b><small>本季滑雪日</small></div><div><b>'+latest.size+'</b><small>去过雪场</small></div><div><b>'+medalCount(st.p)+'</b><small>奖牌</small></div></div>'
  +'<div class="pal-together">'+(st.together?'🤝 你们有 '+st.together+' 天同一天在滑雪'+(st.sameResort?'，其中 '+st.sameResort+' 天在同一座雪场':''):'⛷️ 还没有同一天滑过，约一次吧！')+'</div>'
  +'<h3>TA 的印章</h3>'+(latest.size?'<div class="stamp-grid">'+[...latest].map(([rid,day])=>{const r=get(rid);return r?'<button class="stamp-tile inked" data-pass-resort="'+rid+'"><span class="passport-stamp">'+(pics.get(rid)?SnowStamp.svg(r,{state:"photo",photo:pics.get(rid).photo,day:pics.get(rid).day}):SnowStamp.svg(r,{state:"inked",day}))+'</span><span>'+esc(r.name)+'</span></button>':""}).join("")+'</div>':'<p class="meta">TA 还没有打卡，或者关掉了打卡分享。</p>')
  +(moments.some(m=>m.user_id===id)?'<h3>TA 的动态</h3><div class="moment-feed">'+moments.filter(m=>m.user_id===id).map(momentCard).join("")+'</div>':'')+(ps.length?'<h3>TA 分享的照片</h3><div class="photo-wall">'+ps.map(postTile).join("")+'</div>':'')
  +'<button class="outline wide danger" data-unfriend="'+id+'">移除这个雪友</button>';
 if(!$("palSheet").open)$("palSheet").showModal();
}
$("palClose").onclick=()=>{palOpen=null;$("palSheet").close()};
$("palSheet").addEventListener("close",()=>{palOpen=null});
$("palBody").onclick=async e=>{const r=e.target.closest("[data-pass-resort]");if(r){$("palSheet").close();if(typeof showDetail==="function")showDetail(r.dataset.passResort);return}
 const u=e.target.closest("[data-unfriend]");if(!u||!confirm("确定移除「"+friendName(u.dataset.unfriend)+"」？对方也会看不到你的打卡。"))return;
 try{check(await sb.rpc("sg_friend_action",{other:u.dataset.unfriend,decision:"remove"}));$("palSheet").close();await loadFriends();await loadPosts();msg("已移除")}catch(e){msg(e.message)}};
async function loadFriends(){friends=check(await sb.rpc("sg_friends_list"))||[];try{friendVisits=check(await sb.rpc("sg_friends_visits"))||[]}catch{friendVisits=[]}drawJournal()}
async function applyInvite(){const c=pendingInvite();if(!c||!user||!me)return;try{localStorage.removeItem(INV_KEY)}catch{}if(c===me.code)return;try{check(await sb.rpc("sg_request",{invite:c}));await loadFriends();await loadPosts();switchTab("socialView");showMeTab("friends");msg("已经通过邀请链接加为雪友 🎉")}catch{msg("这个邀请链接无效或已失效")}}
// Accept a bare code, a code with spaces/dashes, or a whole invite link.
function cleanInvite(v){v=String(v||"").trim();const m=v.match(/[?&]invite=([^&#\s]+)/i);if(m)v=decodeURIComponent(m[1]);return v.replace(/[^0-9a-z]/gi,"").toUpperCase()}
$("friendForm").onsubmit=async e=>{e.preventDefault();const code=cleanInvite($("inviteCode").value),btn=e.target.querySelector("button"),say=t=>{$("friendMsg").textContent=t};
 if(!code){say("先输入朋友的邀请码");return}if(me?.code&&code===me.code){say("这是你自己的邀请码，要填朋友的");return}
 btn.disabled=true;say("正在添加…");
 try{check(await sb.rpc("sg_request",{invite:code}));$("inviteCode").value="";await loadFriends();await loadPosts();say("已加为雪友 🎉")}catch(e){say(/Invalid invite/.test(e.message)?"邀请码不对，再检查一下":/Sign in/.test(e.message)?"先登录再加好友":e.message)}finally{btn.disabled=false}};
$("friendRequests").onclick=async e=>{const b=e.target.closest("[data-friend-action]");if(!b)return;try{check(await sb.rpc("sg_friend_action",{other:b.dataset.id,decision:b.dataset.friendAction}));await loadFriends();await loadPosts();if(sharing)await poll()}catch(e){msg(e.message)}};
$("friendsList").onclick=e=>{const b=e.target.closest("[data-pal]");if(b)openPal(b.dataset.pal)};
$("profileForm").onsubmit=async e=>{e.preventDefault();try{me=check(await sb.rpc("sg_me",{display_name:$("displayName").value}));drawSocial();msg("昵称已保存")}catch(e){msg(e.message)}};
$("copyCode").onclick=async()=>{try{await navigator.clipboard.writeText(me.code);msg("邀请码已复制")}catch{msg("请手动复制："+me?.code)}};
$("inviteShare").onclick=async()=>{if(!me?.code)return;const url=location.origin+"/?invite="+me.code,zh=(me.name?me.name+" ":"")+"邀请你一起用 SnowGo 记滑雪、看彼此的雪场印章！\n打开链接，登录后自动加为雪友：\n"+url+"\n（或者在「好友」页输入邀请码："+me.code+"）",en=(me.name?me.name+" invites you":"Join me")+" on SnowGo to log ski days and see each other’s resort stamps!\nOpen the link and sign in — we’ll be ski buddies automatically:\n"+url+"\n(Or enter invite code "+me.code+" on the Friends page.)",lg=window.SnowI18n?.lang||"zh",text=lg==="zh"?zh:lg==="en"?en:zh+"\n\n"+en;if(navigator.share){try{await navigator.share({title:"SnowGo",text})}catch{}}else{try{await navigator.clipboard.writeText(text);msg("邀请链接已复制，发给朋友吧")}catch{prompt("复制这个链接发给朋友",url)}}};
$("avEmojis").onclick=e=>{const b=e.target.closest("[data-e]");if(!b)return;avDraft=b.dataset.e+"|"+parseAv(avDraft||myAv()).bg;drawAvatarEditor()};
$("avColors").onclick=e=>{const b=e.target.closest("[data-c]");if(!b)return;avDraft=parseAv(avDraft||myAv()).e+"|"+b.dataset.c;drawAvatarEditor()};
$("avSave").onclick=async()=>{const v=avDraft||myAv();try{localStorage.setItem(AV_KEY,v)}catch{}let note="头像已更新";if(user){try{me=check(await sb.rpc("sg_set_profile",{new_avatar:v}))}catch{note="头像先存在这台设备上（云端还没升级）"}}avDraft=null;drawSocial();msg(note)};
$("shareVisits").onchange=async e=>{const on=e.target.checked;try{me=check(await sb.rpc("sg_set_profile",{new_share:on}));msg(on?"雪友可以看到你的打卡了":"已关闭：雪友看不到你的打卡")}catch(err){e.target.checked=!on;msg("没改成功："+err.message)}};
$("langSeg").onclick=e=>{const b=e.target.closest("[data-lang]");if(b&&window.SnowI18n)SnowI18n.set(b.dataset.lang)};
if(window.SnowI18n)document.querySelectorAll("#langSeg [data-lang]").forEach(b=>b.classList.toggle("active",b.dataset.lang===SnowI18n.pref));
$("socialView").addEventListener("click",e=>{const g=e.target.closest("[data-t-go]");if(g){showMeTab(g.dataset.tGo);return}const go=e.target.closest("[data-goto]");if(go){switchTab(go.dataset.goto);return}const l=e.target.closest("[data-log]");if(l){$("visitSheet").showModal();return}const r=e.target.closest("#mePhotos [data-pass-resort],#meStamps [data-pass-resort]");if(r&&typeof showDetail==="function")showDetail(r.dataset.passResort)});
function renderLive(list){list=list.filter(f=>Date.now()-Date.parse(f.updated_at)<120000);$("liveList").innerHTML=list.length?list.map(f=>'<p><b>'+esc(f.name)+'</b> · '+Math.max(0,Math.round((Date.now()-Date.parse(f.updated_at))/1000))+'秒前 · ±'+Math.round(f.accuracy)+'m</p>').join(""):'<p class="meta">没有同场且正在共享位置的好友。</p>';if(!window.L||$("socialView").hidden||!ownPos)return;if(!friendMap){friendMap=L.map("friendMap");L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap contributors",maxZoom:19}).addTo(friendMap);layer=L.layerGroup().addTo(friendMap);friendMap.setView([ownPos.lat,ownPos.lon],15)}friendMap.invalidateSize();layer.clearLayers();L.circleMarker([ownPos.lat,ownPos.lon],{radius:8,color:"#326d86",fillOpacity:1}).addTo(layer).bindTooltip("我");list.forEach(f=>{L.circleMarker([f.lat,f.lon],{radius:8,color:"#a27748",fillOpacity:1}).addTo(layer).bindTooltip(esc(f.name));L.circle([f.lat,f.lon],{radius:f.accuracy,color:"#a27748",weight:1,fillOpacity:.1}).addTo(layer)});}
async function poll(){if(!sharing)return;const token=generation;try{const rows=check(await sb.rpc("sg_nearby_friends"))||[];if(sharing&&token===generation)renderLive(rows)}catch(e){if(token===generation){renderLive([]);msg("位置读取失败："+e.message)}}}
async function stop(reason="已停止共享"){if(stopping)return;stopping=true;generation++;sharing=false;if(watch!==null)navigator.geolocation.clearWatch(watch);watch=null;clearInterval(timer);clearTimeout(expiry);timer=null;expiry=null;ownPos=null;selectedResort=null;lastSent=0;if(layer)layer.clearLayers();$("livePanel").hidden=true;$("liveStart").disabled=true;$("liveStop").disabled=true;$("liveResort").disabled=false;$("liveList").textContent="";msg(reason);try{await pending;if(sb&&user)check(await sb.rpc("sg_stop_share"))}catch{msg(reason+"；网络异常，服务器上的位置最多再显示2分钟")}finally{stopping=false;$("liveStart").disabled=false} }
$("liveStop").onclick=()=>stop();
$("liveStart").onclick=()=>{if(!user||sharing||stopping)return;const r=get($("liveResort").value);if(!navigator.geolocation){msg("浏览器不支持 GPS");return}if(!confirm("仅和同一雪场、已互相添加且也开启共享的好友分享实时位置。最长2小时，关闭页面或切至后台会停止，位置可能延迟。确认开启？"))return;sharing=true;selectedResort=r.id;const token=++generation;let started=false;$("liveStart").disabled=true;$("liveStop").disabled=false;$("liveResort").disabled=true;msg("正在获取 GPS，请在雪场且允许定位…");expiry=setTimeout(()=>stop("两小时共享已结束"),7200000);watch=navigator.geolocation.watchPosition(p=>{if(!sharing||token!==generation)return;const c=p.coords,k=Math.PI/180,d=Math.hypot((c.latitude-r.lat)*111.2,(c.longitude-r.lon)*111.2*Math.cos(r.lat*k));if(c.accuracy>200||d>5){if(started)stop("已离开近似雪场范围或 GPS 精度不足，停止共享");else msg("需位于所选雪场约5km范围内，GPS 精度≤200m");return}ownPos={lat:c.latitude,lon:c.longitude};if(Date.now()-lastSent<15000)return;lastSent=Date.now();pending=pending.catch(()=>{}).then(async()=>{if(!sharing||token!==generation)return;check(await sb.rpc("sg_share",{resort:r.id,latitude:c.latitude,longitude:c.longitude,accuracy_m:c.accuracy,starting:!started}));if(!sharing||token!==generation)return;started=true;$("livePanel").hidden=false;msg("正在共享 · 仅同场好友 · "+r.name);await poll()}).catch(e=>{if(token===generation){stop("共享失败："+e.message)}})},e=>stop("GPS 不可用："+e.message),{enableHighAccuracy:true,maximumAge:5000,timeout:20000});timer=setInterval(()=>{if(sharing&&started&&Date.now()-lastSent>105000)stop("GPS 更新中断，已停止共享");else poll()},15000)};
document.addEventListener("visibilitychange",()=>{if(document.hidden&&sharing)stop("切至后台，已停止共享")});window.addEventListener("pagehide",()=>{if(sharing)stop("页面已关闭")});
async function compress(file,maxDim=900,limit=420000){if(!file||!file.type.startsWith("image/")||file.size>15*1024*1024)throw Error("请选择15MB以内的照片");const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const canvas=document.createElement("canvas");let scale=Math.min(1,maxDim/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);for(let q=.8;q>=.2;q-=.1){const data=canvas.toDataURL("image/jpeg",q);if(data.length<=limit&&data.startsWith("data:image/jpeg;base64,"))return data}throw Error("照片压缩后仍太大")}finally{URL.revokeObjectURL(url)}}
// ---- 滑雪日动态: up to 9 photos + 1 short video per post, buddies only ----
const MB=1024*1024,MAX_PHOTOS=9,MAX_VIDEO=20*MB,BUCKET="sg-moments";
let moments=[],mediaUrls={},momentFiles=[],momentsReady=false,viewer={list:[],i:0};
function dataBlob(d){const [h,b]=d.split(",");const bin=atob(b),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return new Blob([a],{type:h.slice(5,h.indexOf(";"))})}
function videoType(f){return /quicktime|\.mov$/i.test(f.type||f.name)?"video/quicktime":/webm/i.test(f.type)?"video/webm":"video/mp4"}
function drawMomentPreview(){$("momentPreview").innerHTML=momentFiles.map((f,i)=>'<span class="mp-item">'+(f.type.startsWith("video/")?'<video src="'+f.url+'" muted playsinline></video><i>▶</i>':'<img src="'+f.url+'" alt="">')+'<button type="button" data-mp-del="'+i+'" aria-label="去掉">✕</button></span>').join("")}
$("momentFiles").onchange=e=>{const add=[...e.target.files];e.target.value="";let note="";
 for(const f of add){const isV=f.type.startsWith("video/");
  if(isV){if(momentFiles.some(x=>x.type.startsWith("video/"))){note="一条动态只能放 1 段视频";continue}if(f.size>MAX_VIDEO){note="视频太大了（"+Math.round(f.size/MB)+"MB），要 20MB 以内，剪短一点再试";continue}}
  else if(f.type.startsWith("image/")){if(momentFiles.filter(x=>!x.type.startsWith("video/")).length>=MAX_PHOTOS){note="最多 9 张照片";continue}}else continue;
  momentFiles.push(Object.assign(f,{url:URL.createObjectURL(f)}))}
 $("momentMsg").textContent=note;drawMomentPreview()};
$("momentPreview").onclick=e=>{const b=e.target.closest("[data-mp-del]");if(!b)return;const [f]=momentFiles.splice(+b.dataset.mpDel,1);URL.revokeObjectURL(f.url);drawMomentPreview()};
$("momentForm").onsubmit=async e=>{e.preventDefault();const say=t=>$("momentMsg").textContent=t,btn=$("momentSend");
 if(!user){say("先登录");return}if(!momentFiles.length){say("先选几张照片或一段视频");return}
 if(!confirm("这条动态会给你的雪友看，他们可能会截图或保存。发布？"))return;
 const id=crypto.randomUUID(),media=[],done=[];btn.disabled=true;
 try{for(let i=0;i<momentFiles.length;i++){const f=momentFiles[i],isV=f.type.startsWith("video/");say("正在上传 "+(i+1)+" / "+momentFiles.length+(isV?"（视频会慢一点）":"")+"…");
   const body=isV?f:dataBlob(await compress(f,1600,700000)),type=isV?videoType(f):"image/jpeg",path=user.id+"/"+id+"/"+i+(isV?(type==="video/quicktime"?".mov":type==="video/webm"?".webm":".mp4"):".jpg");
   const up=await sb.storage.from(BUCKET).upload(path,body,{contentType:type,upsert:false});if(up.error)throw up.error;done.push(path);media.push({path,type:isV?"video":"image"})}
  check(await sb.from("sg_moments").insert({id,user_id:user.id,resort_id:$("momentResort").value,day:$("momentDay").value,caption:$("momentCaption").value.trim(),media}));
  momentFiles.forEach(f=>URL.revokeObjectURL(f.url));momentFiles=[];drawMomentPreview();$("momentCaption").value="";$("momentSheet").close();say("");switchTab("feedView");await loadMoments();msg("动态已发布 🎉")}
 catch(x){if(done.length)await sb.storage.from(BUCKET).remove(done).catch(()=>{});const m=x?.message||String(x);say("没发出去："+(/Too many posts/.test(m)?"今天发得太多了，明天再发":/Bucket not found|relation .*sg_moments|sg_moments/i.test(m)?"动态功能还没开通（需要在数据库运行一段代码）":/exceeded|too large|Payload/i.test(m)?"文件太大":m))}
 finally{btn.disabled=false}};
function openMoment(resort,day){if(!user){switchTab("feedView");return}if(resort)$("momentResort").value=resort;$("momentDay").value=day||today();$("momentMsg").textContent="";$("momentSheet").showModal()}
$("momentClose").onclick=()=>$("momentSheet").close();$("feedCompose").onclick=()=>openMoment();$("feedLogin").onclick=()=>{switchTab("socialView");showMeTab("settings")};
const SEEN_KEY="snowgo-feed-seen";const seenAt=()=>{try{return localStorage.getItem(SEEN_KEY)||""}catch{return ""}};
function feedDot(){const s=seenAt(),n=moments.some(m=>m.user_id!==user?.id&&m.created_at>s);$("feedDot").hidden=!n||state?.tab==="feedView"}
function markFeedSeen(){try{localStorage.setItem(SEEN_KEY,new Date().toISOString())}catch{}$("feedDot").hidden=true}
async function loadMoments(){if(!user){moments=[];$("moments").innerHTML="";return}
 const r=await sb.from("sg_moments").select("id,user_id,resort_id,day,caption,media,created_at").order("created_at",{ascending:false}).limit(40);
 if(r.error){momentsReady=false;moments=[];$("moments").innerHTML="";return}momentsReady=true;moments=r.data||[];loadMyPosts();
 const need=[...new Set(moments.flatMap(m=>(m.media||[]).map(x=>x.path)).filter(p=>!mediaUrls[p]))];
 if(need.length){const s=await sb.storage.from(BUCKET).createSignedUrls(need,6*3600);for(const x of s.data||[])if(x.signedUrl)mediaUrls[x.path]=x.signedUrl}
 $("moments").innerHTML=moments.length?moments.map(momentCard).join(""):'<div class="empty-tile">🎿<span>还没有动态。滑完发一条，放几张照片和一段视频，雪友都能看到。</span></div>';
 feedDot();if(palOpen&&$("palSheet").open)openPal(palOpen)}
function momentCard(m){const f=m.user_id===user?.id?{name:me?.name||"我",avatar:me?.avatar}:friends.find(x=>x.user_id===m.user_id)||{name:"雪友"},r=get(m.resort_id),list=(m.media||[]).filter(x=>mediaUrls[x.path]);
 const vid=list.find(x=>x.type==="video"),pics=list.filter(x=>x.type==="image");
 return '<article class="card moment" data-moment="'+m.id+'"><div class="mo-head">'+avHtml(f.avatar,null,"sm")+'<div><b data-noi18n>'+esc(f.name)+'</b><small>'+esc(r?.name||"")+' · '+(+m.day.slice(5,7))+'/'+(+m.day.slice(8))+' '+weekZh(m.day)+'</small></div>'+(m.user_id===user?.id?'<button class="ph-del" data-delete-moment="'+m.id+'" aria-label="删除动态">✕</button>':'')+'</div>'
  +(m.caption?'<p data-noi18n>'+esc(m.caption)+'</p>':'')
  +(vid?'<video class="moment-video" src="'+esc(mediaUrls[vid.path])+'" controls playsinline preload="metadata"></video>':'')
  +(pics.length?'<div class="moment-pics n'+Math.min(pics.length,3)+'">'+pics.map((x,i)=>'<img loading="lazy" alt="" src="'+esc(mediaUrls[x.path])+'" data-view="'+m.id+'|'+i+'">').join("")+'</div>':'')+'</article>'}
function weekZh(d){return "周"+"日一二三四五六"[new Date(d+"T12:00:00Z").getUTCDay()]}
function showMedia(){const x=viewer.list[viewer.i];$("mediaView").innerHTML=x?'<img alt="" src="'+esc(x)+'">':"";$("mediaPrev").hidden=viewer.i<=0;$("mediaNext").hidden=viewer.i>=viewer.list.length-1}
document.addEventListener("click",async e=>{const v=e.target.closest("[data-view]");if(v){const [id,i]=v.dataset.view.split("|"),m=moments.find(x=>x.id===id);if(!m)return;viewer={list:m.media.filter(x=>x.type==="image"&&mediaUrls[x.path]).map(x=>mediaUrls[x.path]),i:+i};showMedia();$("mediaSheet").showModal();return}
 const d=e.target.closest("[data-delete-moment]");if(d){if(!confirm("删除这条动态？照片和视频也会一起删掉。"))return;const m=moments.find(x=>x.id===d.dataset.deleteMoment);try{if(m)await sb.storage.from(BUCKET).remove(m.media.map(x=>x.path));check(await sb.from("sg_moments").delete().eq("id",m.id).eq("user_id",user.id));await loadMoments()}catch(x){msg(x.message)}}});
$("mediaClose").onclick=()=>$("mediaSheet").close();$("mediaPrev").onclick=()=>{viewer.i--;showMedia()};$("mediaNext").onclick=()=>{viewer.i++;showMedia()};
async function loadPosts(){posts=check(await sb.from("sg_posts").select("id,user_id,resort_id,caption,photo,created_at").order("created_at",{ascending:false}).limit(30))||[];await loadMoments();$("posts").innerHTML=posts.length?posts.map(postTile).join(""):'';if(palOpen&&$("palSheet").open)openPal(palOpen)}
$("posts").onclick=async e=>{if(e.target.closest("img")){e.target.closest("figure").classList.toggle("big");return}const b=e.target.closest("[data-delete-post]");if(!b||!confirm("删除此照片？"))return;try{check(await sb.from("sg_posts").delete().eq("id",b.dataset.deletePost).eq("user_id",user.id));await loadPosts()}catch(e){msg(e.message)}};
$("socialRefresh").onclick=async()=>{try{await loadFriends();await loadPosts();if(sharing)await poll();msg("好友数据已更新")}catch(e){msg(e.message)}};
$("signOut").onclick=async()=>{await stop();try{check(await sb.auth.signOut())}catch(e){msg(e.message)}};
async function session(u){if(user?.id===u?.id&&me)return;if(!u)try{for(const k of Object.keys(localStorage))if(k.startsWith("snowgo-visits:"))localStorage.removeItem(k)}catch{}if(sharing)await stop();user=u;me=null;friends=[];visits=[];visitsReady=false;friendVisits=[];posts=[];palOpen=null;if($("palSheet").open)$("palSheet").close();document.querySelectorAll("#socialView .member-only").forEach(x=>x.hidden=!u);document.querySelectorAll("#socialView .guest-only").forEach(x=>x.hidden=!!u);$("sharePhotoRow").hidden=!u;$("feedGuest").hidden=!!u;$("feedCompose").hidden=!u;$("posts").innerHTML="";$("moments").innerHTML="";moments=[];drawJournal();try{if(u){me=check(await sb.rpc("sg_me",{}));$("displayName").value=me.name;$("myCode").textContent=me.code;await loadVisits();await loadFriends();await loadPosts();msg("");await applyInvite()}else{await loadVisits();msg("")}}catch(e){msg("账号数据加载失败："+e.message);journalMsg("云端记录不可用")}}
window.SnowSocial={progress(){return myProgress()},name(){return user?(me?.name||"雪友"):"访客"},photoFor(id){return latestPhoto(id)},visited(id){return seasonVisits(id).length>0},visits(){return visits.slice()},photos(){return photoMap()},stamp(r,opt){return SnowStamp.svg(r,opt)},openVisit(id){$("visitResort").value=id;document.querySelector('.tab[data-tab="journalView"]').click();$("visitSheet").showModal()},onTab(id){if(id==="socialView"&&sharing)poll();if(id==="feedView"){markFeedSeen();if(user)loadMoments().catch(()=>{})}},openMoment(r,d){openMoment(r,d)},remaining(id){return visitsReady?SnowJournal.summarize(visits).remaining(id):null}};
// At-the-resort reminder: when the app is opened at a resort (within ~3 km), offer a one-tap "实地" check-in.
// Only if switched on in Settings; uses the phone's location once per open, nothing is uploaded.
const GEO_KEY="snowgo-geo-remind",GEO_SKIP="snowgo-geo-skip";let geoAt=0;
function geoOn(){try{return localStorage.getItem(GEO_KEY)==="1"}catch{return false}}
function geoCheck(force=false){if(!geoOn()||!navigator.geolocation||document.visibilityState!=="visible")return;if(!force&&Date.now()-geoAt<15*60000)return;geoAt=Date.now();
 navigator.geolocation.getCurrentPosition(pos=>{const here=[pos.coords.latitude,pos.coords.longitude],t=today();
  const near=resorts.map(r=>[r,hav(here,[r.lat,r.lon])]).filter(([,d])=>d<=3).sort((a,b)=>a[1]-b[1])[0];if(!near)return;const r=near[0],key=r.id+"|"+t;
  let skip="";try{skip=localStorage.getItem(GEO_SKIP)||""}catch{}if(skip===key||visits.some(v=>v.resort_id===r.id&&v.day===t))return;
  const bar=$("geoNudge");bar.innerHTML='<span>📍 你在 <b data-noi18n>'+esc(r.name)+'</b>？</span><button class="primary" data-geo-go="'+esc(r.id)+'">打卡</button><button class="icon-btn" data-geo-skip="'+esc(key)+'" aria-label="关闭">×</button>';bar.hidden=false},()=>{},{enableHighAccuracy:false,maximumAge:10*60000,timeout:15000})}
document.body.insertAdjacentHTML("beforeend",'<div id="geoNudge" class="geo-nudge" role="status" hidden></div>');
$("geoNudge").onclick=e=>{const go=e.target.closest("[data-geo-go]"),sk=e.target.closest("[data-geo-skip]");if(go){const id=go.dataset.geoGo;pendingOnsite=id+"|"+today();$("geoNudge").hidden=true;$("visitDate").value=today();window.SnowSocial.openVisit(id)}if(sk){try{localStorage.setItem(GEO_SKIP,sk.dataset.geoSkip)}catch{}$("geoNudge").hidden=true}};
$("visitSheet").addEventListener("close",()=>{setTimeout(()=>{pendingOnsite=null},0)});
document.addEventListener("visibilitychange",()=>geoCheck());
{const box=$("geoRemind");if(box){box.checked=geoOn();box.onchange=()=>{if(box.checked){navigator.geolocation?.getCurrentPosition(()=>{try{localStorage.setItem(GEO_KEY,"1")}catch{}geoCheck(true)},()=>{box.checked=false;journalMsg("没拿到位置：请在手机设置里允许 SnowGo 使用位置")},{timeout:15000})}else{try{localStorage.removeItem(GEO_KEY)}catch{}$("geoNudge").hidden=true}}}}
setTimeout(()=>geoCheck(),2500);
// Login like Go Fish: email + password works inside the iPhone home-screen app.
// (A link in an email always opens Safari, which keeps its own separate login.)
const authStep=new WeakMap();
function authHtml(step){
 if(step==="code")return '<form data-auth-form="code"><label>邮箱<input name="email" type="email" required autocomplete="email" inputmode="email"></label><button type="button" class="outline" data-auth-act="send">发送验证码</button><label>验证码<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="邮件里的数字"></label><button class="primary">登录</button></form><p class="meta">把邮件里的数字填进来就行。别点邮件里的链接——那样只会在 Safari 里登录，主屏幕上的 SnowGo 还是没登录。邮件里只有链接、没有数字的话，请用密码登录。</p><div class="auth-links"><button type="button" class="link-btn" data-auth-act="pw">‹ 用密码登录</button></div><p class="auth-msg" role="status"></p>';
 if(step==="signup")return '<form data-auth-form="signup"><label>邮箱<input name="email" type="email" required autocomplete="email" inputmode="email"></label><label>设一个密码（至少 6 位）<input name="pw" type="password" required minlength="6" autocomplete="new-password"></label><button class="primary">注册</button></form><p class="meta">用过 FishGo 的话不用注册，直接用 FishGo 的邮箱和密码登录。</p><div class="auth-links"><button type="button" class="link-btn" data-auth-act="pw">‹ 已有账号，去登录</button></div><p class="auth-msg" role="status"></p>';
 return '<form data-auth-form="pw"><label>邮箱<input name="email" type="email" required autocomplete="username" inputmode="email"></label><label>密码<input name="pw" type="password" required minlength="6" autocomplete="current-password"></label><button class="primary">登录</button></form><p class="meta">和 FishGo 是同一个账号，密码通用。</p><div class="auth-links"><button type="button" class="link-btn" data-auth-act="signup">第一次用？注册</button><button type="button" class="link-btn" data-auth-act="code">没有密码？用邮箱验证码</button><button type="button" class="link-btn" data-auth-act="forgot">忘记密码</button></div><p class="auth-msg" role="status"></p>';
}
function mountAuth(box){
 const draw=(step,email)=>{authStep.set(box,step);box.innerHTML=authHtml(step);if(email)box.querySelector('[name=email]').value=email};
 const say=t=>{box.querySelector(".auth-msg").textContent=t};
 const email=()=>box.querySelector('[name=email]').value.trim();
 const ready=()=>{if(sb)return true;say("账号服务连接中，稍等几秒再试");return false};
 const zh=e=>/Invalid login/i.test(e.message)?"邮箱或密码不对":/not confirmed/i.test(e.message)?"邮箱还没确认：去邮箱点确认链接，然后回来用密码登录":/rate limit|security purposes/i.test(e.message)?"发得太频繁了，等一分钟再试":/expired|invalid/i.test(e.message)?"验证码不对或已过期":e.message;
 draw("pw");
 box.addEventListener("click",async e=>{const b=e.target.closest("[data-auth-act]");if(!b)return;const a=b.dataset.authAct,em=box.querySelector('[name=email]')?.value.trim()||"";
  if(a==="pw"||a==="signup"||a==="code"){draw(a,em);return}
  if(!ready())return;if(!/^\S+@\S+\.\S+$/.test(em)){say("先填邮箱");return}
  b.disabled=true;try{
   if(a==="send"){check(await sb.auth.signInWithOtp({email:em,options:{emailRedirectTo:redirectTo()}}));say("已发送，去邮箱看一下（也可能在垃圾邮件里）");box.querySelector('[name=code]').focus()}
   if(a==="forgot"){check(await sb.auth.resetPasswordForEmail(em,{redirectTo:redirectTo()}));say("重设密码的邮件已发出。点邮件里的链接，在打开的页面「设置」里设新密码，再回主屏幕 App 用新密码登录")}
  }catch(err){say(zh(err))}finally{setTimeout(()=>{b.disabled=false},a==="send"?30000:2000)}});
 box.addEventListener("input",e=>{if(e.target.name==="code"){e.target.value=e.target.value.replace(/\D/g,"").slice(0,8);if(e.target.value.length===6||e.target.value.length===8)box.querySelector("form").requestSubmit()}});
 box.addEventListener("submit",async e=>{e.preventDefault();if(!ready())return;const f=e.target,btn=f.querySelector(".primary"),kind=f.dataset.authForm;btn.disabled=true;try{
   if(kind==="pw"){check(await sb.auth.signInWithPassword({email:email(),password:f.pw.value}));say("登录成功")}
   if(kind==="code"){const code=f.code.value.replace(/\D/g,"");if(code.length<6){say("填邮件里的数字验证码");return}check(await sb.auth.verifyOtp({email:email(),token:code,type:"email"}));say("登录成功")}
   if(kind==="signup"){const d=check(await sb.auth.signUp({email:email(),password:f.pw.value,options:{emailRedirectTo:redirectTo()}}));if(d?.session)say("注册成功");else if(d?.user&&Array.isArray(d.user.identities)&&!d.user.identities.length){draw("pw",email());say("这个邮箱已经有账号了（可能是 FishGo 注册的），直接用密码登录")}else say("确认邮件已发出：点邮件里的确认链接，然后回到这里用密码登录")}
  }catch(err){say(zh(err))}finally{btn.disabled=false}});
}
mountAuth($("bootAuth"));mountAuth($("setAuth"));
$("pwForm").onsubmit=async e=>{e.preventDefault();const p=$("newPw").value;if(p.length<6){msg("密码至少 6 位");return}try{check(await sb.auth.updateUser({password:p}));$("newPw").value="";msg("密码已设置。主屏幕上的 SnowGo 用邮箱 + 这个密码就能登录")}catch(err){msg("没设成功："+err.message)}};
// Startup follows FishGo: logo, session restore, sign-in or explicit guest mode.
let bootDone=false,configReady=false,guestChosen=false;
try{guestChosen=localStorage.getItem("snowgo-guest-mode")==="1"}catch{}
function enterMap(){if(bootDone)return;bootDone=true;$("startup").hidden=true;switchTab("mapView")}
function showWelcome(message){if(bootDone)return;$("bootMessage").textContent=pendingInvite()?"朋友邀请你一起用 SnowGo！登录后自动加为雪友。":message;$("bootActions").hidden=false}
$("bootGuest").onclick=()=>{guestChosen=true;try{localStorage.setItem("snowgo-guest-mode","1")}catch{}enterMap()};
const bootTimeout=setTimeout(()=>{if(guestChosen)enterMap();else showWelcome("账号连接较慢，可先以访客身份进入地图。")},5000);
(async()=>{try{await session(null);const res=await fetch("./api/cloud-config",{signal:AbortSignal.timeout(7000)});if(!res.ok)throw Error("config");const cfg=await res.json();if(!cfg.url||!cfg.key||!window.supabase||(!cfg.key.startsWith("sb_publishable_")&&!cfg.key.startsWith("eyJ")))throw Error("unconfigured");sb=window.supabase.createClient(cfg.url,cfg.key,{auth:{storageKey:"snowgo.auth",persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"implicit"}});configReady=true;const {data,error}=await sb.auth.getSession();if(error)throw error;const u=data?.session?.user||null;if(u){try{localStorage.removeItem("snowgo-guest-mode")}catch{}enterMap();await session(u)}else if(guestChosen)enterMap();else showWelcome("欢迎来到 SnowGo");sb.auth.onAuthStateChange((event,s)=>{if(event==="PASSWORD_RECOVERY")setTimeout(()=>{switchTab("socialView");showMeTab("settings");msg("在下面「密码」里设一个新密码")},500);setTimeout(async()=>{const next=s?.user||null;if(next){try{localStorage.removeItem("snowgo-guest-mode")}catch{}enterMap()}await session(next)},0)})}catch(e){msg("账号服务尚未配置或暂不可用；打卡可在本机使用");if(guestChosen)enterMap();else showWelcome("账号服务暂未配置或不可用。可以先进入地图。")}finally{clearTimeout(bootTimeout)}})();
})();
