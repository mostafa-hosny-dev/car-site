(function(){
const API=window.CAR_API||'';
const OWNER=window.MODE==='owner';
const WHO={mostafa:{n:'مصطفى',c:'#2ee59d'},youssef:{n:'يوسف',c:'#4aa8ff'}};
const KINDS=['زيت المحرك','فلتر زيت','فلتر هواء','إطارات','فرامل','بطارية','صيانة دورية','أخرى'];
const CATS=['غسيل','موقف','مخالفة','رسوم وتراخيص','قطع وإكسسوار','أخرى'];
const $=s=>document.querySelector(s);
const PF=OWNER?'A':'S';const ls=(k,d)=>{try{const v=localStorage.getItem(PF+k);return v?JSON.parse(v):d}catch(e){return d}};
const sv=(k,v)=>{try{localStorage.setItem(PF+k,JSON.stringify(v))}catch(e){}};
const nf=n=>Number(n||0).toLocaleString('ar-EG',{maximumFractionDigits:1});
const money=n=>nf(Math.round(n))+' ج';
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let entries=ls('cc.entries',[]),queue=ls('cc.queue',[]),me=OWNER?'mostafa':ls('cc.me',null),tab=OWNER?'profit':'today',profit=ls('cc.profit',{}),online=null,syncing=false,lastSync=ls('cc.last',0);
const view=()=>{const m=new Map(entries.map(e=>[e.id,e]));queue.forEach(o=>{if(o.op==='del')m.delete(o.id);else m.set(o.entry.id,o.entry)});return [...m.values()]};
function kmByDay(){
 const m={};
 view().forEach(e=>{if(e.type==='km')m[e.date]=(m[e.date]||0)+(+e.km||0)});
 Object.keys(profit).forEach(k=>{const v=+((profit[k]||{}).km);if(v>0)m[k]=v});
 return m;
}
function basis(){
 const all=view();let cost=0,km=0;
 all.forEach(e=>{if(e.type==='fuel'||e.type==='service')cost+=+e.amount||0});
 const KB=kmByDay();Object.keys(KB).forEach(k=>{km+=KB[k]});
 let src='km';
 if(!(km>0)){const od=all.filter(e=>+e.odo>0).map(e=>+e.odo);if(od.length>1){const sp=Math.max.apply(null,od)-Math.min.apply(null,od);if(sp>0){km=sp;src='odo'}}}
 const ok=cost>0&&km>=50;
 return {cost,km,src,ok,cpk:ok?cost/km:0};
}
function stats(){
 const all=view();let cost=0,km=0,odo=0,minOdo=1e12;
 all.forEach(e=>{if(['fuel','service','expense'].includes(e.type))cost+=+e.amount||0;if(e.type==='km')km+=+e.km||0;if(+e.odo>0){odo=Math.max(odo,+e.odo);minOdo=Math.min(minOdo,+e.odo)}});
 const B=basis();
 return {all,cost,km:km||B.km,odo,cpk:B.cpk,cpkOk:B.ok,B};
}
function dues(S){
 const last={};
 S.all.filter(e=>e.type==='service'&&+e.nextKm>0&&+e.odo>0).forEach(e=>{if(!last[e.kind]||+e.odo>+last[e.kind].odo)last[e.kind]=e});
 return Object.values(last).map(e=>{const due=+e.odo+ +e.nextKm,left=due-S.odo;return {kind:e.kind,left,pct:Math.max(0,Math.min(100,100*left/+e.nextKm)),who:e.who}}).sort((a,b)=>a.left-b.left);
}
function sorted(list){return list.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.ts||0)-(a.ts||0))}
function whoTag(w){const x=WHO[w]||{n:'؟',c:'#888'};return `<span class="who"><i class="dot" style="background:${x.c}"></i>${x.n}</span>`}
function title(e){return {fuel:'بنزين',service:'صيانة: '+esc(e.kind),expense:esc(e.category||'مصروف'),km:'كيلومترات اليوم',odo:'قراءة العداد'}[e.type]||e.type}
function detail(e){const p=[];if(e.type==='fuel'&&e.liters)p.push(nf(e.liters)+' لتر');if(e.type==='km')p.push(nf(e.km)+' كم');if(e.type==='odo')p.push(nf(e.odo)+' كم');else if(+e.odo>0)p.push('عداد '+nf(e.odo));if(e.type==='service'&&+e.nextKm>0)p.push('التالية بعد '+nf(e.nextKm)+' كم');if(e.note)p.push(esc(e.note));return p.join(' · ')}
function entryRow(e){
 const w=WHO[e.who]||{c:'#888'};const a=['fuel','service','expense'].includes(e.type)?`<div class="amt">${money(e.amount)}</div>`:'';
 const canDel=OWNER||e.who===me;
 return `<div class="entry"><div class="bar" style="background:${w.c}"></div><div class="main"><div class="t">${title(e)}</div><div class="d">${whoTag(e.who)} · ${esc(e.date)}${detail(e)?' · '+detail(e):''}</div></div>${a}${canDel?`<button class="x" data-del="${esc(e.id)}" aria-label="حذف">×</button>`:''}</div>`}
