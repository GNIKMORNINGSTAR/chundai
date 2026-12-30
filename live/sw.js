// This worker serves only the independent virtual test under its own path.
const CACHE='chundai-unified-live-shell-v1';
const HOME=new URL('./',self.location.href),SHELL=new URL('./index.html',self.location.href);
self.addEventListener('install',e=>e.waitUntil((async()=>{const r=await fetch(SHELL.href,{cache:'no-store'});if(!r.ok||r.redirected)throw Error('demo shell unavailable');await (await caches.open(CACHE)).put(SHELL.href,r);await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||r.mode!=='navigate'||u.origin!==HOME.origin||![HOME.pathname,SHELL.pathname].includes(u.pathname))return;e.respondWith((async()=>{const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),5000);try{const res=await fetch(r,{signal:ctl.signal});if(!res.ok)throw Error('shell unavailable');return res}catch{return (await (await caches.open(CACHE)).match(SHELL.href))||new Response('请先联网打开独立试用入口并准备离线页面',{status:503,headers:{'content-type':'text/plain;charset=utf-8'}})}finally{clearTimeout(timer)}})())});
