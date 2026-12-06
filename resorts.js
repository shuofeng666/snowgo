// Snow Pass 2026–27 roster verified 2026-12-02; coordinates approximate ski-area access points.
const PASS_URL = "https://mysnowpass.com/snow-pass/";
const ALBANY = [42.6526,-73.7562];
const rows = [
["belleayre","Belleayre Mountain","NY",42.141,-74.502,1,"https://www.belleayre.com/mountain/conditions/","orda","https://www.belleayre.com/mountain/conditions/print/"],
["gore","Gore Mountain","NY",43.673,-74.006,1,"https://goremountain.com/the-mountain/conditions/","orda","https://goremountain.com/the-mountain/conditions/print/"],
["whiteface","Whiteface Mountain","NY",44.353,-73.860,1,"https://whiteface.com/mountain/conditions/","orda","https://whiteface.com/mountain/conditions/print/"],
["oak","Oak Mountain","NY",43.516,-74.352,1,"https://oakmountainski.com/the-mountain/snowreport","oak"],
["holimont","HoliMont","NY",42.277,-78.689,1,"https://holimont.com/slope-report/"],
["butternut","Ski Butternut","MA",42.185,-73.321,1,"https://skibutternut.com/the-mountain/trails-conditions/condition-report","butternut"],
["blue-hills","Blue Hills","MA",42.216,-71.119,1,"https://bluehillsboston.com/conditions/"],
["southington","Mount Southington","CT",41.582,-72.924,1,"https://mountsouthington.com/trails-and-conditions/","southington"],
["mountain-creek","Mountain Creek","NJ",41.190,-74.504,1,"https://mountaincreek.com/skiing-riding/mountain-report/snow-overview/"],
["big-snow","Big Snow American Dream","NJ",40.808,-74.069,1,"https://www.bigsnowamericandream.com/hours-directions/","indoor"],
["pleasant","Pleasant Mountain","ME",44.059,-70.816,1,"https://www.pleasantmountain.com/mountain-report"],
["martock","Ski Martock","NS, Canada",44.938,-64.179,1,"https://www.martock.com/mountain/conditions/"],
["monarch","Monarch Mountain","CO",38.513,-106.332,1,"https://skimonarch.com/conditions/","monarch"],
["snow-king","Snow King","WY",43.473,-110.761,1,"https://snowkingmountain.com/mountain/hours-of-operations/"],
["jiminy","Jiminy Peak","MA",42.555,-73.292,0,"https://www.jiminypeak.com/"],
["maple","Maple Ski Ridge","NY",42.815,-74.021,0,"https://www.mapleskiridge.com/"],
["willard","Willard Mountain","NY",43.022,-73.514,0,"https://www.willardmountain.com/"],
["bousquet","Bousquet Mountain","MA",42.420,-73.270,0,"https://bousquetmountain.com/"],
["catamount","Catamount Mountain","NY / MA",42.170,-73.477,0,"https://catamountski.com/"],
["west","West Mountain","NY",43.286,-73.724,0,"https://westmountain.com/"],
["hunter","Hunter Mountain","NY",42.204,-74.225,0,"https://www.huntermtn.com/"],
["windham","Windham Mountain Club","NY",42.299,-74.258,0,"https://www.windhammountainclub.com/"],
["plattekill","Plattekill Mountain","NY",42.289,-74.654,0,"https://plattekill.com/"],
["royal","Royal Mountain","NY",43.124,-74.514,0,"https://www.royalmountain.com/"],
["berkshire","Berkshire East","MA",42.621,-72.877,0,"https://berkshireeast.com/"],
["otis","Otis Ridge","MA",42.198,-73.092,0,"https://otisridge.com/"],
["mount-snow","Mount Snow","VT",42.960,-72.920,0,"https://www.mountsnow.com/"],
["stratton","Stratton Mountain","VT",43.114,-72.908,0,"https://www.stratton.com/"],
["bromley","Bromley Mountain","VT",43.213,-72.934,0,"https://www.bromley.com/"],
["magic","Magic Mountain","VT",43.201,-72.771,0,"https://magicmtn.com/"],
["okemo","Okemo Mountain","VT",43.404,-72.717,0,"https://www.okemo.com/the-mountain/mountain-conditions/snow-and-weather-report.aspx","okemo"],
["killington","Killington","VT",43.626,-72.797,0,"https://killington.com/mountain-report","killington"],
["pico","Pico Mountain","VT",43.662,-72.842,0,"https://www.picomountain.com/"],
["sundown","Ski Sundown","CT",41.884,-72.947,0,"https://skisundown.com/"],
["mohawk","Mohawk Mountain","CT",41.841,-73.316,0,"https://www.mohawkmtn.com/"],
["wachusett","Wachusett Mountain","MA",42.503,-71.887,0,"https://www.wachusett.com/"],
["holiday","Holiday Mountain","NY",41.634,-74.620,0,"https://skiholidaymtn.com/"],
["mccauley","McCauley Mountain","NY",43.698,-74.981,0,"https://mccauleyny.com/"],
["snow-ridge","Snow Ridge","NY",43.639,-75.419,0,"https://snowridge.com/"],
["sugarbush","Sugarbush","VT",44.136,-72.894,0,"https://www.sugarbush.com/"],
["sunapee","Mount Sunapee","NH",43.330,-72.080,0,"https://www.mountsunapee.com/"],
["greek","Greek Peak","NY",42.509,-76.145,0,"https://www.greekpeak.net/"],
["middlebury","Middlebury Snow Bowl","VT",43.939,-72.958,0,"https://www.middleburysnowbowl.com/"],
["thunder","Thunder Ridge","NY",41.509,-73.591,0,"https://thunderridgeski.com/"]
];
const resorts = rows.map(([id,name,region,lat,lon,pass,url,adapter,reportUrl])=>({id,name,region,lat,lon,pass:!!pass,url,adapter,reportUrl:reportUrl||url}));
// The rest of the US (resorts-us.js, from OpenStreetMap). No official report adapter and never sent to GPT.
const usRows = typeof US_ROWS!=="undefined" ? US_ROWS : (typeof require!=="undefined" ? (()=>{try{return require("./resorts-us.js")}catch{return []}})() : []);
for(const [id,name,region,lat,lon,url,vert] of usRows) resorts.push({id,name,region,lat,lon,pass:false,url:url||"https://openskimap.org/?obj="+encodeURIComponent(name),reportUrl:url||"",vert,us:true});
if(typeof module!=="undefined") module.exports={resorts,ALBANY,PASS_URL};