function dueRows(D){return D.length?D.map(d=>`<div class="due"><div class="top"><span>${esc(d.kind)}</span><span class="${d.left<0?'neg':d.left<500?'':'pos'}" style="${d.left>=0&&d.left<500?'color:var(--warn)':''}">${d.left<0?'متأخر '+nf(-d.left)+' كم':'باقي '+nf(d.left)+' كم'}</span></div><div class="prog"><i class="${d.left<0?'l':d.left<500?'w':''}" style="width:${d.left<0?100:d.pct}%"></i></div></div>`).join(''):'<div class="empty">سجّل صيانة وحدد موعد التالية، وهيظهر هنا العد التنازلي.</div>'}
function statusBar(){const q=queue.length;return `<div class="status"><i class="dot" style="background:${online===false?'var(--warn)':'var(--g)'}"></i>${online===false?'مفيش اتصال، التعديلات هتتبعت لما يرجع':q?'بيتبعت...':lastSync?'متزامن':'بيتحمّل...'}${q?` · ${nf(q)} في الانتظار`:''}</div>`}

/* ---- tabs ---- */
function tToday(){
 const S=stats(),d=today();const te=S.all.filter(e=>e.date===d);
 const km=te.filter(e=>e.type==='km').reduce((a,e)=>a+ +e.km,0),spent=te.filter(e=>['fuel','service','expense'].includes(e.type)).reduce((a,e)=>a+ +e.amount,0);
 return `<div class="top"><div><h1>اليوم</h1><div class="sub">${new Date().toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long'})}</div></div>${statusBar()}</div>
 <div class="card"><div class="grid2"><div class="stat"><span>كيلومترات اليوم</span><b>${nf(km)} كم</b></div><div class="stat"><span>مصروف العربية اليوم</span><b>${money(spent)}</b></div></div>
 <div class="row" style="margin-top:12px"><button class="btn sm" data-add="km">+ كيلومترات</button><button class="btn sm ghost" data-add="expense">+ مصروف</button><button class="btn sm ghost" data-add="fuel">+ بنزين</button></div></div>
 <div class="card"><h2>حركة اليوم</h2>${te.length?sorted(te).map(entryRow).join(''):'<div class="empty">لسه مفيش حاجة اتسجلت النهاردة</div>'}</div>
 <div class="card"><h2>آخر الحركات على العربية</h2>${S.all.length?sorted(S.all).slice(0,8).map(entryRow).join(''):'<div class="empty">لسه مفيش بيانات</div>'}</div>`}
