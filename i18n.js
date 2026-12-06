/* Language like Go Fish: 自动 / 中文 / English / 中+En.
   The app is written in Chinese. In English or bilingual mode every Chinese text
   node, placeholder and dialog is looked up in the phrasebook (i18n-en.js) as it
   appears, including content rendered later (a MutationObserver watches the page).
   Keys may use # for any number ("本季 # 天" → "# days this season"). */
(function(){
 "use strict";
 const KEY="snowgo-lang";
 let pref="auto";try{pref=localStorage.getItem(KEY)||"auto"}catch{}
 const lang=pref==="zh"||pref==="en"||pref==="both"?pref:(/^zh/i.test(navigator.language||"")?"zh":"en");
 const CJK=/[㐀-鿿]/,NUM=/\d+(?:[.,:\/]\d+)*/g;
 const WEEK={"周日":"Sun","周一":"Mon","周二":"Tue","周三":"Wed","周四":"Thu","周五":"Fri","周六":"Sat"};
 const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
 const cache=new Map();
 let DICT={},PATTERNS=[];
 function fill(t,nums){let i=0;return t.replace(/\{(\d)\}|#/g,(m,k)=>k!=null?(nums[+k]??""):(nums[i++]??""))}
 // Returns English for a Chinese phrase, or null when unknown.
 function tr(input){
  const s=String(input).replace(/\s+/g," ").trim();
  if(!s||!CJK.test(s))return null;
  if(cache.has(s))return cache.get(s);
  cache.set(s,null); // guard against recursion loops
  const out=lookup(s);
  cache.set(s,out);
  return out;
 }
 function lookup(s){
  if(Object.hasOwn(DICT,s))return DICT[s];
  const nums=[],tpl=s.replace(NUM,x=>{nums.push(x);return "#"});
  if(Object.hasOwn(DICT,tpl))return fill(DICT[tpl],nums);
  for(const [re,f] of PATTERNS){const m=s.match(re);if(m){const v=f(m,tr);if(v!=null)return v}}
  if(WEEK[s])return WEEK[s];
  let m=s.match(/^(\d{1,2}) 月 (\d{1,2}) 日$/);if(m)return MON[+m[1]-1]+" "+m[2];
  m=s.match(/^(\d{4}) 年 (\d{1,2}) 月(?: (\d{1,2}) 日)?$/);if(m)return MON[+m[2]-1]+" "+(m[3]?m[3]+", ":"")+m[1];
  // Symbols around a phrase: "📣 雪场说", "＋ 打卡", "官网 ↗"
  m=s.match(/^([^\p{L}\p{N}]+)(.*?)$/u);if(m&&m[2]&&CJK.test(m[2])){const v=tr(m[2]);if(v!=null)return m[1]+v}
  m=s.match(/^(.*?)([^\p{L}\p{N}）)」]+)$/u);if(m&&m[1]&&CJK.test(m[1])){const v=tr(m[1]);if(v!=null)return v+m[2]}
  // Trailing weekday: "12/3 周四"
  m=s.match(/^(.*?)\s*(周[日一二三四五六])$/);if(m&&m[1]){const a=CJK.test(m[1])?tr(m[1]):m[1];if(a!=null)return a+" "+WEEK[m[2]]}
  // Parenthetical: "周四（今天）"
  m=s.match(/^(.*?)\s*（(.+?)）(.*)$/);if(m){const a=m[1]?(CJK.test(m[1])?tr(m[1]):m[1]):"",b=CJK.test(m[2])?tr(m[2]):m[2],c=m[3]?(CJK.test(m[3])?tr(m[3]):m[3]):"";if(a!=null&&b!=null&&c!=null)return (a?a+" ":"")+"("+b+")"+(c?" "+c:"")}
  m=s.match(/^(.*?)「(.+?)」(.*)$/);if(m){const a=m[1]?tr(m[1]):"",c=m[3]?tr(m[3]):"";if(a!=null&&c!=null)return (a?a+" ":"")+"“"+m[2]+"”"+(c?" "+c:"")}
  // Split on separators and translate each part.
  for(const [sep,en] of [[" · "," · "],[" / "," / "],["；","; "],["。",". "],["，",", "],["：",": "],["、",", "],[" "," "]]){
   if(!s.includes(sep))continue;
   const parts=s.split(sep).filter(x=>x!=="");if(parts.length<2)continue;
   const t=parts.map(p=>CJK.test(p)?tr(p):p);
   if(t.every(x=>x!=null))return t.join(en).replace(/\.\s*$/,".");
  }
  return null;
 }
 const COMPACT=".topbar,.id-fields>small,.resort-says small,.tabbar,.seg,.chips,.map-chips,.op-chip,.op-label,.stamp-count,.cal-grid,.cal-week,.forecast-day,.detail-tabs,.medal small,.trail-list,.ticket-types,.pass-days,.legend-panel,.map-key,.terrain-filters,.id-head,.id-stats,.mrz,.week-tag,.lv-tag,.count-tag,.mini-mountain,.preview-says,.fr-who small,.req-row small,.journalstats small,.field-grid small,.stamp-tile>span:last-child";
 const SKIP="script,style,textarea,[data-noi18n],[data-bi]";
 // Remember what we wrote so our own edits are not translated again (no loops).
 const wroteText=new WeakMap(),wroteAttr=new WeakMap();
 const setText=(n,v)=>{wroteText.set(n,v);n.nodeValue=v};
 function doText(n){
  const p=n.parentElement;if(!p||p.closest(SKIP))return;
  const raw=n.nodeValue;if(!CJK.test(raw)||wroteText.get(n)===raw)return;
  const en=tr(raw);if(en==null)return;
  const lead=raw.match(/^\s*/)[0],trail=raw.match(/\s*$/)[0];
  if(lang==="en"){setText(n,lead+en+trail);return}
  if(p.tagName==="OPTION"||p.tagName==="TITLE"||p.namespaceURI!=="http://www.w3.org/1999/xhtml"||p.closest(COMPACT)){if(p.tagName==="OPTION")setText(n,lead+raw.trim()+" · "+en+trail);return}
  const span=document.createElement("span");span.className="bi";span.dataset.bi="1";
  span.append(document.createTextNode(lead+raw.trim()));
  const small=document.createElement("small");small.className="bi-en";small.textContent=en;span.append(small);
  if(trail)span.append(document.createTextNode(trail));
  n.replaceWith(span);
 }
 function doAttrs(el){
  for(const a of ["placeholder","aria-label","title","label"]){
   const v=el.getAttribute&&el.getAttribute(a);if(!v||!CJK.test(v))continue;
   const mem=wroteAttr.get(el)||{};if(mem[a]===v)continue;
   const en=tr(v);if(en==null)continue;
   mem[a]=lang==="both"&&a==="placeholder"?v+" · "+en:en;wroteAttr.set(el,mem);el.setAttribute(a,mem[a]);
  }
 }
 function walk(root){
  if(!root)return;
  if(root.nodeType===3){doText(root);return}
  if(root.nodeType!==1||root.closest?.(SKIP))return;
  doAttrs(root);root.querySelectorAll?.("[placeholder],[aria-label],[title],optgroup[label]").forEach(doAttrs);
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),list=[];let n;
  while(n=w.nextNode())list.push(n);
  list.forEach(doText);
 }
 function dialogText(s){const en=tr(s);return en==null?s:lang==="both"?s+"\n\n"+en:en}
 const api={lang,pref,tr,KEY,
  t(zh,en){return lang==="zh"?zh:lang==="en"?en:zh+" "+en},
  set(v){try{localStorage.setItem(KEY,v)}catch{}location.reload()},
  add(dict,patterns=[]){Object.assign(DICT,dict);PATTERNS.push(...patterns);cache.clear()},
  start(){
   document.documentElement.lang=lang==="en"?"en":"zh-CN";
   document.documentElement.dataset.lang=lang;
   if(lang==="zh")return;
   const c=window.confirm.bind(window),a=window.alert.bind(window),p=window.prompt.bind(window);
   window.confirm=m=>c(dialogText(m));window.alert=m=>a(dialogText(m));window.prompt=(m,d)=>p(dialogText(m),d);
   if(lang==="en"&&CJK.test(document.title)){const en=tr(document.title);if(en)document.title=en}
   walk(document.body);
   new MutationObserver(muts=>{for(const m of muts){if(m.type==="characterData")doText(m.target);else if(m.type==="attributes")doAttrs(m.target);else m.addedNodes.forEach(walk)}})
    .observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["placeholder","aria-label","title","label"]});
  }
 };
 window.SnowI18n=api;
})();
