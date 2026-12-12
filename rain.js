(() => {
 const $=id=>document.getElementById(id), panel=$('rain-panel'), station=$('station-select'), period=$('rain-period');
 const H=3600000, fmt=new Intl.NumberFormat('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1});
 const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
 const sum=a=>a.length&&a.every(valid)?a.reduce((s,v)=>s+v,0):null;
 const label=v=>valid(v)?fmt.format(v)+' mm':'—';
 let generation=0, controller;
 function reset(){for(const n of [1,3,24,'total'])$('rain-'+n).textContent='—';$('rain-chart').innerHTML='';}
 function configure(){panel.hidden=['jersey','guernsey'].includes(station.value);const f=station.value==='frehel', old=period.value; period.replaceChildren(...(f?[24,48,168,360,720]:[24,48,168]).map(h=>new Option(h<72?h+' h':h/24+' jours',h))); if([...period.options].some(o=>o.value===old))period.value=old; $('rain-title').textContent='Pluie · '+({dinard:'Dinard',cast:'Saint-Cast',brehat:'Île de Bréhat',granville:'Granville',frehel:'Cap Fréhel'})[station.value];$('rain-source').textContent=f?'Windy / La Chèvrerie du Cap':'Météo-France';reset();$('rain-status').textContent='';}
 async function load(){
  const g=++generation;controller?.abort(); if(!panel.open||panel.hidden)return;controller=new AbortController();const f=station.value==='frehel', hours=Number(period.value);reset();$('rain-status').textContent='Chargement…';
  try{
   const url=f?'https://windy-cap-frehel.jbsizaret.workers.dev/history?hours='+hours:'https://silent-feather-8d36saint-malo-marine.jbsizaret.workers.dev/rain?station='+station.value+'&hours='+hours;
   const r=await fetch(url,{cache:'no-store',signal:controller.signal});if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();if(g!==generation)return;
   const end=Date.parse(d.latest?.date);if(!Number.isFinite(end))throw Error('Aucun relevé');
   const map=new Map((d.history||[]).concat(d.latest).map(p=>[Date.parse(p.date),f?p.pluie_1h_mm:p.rr_per]));
   const hourly=Array.from({length:hours},(_,i)=>{const t=end-(hours-1-i)*H;return f?(valid(map.get(t))?map.get(t):null):sum(Array.from({length:10},(_,j)=>map.get(t-j*360000)));});
   for(const n of [1,3,24])$('rain-'+n).textContent=label(sum(hourly.slice(-n)));$('rain-total').textContent=label(sum(hourly));
   const step=hours>48?24:1, values=[];for(let i=0;i<hours;i+=step)values.push(sum(hourly.slice(i,i+step)));
   $('rain-heading').textContent=step===24?'Précipitations par tranche de 24 h':'Précipitations horaires';
   const max=Math.max(1,...values.filter(valid)), width=304/values.length;let svg='<path d="M30 10 V115 H335" stroke="currentColor" fill="none" opacity=".5"/>';
   values.forEach((v,i)=>{const x=31+i*width,h=valid(v)?Math.max(1,v/max*100):0;svg+=valid(v)?`<rect x="${x}" y="${115-h}" width="${width*.8}" height="${h}" fill="#076b83"><title>${label(v)}</title></rect>`:`<path d="M${x} 109 l${width*.8} 6 m-${width*.8} 0 l${width*.8} -6" stroke="#888"/>`;});
   svg+=`<text x="26" y="14" text-anchor="end" font-size="10" fill="currentColor">${fmt.format(max)}</text><text x="30" y="132" font-size="10" fill="currentColor">-${hours} h</text><text x="335" y="132" text-anchor="end" font-size="10" fill="currentColor">Dernier relevé</text>`;$('rain-chart').innerHTML=svg;
   $('rain-status').textContent='Dernier relevé : '+new Date(end).toLocaleString('fr-FR',{timeZone:'Europe/Paris'})+(Date.now()-end>20*60000?' · données anciennes':'')+' · '+hourly.filter(valid).length+'/'+hours+' heures complètes. Cumuls incomplets : —.';
  }catch(e){if(g===generation&&e.name!=='AbortError')$('rain-status').textContent='Pluie indisponible : '+e.message;}
 }
 station.addEventListener('change',()=>{configure();load()});period.addEventListener('change',load);panel.addEventListener('toggle',load);configure();setInterval(()=>{if(panel.open)load()},300000);
})();
