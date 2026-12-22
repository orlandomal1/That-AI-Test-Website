
/* ---------- FIG 16 Social media agent: upload, drafts, the matrix, approve ---------- */
(function(){
  var host=document.getElementById('social-demo'); if(!host) return;
  var steps=Array.prototype.slice.call(document.getElementById('soc-steps').children), note=document.getElementById('soc-note'), drafts=document.getElementById('soc-drafts'), table=document.getElementById('soc-matrix'), approve=document.getElementById('soc-approve'), queue=document.getElementById('soc-queue'), replay=document.getElementById('soc-replay');
  /* fiction for a fictional pub group; the real app reads its rulebook.json and the client's brand voice */
  var NOTE='Sunday roast is back from the 5th. Two courses £18, kids eat free before 1pm. Only at the three sites with the new kitchens. Book online.';
  var PLATFORMS=[
    {n:'Facebook',ar:'1.91:1',w:38,h:20,cap:'250 target',body:'Sunday roast is back at {site} from the 5th. Two courses for £18, and kids eat free before 1pm. Tables go quickly on the first weekend, so book ahead: hartwellinns.co.uk/book',meta:'link inline · 1 to 3 hashtags'},
    {n:'Instagram',ar:'4:5',w:20,h:25,cap:'2,200 max',body:'Sunday roast is back at {site} from the 5th. Two courses, £18. Kids eat free before 1pm. Book through the link in bio. #SundayRoast #Bath #HartwellInns',meta:'no inline links · 3 to 10 hashtags'},
    {n:'X',ar:'16:9',w:36,h:20,cap:'280 max',body:'Sunday roast returns to {site} on the 5th: two courses £18, kids free before 1pm. Booking link in the first comment.',meta:'link in first comment'},
    {n:'LinkedIn',ar:'1.91:1',w:38,h:20,cap:'3,000 max',body:'Our Sunday roast returns to three Hartwell sites on the 5th: two courses for £18 and children eat free before 1pm. The kitchens have been working on this one. Bookings are open.',meta:'longer copy · one link'},
    {n:'Google Business Profile',ar:'4:3',w:28,h:21,cap:'1,500 max',body:'Sunday roast returns on the 5th. Two courses £18, kids eat free before 1pm. Book a table.',meta:'cta button: Book'}
  ];
  var SITES=['Harbour Street','Old Mill','Riverside','Castle Yard','The Green','Station Road'];
  var OFFER=[0,2,4];                         /* the three sites with the new kitchens */
  var NA={'1-2':'not connected','5-4':'not connected'};   /* site-platform: greyed with the reason */
  var timers=[], playing=false;
  function later(fn,ms){ if(reduced){ fn(); return; } timers.push(setTimeout(fn,ms)); }
  function clear(){ timers.forEach(clearTimeout); timers=[]; }
  function setStep(i){ steps.forEach(function(s,j){ s.classList.toggle('on',j===i); s.classList.toggle('done',j<i); }); }
  function esc(s){ return s.replace(/&/g,'&amp;').replace(/</g,'&lt;'); }
  function buildDrafts(){ drafts.innerHTML=PLATFORMS.map(function(p){ return '<div class="sdraft"><div class="ph"><span>'+p.n+'</span><i style="width:'+p.w+'px;height:'+p.h+'px" title="'+p.ar+'"></i></div><div class="body"></div><div class="meta"><span>'+p.meta+'</span><b>'+p.cap+'</b></div></div>'; }).join(''); }
  function typeInto(el,text,speed,done){ if(reduced){ el.textContent=text; if(done) done(); return; } var i=0; function step(){ i=Math.min(text.length,i+2); el.innerHTML=esc(text.slice(0,i))+(i<text.length?'<span class="cur"></span>':''); if(i<text.length) timers.push(setTimeout(step,speed)); else if(done) done(); } step(); }
  var cells=[];
  function buildMatrix(){
    var h='<thead><tr><th>Location</th>'+PLATFORMS.map(function(p,j){ return '<th><div>'+p.n.replace('Google Business Profile','GBP')+'</div><button type="button" class="cell" data-col="'+j+'" role="checkbox" aria-checked="false" aria-label="Every location on '+p.n+'"></button></th>'; }).join('')+'</tr></thead><tbody>';
    SITES.forEach(function(s,i){ h+='<tr><td>'+s+'</td>'+PLATFORMS.map(function(p,j){ var k=i+'-'+j; return NA[k]?'<td class="na" title="'+NA[k]+'">'+NA[k]+'</td>':'<td><button type="button" class="cell" data-r="'+i+'" data-c="'+j+'" role="checkbox" aria-checked="false" aria-label="'+s+' on '+p.n+'"></button></td>'; }).join('')+'</tr>'; });
    table.innerHTML=h+'</tbody>'; cells=Array.prototype.slice.call(table.querySelectorAll('.cell[data-r]'));
    cells.forEach(function(c){ c.addEventListener('click',function(){ if(playing) return; set(c,c.getAttribute('aria-checked')!=='true'); count(); }); });
    table.querySelectorAll('.cell[data-col]').forEach(function(hc){ hc.addEventListener('click',function(){ if(playing) return; var j=hc.getAttribute('data-col'); var on=hc.getAttribute('aria-checked')!=='true'; hc.setAttribute('aria-checked',String(on)); cells.forEach(function(c){ if(c.getAttribute('data-c')===j) set(c,on); }); count(); }); });
  }
  function set(c,on){ c.setAttribute('aria-checked',String(on)); }
  function ticked(){ return cells.filter(function(c){ return c.getAttribute('aria-checked')==='true'; }); }
  function count(){ var n=ticked().length; approve.textContent='Approve '+n+' post'+(n===1?'':'s'); approve.disabled=n===0; }
  function fillQueue(){
    var t=ticked(); queue.innerHTML='';
    var rows=t.slice(0,6).map(function(c){ var s=SITES[+c.getAttribute('data-r')], p=PLATFORMS[+c.getAttribute('data-c')]; var body=p.body.replace('{site}',s); return '<li><span>'+s+' · '+p.n+'<small>'+esc(body.slice(0,72))+'…</small></span><span class="st">queued</span></li>'; });
    if(t.length>6) rows.push('<li class="more show">and '+(t.length-6)+' more, Sun 09:00</li>');
    queue.innerHTML=rows.join('');
    var lis=Array.prototype.slice.call(queue.querySelectorAll('li:not(.more)'));
    lis.forEach(function(li,i){ later(function(){ li.classList.add('show'); },120*i); later(function(){ var st=li.querySelector('.st'); st.textContent='scheduled · Sun 09:00'; st.classList.add('ok'); },900+160*i); });
  }
  approve.addEventListener('click',function(){ if(playing||approve.disabled) return; setStep(3); fillQueue(); });
  function reset(){ clear(); playing=true; setStep(0); note.innerHTML=''; buildDrafts(); buildMatrix(); count(); queue.innerHTML='<li class="empty">Nothing goes out without an approval.</li>'; }
  function play(){
    reset();
    typeInto(note,NOTE,22,function(){
      later(function(){ setStep(1); },300);
      var cards=Array.prototype.slice.call(drafts.children);
      cards.forEach(function(card,i){ later(function(){ card.classList.add('on'); typeInto(card.querySelector('.body'),PLATFORMS[i].body.replace('{site}','Harbour Street'),9); },500+i*650); });
      later(function(){ setStep(2); var order=[]; OFFER.forEach(function(r){ PLATFORMS.forEach(function(p,j){ if(j!==2&&!NA[r+'-'+j]) order.push(r+'-'+j); }); });
        order.forEach(function(k,i){ later(function(){ var c=table.querySelector('.cell[data-r="'+k.split('-')[0]+'"][data-c="'+k.split('-')[1]+'"]'); if(c) set(c,true); count(); },i*140); });
        later(function(){ setStep(3); fillQueue(); later(function(){ playing=false; },1800); },order.length*140+900);
      },500+cards.length*650+1400);
    });
  }
  replay.addEventListener('click',play);
  reset(); playing=false;
  var played=false; onScreen(host,function(v){ if(v&&!played){ played=true; play(); } });
})();
