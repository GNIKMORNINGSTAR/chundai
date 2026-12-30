const CACHE='chundai-shared-terminal-virtual-shell-v2b',paths=['./','./?v=shared2','./index.html','./style.css?v=shared2','./app.mjs?v=shared2','./core.mjs?v=shared2'];const abs=paths.map(p=>new URL(p,self.location.href).href);
self.addEventListener('install',e=>e.waitUntil((async()=>{await (await caches.open(CACHE)).addAll(abs);await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!abs.includes(e.request.url))return;e.respondWith((async()=>{try{return await fetch(e.request)}catch{return (await caches.open(CACHE)).match(e.request.url)||new Response('请先联网准备独立试用页面',{status:503})}})())});
