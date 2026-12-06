const test=require("node:test"),assert=require("node:assert/strict");const {summarize,validateVisit,seasonOf}=require("../journal");const {resorts}=require("../resorts");test("only free redemptions reduce current season balance",()=>{const a=[{resort_id:"gore",day:"2026-12-03",ticket:"free"},{resort_id:"gore",day:"2026-12-04",ticket:"paid"},{resort_id:"gore",day:"2025-12-04",ticket:"free"}];assert.equal(summarize(a).remaining("gore"),1);assert.equal(summarize(a).points,20);assert.equal(summarize(a).mountains,1)});test("duplicate and exhausted free visits",()=>{const a=[{resort_id:"gore",day:"2026-12-03",ticket:"free"},{resort_id:"gore",day:"2026-12-04",ticket:"free"}];assert.ok(validateVisit(a[0],a,resorts));assert.ok(validateVisit({resort_id:"gore",day:"2026-12-05",ticket:"free"},a,resorts));assert.equal(validateVisit({resort_id:"gore",day:"2026-12-05",ticket:"discount"},a,resorts),"");assert.equal(seasonOf("2027-02-01"),"2026-27")});
test("medals and level are computed from visits",()=>{
  const {progress,levelFor}=require("../journal");
  const {resorts}=require("../resorts");
  const v=[{resort_id:"gore",day:"2026-12-03"},{resort_id:"whiteface",day:"2026-12-05"},{resort_id:"butternut",day:"2026-12-06"}];
  const p=progress(v,resorts,new Set(["gore|2026-12-03"]));
  const by=id=>p.medals.find(m=>m.id===id);
  assert.equal(by("days").value,3);assert.equal(by("days").tier,1);
  assert.equal(by("resorts").tier,2);
  assert.equal(by("far").value,1); // Whiteface is ~189 km from Albany
  assert.equal(by("photo").value,1);
  assert.equal(by("weekday").value,1); // Dec 3 2026 is a Thursday
  assert.equal(levelFor(0).level,1);assert.equal(levelFor(1000).level,2);
  assert.ok(p.xp>=300+1500+50);
});

test("expanded medals: streaks, states, buddy days",()=>{
  const {medals}=require("../journal");const {resorts}=require("../resorts");
  const v=[{resort_id:"gore",day:"2026-12-24",ticket:"free",note:"粉雪"},{resort_id:"gore",day:"2026-12-25",ticket:"free"},{resort_id:"butternut",day:"2026-12-26"},{resort_id:"big-snow",day:"2027-01-09"}];
  const m=medals(v,resorts,new Set(),undefined,{friendDays:new Set(["2026-12-25"])}),by=id=>m.find(x=>x.id===id);
  assert.ok(m.length>=24);
  assert.equal(by("streak").value,3);assert.equal(by("holiday").value,3);assert.equal(by("regular").value,2);
  assert.equal(by("free").value,2);assert.equal(by("notes").value,1);assert.equal(by("buddy").value,1);
  assert.equal(by("states").value,3);assert.equal(by("indoor").value,1);assert.equal(by("months").value,2);
});

test("every Snow Pass resort has its own medal",()=>{
  const {medals,GROUPS}=require("../journal");const {resorts}=require("../resorts");
  const m=medals([{resort_id:"gore",day:"2026-11-27",ticket:"free"},{resort_id:"gore",day:"2027-01-16",ticket:"free"}],resorts),by=id=>m.find(x=>x.id===id);
  assert.equal(m.filter(x=>x.resort).length,resorts.filter(r=>r.pass).length);
  assert.equal(by("r-gore").value,2);assert.equal(by("r-gore").tier,2);assert.equal(by("double").value,1);
  assert.equal(by("thanks").value,1);assert.equal(by("longweekend").value,1);
  assert.ok(m.every(x=>GROUPS.some(([g])=>g===x.group)));assert.ok(m.length>=60);
});

