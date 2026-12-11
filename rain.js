(() => {
 const $=id=>document.getElementById(id), panel=$('rain-panel');
 const H=3600000, fmt=new Intl.NumberFormat('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1});
 const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
 let pending=false;
 async function load(){
  if(!panel.open||pending)return; pending=true;
  try{
   const r=await fetch('https://windy-cap-frehel.jbsizaret.workers.dev/history?hours=24',{cache:'no-store'});
   if(!r.ok)throw Error('HTTP '+r.status);
   const d=await r.json(); const end=Date.parse(d.latest?.date);
   if(!Number.isFinite(end))throw Error('Aucun relevé');
   const map=new Map((d.history||[]).map(p=>[Date.parse(p.date),p.pluie_1h_mm]));
   map.set(end,d.latest.pluie_1h_mm);
   const values=Array.from({length:24},(_,i)=>map.get(end-(23-i)*H));
   for(const n of [1,3,24]){const a=values.slice(-n);$('rain-'+n).textContent=a.every(valid)?fmt.format(a.reduce((s,v)=>s+v,0))+' mm':'—';}
   const max=Math.max(1,...values.filter(valid));
   let svg='<path d="M30 10 V115 H335" stroke="currentColor" fill="none" opacity=".5"/>';
   for(let i=0;i<24;i++){const v=values[i],x=32+i*12.5;if(valid(v)){const h=v/max*100;svg+=`<rect x="${x}" y="${115-Math.max(1,h)}" width="10" height="${Math.max(1,h)}" fill="#076b83"><title>${fmt.format(v)} mm</title></rect>`;}else svg+=`<path d="M${x} 109 l10 6 m-10 0 l10 -6" stroke="#888"/>`;}
   svg+=`<text x="26" y="14" text-anchor="end" font-size="10" fill="currentColor">${fmt.format(max)}</text><text x="30" y="132" font-size="10" fill="currentColor">-24 h</text><text x="335" y="132" text-anchor="end" font-size="10" fill="currentColor">Dernier relevé</text>`;
   $('rain-chart').innerHTML=svg;
   $('rain-status').textContent=values.some(valid)?'Dernier relevé : '+new Date(end).toLocaleString('fr-FR',{timeZone:'Europe/Paris'})+(Date.now()-end>20*60000?' · données anciennes':'')+' · '+values.filter(valid).length+'/24 heures disponibles':'Pluie indisponible : vérifier la mise à jour du Worker.';
  }catch(e){for(const n of [1,3,24])$('rain-'+n).textContent='—';$('rain-chart').innerHTML='';$('rain-status').textContent='Pluie indisponible : '+e.message;}finally{pending=false;}
 }
 panel.addEventListener('toggle',load);setInterval(load,300000);
})();
