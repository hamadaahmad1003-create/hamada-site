(function(root){'use strict';function clean(list){return(list||[]).map(function(v){return typeof v==='number'?v:parseFloat(v);}).filter(function(v){return isFinite(v);});}
function sum(a){var s=0;for(var i=0;i<a.length;i++)s+=a[i];return s;}
function mean(a){return a.length?sum(a)/a.length:0;}
function variance(a,sample){var n=a.length;if(n<(sample?2:1))return 0;var m=mean(a),s=0;for(var i=0;i<n;i++){var d=a[i]-m;s+=d*d;}
return s/(sample?n-1:n);}
function sd(a,sample){return Math.sqrt(variance(a,sample));}
function percentile(sorted,p){var n=sorted.length;if(!n)return null;if(n===1)return sorted[0];var r=p*(n-1);var lo=Math.floor(r),hi=Math.ceil(r);if(lo===hi)return sorted[lo];return sorted[lo]+(sorted[hi]-sorted[lo])*(r-lo);}
function sig3(v){return v===null?null:Number(v.toPrecision(3));}
function percentRank(sorted,v){var n=sorted.length;if(n<2)return null;if(v<sorted[0]||v>sorted[n-1])return null;var i=-1;for(var k=0;k<n;k++){if(sorted[k]<v)i=k;else break;}
if(i<0)return 0;if(i>=n-1)return 1;var lo=sorted[i],hi=sorted[i+1];var frac=hi===lo?1:(v-lo)/(hi-lo);return sig3((i+frac)/(n-1));}
function median(sorted){return percentile(sorted,0.5);}
function mode(a){var map={},best=null,bestC=0;for(var i=0;i<a.length;i++){var k=a[i];map[k]=(map[k]||0)+1;if(map[k]>bestC){bestC=map[k];best=k;}}
return bestC>1?best:null;}
function skew(a){var n=a.length;if(n<3)return null;var m=mean(a),s=sd(a,true),acc=0;for(var i=0;i<n;i++)acc+=Math.pow((a[i]-m)/s,3);return(n/((n-1)*(n-2)))*acc;}
function kurt(a){var n=a.length;if(n<4)return null;var m=mean(a),s=sd(a,true),acc=0;for(var i=0;i<n;i++)acc+=Math.pow((a[i]-m)/s,4);return(n*(n+1)/((n-1)*(n-2)*(n-3)))*acc-
(3*(n-1)*(n-1))/((n-2)*(n-3));}
function erf(x){var s=x<0?-1:1;x=Math.abs(x);var t=1/(1+0.3275911*x);var y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-x*x);return s*y;}
function normCdf(z){return 0.5*(1+erf(z/Math.SQRT2));}
function analyze(list,k){var a=clean(list);var sorted=a.slice().sort(function(x,y){return x-y;});var n=a.length;var m=mean(a),sS=sd(a,true),sP=sd(a,false);var q1=percentile(sorted,0.25),q3=percentile(sorted,0.75);var kk=isFinite(k)&&k>0?k:1.5;var within=0;for(var i=0;i<n;i++){if(Math.abs(a[i]-m)<=kk*sS)within++;}
var pcts=[50,80,90].map(function(p){var val=percentile(sorted,p/100);return{p:p,value:val,rank:val===null?null:percentRank(sorted,val)};});return{n:n,sum:sum(a),mean:m,median:median(sorted),mode:mode(a),varSample:variance(a,true),varPop:variance(a,false),sdSample:sS,sdPop:sP,min:n?sorted[0]:null,max:n?sorted[n-1]:null,range:n?sorted[n-1]-sorted[0]:null,q1:q1,q3:q3,iqr:q1===null?null:q3-q1,skew:skew(a),kurt:kurt(a),percentiles:pcts,k:kk,within:within,withinShare:n?within/n:null,chebyshev:kk>=1?1-1/(kk*kk):null,empirical:1-2*normCdf(-kk),sorted:sorted};}
var api={analyze:analyze,percentile:percentile,percentRank:percentRank,normCdf:normCdf,clean:clean,sig3:sig3};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.StatsCore=api;})(typeof window!=='undefined'?window:globalThis);