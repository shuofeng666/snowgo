
(function(root){
 const SEASON="2026-27";
 function seasonOf(date){if(!/^\d{4}-\d{2}-\d{2}$/.test(date||""))return null;let y=+date.slice(0,4),month=+date.slice(5,7);if(month<1||month>12)return null;if(month<7)y--;return y+"-"+String(y+1).slice(-2)}
 function summarize(visits,season=SEASON){const list=visits.filter(v=>seasonOf(v.day)===season),used={},seen=new Set();for(const v of list){seen.add(v.resort_id);if(v.ticket==="free")used[v.resort_id]=(used[v.resort_id]||0)+1}return {visits:list.length,mountains:seen.size,days:new Set(list.map(v=>v.day)).size,points:list.length*10,used,remaining:id=>Math.max(0,2-(used[id]||0))}}
 function validateVisit(v,prior,registry){const resort=registry.find(r=>r.id===v.resort_id);if(!resort||!v.day||!seasonOf(v.day))return "请选择雪场和日期";if(prior.some(x=>x.resort_id===v.resort_id&&x.day===v.day))return "当天已经打卡，可先删除旧记录再更正";if(v.ticket==="free"&&(!resort.pass||seasonOf(v.day)!==SEASON||summarize(prior).remaining(v.resort_id)<=0))return "当前通票记录没有剩余免费次数";if(v.ticket==="discount"&&(!resort.pass||seasonOf(v.day)!==SEASON))return "不是当前雪季通票合作雪场";return ""}
 // Medals (bronze → silver → gold → platinum) and XP level, all computed from visits like Go Fish.
 const TIERS=["铜","银","金","白金"],TIER_XP=[500,1000,2500,5000];
 function km(a,b){const R=6371,t=x=>x*Math.PI/180,d1=t(b[0]-a[0]),d2=t(b[1]-a[1]);return 2*R*Math.asin(Math.sqrt(Math.sin(d1/2)**2+Math.cos(t(a[0]))*Math.cos(t(b[0]))*Math.sin(d2/2)**2))}
 // Approximate vertical drop in metres (published figures, rounded). Used for the mountain-size medals.
 const VERT={belleayre:428,gore:773,whiteface:1045,oak:198,holimont:213,butternut:305,"blue-hills":94,southington:130,"mountain-creek":317,"big-snow":49,pleasant:396,martock:183,monarch:354,"snow-king":479,jiminy:351,maple:82,willard:122,bousquet:229,catamount:305,west:308,hunter:488,windham:488,plattekill:335,royal:168,berkshire:360,otis:122,"mount-snow":518,stratton:611,bromley:407,magic:457,okemo:671,killington:930,pico:600,sundown:191,mohawk:198,wachusett:305,holiday:122,mccauley:193,"snow-ridge":152,sugarbush:792,sunapee:460,greek:290,middlebury:311,thunder:152};
 // Lunar New Year (初一) and Lantern Festival (元宵) dates.
 const LNY=["2027-02-06","2028-01-26","2029-02-13","2030-02-03"],LANTERN=["2027-02-20","2028-02-09","2029-02-27","2030-02-17"];
 const moonAge=d=>(((Date.parse(d+"T12:00:00Z")-Date.UTC(2000,0,6,18,14))/864e5)%29.530588853+29.530588853)%29.530588853;
 // US states: Chinese name, English name, dex icon.
 const STATES={AK:["阿拉斯加","Alaska","🐻‍❄️"],AL:["阿拉巴马","Alabama","📒"],AZ:["亚利桑那","Arizona","🌵"],CA:["加州","California","🌴"],CO:["科罗拉多","Colorado","⛰️"],CT:["康州","Connecticut","🌳"],IA:["艾奥瓦","Iowa","🌽"],ID:["爱达荷","Idaho","🥔"],IL:["伊利诺伊","Illinois","🌆"],IN:["印第安纳","Indiana","🏁"],MA:["麻省","Massachusetts","🦞"],MD:["马里兰","Maryland","🦀"],ME:["缅因","Maine","🫐"],MI:["密歇根","Michigan","🍒"],MN:["明尼苏达","Minnesota","🛶"],MO:["密苏里","Missouri","📒"],MT:["蒙大拿","Montana","🦌"],NC:["北卡","North Carolina","🏞️"],ND:["北达科他","North Dakota","🌾"],NH:["新罕布什尔","New Hampshire","🗿"],NJ:["新泽西","New Jersey","🎢"],NM:["新墨西哥","New Mexico","🌶️"],NV:["内华达","Nevada","🎰"],NY:["纽约州","New York","🗽"],OH:["俄亥俄","Ohio","🌰"],OR:["俄勒冈","Oregon","🌧️"],PA:["宾州","Pennsylvania","🔔"],RI:["罗德岛","Rhode Island","⚓"],SD:["南达科他","South Dakota","🗿"],TN:["田纳西","Tennessee","🎸"],UT:["犹他","Utah","🏜️"],VA:["弗吉尼亚","Virginia","🏛️"],VT:["佛蒙特","Vermont","🐄"],WA:["华盛顿州","Washington","🌲"],WI:["威斯康星","Wisconsin","🧀"],WV:["西弗吉尼亚","West Virginia","⛏️"],WY:["怀俄明","Wyoming","🦬"]};
 const dexName=st=>STATES[st][0].replace(/^(纽约|华盛顿)州$/,"$1")+"图鉴";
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
  add("place","farthest","最远一次","📍",Math.round(Math.max(0,...[...resortsSeen].map(dist))),[150,500,1500,3500],"去过最远的雪场有多少公里");
  add("place","road","公路旅行","🚗",Math.round(visits.reduce((s,v)=>s+2*dist(v.resort_id),0)),[500,2000,5000,10000],"往返里程合计（直线公里）");
  add("place","states","跨州滑手","🗺️",states.size,[2,4,8,15],"滑过的州 / 省");
  add("place","ne","新英格兰","🍁",[...resortsSeen].filter(id=>NEW_ENGLAND.has(stateOf(id))).length,[1,3,6,10],"新英格兰（佛蒙特、麻省等）的雪场");
  add("place","vt","佛蒙特","🐄",byState("VT"),[1,3,6,12],"佛蒙特州的滑雪日");
  add("place","ma","麻省","🦞",visits.filter(v=>/\bMA\b/.test(get(v.resort_id)?.region||"")).length,[1,3,6,12],"麻省的滑雪日");
  add("place","ct","康州","🌳",byState("CT"),[1,2,4,8],"康涅狄格州的滑雪日");
  add("place","north","北境","🧊",visits.filter(v=>(get(v.resort_id)?.lat||0)>=44).length,[1,3,6,10],"北纬 44° 以北雪场的滑雪日");
  add("place","west","西部大山","🤠",visits.filter(v=>["CO","WY","UT","MT","ID","CA","NV","OR","WA","NM","AZ","AK"].includes(stateOf(v.resort_id))).length,[1,2,4,7],"去美国西部雪场滑雪");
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
  // 图鉴: like a regional Pokédex, collect every resort in a state.
  const stCount={};for(const r of registry){const s=stateOf(r.id);stCount[s]=(stCount[s]||0)+1}
  for(const st of Object.keys(STATES).sort((a,b)=>stCount[b]-stCount[a]||a.localeCompare(b))){const all=stCount[st]||0;if(all<4)continue;add("dex","dex-"+st.toLowerCase(),dexName(st),STATES[st][2],[...resortsSeen].filter(x=>stateOf(x)===st).length,[1,Math.ceil(all/3),Math.ceil(all*2/3),all],"去过的"+STATES[st][0]+"雪场（一共 "+all+" 座）")}
  const passAll=registry.filter(r=>r.pass).length;
  add("dex","dex-pass","通票全收集","📒",new Set(visits.filter(v=>get(v.resort_id)?.pass).map(v=>v.resort_id)).size,[3,Math.ceil(passAll/2),passAll-2,passAll],"去过的 Snow Pass 雪场（一共 "+passAll+" 座，不限雪季）");
  add("dex","dex-all","全美图鉴","📖",[...resortsSeen].filter(id=>get(id)).length,[5,15,40,100],"去过的雪场（App 里一共 "+registry.length+" 座）");
  // 雪场类型: like type medals, sorted by how big the mountain is.
  const vert=id=>VERT[id]||get(id)?.vert||0,vdays=f=>visits.filter(v=>get(v.resort_id)&&f(vert(v.resort_id))).length;
  add("type","small","小山丘","🌱",vdays(m=>m>0&&m<200),[1,5,15,30],"落差 200 米以下的小雪场滑雪日");
  add("type","mid","中型山","⛷️",vdays(m=>m>=200&&m<450),[1,5,15,30],"落差 200–450 米的雪场滑雪日");
  add("type","big","大山","🏔️",vdays(m=>m>=450),[1,3,10,20],"落差 450 米以上的大雪场滑雪日");
  add("type","giant","巨峰","🗻",vdays(m=>m>=750),[1,3,6,10],"落差 750 米以上的巨型雪场");
  add("type","vsum","累计落差","📐",visits.reduce((s,v)=>s+vert(v.resort_id),0),[1000,5000,15000,30000],"每个滑雪日算一次那座山的落差（米），加起来");
  add("type","variety","大小通吃","🎯",[vdays(m=>m>0&&m<200),vdays(m=>m>=200&&m<450),vdays(m=>m>=450),vdays(m=>m>=750)].filter(n=>n>0).length,[2,3,4],"小山丘、中型山、大山、巨峰各滑过几种");
  // 天气: from the day's weather record at the resort (fetched once and kept on the phone).
  const wx=extra.weather||{},W=v=>wx[v.resort_id+"|"+v.day],wdays=f=>visits.filter(v=>W(v)&&f(W(v))).length;
  const powder=w=>(w.s||0)+(w.s1||0)>=10,snowing=w=>(w.s||0)>=2,cold=w=>w.tmin!=null&&w.tmin<=-18,frozen=w=>w.tmax!=null&&w.tmax<0,rain=w=>(w.r||0)>=2,warm=w=>w.tmax!=null&&w.tmax>=10;
  add("weather","powder","粉雪日","💎",wdays(powder),[1,3,8,15],"当天加前一天下了 10 厘米以上的雪");
  add("weather","snowing","雪中滑","🌨️",wdays(snowing),[1,5,10,20],"滑雪当天下雪（2 厘米以上）");
  add("weather","cold","极寒","🥶",wdays(cold),[1,3,6,10],"最低气温 -18°C 以下的日子还去滑");
  add("weather","frozen","冰封日","🧊",wdays(frozen),[1,5,15,30],"全天都在 0°C 以下");
  add("weather","rain","雨中滑","☔",wdays(rain),[1,2,4,6],"下雨天也去滑（2 毫米以上）");
  add("weather","warm","暖阳","😎",wdays(warm),[1,3,6,10],"最高气温 10°C 以上的春雪日");
  add("weather","wxdex","天气图鉴","🌈",[powder,snowing,cold,frozen,rain,warm].filter(f=>wdays(f)>0).length,[2,3,4,6],"粉雪、下雪、极寒、冰封、下雨、暖阳各遇到过几种");
  // 纪念章: special days, one step each (like event medals).
  const dset=[...days],on=f=>dset.filter(f).length;
  add("special","season","26/27 雪季","🎟️",dset.filter(d=>seasonOf(d)===SEASON).length,[1],"在 2026–27 雪季滑过一次");
  add("special","solstice","冬至","🌑",on(d=>md(d)==="12-21"||md(d)==="12-22"),[1],"冬至（12/21 或 12/22）滑雪");
  add("special","lny","春节","🧧",on(d=>LNY.some(x=>d>=x&&d<=shift(x,2))),[1],"春节（初一到初三）滑雪");
  add("special","lantern","元宵","🏮",on(d=>LANTERN.includes(d)),[1],"元宵节滑雪");
  add("special","fri13","黑色星期五","🐈‍⬛",on(d=>d.slice(8)==="13"&&dow(d)===5),[1],"13 号星期五也敢去滑");
  add("special","pi","圆周率日","🥧",on(d=>md(d)==="03-14"),[1],"3/14 滑雪");
  add("special","patrick","圣帕特里克","☘️",on(d=>md(d)==="03-17"),[1],"3/17 滑雪");
  add("special","fool","愚人节","🃏",on(d=>md(d)==="04-01"),[1],"4/1 还在滑，不是玩笑");
  add("special","leap","闰日","🐸",on(d=>md(d)==="02-29"),[1],"2/29 滑雪（四年一次）");
  add("special","moon","满月","🌕",on(d=>Math.abs(moonAge(d)-14.77)<=1),[1,3,6,10],"满月那天滑雪");
  const lons=[...resortsSeen].map(id=>get(id)?.lon).filter(Number.isFinite);
  add("special","coasts","东西两岸","🇺🇸",lons.some(x=>x>-85)&&lons.some(x=>x<-104)?1:0,[1],"东部和西部的雪场都滑过");
  add("special","ready","条码就绪","🪪",extra.passCode?1:0,[1],"把通票条码存进这台手机");
  add("more","photo","摄影师","📷",visits.filter(v=>photoKeys.has(v.resort_id+"|"+v.day)).length,[1,5,15,30],"带照片的打卡");
  add("more","album","相册满满","🖼️",new Set(visits.filter(v=>photoKeys.has(v.resort_id+"|"+v.day)).map(v=>v.resort_id)).size,[1,3,6,10],"有照片的雪场");
  add("more","notes","日记本","✍️",visits.filter(v=>String(v.note||"").trim()).length,[1,5,15,30],"写了备注的打卡");
  add("more","buddy","结伴滑","🤝",[...days].filter(d=>friendDays.has(d)).length,[1,3,8,15],"和雪友同一天滑雪");
  add("more","together","同场相见","🫶",visits.filter(v=>friendResortDays.has(v.resort_id+"|"+v.day)).length,[1,3,8,15],"和雪友同一天在同一座雪场");
  add("more","onsite","实地打卡","📍",visits.filter(v=>v.onsite).length,[1,5,15,30],"到了雪场、用定位提醒打的卡");
  add("more","posts","雪友动态","📣",extra.posts||0,[1,5,15,30],"发过的动态");
  add("more","videos","导演","🎬",extra.videos||0,[1,3,8,15],"动态里发过的视频");
  add("more","friends","人缘王","👋",extra.friendCount||0,[1,3,6,10],"雪友人数");
  return defs.map(([group,id,name,icon,value,steps,desc,resort])=>{const tier=steps.filter(x=>value>=x).length;return {group,id,name,icon,value,steps,desc,resort,tier,tierName:tier?(steps.length===1?"纪念":TIERS[tier-1]):"",next:steps[tier]??null}});
 }
 function levelFor(xp){let L=1;while(L<50&&xp>=500*L*(L+1))L++;const lo=500*(L-1)*L,hi=500*L*(L+1);return {level:L,xp,progress:L>=50?1:(xp-lo)/(hi-lo),toNext:L>=50?0:hi-xp}}
 function progress(visits,registry,photoKeys=new Set(),extra={}){
  const m=medals(visits,registry,photoKeys,undefined,extra);
  let xp=visits.length*100+new Set(visits.map(v=>v.resort_id)).size*500+visits.filter(v=>photoKeys.has(v.resort_id+"|"+v.day)).length*50;
  for(const x of m)for(let i=0;i<x.tier;i++)xp+=TIER_XP[i];
  xp+=extra.buddyXP||0;
  return {...levelFor(xp),medals:m};
 }
 const GROUPS=[["dex","雪场图鉴"],["pass","通票雪场"],["type","山的大小"],["place","足迹"],["weather","天气"],["time","时间"],["special","纪念章"],["more","记录和雪友"]];
 const api={GROUPS,VERT,STATES,SEASON,seasonOf,summarize,validateVisit,medals,levelFor,progress};if(typeof module!=="undefined")module.exports=api;else root.SnowJournal=api;
})(typeof window!=="undefined"?window:this);
