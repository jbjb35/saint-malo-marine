(() => {
  'use strict';
  const API = 'https://meteo-metar.jbsizaret.workers.dev/';
  const KEY = 'sm-marine-guernsey-v1';
  const HISTORY_KEY = 'sm-marine-guernsey-history-v1';
  let WINDOW = 3 * 60 * 60 * 1000;
  const NORMAL_GAP = 40 * 60 * 1000;
  const MAX_GAP = 75 * 60 * 1000;
  let history = [], checkedAt = null, historyMode = 'local';
  const INTERVAL = 300 * 1000;
  const AGING = 40 * 60 * 1000;
  const STALE = 60 * 60 * 1000;
  const $ = id => document.getElementById('guernsey-'+id);
  const numeric = v => typeof v === 'number' && Number.isFinite(v);
  const format = new Intl.NumberFormat('fr-FR', {minimumFractionDigits: 1, maximumFractionDigits: 1});
  const timeFormat = new Intl.DateTimeFormat('fr-FR', {dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Paris'});
  let last = null, mode = 'loading', pending = false;
  function valid(p) {
    return p && typeof p.date === 'string' && Number.isFinite(Date.parse(p.date)) &&
      ['vent_noeuds','rafales_noeuds','direction','temperature','pression','humidite'].every(k => p[k] === null || numeric(p[k]));
  }
  const shortTime = new Intl.DateTimeFormat('fr-FR', {hour:'2-digit',minute:'2-digit',timeZone:'Europe/Paris'});
  function remember(p) {
    if (valid(p)) history.push(p);
    const now = Date.now();
    history = [...new Map(history.filter(valid).filter(v => {
      const t = Date.parse(v.date); return t >= now-WINDOW && t <= now;
    }).map(v => [Date.parse(v.date),v])).values()].sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); } catch {}
  }
  function renderHistory() {
    remember();
    const now = Date.now(), start = now-WINDOW;
    const x = t => 29 + (t-start)/WINDOW*302;
    const max = Math.max(10, ...history.flatMap(p=>[p.vent_noeuds,p.rafales_noeuds].filter(numeric)));
    const step = Math.max(5, Math.ceil(max/20)*5), top = Math.ceil(max/step)*step;
    const y = v => 116 - v/top*104;
    let svg = '';
    for(let i=0;i<=4;i++) {
      const v=top*i/4, yy=y(v);
      svg+=`<path d="M29 ${yy}H331" stroke="#dce8ec"/><text x="24" y="${yy+3}" font-size="9" text-anchor="end" fill="#49636e">${Number(v.toFixed(1))}</text>`;
    }
    for(let i=0;i<=3;i++) {
      const t=start+i*WINDOW/3, xx=x(t);
      svg+=`<text x="${xx}" y="136" font-size="10" text-anchor="${i===0?'start':i===3?'end':'middle'}" fill="#49636e">${shortTime.format(t)}</text>`;
    }
    for(const [key,color] of [['vent_noeuds','#076b83'],['rafales_noeuds','#d97706']]) {
      let prev=null;
      for(const p of history) {
        const t=Date.parse(p.date),v=p[key];
        if(!numeric(v)||v<0){prev=null;continue;}
        const xx=x(t),yy=y(v);
        if(prev && t-prev.t<=MAX_GAP) {
          const missing = t-prev.t>NORMAL_GAP;
          svg+=`<path d="M${prev.x} ${prev.y}L${xx} ${yy}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round"${missing?' stroke-dasharray="3 3" opacity="0.75"':''}/>`;
        }
        svg+=`<circle cx="${xx}" cy="${yy}" r="2.3" fill="${color}"><title>${shortTime.format(t)} · ${format.format(v)} nds</title></circle>`;
        prev={t,x:xx,y:yy};
      }
    }
    if(!history.length) svg+='<text x="180" y="65" text-anchor="middle" font-size="12" fill="#49636e">En attente de relevés</text>';
    $('history-chart').innerHTML=svg;
    $('history-count').textContent=history.length+' relevé'+(history.length>1?'s':'');
    $('history-status').textContent=(checkedAt?'API : '+shortTime.format(checkedAt)+' · ':'')+(historyMode === 'cloud' ? 'Historique Cloudflare' : 'Historique local · relevés reçus uniquement');
    const val=(v,integer=false)=>numeric(v)?(integer?Math.round(v).toString():format.format(v)):'—';
    $('history-rows').innerHTML=history.slice().reverse().map(p=>`<tr><td>${shortTime.format(Date.parse(p.date))}</td><td>${val(p.vent_noeuds)}</td><td>${val(p.rafales_noeuds)}</td><td>${val(p.direction,true)}${numeric(p.direction)?'°':''}</td><td>${val(p.temperature)}</td></tr>`).join('');
  }
  function value(id, v, unit, integer = false) {
    $(id).textContent = numeric(v) ? (integer ? Math.round(v).toString() : format.format(v)) + ' ' + unit : '—';
  }
  function render() {
    if (last) {
      value('live-wind',last.vent_noeuds,'nds');
      value('live-gust',last.rafales_noeuds,'nds');
      value('live-temp',last.temperature,'°C');
      value('live-pressure',last.pression,'hPa');
      value('live-humidity',last.humidite,'%',true); $('visibility').textContent=last.visibilite_km==null?'—':last.visibilite_km+' km'; $('conditions').textContent=last.conditions||'Non signalé';
      const d = last.direction;
      const dir = numeric(d) && d >= 0 && d <= 360;
      const points = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSO','SO','OSO','O','ONO','NO','NNO'];
      $('live-direction').textContent = dir ? points[Math.round(d / 22.5) % 16] + ' ' + Math.round(d) + '°' : '—';
      $('live-arrow').setAttribute('visibility',dir ? 'visible' : 'hidden');
      if (dir) $('live-arrow').setAttribute('transform',`rotate(${d+180} 80 80)`);
      $('live-date').dateTime = last.date;
      $('live-date').textContent = timeFormat.format(new Date(last.date));
    }
    const state = $('live-state');
    const age = last ? Math.max(0, Math.floor((Date.now() - Date.parse(last.date)) / 60000)) : null;
    const elapsed = last ? Math.max(0, Date.now() - Date.parse(last.date)) : null;
    const stale = elapsed !== null && elapsed >= STALE;
    const aging = elapsed !== null && elapsed >= AGING;
    const unavailable = age !== null && age >= 120;
    const suffix = last && !unavailable ? ` · ${age} min` : '';
    const panel = state.closest('.live-weather');
    if (panel) panel.dataset.stale = String(stale);
    let message, kind;
    if (mode === 'offline' || !navigator.onLine) { message = last ? 'Hors connexion · cache' : 'Hors connexion · aucun relevé enregistré'; kind = 'warning'; }
    else if (mode === 'error') { message = last ? 'API indisponible · cache' : 'Observations indisponibles'; kind = last ? 'warning' : 'error'; }
    else if (mode === 'loading') { message = last ? 'Actualisation · relevé enregistré' : 'Chargement…'; kind = 'warning'; }
    else { message = stale ? 'Relevé ancien' : aging ? 'Relevé à surveiller' : 'À jour'; kind = stale ? 'error' : aging ? 'warning' : 'ok'; }
    if (unavailable && mode === 'ok' && navigator.onLine) { message = 'Station sans relevé récent · dernier relevé '+timeFormat.format(new Date(last.date)); kind = 'error'; }
    if (stale) kind = 'error';
    state.textContent = message + suffix;
    state.dataset.state = kind;
    renderHistory();
  }
  async function update() {
    if (pending) return;
    if (!navigator.onLine) { mode = 'offline'; render(); return; }
    pending = true;
    mode = 'loading'; render();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      let p;
      try {
        const response = await fetch(new URL('history?station=guernsey&hours='+$('period').value, API), {signal:controller.signal, cache:'no-store', credentials:'omit'});
        if (!response.ok) throw Error('History HTTP '+response.status);
        const data = await response.json();
        if (!Array.isArray(data.history) || !data.history.every(valid) || !(data.latest === null || valid(data.latest))) throw Error('Invalid history');
        history.push(...data.history);
        remember();
        historyMode = 'cloud';
        p = data.latest;
      } catch (e) {
        historyMode = 'local';
        const response = await fetch(API+'?station=guernsey', {signal:controller.signal, cache:'no-store', credentials:'omit'});
        if (!response.ok) throw Error('HTTP '+response.status);
        p = await response.json();
        if (!valid(p)) throw Error('Invalid observation');
      }
      checkedAt = Date.now();
      if (p) {
        remember(p);
        if (!last || Date.parse(p.date) >= Date.parse(last.date)) {
          last = p;
          try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {}
        }
      }
      if (!p) { mode = 'error'; return; }
      mode = 'ok';
    } catch { historyMode = 'local'; mode = navigator.onLine ? 'error' : 'offline'; }
    finally { clearTimeout(timeout); pending = false; render(); }
  }
  try { const p = JSON.parse(localStorage.getItem(KEY)); if (valid(p)) last = p; } catch {}
  try { const saved = JSON.parse(localStorage.getItem(HISTORY_KEY)); if (Array.isArray(saved)) history = saved; } catch {}
  $('period').addEventListener('change',()=>{WINDOW=Number($('period').value)*3600000; render(); update();});
  remember(last);
  render(); update();
  setInterval(() => { if (!document.hidden) update(); }, INTERVAL);
  setInterval(render, 60000);
  addEventListener('online', update);
  addEventListener('offline', () => { historyMode = 'local'; mode = 'offline'; render(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); update(); } });
  addEventListener('pageshow', event => { if (event.persisted && !document.hidden) update(); });
})();
