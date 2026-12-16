(function(){'use strict';var KEY='ha_var_input';var C=window.VariationCore;function q(s,r){return(r||document).querySelector(s);}
function qa(s,r){return[].slice.call((r||document).querySelectorAll(s));}
function fmt(v,d){if(v===null||v===undefined||!isFinite(v))return'—';var s=v.toFixed(d===undefined?3:d);var p=s.split('.');p[0]=p[0].replace(/\B(?=(\d{3})+(?!\d))/g,',');return p.join('.');}
function pct(v){return isFinite(v)?fmt(v*100,2)+'%':'—';}
function parse(raw){if(!raw)return[];return raw.split(/[\s,;،\n\r\t]+/).map(function(t){return parseFloat(t.replace(/[^\d.\-]/g,''));}).filter(function(v){return isFinite(v);});}
var AR={stable:'العملية مستقرة: لا قراءة خارج الحدود',risk:'خطر: يوجد تباين خارج الحدود',empty:'أدخل القراءات لعرض النتيجة',stableNote:'كل القراءات داخل السماحية. تابع المتوسط والانحراف مع الوقت: الاستقرار اليوم لا يعني استقرار الشهر.',riskNote:'قراءة أو أكثر خارج السماحية. راجع أولًا مكان التشتت في المخطط، ثم هل المتوسط نفسه منزاح عن المستهدف.',trap:'المتوسط داخل الحدود، ومع ذلك هناك قراءات خارجها. الضبط وحده لن يحل المشكلة: التشتت هو السبب.',noTrap:'المتوسط والتشتت في وضع واحد: لا قراءات خارج الحدود.',meanOut:'المتوسط نفسه خارج الحدود، فالمشكلة في الضبط قبل أي شيء آخر.',cpkGood:'قدرة جيدة',cpkOk:'مقبولة مع مراقبة',cpkBad:'غير قادرة',cpkNone:'تحتاج قراءتين على الأقل'};var EN={stable:'Stable: no reading outside the limits',risk:'Risk: readings fall outside the limits',empty:'Enter readings to see the result',stableNote:'Every reading is inside tolerance. Keep watching the mean and the spread over time: stable today does not mean stable this month.',riskNote:'At least one reading is outside tolerance. Start with the chart to see where the spread sits, then check whether the mean itself has drifted.',trap:'The mean is inside the limits, yet readings are outside them. Setting alone will not fix it: the spread is the cause.',noTrap:'Mean and spread agree: no readings outside the limits.',meanOut:'The mean itself is outside the limits, so the setting comes first.',cpkGood:'Capable',cpkOk:'Acceptable, keep watching',cpkBad:'Not capable',cpkNone:'Needs at least two readings'};function L(){return(document.documentElement.lang||'ar').indexOf('en')===0?EN:AR;}
function kpi(label,value,note,cls){return'<div class="vr__kpi'+(cls?' '+cls:'')+'">'+
'<span class="vr__kpi-l">'+label+'</span>'+
'<b class="vr__kpi-v mono">'+value+'</b>'+
(note?'<span class="vr__kpi-n">'+note+'</span>':'')+'</div>';}
function chart(r,readings){if(!r.n)return'';var lo=Math.min(r.min,r.lsl),hi=Math.max(r.max,r.usl);var pad=(hi-lo)*0.06||1;lo-=pad;hi+=pad;var bins=Math.min(16,Math.max(6,Math.round(Math.sqrt(r.n)*2)));var w=(hi-lo)/bins;var counts=new Array(bins).fill(0);readings.forEach(function(v){var i=Math.floor((v-lo)/w);if(i<0)i=0;if(i>=bins)i=bins-1;counts[i]++;});var maxC=Math.max.apply(null,counts)||1;var hostW=(q('[data-var-chart]')||{}).clientWidth||640;var avail=Math.max(260,hostW-24);var narrow=avail<480;var W=narrow?avail:640,H=narrow?216:232,padL=narrow?26:34,padR=narrow?10:14,padT=narrow?16:14,padB=narrow?36:38;var fs=10;var iw=W-padL-padR,ih=H-padT-padB;var bw=iw/bins;var bars=counts.map(function(c,i){var x=padL+i*bw,h=(c/maxC)*ih,y=padT+ih-h;var centre=lo+(i+0.5)*w;var bad=centre>r.usl||centre<r.lsl;return'<rect x="'+(x+1).toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+Math.max(1,bw-2).toFixed(1)+
'" height="'+h.toFixed(1)+'" rx="2" fill="'+(bad?'#E2574C':'#11ABFC')+'" opacity="'+(bad?'.92':'.78')+'"/>';}).join('');function xline(v,color,dash,label,atTop,anchor){var x=padL+((v-lo)/(hi-lo))*iw;if(x<padL-1||x>padL+iw+1)return'';var tx=x,ta=anchor||'middle';if(ta==='start')tx=x+5;if(ta==='end')tx=x-5;return'<line x1="'+x.toFixed(1)+'" y1="'+(padT-6)+'" x2="'+x.toFixed(1)+'" y2="'+(padT+ih)+
'" stroke="'+color+'" stroke-width="1.6" stroke-dasharray="'+dash+'"/>'+
'<text x="'+tx.toFixed(1)+'" y="'+(atTop?padT-8:padT+ih+16)+'" fill="'+color+
'" font-size="'+fs+'" text-anchor="'+ta+'" font-family="var(--mono),monospace">'+label+'</text>';}
var lines=xline(r.lsl,'#E2574C','5 4','LSL '+fmt(r.lsl,2),true,'start')+
xline(r.usl,'#E2574C','5 4','USL '+fmt(r.usl,2),true,'end')+
xline(r.mean,'#31D0AA','2 3',(L()===EN?'mean ':'المتوسط ')+fmt(r.mean,2),false);var grid='';for(var g=0;g<=4;g++){var y=padT+(ih/4)*g;grid+='<line x1="'+padL+'" y1="'+y.toFixed(1)+'" x2="'+(padL+iw)+'" y2="'+y.toFixed(1)+
'" stroke="rgba(255,255,255,.09)" stroke-width="1"/>';}
return'<figure class="vr__fig"><figcaption class="vr__fig-c">'+
(L()===EN?'Readings across the tolerance':'توزيع القراءات أمام السماحية')+
'</figcaption><div class="vr__svg"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+
(L()===EN?'Histogram of readings with specification limits':'مخطط تكراري للقراءات مع حدود المواصفة')+
'">'+grid+bars+lines+
'<line x1="'+padL+'" y1="'+(padT+ih)+'" x2="'+(padL+iw)+'" y2="'+(padT+ih)+'" stroke="rgba(255,255,255,.25)"/>'+
'</svg></div><p class="vr__range mono" dir="ltr">'+fmt(r.min,2)+' – '+fmt(r.max,2)+'</p></figure>';}
function render(){var host=q('[data-var-out]');var chartHost=q('[data-var-chart]');if(!host)return;var t=parseFloat(q('[data-var="target"]').value);var tol=parseFloat(q('[data-var="tol"]').value);var readings=parse(q('[data-var="data"]').value);var r=C.analyze(t,tol,readings);q('[data-var-usl]').textContent=fmt(r.usl,3);q('[data-var-lsl]').textContent=fmt(r.lsl,3);var t9=L();var cpkState='cpkNone',cpkTxt=t9.cpkNone;if(r.cpk!==null){if(r.cpk>=1.33){cpkState='is-good';cpkTxt=t9.cpkGood;}
else if(r.cpk>=1){cpkState='is-ok';cpkTxt=t9.cpkOk;}
else{cpkState='is-bad';cpkTxt=t9.cpkBad;}}
var verdictCls=r.verdict==='risk'?'is-risk':(r.verdict==='stable'?'is-stable':'is-empty');var head='<div class="vr__verdict '+verdictCls+'"><b>'+
(r.verdict==='risk'?t9.risk:r.verdict==='stable'?t9.stable:t9.empty)+'</b>'+
(r.n?'<span>'+(r.verdict==='risk'?t9.riskNote:t9.stableNote)+'</span>':'')+'</div>';var trap='';if(r.n){var trapTxt=!r.meanInside?t9.meanOut:(r.defects?t9.trap:t9.noTrap);trap='<div class="vr__trap'+(r.defects&&r.meanInside?' is-hot':'')+'">'+
'<span class="vr__trap-l">'+(L()===EN?'The trap':'الفخ')+'</span><p>'+trapTxt+'</p></div>';}
var kpis='<div class="vr__grid">'+
kpi(L()===EN?'Readings':'عدد القراءات',r.n?String(r.n):'—')+
kpi(L()===EN?'Mean':'المتوسط',fmt(r.mean,3),(L()===EN?'gap from target ':'الفرق عن المستهدف ')+'<span dir="ltr">'+(r.meanGap>=0?'+':'')+fmt(r.meanGap,3)+'</span>')+
kpi(L()===EN?'Std deviation':'الانحراف المعياري',fmt(r.stdev,3))+
kpi(L()===EN?'Highest':'أعلى قراءة',fmt(r.max,3))+
kpi(L()===EN?'Lowest':'أقل قراءة',fmt(r.min,3))+
kpi(L()===EN?'Above USL':'فوق الحد الأعلى',r.over+' · '+pct(r.pctOver),null,r.over?'is-bad':'')+
kpi(L()===EN?'Below LSL':'تحت الحد الأدنى',r.under+' · '+pct(r.pctUnder),null,r.under?'is-bad':'')+
kpi(L()===EN?'Defect rate':'نسبة الخارج',pct(r.pctDefect),null,r.defects?'is-bad':'is-good')+
kpi('Cp',fmt(r.cp,2),(L()===EN?'spread vs tolerance':'التشتت أمام السماحية'))+
kpi('Cpk',fmt(r.cpk,2),cpkTxt,cpkState)+
'</div>';host.innerHTML=head+trap+kpis;chartHost.innerHTML=chart(r,readings);try{localStorage.setItem(KEY,JSON.stringify({t:q('[data-var="target"]').value,tol:q('[data-var="tol"]').value,d:q('[data-var="data"]').value}));}catch(e){}}
function load(){try{var s=JSON.parse(localStorage.getItem(KEY)||'null');if(s){q('[data-var="target"]').value=s.t;q('[data-var="tol"]').value=s.tol;q('[data-var="data"]').value=s.d;}}catch(e){}}
var EXAMPLE=[498.2,501.4,499.0,503.6,497.1,500.8,502.2,496.4,504.9,499.7,501.9,497.8,500.2,503.1,498.6,501.0,495.8,505.4,499.3,500.5,502.8,497.4,500.9,503.9,496.9,501.6,498.1,504.2,499.9,502.0];function bind(){var card=q('#variation');if(!card||card.getAttribute('data-bound'))return;card.setAttribute('data-bound','1');load();render();card.addEventListener('input',function(e){if(e.target.matches('[data-var]'))render();});var ex=q('[data-var-example]');if(ex)ex.addEventListener('click',function(){q('[data-var="target"]').value=500;q('[data-var="tol"]').value=5;q('[data-var="data"]').value=EXAMPLE.join('\n');render();});var cl=q('[data-var-clear]');if(cl)cl.addEventListener('click',function(){q('[data-var="data"]').value='';render();});var rt;window.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(render,180);});var copy=q('[data-copy]');if(copy)copy.addEventListener('click',function(){var t=parseFloat(q('[data-var="target"]').value),tol=parseFloat(q('[data-var="tol"]').value);var r=C.analyze(t,tol,parse(q('[data-var="data"]').value));var L2=L();var txt=(L2===EN?'Variation detector\n':'كاشف التباين\n')+
(L2===EN?'Target ':'المستهدف ')+fmt(r.target,3)+' ± '+fmt(r.tol,3)+
' | USL '+fmt(r.usl,3)+' | LSL '+fmt(r.lsl,3)+'\n'+
(L2===EN?'n ':'العدد ')+r.n+' | '+(L2===EN?'mean ':'المتوسط ')+fmt(r.mean,3)+
' | '+(L2===EN?'stdev ':'الانحراف ')+fmt(r.stdev,3)+'\n'+
(L2===EN?'above USL ':'فوق الأعلى ')+r.over+' ('+pct(r.pctOver)+') | '+
(L2===EN?'below LSL ':'تحت الأدنى ')+r.under+' ('+pct(r.pctUnder)+')\n'+
'Cp '+fmt(r.cp,2)+' | Cpk '+fmt(r.cpk,2)+'\n'+
(r.verdict==='risk'?(L2===EN?'Verdict: risk, spread outside the limits':'الحكم: خطر، يوجد تباين خارج الحدود'):(L2===EN?'Verdict: stable, no reading outside the limits':'الحكم: مستقرة، لا قراءة خارج الحدود'));if(navigator.clipboard)navigator.clipboard.writeText(txt);copy.textContent=L2===EN?'Copied':'اتنسخت';setTimeout(function(){copy.textContent=L2===EN?'Copy the result':'انسخ النتيجة';},1600);});}
document.addEventListener('DOMContentLoaded',bind);if(document.readyState!=='loading')bind();})();