const CACHE='sm-marine-v2.18.2';
const ASSETS=['./','./index.html','./rance.js?v=2.18.2','./rance.json','./import-edf.mjs','./meteo.js?v=2.18.2','./frehel.js?v=2.18.2','./cast.js?v=2.18.2','./brehat.js?v=2.18.2','./granville.js?v=2.18.2','./jersey.js?v=2.18.2','./guernsey.js?v=2.18.2','./rain.js?v=2.18.2','./windmap.js?v=2.18.2','./tide.js','./manifest.json','./icon.png','./icon512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sm-marine-v')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(fetch(e.request).catch(async()=>{const c=await caches.open(CACHE);return (await c.match(e.request))||(e.request.mode==='navigate'?(await c.match('./index.html')):null)||Response.error();}));
});
