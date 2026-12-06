(function(){
var KEY='arbahy-theme';
var LIST=[
 ['carpet','سجاد إيراني','#7a1220','#e6c069'],
 ['emerald','زمردي','#0b2a1e','#2ee59d'],
 ['ocean','محيط','#0a2c47','#57c8ff'],
 ['violet','بنفسجي','#2a1245','#c79bff']
];
var META={carpet:'#4a0a13',emerald:'#06140f',ocean:'#04121f',violet:'#150a26'};
function get(){try{var v=localStorage.getItem(KEY);return v||'carpet'}catch(e){return 'carpet'}}
function apply(t){
 if(!LIST.some(function(x){return x[0]===t}))t='carpet';
 document.documentElement.setAttribute('data-theme',t);
 var m=document.querySelector('meta[name="theme-color"]');
 if(m)m.setAttribute('content',META[t]);
 try{localStorage.setItem(KEY,t)}catch(e){}
}
function toast(msg){
 var t=document.createElement('div');t.className='toast';t.textContent=msg;
 document.body.appendChild(t);setTimeout(function(){t.remove()},1800);
}
function closeSheet(){var s=document.getElementById('themeSheet');if(s)s.remove()}
function openSheet(){
 closeSheet();
 var cur=get();
 var d=document.createElement('div');
 d.className='sheet';d.id='themeSheet';
 d.innerHTML='<div><h3>لون التطبيق</h3><div class="chips">'+
  LIST.map(function(x){
   return '<button class="chip'+(x[0]===cur?' on':'')+'" data-th="'+x[0]+'">'+
    '<i class="sw" style="background:linear-gradient(135deg,'+x[3]+','+x[2]+')"></i>'+x[1]+'</button>';
  }).join('')+'</div>'+
  '<div class="note">اللون بيتحفظ على تليفونك، وهيفضل زي ما اخترته لما تقفل التطبيق وتفتحه تاني.</div>'+
  '<div style="margin-top:14px"><button class="btn ghost" data-close="1">قفل</button></div></div>';
 d.addEventListener('click',function(ev){
  var b=ev.target.closest?ev.target.closest('[data-th]'):null;
  if(b){apply(b.getAttribute('data-th'));closeSheet();toast('اللون اتغير: '+b.textContent.trim());return}
  if(ev.target===d||(ev.target.closest&&ev.target.closest('[data-close]')))closeSheet();
 });
 document.body.appendChild(d);
}
function mount(){
 if(document.getElementById('themeBtn'))return;
 var b=document.createElement('button');
 b.id='themeBtn';b.type='button';b.setAttribute('aria-label','لون التطبيق');
 b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 0 18h1.2a2.3 2.3 0 0 0 1.6-3.9 1.8 1.8 0 0 1 1.3-3.1H18a3.6 3.6 0 0 0 3.6-3.6C21.6 6.4 17.3 3 12 3z"/><circle cx="8" cy="10" r="1"/><circle cx="10" cy="6.6" r="1"/><circle cx="15" cy="7" r="1"/></svg> اللون';
 b.addEventListener('click',openSheet);
 document.body.appendChild(b);
}
apply(get());
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();
