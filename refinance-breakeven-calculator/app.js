
(function(){
"use strict";
var lang=document.documentElement.lang||"ko";
var L={
 ko:{cur:"원",locale:"ko-KR",old:"기존 대출",nw:"새 대출(갈아타기)",monthly:"월 상환액",interest:"남은 총이자",total:"총 상환액",save:"월 절감액",gross:"이자 절감 총액",fee:"수수료·부대비용",net:"순절감액 (수수료 차감 후)",be:"수수료 회수 기간",months:"개월",never:"회수 불가",good:"갈아타면 이득이에요. 수수료를 빼고도 남습니다.",bad:"지금 조건으로는 손해예요. 금리 차이가 더 크거나 수수료가 낮아야 합니다.",extend:"주의: 새 기간이 기존 남은 기간보다 길면 월 상환액은 줄어도 총이자가 늘 수 있어요. 총액으로 비교하세요.",per:"개월째부터 이득"},
 en:{cur:"$",locale:"en-US",old:"Current loan",nw:"Refinance offer",monthly:"Monthly payment",interest:"Interest still to pay",total:"Total of payments",save:"Monthly saving",gross:"Gross interest saving",fee:"Fees (prepayment, title, lender)",net:"Net saving after fees",be:"Fee break-even",months:"months",never:"never",good:"Refinancing wins — you keep money even after fees.",bad:"This offer loses money. You need a bigger rate drop or lower fees.",extend:"Warning: a longer new term can cut the payment while raising total interest. Compare totals, not payments.",per:"ahead from month"},
 ja:{cur:"円",locale:"ja-JP",old:"現在の借入",nw:"借り換え後",monthly:"毎月の返済額",interest:"残りの利息総額",total:"返済総額",save:"毎月の削減額",gross:"利息削減総額",fee:"手数料・諸費用",net:"手数料差引後の得",be:"手数料の回収期間",months:"か月",never:"回収不可",good:"借り換えが得です。手数料を引いても残ります。",bad:"この条件では損です。金利差がもっと大きいか手数料が低い必要があります。",extend:"注意: 新しい期間が残り期間より長いと、月額は減っても利息総額が増えることがあります。総額で比べましょう。",per:"か月目から得"}
}[lang]||{};
function fmt(n){var v=Math.round(n);return lang==="en"?("$"+v.toLocaleString(L.locale)):(v.toLocaleString(L.locale)+L.cur);}
function pmt(P,apr,n){if(P<=0||n<=0)return 0;var r=apr/100/12;return r===0?P/n:P*r/(1-Math.pow(1+r,-n));}
function val(id){var e=document.getElementById(id);return e?parseFloat(e.value)||0:0;}
function row(k,v,strong){return '<div class="result-row'+(strong?' result-row--strong':'')+'"><span>'+k+'</span><strong>'+v+'</strong></div>';}
function calc(){
 var P=val("in-balance"),a=val("in-old-rate"),n=val("in-old-months"),b=val("in-new-rate"),m=val("in-new-months"),fee=val("in-fees");
 var po=pmt(P,a,n),pn=pmt(P,b,m);
 var io=po*n-P,inew=pn*m-P,gross=io-inew,net=gross-fee,msave=po-pn;
 var be=(msave>0&&fee>0)?fee/msave:(fee<=0?0:Infinity);
 var h="";
 h+=row(L.old+" · "+L.monthly,fmt(po));h+=row(L.old+" · "+L.interest,fmt(io));
 h+=row(L.nw+" · "+L.monthly,fmt(pn));h+=row(L.nw+" · "+L.interest,fmt(inew));
 h+=row(L.save,fmt(msave));h+=row(L.gross,fmt(gross));h+=row(L.fee,fmt(fee));
 h+=row(L.net,fmt(net),true);
 h+=row(L.be, isFinite(be)?(be.toFixed(1)+" "+L.months+(be>0?" ("+Math.ceil(be)+L.per+")":"")):L.never,true);
 document.getElementById("out-main").innerHTML=h;
 var note=(net>0?L.good:L.bad)+(m>n?" "+L.extend:"");
 document.getElementById("out-note").textContent=note;
 try{localStorage.setItem("refi-calc:"+lang,JSON.stringify([P,a,n,b,m,fee]));}catch(e){}
}
var ids=["in-balance","in-old-rate","in-old-months","in-new-rate","in-new-months","in-fees"];
try{var s=JSON.parse(localStorage.getItem("refi-calc:"+lang)||"null");if(s){ids.forEach(function(id,i){var e=document.getElementById(id);if(e&&s[i]!=null)e.value=s[i];});}}catch(e){}
ids.forEach(function(id){var e=document.getElementById(id);if(e)e.addEventListener("input",calc);});
var t=document.getElementById("btn-theme");
if(t)t.addEventListener("click",function(){var d=document.documentElement;var n=d.dataset.theme==="dark"?"light":"dark";d.dataset.theme=n;try{localStorage.setItem("web-tools:theme",n);}catch(e){}});
calc();
})();
