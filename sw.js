/* SnowGo offline helper: keeps the app on the phone so it opens at a resort with no signal.
   Always tries the network first (so updates arrive straight away); falls back to the saved copy
   when the network is missing or too slow. Supabase (account data) is never stored here. */
const CACHE="snowgo-v6";
const SHELL=["./","index.html","styles.css","i18n.js","i18n-en.js","resorts-us.js","resorts.js","cams.js","stamps.js","prices.js","snowgo.js","journal.js","social.js","passcode.js","mountain.js","intro.js","summary.js","buddy.js","version.js","manifest.webmanifest","icon.svg",
 "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css","https://unpkg.com/leaflet@1.9.4/dist/leaflet.js","https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/dist/umd/supabase.js"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(SHELL.map(u=>c.add(u)))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// What to keep: the app itself, its CDN libraries and fonts, our own /api data, and weather.
function keep(url){
 if(url.origin===self.location.origin)return true;
 return /^(unpkg\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com|api\.open-meteo\.com)$/.test(url.hostname);
}
function networkFirst(req,wait){
 return caches.open(CACHE).then(cache=>{
  const net=fetch(req).then(res=>{if(res.ok||res.type==="opaque")cache.put(req,res.clone()).catch(()=>{});return res});
  const saved=()=>cache.match(req,{ignoreVary:true}).then(hit=>hit||(req.mode==="navigate"?cache.match("index.html"):null));
  // Slow signal: after `wait` ms show the saved copy if there is one, and let the network finish in the background.
  const timer=new Promise(ok=>setTimeout(ok,wait)).then(saved);
  return Promise.race([net.catch(()=>null),timer.then(hit=>hit||net)]).then(res=>res||saved().then(hit=>hit||net));
 });
}
self.addEventListener("fetch",e=>{
 const req=e.request;if(req.method!=="GET")return;
 const url=new URL(req.url);if(!keep(url))return;
 const slow=url.pathname.startsWith("/api/")||url.hostname==="api.open-meteo.com";
 e.respondWith(networkFirst(req,slow?8000:4000));
});
