// Only public browser credentials; never return a service-role or secret key.
module.exports=(req,res)=>{res.setHeader("Cache-Control","no-store");res.status(200).json({url:process.env.SNOWGO_SUPABASE_URL||"",key:process.env.SNOWGO_SUPABASE_PUBLISHABLE_KEY||""})};
