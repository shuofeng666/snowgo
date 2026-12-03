// Official published 2026–27 rates checked 2026-12-03; not live quotes.
const PRICE_CHECKED="2026-12-03";
const priceBook={
butternut:{url:"https://skibutternut.com/tickets-passes/lift-tickets",adult:[40,25,90,95],holiday:[["2026-12-24","2027-01-03"],["2027-01-16","2027-01-18"],["2027-02-13","2027-02-21"]],note:"线上全天，成人14+，首次RFID另$5"},
maple:{url:"https://www.mapleskiridge.com/tickets-passes/season-passes",adult:[38,38,55,55],note:"成人13+，税另计，节假日以官网为准"},
willard:{url:"https://www.willardmountain.com/day-night-tickets",adult:[58,58,58,58],beginner:[40,40,40,40],note:"官网8小时票；初级区仅传送带，不含吊椅"},
west:{url:"https://westmountain.com/lift-tickets/",adult:[74,74,99,99],beginner:[40,40,45,45],student:[59,59,79,79],holiday:[["2026-12-23","2027-01-03"],["2027-01-16","2027-01-18"],["2027-02-13","2027-02-21"]],note:"成人/学生8小时；初级区4小时；公布价，实际动态折扣与RFID另查"},
magic:{url:"https://www.magicmtn.com/lift-ticket-info",adult:[114,114,114,114],beginner:[75,75,75,75],note:"网上全天标准价；非节假日周四可能$79；首次RFID另$5"},
jiminy:{url:"https://www.jiminypeak.com/skiing-riding/tickets-passes/lift-tickets/",note:"初级区票仅窗口销售"},
catamount:{url:"https://catamountski.com/winter/tickets-passes/lift-tickets",note:"动态报价，按日期查票"},
oak:{url:"https://oakmountainski.com/the-mountain/tickets/rates",note:"官网仍标注2025–26，未作为本季报价"},
southington:{url:"https://mountsouthington.com/tickets/tickets-and-rentals/",note:"官网仍标注2025–26，未作为本季报价"},
belleayre:{url:"https://www.belleayre.com/tickets/lift-tickets/",note:"按日期查询动态价格"},
gore:{url:"https://goremountain.com/tickets-passes/",note:"按日期查询动态价格"},
whiteface:{url:"https://whiteface.com/tickets-passes/lift-tickets/",note:"按日期查询动态价格"}};
const common=[["2026-12-25","2027-01-01"],["2027-01-16","2027-01-18"],["2027-02-13","2027-02-21"]];
const passRules={belleayre:{weekdays:true,ranges:common},holimont:{weekdays:true,ranges:common},gore:{ranges:common},whiteface:{ranges:common},oak:{ranges:["2026-12-26","2026-12-31","2027-01-16","2027-02-13"].map(d=>[d,d])},butternut:{ranges:[["2027-01-16","2027-01-18"],["2027-02-13","2027-02-15"]]},"blue-hills":{ranges:[["2026-12-26","2026-12-27"],["2027-01-02","2027-01-02"],["2027-01-16","2027-01-17"],["2027-02-13","2027-02-14"]]},"mountain-creek":{},pleasant:{},southington:{},martock:{},monarch:{},"snow-king":{}};
const within=(date,ranges=[])=>ranges.some(([a,b])=>date>=a&&date<=b);
const dow=date=>new Date(date+"T12:00:00Z").getUTCDay();
const season=date=>date&&date>="2026-12-01"&&date<="2027-04-30";
function publishedPrice(id,date,type="adult"){const p=priceBook[id],t=p?.[type];if(!season(date)||!t)return null;const d=dow(date);return t[within(date,p.holiday)?3:d===0||d===6?2:d===5?1:0]??null}
function passState(id,date){const p=passRules[id];if(!p||!season(date))return "verify";return (p.weekdays&&[0,6].includes(dow(date)))||within(date,p.ranges)?"blocked":"potential"}
if(typeof module!=="undefined")module.exports={priceBook,publishedPrice,passState};