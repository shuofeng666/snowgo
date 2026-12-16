const test=require("node:test");
const assert=require("node:assert/strict");
const {resorts}=require("../resorts");
const {normalize}=require("../lib/daily-report");

const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const dayBefore=()=>{const d=new Date(today()+"T12:00:00Z");d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10)};

test("daily report returns unknown for all pass resorts when there are no official citations",()=>{
  const out=normalize({reports:[]},[],new Date());
  const pass=resorts.filter(r=>["gore","belleayre","whiteface"].includes(r.id));
    assert.equal(Object.keys(out).length,pass.length);
  for(const r of pass){assert.equal(out[r.id].status,"unknown");assert.equal(out[r.id].stale,true);assert.equal(out[r.id].trails,null);assert.equal(out[r.id].lifts,null)}
});

test("only an official resort citation can confirm a current report",()=>{
  const day=today();
  const record={reports:[
    {id:"whiteface",status:"open",trailsOpen:9,liftsOpen:2,openTrails:["Excelsior"],openLifts:["Cloudsplitter"],reportedAt:null,reportDay:day,sourceUrl:"https://whiteface.com/mountain/conditions/",note:"Current official report"},
    {id:"unknown-resort",status:"open",trailsOpen:9,liftsOpen:2,openTrails:[],openLifts:[],reportedAt:null,reportDay:day,sourceUrl:"https://whiteface.com/",note:""}
  ]};
  const out=normalize(record,["https://whiteface.com/mountain/conditions/"],new Date());
  assert.equal(out.whiteface.status,"open");
  assert.equal(out.whiteface.stale,false);
  assert.equal(out.whiteface.trails,9);
  assert.equal(out.whiteface.source,"https://whiteface.com/mountain/conditions/");
  assert.equal(Object.hasOwn(out,"unknown-resort"),false);
});

test("a dated but stale report cannot appear as current open status",()=>{
  const record={reports:[{id:"gore",status:"open",trailsOpen:3,liftsOpen:1,openTrails:["Example"],openLifts:["Example Lift"],reportedAt:null,reportDay:dayBefore(),sourceUrl:"https://goremountain.com/the-mountain/conditions/",note:"old"}]};
  const out=normalize(record,["https://goremountain.com/the-mountain/conditions/"],new Date());
  assert.equal(out.gore.status,"open");
  assert.equal(out.gore.stale,true);
  assert.equal(out.gore.reportDay,dayBefore());
});

test("per-resort generate uses web search sources as evidence and isolates failures",async()=>{
  const {generate}=require("../lib/daily-report");
  const old=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY="test";
  const day=today();
  const fake=async(url,opts)=>{
    const body=JSON.parse(opts.body);
    const domain=body.tools[0].filters.allowed_domains[0];
    if(domain==="whiteface.com") return {ok:false,status:500,text:async()=>"boom"};
    const isGore=domain==="goremountain.com";
    const rec={status:isGore?"open":"unknown",trailsOpen:isGore?12:null,liftsOpen:isGore?3:null,openTrails:[],openLifts:[],reportedAt:null,reportDay:isGore?day:null,sourceUrl:isGore?"https://goremountain.com/the-mountain/conditions/":null,note:""};
    return {ok:true,json:async()=>({output:[
      {type:"web_search_call",action:{type:"search",sources:[{type:"url",url:"https://"+domain+"/the-mountain/conditions/"}]}},
      {type:"message",content:[{type:"output_text",text:JSON.stringify(rec),annotations:[]}]}
    ]})};
  };
  const errLog=console.error;console.error=()=>{};
  try{
    const out=await generate(new Date(),fake);
    assert.equal(out.reports.gore.status,"open");
    assert.equal(out.reports.gore.stale,false);
    assert.equal(out.reports.gore.trails,12);
    assert.equal(out.reports.whiteface.status,"unknown");
    assert.deepEqual(out.failed,["whiteface"]);
    assert.equal(Object.keys(out.reports).length,3);
  }finally{console.error=errLog;process.env.OPENAI_API_KEY=old}
});

