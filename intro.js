/* First-run guide (like Go Fish's): a few full-screen cards, shown once. Can be replayed from 读懂雪况. */
(function(){
 "use strict";
 const KEY="snowgo-intro-seen";
 const CARDS=[
  ["🐵","欢迎来到 SnowGo","看雪况、收印章、和雪友一起滑。30 秒带你看一遍。",null],
  ["🗺️","雪场地图","全美 500 多座雪场都在地图上。点一座就能看今天开不开、下了多少雪、开车多久。","mapView"],
  ["❄️","雪况","附近的雪场按车程排好。通票还剩几次免费、哪天能用，都写在卡片上。","home"],
  ["📷","滑完点中间","中间的相机按钮：打卡盖一个印章，或者发照片和视频给雪友看。","mapView"],
  ["🏅","护照","印章、奖牌、日历、通票条码都在这里。没信号的时候也能打开。","journalView"]
 ];
 let i=0,dlg=null;
 function seen(){try{return localStorage.getItem(KEY)==="1"}catch{return true}}
 function done(){try{localStorage.setItem(KEY,"1")}catch{}dlg?.close();document.dispatchEvent(new Event("snowgo-intro-done"))}
 function draw(){const [icon,title,text,tab]=CARDS[i],last=i===CARDS.length-1;
  if(tab&&typeof switchTab==="function")switchTab(tab);
  dlg.querySelector(".intro-card").innerHTML='<div class="intro-icon">'+icon+'</div><h2>'+title+'</h2><p>'+text+'</p>';
  dlg.querySelector(".intro-dots").innerHTML=CARDS.map((_,n)=>'<i class="'+(n===i?"on":"")+'"></i>').join("");
  dlg.querySelector(".intro-next").textContent=last?"开始用":"下一步";
  dlg.querySelector(".intro-skip").hidden=last}
 function open(){
  if(!dlg){dlg=document.createElement("dialog");dlg.className="intro";dlg.setAttribute("aria-label","新手引导");
   dlg.innerHTML='<button class="intro-skip link-btn">跳过</button><div class="intro-card"></div><div class="intro-dots"></div><button class="intro-next primary" autofocus></button>';
   document.body.append(dlg);
   dlg.querySelector(".intro-next").onclick=()=>{if(i<CARDS.length-1){i++;draw()}else{done();if(typeof switchTab==="function")switchTab("mapView")}};
   dlg.querySelector(".intro-skip").onclick=done;
   dlg.addEventListener("cancel",e=>{e.preventDefault();done()});
   // Swipe left/right between cards.
   let x0=null;dlg.addEventListener("touchstart",e=>{x0=e.touches[0].clientX},{passive:true});
   dlg.addEventListener("touchend",e=>{if(x0==null)return;const dx=e.changedTouches[0].clientX-x0;x0=null;if(dx<-50&&i<CARDS.length-1){i++;draw()}else if(dx>50&&i>0){i--;draw()}},{passive:true})}
  i=0;draw();if(!dlg.open)dlg.showModal()}
 window.SnowIntro={open};
 document.addEventListener("click",e=>{if(e.target.closest("[data-intro]"))open()});
 if(!seen())setTimeout(open,600);
})();
