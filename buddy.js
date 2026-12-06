/* 雪伴 (like Go Fish's 钓伴 / Pokémon GO's buddy): a little mountain animal that comes skiing with you.
   It sits on the map and, in its own voice, tells you where to ski this weekend; tap it for the full advice:
   the weekend top 3, a 7-day outlook and your bond. Without a buddy, the monkey 🐵 talks and invites you to pick one.
   Bond = ski days together; the choice is kept on this phone. */
(function(){
 "use strict";
 const $=id=>document.getElementById(id);
 const KEY="snowgo-buddy",SKIP="snowgo-buddy-quiet";
 const en=()=>window.SnowI18n?.lang==="en";
 const L=(zh,e)=>en()?e:zh;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 // Each animal has a personality: the same advice in its own words. unlock = ski days needed.
 const ANIMALS={
  penguin:{icon:"🐧",zh:"企鹅",en:"Penguin",unlock:0,trait:["乐天话痨","cheerful chatterbox"],
   go:(r,why)=>L("嘿嘿，这周末去 "+r+" 吧！"+why+"，我已经在摇摇晃晃收拾雪板啦～","Hehe, let’s go to "+r+" this weekend! "+why+". I’m already waddling to pack my board~"),
   powder:L("哇！下粉雪了！快快快！","Wow, powder! Hurry hurry!"),none:L("这周末附近好像都不太行，在家暖和一下也挺好的～","Nothing great nearby this weekend. A cosy weekend at home is nice too~")},
  fox:{icon:"🦊",zh:"狐狸",en:"Fox",unlock:0,trait:["机灵，鼻子专找粉雪","clever, sniffs out powder"],
   go:(r,why)=>L("我闻到了，"+r+" 是这周末最好的选择。"+why+"。","I can smell it: "+r+" is this weekend’s best bet. "+why+"."),
   powder:L("嘘……新雪的味道，别告诉别人。","Shh… smells like fresh snow. Don’t tell anyone."),none:L("这周末我没闻到好雪，等等下一场吧。","I can’t smell any good snow this weekend. Let’s wait for the next storm.")},
  bunny:{icon:"🐰",zh:"兔子",en:"Bunny",unlock:0,trait:["急性子，说走就走","impatient, ready to go"],
   go:(r,why)=>L(r+"！"+r+"！"+why+"！我们现在就出发好不好！",r+"! "+r+"! "+why+"! Can we leave right now?!"),
   powder:L("新雪新雪新雪！","Fresh snow fresh snow!"),none:L("唉……这周末没好地方，我先蹦一会儿。","Aww… nowhere good this weekend. I’ll just hop around.")},
  bear:{icon:"🐻",zh:"熊",en:"Bear",unlock:5,trait:["慢悠悠，怕冷也爱睡","easygoing, likes warm naps"],
   go:(r,why)=>L("嗯……"+r+" 不错。"+why+"。记得带个热饮。","Mm… "+r+" looks good. "+why+". Bring a hot drink."),
   powder:L("下雪了，正好，路上慢点开。","It’s snowing. Nice. Drive slow."),none:L("这周末就冬眠吧，不亏。","Let’s hibernate this weekend. No loss.")},
  owl:{icon:"🦉",zh:"猫头鹰",en:"Owl",unlock:10,trait:["理性派，爱看数据","thoughtful, loves the numbers"],
   go:(r,why)=>L("综合考虑，"+r+" 得分最高："+why+"。出发前再看一眼官方雪报。","All things considered, "+r+" scores highest: "+why+". Check the official report before you go."),
   powder:L("降雪量达标，条件优秀。","Snowfall is up. Conditions are excellent."),none:L("数据显示这周末没有理想选择，建议等待。","The numbers say no ideal option this weekend. I’d wait.")},
  goat:{icon:"🐐",zh:"山羊",en:"Goat",unlock:20,trait:["硬核老炮，越陡越开心","hardcore, the steeper the better"],
   go:(r,why)=>L(r+"，走。"+why+"。别磨蹭。",r+". Let’s go. "+why+". No dawdling."),
   powder:L("粉雪，陡坡，就今天。","Powder. Steeps. Today."),none:L("没好雪就去练基本功。","No good snow? Go drill your basics.")}
 };
 const MONKEY={icon:"🐵",zh:"小猴",en:"Monkey"};
 const BONDS=[[0,"好伙伴","Good pal"],[3,"好搭档","Good partner"],[10,"老搭档","Old partner"],[30,"最佳雪伴","Best buddy"]];
 // Choice log: [{a:"fox",from:"2026-12-06"}, …]. Days count for whoever was the buddy on that day.
 function log(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return []}}
 function current(){const l=log();return l.length?l[l.length-1].a:null}
 function choose(a){const l=log(),t=todayET();if(l.length&&l[l.length-1].from===t)l.pop();if(l[l.length-1]?.a!==a)l.push({a,from:t});try{localStorage.setItem(KEY,JSON.stringify(l))}catch{}}
 const skiDays=()=>[...new Set((window.SnowSocial?.visits()||[]).map(v=>v.day))].sort();
 function daysWith(a){const l=log();return skiDays().filter(d=>{let who=null;for(const x of l)if(x.from<=d)who=x.a;return who===a}).length}
 function bond(a){const n=daysWith(a);let lv=0;BONDS.forEach(([need],i)=>{if(n>=need)lv=i});return {n,lv,name:L(BONDS[lv][1],BONDS[lv][2]),next:BONDS[lv+1]?BONDS[lv+1][0]-n:0}}
 const hearts=lv=>"♥".repeat(lv+1)+"♡".repeat(3-lv);
 // What to say: the best pick for the coming weekend day, in the buddy's voice.
 function advice(){
  const days=typeof weekendDays==="function"?weekendDays():[];if(!days.length||!Object.keys(state.drive||{}).length)return null;
  let best=null,bestDay=null;for(const d of days){const p=bestPicks(d,1)[0];if(p&&(!best||p.s>best.s)){best=p;bestDay=d}}
  return {best,day:bestDay};
 }
 function line(){
  const a=current(),who=a?ANIMALS[a]:null,adv=advice();
  if(!adv)return {who:who||MONKEY,text:L("我在看天气和路况，稍等一下……","Checking weather and roads, one moment…")};
  if(!adv.best)return {who:who||MONKEY,text:who?who.none:L("这周末 3.5 小时内没有合适的雪场。","Nothing good within 3.5 hours this weekend.")};
  const r=adv.best.r.name,when=(en()?["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]:["周日","周一","周二","周三","周四","周五","周六"])[new Date(adv.day+"T12:00:00Z").getUTCDay()];
  const why=adv.best.why.slice(0,3).map(([,w])=>window.SnowI18n&&en()?(SnowI18n.tr(w)||w):w).join(en()?", ":"，");
  const snowy=(adv.best.fresh||0)>=10;
  if(!who)return {who:MONKEY,text:L(when+"去 "+r+" 怎么样？"+why+"。挑一只雪伴，以后它陪你出主意！","How about "+r+" on "+when+"? "+why+". Pick a snow buddy and it’ll give you tips from now on!")};
  return {who,text:(snowy?who.powder+" ":"")+who.go(r+(en()?" on "+when:"（"+when+"）"),why)};
 }
 // The bubble on the map (closes for today with ×).
 function bubble(){let el=$("buddyBubble");const map=$("mapView");if(!map)return;
  if(!el){el=document.createElement("div");el.id="buddyBubble";el.className="buddy-bubble";el.setAttribute("data-noi18n","");map.append(el);
   el.addEventListener("click",e=>{if(e.target.closest("[data-buddy-quiet]")){try{localStorage.setItem(SKIP,todayET())}catch{}el.hidden=true;e.stopPropagation();return}open()})}
  let quiet="";try{quiet=localStorage.getItem(SKIP)||""}catch{}
  const {who,text}=line();el.innerHTML='<span class="bb-face">'+who.icon+'</span><span class="bb-text"><b>'+esc(L(who.zh,who.en))+'</b>'+esc(text)+'</span><button class="bb-x" data-buddy-quiet aria-label="'+L("今天不说了","Quiet today")+'">×</button>';
  el.hidden=quiet===todayET()}
 // The advice sheet: weekend top 3, a 7-day outlook, and the buddy.
 let dlg=null;
 function score(s){return s<=-1?1:s<1?2:s<2.5?3:s<4?4:5}
 function outlook(){const t=todayET(),out=[];for(let i=0;i<7;i++){const d=dateShift(t,i),p=bestPicks(d,1)[0];out.push([d,p])}
  return '<div class="outlook">'+out.map(([d,p])=>'<button class="ol-day" data-pick="'+(p?esc(p.r.id):"")+'" data-pick-date="'+d+'"'+(p?"":" disabled")+'><small>'+(d===t?L("今天","Today"):weekOf(d))+'</small><b>'+(p?"⛷".repeat(score(p.s)):"—")+'</b><small class="ol-name">'+(p?esc(p.r.name):"")+'</small></button>').join("")+'</div>'}
 function buddyCard(){const a=current();
  if(!a)return '<div class="buddy-card"><span class="bc-face">🐵</span><div><b>'+L("还没有雪伴","No snow buddy yet")+'</b><small>'+L("挑一只雪山小动物，它会陪你滑雪、帮你挑去哪滑。","Pick a mountain animal: it skis with you and helps you choose where to go.")+'</small></div></div>';
  const x=ANIMALS[a],b=bond(a);return '<div class="buddy-card"><span class="bc-face">'+x.icon+'</span><div><b>'+esc(L(x.zh,x.en))+' · <i class="bc-hearts">'+hearts(b.lv)+'</i> '+esc(b.name)+'</b><small>'+esc(L(x.trait[0],x.trait[1]))+' · '+L("一起滑了 "+b.n+" 天",b.n+" days together")+(b.next>0?" · "+L("再滑 "+b.next+" 天升级",b.next+" more to level up"):"")+'</small></div></div>'}
 function picker(){const n=skiDays().length,a=current();
  return '<div class="buddy-pick">'+Object.entries(ANIMALS).map(([id,x])=>{const locked=n<x.unlock;return '<button class="bp '+(id===a?"on":"")+'" data-buddy="'+id+'"'+(locked?" disabled":"")+'><span>'+(locked?"🔒":x.icon)+'</span><b>'+esc(L(x.zh,x.en))+'</b><small>'+(locked?L("滑 "+x.unlock+" 天解锁","Ski "+x.unlock+" days"):esc(L(x.trait[0],x.trait[1])))+'</small></button>'}).join("")+'</div>'}
 function drawSheet(){if(!dlg)return;const {who,text}=line();
  dlg.querySelector(".sheet-body").innerHTML='<div class="buddy-say"><span class="bb-face big">'+who.icon+'</span><p>'+esc(text)+'</p></div>'
   +'<div class="picks"></div><h4 class="medal-group">'+L("未来 7 天","Next 7 days")+'</h4>'+outlook()
   +'<h4 class="medal-group">'+L("我的雪伴","My snow buddy")+'</h4>'+buddyCard()+picker()
   +'<p class="meta">'+L("评分按车程、新雪、开没开、通票次数算，出发前再看一眼官方雪报。","Ratings use drive time, new snow, opening and pass days. Check the official report before you go.")+'</p>';
  renderPicks(dlg.querySelector(".picks"))}
 function open(){
  if(!dlg){dlg=document.createElement("dialog");dlg.className="sheet buddy-sheet";
   dlg.innerHTML='<div class="sheet-head"><h2>'+L("雪伴参谋","Snow buddy")+'</h2><button class="icon-btn" data-buddy-close aria-label="'+L("关闭","Close")+'">×</button></div><div class="sheet-body"></div>';
   document.body.append(dlg);
   dlg.addEventListener("click",e=>{if(e.target.closest("[data-buddy-close]")){dlg.close();return}
    const b=e.target.closest("[data-buddy]");if(b&&!b.disabled){choose(b.dataset.buddy);drawSheet();bubble();toast(ANIMALS[b.dataset.buddy]);return}
    if(e.target.closest("[data-pick-date]"))dlg.close()})}
  drawSheet();if(!dlg.open)dlg.showModal()}
 function toast(x){const t=document.createElement("div");t.className="buddy-toast";t.setAttribute("data-noi18n","");t.textContent=x.icon+" "+L(x.zh+" 成为你的雪伴了！一起滑雪会加深羁绊",x.en+" is your snow buddy now! Ski together to grow your bond");document.body.append(t);setTimeout(()=>t.remove(),2600)}
 let timer=0;
 function refresh(){clearTimeout(timer);timer=setTimeout(()=>{bubble();if(dlg?.open)drawSheet()},300)}
 // Bond levels give XP like Go Fish: 500 / 1,000 / 2,500 for each animal.
 function xp(){return Object.keys(ANIMALS).reduce((s,a)=>s+[0,500,1500,4000][bond(a).lv],0)}
 window.SnowBuddy={refresh,open,current,bond,xp,ANIMALS};
 document.addEventListener("click",e=>{if(e.target.closest("[data-buddy-open]"))open()});
 refresh();
})();
