(function(){'use strict';var C=window.HAToolsCore;if(!C)return;var L={ar:{del:'حذف البند',item:'البند',count:'العدد',add:'أضف بند',example:'رجّع المثال',verdict:function(n,tot,share,val){var many=n===1?'بند واحد':n===2?'بندين':n+' بنود';return'أهم '+many+' من أصل '+tot+' ('+share+'% من البنود) بيمثلوا '+val+'% من المشكلة.';},nothing:'اكتب بندًا واحدًا على الأقل وعددًا أكبر من صفر.',chartAria:'مخطط باريتو: أعمدة للأعداد وخط تراكمي للنسبة',ring:{a:'الإتاحة',p:'الأداء',q:'الجودة',o:'OEE'},loss:{good:'وقت منتج فعلاً',availability:'توقف',performance:'فقد سرعة',quality:'هدر جودة'},lossHead:'توزيع الوقت المخطط',cap:'الأداء محسوب على زمن الدورة المثالي، ومحدود بـ100% كأقصى حد.',start:'ابدأ',next:'التالي',why:'ليه؟',problem:'المشكلة',summary:'السبب الجذري المرشح',make:'أنشئ الملخص',copy:'انسخ',copied:'اتنسخ',needMore:'كمّل «ليه» واحدة على الأقل قبل الملخص.',band:{high:'عالي',medium:'متوسط',low:'منخفض'},fmeaHead:['#','وضع الفشل','S','O','D','RPN'],fmeaMode:'وضع الفشل',sev:'الشدة',occ:'الاحتمال',det:'الاكتشاف',fmeaSum:function(n,high,max,label){return n+' بند في التقييم، '+high+' منهم في النطاق العالي (RPN ≥ 200). أعلى رقم: '+max+' — '+label+'.';},fmeaEmpty:'اكتب وضع فشل واحد على الأقل.',fmeaNote:'حدود النطاقات (200 و100) اختيار شائع للفرز، ومش قاعدة إلزامية: ظبطها على معايير شركتك.',resPareto:'باريتو — ترتيب البنود',resOee:'OEE — الإتاحة × الأداء × الجودة',resWhys:'5 Whys',resFmea:'FMEA — تقييم المخاطر'},en:{del:'Remove row',item:'Item',count:'Count',add:'Add row',example:'Restore example',verdict:function(n,tot,share,val){return'The top '+n+' of '+tot+' items ('+share+'% of items) account for '+val+'% of the problem.';},nothing:'Enter at least one item with a count above zero.',chartAria:'Pareto chart: bars for counts and a cumulative line',ring:{a:'Availability',p:'Performance',q:'Quality',o:'OEE'},loss:{good:'fully productive',availability:'downtime',performance:'speed loss',quality:'quality loss'},lossHead:'How planned time is spent',cap:'Performance uses the ideal cycle time and is capped at 100%.',start:'Start',next:'Next',why:'Why?',problem:'The problem',summary:'Probable root cause',make:'Build summary',copy:'Copy',copied:'Copied',needMore:'Answer at least one why before the summary.',band:{high:'High',medium:'Medium',low:'Low'},fmeaHead:['#','Failure mode','S','O','D','RPN'],fmeaMode:'Failure mode',sev:'Severity',occ:'Occurrence',det:'Detection',fmeaSum:function(n,high,max,label){return n+' items scored, '+high+' in the high band (RPN 200+). Highest: '+max+' — '+label+'.';},fmeaEmpty:'Enter at least one failure mode.',fmeaNote:'The 200 and 100 bands are a common way to sort, not a rule: set them to your own criteria.',resPareto:'Pareto — ranked items',resOee:'OEE — availability x performance x quality',resWhys:'5 Whys',resFmea:'FMEA — risk assessment'}};function t(){return L[document.documentElement.lang==='en'?'en':'ar'];}
function isEn(){return document.documentElement.lang==='en';}
function fmt(v,d){var dd=d===undefined?1:d;return C.round(v,dd).toFixed(dd);}
function el(sel,root){return(root||document).querySelector(sel);}
function els(sel,root){return[].slice.call((root||document).querySelectorAll(sel));}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function setResult(node,text){var card=node&&node.closest?node.closest('.lab__tool'):null;if(card)card.setAttribute('data-result',text);}
var PARETO_DEFAULT=[['عيوب تعبئة','Packaging defects',42],['تسريب في العبوة','Leaking packs',26],['وزن غير مطابق','Out-of-spec weight',14],['شكاوى عملاء','Customer complaints',9],['تأخر معايرة','Late calibration',5]];function paretoRows(){return els('[data-pareto-rows] .prow');}
function paretoRow(label,value){var w=document.createElement('div');w.className='prow';w.innerHTML='<input class="inp" type="text" value="" aria-label="'+t().item+'">'+
'<input class="inp inp--num" type="number" min="0" step="1" inputmode="numeric" value="" aria-label="'+t().count+'">'+
'<button class="prow__del" type="button" aria-label="'+t().del+'">×</button>';var name=w.querySelector('input[type=text]');name.value=label||'';w.querySelector('input[type=number]').value=(value===undefined?'':value);return w;}
function fillParetoExample(){var box=el('[data-pareto-rows]');if(!box)return;box.innerHTML='';PARETO_DEFAULT.forEach(function(r){box.appendChild(paretoRow(isEn()?r[1]:r[0],r[2]));});}
function readPareto(){return paretoRows().map(function(r){var name=(r.querySelector('input[type=text]').value||'').trim();var value=r.querySelector('input[type=number]').value;if(!name&&!String(value).trim())return null;return{label:name||'—',value:value};}).filter(Boolean);}
function renderPareto(){var host=el('[data-pareto-chart]');var verdict=el('[data-pareto-verdict]');if(!host)return;var data=C.pareto(readPareto());if(!data.items.length){host.innerHTML='<p class="lab__empty">'+t().nothing+'</p>';if(verdict)verdict.textContent='';setResult(host,'');return;}
var W=340,H=190,padL=8,padR=30,padT=14,padB=34;var plotW=W-padL-padR,plotH=H-padT-padB;var n=data.items.length;var slot=plotW/n;var barW=Math.max(6,slot*0.58);var maxVal=data.items[0].value||1;var bars='',labels='',line='',dots='';data.items.forEach(function(it,i){var h=(it.value/maxVal)*plotH;var x=padL+i*slot+(slot-barW)/2;var y=padT+plotH-h;var vital=i<data.vitalCount;bars+='<rect class="pbar'+(vital?' pbar--vital':'')+'" x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+
'" width="'+barW.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="3"><title>'+esc(it.label)+' — '+
C.round(it.value,0)+' ('+fmt(it.share*100,0)+'%)</title></rect>';if(n<=8){labels+='<text class="plab" x="'+(padL+i*slot+slot/2).toFixed(1)+'" y="'+(H-padB+14)+
'" text-anchor="middle">'+(i+1)+'</text>';}
var cx=padL+i*slot+slot/2;var cy=padT+plotH-it.cum*plotH;line+=(i?'L':'M')+cx.toFixed(1)+' '+cy.toFixed(1)+' ';dots+='<circle class="pdot" cx="'+cx.toFixed(1)+'" cy="'+cy.toFixed(1)+'" r="2.8"></circle>';});var y80=padT+plotH-0.8*plotH;host.innerHTML='<svg class="pareto__svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+t().chartAria+'">'+
'<line class="paxis" x1="'+padL+'" y1="'+(padT+plotH)+'" x2="'+(W-padR)+'" y2="'+(padT+plotH)+'"></line>'+
'<line class="p80" x1="'+padL+'" y1="'+y80+'" x2="'+(W-padR)+'" y2="'+y80+'"></line>'+
'<text class="p80lab" x="'+(W-padR+3)+'" y="'+(y80+3.5)+'">80%</text>'+
bars+'<path class="pline" d="'+line+'"></path>'+dots+labels+'</svg>';var line1=t().verdict(data.vitalCount,data.items.length,fmt(data.vitalShare*100,0),fmt(data.vitalValueShare*100,0));if(verdict){verdict.innerHTML='<span class="lab__verdict-num">'+data.vitalCount+'/'+data.items.length+'</span> '+line1;}
var text=t().resPareto+'\n';data.items.forEach(function(it,i){text+=(i+1)+'. '+it.label+' — '+C.round(it.value,0)+' ('+fmt(it.share*100,1)+
'% · '+(isEn()?'cumulative':'تراكمي')+' '+fmt(it.cum*100,1)+'%)\n';});text+=(isEn()?'Total: ':'الإجمالي: ')+C.round(data.total,0)+'\n'+line1;setResult(host,text);}
function ring(label,value,color){var r=26,c=2*Math.PI*r,off=c*(1-Math.min(1,Math.max(0,value)));return'<div class="ring"><svg viewBox="0 0 64 64" aria-hidden="true">'+
'<circle class="ring__bg" cx="32" cy="32" r="'+r+'"></circle>'+
'<circle class="ring__fg" cx="32" cy="32" r="'+r+'" stroke="'+color+
'" stroke-dasharray="'+c.toFixed(1)+'" stroke-dashoffset="'+off.toFixed(1)+'"></circle></svg>'+
'<span class="ring__val">'+fmt(value*100,1)+'<small>%</small></span>'+
'<span class="ring__lab">'+label+'</span></div>';}
function renderOee(){var out=el('[data-oee-out]');if(!out)return;var g=function(sel){var e=el(sel);return e?e.value:'';};var r=C.oee({planned:g('[data-oee="planned"]'),downtime:g('[data-oee="downtime"]'),cycle:g('[data-oee="cycle"]'),total:g('[data-oee="total"]'),good:g('[data-oee="good"]')});var lab=t().ring,lc=t().loss;var total=r.planned||1;var seg=function(v,cls,name){var w=Math.max(0,(v/total)*100);return w<=0?'':'<span class="loss__seg '+cls+'" style="width:'+w.toFixed(2)+'%" title="'+
esc(name)+' · '+fmt(v,1)+'">'+(w>12?'<i>'+esc(name)+'</i>':'')+'</span>';};out.innerHTML='<div class="rings">'+
ring(lab.a,r.availability,'#11ABFC')+ring(lab.p,r.performance,'#63CBFF')+
ring(lab.q,r.quality,'#31D0AA')+ring(lab.o,r.oee,'#F5B841')+'</div>'+
'<div class="oee__val"><span class="oee__num">'+fmt(r.oee*100,1)+'</span><span class="oee__pct">%</span>'+
'<span class="oee__eq mono">A × P × Q</span></div>'+
'<div class="loss"><div class="loss__head"><span>'+t().lossHead+'</span>'+
'<span class="mono">'+fmt(r.planned,0)+' min</span></div>'+
'<div class="loss__bar">'+
seg(r.loss.good,'loss__seg--good',lc.good)+seg(r.loss.availability,'loss__seg--a',lc.availability)+
seg(r.loss.performance,'loss__seg--p',lc.performance)+seg(r.loss.quality,'loss__seg--q',lc.quality)+
'</div><div class="loss__legend">'+
'<span><i class="k k--good"></i>'+lc.good+' <b class="mono">'+fmt(r.loss.good,0)+'</b></span>'+
'<span><i class="k k--a"></i>'+lc.availability+' <b class="mono">'+fmt(r.loss.availability,0)+'</b></span>'+
'<span><i class="k k--p"></i>'+lc.performance+' <b class="mono">'+fmt(r.loss.performance,0)+'</b></span>'+
'<span><i class="k k--q"></i>'+lc.quality+' <b class="mono">'+fmt(r.loss.quality,0)+'</b></span>'+
'</div>'+(r.capped?'<p class="small lab__note">'+t().cap+'</p>':'')+'</div>';var text=t().resOee+'\n'+
(isEn()?'Planned':'مخطط')+': '+fmt(r.planned,0)+' min · '+(isEn()?'Downtime':'توقف')+': '+fmt(r.downtime,0)+' min\n'+
'A = '+fmt(r.availability*100,1)+'% · P = '+fmt(r.performance*100,1)+'% · Q = '+fmt(r.quality*100,1)+'%\n'+
'OEE = '+fmt(r.oee*100,1)+'%\n'+
(isEn()?'Losses (min): productive ':'الخسائر (دقيقة): منتج ')+fmt(r.loss.good,0)+
', '+(isEn()?'downtime ':'توقف ')+fmt(r.loss.availability,0)+
', '+(isEn()?'speed ':'سرعة ')+fmt(r.loss.performance,0)+
', '+(isEn()?'quality ':'جودة ')+fmt(r.loss.quality,0);setResult(out,text);}
var whyState={step:0,open:false,fresh:false};function renderWhys(){var host=el('[data-whys-flow]');if(!host)return;var tr=t();var problem=(el('[data-why-problem]')||{}).value||'';var answers=els('[data-why-answer]').map(function(i){return i.value;});if(!whyState.open){host.innerHTML='<button class="btn btn--sm" type="button" data-why-start>'+tr.start+'</button>';return;}
var html='';for(var i=0;i<=whyState.step&&i<5;i++){html+='<div class="why"><label class="why__lab"><span class="why__n mono">'+(i+1)+'</span>'+tr.why+
'<span class="why__prev">'+esc(i===0?(problem||'—'):(answers[i-1]||'—'))+'</span></label>'+
'<input class="inp" type="text" data-why-answer value="'+esc(answers[i]||'')+'" aria-label="'+tr.why+' '+(i+1)+'"></div>';}
html+='<div class="why__actions">'+
(whyState.step<4?'<button class="btn btn--ghost btn--sm" type="button" data-why-next>'+tr.next+'</button>':'')+
'<button class="btn btn--sm" type="button" data-why-summary>'+tr.make+'</button>'+
'<button class="btn btn--ghost btn--sm" type="button" data-why-reset aria-label="'+tr.start+'">↺</button></div>'+
'<div class="why__out" data-why-out></div>';host.innerHTML=html;if(whyState.fresh){var last=els('[data-why-answer]').pop();if(last)last.focus();whyState.fresh=false;}}
function whysSummary(){var tr=t();var problem=(el('[data-why-problem]')||{}).value||'';var answers=els('[data-why-answer]').map(function(i){return i.value.trim();}).filter(Boolean);var out=el('[data-why-out]');if(!out)return;if(!answers.length){out.innerHTML='<p class="small lab__note">'+tr.needMore+'</p>';return;}
var lines=[tr.problem+': '+(problem||'—')];answers.forEach(function(a,i){lines.push((i+1)+'. '+tr.why+' '+a);});lines.push(tr.summary+': '+answers[answers.length-1]);out.innerHTML='<div class="why__sum"><ol class="why__list">'+lines.map(function(l){return'<li>'+esc(l)+'</li>';}).join('')+'</ol><button class="btn btn--ghost btn--sm" type="button" data-why-copy>'+tr.copy+'</button></div>';out.setAttribute('data-copy-text',lines.join('\n'));setResult(out,tr.resWhys+'\n'+lines.join('\n'));}
var FMEA_DEFAULT=[['تسريب عبوة بعد اللحام','Leaking pack after sealing',8,5,3],['حرارة تخزين أعلى من الحد','Storage temperature above limit',7,6,5],['شظية معدن في المنتج','Metal fragment in product',10,2,8],['ملصق بباركود غلط','Wrong barcode label',9,7,4]];function fmeaRows(){return els('[data-fmea-rows] .frow');}
function fmeaRow(label,s,o,d){var w=document.createElement('div');w.className='frow';w.innerHTML='<input class="inp" type="text" data-f-name aria-label="'+t().fmeaMode+'">'+
'<input class="inp inp--num" type="number" min="1" max="10" step="1" inputmode="numeric" data-f-s aria-label="'+t().sev+'">'+
'<input class="inp inp--num" type="number" min="1" max="10" step="1" inputmode="numeric" data-f-o aria-label="'+t().occ+'">'+
'<input class="inp inp--num" type="number" min="1" max="10" step="1" inputmode="numeric" data-f-d aria-label="'+t().det+'">'+
'<span class="frow__rpn mono" data-f-rpn>—</span>'+
'<button class="prow__del" type="button" data-f-del aria-label="'+t().del+'">×</button>';w.querySelector('[data-f-name]').value=label||'';w.querySelector('[data-f-s]').value=(s===undefined?1:s);w.querySelector('[data-f-o]').value=(o===undefined?1:o);w.querySelector('[data-f-d]').value=(d===undefined?1:d);return w;}
function fillFmeaExample(){var box=el('[data-fmea-rows]');if(!box)return;box.innerHTML='';FMEA_DEFAULT.forEach(function(r){box.appendChild(fmeaRow(isEn()?r[1]:r[0],r[2],r[3],r[4]));});}
function readFmea(){return fmeaRows().map(function(r){return{label:(r.querySelector('[data-f-name]').value||'').trim(),s:r.querySelector('[data-f-s]').value,o:r.querySelector('[data-f-o]').value,d:r.querySelector('[data-f-d]').value};});}
function renderFmea(){var out=el('[data-fmea-out]');if(!out)return;var data=C.fmea(readFmea());fmeaRows().forEach(function(r){var s=Math.min(10,Math.max(1,C.num(r.querySelector('[data-f-s]').value)||1));var o=Math.min(10,Math.max(1,C.num(r.querySelector('[data-f-o]').value)||1));var d=Math.min(10,Math.max(1,C.num(r.querySelector('[data-f-d]').value)||1));var cell=r.querySelector('[data-f-rpn]');cell.textContent=s*o*d;cell.className='frow__rpn mono '+(s*o*d>=200?'is-high':s*o*d>=100?'is-medium':'is-low');});if(!data.count){out.innerHTML='<p class="lab__empty">'+t().fmeaEmpty+'</p>';setResult(out,'');return;}
var bandName=t().band;out.innerHTML='<div class="table-wrap fmea__wrap"><table class="mini-table fmea__table"><thead><tr>'+
t().fmeaHead.map(function(h){return'<th>'+esc(h)+'</th>';}).join('')+
'</tr></thead><tbody>'+data.items.map(function(r){return'<tr class="is-'+r.band+'"><td class="mono">'+r.rank+'</td><td>'+esc(r.label)+'</td>'+
'<td class="mono">'+r.s+'</td><td class="mono">'+r.o+'</td><td class="mono">'+r.d+'</td>'+
'<td class="mono fmea__rpn">'+r.rpn+'<small>'+bandName[r.band]+'</small></td></tr>';}).join('')+'</tbody></table></div>'+
'<p class="fmea__sum">'+t().fmeaSum(data.count,data.high,data.max,esc(data.items[0].label))+'</p>'+
'<p class="small lab__note">'+t().fmeaNote+'</p>';var text=t().resFmea+'\n';data.items.forEach(function(r){text+=r.rank+'. '+r.label+' — S'+r.s+' O'+r.o+' D'+r.d+' = '+r.rpn+' ('+bandName[r.band]+')\n';});text+=t().fmeaSum(data.count,data.high,data.max,data.items[0].label);setResult(out,text);}
function copyText(text,btn,after){var done=function(){if(btn){var old=btn.textContent;btn.textContent=after;setTimeout(function(){btn.textContent=old;},1600);}};if(!text)return;if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(done,function(){});}else{var ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.left='-9999px';document.body.appendChild(ta);ta.select();try{document.execCommand('copy');done();}catch(e){}
ta.remove();}}
function printCard(card){if(!card)return;var title=(card.querySelector('.lab__title')||{}).textContent||'';var text=card.getAttribute('data-result')||'';if(!text)return;var dir=document.documentElement.dir||'rtl';var doc='<!doctype html><html dir="'+dir+'" lang="'+(document.documentElement.lang||'ar')+'"><head>'+
'<meta charset="utf-8"><title>'+esc(title)+'</title><style>'+
'body{font-family:"Tajawal","Segoe UI",system-ui,sans-serif;color:#0B1B2B;margin:28px;line-height:1.7}'+
'h1{font-size:19px;margin:0 0 4px}p.meta{color:#5A7186;font-size:12px;margin:0 0 18px}'+
'pre{white-space:pre-wrap;font-size:13.5px;font-family:inherit;border:1px solid #CBD8E4;border-radius:10px;padding:14px}'+
'footer{margin-top:16px;font-size:11.5px;color:#5A7186}'+
'</style></head><body><h1>'+esc(title)+'</h1>'+
'<p class="meta">'+esc(document.title.split('|')[0].trim())+'</p>'+
'<pre>'+esc(text)+'</pre><footer>hamadaahmed.com</footer></body></html>';var frame=document.createElement('iframe');frame.setAttribute('aria-hidden','true');frame.style.cssText='position:fixed;right:-9999px;bottom:0;width:820px;height:600px;border:0';document.body.appendChild(frame);var d=frame.contentWindow.document;d.open();d.write(doc);d.close();setTimeout(function(){try{frame.contentWindow.focus();frame.contentWindow.print();}catch(e){}
setTimeout(function(){frame.remove();},1200);},120);}
function bind(){var pBox=el('[data-pareto-rows]');if(pBox&&!pBox.getAttribute('data-bound')){pBox.setAttribute('data-bound','1');if(!paretoRows().length)fillParetoExample();pBox.addEventListener('input',function(){pBox.setAttribute('data-dirty','1');renderPareto();});pBox.addEventListener('click',function(e){if(e.target.closest('.prow__del')){e.target.closest('.prow').remove();renderPareto();}});var add=el('[data-pareto-add]');if(add)add.addEventListener('click',function(){pBox.appendChild(paretoRow('',''));renderPareto();var rows=paretoRows();if(rows.length)rows[rows.length-1].querySelector('input[type=text]').focus();});var ex=el('[data-pareto-reset]');if(ex)ex.addEventListener('click',function(){fillParetoExample();renderPareto();});renderPareto();}
var oeeInputs=els('[data-oee]');if(oeeInputs.length&&!oeeInputs[0].getAttribute('data-bound')){oeeInputs.forEach(function(i){i.setAttribute('data-bound','1');i.addEventListener('input',renderOee);});renderOee();}
var fBox=el('[data-fmea-rows]');if(fBox&&!fBox.getAttribute('data-bound')){fBox.setAttribute('data-bound','1');if(!fmeaRows().length)fillFmeaExample();fBox.addEventListener('input',function(){fBox.setAttribute('data-dirty','1');renderFmea();});fBox.addEventListener('click',function(e){if(e.target.closest('[data-f-del]')){e.target.closest('.frow').remove();renderFmea();}});var fAdd=el('[data-fmea-add]');if(fAdd)fAdd.addEventListener('click',function(){fBox.appendChild(fmeaRow('',1,1,1));renderFmea();var rows=fmeaRows();if(rows.length)rows[rows.length-1].querySelector('[data-f-name]').focus();});var fEx=el('[data-fmea-reset]');if(fEx)fEx.addEventListener('click',function(){fillFmeaExample();renderFmea();});renderFmea();}
var whysHost=el('[data-whys-host]');if(whysHost&&!whysHost.getAttribute('data-bound')){whysHost.setAttribute('data-bound','1');renderWhys();whysHost.addEventListener('click',function(e){if(e.target.closest('[data-why-start]')){whyState.open=true;whyState.step=0;renderWhys();return;}
if(e.target.closest('[data-why-next]')){var cur=els('[data-why-answer]').pop();if(cur&&!cur.value.trim()){cur.classList.add('is-bad');cur.focus();return;}
whyState.step=Math.min(4,whyState.step+1);whyState.fresh=true;renderWhys();return;}
if(e.target.closest('[data-why-summary]')){whysSummary();return;}
if(e.target.closest('[data-why-reset]')){whyState={step:0,open:false,fresh:false};renderWhys();return;}
if(e.target.closest('[data-why-copy]')){var box=el('[data-why-out]');copyText(box?box.getAttribute('data-copy-text')||'':'',e.target.closest('[data-why-copy]'),t().copied);}});}
document.addEventListener('click',function(e){var cp=e.target.closest('[data-copy]');if(cp){var card=cp.closest('.lab__tool');copyText(card?card.getAttribute('data-result')||'':'',cp,t().copied);return;}
var pr=e.target.closest('[data-print]');if(pr)printCard(pr.closest('.lab__tool'));});}
document.addEventListener('langchange',function(){var pBox=el('[data-pareto-rows]');if(pBox&&!pBox.getAttribute('data-dirty'))fillParetoExample();renderPareto();renderOee();var fBox=el('[data-fmea-rows]');if(fBox){if(!fBox.getAttribute('data-dirty'))fillFmeaExample();renderFmea();}
var saved=els('[data-why-answer]').map(function(i){return i.value;});if(whyState.open){renderWhys();els('[data-why-answer]').forEach(function(inp,i){if(saved[i])inp.value=saved[i];});}});if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind();})();