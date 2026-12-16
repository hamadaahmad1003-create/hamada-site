(function(root){'use strict';var A4={wmm:210,hmm:297,px:794,hpx:1123};var CONTACT={nameAr:'حمادة أحمد محمد عبدالرحيم',nameEn:'Hamada Ahmed Mohamed Abdelrahim',roleAr:'استشاري إدارة الجودة وسلامة الغذاء',roleEn:'Quality management and food safety consultant',phone:'+20 111 363 6219',email:'hamada.wta@gmail.com',site:'hamadaahmad1003-create.github.io/hamada-site'};var LOGO='<svg viewBox="0 0 64 64" width="30" height="30" aria-hidden="true">'+
'<rect width="64" height="64" rx="14" fill="#06111F"/>'+
'<rect x="6" y="6" width="52" height="52" rx="10" fill="none" stroke="#11ABFC" stroke-width="2" opacity=".55"/>'+
'<path d="M20 18v28M44 18v28M20 32h24" stroke="#11ABFC" stroke-width="5" stroke-linecap="round"/>'+
'<circle cx="44" cy="46" r="4" fill="#11ABFC"/></svg>';var AR_D=['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];function arDigits(s){return String(s===undefined||s===null?'':s);}
function el(tag,cls,html){var e=document.createElement(tag);if(cls)e.className=cls;if(html!==undefined)e.innerHTML=html;return e;}
var MONTHS_AR=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];var MONTHS_EN=['January','February','March','April','May','June','July','August','September','October','November','December'];function today(lang){var d=new Date();if(lang==='en')return d.getDate()+' '+MONTHS_EN[d.getMonth()]+' '+d.getFullYear();return arDigits(d.getDate())+' '+MONTHS_AR[d.getMonth()]+' '+d.getFullYear();}
function table(rows,head,widths){var cols=head?head.length:rows.reduce(function(m,r){return Math.max(m,r.length);},2);var multi=!!head||cols>2;var wrap=el('div','rp__tw'+(multi?' rp__tw--multi':''));var dense=!multi&&rows.length>9;var t=el('table','rp__table'+(multi?' rp__table--multi':'')+(dense?' rp__table--dense':''));if(multi&&widths&&widths.length){var cg=el('colgroup');for(var w=0;w<cols;w++){var co=el('col');co.style.width=(widths[w]||Math.round(100/cols))+'%';cg.appendChild(co);}
t.appendChild(cg);}
if(multi&&head){var thead=el('thead');var htr=el('tr');head.forEach(function(h){htr.appendChild(el('th',null,h));});thead.appendChild(htr);t.appendChild(thead);}
var tbody=el('tbody');rows.forEach(function(r){var tr=el('tr');for(var i=0;i<cols;i++){var v=r[i]===undefined||r[i]===null?'':r[i];var cell=(!head&&i===0)?el('th',null,v):el('td',null,v);if(/[\u2192\u2190\u2194]/.test(String(v)))cell.innerHTML='<span dir="ltr">'+v+'</span>';tr.appendChild(cell);}
tbody.appendChild(tr);});t.appendChild(tbody);wrap.appendChild(t);return wrap;}
function barsChart(spec,chart){var en=spec.lang==='en';var box=el('div','rp__chart');box.appendChild(el('h3','rp__chart-h',chart.title));var max=chart.total||chart.items.reduce(function(m,it){return Math.max(m,it.value);},0)||1;var keyVal=chart.items.reduce(function(m,it){return Math.max(m,it.value);},-1);var keyDone=false;chart.items.forEach(function(it){var denom=(it.total&&it.total>0)?it.total:max;var w=Math.round(it.value/denom*1000)/10;var isKey=!keyDone&&it.value===keyVal&&chart.items.length>1;if(isKey)keyDone=true;var row=el('div','rp__bar'+(isKey?' rp__bar--key':''));row.innerHTML='<span class="rp__bar-l">'+it.label+'</span>'+
'<span class="rp__bar-track"><i class="rp__bar-fill rp__bar-fill--'+it.key+'" style="width:'+w+'%"></i></span>'+
'<span class="rp__bar-v" dir="ltr">'+it.valueText+'</span>'+
'<span class="rp__bar-p" dir="ltr">'+it.pctText+'</span>';box.appendChild(row);});if(chart.note)box.appendChild(el('p','rp__chart-note',chart.note));return box;}
function splitChart(spec,chart){var box=el('div','rp__chart');box.appendChild(el('h3','rp__chart-h',chart.title));var a=Math.round(chart.investPct*10)/10;var b=Math.round((100-chart.investPct)*10)/10;var line=el('div','rp__split');line.innerHTML='<span class="rp__split-a" style="width:'+a+'%"></span><span class="rp__split-b" style="width:'+b+'%"></span>';box.appendChild(line);var leg=el('div','rp__legend');leg.innerHTML='<span><i class="dot dot--a"></i>'+chart.investLabel+' — <b dir="ltr">'+chart.investValue+'</b> <span dir="ltr">('+a+'%)</span></span>'+
'<span><i class="dot dot--b"></i>'+chart.failureLabel+' — <b dir="ltr">'+chart.failureValue+'</b> <span dir="ltr">('+b+'%)</span></span>';box.appendChild(leg);return box;}
function curveChart(spec,chart){var box=el('div','rp__chart');box.appendChild(el('h3','rp__chart-h',chart.title));var pts=(chart.points||[]).slice();if(pts.length<2)return box;var W=700,H=150,padL=8,padR=8,padT=12,padB=18;var max=Math.max.apply(null,pts.concat([1]));var min=Math.min.apply(null,pts.concat([0]));var iw=W-padL-padR,ih=H-padT-padB;function X(i){return padL+i/(pts.length-1)*iw;}
function Y(v){return padT+(max-v)/(max-min||1)*ih;}
var d=pts.map(function(v,i){return(i?'L':'M')+Math.round(X(i)*10)/10+' '+Math.round(Y(v)*10)/10;}).join(' ');var zero=Y(0);var area=d+' L'+Math.round(X(pts.length-1)*10)/10+' '+Math.round(zero*10)/10+
' L'+Math.round(X(0)*10)/10+' '+Math.round(zero*10)/10+' Z';var svg='<svg viewBox="0 0 '+W+' '+H+'" width="100%" height="'+H+'" preserveAspectRatio="none" style="display:block">'+
'<line x1="'+padL+'" y1="'+Math.round(zero*10)/10+'" x2="'+(W-padR)+'" y2="'+Math.round(zero*10)/10+'" stroke="#D5DDE4" stroke-width="1" stroke-dasharray="4 3"/>'+
'<path d="'+d+'" fill="none" stroke="#11ABFC" stroke-width="1.5" stroke-linejoin="round"/>'+
(function(){var be=chart.breakeven;if(be===null||be===undefined||be<0||be>pts.length-1)return'';var bx=Math.round(X(be)*10)/10;return'<line x1="'+bx+'" y1="'+padT+'" x2="'+bx+'" y2="'+(H-padB)+'" stroke="#0B2239" stroke-width="1" stroke-dasharray="2 3"/>'+
'<circle cx="'+bx+'" cy="'+(Math.round(zero*10)/10)+'" r="3" fill="#0B2239"/>'+
'<text x="'+bx+'" y="'+(H-4)+'" font-size="9" font-weight="700" fill="#0B2239" text-anchor="middle">'+be+'</text>';})()+
(function(){var out='',last=pts.length-1;[0,Math.round(last/2),last].forEach(function(i){out+='<text x="'+Math.round(X(i)*10)/10+'" y="'+(H-4)+'" font-size="9" fill="#8A98A4" text-anchor="middle">'+i+'</text>';});return out;})()+'</svg>';var wrap=el('div','rp__curve');wrap.innerHTML=svg;box.appendChild(wrap);var be=chart.breakeven;var leg=el('div','rp__legend');leg.innerHTML='<span>'+(spec.lang==='en'?'First positive month: ':'أول شهر رصيد موجب: ')+
'<b dir="ltr">'+(be===null||be===undefined?'—':be)+'</b></span>'+
'<span>'+(spec.lang==='en'?'Last value: ':'آخر قيمة: ')+'<b dir="ltr">'+
Math.round(pts[pts.length-1]).toLocaleString('en-US')+'</b></span>';box.appendChild(leg);return box;}
function oneChart(spec,c){return c.type==='split'?splitChart(spec,c):(c.type==='curve'?curveChart(spec,c):barsChart(spec,c));}
function chartsBlock(spec){var wrap=el('div','rp__charts');(spec.charts||[]).forEach(function(c){wrap.appendChild(oneChart(spec,c));});return wrap;}
function execBlock(spec){var en=spec.lang==='en';var box=el('div','rp__exec');box.appendChild(el('h3','rp__exec-h',en?'Executive summary':'الخلاصة التنفيذية'));var tiles=el('div','rp__exec-tiles');(spec.exec||[]).forEach(function(t){tiles.appendChild(el('div','rp__exec-tile'+(t.main?' is-main':''),'<span>'+t.label+'</span><b>'+t.value+'</b>'+(t.note?'<i>'+t.note+'</i>':'')));});box.appendChild(tiles);if(spec.verdict)box.appendChild(el('p','rp__exec-verdict',spec.verdict));return box;}
function recsBlock(spec){var en=spec.lang==='en';var box=el('div','rp__recs');box.appendChild(el('h3','rp__recs-h',en?'Recommendations, in order':'التوصيات بالترتيب'));var ol=el('ol','rp__recs-list');(spec.recommendations||[]).forEach(function(r,i){ol.appendChild(el('li',null,'<b>'+(i<9?'0':'')+(i+1)+'</b>'+r));});box.appendChild(ol);return box;}
function approvalBlock(spec){var en=spec.lang==='en';var box=el('div','rp__approval');box.innerHTML='<h3 class="rp__approval-h">'+(en?'Sign-off':'الاعتماد')+'</h3>'+
'<div class="rp__approval-grid">'+
'<div><span>'+(en?'Prepared by':'أُعد بواسطة')+'</span><b>'+(en?CONTACT.nameEn:CONTACT.nameAr)+'</b>'+
'<i>'+(en?CONTACT.roleEn:CONTACT.roleAr)+'</i></div>'+
'<div><span>'+(en?'Date':'التاريخ')+'</span><b>'+today(spec.lang)+'</b></div>'+
'<div class="rp__sign"><span>'+(en?'Signature':'التوقيع')+'</span><b>&nbsp;</b></div>'+
'</div>';return box;}
function sections(spec){var en=spec.lang==='en';var out=[];var n=0;function add(title,node){n++;var s=el('section','rp__sec');s.appendChild(el('div','rp__kicker',(en?'Section ':'القسم ')+(n<10?'0'+arDigits(n):arDigits(n))));s.appendChild(el('h2','rp__h2','<span>'+title+'</span>'));s.appendChild(node);out.push(s);}
function addTable(title,rows,head,widths,note){var longest=0;rows.forEach(function(r){r.forEach(function(c){var t=String(c===null||c===undefined?'':c);if(t.length>longest)longest=t.length;});});var size=(longest<=40&&rows.length<=20)?rows.length:9;var chunks=[];for(var i=0;i<rows.length;i+=size)chunks.push(rows.slice(i,i+size));if(!chunks.length)chunks.push([]);n++;var first=el('section','rp__sec');first.appendChild(el('div','rp__kicker',(en?'Section ':'القسم ')+(n<10?'0'+arDigits(n):arDigits(n))));first.appendChild(el('h2','rp__h2','<span>'+title+'</span>'));first.appendChild(table(chunks[0],head,widths));if(arguments[4])first.appendChild(el('p','rp__tnote',arguments[4]));out.push(first);for(var c=1;c<chunks.length;c++){var cont=el('section','rp__sec rp__sec--cont');cont.appendChild(table(chunks[c],head,widths));out.push(cont);}}
(spec.sections||[]).forEach(function(s){addTable(s.title,s.rows,s.head,s.widths,s.note);});if(spec.results&&spec.results.length)addTable(spec.resultsTitle||(en?'Results':'النتائج'),spec.results);if(spec.diagnosis&&spec.diagnosis.length){var ol=el('ol','rp__list');spec.diagnosis.forEach(function(x){ol.appendChild(el('li',null,'<b>—</b>'+x));});add(spec.diagnosisTitle||(en?'The written reading':'التشخيص المكتوب'),ol);}
if(spec.warnings&&spec.warnings.length){var ul=el('ul','rp__warn');spec.warnings.forEach(function(x){ul.appendChild(el('li',null,x));});add(spec.warningsTitle||(en?'Warnings that applied':'التحذيرات اللي ظهرت'),ul);}
if(spec.charts&&spec.charts.length){n++;var ch=el('section','rp__sec');ch.appendChild(el('div','rp__kicker',(en?'Section ':'القسم ')+(n<10?'0'+arDigits(n):arDigits(n))));ch.appendChild(el('h2','rp__h2','<span>'+(spec.chartsTitle||(en?'Charts':'الرسوم'))+'</span>'));var cw=el('div','rp__charts');cw.appendChild(oneChart(spec,spec.charts[0]));ch.appendChild(cw);out.push(ch);for(var ci=1;ci<spec.charts.length;ci++){var c2=el('section','rp__sec rp__sec--cont');var cw2=el('div','rp__charts');cw2.appendChild(oneChart(spec,spec.charts[ci]));c2.appendChild(cw2);out.push(c2);}}
if(spec.recommendations&&spec.recommendations.length){var rb=recsBlock(spec);out.push(rb);}
if(spec.method&&spec.method.length){var ml=el('ul','rp__method');spec.method.forEach(function(x){ml.appendChild(el('li',null,x));});add(en?'Method and limits':'المنهجية والحدود',ml);}
if(spec.note)out.push(el('p','rp__note',spec.note));out.push(approvalBlock(spec));return out;}
function coverNode(spec){var en=spec.lang==='en';var p=el('div','rp__page rp__cover');p.setAttribute('dir',en?'ltr':'rtl');p.innerHTML='<div class="rp__cv-top">'+
'<div class="rp__cv-mark">EXCELLENCEOS<small>'+(en?'Tools lab — quality reports':'معمل الأدوات — تقارير الجودة')+'</small></div>'+
'<div class="rp__cv-date">'+today(spec.lang)+'</div>'+
'</div>'+
'<div class="rp__cv-mid">'+
'<div class="rp__cv-kick">'+(en?'REPORT':'تقرير')+'</div>'+
'<h1 class="rp__cv-title">'+spec.title+'</h1>'+
(spec.client?'<div class="rp__cv-client">'+(en?'Prepared for: ':'الجهة / المشروع: ')+spec.client+'</div>':'')+
'<div class="rp__cv-rule"></div>'+
(spec.subtitle?'<p class="rp__cv-sub">'+spec.subtitle+'</p>':'')+
'</div>'+
'<div class="rp__cv-foot">'+
'<div class="rp__cv-who">'+(en?CONTACT.nameEn:CONTACT.nameAr)+
'<span>'+(en?CONTACT.roleEn:CONTACT.roleAr)+'</span></div>'+
'<div class="rp__cv-contact"><span dir="ltr">'+CONTACT.phone+'</span><br>'+
'<span dir="ltr">'+CONTACT.email+'</span><br>'+
'<span dir="ltr">'+CONTACT.site+'</span></div>'+
'</div>';return p;}
function slimHead(spec){var h=el('header','rp__slim');h.innerHTML='<div class="rp__slim-brand"><b>EXCELLENCEOS</b></div>'+
'<div class="rp__slim-tool">'+spec.title+'</div>'+
'<div class="rp__slim-date">'+today(spec.lang)+'</div>';return h;}
function foot(spec,pageNo,total){var en=spec.lang==='en';var f=el('footer','rp__pagefoot');f.innerHTML='<div class="rp__f-name"><b>'+(en?CONTACT.nameEn:CONTACT.nameAr)+'</b>'+
'<span>'+(en?CONTACT.roleEn:CONTACT.roleAr)+'</span></div>'+
'<div class="rp__f-contact"><span dir="ltr">'+CONTACT.phone+' &nbsp;·&nbsp; '+CONTACT.email+' &nbsp;·&nbsp; '+CONTACT.site+'</span></div>'+
'<div class="rp__f-page"><span>'+(en?'Page':'صفحة')+'</span> <span dir="ltr">'+arDigits(pageNo)+' / '+arDigits(total)+'</span></div>';return f;}
function pageNode(spec,blocks,pageNo,total){var p=el('div','rp__page');if(pageNo===total)p.className='rp__page is-last';p.setAttribute('dir',spec.lang==='en'?'ltr':'rtl');p.appendChild(slimHead(spec));var body=el('div','rp__body');blocks.forEach(function(b){body.appendChild(b);});p.appendChild(body);p.appendChild(foot(spec,pageNo,total));return p;}
function paginate(spec,blocks){var probe=el('div','rp__page rp__probe');probe.setAttribute('dir',spec.lang==='en'?'ltr':'rtl');probe.appendChild(slimHead(spec));var body=el('div','rp__body');probe.appendChild(body);probe.appendChild(foot(spec,1,1));document.body.appendChild(probe);var avail=probe.clientHeight-probe.querySelector('.rp__slim').offsetHeight-
probe.querySelector('.rp__pagefoot').offsetHeight-20;var heights=blocks.map(function(b,i){body.appendChild(b);var h=b.offsetHeight+30;body.removeChild(b);if(b.offsetHeight+30>avail&&window.console)console.warn('REPORT: block '+i+' is taller than the page ('+h+' > '+avail+')');return h;});document.body.removeChild(probe);var pages=[],cur=[],used=0;blocks.forEach(function(b,i){var h=heights[i];if(cur.length&&used+h>avail){pages.push(cur);cur=[];used=0;}
cur.push(b);used+=h;});if(cur.length)pages.push(cur);return pages;}
function make(spec,filename){if(!root.htmlToImage||!root.jspdf)return Promise.reject(new Error('lib'));var host=el('div','rp-holder');document.body.appendChild(host);var blocks=sections(spec);if(spec.exec&&spec.exec.length)blocks.unshift(execBlock(spec));var pages=paginate(spec,blocks);var total=pages.length+1;var nodes=[coverNode(spec)].concat(pages.map(function(list,i){return pageNode(spec,list,i+2,total);}));nodes.forEach(function(n){host.appendChild(n);});var ready=(document.fonts&&document.fonts.ready)?document.fonts.ready:Promise.resolve();return ready.then(function(){var pdf=new root.jspdf.jsPDF({unit:'mm',format:'a4',orientation:'portrait'});if(pdf.setProperties){try{pdf.setProperties({title:spec.pdfTitle||spec.title||'ExcellenceOS report',author:CONTACT.nameAr,subject:spec.pdfSubject||spec.subtitle||'',creator:'ExcellenceOS — '+CONTACT.nameAr,keywords:(spec.toolAr||'')+', '+(spec.toolEn||'')+', '+CONTACT.site});}catch(e){}}
var chain=Promise.resolve();nodes.forEach(function(node,i){chain=chain.then(function(){return root.htmlToImage.toPng(node,{pixelRatio:3,backgroundColor:'#ffffff',width:A4.px,height:A4.hpx,fontEmbedCSS:root.HA_FONT_CSS||''}).then(function(dataUrl){if(i>0)pdf.addPage();pdf.addImage(dataUrl,'PNG',0,0,A4.wmm,A4.hmm,undefined,'FAST');});});});return chain.then(function(){pdf.save(filename||'report.pdf');host.remove();return total;});}).catch(function(e){host.remove();throw e;});}
root.Report={make:make,today:today,CONTACT:CONTACT,A4:A4,arDigits:arDigits,debug:{sections:sections,paginate:paginate,pageNode:pageNode}};document.addEventListener('click',function(ev){var b=ev.target.closest?ev.target.closest('[data-pdf]'):null;if(!b)return;ev.preventDefault();if(typeof root.haReport!=='function')return;var spec=root.haReport();if(!spec)return;var old=b.textContent;b.textContent=spec.lang==='en'?'Preparing the PDF…':'بيتجهز الملف…';b.disabled=true;make(spec,spec.filename).then(function(){b.textContent=old;b.disabled=false;}).catch(function(e){b.textContent=old;b.disabled=false;console.error(e);});});})(typeof window!=='undefined'?window:globalThis);