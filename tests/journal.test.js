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
