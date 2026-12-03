// Generates daily-report.json once per day (run by GitHub Actions).
// On total failure it exits non-zero and leaves the previous file untouched;
// the app then shows the old report as not-today rather than wrong data.
const fs=require("node:fs"),path=require("node:path");
const {generate}=require("../lib/daily-report");
const out=path.join(__dirname,"..","daily-report.json");
generate().then(data=>{
  fs.writeFileSync(out,JSON.stringify(data,null,1)+"\n");
  const rows=Object.values(data.reports);
  const fresh=rows.filter(x=>!x.stale);
  console.log("daily-report: "+fresh.length+"/"+rows.length+" current official reports; failed: "+(data.failed.join(", ")||"none"));
  for(const x of rows) console.log("  "+x.id.padEnd(15)+x.status.padEnd(8)+(x.stale?"stale  ":"today  ")+(x.reportDay||"-"));
}).catch(e=>{console.error("daily-report failed:",e.message);process.exit(1)});
