(() => {
  'use strict';
  const API = 'https://silent-feather-8d36saint-malo-marine.jbsizaret.workers.dev/';
  const KEY = 'sm-marine-meteo-v1';
  const INTERVAL = 60 * 1000;
  const AGING = 10 * 60 * 1000;
  const STALE = 20 * 60 * 1000;
  const $ = id => document.getElementById(id);
  const numeric = v => typeof v === 'number' && Number.isFinite(v);
  const format = new Intl.NumberFormat('fr-FR', {minimumFractionDigits: 1, maximumFractionDigits: 1});
  const timeFormat = new Intl.DateTimeFormat('fr-FR', {dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Paris'});
  let last = null, mode = 'loading', pending = false;
  function valid(p) {
    return p && typeof p.date === 'string' && Number.isFinite(Date.parse(p.date)) &&
      ['vent_noeuds','rafales_noeuds','direction','temperature','pression','humidite'].every(k => p[k] === null || numeric(p[k]));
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
      value('live-humidity',last.humidite,'%',true);
      const d = last.direction;
      const dir = numeric(d) && d >= 0 && d <= 360;
      const points = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSO','SO','OSO','O','ONO','NO','NNO'];
      $('live-direction').textContent = dir ? points[Math.round(d / 22.5) % 16] + ' ' + Math.round(d) + '°' : '—';
      $('live-arrow').setAttribute('visibility',dir ? 'visible' : 'hidden');
      if (dir) $('live-arrow').setAttribute('transform',`rotate(${d} 80 80)`);
      $('live-date').dateTime = last.date;
      $('live-date').textContent = timeFormat.format(new Date(last.date));
    }
    const state = $('live-state');
    const age = last ? Math.max(0, Math.floor((Date.now() - Date.parse(last.date)) / 60000)) : null;
    const elapsed = last ? Math.max(0, Date.now() - Date.parse(last.date)) : null;
    const stale = elapsed !== null && elapsed >= STALE;
    const aging = elapsed !== null && elapsed >= AGING;
    const suffix = last ? ` · ${age} min` : '';
    let message, kind;
    if (mode === 'offline' || !navigator.onLine) { message = last ? 'Hors connexion · cache' : 'Hors connexion · aucun relevé enregistré'; kind = 'warning'; }
    else if (mode === 'error') { message = last ? 'API indisponible · cache' : 'Observations indisponibles'; kind = last ? 'warning' : 'error'; }
    else if (mode === 'loading') { message = last ? 'Actualisation · relevé enregistré' : 'Chargement…'; kind = 'warning'; }
    else { message = stale ? 'Relevé ancien' : aging ? 'Relevé à surveiller' : 'À jour'; kind = stale ? 'error' : aging ? 'warning' : 'ok'; }
    if (stale) kind = 'error';
    state.textContent = message + suffix;
    state.dataset.state = kind;
  }
  async function update() {
    if (pending) return;
    if (!navigator.onLine) { mode = 'offline'; render(); return; }
    pending = true;
    mode = 'loading'; render();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(API, {signal:controller.signal, cache:'no-store', credentials:'omit'});
      if (!response.ok) throw Error('HTTP ' + response.status);
      const p = await response.json();
      if (!valid(p)) throw Error('Invalid observation');
      if (!last || Date.parse(p.date) >= Date.parse(last.date)) {
        last = p;
        try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {}
      }
      mode = 'ok';
    } catch { mode = navigator.onLine ? 'error' : 'offline'; }
    finally { clearTimeout(timeout); pending = false; render(); }
  }
  try { const p = JSON.parse(localStorage.getItem(KEY)); if (valid(p)) last = p; } catch {}
  render(); update();
  setInterval(() => { if (!document.hidden) update(); }, INTERVAL);
  setInterval(render, 60000);
  addEventListener('online', update);
  addEventListener('offline', () => { mode = 'offline'; render(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); update(); } });
  addEventListener('pageshow', event => { if (event.persisted && !document.hidden) update(); });
})();
