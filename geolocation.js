(() => {
'use strict';
const entries=new Map();let fix=null,watch=null,error='',requested=false,toastTimer=0;
const message=document.getElementById('geo-status');
function active(e){return e.panel.open&&!e.panel.hidden&&!document.hidden;}
function show(e){
 if(!fix||!active(e))return;
 const point=[fix.latitude,fix.longitude];
 if(!e.marker){
  e.circle=L.circle(point,{radius:Math.max(1,fix.accuracy||1),color:'#1689ed',weight:1,fillColor:'#1689ed',fillOpacity:.14,interactive:false,pane:'gpsPane'}).addTo(e.map);
  e.marker=L.circleMarker(point,{radius:7,color:'#fff',weight:2,fillColor:'#1689ed',fillOpacity:1,interactive:false,pane:'gpsPane'}).addTo(e.map);
 }else{e.marker.setLatLng(point);e.circle.setLatLng(point).setRadius(Math.max(1,fix.accuracy||1));}
 if(e.center){e.center=false;e.map.setView(point,e.map.getZoom(),{animate:false});}
}
function update(){for(const e of entries.values()){if(active(e))show(e);}}
function toast(text){const el=document.getElementById('geo-toast');el.textContent=text;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.hidden=true;},5000);}
function feedback(){for(const e of entries.values()){if(e.button){e.button.title=error||'Recentrer sur ma position';e.button.setAttribute('aria-label',e.button.title);e.button.classList.toggle('gps-error',!!error);}}}
function stop(){if(watch!==null){navigator.geolocation.clearWatch(watch);watch=null;}}
function start(manual=false){
 if(!navigator.geolocation){error='Localisation non disponible sur cet appareil.';message.textContent=error;feedback();if(manual)toast(error);return;}
 if(watch!==null)return;
 if(!manual&&requested&&error)return;
 requested=true;error='';feedback();message.textContent='Recherche de la position…';
 watch=navigator.geolocation.watchPosition(p=>{fix=p.coords;error='';feedback();message.textContent='Position GPS disponible · précision '+Math.round(fix.accuracy)+' m';update();},e=>{error=e.code===1?'Localisation refusée. Autorisez-la dans les réglages du site.':e.code===2?'Position GPS indisponible.':'Localisation trop longue. Réessayez.';message.textContent=error;feedback();stop();if(manual)toast(error);},{enableHighAccuracy:true,maximumAge:15000,timeout:15000});
}
function sync(){if([...entries.values()].some(active)){update();start();}else stop();}
function attach(map,panel){
 if(entries.has(map))return;
 map.createPane('gpsPane');map.getPane('gpsPane').style.zIndex='650';map.getPane('gpsPane').style.pointerEvents='none';
 const e={map,panel,center:true};entries.set(map,e);
 if(window.ResizeObserver){const observer=new ResizeObserver(()=>{if(active(e))map.invalidateSize({pan:false});});observer.observe(map.getContainer());}
 const Locate=L.Control.extend({onAdd(){const root=L.DomUtil.create('div','leaflet-bar gps-control');const b=L.DomUtil.create('button','gps-button',root);e.button=b;b.type='button';b.title='Recentrer sur ma position';b.setAttribute('aria-label',b.title);b.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 1V5M12 19V23M1 12H5M19 12H23" stroke="currentColor" stroke-width="2"/></svg>';L.DomEvent.disableClickPropagation(root);L.DomEvent.on(b,'click',()=>{e.center=true;if(fix)show(e);else toast('Recherche de votre position GPS…');start(true);if(error){message.textContent=error;feedback();}});return root;}});
 new Locate({position:'topright'}).addTo(map);
 // Do not jump to the first fix if the user has already moved the map.
 map.on('dragstart',()=>{e.center=false;});
 panel.addEventListener('toggle',sync);sync();
}
document.addEventListener('visibilitychange',sync);window.addEventListener('pagehide',stop);window.addEventListener('pageshow',sync);
window.SMMGeo={attach};
})();