test("resort notes: snippets keep the operating sentence and clean() drops bad output",()=>{
  const {snippets,clean}=require("../lib/resort-notes");
  const html='<nav>Lift tickets</nav><p>Sign up for our newsletter and get deals today.</p><div>We’re tentatively planning to open on Friday, December 11th, weather and snowmaking conditions permitting.</div><p>Our lodge has great food.</p>';
  const t=snippets(html);
  assert.match(t,/planning to open on Friday, December 11th/);
  assert.doesNotMatch(t,/newsletter|great food/);
  const pages=[{id:"oak",url:"https://oakmountainski.com/x"},{id:"butternut",url:"https://skibutternut.com/x"}];
  const out=clean({resorts:[
    {id:"oak",message:"暂定 12 月 11 日开季，视天气和造雪而定",openingDate:"2026-12-11"},
    {id:"butternut",message:"",openingDate:"2026-03-29"},
    {id:"evil",message:"x",openingDate:null},
    {id:"oak",message:"duplicate",openingDate:null}
  ]},pages,"2026-12-03");
  assert.deepEqual(Object.keys(out),["oak"]);
  assert.equal(out.oak.openingDate,"2026-12-11");
  assert.equal(out.oak.source,"https://oakmountainski.com/x");
});

test("generate adds notes from page text without web search",async()=>{
  const {generate}=require("../lib/daily-report");
  const old=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY="test";
  let notesCalls=0;
  const fake=async(url,opts)=>{
    if(!opts?.body)return {ok:true,text:async()=>url.includes("oakmountainski")?"<p>We are tentatively planning to open on Friday, December 11th, weather permitting.</p>":"<p>hello</p>"};
    const body=JSON.parse(opts.body);
    if(!body.tools){notesCalls++;assert.match(body.input,/id=oak/);return {ok:true,json:async()=>({output_text:JSON.stringify({resorts:[{id:"oak",message:"暂定 12 月 11 日开季",messageEn:"Tentatively opening Dec 11",openingDate:"2099-12-11"}]})})}}
    const domain=body.tools[0].filters.allowed_domains[0];
    const rec={status:"closed",trailsOpen:0,liftsOpen:0,openTrails:[],openLifts:[],reportedAt:null,reportDay:null,sourceUrl:null,note:"",message:"今天因下雨关闭",openingDate:null};
    return {ok:true,json:async()=>({output:[{type:"web_search_call",action:{sources:[{url:"https://"+domain+"/c/"}]}},{type:"message",content:[{type:"output_text",text:JSON.stringify(rec)}]}]})};
  };
  try{
    const out=await generate(new Date(),fake);
    assert.equal(notesCalls,1);
    assert.equal(out.notes.oak.message,"暂定 12 月 11 日开季");
    assert.equal(out.notes.oak.openingDate,"2099-12-11");
    assert.equal(out.reports.gore.message,"今天因下雨关闭");
  }finally{process.env.OPENAI_API_KEY=old}
});

test("i18n phrasebook translates templates, splits and patterns",()=>{
  const fs=require("node:fs"),vm=require("node:vm");
  const store={};const ctx={window:{},navigator:{language:"en-US"},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v},location:{reload(){}},document:{title:"",documentElement:{dataset:{}},body:null}};
  ctx.window=ctx;vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(__dirname+"/../i18n.js","utf8"),ctx);
  ctx.SnowI18n.start=()=>{};
  vm.runInContext(fs.readFileSync(__dirname+"/../i18n-en.js","utf8"),ctx);
  const tr=ctx.SnowI18n.tr;
  assert.equal(ctx.SnowI18n.lang,"en");
  assert.equal(tr("本季 4 天 · 4 座雪场 · 同滑 2 天"),"4 days this season · 4 resorts · 2 days together");
  assert.equal(tr("12 月 3 日 · 周四（今天）"),"Dec 3 · Thu (Today)");
  assert.equal(tr("MA · 12/3 周四"),"MA · 12/3 Thu");
  assert.equal(tr("收藏 Gore Mountain"),"Save Gore Mountain");
  assert.equal(tr("＋ 打卡"),"＋ Log");
  assert.equal(tr("再得 1,800 经验升级 · Lv.5 变「初级滑手」"),"1,800 XP to next level · Lv.5 becomes “Beginner rider”");
  assert.match(tr("🎫 Gore：去 Gore Mountain 滑雪的天数。铜 1 · 银 2 · 金 4 · 白金 8，现在 1。"),/Days at Gore Mountain/);
  assert.equal(tr("这句话没有翻译"),null);
});

