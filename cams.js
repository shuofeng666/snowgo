/* Live webcams: only the resorts' own public players, shown inside the app.
   Nothing is downloaded or stored: a player loads only when the user taps it,
   and every resort keeps a link to its official cam page. Checked 2026-12-03. */
(function(){
 "use strict";
 const yt=id=>"https://www.youtube-nocookie.com/embed/"+id+"?autoplay=1&mute=1&playsinline=1&rel=0";
 const ytLive=ch=>"https://www.youtube.com/embed/live_stream?channel="+ch+"&autoplay=1&mute=1&playsinline=1";
 const cs=id=>"https://camstreamer.com/embed/"+id+"?autoplay=1&mute=1&playsinline=1";
 const hd=id=>"https://manage.hdrelay.com/webPlayer/iframe/"+id;
 const br=id=>"https://player.brownrice.com/embed/"+id;
 const ac=id=>"https://v.angelcam.com/iframe?v="+id+"&autoplay=1";
 const wm=id=>"https://api.wetmet.net/widgets/stream/frame.php?uid="+id;
 const rt=id=>"https://rtsp.me/embed/"+id+"/";
 // page:null means "use the resort's own site". [label, player url]. Labels are short Chinese place words; i18n translates them.
 const CAMS={
  oak:{page:"https://oakmountainski.com/the-mountain/webcam",cams:[["雪场直播",ytLive("UCJX7cVQ21upQrCMevPVqGTg")]]},
  southington:{page:"https://mountsouthington.com/trails-and-conditions/",cams:[["雪场直播",ytLive("UCqMKJRBR8K3tfxY1a0IUm4g")]]},
  holimont:{page:"https://holimont.com/slope-report/",cams:[["山脚",cs("7k28gOa2vDTJ95exebtXkkhAVCxniPfa0XSAtHIy")],["画面 2",hd("b787c0df-9fcd-48c3-9fc8-60e7b88388b2")],["画面 3",hd("63a36720d0964a1867dc17a0")]]},
  pleasant:{page:null,cams:[["雪场直播",cs("ln5sPfRcP6CL71TugywNtpdAlBm5ZHQnVSxlCaj6")]]},
  butternut:{page:"https://skibutternut.com/the-mountain/trails-conditions/condition-report",cams:[["画面 1",rt("Q93RN9H7")],["画面 2",rt("BK6ynZ7b")]]},
  hunter:{page:"https://www.huntermtn.com/the-mountain/mountain-conditions/mountain-cams.aspx",cams:[["山脚",br("hunter1")],["中段",br("huntermidstation")],["北坡",br("hunternorthside")],["山顶",br("huntersummit")]]},
  windham:{page:"https://www.windhammountainclub.com/mountain-cam/",cams:[["雪场直播",br("windhammountainclub")]]},
  "mount-snow":{page:"https://www.mountsnow.com/the-mountain/mountain-conditions/mountain-cams.aspx",cams:[["山顶",br("mountsnowsummit")],["雪尺",br("mountsnowsnowstake")],["山脚",br("mountsnowbase")],["Carinthia",br("mountsnowcarinthia")],["Somerset",br("mountsnowsomerset")]]},
  okemo:{page:"https://www.okemo.com/the-mountain/mountain-conditions/mountain-cams.aspx",cams:[["山顶",br("okemosummit")],["雪尺",br("okemosnowstake")],["Sugar House",br("okemosugarhouse")],["Roundhouse",br("okemoroundhouse")]]},
  sunapee:{page:"https://www.mountsunapee.com/the-mountain/mountain-conditions/mountain-cams.aspx",cams:[["山顶",br("sunapeesummit")],["Spruce Lodge",br("sunapeesprucelodge")],["缆车",br("sunapeeexpresslift")]]},
  stratton:{page:"https://www.stratton.com/the-mountain/webcams",cams:[["山顶",yt("9E00W9R_Cnc")],["Snow Bowl",yt("ildHe_RG1Mk")],["Sun Bowl",yt("ATM2utwOLOE")],["画面 4",cs("6d876e50aed9a9f/S-10051")],["画面 5",cs("70ccf46040b5642/S-19241")],["画面 6",cs("51a3cf116dea6bf/S-61347")]]},
  sugarbush:{page:"https://www.sugarbush.com/mountain/webcams",cams:[["Gate House",yt("jhCh3dsEv-M")],["Heaven's Gate",yt("F5m1Ac9ZvKc")],["雪尺",yt("gWPiruOopeE")],["Allyn's Lodge",yt("2Kjx9cnxRXA")],["缆车",yt("2QRI0htNYP0")],["画面 6",cs("bTcqcQsmHOENtNR6r5bshdLwLcYV2abBDZPN5tYd")],["画面 7",cs("5LEkrmqQkQalj530H5HDOtxd6q99Lkyk6e7JKzrq")]]},
  killington:{page:"https://killington.com/webcams",cams:[["山脚全景","https://killington.roundshot.com/baselodge/"],["画面 2",hd("08a3722b-0a07-45f5-b06d-104ccaee4a2b")],["画面 3",hd("1e967bc6-bfaf-42f8-b7ee-402ea2ed0f06")],["画面 4",hd("8caf2867-1235-46e3-a7f4-610d091d05e5")],["画面 5",hd("e2734849-933b-4f29-8dea-938fa84d95be")]]},
  pico:{page:"https://picomountain.com/webcams",cams:[["画面 1",hd("6aee656f-bd4f-455f-b939-0b8c2ea6ba92")],["画面 2",hd("892a9c1e-4360-4a02-804f-e048b21e49ae")]]},
  bromley:{page:"https://bromley.com/webcams",cams:[["画面 1",hd("62c706fe9c18934d009615cf")],["画面 2",hd("62c706d67fd92a4cfa4d6b3a")]]},
  mohawk:{page:"https://www.mohawkmtn.com/the-mountain/webcam/",cams:[["画面 1",ac("17rdpm9gre")],["画面 2",ac("8dl5672grx")],["画面 3",ac("9klz7233y4")],["画面 4",ac("40re0jd2y5")]]},
  wachusett:{page:"https://www.wachusett.com/the-mountain/media-center/webcams/",cams:[["画面 1",wm("e02782b6589cb78c7a6a713813c7e28f")],["画面 2",wm("7779a0b4e49498d466397f061cf39d82")],["画面 3",wm("091cb124fa06319a70608454e73ffacf")],["画面 4",wm("28428cda7b1311d070ba4da7d2c0629c")]]},
  greek:{page:"https://www.greekpeak.net/ski-ride/webcams/",cams:[["山脚",yt("JWugDNXhOoA")],["下雪",yt("Cm0NAIS5z9o")],["雪屋",yt("WK5nRpqGkd8")]]},
  // Official cam pages without an embeddable player: link only.
  "mountain-creek":{page:"https://mountaincreek.com/skiing-riding/mountain-report/live-cam/",cams:[]},
  thunder:{page:"https://thunderridgeski.com/the-mountain/mountain-cam/",cams:[]},
  jiminy:{page:"https://www.jiminypeak.com/webcams/",cams:[]},
  monarch:{page:"https://skimonarch.com/conditions/cams/",cams:[]},
  "snow-king":{page:"https://snowkingmountain.com/mountain/webcams/",cams:[]},
  bousquet:{page:"https://bousquetmountain.com/live-cam/",cams:[]},
  holiday:{page:"https://skiholidaymtn.com/live-cams/",cams:[]},
  gore:{page:null,cams:[]},
  whiteface:{page:null,cams:[]},
  belleayre:{page:null,cams:[]}
 };
 const ok=/^https:\/\/(www\.youtube(-nocookie)?\.com|camstreamer\.com|manage\.hdrelay\.com|player\.brownrice\.com|v\.angelcam\.com|api\.wetmet\.net|rtsp\.me|[a-z]+\.roundshot\.com)\//;
 function forResort(id){const c=CAMS[id];if(!c)return null;return {page:c.page,cams:c.cams.filter(([,u])=>ok.test(u)).map(([label,url])=>({label,url}))}}
 const api={CAMS,forResort,ok};
 if(typeof module!=="undefined")module.exports=api;else window.SnowCams=api;
})();
