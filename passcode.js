/* My Snow Pass barcode: kept ONLY on this phone (localStorage), never uploaded,
   never shown to buddies. Tap to show it big on a white screen at the ticket window. */
(function(){
 "use strict";
 const KEY="snowgo-pass-code",$=id=>document.getElementById(id);
 const get=()=>{try{return localStorage.getItem(KEY)||""}catch{return ""}};
 const put=v=>{try{v?localStorage.setItem(KEY,v):localStorage.removeItem(KEY);return true}catch{return false}};
 function draw(){const has=!!get();$("passCodeBtn").innerHTML=has?'▥ 我的通票条码 <span><small>点开出示</small> ›</span>':'▥ 存我的通票条码 <span><small>只存在这台手机</small> ›</span>'}
 // Shrink big screenshots but keep it sharp enough to scan (PNG, no blur).
 function load(file){return new Promise((ok,bad)=>{const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{const s=Math.min(1,1600/Math.max(img.width,img.height)),c=document.createElement("canvas");c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext("2d").drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);ok(c.toDataURL("image/png"))};img.onerror=()=>{URL.revokeObjectURL(url);bad(new Error("图片打不开"))};img.src=url})}
 function show(){const v=get();$("codeView").hidden=!v;$("codeEmpty").hidden=!!v;$("codeImg").src=v||"";$("codeDelete").hidden=!v;$("codeSheet").showModal()}
 $("passCodeBtn").onclick=show;
 $("codeClose").onclick=()=>$("codeSheet").close();
 $("codeFile").onchange=async e=>{const f=e.target.files?.[0];e.target.value="";if(!f)return;try{const v=await load(f);if(!put(v))throw new Error("手机存储空间不够，换一张小一点的截图");draw();show()}catch(x){alert(x.message)}};
 $("codeDelete").onclick=()=>{if(!confirm("从这台手机删除通票条码？"))return;put("");draw();show()};
 draw();
})();
