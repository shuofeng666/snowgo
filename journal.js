
(function(root){
 const SEASON="2026-27";
 function seasonOf(date){if(!/^\d{4}-\d{2}-\d{2}$/.test(date||""))return null;let y=+date.slice(0,4),month=+date.slice(5,7);if(month<1||month>12)return null;if(month<7)y--;return y+"-"+String(y+1).slice(-2)}
 function summarize(visits,season=SEASON){const list=visits.filter(v=>seasonOf(v.day)===season),used={},seen=new Set();for(const v of list){seen.add(v.resort_id);if(v.ticket==="free")used[v.resort_id]=(used[v.resort_id]||0)+1}return {visits:list.length,mountains:seen.size,days:new Set(list.map(v=>v.day)).size,points:list.length*10,used,remaining:id=>Math.max(0,2-(used[id]||0))}}
 function validateVisit(v,prior,registry){const resort=registry.find(r=>r.id===v.resort_id);if(!resort||!v.day||!seasonOf(v.day))return "请选择雪场和日期";if(prior.some(x=>x.resort_id===v.resort_id&&x.day===v.day))return "当天已经打卡，可先删除旧记录再更正";if(v.ticket==="free"&&(!resort.pass||seasonOf(v.day)!==SEASON||summarize(prior).remaining(v.resort_id)<=0))return "当前通票记录没有剩余免费次数";if(v.ticket==="discount"&&(!resort.pass||seasonOf(v.day)!==SEASON))return "不是当前雪季通票合作雪场";return ""}
 const api={SEASON,seasonOf,summarize,validateVisit};if(typeof module!=="undefined")module.exports=api;else root.SnowJournal=api;
})(typeof window!=="undefined"?window:this);