function tCar(){
 const S=stats(),D=dues(S);
 const fuel=S.all.filter(e=>e.type==='fuel').reduce((a,e)=>a+ +e.amount,0),svc=S.all.filter(e=>e.type==='service').reduce((a,e)=>a+ +e.amount,0),oth=S.all.filter(e=>e.type==='expense').reduce((a,e)=>a+ +e.amount,0);
 const by={};S.all.forEach(e=>{if(['fuel','service','expense'].includes(e.type))by[e.who]=(by[e.who]||0)+ +e.amount});
 return `<div class="top"><div><h1>عربيتي</h1><div class="sub">مشتركة بين مصطفى ويوسف</div></div>${statusBar()}</div>
 <div class="card"><h2>عداد العربية</h2><div class="big">${S.odo?nf(S.odo)+' كم':'—'}</div><div class="row" style="margin-top:12px"><button class="btn sm" data-add="odo">+ قراءة العداد</button></div></div>
 <div class="card"><h2>تكلفة الكيلومتر (تقديرية)</h2><div class="big">${S.cpkOk?nf(S.cpk)+' ج':'—'}</div><div class="note">${S.cpkOk?`${money(S.B.cost)} بنزين وصيانة على ${nf(S.B.km)} كم${S.B.src==='odo'?' (من قراءات العداد)':' (من الكيلومترات المسجلة)'}`:'محتاجة بنزين أو صيانة مسجلة، و٥٠ كم على الأقل عشان الرقم يبقى معنى.'}</div></div>
 <div class="card"><h2>المصاريف حسب النوع</h2><div class="grid2"><div class="stat"><span>بنزين</span><b>${money(fuel)}</b></div><div class="stat"><span>صيانة</span><b>${money(svc)}</b></div><div class="stat"><span>مصاريف تانية</span><b>${money(oth)}</b></div><div class="stat"><span>الإجمالي</span><b>${money(S.cost)}</b></div></div>
 <div class="note">${Object.keys(by).map(w=>`${whoTag(w)} دفع ${money(by[w])}`).join(' &nbsp; ')}</div></div>
 <div class="card"><h2>الصيانة الجاية</h2>${dueRows(D)}</div>`}
function tMaint(){
 const S=stats(),D=dues(S),list=sorted(S.all.filter(e=>e.type==='service'));
 return `<div class="top"><div><h1>الصيانة</h1><div class="sub">كل صيانة وصاحبها</div></div>${statusBar()}</div>
 <div class="card"><h2>العد التنازلي</h2>${dueRows(D)}<div class="row" style="margin-top:12px"><button class="btn sm" data-add="service">+ صيانة</button></div></div>
 <div class="card"><h2>سجل الصيانة</h2>${list.length?list.map(entryRow).join(''):'<div class="empty">لسه مفيش صيانة مسجلة</div>'}</div>`}
function tExp(){
 const S=stats(),list=sorted(S.all.filter(e=>['fuel','expense'].includes(e.type)));const mon=today().slice(0,7);
 const m=S.all.filter(e=>['fuel','service','expense'].includes(e.type)&&(e.date||'').startsWith(mon)).reduce((a,e)=>a+ +e.amount,0);
 return `<div class="top"><div><h1>المصروفات</h1><div class="sub">البنزين وأي مصروف على العربية</div></div>${statusBar()}</div>
 <div class="card"><h2>مصاريف الشهر ده</h2><div class="big">${money(m)}</div><div class="row" style="margin-top:12px"><button class="btn sm" data-add="expense">+ مصروف</button><button class="btn sm ghost" data-add="fuel">+ بنزين</button></div></div>
 <div class="card"><h2>كل المصروفات</h2>${list.length?list.map(entryRow).join(''):'<div class="empty">لسه مفيش مصروفات</div>'}</div>`}
