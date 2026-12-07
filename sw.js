const V='car-v5';
self.addEventListener('install',e=>{e.waitUntil(self.skipWaiting())});
self.addEventListener('activate',e=>{
 e.waitUntil((async()=>{
  const ks=await caches.keys();
  await Promise.all(ks.filter(x=>x!==V).map(x=>caches.delete(x)));
  await self.clients.claim();
  const cs=await self.clients.matchAll({type:'window'});
  cs.forEach(c=>{try{c.navigate(c.url)}catch(err){}});
 })());
});
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.method!=='GET')return;
 let u;try{u=new URL(r.url)}catch(err){return}
 if(u.origin!==location.origin)return;
 e.respondWith((async()=>{
  try{
   const res=await fetch(r,{cache:'no-store'});
   if(res&&res.ok){const c=res.clone();caches.open(V).then(ch=>ch.put(r,c)).catch(()=>{})}
   return res;
  }catch(err){
   const m=await caches.match(r);
   if(m)return m;
   throw err;
  }
 })());
});
