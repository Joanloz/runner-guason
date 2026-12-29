// Carreras encadenadas (tramos), recálculo de seguridad según lo hecho, topes de tirada
// larga y D+, y pausa con motivo (lesión / enfermedad / parón).
const BASE = 'http://localhost:8790/';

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
  const synced = () => wait(`!SYNC.dirty && !SYNC.inflight`, 10000);
  const at = async now => { await synced(); await api.goto(`${BASE}?now=${now}#plan`); await wait(`D && document.getElementById('boot').hidden`, 10000); };
  const yes = async () => { await wait(`document.getElementById('confirm-dialog').open`); await click('#cf-yes'); await api.sleep(300); };
  const sess = k => ev(`JSON.stringify(sessionOn('${k}'))`).then(v => (v === 'null' || v === 'undefined' || !v ? null : JSON.parse(v)));
  // Marca como hechas (sensación f) las sesiones entre dos fechas.
  const tick = (from, to, f = 4, share = 1) => ev(`(() => { let i = 0; Object.values(D.months).forEach(m => m.sessions.forEach(s => {
    if (s.date >= '${from}' && s.date < '${to}' && s.kind !== 'race' && (i++ % 100) < ${share} * 100) { s.done = true; s.doneAt = s.date + 'T19:00:00'; s.feel = ${f}; s.mt = Date.now(); } }));
    save(); rerender(); return true; })()`);
  async function addRace(name, date, dist, elev) {
    await click('#run-card [data-run=race-add]');
    await wait(`document.getElementById('race-dialog').open`);
    await type('rc-name', name); await type('rc-date', date); await type('rc-dist', String(dist)); if (elev != null) await type('rc-elev', String(elev));
    await click('#rc-submit');
    return wait(`!document.getElementById('race-dialog').open && D.run.races.some(r => r.name === ${JSON.stringify(name)})`);
  }
  async function onboard(u, p) {
    await api.goto(`${BASE}?now=2026-12-01T09:00:00`);
    await wait(`!document.getElementById('login-form').hidden`);
    await type('login-user', u); await type('login-pass', p);
    await click('#login-submit');
    await wait(`document.getElementById('profile-dialog').open`);
    await type('pr-10k', '45:00'); await type('trail-dist', '25'); await type('trail-elev', '1200');
    await click('#profile-submit');
    await wait(`!document.getElementById('v-plan').hidden && D.months['2026-12']`);
  }

  await api.mobile(390, 844);

  /* ===== A. Jose: dos carreras encadenadas, buen cumplimiento ===== */
  await onboard('jose', 'PruebaJose1!');
  ok(await wait(`document.querySelector('#run-card [data-run=race-add]')`), 'botón Añadir carrera');
  ok(await addRace('Trail del Montsec', '2027-01-17', 25, 1200), 'carrera 1 añadida');
  ok(await addRace('Ultra Pirineu', '2027-03-14', 70, 4500), 'carrera 2 añadida');
  ok(await ev(`D.run.races.length === 2 && D.run.races[0].name === 'Trail del Montsec'`), 'ordenadas por fecha');
  ok(await ev(`D.profile.raceDate === '2027-01-17' && D.profile.dist === 25 && D.profile.category === 'corto'`), 'el objetivo es la más próxima');
  ok(await ev(`document.querySelector('.race-list .next') && document.querySelector('.race-list .next').textContent.includes('Montsec') && document.querySelector('.race-list .next').textContent.includes('en 47 días')`), 'próxima destacada con cuenta atrás');

  // Aviso de carreras muy juntas y no se admite fecha pasada
  await click('#run-card [data-run=race-add]');
  await type('rc-date', '2027-01-24');
  ok(await ev(`!document.getElementById('rc-warn').hidden && document.getElementById('rc-warn').textContent.includes('Muy cerca')`), 'aviso de carreras muy juntas');
  await type('rc-date', '2026-11-20'); await click('#rc-submit');
  ok(await ev(`document.getElementById('err-rc-date').textContent.includes('ya ha pasado')`), 'fecha pasada rechazada');
  await type('rc-date', '2027-01-17'); await click('#rc-submit');
  ok(await ev(`document.getElementById('err-rc-date').textContent.includes('Ya hay una carrera')`), 'mismo día rechazado');
  await ev(`document.getElementById('race-dialog').close()`);

  await tick('2026-12-01', '2026-12-30', 4);
  await at('2026-12-30T09:00:00');
  ok(await ev(`!!D.months['2027-01']`), 'enero generado');
  await ev(`D.seen['ok:2027-01'] = true; save()`); // ya ha visto el resumen de enero
  // Descarga previa y recuperación
  const taper = await ev(`JSON.stringify(D.months['2027-01'].sessions.filter(s => s.date >= '2027-01-11' && s.date <= '2027-01-16').map(s => s.type))`);
  ok(!/hills|threshold|"long"/.test(taper), 'semana de carrera sin series ni tirada larga: ' + taper);
  const race1 = await sess('2027-01-17');
  ok(race1 && race1.type === 'race' && race1.title.includes('Trail del Montsec'), 'día de carrera con su nombre');
  const rec = await ev(`JSON.stringify(D.months['2027-01'].sessions.filter(s => s.date > '2027-01-17' && s.date <= '2027-01-20').map(s => s.date + ':' + s.type))`);
  ok(!rec.includes('2027-01-18') && !/hills|threshold|long/.test(rec), 'recuperación tras la carrera: ' + rec);
  const longJan = await ev(`Math.max(...D.months['2027-01'].sessions.filter(s => s.kind === 'long' && s.date < '2027-01-11').map(s => s.durMin))`);
  // Tras la 1.ª carrera, el objetivo de enero ya es la ultra (sesiones posteriores al 17)
  const post = await ev(`JSON.stringify(D.months['2027-01'].sessions.filter(s => s.kind === 'long' && s.date > '2027-01-20').map(s => [s.durMin, s.dplus]))`);
  console.log('largas enero antes:', longJan, 'después:', post);

  await tick('2026-12-30', '2027-01-17', 4);
  await at('2027-01-19T09:00:00');
  ok(await ev(`D.run.legs.length === 1 && D.run.races[0].legDone && !D.run.races[1].legDone`), 'tramo cerrado tras la carrera');
  const leg = JSON.parse(await ev(`JSON.stringify(D.run.legs[0])`));
  ok(leg.compliance > 0.9 && leg.phase === 'consolidate' && leg.drop === 0 && leg.from === '2026-12-01' && leg.to === '2027-01-17', 'balance del tramo ' + JSON.stringify(leg));
  ok(await ev(`D.profile.raceDate === '2027-03-14' && D.profile.dist === 70 && D.profile.elev === 4500 && D.profile.category === 'ultra'`), 'el objetivo pasa a la ultra');
  ok(await ev(`D.seen.notice && D.seen.notice.title.includes('Ultra Pirineu') && document.querySelector('.plan-notice')`), 'aviso breve del nuevo tramo');
  console.log('abierto:', await ev(`[...document.querySelectorAll('dialog[open]')].map(d => d.id).join() + ' pend=' + D.seen.pendingSummary`));
  ok(await ev(`!document.querySelector('dialog[open]') && D.seen['ok:2027-01']`), 'el aviso no bloquea ni vuelve a abrir el resumen');
  // Topes: nada de saltar a la tirada de una ultra sin base
  const cap = JSON.parse(await ev(`JSON.stringify(safetyCap(D.profile))`));
  const longs = JSON.parse(await ev(`JSON.stringify(Object.values(D.months).flatMap(m => m.sessions).filter(s => s.kind === 'long' && s.date >= '2027-01-19').map(s => ({ d: s.date, min: s.durMin, dplus: s.dplus, capped: s.capped })))`));
  console.log('tope', JSON.stringify(cap), 'largas', JSON.stringify(longs));
  ok(cap.baseMin > 0 && longs.length && longs.every(l => { const wk = Math.max(0, Math.floor((Date.parse(l.d) - Date.parse('2027-01-19')) / 6048e5)); return l.min <= cap.longMin * 1.08 ** wk + 5 && l.dplus <= cap.dplus * 1.1 ** wk + 50; })
    && longs.filter(l => l.d < '2027-01-26').every(l => l.min <= cap.longMin && l.dplus <= cap.dplus), 'tiradas dentro del tope (y el previsto sube poco a poco)');
  ok(longs.some(l => l.capped) && cap.longMin < 250, 'la tirada de la ultra queda limitada por falta de base');
  ok(await ev(`(() => { const s = Object.values(D.months).flatMap(m => m.sessions).find(s => s.capped); return s && s.note.includes('Tope de seguridad'); })()`), 'la sesión explica el tope');
  await click('#run-card [data-run=notice-ok]');
  ok(await wait(`!D.seen.notice && !document.querySelector('.plan-notice')`), 'aviso descartado');

  /* ===== C. Jose: lesión de 8 días → reenganche, y enfermedad corta → días suaves ===== */
  await tick('2027-01-17', '2027-01-25', 4);
  await at('2027-01-25T09:00:00');
  await click('#run-card [data-run=pause]');
  await wait(`document.getElementById('pause-dialog').open`);
  ok(await ev(`document.querySelector('input[name=pauseReason]:checked').value === 'injury'`), 'lesión preseleccionada');
  await click('#pz-submit');
  ok(await wait(`D.run.status === 'paused' && D.run.pauseReason === 'injury'`), 'pausa por lesión');
  ok(await ev(`document.getElementById('run-card').textContent.includes('Lesión · en pausa desde hoy')`), 'tarjeta muestra el motivo');
  const stepBefore = await ev(`D.months['2027-01'].step`);
  await at('2027-02-02T09:00:00');
  await click('#run-card [data-run=resume]');
  ok(await wait(`D.run.status === 'active'`), 'retomado');
  const feb = JSON.parse(await ev(`JSON.stringify({ phase: D.months['2027-02'].phase, step: D.months['2027-02'].step, types: D.months['2027-02'].sessions.map(s => s.type) })`));
  ok(feb.phase === 'reload' && feb.step <= Math.max(0, stepBefore - 1) && !feb.types.some(t => ['hills', 'threshold'].includes(t)), 'lesión de 8 días: reenganche sin series ' + JSON.stringify(feb));
  ok(await ev(`D.run.pauses[0].reason === 'injury' && D.seen.notice && D.seen.notice.kind === 'resume' && D.seen.notice.text.includes('lesión')`), 'aviso de la vuelta');
  ok(await ev(`safetyCap(D.profile).longMin <= Math.max(round5(120 * 0.75), round5(safetyCap(D.profile).baseMin * 1.2))`), 'tope tras lesión');

  await tick('2027-02-02', '2027-02-08', 4);
  await at('2027-02-08T09:00:00');
  await click('#run-card [data-run=pause]'); await wait(`document.getElementById('pause-dialog').open`);
  await click('input[name=pauseReason][value=illness]'); await click('#pz-submit');
  await wait(`D.run.pauseReason === 'illness'`);
  await at('2027-02-11T09:00:00');
  await click('#run-card [data-run=resume]');
  await wait(`D.run.status === 'active'`);
  ok(await ev(`D.run.easeUntil === '2027-02-13'`), 'enfermedad de 3 días: 3 días suaves ' + await ev('D.run.easeUntil'));
  const ease = await ev(`JSON.stringify(D.months['2027-02'].sessions.filter(s => s.date >= '2027-02-11' && s.date <= '2027-02-13').map(s => s.type))`);
  ok(!/hills|threshold|"long"/.test(ease), 'sin series ni tirada esos días: ' + ease);

  /* Quitar una carrera desde el diálogo */
  await click('[data-race]:not([disabled])');
  await wait(`document.getElementById('race-dialog').open && !document.getElementById('rc-del').hidden`);
  await click('#rc-del'); await yes();
  ok(await wait(`D.run.races.length === 1 && !D.profile.raceDate`), 'carrera quitada');
  ok(await ev(`!Object.values(D.months).flatMap(m => m.sessions).some(s => s.date > '2027-02-11' && s.type === 'race')`), 'ya no hay día de carrera pendiente');

  /* Servidor y migración de datos de antes */
  await synced();
  const sd = (await (await fetch(BASE + '__sql', { method: 'POST', body: `select data from app_private.user_state s join app_private.users u on u.id = s.user_id where u.username = 'jose'` })).json())[0].data;
  ok(sd.v === 11 && sd.run.races.length === 1 && sd.run.legs.length === 1 && sd.run.pauses.map(p => p.reason).join() === 'injury,illness', 'servidor en formato 11');
  ok(await ev(`(() => { const old = clone(D); old.v = 5; delete old.run.races; delete old.run.legs; old.profile.raceDate = '2027-05-01'; old.profile.raceName = 'Vieja';
    const n = normalizeData(old); return n.run.races.length === 1 && n.run.races[0].id === 'carrera-perfil' && n.run.races[0].name === 'Vieja' && !n.run.races[0].legDone; })()`), 'migración: la carrera del perfil pasa a la lista');

  /* ===== B. Alejandro: no marca nada → el tramo siguiente se reduce ===== */
  await ev(`localStorage.clear()`);
  await onboard('alejandro', 'PruebaAlejandro1!');
  await addRace('Media de Castellón', '2027-01-17', 25, 1200);
  await addRace('Maratón de montaña', '2027-02-28', 42, 2500);
  await at('2026-12-30T09:00:00');
  const stepB = await ev(`D.months['2027-01'].step`);
  await at('2027-01-19T09:00:00');
  const legB = JSON.parse(await ev(`JSON.stringify(D.run.legs[0])`));
  ok(legB && legB.done === 0 && legB.phase === 'reload' && legB.drop === 2, 'sin ticks: reenganche con dos escalones menos ' + JSON.stringify(legB));
  ok(await ev(`D.months['2027-01'].phase === 'reload' && D.months['2027-01'].step === ${Math.max(0, stepB - 2)}`), 'enero rehecho desde el 19 con menos carga');
  ok(await ev(`D.months['2027-01'].sessions.filter(s => s.date >= '2027-01-19').every(s => !['hills', 'threshold'].includes(s.type))`), 'sin series en el reenganche');
  ok(await ev(`D.seen.notice.text.includes('reenganche') && D.seen.notice.text.includes('20 %')`), 'aviso con el porqué');
  ok(await ev(`D.months['2027-01'].sessions.filter(s => s.kind === 'long' && s.date >= '2027-01-19').every(s => s.durMin <= 120 && s.dplus <= 800)`), 'sin base: tirada y D+ prudentes');

  console.log('errores JS:', JSON.stringify(api.errors));
  ok(!api.errors.length, 'sin errores JS');
  console.log(`${pass} OK, ${fail} FAIL`);
}