function dayNet(r){if(!r||r.cpk==null||r.income==null)return null;return (+r.income||0)-(+r.km||0)*r.cpk}
function pAgg(from,to){
 let inc=0,km=0,days=0,net=0,miss=0;
 Object.keys(profit).forEach(k=>{if(k>=from&&k<=to){const r=profit[k];days++;inc+=+r.income||0;km+=+r.km||0;const n=dayNet(r);if(n==null)miss++;else net+=n}});
 return {inc,km,days,net,miss};
}
function odoCheck(d){
 const all=view().filter(e=>+e.odo>0);
 const mine=all.filter(e=>e.date===d).map(e=>+e.odo);
 if(profit[d]&&+profit[d].odo>0)mine.push(+profit[d].odo);
 const cur=mine.length?Math.max.apply(null,mine):0;
 const prevE=all.filter(e=>e.date<d).sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.ts||0)-(a.ts||0))[0];
 if(!cur)return {cur:0,prev:0,dist:0,km:0,diff:0,state:'none'};
 if(!prevE)return {cur,prev:0,dist:0,km:0,diff:0,state:'first'};
 let km=0;const KB=kmByDay();Object.keys(KB).forEach(k=>{if(k>prevE.date&&k<=d)km+=KB[k]});
 const dist=cur-(+prevE.odo||0);
 if(!(dist>0))return {cur,prev:+prevE.odo,dist:0,km,diff:0,state:'stale',prevDate:prevE.date};
 const diff=Math.abs(dist-km);
 const state=(km>0&&diff<=Math.max(10,km*0.1))?'ok':'off';
 return {cur,prev:+prevE.odo,dist,km,diff,state,prevDate:prevE.date};
}
function tProfit(){
 const S=stats(),B=basis(),d=today(),p=profit[d]||{};
 const net=dayNet(p),oc=odoCheck(d);
 const now=new Date(),dow=(now.getDay()+1)%7,ws=new Date(now);ws.setDate(now.getDate()-dow);
 const W=pAgg(dstr(ws),d),M=pAgg(d.slice(0,8)+'01',d);
 const days=Object.keys(profit).sort().reverse().slice(0,12);
 const agg=(lbl,A)=>`<div class="card stat"><span>${lbl} (تقديري)</span><b class="${A.net<0?'neg':'pos'}">${A.days&&A.days>A.miss?money(A.net):'مش متاح'}</b><span>${nf(A.km)} كم · ${nf(A.days)} يوم${A.miss?` · ${nf(A.miss)} يوم مش محسوب`:''}</span></div>`;
 const resultCard=p.income==null
  ?'<div class="empty">اكتب رقمين من إن درايف وسجّل</div>'
  :`<div class="row"><span>الدخل</span><b>${money(p.income)}</b></div>
    <div class="row" style="margin-top:6px"><span>الكيلومترات</span><b>${nf(p.km)} كم</b></div>
    ${net==null
      ?`<div class="row" style="margin-top:10px"><span>صافي الربح التقديري</span><b class="big">مش متاح</b></div>
        <div class="note" style="color:var(--warn)">${B.ok?'اليوم ده اتسجل قبل ما تكون فيه تكلفة حقيقية. اضغط الزرار تحت وأنا أحسبه بالمتوسط اللي عندي دلوقتي وأثبته.':'مش هينفع أقولك صافي من غير تكلفة حقيقية. سجّل بنزين أو صيانة في صفحة عربيتي (ومعاهم ٥٠ كم على الأقل)، وبعدها الصافي يتحسب.'}</div>
        ${B.ok?`<div style="margin-top:12px"><button class="btn sm" data-recalc="${d}">احسبه بالمتوسط الحالي (${nf(B.cpk)} ج/كم)</button></div>`:''}`
      :`<div class="row" style="margin-top:6px"><span>تكلفة العربية (${nf(p.km)} كم × ${nf(p.cpk)} ج)</span><b class="neg">${money((+p.km||0)*p.cpk)}</b></div>
        <div class="row" style="margin-top:10px"><span>صافي الربح التقديري</span><b class="big ${net<0?'neg':'pos'}">${money(net)}</b></div>
        <div class="note">المتوسط المستخدم ${nf(p.cpk)} ج/كم${p.basis?`، محسوب من ${money(p.basis.cost)} بنزين وصيانة على ${nf(p.basis.km)} كم${p.basis.src==='odo'?' (من قراءات العداد)':' (من الكيلومترات المسجلة)'}`:''}. الرقم مثبت على اليوم ده، ومش هيتغير لما تضيف مصاريف جديدة.</div>`}`;
 const odoLine=oc.state==='none'
  ?'<div class="note">اكتب قراءة العداد فوق (اختياري) وأنا أقارنها بإن درايف وأحفظها في صفحة العربية.</div>'
  :oc.state==='first'
   ?`<div class="row"><span>قراءة العداد</span><b>${nf(oc.cur)} كم</b></div><div class="note">أول قراءة، محتاج قراءة تانية بعدها عشان أقارن المسافة.</div>`
   :oc.state==='stale'
    ?`<div class="row"><span>قراءة العداد</span><b>${nf(oc.cur)} كم</b></div><div class="note">القراءة اللي قبلها (${oc.prevDate}) ${nf(oc.prev)} كم، فمفيش مسافة أقارنها.</div>`
    :`<div class="row"><span>من قراءة العداد (${oc.prevDate} → النهاردة)</span><b>${nf(oc.dist)} كم</b></div>
      <div class="row" style="margin-top:6px"><span>من إن درايف في نفس الفترة</span><b>${nf(oc.km)} كم</b></div>
      <div class="row" style="margin-top:10px"><span>الفرق</span><b class="${oc.state==='ok'?'pos':'neg'}">${nf(oc.diff)} كم</b></div>
      <div class="note" style="${oc.state==='ok'?'':'color:var(--warn)'}">${oc.state==='ok'?'الرقمين متقاربين، المسافة متأكدة.':'فيه فرق كبير بين العداد وإن درايف. راجع الكيلومترات أو قراءة العداد.'}</div>`;
 return `<div class="top"><div><h1>الأرباح</h1><div class="sub">عندك إنت بس، مش بتتشارك</div></div>${statusBar()}</div>
 <div class="card"><h2>سجّل اليوم من شاشة إن درايف</h2>
  <label>صافي الدخل بعد العمولة (ج)</label><input id="pi" type="number" inputmode="decimal" value="${p.income??''}" placeholder="420">
  <label>كيلومترات اليوم</label><input id="pk" type="number" inputmode="decimal" value="${p.km??''}" placeholder="95">
  <label>قراءة العداد (اختياري، للتأكيد)</label><input id="podo" type="number" inputmode="decimal" value="${p.odo??''}" placeholder="45678">
  <div style="margin-top:14px"><button class="btn" id="psave">سجّل اليوم</button></div>
  <div class="note">الكيلومترات بتتبعت لصفحة العربية المشتركة، والدخل لأ. الدخل مش بيتخصم منه حاجة غير تكلفة عربيتك.</div></div>
 <div class="card"><h2>نتيجة اليوم</h2>${resultCard}</div>
 <div class="card"><h2>تأكيد العداد</h2>${odoLine}</div>
 <div class="grid2">${agg('صافي الأسبوع',W)}${agg('صافي الشهر',M)}</div>
 <div class="card"><h2>الأيام</h2>${days.length?days.map(k=>{const r=profit[k],n=dayNet(r);return `<div class="entry"><div class="main"><div class="t">${k}</div><div class="d">دخل ${money(r.income)} · ${nf(r.km)} كم${n==null?' · الصافي مش متاح':''}</div></div><div class="amt ${n==null?'':(n<0?'neg':'pos')}">${n==null?'—':money(n)}</div><button class="x" data-pdel="${k}">×</button></div>`}).join(''):'<div class="empty">لسه مفيش أيام</div>'}
  <div class="note">الدخل والأرباح محفوظة على تليفونك بس. الكيلومترات وقراءة العداد بس بتروح لصفحة العربية المشتركة. تكلفة الكيلومتر تقدير من بنزين وصيانة صفحة العربية، ومابتتغيرش على يوم قديم بعد ما يتسجل.</div></div>`}