test("daily report is saved once a day and reused", async () => {
  const store = require("../lib/report-store.js");
  // The report day starts at 7:40 a.m. New York time.
  // Day starts at 7:40 a.m. New York time; slot logic with explicit days.
  assert.equal(store.reportDay(new Date("2026-12-04T12:30:00Z")), "2026-12-03");
  assert.equal(store.reportDay(new Date("2026-12-04T12:45:00Z")), "2026-12-04");
  assert.equal(store.reportSlot(new Date("2026-12-03T12:30:00Z"), [4, 6]), "2026-11-28"); // Thu before 7:40 → last Sat
  assert.equal(store.reportSlot(new Date("2026-12-03T13:00:00Z"), [4, 6]), "2026-12-03"); // Thu after 7:40
  assert.equal(store.reportSlot(new Date("2026-12-04T15:00:00Z"), [4, 6]), "2026-12-03"); // Fri → Thu
  assert.equal(store.reportSlot(new Date("2026-12-07T15:00:00Z"), [4, 6]), "2026-12-05"); // Mon → Sat
  assert.deepEqual(store.lookupDays({ SNOWGO_REPORT_DAYS: "5,6" }), [5, 6]);
  const cfg = { url: "https://x.supabase.co", key: "sb_publishable_x" };
  const calls = [];
  const fake = async (url, opt = {}) => { calls.push([url, opt.method || "GET", opt.body]); return url.includes("/rpc/") ? { ok: true, json: async () => true } : { ok: true, json: async () => [{ data: { reports: { gore: 1 } } }] }; };
  assert.deepEqual(await store.load("2026-12-04", fake, cfg), { reports: { gore: 1 } });
  assert.equal(await store.save("2026-12-04", { a: 1 }, fake, cfg), true);
  assert.match(calls[0][0], /sg_daily_report\?select=data&order=day\.desc&limit=1&day=gte\.2026-12-04$/);
  assert.equal(JSON.parse(calls[1][2]).p_day, "2026-12-04");
  // Missing table or network trouble: no crash, just "not saved".
  const broken = async () => ({ ok: false, json: async () => ({}) });
  assert.equal(await store.load("2026-12-04", broken, cfg), null);
  assert.equal(await store.save("2026-12-04", {}, async () => { throw new Error("down"); }, cfg), false);
});

