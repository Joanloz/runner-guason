// Paso 4 (pantallas): «Qué cambia» en lugar de la congelación, fijar/desfijar, viaje/vacaciones, dolor o molestia,
// diagnóstico del test (Aplicar / Editar y aplicar / Mantener) y «Añadir entreno» con el catálogo completo.
const BASE = 'http://localhost:8790/';
const SHOTS = process.env.SHOTS || '';
export default async function (api) {
  let pass = 0, fail = 0;
  const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const ev = e => api.eval(e);
  async function wait(expr, ms = 8000) {
    for (let t = 0; t < ms; t += 100) { const v = await ev(expr); if (v && !String(v).startsWith('EXC')) return v; await api.sleep(100); }
    return false;
  }
  const J = async e => { const v = await ev(`JSON.stringify(${e})`); try { return JSON.parse(v); } catch { console.log('EVAL', v); return null; } };
  const click = sel => ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'NO'; el.click(); return 'ok'; })()`);
  const type = (id, v) => ev(`(() => { const el = document.getElementById('${id}'); el.value = ${JSON.stringify(v)}; el.dispatchEvent(new Event('input', {bubbles:true})); })()`);
  const pick = (id, v) => ev(`(() => { const el = document.getElementById('${id}'); el.value = ${JSON.stringify(v)}; el.dispatchEvent(new Event('change', {bubbles:true})); })()`);
  const radio = (name, v) => ev(`(() => { const el = document.querySelector('input[name="${name}"][value="${v}"]'); el.checked = true; el.dispatchEvent(new Event('change', {bubbles:true})); })()`);
  const text = id => ev(`document.getElementById('${id}').textContent.replace(/\\s+/g, ' ')`);
  const toast = () => ev(`(document.querySelector('.toast') || {}).textContent || ''`);
  const shot = async (name, sel) => { if (!SHOTS) return; if (sel) await ev(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: 'start' })`); await api.sleep(250); await api.shot(`${SHOTS}/${name}.png`, 390, 844); };
  const synced = () => wait(`!SYNC.dirty && !SYNC.inflight`, 10000);
  await api.mobile(390, 844);

  console.log('== Alta: trail, martes 5 de enero');
  await api.goto(`${BASE}?now=2027-01-05T08:00:00`);
  await wait(`!document.getElementById('login-form').hidden`);
  await type('login-user', 'jose'); await type('login-pass', 'PruebaJose1!');
  await click('#login-submit');
  await wait(`document.getElementById('profile-dialog').open`);
  await type('pr-10k', '45:00');
  await click('#profile-submit');
  ok(await wait(`!document.getElementById('v-plan').hidden && D.months['2027-01']`), 'plan generado');
  ok(!/congelad/i.test(await ev(`document.body.innerText`)), 'ya no aparece «congelado» en la pantalla');

  console.log('== Fijar y «Qué cambia» al editar el perfil');
  const pinId = await ev(`(() => { const s = D.months['2027-01'].sessions.find(s => s.date > todayKey() && !s.extra); return s.id; })()`);
  await ev(`(() => { const d = document.querySelector('details[data-sid="${pinId}"]'); d.open = true; const w = d.closest('details.week'); if (w) w.open = true; })()`);
  ok(await wait(`document.querySelector('details[data-sid="${pinId}"] [data-act=pin]')`), 'botón «Fijar» en la sesión');
  await click(`details[data-sid="${pinId}"] [data-act=pin]`);
  ok(await wait(`findSession('${pinId}').s.pinned && document.querySelector('details[data-sid="${pinId}"] .tag.pin')`), 'fijada, con su etiqueta');
  ok(/no la cambiará/.test(await toast()), 'aviso al fijar');
  const pinSnap = await ev(`JSON.stringify(findSession('${pinId}').s)`);
  await ev(`openProfile()`);
  ok(await wait(`document.getElementById('profile-dialog').open && /se reajusta desde mañana/.test(document.getElementById('redo-note').textContent)`), 'el perfil avisa de que reajusta desde mañana (sin casilla de rehacer)');
  await radio('days', '5');
  await click('#profile-submit');
  await wait(`!document.getElementById('profile-dialog').open`);
  ok(await wait(`/entrenos? ajustados? desde mañana/.test(document.querySelector('.toast') ? document.querySelector('.toast').textContent : '')`), 'al guardar el perfil, lo futuro cambia sin esperar a fin de mes · ' + await toast());
  ok(await ev(`JSON.stringify(findSession('${pinId}').s)`) === pinSnap, 'la sesión fijada no cambia');
  ok(await wait(`!document.getElementById('reconcile-card').hidden`), 'tarjeta «Qué cambia»');
  const rc = await text('reconcile-card');
  ok(/Qué cambia/.test(rc) && /Has cambiado el perfil/.test(rc) && /→|Nuevo|Quitado/.test(rc), 'lista lo que cambia · ' + rc.slice(0, 140));
  ok(/Respetadas/.test(rc) && /fijada/.test(rc), 'y lo que se respeta (fijada)');
  await shot('80-que-cambia', '#reconcile-card');
  await click('[data-rc=ok]');
  ok(await wait(`document.getElementById('reconcile-card').hidden`), '«Entendido» la oculta');
  await click(`details[data-sid="${pinId}"] [data-act=pin]`);
  ok(await wait(`!findSession('${pinId}').s.pinned`), 'desfijar');

  console.log('== Viaje / vacaciones');
  await click('[data-run=vac]');
  ok(await wait(`document.getElementById('vac-dialog').open`), 'diálogo de vacaciones');
  await radio('vacLen', 'd7'); await type('vac-start', '2027-01-18'); await radio('vacMode', 'off');
  ok(await ev(`document.getElementById('vac-end').value === '2027-01-24' && document.getElementById('vac-end').disabled`), '7 días: la vuelta se calcula sola');
  const vp = await text('vac-preview');
  ok(/7 días/.test(vp) && /se quitan/.test(vp) && /Vuelta progresiva/.test(vp) && /sin series/.test(vp), 'vista previa: entrenos que se quitan y vuelta progresiva · ' + vp);
  await radio('vacLen', 'd30');
  ok(/tope de seguridad estricto/.test(await text('vac-preview')), '30 días sin entrenar: avisa del tope estricto');
  await radio('vacLen', 'finde');
  ok(await ev(`(() => { const s = document.getElementById('vac-start').value; return weekdayIdx(s) === 5 && document.getElementById('vac-end').value === addDays(s, 1); })()`), 'finde: sábado y domingo');
  await radio('vacLen', 'free'); await type('vac-start', '2027-01-18'); await type('vac-end', '2027-01-17');
  ok(await ev(`document.getElementById('vac-submit').disabled && /antes de la salida/.test(document.getElementById('err-vac-end').textContent)`), 'libre: valida las fechas');
  await radio('vacLen', 'd7'); await type('vac-start', '2027-01-18');
  await shot('81-vacaciones');
  await click('#vac-submit');
  ok(await wait(`!document.getElementById('vac-dialog').open && D.vacations.length === 1`), 'vacaciones guardadas');
  ok(await ev(`D.months['2027-01'].sessions.filter(s => !s.extra && s.date >= '2027-01-18' && s.date <= '2027-01-24').length === 0`), 'esos días sin entrenos');
  ok(/Vacaciones sin entrenar/.test(await text('run-card')), 'aviso en la ficha del plan');
  ok(/Viaje o vacaciones/.test(await text('reconcile-card')), '«Qué cambia» explica el reajuste por vacaciones');
  await click('[data-run=vac]');
  await wait(`document.getElementById('vac-dialog').open && document.querySelector('[data-vdel]')`);
  await click('[data-vedit]');
  await radio('vacMode', 'flex');
  await click('#vac-submit');
  ok(await wait(`!document.getElementById('vac-dialog').open && D.vacations.length === 1 && D.vacations[0].mode === 'flex'`), 'editar: pasa a flexibles');
  ok(await ev(`D.months['2027-01'].sessions.filter(s => s.date >= '2027-01-18' && s.date <= '2027-01-24').every(s => s.opt)`), 'flexibles: suaves y opcionales');
  await click('[data-run=vac]'); await wait(`document.querySelector('[data-vdel]')`);
  await click('[data-vdel]');
  ok(await wait(`D.vacations.length === 0 && D.months['2027-01'].sessions.some(s => s.date >= '2027-01-18' && s.date <= '2027-01-24' && !s.opt)`), 'quitar vacaciones: vuelve el plan');
  await ev(`document.getElementById('vac-dialog').close()`);

  console.log('== Dolor o molestia');
  await click('[data-run=injury]');
  ok(await wait(`document.getElementById('inj-dialog').open && document.getElementById('inj-clear').hidden`), 'diálogo de molestia');
  await type('inj-area', 'rodilla'); await pick('inj-pain', '5'); await radio('inj24', 'ok');
  const ip = await text('inj-preview');
  ok(/Próximos entrenos/.test(ip) && /→/.test(ip) && /(Aquajogging|Bici|Natación)/.test(ip), 'vista previa de las alternativas · ' + ip.slice(0, 160));
  await shot('82-molestia');
  await click('#inj-submit');
  ok(await wait(`!document.getElementById('inj-dialog').open && injuryActive()`), 'molestia guardada');
  ok(await ev(`Object.values(D.months).flatMap(m => m.sessions).filter(s => !s.extra && s.date > todayKey() && s.date <= addDays(todayKey(), 10) && !protectedWhy(s)).every(s => s.impact === 'none')`), 'los próximos 10 días, sin impacto');
  ok(/Molestia en rodilla · dolor 5\/10/.test(await text('run-card')), 'estado en la ficha del plan');
  await click('[data-run=injury]');
  await wait(`document.getElementById('inj-dialog').open && !document.getElementById('inj-clear').hidden`);
  await click('#inj-clear');
  ok(await wait(`!injuryActive() && !/Molestia en rodilla/.test(document.getElementById('run-card').textContent)`), '«Ya estoy bien»: alta y vuelve la carrera');

  console.log('== Diagnóstico del test');
  // Hoy toca test: al marcarlo sin archivo, «falta el archivo».
  await ev(`(() => { const s = sessionOn(todayKey()); Object.assign(s, makeTestSession('5k', ctxFor(D.profile)), { dur: '≈ 50′' }); save(); rerender(); })()`);
  await click('#today-actions [data-act=done]');
  ok(await wait(`!document.getElementById('testp-card').hidden && /falta el archivo/.test(document.getElementById('testp-card').textContent)`), 'test marcado sin archivo: «falta el archivo»');
  ok(await ev(`!!document.querySelector('#testp-card [data-tp=file]')`), 'botón para subir el archivo');
  // Propuesta lista (como si hubiera llegado el archivo).
  await ev(`(() => { const s = sessionOn(todayKey()); const a = { id: 'act-t', durSec: 2400, distM: 8000, ascM: 0, avgHr: 165, eff: { p: 300, hr: 165, ef: 1.62, dec: 2.1 }, best: { k5: { sec: 1500, hr: 166 }, k1: { sec: 290, hr: 170 } } };
    D.tests = [testProposalFor(s, a)]; save(); rerender(); })()`);
  ok(await wait(`document.querySelector('#testp-card .tp-table') && document.querySelectorAll('#testp-card .tp-table tbody tr').length === 7`), 'tabla con umbral y las 6 zonas (ahora → propuesta)');
  const tc = await text('testp-card');
  ok(/5'00/.test(tc) && /165/.test(tc) && /m\/latido/.test(tc) && /Aplicar/.test(tc) && /Editar y aplicar/.test(tc) && /Mantener/.test(tc), 'métricas y botones · ' + tc.slice(0, 160));
  await shot('83-test', '#testp-card');
  await click('#testp-card [data-tp=edit]');
  ok(await wait(`!document.getElementById('tp-edit').hidden`), '«Editar y aplicar» muestra los valores');
  await type('tp-lthr', '162'); await type('tp-pace', "5'15");
  await click('#testp-card [data-tp=edit]');
  ok(await wait(`D.profile.lthr === 162 && D.profile.ltPace === 315 && D.tests[0].status === 'applied' && document.getElementById('testp-card').hidden`), 'aplica los valores editados y recalcula zonas');
  ok(await ev(`JSON.stringify(D.profile.hrZ) === JSON.stringify(hrBoundsStd({ ...D.profile, lthr: 162 }))`), 'zonas de FC con la FC editada');
  await ev(`(() => { const s = sessionOn(todayKey()); D.tests.push({ ...testProposalFor({ ...s, id: 'otro' }, { id: 'b', durSec: 2400, distM: 8000, ascM: 0, avgHr: 160, best: { k5: { sec: 1450, hr: 168 } } }), status: 'ready' }); save(); rerender(); })()`);
  await wait(`!document.getElementById('testp-card').hidden`);
  await click('#testp-card [data-tp=keep]');
  ok(await wait(`document.getElementById('testp-card').hidden && D.profile.lthr === 162`), '«Mantener» no cambia nada');

  console.log('== Añadir entreno: catálogo completo');
  await ev(`openExtra('2027-01-07')`);
  await wait(`document.getElementById('extra-dialog').open`);
  const opts = await J(`[...document.getElementById('xt-type').options].map(o => o.value)`);
  ok(['bike', 'swim', 'aquajog', 'elliptical', 'row', 'mobility', 'strength', 'series', 'ostrength', 'mock', 'hills', 'intervals', 'xrace', 'custom'].every(t => opts.includes(t)), 'todos los tipos sin ocultar por módulo · ' + opts.length);
  ok(await ev(`document.querySelectorAll('#xt-type optgroup').length >= 5`), 'agrupados (carrera, calidad, fuerza, sin impacto, oposición…)');
  await pick('xt-type', 'bike'); await type('xt-dur', '75');
  ok(await ev(`!document.getElementById('xt-custom').hidden && document.getElementById('xt-up-f').hidden`), 'bici: duración y zona, sin D+');
  await shot('84-anadir-catalogo');
  await click('#xt-submit');
  ok(await wait(`dayList('2027-01-07').some(s => s.extra && s.type === 'bike' && s.kind === 'cross' && s.impact === 'none' && s.durMin === 75)`), 'bici añadida sin impacto');
  await ev(`openExtra('2027-01-08')`); await wait(`document.getElementById('extra-dialog').open`);
  await pick('xt-type', 'strength');
  ok(await ev(`!document.getElementById('xt-var-f').hidden`), 'fuerza: elegir variante A/B/C');
  await pick('xt-var', 'C');
  await click('#xt-submit');
  ok(await wait(`dayList('2027-01-08').some(s => s.extra && s.strengthPack && s.strengthPack.v === 'C')`), 'fuerza variante C');
  await ev(`openExtra('2027-01-09')`); await wait(`document.getElementById('extra-dialog').open`);
  await pick('xt-type', 'series');
  ok(await ev(`/Series|1000/.test(document.getElementById('xt-preview').textContent)`), 'una sesión de oposición también en trail');
  await pick('xt-type', 'swim'); await click('#xt-submit');
  ok(await wait(`dayList('2027-01-09').some(s => s.extra && s.type === 'swim')`), 'natación añadida');
  const hard = await ev(`D.months['2027-01'].sessions.find(s => !s.extra && s.kind === 'hard' && s.date > todayKey()).date`);
  await ev(`openExtra('${hard}')`); await wait(`document.getElementById('extra-dialog').open`);
  await pick('xt-type', 'intervals');
  ok(await wait(`!document.getElementById('xt-warn').hidden && /exigentes/.test(document.getElementById('xt-warn').textContent)`), 'aviso antilesión al apilar dos cargas altas');
  await pick('xt-type', 'elliptical');
  ok(await ev(`document.getElementById('xt-warn').hidden`), 'una elíptica suave no avisa');
  await ev(`document.getElementById('extra-dialog').close()`);

  console.log('== Servidor');
  await synced();
  const sd = (await (await fetch(BASE + '__sql', { method: 'POST', body: `select data from app_private.user_state s join app_private.users u on u.id = s.user_id where u.username = 'jose'` })).json())[0].data;
  ok(sd.v === 11 && sd.profile.lthr === 162 && sd.tests.some(t => t.status === 'applied') && sd.lastReconcileLog && sd.injury && sd.injury.active === false, 'servidor con zonas aplicadas, registro y molestia');
  console.log(`${pass} OK, ${fail} FAIL`);
}