function dstr(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
const TABS=OWNER?[['profit','الأرباح',tProfit],['today','اليوم',tToday],['car','عربيتي',tCar],['maint','الصيانة',tMaint],['exp','مصروفات',tExp]]:[['today','اليوم',tToday],['car','عربيتي',tCar],['maint','الصيانة',tMaint],['exp','المصروفات',tExp]];

function render(){
 const qm=new URLSearchParams(location.search).get('me');if(!OWNER&&WHO[qm]&&!me){me=qm;sv('cc.me',me)}
 if(!me){$('#app').innerHTML=`<div class="card" style="margin-top:60px"><h1>أهلًا</h1><div class="sub">مين بيفتح الموقع؟</div><div class="chips" style="margin-top:14px"><button class="chip" data-me="mostafa">مصطفى</button><button class="chip" data-me="youssef">يوسف</button></div></div>`;return}
 const hh=location.hash.slice(1);if(hh&&TABS.find(x=>x[0]===hh))tab=hh;location.hash='';const t=TABS.find(x=>x[0]===tab)||TABS[0];
 const y=window.scrollY;
 $('#app').innerHTML=t[2]()+`<nav><div>${TABS.map(x=>`<button data-tab="${x[0]}" class="${x[0]===t[0]?'on':''}">${x[1]}</button>`).join('')}</div></nav>`;
 if(!OWNER||t[0]!=='profit')$('#app').insertAdjacentHTML('beforeend','<button class="fab" data-add="menu" aria-label="إضافة">+</button>');
 window.scrollTo(0,y);
}

/* ---- forms ---- */
const F={
 km:{t:'كيلومترات اليوم',f:[['km','كيلومترات','number'],['date','التاريخ','date']]},
 odo:{t:'قراءة العداد',f:[['odo','العداد (كم)','number'],['date','التاريخ','date']]},
 fuel:{t:'بنزين',f:[['amount','المبلغ (ج)','number'],['liters','اللترات (اختياري)','number'],['odo','العداد (اختياري)','number'],['date','التاريخ','date'],['note','ملاحظة','text']]},
 expense:{t:'مصروف',f:[['category','النوع','cat'],['amount','المبلغ (ج)','number'],['date','التاريخ','date'],['note','ملاحظة','text']]},
 service:{t:'صيانة',f:[['kind','النوع','kind'],['amount','التكلفة (ج)','number'],['odo','العداد وقت الصيانة (كم)','number'],['nextKm','التالية بعد (كم)','number'],['date','التاريخ','date'],['note','ملاحظة','text']]}
};
function openForm(type){
 if(type==='menu'){return sheet(`<h3>إضافة</h3><div class="chips">${[['km','كيلومترات'],['fuel','بنزين'],['service','صيانة'],['expense','مصروف'],['odo','قراءة العداد']].map(x=>`<button class="chip" data-add="${x[0]}">${x[1]}</button>`).join('')}</div>`)}
 const cfg=F[type];const S=stats();
 const html=`<h3>${cfg.t}</h3>`+cfg.f.map(([k,l,ty])=>{
  if(ty==='cat')return `<label>${l}</label><select id="f_${k}">${CATS.map(c=>`<option>${c}</option>`).join('')}</select>`;
  if(ty==='kind')return `<label>${l}</label><select id="f_${k}">${KINDS.map(c=>`<option>${c}</option>`).join('')}</select>`;
  const v=ty==='date'?today():(k==='odo'&&S.odo?'':'');
  return `<label>${l}</label><input id="f_${k}" type="${ty}" ${ty==='number'?'inputmode="decimal" step="any"':''} value="${v}">`}).join('')+
  `<div class="row" style="margin-top:16px;gap:10px"><button class="btn" id="fsave">حفظ</button><button class="btn ghost" id="fcancel" style="width:40%">إلغاء</button></div><div class="note" id="ferr" style="color:var(--bad)"></div>`;
 sheet(html);
 $('#fcancel').onclick=closeSheet;
 $('#fsave').onclick=()=>{
  const e={id:type+'-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),type,who:me,ts:Date.now()};
  for(const [k,,ty] of cfg.f){const el=$('#f_'+k);let v=el.value.trim();if(ty==='number'){v=v===''?'':Number(v)}e[k]=v}
  if(type==='km'){if(!(e.km>0))return err('اكتب الكيلومترات');e.id='km-'+e.date+'-'+me}
  if(type==='odo'&&!(e.odo>0))return err('اكتب قراءة العداد');
  if(['fuel','expense','service'].includes(type)&&!(e.amount>=0&&e.amount!==''))return err('اكتب المبلغ');
  if(type==='service'&&!(e.odo>0))return err('اكتب قراءة العداد وقت الصيانة');
  if(!e.date)return err('اختار التاريخ');
  push({op:'put',entry:e});closeSheet();toast('اتحفظ');
  if(OWNER&&type==='km'){}
 };
}
function err(m){$('#ferr').textContent=m}
function sheet(h){closeSheet();const d=document.createElement('div');d.className='sheet';d.id='sheetEl';d.innerHTML='<div>'+h+'</div>';d.addEventListener('click',ev=>{if(ev.target===d)closeSheet()});document.body.appendChild(d)}
function closeSheet(){const s=$('#sheetEl');if(s)s.remove()}
function toast(m){const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),1800)}

