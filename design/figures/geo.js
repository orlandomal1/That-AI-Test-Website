
/* ---------- FIG 15 GEO audit: one scan on a fictional business, every number illustrative ---------- */
(function(){
  var host=document.getElementById('geo-demo'); if(!host) return;
  var qsEl=document.getElementById('geo-qs'), engEl=document.getElementById('geo-engines'), num=document.getElementById('geo-num'), band=document.getElementById('geo-band'), arc=document.getElementById('geo-arc'), barsEl=document.getElementById('geo-bars'), leagueEl=document.getElementById('geo-league'), fixEl=document.getElementById('geo-fixes'), trendEl=document.getElementById('geo-trend'), replay=document.getElementById('geo-replay');
  /* everything below is fiction for a fictional garden centre; a real scan's score.json replaces it */
  var ENGINES=[{n:'ChatGPT',w:'80% of UK use'},{n:'Gemini',w:'10%'},{n:'Perplexity',w:'3%'},{n:'Google AI Overviews',w:'on search'}];
  var QS=[
    {q:'Which garden centres near Bath have a good café?',a:[{m:2,of:5,src:['tripadvisor','greenfield.co.uk','bathlive']},{m:0,src:['rhs.org.uk','reddit']},{m:1,of:4,src:['greenfield.co.uk','tripadvisor','google maps']},{m:3,of:3,src:['yell','bathlive']}]},
    {q:'Where can I buy a real Christmas tree in Somerset?',a:[{m:0,src:['bctga.co.uk','facebook']},{m:1,of:6,src:['greenfield.co.uk','bctga.co.uk']},{m:0,src:['reddit','somersetlive']},{m:2,of:4,src:['bctga.co.uk','google maps']}]},
    {q:'Is Greenfield Garden Centre open on Sundays?',a:[{m:1,of:1,src:['yell','facebook'],wrong:'says it closes at 4pm; the site says 5pm'},{m:1,of:1,src:['google maps'],wrong:'says 4pm'},{m:1,of:1,src:['greenfield.co.uk']},{m:1,of:1,src:['google business profile'],wrong:'says 4pm'}]},
    {q:'Who delivers compost and turf around Bath?',a:[{m:0,src:['bathstone.co.uk','checkatrade']},{m:0,src:['compostdirect','rolawn']},{m:2,of:5,src:['greenfield.co.uk','checkatrade']},{m:0,src:['rolawn','bathstone.co.uk']}]}
  ];
  var BARS=[['Visibility',19,40],['Authority',7,15],['Accuracy',9,15],['Sources',4,10],['Readiness',8,20]];
  var LEAGUE=[['Riverside Nurseries','71%'],['Bath Plant Barn','58%'],['Greenfield (you)','42%'],['Cleeve Garden Centre','33%']];
  var FIXES=['<b>Opening hours.</b> Three engines say 4pm; the site says 5pm in two places and 4pm in a third.','<b>Payments.</b> One engine says cash only; the card machine arrived in 2024 and no page says so.','<b>The café.</b> No engine mentions it; there is no café page to cite.'];
  var TREND=[['scan 1',31],['scan 2',47],['scan 3',null]];
  var FINAL=47, timers=[];
  function later(fn,ms){ if(reduced){ fn(); return; } timers.push(setTimeout(fn,ms)); }
  function clear(){ timers.forEach(clearTimeout); timers=[]; }
  function bandOf(s){ return s<20?'invisible':s<40?'marginal':s<60?'contested':s<80?'established':'dominant'; }
  function setScore(s){ num.textContent=String(Math.round(s)); band.textContent=s>=FINAL?bandOf(s)+' · 40 to 60':'scanning'; arc.style.strokeDashoffset=String(214-214*s/100); }
  function answerHTML(a){ var m=a.m?'<b class="yes">named '+['','1st','2nd','3rd'][a.m]+(a.of>1?' of '+a.of:'')+'</b>':'<b class="no">not mentioned</b>'; return '<div class="ans">'+m+(a.m?' in the answer':' · four others named')+'</div><div class="src">'+a.src.map(function(s){ return '<span'+(s==='greenfield.co.uk'?' class="own"':'')+'>'+s+'</span>'; }).join('')+'</div>'+(a.wrong?'<div class="wrong">'+a.wrong+'</div>':''); }
  function build(){
    qsEl.innerHTML=QS.map(function(x,i){ return '<li><span class="n">q0'+(i+1)+'</span><span>'+x.q+'</span></li>'; }).join('');
    engEl.innerHTML=ENGINES.map(function(e){ return '<div class="geng wait"><div class="eh"><span>'+e.n+'</span><small>'+e.w+'</small></div><div class="ans">waiting<span class="cur"></span></div></div>'; }).join('');
    barsEl.innerHTML=BARS.map(function(b){ return '<li><span>'+b[0]+'</span><i style="--w:0%"></i><em>0 / '+b[2]+'</em></li>'; }).join('');
    leagueEl.innerHTML=LEAGUE.map(function(l,i){ return '<li'+(i===2?' class="you"':'')+'><span class="n">'+(i+1)+'</span><span>'+l[0]+'</span><em>'+l[1]+'</em></li>'; }).join('');
    fixEl.innerHTML=''; trendEl.innerHTML=TREND.map(function(t,i){ return '<div class="'+(t[1]==null?'next':'')+'"><i style="--h:'+(t[1]?t[1]+'%':'10%')+'"></i><b>'+(t[1]==null?'next':t[1])+'</b><span>'+t[0]+'</span></div>'; }).join('');
    setScore(0);
  }
  function finish(){
    barsEl.querySelectorAll('li').forEach(function(li,i){ li.querySelector('i').style.setProperty('--w',(BARS[i][1]/BARS[i][2]*100)+'%'); li.querySelector('em').textContent=BARS[i][1]+' / '+BARS[i][2]; });
    fixEl.innerHTML=FIXES.map(function(f){ return '<li>'+f+'</li>'; }).join('');
    trendEl.children[1].classList.add('on'); setScore(FINAL);
  }
  function play(){
    clear(); build();
    var qs=qsEl.children, cards=engEl.children, step=0, perQ=ENGINES.length, total=QS.length*perQ;
    QS.forEach(function(x,qi){
      later(function(){ Array.prototype.forEach.call(qs,function(li,j){ li.classList.toggle('on',j===qi); li.classList.toggle('done',j<qi); }); Array.prototype.forEach.call(cards,function(c){ c.classList.add('wait'); c.querySelector('.ans').innerHTML='thinking<span class="cur"></span>'; var s=c.querySelector('.src'); if(s) s.remove(); var w=c.querySelector('.wrong'); if(w) w.remove(); }); },qi*2300);
      x.a.forEach(function(a,ei){ later(function(){ var c=cards[ei]; c.classList.remove('wait'); c.innerHTML='<div class="eh"><span>'+ENGINES[ei].n+'</span><small>'+ENGINES[ei].w+'</small></div>'+answerHTML(a); step++; setScore(FINAL*step/total); },qi*2300+450+ei*420); });
    });
    later(function(){ Array.prototype.forEach.call(qs,function(li){ li.classList.remove('on'); li.classList.add('done'); }); finish(); },QS.length*2300+300);
  }
  replay.addEventListener('click',play);
  build();
  var played=false; onScreen(host,function(v){ if(v&&!played){ played=true; play(); } });
})();
