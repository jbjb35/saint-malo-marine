export async function parseEDF(file){
 const pdfjs=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.mjs');
 pdfjs.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.mjs';
 const doc=await pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;
 const days={};let fetched='';
 try{for(let i=1;i<=doc.numPages;i++){
 const page=await doc.getPage(i), items=(await page.getTextContent()).items.filter(x=>x.str), text=items.map(x=>x.str.trim()).join(' ');
 const date=text.match(/journalières\s*-\s*(\d\d)\/(\d\d)\/(\d{4})/);if(!date)continue;
 const rows=[...text.split(/Horaires d.eclusages/i)[0].matchAll(/\b(\d\dh)\s+(\d+(?:[.,]\d+)?)\s+(\d+(?:[.,]\d+)?)/g)];
 if(rows.length!==24||rows.some((r,h)=>parseInt(r[1])!==h))throw Error('Tableau horaire non reconnu, page '+i);
 const viewport=page.getViewport({scale:2}),canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);const ctx=canvas.getContext('2d',{willReadFrequently:true});await page.render({canvasContext:ctx,viewport}).promise;
 const hours=items.filter(x=>/^\d\dh$/.test(x.str.trim()));const last=hours.slice(-24);if(last.length!==24||last.some((r,h)=>parseInt(r.str)!==h))throw Error('Repères éclusage non reconnus');
 const palette={sas:[196,214,0],closed:[254,87,22],uncertain:[255,178,16],request:[36,155,22]};
 const locks=last.map(item=>{const [x,y]=viewport.convertToViewportPoint(item.transform[4]+item.width/2,item.transform[5]);let votes={};for(let dy=4;dy<=26;dy++){const rgb=ctx.getImageData(Math.round(x),Math.round(y+dy),1,1).data;for(const [k,c] of Object.entries(palette))if(Math.hypot(...c.map((v,j)=>v-rgb[j]))<25)votes[k]=(votes[k]||0)+1;}const best=Object.entries(votes).sort((a,b)=>b[1]-a[1])[0];if(!best||best[1]<8)throw Error('Couleur non reconnue, page '+i);return best[0];});
 const key=[date[3],date[2],date[1]].join('-');if(days[key])throw Error('Date dupliquée');days[key]={mer:rows.map(r=>Number(r[2].replace(',','.'))),rance:rows.map(r=>Number(r[3].replace(',','.'))),locks};fetched=[...text.matchAll(/Dernière mise à jour le\s*(\d\d\/\d\d\/\d{4}\s*à\s*\d\dh\d\d)/g)].map(m=>m[1]).join(' / ');canvas.width=0;canvas.height=0;page.cleanup();
 }if(!Object.keys(days).length)throw Error('Aucune journée EDF reconnue');return {days,fetched,source:file.name};}finally{await doc.destroy();}
}
