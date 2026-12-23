(function(){'use strict';var G=window.HAGR;if(!G)return;var L={ar:{appraiser:'المقيّم',trial:'محاولة',part:'قطعة',ev:'التكرار %EV',av:'الانحياز %AV',grr:'النظام %GRR',pv:'القطع %PV',ndc:'ndc',tol:'من السماحية',band:{ok:'مقبول',warn:'مشروط',bad:'مرفوض'},methodA:'طريقة AIAG — المتوسط والمدى',methodB:'طريقة تباين المكوّنات (d2*)',xchart:'شارت متوسطات القطع (X̄)',rchart:'شارت مدى القطع (R)',ucl:'حد أعلى',lcl:'حد أدنى',center:'المركز',verdictOk:'نظام القياس مقبول: النسبة أقل من 10%، وهو حد القبول في AIAG MSA (الطبعة الرابعة)، فالفروق التي يميّزها بين القطع حقيقية.',verdictWarn:'نظام القياس مشروط: النسبة بين 10% و30%، وهي حدود AIAG MSA (الطبعة الرابعة)، ويُقبل هذا النطاق أو يُرفض حسب أهمية التطبيق وتكلفة المقياس وتكلفة إصلاحه.',verdictBad:'نظام القياس مرفوض: النسبة أعلى من 30%، وهو حد الرفض في AIAG MSA (الطبعة الرابعة)، والتباين المرصود أغلبه من القياس نفسه، وأي قرار على هذه الأرقام غير موثوق.',tolName:'%Tolerance',tolCardRest:' · نسبة التفاوت',tolNone:'—',tolSub:'{f} ÷ السماحية {t}',tolMissing:'لم تُدخل سماحية، فالحكم مبني على نسبة التباين الكلي %GRR.',ofTV:'من التباين الكلي',vBasisTol:'الحكم مبني على نسبة التفاوت: {t}.',vBasisTV:'لا توجد سماحية مدخلة، فالحكم مبني على نسبة التباين الكلي: {t}.',vNdcOk:'{t}، وهو 5 أو أكثر، فالمقياس يميّز بين القطع ويصلح للتمييز بينها.',vNdcLow:'{t}، وهو أقل من 5، وهذا هو ما يمنع الحكم على قطعة بمفردها، لا رقم الـGRR وحده.',varShare:'المساهمة في التباين',varShareNote:'أرقام طريقة B في هذا الجدول نسبة المساهمة في التباين (مربّع نسبة الانحراف). والحكم محسوب على نسبة الانحراف كما في طريقة A، فلا يختلف الحكمان.',judgeB:'حكم طريقة B',hint:'أدخل القراءات، وتُحسب النتيجة فورًا.',empty:'أكمل جميع الخلايا لإظهار النتيجة.',resTitle:'Gauge R&R — نتيجة القياس',method:'الطريقة',judged:'الحكم',total:'التباين الكلي (TV)',exBtn:'مثال جاهز',clrBtn:'امسح',copy:'انسخ النتيجة',print:'اطبع',copied:'اتنسخ',takes:'بتاخد من',gives:'بتدي لـ',chartShape:'القطع مرسومة بترتيب إدخالها. لو رتّبتها تصاعديًا هيطلع الخط متدرّجًا صاعدًا، وده معناه إن المقياس بيفرّق بين القطع فعلًا. الشكل الطبيعي في الشغل الحقيقي خط صاعد مع تشتت حواليه، مش خط مستقيم.',chartLimits:'الحدود محسوبة من متوسط مدى المحاولات (R̄ × A2)، فقريبة من الخط الأوسط لأن قراءات المقيّم على نفس القطعة شبه ثابتة أمام الفرق بين القطع. وكل ما زاد عدد المحاولات ضاقت الحدود أكتر، لأن A2 بتنقص.',exSrc:'المثال المحمّل هو مثال AIAG MSA (الطبعة الرابعة، 2010): 3 مقيّمين × 10 قطع × 3 محاولات. نتيجته المنشورة %GRR = 26.68% وndc = 5، والحاسبة تعطي نفس الأرقام.'},en:{appraiser:'Appraiser',trial:'Trial',part:'Part',ev:'%EV repeatability',av:'%AV reproducibility',grr:'%GRR system',pv:'%PV parts',ndc:'ndc',tol:'of tolerance',band:{ok:'Acceptable',warn:'Conditional',bad:'Rejected'},methodA:'AIAG — average and range',methodB:'Component variance (d2*)',xchart:'Part averages chart (X̄)',rchart:'Part range chart (R)',ucl:'UCL',lcl:'LCL',center:'center',verdictOk:'The measurement system is acceptable: the percentage is under 10%, the acceptance limit in AIAG MSA (4th ed.), so the differences it shows between parts are real.',verdictWarn:'The measurement system is conditional: the percentage is between 10% and 30%, the AIAG MSA (4th ed.) limits, a band accepted or rejected depending on how important the application is and what the gauge and its repair cost.',verdictBad:'The measurement system is rejected: the percentage is above 30%, the AIAG MSA (4th ed.) limit, most of what you see is measurement variation, and decisions on these numbers are not reliable.',tolName:'%Tolerance',tolCardRest:'',tolNone:'—',tolSub:'{f} ÷ tolerance {t}',tolMissing:'No tolerance entered, so the verdict uses total variation (%GRR).',ofTV:'of total variation',vBasisTol:'The verdict uses {t}.',vBasisTV:'No tolerance is entered, so the verdict uses {t} of total variation.',vNdcOk:'{t}, at or above 5, so the gauge can tell parts apart.',vNdcLow:'{t} is below 5; that is what rules out judging a single part, not the GRR number on its own.',varShare:'Share of variance',varShareNote:'The method B figures in this table are shares of total variance (the square of the deviation ratio). The verdict is computed on the deviation ratio, as in method A, so both verdicts agree.',judgeB:'Method B verdict',hint:'Type the readings; the result computes as you go.',empty:'Fill every cell to get the result.',resTitle:'Gauge R&R — measurement result',method:'Method',judged:'Verdict',total:'Total variation (TV)',exBtn:'Load example',clrBtn:'Clear',copy:'Copy the result',print:'Print',copied:'Copied',takes:'Takes from',gives:'Feeds',chartShape:'Parts are plotted in the order you entered them. Sort them ascending and the line steps upward, which is what a gauge that tells the parts apart looks like. Real data rises with scatter around it, not as a straight line.',chartLimits:'The limits come from the average trial range (R̄ × A2), so they sit near the centre line because repeats on the same part barely move compared with part-to-part spread. More trials would tighten them further, since A2 falls as trials rise.',exSrc:'The loaded example is the AIAG MSA (4th ed., 2010) example: 3 appraisers × 10 parts × 3 trials. Its published result is %GRR = 26.68% and ndc = 5, and the calculator gives the same figures.'}};function t(){return L[document.documentElement.lang==='en'?'en':'ar'];}
function isEn(){return document.documentElement.lang==='en';}
function el(s,r){return(r||document).querySelector(s);}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function pct(v,d){return(v*100).toFixed(d===undefined?1:d);}
/* ---- مثال جاهز: مثال Gauge R&R المنشور في دليل AIAG MSA (Measurement Systems Analysis)، الطبعة الرابعة 2010،
   الفصل الثالث (دراسة Gauge R&R): 3 مقيّمين (A · B · C) × 10 قطع × 3 محاولات = 90 قراءة.
   الأرقام منقولة حرفيًا من الجدول 1 في SPC for Excel, "Three Ways to Analyze a Gage R&R Study"
   (BPI Consulting, 2015) وهو يعيد نشر مثال الدليل نفسه:
   https://www.spcforexcel.com/Downloads/pdf/Three-Ways-to-Analyze-a-Gage-RR.pdf
   الصف = محاولة، والعمود = قطعة، بنفس ترتيب الدليل (غير مرتبة تصاعديًا).
   النتائج المنشورة لهذا المثال:
     طريقة المتوسط والمدى: %EV 17.61 · %AV 20.04 · %GRR 26.68 · %PV 96.37 · ndc 5
                          (EV 0.202 · AV 0.230 · GRR 0.306 · PV 1.104 · TV 1.146)
     ANOVA: %Study Var 27.86 · %Contribution 7.76 · ndc 4
   الحاسبة هنا تعطي أرقام المتوسط والمدى نفسها (± 0.01 نقطة مئوية)، فهذه الأرقام هي مرجع التحقق.
   لا تُعدّل الأرقام ولا ترتيب القطع: أي تغيير يبطل المقارنة بالمرجع المنشور. ---- */
var EXAMPLE=[
/* المقيّم A */
[[ 0.29,-0.56, 1.34, 0.47,-0.80, 0.02, 0.59,-0.31, 2.26,-1.36],   /* محاولة 1 */
 [ 0.41,-0.68, 1.17, 0.50,-0.92,-0.11, 0.75,-0.20, 1.99,-1.25],   /* محاولة 2 */
 [ 0.64,-0.58, 1.27, 0.64,-0.84,-0.21, 0.66,-0.17, 2.01,-1.31]],  /* محاولة 3 */
/* المقيّم B */
[[ 0.08,-0.47, 1.19, 0.01,-0.56,-0.20, 0.47,-0.63, 1.80,-1.68],   /* محاولة 1 */
 [ 0.25,-1.22, 0.94, 1.03,-1.20, 0.22, 0.55, 0.08, 2.12,-1.62],   /* محاولة 2 */
 [ 0.07,-0.68, 1.34, 0.20,-1.28, 0.06, 0.83,-0.34, 2.19,-1.50]],  /* محاولة 3 */
/* المقيّم C */
[[ 0.04,-1.38, 0.88, 0.14,-1.46,-0.29, 0.02,-0.46, 1.77,-1.49],   /* محاولة 1 */
 [-0.11,-1.13, 1.09, 0.20,-1.07,-0.67, 0.01,-0.56, 1.45,-1.77],   /* محاولة 2 */
 [-0.15,-0.96, 0.67, 0.11,-1.45,-0.49, 0.21,-0.49, 1.87,-2.16]]]; /* محاولة 3 */
var state={appraisers:3,parts:10,trials:3,tol:0,data:null,tab:0};function isNarrow(){try{return window.matchMedia('(max-width:700px)').matches;}catch(e){return false;}}
function readGrid(){var out=[];for(var a=0;a<state.appraisers;a++){out.push([]);for(var tr=0;tr<state.trials;tr++){var row=[];for(var p=0;p<state.parts;p++){var inp=el('[data-cell="'+a+'-'+tr+'-'+p+'"]');if(inp){var v=parseFloat(inp.value);row.push(isFinite(v)?v:NaN);}
else{var keep=state.data&&state.data[a]&&state.data[a][tr]?state.data[a][tr][p]:NaN;row.push(keep);}}
out[a].push(row);}}
return out;}
function buildGrid(){var host=el('[data-grr-grid]');if(!host)return;var t0=t();var narrow=isNarrow();if(state.tab>=state.appraisers)state.tab=0;var from=narrow?state.tab:0;var to=narrow?state.tab+1:state.appraisers;var tabs='';if(narrow){tabs='<div class="grr__tabs" role="tablist">'+Array.apply(null,{length:state.appraisers}).map(function(_,i){return'<button class="grr__tab'+(i===state.tab?' is-on':'')+'" type="button" role="tab" '+
'aria-selected="'+(i===state.tab)+'" data-grr-tab="'+i+'">'+t0.appraiser+' '+(i+1)+'</button>';}).join('')+'</div>';}
var html='<div class="grr__scroll"><div class="grr__grid" style="--parts:'+state.parts+'">';html+='<div class="grr__corner"></div>';for(var p=0;p<state.parts;p++)html+='<div class="grr__phead">'+t0.part+' '+(p+1)+'</div>';for(var a=from;a<to;a++){for(var tr=0;tr<state.trials;tr++){html+='<div class="grr__rowhead"><b>'+t0.appraiser+' '+(a+1)+'</b><span>'+t0.trial+' '+(tr+1)+'</span></div>';for(var p2=0;p2<state.parts;p2++){var val=state.data&&state.data[a]&&state.data[a][tr]&&state.data[a][tr][p2];html+='<input class="inp inp--num grr__cell" type="number" step="0.01" inputmode="decimal" '+
'data-cell="'+a+'-'+tr+'-'+p2+'" value="'+(val===undefined||val===null||!isFinite(val)?'':val)+'" '+
'aria-label="'+esc(t0.appraiser+' '+(a+1)+' '+t0.trial+' '+(tr+1)+' '+t0.part+' '+(p2+1))+'">';}}}
html+='</div></div>';host.innerHTML=tabs+html;host.querySelectorAll('input').forEach(function(i){i.addEventListener('input',render);});host.querySelectorAll('[data-grr-tab]').forEach(function(b){b.addEventListener('click',function(){state.data=readGrid();state.tab=parseInt(b.getAttribute('data-grr-tab'),10);buildGrid();render();});});}
function fill(s,o){return String(s).replace(/\{(\w+)\}/g,function(m,k){return o[k]===undefined?m:o[k];});}
function render(){var out=el('[data-grr-out]');if(!out)return;var t0=t();var data=readGrid();var complete=data.every(function(a){return a.every(function(tr){return tr.every(function(v){return isFinite(v);});});});if(!complete){out.innerHTML='<p class="lab__empty">'+t0.empty+'</p>';setResult('');return;}
var A=G.averageRange(data,state.tol);var B=G.componentVariance(data,state.tol);var C=G.charts(data);var card=function(label,val,cls,sub){return'<div class="gcard '+(cls||'')+'"><span class="gcard__l">'+label+'</span>'+
'<span class="gcard__v">'+val+'</span>'+(sub?'<span class="gcard__s">'+sub+'</span>':'')+'</div>';};
var J=A.judgement;var band=J.band;var hasTol=J.basis==='tolerance';var bandG=G.bandOf(A.pctGRR);
var iso=function(x){return isEn()?x:'<span dir="ltr">'+x+'</span>';};
var tolSub=hasTol?fill(t0.tolSub,{f:iso('6 × GRR = '+(6*A.GRR).toFixed(4)),t:iso(String(state.tol))}):t0.tolMissing;
var tolCard='<div class="gcard gcard--wide '+(hasTol?'is-band-'+band:'')+'"><span class="gcard__l">'+iso(t0.tolName)+esc(t0.tolCardRest)+'</span>'+
'<span class="gcard__s">'+tolSub+'</span>'+
'<span class="gcard__v">'+(hasTol?J.pct.toFixed(1)+'%':t0.tolNone)+'</span></div>';
var note=(band==='ok'?t0.verdictOk:band==='warn'?t0.verdictWarn:t0.verdictBad)+' '+
(hasTol?fill(t0.vBasisTol,{t:iso('%Tolerance = '+J.pct.toFixed(1)+'%')}):fill(t0.vBasisTV,{t:iso('%GRR = '+pct(A.pctGRR)+'%')}))+' '+
fill(A.ndc>=5?t0.vNdcOk:t0.vNdcLow,{t:iso('ndc = '+A.ndc)});
out.innerHTML='<div class="grr__head">'+
'<span class="grr__verdict grr__verdict--'+band+'">'+(isEn()?J.en:J.label)+
' · '+iso(J.pct.toFixed(1)+'%')+' '+(hasTol?t0.tol:t0.ofTV)+'</span>'+
'<span class="grr__method mono">'+esc(t0.methodA)+'</span>'+
'</div>'+
'<div class="grr__cards">'+tolCard+
card(t0.ev,pct(A.pctEV)+'%','is-blue')+
card(t0.av,pct(A.pctAV)+'%','is-blue2')+
card(t0.grr,pct(A.pctGRR)+'%','is-band-'+bandG)+
card(t0.pv,pct(A.pctPV)+'%','is-ok')+
card(t0.ndc,A.ndc,A.ndc>=5?'is-ok':'is-warn')+
card(t0.total,A.TV.toFixed(4),'')+
'</div>'+
'<p class="grr__note">'+note+'</p>'+
'<div class="grr__charts">'+
chartSVG(t0.xchart,C.xbar,C.xUCL,C.xLCL,C.xbarbar,true)+
chartSVG(t0.rchart,C.range,C.rUCL,C.rLCL,C.rBar,false)+
'</div>'+
'<p class="small lab__note">'+(isEn()?'On the parts chart, points outside the limits are expected: they show the gauge can see part-to-part differences. On the range chart, a point above the upper limit is a repeatability warning.':'في مخطط القطع، خروج النقاط عن الحدود أمر متوقع ويعني أن المقياس يميّز الفروق بين القطع. وفي مخطط المدى، أي نقطة تتجاوز الحد الأعلى إنذار على التكرار.')+'</p>'+
'<p class="small lab__note">'+esc(t0.chartShape)+'</p>'+
'<p class="small lab__note">'+esc(t0.chartLimits)+'</p>'+
'<p class="small lab__note grr__src">'+esc(t0.exSrc)+'</p>'+
'<details class="grr__alt"><summary>'+esc(t0.methodB)+'</summary>'+
'<p class="small grr__altnote">'+esc(t0.varShareNote)+'</p>'+
'<table class="mini-table"><thead><tr><th></th><th>'+esc(t0.varShare)+'</th></tr></thead><tbody>'+
'<tr><td>'+t0.ev+'</td><td class="mono">'+pct(B.pctEV)+'%</td></tr>'+
'<tr><td>'+t0.av+'</td><td class="mono">'+pct(B.pctAV)+'%</td></tr>'+
'<tr><td>'+t0.grr+'</td><td class="mono">'+pct(B.pctGRR)+'%</td></tr>'+
'<tr><td>'+t0.pv+'</td><td class="mono">'+pct(B.pctPV)+'%</td></tr>'+
'<tr><td>'+t0.ndc+'</td><td class="mono">'+B.ndc+'</td></tr>'+
'<tr><td>'+esc(t0.judgeB)+'</td><td class="mono">'+esc(isEn()?B.judgement.en:B.judgement.label)+'</td></tr>'+
'</tbody></table></details>';var text=t0.resTitle+'\n'+
t0.method+': '+t0.methodA+'\n'+
'%EV '+pct(A.pctEV)+'% · %AV '+pct(A.pctAV)+'% · %GRR '+pct(A.pctGRR)+'% · %PV '+pct(A.pctPV)+'%\n'+
t0.tolName+t0.tolCardRest+': '+(hasTol?J.pct.toFixed(1)+'%':t0.tolNone)+'\n'+
'EV '+A.EV.toFixed(4)+' · AV '+A.AV.toFixed(4)+' · GRR '+A.GRR.toFixed(4)+' · PV '+A.PV.toFixed(4)+' · TV '+A.TV.toFixed(4)+'\n'+
'Rbar '+A.rBar.toFixed(4)+' · Xdiff '+A.xDiff.toFixed(4)+' · Rp '+A.Rp.toFixed(4)+' · ndc '+A.ndc+'\n'+
t0.judged+': '+(isEn()?J.en:J.label)+' · '+J.pct.toFixed(1)+'% '+(hasTol?t0.tol:t0.ofTV)+'\n'+
t0.methodB+': '+t0.varShare+' %GRR '+pct(B.pctGRR)+'% · '+t0.judged+' '+(isEn()?B.judgement.en:B.judgement.label)+' · ndc '+B.ndc;setResult(text);}
function chartSVG(title,pts,ucl,lcl,center,isX){var W=330,H=150,padL=8,padR=34,padT=12,padB=18;var plotW=W-padL-padR,plotH=H-padT-padB;var all=pts.concat([ucl,lcl,center]).filter(function(v){return isFinite(v);});var mn=Math.min.apply(null,all),mx=Math.max.apply(null,all);if(mx-mn<1e-9){mx=mn+1;}
var pad=(mx-mn)*0.15;mn-=pad;mx+=pad;var y=function(v){return padT+plotH-((v-mn)/(mx-mn))*plotH;};var step=pts.length>1?plotW/(pts.length-1):0;var d=pts.map(function(v,i){return(i?'L':'M')+(padL+i*step).toFixed(1)+' '+y(v).toFixed(1);}).join(' ');var dots=pts.map(function(v,i){var out=v>ucl+1e-9||v<lcl-1e-9;return'<circle cx="'+(padL+i*step).toFixed(1)+'" cy="'+y(v).toFixed(1)+'" r="'+(out?3.2:2.4)+'" class="gdot'+(out?' gdot--out':'')+'"></circle>';}).join('');return'<figure class="gchart"><figcaption>'+esc(title)+'</figcaption>'+
'<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(title)+'">'+
'<line class="gline--ucl" x1="'+padL+'" y1="'+y(ucl).toFixed(1)+'" x2="'+(W-padR)+'" y2="'+y(ucl).toFixed(1)+'"></line>'+
'<line class="gline--lcl" x1="'+padL+'" y1="'+y(lcl).toFixed(1)+'" x2="'+(W-padR)+'" y2="'+y(lcl).toFixed(1)+'"></line>'+
'<line class="gline--c" x1="'+padL+'" y1="'+y(center).toFixed(1)+'" x2="'+(W-padR)+'" y2="'+y(center).toFixed(1)+'"></line>'+
'<text class="glab" x="'+(W-padR+3)+'" y="'+(y(ucl)+3).toFixed(1)+'">UCL</text>'+
'<text class="glab" x="'+(W-padR+3)+'" y="'+(y(lcl)+3).toFixed(1)+'">LCL</text>'+
'<path class="gpath" d="'+d+'"></path>'+dots+'</svg></figure>';}
function setResult(text){var card=el('.lab__tool');if(card)card.setAttribute('data-result',text||'');}
function bind(){var host=el('[data-grr-host]');if(!host||host.getAttribute('data-bound'))return;host.setAttribute('data-bound','1');['appraisers','parts','trials'].forEach(function(k){var sel=el('[data-grr="'+k+'"]');if(!sel)return;sel.value=String(state[k]);sel.addEventListener('change',function(){state[k]=parseInt(sel.value,10);buildGrid();render();save();});});var tol=el('[data-grr="tol"]');if(tol){tol.value=state.tol?state.tol:'';tol.addEventListener('input',function(){state.tol=parseFloat(tol.value)||0;render();save();});}
var ex=el('[data-grr-example]');if(ex)ex.addEventListener('click',function(){state.data=JSON.parse(JSON.stringify(EXAMPLE));state.appraisers=3;state.parts=10;state.trials=3;el('[data-grr="appraisers"]').value='3';el('[data-grr="parts"]').value='10';el('[data-grr="trials"]').value='3';buildGrid();render();save();});var clr=el('[data-grr-clear]');if(clr)clr.addEventListener('click',function(){state.data=null;buildGrid();render();save();});buildGrid();render();}
function save(){try{var cells={};document.querySelectorAll('[data-cell]').forEach(function(i){cells[i.getAttribute('data-cell')]=i.value;});localStorage.setItem('ha_grr',JSON.stringify({a:state.appraisers,p:state.parts,n:state.trials,tol:state.tol,cells:cells}));}catch(e){}}
function load(){try{var raw=localStorage.getItem('ha_grr');if(!raw)return;var o=JSON.parse(raw);state.appraisers=o.a||3;state.parts=o.p||10;state.trials=o.n||3;state.tol=o.tol||0;var data=[];for(var a=0;a<state.appraisers;a++){data.push([]);for(var tr=0;tr<state.trials;tr++){var row=[];for(var p=0;p<state.parts;p++){var v=parseFloat(o.cells[a+'-'+tr+'-'+p]);row.push(isFinite(v)?v:NaN);}
data[a].push(row);}}
state.data=data;}catch(e){}}
document.addEventListener('input',function(e){if(e.target&&e.target.hasAttribute&&e.target.hasAttribute('data-cell'))save();});document.addEventListener('langchange',function(){state.data=readGrid();buildGrid();render();});var mq=window.matchMedia('(max-width:700px)');if(mq.addEventListener)mq.addEventListener('change',function(){state.data=readGrid();buildGrid();render();});load();if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind();})();