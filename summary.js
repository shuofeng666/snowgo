/* 雪季总结: one picture of this season (days, resorts, vertical, best moments) to save or share.
   Drawn on the phone from your own check-ins; nothing is uploaded. Open any time from the passport. */
(function(){
 "use strict";
 const $=id=>document.getElementById(id);
 const lang=()=>window.SnowI18n?.lang||"zh";
 const T=s=>lang()==="en"?(window.SnowI18n?.tr(s)||s):s;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let dlg=null,blob=null;
 function stats(){
  const J=window.SnowJournal,S=window.SnowSocial,all=S.visits(),list=all.filter(v=>J.seasonOf(v.day)===J.SEASON),get=id=>resorts.find(r=>r.id===id);
  const days=[...new Set(list.map(v=>v.day))].sort(),per={};for(const v of list)per[v.resort_id]=(per[v.resort_id]||0)+1;
  const top=Object.entries(per).sort((a,b)=>b[1]-a[1]).map(([id,n])=>[get(id),n]).filter(x=>x[0]);
  let streak=0,run=0,prev=null;for(const d of days){const t=Date.parse(d+"T12:00:00Z");run=prev!=null&&t-prev===864e5?run+1:1;streak=Math.max(streak,run);prev=t}
  const vert=list.reduce((s,v)=>s+(J.VERT[v.resort_id]||get(v.resort_id)?.vert||0),0);
  const states=new Set(list.map(v=>String(get(v.resort_id)?.region||"").split("/")[0].trim()).filter(Boolean));
  let wx={};try{wx=JSON.parse(localStorage.getItem("snowgo-wx")||"{}")}catch{}
  const powder=list.filter(v=>{const w=wx[v.resort_id+"|"+v.day];return w&&(w.s||0)+(w.s1||0)>=10}).length;
  const prog=S.progress(),medals=prog.medals.filter(m=>m.tier).length;
  return {list,days,top,streak,vert,states:states.size,powder,medals,level:prog.level,name:S.name()};
 }
 const md=d=>(+d.slice(5,7))+"/"+(+d.slice(8));
 function svgImage(svg){return new Promise(ok=>{const img=new Image();img.onload=()=>ok(img);img.onerror=()=>ok(null);
  const s=svg.includes("xmlns=")?svg:svg.replace("<svg",'<svg xmlns="http://www.w3.org/2000/svg"');img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(s)})}
 function round(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
 async function draw(s){
  const W=1080,H=1350,cv=document.createElement("canvas");cv.width=W;cv.height=H;const c=cv.getContext("2d");
  const hand="'ZCOOL KuaiLe','Nunito',sans-serif",body="'Nunito',system-ui,sans-serif",ink="#313d40",blue="#527e8d",muted="#7a827e";
  try{await document.fonts?.ready}catch{}
  c.fillStyle="#f0eee7";c.fillRect(0,0,W,H);c.fillStyle="#faf9f3";round(c,40,40,W-80,H-80,48);c.fill();c.strokeStyle="#dcded4";c.lineWidth=3;c.stroke();
  c.textAlign="center";c.fillStyle=blue;c.font="72px "+hand;c.fillText(T("我的雪季")+" 26/27",W/2,170);
  c.fillStyle=muted;c.font="36px "+body;c.fillText(s.name+" · Lv."+s.level,W/2,228);
  const cells=[[s.days.length,T("滑雪日")],[s.top.length,T("雪场")],[s.vert.toLocaleString(),T("累计落差（米）")],[s.states,T("州")],[s.streak,T("最长连滑（天）")],[s.medals,T("奖牌")]];
  cells.forEach(([n,l],i)=>{const x=110+(i%3)*(W-220)/3+(W-220)/6,y=360+Math.floor(i/3)*210;c.fillStyle=ink;c.font="bold 92px "+body;c.fillText(String(n),x,y);c.fillStyle=muted;c.font="32px "+body;c.fillText(l,x,y+52)});
  c.strokeStyle="#dcded4";c.setLineDash([10,10]);c.beginPath();c.moveTo(100,700);c.lineTo(W-100,700);c.stroke();c.setLineDash([]);
  const stamps=s.top.slice(0,5),size=170,gap=24,x0=(W-(stamps.length*size+(stamps.length-1)*gap))/2;
  for(let i=0;i<stamps.length;i++){const img=await svgImage(SnowStamp.svg(stamps[i][0],{state:"inked",rough:false}));if(img)c.drawImage(img,x0+i*(size+gap),740,size,size)}
  c.fillStyle=ink;c.font="38px "+body;let y=1000;
  const lines=[];if(s.top[0])lines.push(lang()==="en"?T("最常去")+": "+s.top[0][0].name+" ("+s.top[0][1]+"×)":"最常去："+s.top[0][0].name+"（"+s.top[0][1]+" 次）");
  if(s.powder)lines.push(T("粉雪日")+" "+s.powder+" "+T("天"));
  if(s.days.length)lines.push(T("第一滑")+" "+md(s.days[0])+(s.days.length>1?" · "+T("最近一滑")+" "+md(s.days[s.days.length-1]):""));
  for(const l of lines){c.fillText(l,W/2,y);y+=62}
  c.fillStyle=blue;c.font="40px "+hand;c.fillText("SnowGo",W/2,H-100);
  return new Promise(ok=>cv.toBlob(ok,"image/png"));
 }
 async function open(){
  if(!dlg){dlg=document.createElement("dialog");dlg.className="sheet summary-sheet";
   dlg.innerHTML='<div class="sheet-head"><h2>雪季总结</h2><button class="icon-btn" data-sum-close aria-label="关闭">×</button></div><div class="sheet-body"><div class="summary-view"></div><div class="summary-actions"><button class="primary" data-sum-share>分享 / 保存图片</button></div><p class="meta">图片在手机上生成，不会上传。</p></div>';
   document.body.append(dlg);
   dlg.addEventListener("click",async e=>{if(e.target.closest("[data-sum-close]"))dlg.close();if(e.target.closest("[data-sum-share]")&&blob){const file=new File([blob],"snowgo-season.png",{type:"image/png"});
    if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:"SnowGo"})}catch{}}else{const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="snowgo-season.png";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}}})}
  const view=dlg.querySelector(".summary-view"),act=dlg.querySelector(".summary-actions");const s=stats();
  if(!s.list.length){view.innerHTML='<div class="empty-tile">🎿<span>这季还没有打卡。滑完回来，这里会变成你的雪季总结。</span></div>';act.hidden=true}
  else{view.innerHTML='<p class="meta">正在生成…</p>';act.hidden=true;dlg.showModal();blob=await draw(s);if(blob){view.innerHTML='<img class="summary-img" alt="'+esc(T("雪季总结"))+'" src="'+URL.createObjectURL(blob)+'">';act.hidden=false}else view.innerHTML='<p class="meta">图片没生成出来，再试一次。</p>'}
  if(!dlg.open)dlg.showModal()}
 window.SnowSummary={open};
 document.addEventListener("click",e=>{if(e.target.closest("[data-summary]"))open()});
})();