test("webcams only use official embeddable players", () => {
  const cams = require("../cams.js");
  const ids = new Set(require("node:fs").readFileSync(require("node:path").join(__dirname, "../resorts.js"), "utf8").match(/^\["[a-z0-9-]+"/gm).map(x => x.slice(2, -1)));
  for (const [id, c] of Object.entries(cams.CAMS)) {
    assert.ok(ids.has(id), id + " is a resort");
    for (const [label, url] of c.cams) assert.ok(cams.ok.test(url), id + " " + label + " uses an allowed player");
  }
  assert.equal(cams.forResort("hunter").cams.length, 4);
  assert.equal(cams.forResort("blue-hills"), null);
});
test("Pokémon-style medals: dex, mountain size, weather, special days",()=>{
  const {medals}=require("../journal");const {resorts}=require("../resorts");
  const v=[{resort_id:"killington",day:"2026-12-24"},{resort_id:"gore",day:"2027-02-07"},{resort_id:"blue-hills",day:"2027-03-14"},{resort_id:"hunter",day:"2027-08-13"}];
  const weather={"killington|2026-12-24":{s:8,s1:5,tmin:-20,tmax:-6,r:0},"gore|2027-02-07":{s:0,s1:0,tmin:-3,tmax:12,r:3}};
  const m=medals(v,resorts,new Set(),undefined,{weather,passCode:true,posts:2,videos:1}),by=id=>m.find(x=>x.id===id);
  assert.equal(by("dex-ny").value,2);assert.equal(by("dex-ny").steps.at(-1),resorts.filter(r=>r.region.startsWith("NY")).length);
  assert.equal(by("giant").value,2);assert.equal(by("small").value,1);assert.equal(by("vsum").value,930+773+94+488);
  assert.equal(by("powder").value,1);assert.equal(by("cold").value,1);assert.equal(by("frozen").value,1);assert.equal(by("rain").value,1);assert.equal(by("warm").value,1);
  assert.equal(by("wxdex").value,6);
  assert.equal(by("moon").value,1); // full moon 2026-12-24
  assert.equal(by("lny").tierName,"纪念");assert.equal(by("pi").tier,1);assert.equal(by("fri13").tier,1);
  assert.equal(by("ready").tier,1);assert.equal(by("posts").value,2);assert.equal(by("videos").tier,1);
  for(const x of m)for(let i=1;i<x.steps.length;i++)assert.ok(x.steps[i]>x.steps[i-1],x.id);
  assert.ok(m.length>=90);
});
test("all-US resorts: unique safe ids, never Snow Pass, never sent to GPT",()=>{
  const {resorts}=require("../resorts");const us=resorts.filter(r=>r.us);
  assert.ok(us.length>400);assert.equal(new Set(resorts.map(r=>r.id)).size,resorts.length);
  for(const r of us){assert.match(r.id,/^[a-z0-9-]+$/);assert.equal(r.pass,false);assert.ok(Number.isFinite(r.lat)&&Number.isFinite(r.lon));assert.ok(!r.url||/^https?:/.test(r.url))}
  assert.equal(resorts.filter(r=>r.pass).length,14); // GPT only ever looks at Snow Pass partners
  const notes=require("fs").readFileSync(require("path").join(__dirname,"../lib/resort-notes.js"),"utf8"),daily=require("fs").readFileSync(require("path").join(__dirname,"../lib/daily-report.js"),"utf8");
  assert.match(notes,/resorts\.filter\(r=>r\.pass/);assert.match(daily,/resorts\.filter\(r=>r\.pass/);
  const sql=require("fs").readFileSync(require("path").join(__dirname,"../supabase/resorts-us.sql"),"utf8");
  for(const r of us)assert.ok(sql.includes("('"+r.id+"',"),r.id);
});
test("offline helper only saves files the build ships",()=>{
  const fs=require("fs"),path=require("path"),sw=fs.readFileSync(path.join(__dirname,"../sw.js"),"utf8"),build=fs.readFileSync(path.join(__dirname,"../scripts/build.cjs"),"utf8");
  const shell=JSON.parse(sw.match(/const SHELL=(\[[\s\S]*?\]);/)[1]).filter(u=>!/^https:|^\.\/$/.test(u));
  for(const f of shell)assert.ok(build.includes('"'+f+'"'),f);
  assert.ok(build.includes('"sw.js"'));assert.doesNotMatch(sw,/supabase\.co/);
  const html=fs.readFileSync(path.join(__dirname,"../index.html"),"utf8");
  for(const src of html.match(/src="https:[^"]+"/g))assert.ok(sw.includes(src.slice(5,-1)),src);
});
test("on-site check-ins medal",()=>{
  const {medals}=require("../journal");const {resorts}=require("../resorts");
  const m=medals([{resort_id:"gore",day:"2026-12-05",onsite:true},{resort_id:"gore",day:"2026-12-06"}],resorts);
  assert.equal(m.find(x=>x.id==="onsite").value,1);
});
