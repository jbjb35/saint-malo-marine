const CACHE='sm-marine-v3.0.2';
const ASSETS=['./','./index.html','./rance.js?v=3.0.2','./rance.json','./import-edf.mjs','./meteo.js?v=3.0.2','./frehel.js?v=3.0.2','./cast.js?v=3.0.2','./brehat.js?v=3.0.2','./granville.js?v=3.0.2','./jersey.js?v=3.0.2','./guernsey.js?v=3.0.2','./rain.js?v=3.0.2','./radar.js?v=3.0.2','./windmap.js?v=3.0.2','./tide.js','./manifest.json','./icon.png','./icon512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sm-marine-v')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(fetch(e.request).catch(async()=>{const c=await caches.open(CACHE);return (await c.match(e.request))||(e.request.mode==='navigate'?(await c.match('./index.html')):null)||Response.error();}));
});
