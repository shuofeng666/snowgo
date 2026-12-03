const test=require("node:test");
const assert=require("node:assert/strict");
const {resorts}=require("../resorts");
const {normalize}=require("../api/daily-report");

const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const dayBefore=()=>{const d=new Date(today()+"T12:00:00Z");d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10)};

test("daily report returns unknown for all pass resorts when there are no official citations",()=>{
  const out=normalize({reports:[]},[],new Date());
  const pass=resorts.filter(r=>r.pass);
  assert.equal(Object.keys(out).length,14);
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
