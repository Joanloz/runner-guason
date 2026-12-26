// Strava: conectar (OAuth), sincronizar, duplicados, token caducado, permiso retirado,
// desconectar y que cada usuario tenga su propia conexión. Strava está simulado en server.mjs;
// la Edge Function es la de verdad (supabase/functions/strava/index.ts).
import { makeFit } from './fitgen.mjs';
const BASE = 'http://localhost:8790/';
const NOW = '2026-12-17T20:00:00';
const act = (id, start, o = {}) => ({ id, name: o.name || 'Rodaje', start_date: start, moving_time: o.t || 3600, elapsed_time: (o.t || 3600) + 60, distance: o.d || 10000,
  total_elevation_gain: o.up || 150, average_heartrate: o.hr || 140, max_heartrate: (o.hr || 140) + 20, sport_type: o.sport || 'Run', type: o.sport || 'Run', has_heartrate: o.hr !== 0, manual: false });
const stream = (min, hr) => ({ time: { data: Array.from({ length: min * 60 + 1 }, (_, i) => i) }, heartrate: { data: Array.from({ length: min * 60 + 1 }, (_, i) => hr + Math.round(10 * Math.sin(i / 300))) } });

export default async function (api) {
  let pass = 0, fail = 0;
  const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const ev = e => api.eval(e);
  async function wait(expr, ms = 8000) {
    for (let t = 0; t < ms; t += 100) { const v = await ev(expr); if (v && !String(v).startsWith('EXC')) return v; await api.sleep(100); }
    return false;
  }
  const click = sel => ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'NO'; el.click(); return 'ok'; })()`);
  const type = (id, v) => ev(`(() => { const el = document.getElementById('${id}'); el.value = ${JSON.stringify(v)}; el.dispatchEvent(new Event('input', {bubbles:true})); })()`);
  const sql = async q => (await fetch(BASE + '__sql', { method: 'POST', body: q })).json();
  const sv = async o => (await fetch(BASE + '__strava', { method: 'POST', body: o ? JSON.stringify(o) : '' })).json();
  const toast = () => ev(`(document.getElementById('toast') || {}).textContent || ''`);
  const yes = async () => { await wait(`document.getElementById('confirm-dialog').open`); await click('#cf-yes'); await api.sleep(300); };
  const rpcAnon = async (fn, args) => { const r = await fetch(BASE + 'rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: 'test-key', 'Content-Type': 'application/json' }, body: JSON.stringify(args) }); return [r.status, await r.json()]; };
  async function login(u, p) {
    await api.goto(BASE + '?now=' + NOW);
    await wait(`!document.getElementById('login-form').hidden`);
    await type('login-user', u); await type('login-pass', p);
    await click('#login-submit');
    await wait(`document.getElementById('profile-dialog').open`);
    await type('pr-10k', '45:00'); await click('#profile-submit');
    await wait(`!document.getElementById('v-plan').hidden`);
  }

  await api.mobile(390, 844);
  await login('jose', 'PruebaJose1!');
  ok(await ev(`!document.querySelector('[data-strava="connect"]')`), 'Strava parado: no se ofrece conectar');
  await ev(`localStorage.setItem(LS('strava-on'), '1'); renderStrava()`);
  await ev(`location.hash = '#progreso'`);
  ok(await wait(`document.querySelector('[data-strava="connect"]')`), 'botón Conectar con Strava');

  /* Conectar: la app manda a Strava con los datos correctos */
  await ev(`window.__goTo = u => { window.__went = u; }`);
  await click('[data-strava="connect"]');
  const went = await wait(`window.__went`);
  const q = new URL(went).searchParams;
  ok(/^https:\/\/www\.strava\.com\/oauth\/(mobile\/)?authorize\?/.test(went) && q.get('client_id') === '4242' && q.get('redirect_uri') === BASE + '?strava=1' && q.get('scope') === 'read,activity:read_all' && q.get('state'), 'URL de autorización ' + went);
  const state = q.get('state');

  /* Vuelta con un state falso: se rechaza */
  await api.goto(`${BASE}?strava=1&state=falso&code=good&scope=read,activity:read_all&now=${NOW}`);
  ok(await wait(`document.getElementById('toast').textContent.includes('no es válida')`), 'state falso rechazado');
  ok(await ev(`location.search === '' && location.hash === '#progreso'`), 'URL limpia tras volver');
  ok(!(await sql(`select 1 from app_private.strava_links`)).length, 'no se guarda nada');

  /* Cancelar en Strava */
  await ev(`sessionStorage.setItem(LS('strava-state'), 'x')`);
  await api.goto(`${BASE}?strava=1&state=x&error=access_denied&now=${NOW}`);
  ok(await wait(`document.getElementById('toast').textContent.includes('cancelado')`), 'cancelar avisa');

  /* Vuelta buena: conecta y sincroniza */
  await sv({ activities: [act(1001, '2026-12-17T17:30:00Z', { name: 'Rodaje suave', d: 10200 }), act(1002, '2026-12-16T18:00:00Z', { name: 'Bici', sport: 'Ride', d: 22000, t: 4500, hr: 0 })], streams: { 1001: stream(60, 138) } });
  await ev(`sessionStorage.setItem(LS('strava-state'), ${JSON.stringify(state)})`);
  await api.goto(`${BASE}?strava=1&state=${state}&code=good&scope=read,activity:read_all&now=${NOW}`);
  ok(await wait(`D.activities.length === 2`, 10000), 'dos actividades de Strava');
  ok(await wait(`document.querySelector('.strava-t') && document.getElementById('strava-box').textContent.includes('Jose Trail')`), 'muestra la cuenta conectada');
  const a1 = JSON.parse(await ev(`JSON.stringify(D.activities.find(a => a.ext === '1001'))`));
  ok(a1 && a1.id === 'st1001' && a1.src === 'strava' && a1.distM === 10200 && a1.durSec === 3600 && a1.sport === 'run' && a1.date === '2026-12-17', 'resumen de Strava ' + JSON.stringify(a1));
  ok(a1 && a1.zones && a1.zones.reduce((x, y) => x + y, 0) > 3500, 'zonas desde el pulso de Strava');
  ok(await ev(`(() => { const s = sessionOn('2026-12-17'); return s.done && s.doneBy === 'act' && s.act === 'st1001' && !s.late; })()`), 'rodaje del 17 marcado como hecho');
  ok(await ev(`!sessionOn('2026-12-16').done && !D.activities.find(a => a.ext === '1002').zones`), 'bici en día de fuerza: sin vincular');
  ok(await ev(`document.querySelector('#act-list .strava-link') && document.querySelector('#act-list .strava-link').href.endsWith('/activities/1001')`), 'enlace Ver en Strava');
  const row = (await sql(`select athlete_id, athlete_name, access_token, last_sync from app_private.strava_links l join app_private.users u on u.id = l.user_id where u.username = 'jose'`))[0];
  ok(row && Number(row.athlete_id) === 777 && row.access_token.startsWith('acc-') && row.last_sync, 'conexión guardada para jose');
  ok(!(await ev(`JSON.stringify(D)`)).includes('acc-') && !(await ev(`JSON.stringify(STRAVA)`)).includes('acc-'), 'la app nunca ve las claves');

  /* Seguridad: la API pública no da las claves */
  const tok = await ev('AUTH.token');
  const [st1, b1] = await rpcAnon('strava_srv_get', { p_token: tok });
  ok(st1 >= 400 && !JSON.stringify(b1).includes('acc-'), 'strava_srv_get prohibido con la clave pública: ' + st1);
  const [st2, b2] = await rpcAnon('strava_status', { p_token: tok });
  ok(st2 === 200 && b2.linked && !JSON.stringify(b2).includes('acc-'), 'strava_status sin claves');
  const f1 = await fetch(BASE + 'functions/v1/strava', { method: 'POST', body: JSON.stringify({ action: 'sync', token: 'inventado', schema: 'public' }) });
  ok(f1.status === 401, 'sincronizar sin sesión válida: 401');

  /* Sincronizar a mano: nada nuevo / algo nuevo / borrada no vuelve */
  await click('[data-strava="sync"]');
  ok(await wait(`document.getElementById('toast').textContent.includes('no hay actividades nuevas')`), 'sin novedades');
  await sv({ activities: [...(await sv()).activities, act(1003, '2026-12-17T07:00:00Z', { name: 'Fuerza', sport: 'WeightTraining', d: 0, t: 1800, hr: 0 })] });
  await click('[data-strava="sync"]');
  ok(await wait(`D.activities.length === 3`), 'llega la nueva');
  await click('[data-act-del="st1003"]'); await yes();
  ok(await wait(`D.activities.length === 2`), 'borrada');
  await click('[data-strava="sync"]'); await api.sleep(1500);
  ok(await ev(`!findActivity('st1003') && D.activities.length === 2`), 'la borrada no vuelve');
  const calls0 = (await sv()).calls.filter(c => c.includes('streams')).length;
  await click('[data-strava="sync"]'); await api.sleep(1500);
  ok((await sv()).calls.filter(c => c.includes('streams')).length === calls0, 'no vuelve a pedir el pulso de las que ya tiene');

  /* La misma salida ya importada desde el .fit no se duplica */
  await ev(`window.__GUASON_NOW__ = '2026-12-19T20:00:00'`);
  await ev(`(async () => { await openImport([new File([Uint8Array.from(atob('${makeFit({ start: '2026-12-19T08:00:00Z', minutes: 90 }).toString('base64')}'), c => c.charCodeAt(0))], 'larga.fit')]); document.getElementById('im-submit').click(); })()`);
  await wait(`D.activities.length === 3`);
  await sv({ activities: [...(await sv()).activities, act(1004, '2026-12-19T08:00:40Z', { name: 'Tirada larga', sport: 'TrailRun', t: 5400 })] });
  await click('[data-strava="sync"]'); await api.sleep(1500);
  ok(await ev(`D.activities.length === 3 && D.activities.find(a => a.src === 'fit').ext === '1004'`), 'duplicado del .fit: no se repite y enlaza con Strava');

  /* Token caducado → se renueva solo */
  await sql(`update app_private.strava_links set expires_at = 0`);
  await sv({ refreshed: 0, activities: [...(await sv()).activities, act(1005, '2026-12-19T18:00:00Z', { t: 1200 })] });
  await click('[data-strava="sync"]');
  ok(await wait(`D.activities.length === 4`), 'sincroniza con el token caducado');
  console.log('renovaciones:', (await sv()).refreshed);
  ok((await sv()).refreshed >= 1 && (await sql(`select access_token from app_private.strava_links`))[0].access_token === 'acc-r', 'token renovado y guardado');

  /* Strava retira el permiso → se avisa y se quita la conexión */
  await sv({ revoked: true });
  await click('[data-strava="sync"]');
  ok(await wait(`document.getElementById('toast').textContent.includes('retirado el permiso')`), 'aviso de permiso retirado');
  ok(await wait(`document.querySelector('[data-strava="connect"]')`), 'vuelve a ofrecer conectar');
  ok(!(await sql(`select 1 from app_private.strava_links`)).length, 'conexión borrada');
  ok(await ev(`D.activities.length === 4`), 'las actividades se quedan');

  /* Reconectar y desconectar a mano */
  await sv({ revoked: false, deauth: 0 });
  await ev(`sessionStorage.setItem(LS('strava-state'), 'zz')`);
  await api.goto(`${BASE}?strava=1&state=zz&code=good&scope=read,activity:read_all&now=2026-12-19T20:00:00`);
  ok(await wait(`document.querySelector('[data-strava="disconnect"]')`, 10000), 'reconectado');
  await click('[data-strava="disconnect"]'); await yes();
  ok(await wait(`document.querySelector('[data-strava="connect"]')`), 'desconectado');
  ok((await sv()).deauth === 1 && !(await sql(`select 1 from app_private.strava_links`)).length, 'se avisa a Strava y se borra');

  /* Permiso sin acceso a actividades */
  await ev(`sessionStorage.setItem(LS('strava-state'), 'yy')`);
  await api.goto(`${BASE}?strava=1&state=yy&code=good&scope=read&now=2026-12-19T20:00:00`);
  ok(await wait(`document.getElementById('toast').textContent.includes('permitir el acceso a tus actividades')`), 'sin permiso de actividades: aviso');

  /* Cada usuario tiene su conexión */
  await ev(`sessionStorage.setItem(LS('strava-state'), 'ww')`);
  await api.goto(`${BASE}?strava=1&state=ww&code=good&scope=read,activity:read_all&now=2026-12-19T20:00:00`);
  await wait(`document.querySelector('[data-strava="disconnect"]')`, 10000);
  await wait(`!SYNC.dirty && !SYNC.inflight`, 10000);
  await ev(`localStorage.clear(); sessionStorage.clear(); localStorage.setItem(LS('strava-on'), '1')`);
  await login('alejandro', 'PruebaAlejandro1!');
  await ev(`location.hash = '#progreso'`);
  ok(await wait(`document.querySelector('[data-strava="connect"]')`), 'alejandro no ve la cuenta de jose');
  ok(await ev(`D.activities.length === 0`), 'ni sus actividades');
  const links = await sql(`select u.username from app_private.strava_links l join app_private.users u on u.id = l.user_id`);
  ok(links.length === 1 && links[0].username === 'jose', 'una conexión, de jose');
  const ev2 = await sql(`select type from app_private.events where type like 'strava%' order by created_at`);
  ok(ev2.some(e => e.type === 'strava_link') && ev2.some(e => e.type === 'strava_unlink') && ev2.some(e => e.type === 'strava_sync'), 'registro de uso: ' + ev2.map(e => e.type).join(','));

  console.log('errores JS:', JSON.stringify(api.errors));
  ok(!api.errors.length, 'sin errores JS');
  console.log(`${pass} OK, ${fail} FAIL`);
}
