const CACHE='chundai-secure-virtual-shell-v1',STATIC=['/pos/','/pos/app.mjs','/pos/offline.mjs','/style.css'];
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(STATIC);await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||u.search||!STATIC.includes(u.pathname))return;e.respondWith((async()=>{try{return await fetch(e.request)}catch{return (await caches.open(CACHE)).match(u.pathname)||new Response('Offline shell unavailable',{status:503})}})())});
