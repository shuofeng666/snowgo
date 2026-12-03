// Small personal-project pilot: bounded, on-demand OSM query; never query user GPS.
const {resorts}=require("../resorts.js");
const cache=new Map(),pending=new Map();
const allowedLift=new Set(["chair_lift","gondola","cable_car","mixed_lift","drag_lift","t-bar","j-bar","platter","rope_tow","magic_carpet","funicular"]);
function normalize(raw){
 const features=[];
 for(const e of raw.elements||[]){const t=e.tags||{},isRun=(t["piste:type"]||"").split(";").includes("downhill"),isLift=allowedLift.has(t.aerialway);if(e.type!=="way"||(!isRun&&!isLift)||t.area==="yes"||t["piste:status"]==="abandoned"||t.disused==="yes"||t.abandoned==="yes")continue;
 const coords=(e.geometry||[]).map(p=>[p.lon,p.lat]).filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1]));if(coords.length<2)continue;
 features.push({type:"Feature",id:"way/"+e.id,geometry:{type:"LineString",coordinates:coords},properties:{kind:isLift?"lift":"run",name:t["piste:name"]||t.name||"",difficulty:t["piste:difficulty"]||"unknown",liftType:t.aerialway||""}});
 }return {type:"FeatureCollection",features,source:"OpenStreetMap contributors",license:"ODbL",osmTimestamp:raw.osm3s?.timestamp_osm_base||null};
}
async function collect(id){const r=resorts.find(x=>x.id===id);if(!r)throw Object.assign(Error("Unknown resort"),{status:404});if(r.adapter==="indoor")return {type:"FeatureCollection",features:[],source:"OpenStreetMap contributors",license:"ODbL",indoor:true};
 const hit=cache.get(id);if(hit&&Date.now()-hit.time<86400000)return hit.data;if(pending.has(id))return pending.get(id);
 const work=(async()=>{const radius=5000,q='[out:json][timeout:15];(way["piste:type"~"(^|;)downhill(;|$)"](around:'+radius+','+r.lat+','+r.lon+');way["aerialway"~"^(chair_lift|gondola|cable_car|mixed_lift|drag_lift|t-bar|j-bar|platter|rope_tow|magic_carpet|funicular)$"](around:'+radius+','+r.lat+','+r.lon+'););out geom;';
 const response=await fetch("https://overpass-api.de/api/interpreter",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded","User-Agent":"SnowGo/0.5 (+https://github.com/shuofeng666/snowgo)"},body:new URLSearchParams({data:q}),signal:AbortSignal.timeout(18000)});if(!response.ok)throw Error("OSM source HTTP "+response.status);const raw=await response.json();if(raw.remark)throw Error("OSM query incomplete");const data={...normalize(raw),resortId:id,queryRadiusM:radius};cache.set(id,{time:Date.now(),data});return data;
 })();pending.set(id,work);try{return await work}finally{pending.delete(id)}}
module.exports=async(req,res)=>{try{const id=typeof req.query?.id==="string"?req.query.id:"";const data=await collect(id);res.setHeader("Cache-Control","public, s-maxage=86400, stale-while-revalidate=604800");res.status(200).json(data)}catch(e){res.setHeader("Cache-Control","no-store");res.status(e.status||503).json({error:e.status===404?"Unknown resort":"Trail geometry source temporarily unavailable"})}};
module.exports.collect=collect;module.exports.normalize=normalize;
