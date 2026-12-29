// Planes: actualización desde la versión de producción, diseñador, biblioteca
const DATA6 = 11;
// (editar, duplicar, archivar), empezar, pausar, retomar, finalizar y entorno de pruebas.
const BASE = 'http://localhost:8790/';
export default async function (api) {
  let pass = 0, fail = 0;
  const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const ev = e => api.eval(e);
  async function wait(expr, ms = 8000) {
    for (let t = 0; t < ms; t += 100) { const v = await ev(expr); if (v && !String(v).startsWith('EXC')) return v; await api.sleep(100); }
    return false;
  }
  const click = sel => ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'NO ' + ${JSON.stringify(sel)}; el.click(); return 'ok'; })()`);
  const type = (id, v) => ev(`(() => { const el = document.getElementById('${id}'); el.value = ${JSON.stringify(v)}; el.dispatchEvent(new Event('input', {bubbles:true})); return 'ok'; })()`);
  const pick = (name, v) => ev(`(() => { const el = document.querySelector('input[name="${name}"][value="${v}"]'); el.checked = true; el.dispatchEvent(new Event('input', {bubbles:true})); return 'ok'; })()`);
  const sql = async q => (await fetch(BASE + '__sql', { method: 'POST', body: q })).json();
  const serverData = async () => (await sql(`select data from app_private.user_state s join app_private.users u on u.id = s.user_id where u.username = 'jose'`))[0].data;
  const yes = async () => { await wait(`document.getElementById('confirm-dialog').open`); await click('#cf-yes'); await api.sleep(200); };
  const synced = () => wait(`!SYNC.dirty && !SYNC.inflight`, 10000);
  const at = async (url) => { await api.goto(url); await wait(`typeof D !== 'undefined' && D && D.profile && document.getElementById('boot').hidden`); await api.sleep(400); };
  await api.mobile(390, 844);

  /* ---------- 1. Datos creados con la versión de producción ---------- */
  await api.goto(BASE + 'old/?now=2026-12-10T09:00:00');
  await wait(`!document.getElementById('login-form').hidden`);
  await type('login-user', 'jose'); await type('login-pass', 'PruebaJose1!');
  await click('#login-remember');
  await ev(`document.getElementById('login-remember').checked = true`);
  await click('#login-submit');
  await wait(`document.getElementById('profile-dialog').open`);
  await type('pr-10k', '45:00');
  await click('#profile-submit');
  await wait(`!document.getElementById('v-plan').hidden`);
  await click('#today-actions [data-act=done]');
  await ev(`(() => { D.library.push(sanitizePlan({ name: 'Plan viejo', module: 'trail', dist: 40, elev: 2000, days: 4 })); save(); })()`);
  await wait(`!SYNC.dirty && !SYNC.inflight`, 10000);
  let sd = await serverData();
  ok(sd.v === 3 && sd.library.length === 1, 'producción guarda formato 3');
  const doneId = sd.months['2026-12'].sessions.find(s => s.done).id;

  /* ---------- 2. Se abre la versión nueva en el mismo móvil ---------- */
  await at(BASE + '?now=2026-12-10T10:00:00');
  ok(await ev(`AUTH && AUTH.user.username === 'jose'`), 'sigue con la sesión iniciada');
  ok(await ev(`D.v === DATA_V && D.run.status === 'active' && D.run.startedAt === '2026-12-10'`), 'migrado: plan en curso activo');
  ok(await ev(`findSession(${JSON.stringify(doneId)}) && findSession(${JSON.stringify(doneId)}).s.done`), 'conserva el entreno hecho');
  ok(await ev(`D.library.length === 1 && D.library[0].name === 'Plan viejo' && D.library[0].archived === false`), 'conserva la biblioteca');
  ok(await ev(`!document.getElementById('run-card').hidden && document.getElementById('run-card').textContent.includes('Plan en curso')`), 'tarjeta del plan en curso');
  await ev(`save()`); await synced();
  sd = await serverData();
  ok(sd.v === DATA6 && sd.run && sd.run.status === 'active' && sd.months['2026-12'].sessions.some(s => s.id === doneId && s.done), 'servidor en formato 4 sin perder datos');

  /* ---------- 3. Un móvil con la versión vieja no puede pisar los datos nuevos ---------- */
  await at(BASE + 'old/?now=2026-12-10T11:00:00');
  await ev(`(() => { D.profile.weight = 80; D.profile.updatedAt = Date.now(); save(); })()`);
  await api.sleep(2500);
  sd = await serverData();
  ok(sd.v === DATA6 && sd.run && sd.run.status === 'active' && sd.profile.weight !== 80, 'versión vieja rechazada (outdated)');
  // Volver a la nueva: la caché local la dejó la vieja (formato 3), pero el servidor manda
  await ev(`localStorage.removeItem('guason-cache:' + AUTH.user.id)`);
  await at(BASE + '?now=2026-12-10T12:00:00');
  ok(await ev(`D.v === DATA_V && D.run.status === 'active'`), 'nueva recupera formato 4 del servidor');

  /* ---------- 4. Diseñador ---------- */
  await ev(`location.hash = '#disenar'`);
  ok(await wait(`!document.getElementById('v-design').hidden`), 'vista diseñar');
  ok(await ev(`document.querySelector('.tabbar [data-route=biblioteca]').classList.contains('active') && document.querySelector('#v-design .seg [data-route=disenar]').getAttribute('aria-pressed') === 'true'`), 'pestaña Planes activa');
  await type('dz-name', 'Ultra Pirineo');
  await pick('dz-module', 'trail');
  await type('dz-dist', '60'); await type('dz-elev', '3500');
  await pick('dz-days', '5');
  ok(await ev(`dz.layout.join() === LAYOUTS.trail[5].join() && document.querySelectorAll('#dz-week select').length === 7`), 'semana tipo de 5 días');
  // Martes: cuestas → seguidas de lunes cuestas: aviso de carga
  await ev(`(() => { const s = document.getElementById('dz-wd1'); s.value = 'hills'; s.dispatchEvent(new Event('input', {bubbles:true})); })()`);
  ok(await wait(`document.getElementById('dz-warn').textContent.includes('carga alta seguidos')`), 'aviso de dos días duros seguidos');
  await ev(`(() => { const s = document.getElementById('dz-wd1'); s.value = 'strength'; s.dispatchEvent(new Event('input', {bubbles:true})); })()`);
  // Miércoles a descanso y jueves a técnica: semana a medida de 4 días
  await ev(`(() => { const s = document.getElementById('dz-wd2'); s.value = 'rest'; s.dispatchEvent(new Event('input', {bubbles:true})); })()`);
  ok(await ev(`document.querySelector('input[name="dz-days"]:checked').value === '4' && document.getElementById('dz-count').textContent.startsWith('4')`), 'días recalculados');
  ok(await ev(`document.querySelectorAll('#dz-preview .day').length === 7 && document.getElementById('dz-preview').textContent.includes('Descanso')`), 'vista previa');
  await click('#dz-save');
  ok(await wait(`location.hash === '#biblioteca' && D.library.length === 2`), 'guardado en biblioteca');
  const pid = await ev(`D.library.find(p => p.name === 'Ultra Pirineo').id`);
  ok(await ev(`(() => { const p = findPlan(${JSON.stringify(pid)}); return p.layout && p.layout[2] === 'rest' && p.days === 4 && p.dist === 60; })()`), 'plan con semana a medida');
  ok(await ev(`document.getElementById('lib-list').textContent.includes('Semana a medida')`), 'etiqueta semana a medida');

  /* ---------- 5. Biblioteca: editar, duplicar, archivar ---------- */
  await click(`.lib-card[data-id="${pid}"]`);
  ok(await wait(`document.getElementById('plan-dialog').open && document.getElementById('pd-week').textContent.includes('Descanso')`), 'detalle con semana');
  await click('#pd-dup');
  ok(await wait(`location.hash.startsWith('#disenar/') && document.getElementById('dz-name').value === 'Ultra Pirineo (copia)'`), 'duplicar abre el diseñador con la copia');
  const cid = await ev(`location.hash.split('/')[1]`);
  ok(await ev(`dz.layout[2] === 'rest'`), 'la copia parte de la semana del original');
  await type('dz-name', 'Ultra Pirineo B');
  await click('#dz-save');
  await wait(`location.hash === '#biblioteca'`);
  ok(await ev(`findPlan(${JSON.stringify(cid)}).name === 'Ultra Pirineo B' && D.library.length === 3`), 'copia editada');
  await click(`.lib-card[data-id="${cid}"]`); await wait(`document.getElementById('plan-dialog').open`);
  await click('#pd-arch');
  ok(await wait(`findPlan(${JSON.stringify(cid)}).archived === true && !document.querySelector('.lib-card[data-id="${cid}"]')`), 'archivado y oculto');
  await click('.chip[data-show=archived]');
  ok(await wait(`document.querySelector('.lib-card[data-id="${cid}"]') && document.getElementById('lib-arch-n').textContent === '(1)'`), 'visible en archivados');
  await click(`.lib-card[data-id="${cid}"]`); await wait(`document.getElementById('plan-dialog').open`);
  await click('#pd-arch');
  ok(await wait(`findPlan(${JSON.stringify(cid)}).archived === false`), 'desarchivado');
  await click('.chip[data-show=active]');

  /* ---------- 6. Empezar un plan (sustituye al actual) ---------- */
  await click(`.lib-card[data-id="${pid}"]`); await wait(`document.getElementById('plan-dialog').open`);
  await click('#pd-apply');
  ok(await wait(`document.getElementById('start-dialog').open && !document.getElementById('st-replace').hidden`), 'diálogo empezar avisa de que sustituye');
  await click('#st-submit');
  ok(await wait(`location.hash === '#plan' && D.run.planId === ${JSON.stringify(pid)} && D.run.status === 'active'`), 'plan empezado');
  ok(await ev(`D.runs.length === 1 && D.runs[0].reason === 'replaced' && D.runs[0].done === 1`), 'el anterior pasa al historial');
  ok(await ev(`findSession(${JSON.stringify(doneId)}).s.done`), 'lo hecho antes se conserva');
  const lay = await ev(`JSON.stringify(D.months['2026-12'].sessions.filter(s => s.date > '2026-12-10' && s.date <= '2026-12-20').map(s => [weekdayIdx(s.date), s.type]))`);
  const L = JSON.parse(lay);
  ok(L.length && L.every(([wd]) => wd !== 2) && L.some(([wd, t]) => wd === 3 && t === 'threshold'), 'sesiones con la semana a medida ' + lay);
  ok(await ev(`D.months['2026-12'].phase === 'start' && D.months['2026-12'].planName === 'Ultra Pirineo'`), 'fase de inicio del plan nuevo');
  ok(await ev(`document.getElementById('run-name').textContent === 'Ultra Pirineo'`), 'nombre en la tarjeta');
  await click(`.lib-card[data-id="${pid}"]`);
  await ev(`location.hash = '#biblioteca'`); await wait(`!document.getElementById('v-lib').hidden`);
  await click(`.lib-card[data-id="${pid}"]`); await wait(`document.getElementById('plan-dialog').open`);
  ok(await ev(`document.getElementById('pd-apply').disabled`), 'no se puede empezar otra vez el que está en curso');
  await click('#pd-arch');
  ok(await wait(`document.getElementById('toast-txt').textContent.includes('finalízalo')`), 'no se archiva el plan en curso');
  await ev(`document.getElementById('plan-dialog').close()`);
  await ev(`location.hash = '#plan'`); await api.sleep(300);

  /* ---------- 7. Pausar ---------- */
  const pendingBefore = await ev(`D.months['2026-12'].sessions.filter(s => s.date >= '2026-12-10' && !s.done).length`);
  await click('#run-card [data-run=pause]');
  ok(await wait(`document.getElementById('pause-dialog').open`), 'pregunta el motivo');
  await click('input[name=pauseReason][value=break]');
  await click('#pz-submit');
  ok(await wait(`D.run.status === 'paused' && D.run.pausedAt === '2026-12-10' && D.run.pauseReason === 'break'`), 'pausado (parón)');
  ok(await ev(`D.months['2026-12'].sessions.filter(s => s.date >= '2026-12-10' && !s.done).length === 0`) && pendingBefore > 0, 'quita lo pendiente');
  ok(await ev(`document.getElementById('run-card').textContent.toLowerCase().includes('parón · en pausa desde hoy') && !!document.querySelector('#run-card [data-run=resume]')`), 'tarjeta en pausa');
  await ev(`location.hash = '#calendario'`); await wait(`!document.getElementById('v-cal').hidden`);
  ok(await ev(`document.querySelector('[data-day="2026-12-15"]').classList.contains('paused')`), 'calendario marca la pausa');
  await synced();

  /* ---------- 8. 20 días después: sigue en pausa; al retomar, reenganche ---------- */
  await at(BASE + '?now=2026-12-30T09:00:00#plan');
  ok(await ev(`D.run.status === 'paused' && !D.months['2027-01']`), 'en pausa no genera meses');
  ok(await ev(`monthStats(D.months['2026-12'], '2026-12-30').missed === 0`), 'los días de pausa no cuentan como no realizados');
  await click('#run-card [data-run=resume]');
  ok(await wait(`D.run.status === 'active'`), 'retomado');
  ok(await ev(`D.run.pauses.length === 1 && D.run.pauses[0].from === '2026-12-10' && D.run.pauses[0].to === '2026-12-29' && D.run.pauses[0].reason === 'break' && !D.run.pauseReason`), 'pausa registrada con motivo');
  ok(await ev(`D.months['2026-12'].phase === 'reload'`), 'reenganche tras 20 días');
  ok(await ev(`!!D.months['2027-01']`), 'genera enero al llegar al cierre');
  ok(await ev(`runStats(D.run).pausedDays === 20`), '20 días en pausa');

  /* ---------- 9. Finalizar ---------- */
  await click('#run-card [data-run=finish]');
  await yes();
  ok(await wait(`D.run.status === 'finished' && D.runs.length === 2`), 'finalizado');
  ok(await ev(`!D.months['2027-01'] && D.deleted['month:2027-01'] > 0`), 'quita el mes siguiente sin entrenos hechos');
  ok(await wait(`!document.getElementById('no-run').hidden && document.getElementById('month-card').hidden && document.getElementById('no-run').textContent.includes('Ultra Pirineo')`), 'estado sin plan con historial');
  ok(await ev(`D.months['2026-12'].closed && findSession(${JSON.stringify(doneId)}).s.done`), 'mes cerrado, historial intacto');
  await synced();
  await at(BASE + '?now=2026-12-30T10:00:00#plan');
  ok(await ev(`D.run.status === 'finished' && !D.months['2027-01']`), 'finalizado no genera meses al reabrir');

  /* ---------- 10. Empezar con fecha futura ---------- */
  await ev(`location.hash = '#biblioteca'`); await wait(`!document.getElementById('v-lib').hidden`);
  await click(`.lib-card[data-id="${cid}"]`); await wait(`document.getElementById('plan-dialog').open`);
  await click('#pd-apply'); await wait(`document.getElementById('start-dialog').open`);
  ok(await ev(`document.getElementById('st-replace').hidden`), 'sin plan abierto no avisa');
  await ev(`document.getElementById('st-date').value = '2027-01-05'`);
  await click('#st-submit');
  ok(await wait(`D.run.status === 'active' && D.run.startedAt === '2027-01-05' && !D.months['2027-01']`), 'programado para enero');
  ok(await ev(`document.getElementById('run-card').textContent.includes('Plan programado')`), 'tarjeta de plan programado');
  await synced();
  await at(BASE + '?now=2027-01-03T09:00:00#plan');
  const jan = await ev(`JSON.stringify(D.months['2027-01'] && { phase: D.months['2027-01'].phase, first: D.months['2027-01'].sessions[0].date })`);
  ok(jan && JSON.parse(jan).phase === 'start' && JSON.parse(jan).first >= '2027-01-05', 'enero empieza el día 5 en fase de inicio ' + jan);
  ok(await ev(`document.getElementById('today-title').textContent === 'Aún no ha empezado'`), 'hoy: aún no ha empezado');

  /* ---------- 11. Mezcla entre dispositivos con sesiones borradas ---------- */
  ok(await ev(`(() => {
    const a = clone(D), b = clone(D), s = a.months['2027-01'].sessions[0];
    a.months['2027-01'].sessions.shift(); a.deleted[s.id] = Date.now();
    const m = mergeData(a, normalizeData(b));
    return !m.months['2027-01'].sessions.some(x => x.id === s.id);
  })()`), 'la mezcla no resucita sesiones borradas');
  ok(await ev(`(() => { const a = clone(D); a.run.status = 'paused'; a.run.updatedAt = Date.now() + 5000; return mergeData(a, normalizeData(clone(D))).run.status === 'paused'; })()`), 'la mezcla respeta el estado más reciente del plan');

  /* ---------- 12. Perfil: cambiar días quita la semana a medida ---------- */
  await ev(`(() => { D.profile.layout = findPlan(${JSON.stringify(cid)}).layout; D.profile.days = 4; })()`);
  await click('[data-open=profile]');
  await wait(`document.getElementById('profile-dialog').open`);
  await ev(`document.querySelector('input[name="days"][value="5"]').checked = true`);
  await click('#profile-submit');
  ok(await wait(`!document.getElementById('profile-dialog').open && D.profile.layout === null && D.profile.days === 5`), 'cambiar días vuelve a la semana recomendada');

  /* ---------- 14. Móvil con la versión vieja abierta durante la actualización ---------- */
  await ev(`(() => { const p = findPlan(${JSON.stringify(pid)}); p.archived = true; p.updatedAt = Date.now(); save(); })()`);
  await synced();
  await at(BASE + 'old/?now=2027-01-03T10:00:00');
  await ev(`(() => { D.profile.weight = 81; D.profile.updatedAt = Date.now(); const p = D.library.find(x => x.name === 'Ultra Pirineo'); p.notes = 'cambio desde la vieja'; p.updatedAt = Date.now(); save(); })()`);
  await api.sleep(2500);
  ok((await serverData()).profile.weight !== 81, 'la vieja sigue sin poder escribir');
  await at(BASE + '?now=2027-01-03T11:00:00#plan');
  ok(await ev(`D.v === DATA_V && D.run.status === 'active' && D.run.startedAt === '2027-01-05' && D.runs.length === 2`), 'tras la vieja: plan en curso e historial intactos');
  ok(await ev(`D.profile.weight === 81`), 'tras la vieja: su cambio se conserva');
  ok(await ev(`(() => { const p = findPlan(${JSON.stringify(pid)}); return p.archived === true && p.layout && p.layout[2] === 'rest' && p.notes === 'cambio desde la vieja'; })()`), 'tras la vieja: archivado y semana a medida intactos');
  await synced();
  const fin = await serverData();
  ok(fin.v === DATA6 && fin.run.startedAt === '2027-01-05' && fin.profile.weight === 81 && fin.library.find(p => p.id === pid).archived === true, 'servidor correcto tras mezclar');

  /* ---------- 13. Entorno de pruebas: claves locales aparte ---------- */
  await synced();
  const prodAuth = await ev(`localStorage.getItem('guason-auth')`);
  await api.goto(BASE + '?cfgtag=test&now=2027-01-03T09:00:00');
  ok(await wait(`!document.getElementById('login-form').hidden`), 'pruebas no reutiliza la sesión de producción');
  ok(await ev(`document.documentElement.classList.contains('env-test') && document.querySelector('.env-tag').textContent.includes('pruebas')`), 'marca de versión de pruebas');
  await type('login-user', 'alejandro'); await type('login-pass', 'PruebaAlejandro1!');
  await click('#login-submit');
  await wait(`AUTH && AUTH.user`);
  ok(await ev(`!!(localStorage.getItem('guason-test-auth') || sessionStorage.getItem('guason-test-auth')) && localStorage.getItem('guason-auth') === ${JSON.stringify(prodAuth)}`), 'claves guason-test-* sin tocar las de producción');

  console.log('errores JS:', JSON.stringify(api.errors));
  ok(!api.errors.length, 'sin errores JS');
  console.log(`${pass} OK, ${fail} FAIL`);
}