test("daily report endpoint serves the saved copy without calling OpenAI", async () => {
  const store = require("../lib/report-store.js");
  const lib = require("../lib/daily-report");
  const origLoad = store.load, origGen = lib.generate;
  let generated = 0;
  store.load = async () => ({ reportDay: "2026-12-04", reports: {}, failed: [] });
  lib.generate = async () => { generated++; return {}; };
  delete require.cache[require.resolve("../api/daily-report.js")];
  const handler = require("../api/daily-report.js");
  const res = { h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await handler({ method: "GET", url: "/api/daily-report" }, res);
  store.load = origLoad; lib.generate = origGen;
  delete require.cache[require.resolve("../api/daily-report.js")];
  assert.equal(generated, 0);
  assert.equal(res.code, 200);
  assert.equal(res.body.reportDay, "2026-12-04");
});

test("hard rule: no paid lookup without the weekly permission or on other days", async () => {
  const store = require("../lib/report-store.js");
  const envDays = process.env.SNOWGO_REPORT_DAYS; process.env.SNOWGO_REPORT_DAYS = "2,5"; // as if turned back on
  const lib = require("../lib/daily-report");
  const orig = { load: store.load, latest: store.latest, claim: store.claim, save: store.save, reportDay: store.reportDay, gen: lib.generate };
  let generated = 0, claims = 0;
  store.load = async () => null;
  store.latest = async () => ({ reportDay: "2026-12-03", reports: {}, failed: [] });
  store.save = async () => true;
  lib.generate = async () => { generated++; return { reportDay: "x", failed: [], reports: {} }; };
  delete require.cache[require.resolve("../api/daily-report.js")];
  const handler = require("../api/daily-report.js");
  const call = async () => { const res = { h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } }; await handler({ method: "GET", url: "/api/daily-report" }, res); return res; };
  try {
    // Thursday: never, even with permission available.
    store.reportDay = () => "2026-12-03"; store.claim = async () => { claims++; return true; };
    let r = await call(); assert.equal(generated, 0); assert.equal(claims, 0); assert.equal(r.body.reportDay, "2026-12-03");
    // Friday but the database says no (cap used up or unreachable): never.
    store.reportDay = () => "2026-12-04"; store.claim = async () => { claims++; return false; };
    r = await call(); assert.equal(generated, 0); assert.equal(claims, 1);
    // Friday with permission: exactly one lookup.
    store.claim = async () => { claims++; return true; };
    r = await call(); assert.equal(generated, 1);
    // Generation fails: no retry, last saved copy is shown.
    lib.generate = async () => { generated++; throw new Error("boom"); };
    delete require.cache[require.resolve("../api/daily-report.js")];
    const h2 = require("../api/daily-report.js");
    const res = { h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
    await h2({ method: "GET", url: "/api/daily-report" }, res);
    assert.equal(generated, 2); assert.equal(res.body.reportDay, "2026-12-03");
  } finally {
    Object.assign(store, { load: orig.load, latest: orig.latest, claim: orig.claim, save: orig.save, reportDay: orig.reportDay }); lib.generate = orig.gen;
    if (envDays === undefined) delete process.env.SNOWGO_REPORT_DAYS; else process.env.SNOWGO_REPORT_DAYS = envDays;
    delete require.cache[require.resolve("../api/daily-report.js")];
  }
});

test("paid GPT lookups are off by default: no lookup days, no cron", () => {
  const store = require("../lib/report-store.js");
  assert.deepEqual(store.lookupDays({}), []);
  assert.deepEqual(store.lookupDays({ SNOWGO_REPORT_DAYS: " " }), []);
  assert.ok(!(require("../vercel.json").crons || []).some(c => c.path === "/api/daily-report"));
});

test("with lookups off, no request ever asks for permission or calls OpenAI", async () => {
  const store = require("../lib/report-store.js");
  const lib = require("../lib/daily-report");
  const orig = { load: store.load, latest: store.latest, claim: store.claim, reportDay: store.reportDay, gen: lib.generate, env: process.env.SNOWGO_REPORT_DAYS };
  let claims = 0, generated = 0;
  delete process.env.SNOWGO_REPORT_DAYS;
  store.load = async () => null; store.latest = async () => ({ reportDay: "2026-12-15", reports: {}, failed: [] });
  store.claim = async () => { claims++; return true; }; lib.generate = async () => { generated++; return {}; };
  delete require.cache[require.resolve("../api/daily-report.js")];
  try {
    const handler = require("../api/daily-report.js");
    for (const day of ["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"]) {
      store.reportDay = () => day;
      const res = { h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
      await handler({ method: "GET", url: "/api/daily-report" }, res);
      assert.equal(res.body.reportDay, "2026-12-15");
    }
    assert.equal(claims, 0); assert.equal(generated, 0);
  } finally {
    Object.assign(store, { load: orig.load, latest: orig.latest, claim: orig.claim, reportDay: orig.reportDay }); lib.generate = orig.gen;
    if (orig.env !== undefined) process.env.SNOWGO_REPORT_DAYS = orig.env;
    delete require.cache[require.resolve("../api/daily-report.js")];
  }
});