/* ---- sync ---- */
function push(op){queue.push(op);sv('cc.queue',queue);render();sync()}
function pushMany(ops){ops.forEach(o=>queue.push(o));sv('cc.queue',queue);render();sync()}
async function sync(){
 if(syncing||!API)return;syncing=true;
 try{
  while(queue.length){
   const op=queue[0];
   const r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(op)});
   const j=await r.json();if(!j.ok)throw new Error(j.error||'bad');
   queue.shift();sv('cc.queue',queue);
  }
  const r=await fetch(API+'?t='+Date.now());const j=await r.json();
  if(j.ok){entries=j.entries;sv('cc.entries',entries);lastSync=Date.now();sv('cc.last',lastSync);online=true}
 }catch(e){online=false}
 syncing=false;if(!$('#sheetEl')&&!(document.activeElement&&document.activeElement.tagName==='INPUT'))render();
}

/* ---- events ---- */
document.addEventListener('click',ev=>{
 const el=ev.target.closest('[data-tab],[data-add],[data-del],[data-me],[data-pdel],[data-recalc],#psave');if(!el)return;
 if(el.dataset.tab){tab=el.dataset.tab;render();window.scrollTo(0,0)}
 else if(el.dataset.add)openForm(el.dataset.add);
 else if(el.dataset.me){me=el.dataset.me;sv('cc.me',me);render()}
 else if(el.dataset.del){const id=el.dataset.del;if(el.dataset.arm){push({op:'del',id})}else{el.dataset.arm=1;el.textContent='؟';el.style.color='var(--bad)';setTimeout(()=>{el.dataset.arm='';el.textContent='×';el.style.color=''},2500)}}
 else if(el.dataset.pdel){const k=el.dataset.pdel;if(el.dataset.arm){delete profit[k];sv('cc.profit',profit);render()}else{el.dataset.arm=1;el.textContent='؟';el.style.color='var(--bad)';setTimeout(()=>{el.dataset.arm='';el.textContent='×';el.style.color=''},2500)}}
 else if(el.id==='psave'){
  const d=today(),inc=parseFloat($('#pi').value),km=parseFloat($('#pk').value),odo=parseFloat($('#podo').value);
  if(!(inc>=0)){toast('اكتب صافي الدخل');return}
  if(!(km>=0)){toast('اكتب الكيلومترات');return}
  const B=basis(),rec={income:inc,km,at:Date.now()};
  if(B.ok){rec.cpk=B.cpk;rec.basis={cost:B.cost,km:B.km,src:B.src}}else rec.cpk=null;
  if(odo>0)rec.odo=odo;
  profit[d]=rec;sv('cc.profit',profit);
  const ops=[];
  if(km>0)ops.push({op:'put',entry:{id:'km-'+d+'-mostafa',type:'km',who:'mostafa',km,date:d,ts:Date.now()}});
  if(odo>0)ops.push({op:'put',entry:{id:'odo-'+d+'-mostafa',type:'odo',who:'mostafa',odo,date:d,ts:Date.now()}});
  if(ops.length)pushMany(ops);else render();
  toast(rec.cpk==null?'اتسجل، بس الصافي لسه مش متاح':'اتسجل اليوم');
 }
 else if(el.dataset.recalc){const k=el.dataset.recalc,r=profit[k],B=basis();if(!r||!B.ok)return;r.cpk=B.cpk;r.basis={cost:B.cost,km:B.km,src:B.src};sv('cc.profit',profit);render();toast('اتحسب بالمتوسط الحالي')}
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
setInterval(()=>{if(!document.hidden)sync()},25000);
window.addEventListener('online',sync);
if('serviceWorker' in navigator)navigator.serviceWorker.register(window.SW_PATH||'sw.js').catch(()=>{});
render();sync();
})();
