/* Rubber-stamp art for each resort, drawn in code (no copyrighted photos).
   Same resort id → same colour and mountain shape every time.
   SnowStamp.svg(resort, {state:"locked"|"inked"|"photo", day:"YYYY-MM-DD", photo:dataURL}) */
(function(root){
 const INKS=["#326d86","#a2532f","#5c7a3a","#7a4f8a","#b0782a","#2f6f62","#8a3b4b","#3d5a99","#6b6a2e","#b04a6a"];
 const LOCKED="#bdb7aa";
 function hash(s){let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
 function rng(seed){let x=seed||1;return()=>{x^=x<<13;x>>>=0;x^=x>>17;x^=x<<5;x>>>=0;return x/4294967296}}
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function shortName(name){
  const n=String(name).replace(/^Ski\s+/i,"").replace(/^Mount\s+/i,"").replace(/\s+(Mountain|Mtn\.?|Ski Area|Ski Resort|Resort|American Dream)$/i,"").trim();
  return (n||name).toUpperCase();
 }
 // Colour by position in the resort list so neighbours differ; fall back to a hash.
 function inkOf(r){const list=typeof resorts!=="undefined"?resorts:root.resorts;const i=Array.isArray(list)?list.findIndex(x=>x.id===r.id):-1;return INKS[(i>=0?i:hash(r.id))%INKS.length]}
 // Mountain ridge inside the inner circle: 2–4 peaks, deterministic per resort.
 function ridge(r){
  const rand=rng(hash(r.id+"ridge")),peaks=2+Math.floor(rand()*3),left=28,right=92,base=74;
  const pts=[[left,base]];
  for(let i=0;i<peaks;i++){
   const x=left+(right-left)*(i+0.5)/peaks+(rand()-0.5)*8;
   const top=36+rand()*16;
   pts.push([x,top]);
   if(i<peaks-1)pts.push([x+(right-left)/peaks/2,top+10+rand()*12]);
  }
  pts.push([right,base]);
  const main=pts.map((p,i)=>(i?"L":"M")+p[0].toFixed(1)+" "+p[1].toFixed(1)).join(" ")+" Z";
  // snow caps on the two highest peaks
  const tops=pts.slice(1,-1).filter((_,i)=>i%2===0).sort((a,b)=>a[1]-b[1]).slice(0,2);
  const caps=tops.map(([x,y])=>"M"+(x-6).toFixed(1)+" "+(y+8).toFixed(1)+" L"+x.toFixed(1)+" "+y.toFixed(1)+" L"+(x+6).toFixed(1)+" "+(y+8).toFixed(1)+" L"+(x+2).toFixed(1)+" "+(y+6).toFixed(1)+" L"+(x-2).toFixed(1)+" "+(y+9).toFixed(1)+" Z").join(" ");
  // a ski trail zig-zag down the tallest peak
  const [tx,ty]=tops[0]||[60,40];
  const trail="M"+tx.toFixed(1)+" "+(ty+12).toFixed(1)+" q 6 6 -2 12 q -6 6 3 14";
  return {main,caps,trail};
 }
 function dateLabel(day){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day||""))return "";
  const m=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"][+day.slice(5,7)-1];
  return m+" "+day.slice(8)+" · "+day.slice(0,4);
 }
 let uid=0;
 function svg(r,opt={}){
  const state=opt.state||"locked",id="st"+(++uid),ink=state==="locked"?LOCKED:inkOf(r),name=shortName(r.name);
  const fs=name.length>12?9:name.length>9?10.5:12;
  const bottom=state==="locked"?(r.region||"").toUpperCase():(dateLabel(opt.day)||(r.region||"").toUpperCase());
  const g=ridge(r),rough=state==="inked"&&opt.rough!==false;
  const inner=state==="photo"&&opt.photo
   ?'<clipPath id="'+id+'c"><circle cx="60" cy="60" r="35"/></clipPath><image href="'+esc(opt.photo)+'" x="25" y="25" width="70" height="70" preserveAspectRatio="xMidYMid slice" clip-path="url(#'+id+'c)"/><circle cx="60" cy="60" r="35" fill="none" stroke="'+ink+'" stroke-width="2"/>'
   :'<circle cx="60" cy="60" r="35" fill="none" stroke="'+ink+'" stroke-width="1.4" '+(state==="locked"?'stroke-dasharray="3 3"':'')+'/>'
    +'<path d="'+g.main+'" fill="'+(state==="locked"?"none":ink)+'" fill-opacity="'+(state==="locked"?0:0.9)+'" stroke="'+ink+'" stroke-width="1.6" stroke-linejoin="round"/>'
    +(state==="locked"?"":'<path d="'+g.caps+'" fill="#fbfaf5"/><path d="'+g.trail+'" fill="none" stroke="#fbfaf5" stroke-width="1.4" stroke-dasharray="2 2"/>')
    +'<line x1="30" y1="78" x2="90" y2="78" stroke="'+ink+'" stroke-width="1.2"/>';
  return '<svg class="snow-stamp '+state+'" viewBox="0 0 120 120" role="img" aria-label="'+esc(r.name)+'">'
   +'<defs><path id="'+id+'t" d="M 18 60 A 42 42 0 0 1 102 60"/><path id="'+id+'b" d="M 16 60 A 44 44 0 0 0 104 60"/>'
   +(rough?'<filter id="'+id+'f"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="'+(hash(r.id)%97)+'"/><feDisplacementMap in="SourceGraphic" scale="2.2"/></filter>':'')
   +'</defs><g'+(rough?' filter="url(#'+id+'f)"':'')+'>'
   +'<circle cx="60" cy="60" r="56" fill="none" stroke="'+ink+'" stroke-width="'+(state==="locked"?1.4:2.4)+'" '+(state==="locked"?'stroke-dasharray="4 3"':'')+'/>'
   +'<circle cx="60" cy="60" r="51" fill="none" stroke="'+ink+'" stroke-width="0.9" '+(state==="locked"?'stroke-dasharray="2 3"':'')+'/>'
   +inner
   +'<text font-family="Special Elite, Courier New, monospace" font-size="'+fs+'" letter-spacing="1.5" fill="'+ink+'" text-anchor="middle"><textPath href="#'+id+'t" startOffset="50%">'+esc(name)+'</textPath></text>'
   +'<text font-family="Special Elite, Courier New, monospace" font-size="8" letter-spacing="1" fill="'+ink+'" text-anchor="middle"><textPath href="#'+id+'b" startOffset="50%">'+esc(bottom)+'</textPath></text>'
   +'<text x="10" y="63" font-size="7" fill="'+ink+'">★</text><text x="104" y="63" font-size="7" fill="'+ink+'">★</text>'
   +'</g></svg>';
 }
 const api={svg,inkOf,shortName,dateLabel};
 if(typeof module!=="undefined")module.exports=api;else root.SnowStamp=api;
})(typeof window!=="undefined"?window:this);
