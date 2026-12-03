// Only public browser credentials. Fail closed if someone accidentally configures a secret/service-role key.
// Defaults to the Go Fish Supabase project (public browser URL + publishable key, already public in Go Fish's
// config.js). SnowGo tables are prefixed sg_ and protected by RLS. Vercel env vars override these.
const SHARED={url:"https://ahcrtudzspqzvmlechun.supabase.co",key:"sb_publishable_6Rrgj0uRE5zK6Ff-C5Fbgw_kjM6uO2x"};
function publicConfig(env=process.env){const url=env.SNOWGO_SUPABASE_URL||SHARED.url,key=env.SNOWGO_SUPABASE_PUBLISHABLE_KEY||SHARED.key;let allowed=key.startsWith("sb_publishable_");if(!allowed&&key.split(".").length===3){try{allowed=JSON.parse(Buffer.from(key.split(".")[1],"base64url").toString()).role==="anon"}catch{}}return allowed&&/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(url)?{url,key}:{url:"",key:""}}
module.exports=(req,res)=>{res.setHeader("Cache-Control","no-store");res.status(200).json(publicConfig())};module.exports.publicConfig=publicConfig;
