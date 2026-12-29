// Plan continuo (12 meses siempre previstos), eficiencia ritmo/FC y desacople, briefing de carrera y zona objetivo.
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
  const synced = () => wait(`!SYNC.dirty && !SYNC.inflight`, 10000);
  const at = async now => { await synced(); await api.goto(`${BASE}?now=${now}#plan`); await wait(`D && document.getElementById('boot').hidden`, 10000); };
  const shot = async name => { if (SHOTS) await api.shot(`${SHOTS}/${name}.png`, 390, 844); };
  await api.mobile(390, 844);

  /* ===== Alta sin carrera: asfalto 10K, marca de 45:00 ===== */
  await api.goto(`${BASE}?now=2027-01-04T09:00:00`);
  await wait(`!document.getElementById('login-form').hidden`);
  await type('login-user', 'jose'); await type('login-pass', 'PruebaJose1!');
  await click('#login-submit');
  await wait(`document.getElementById('profile-dialog').open`);
  await click('input[name=module][value=road]'); await click('input[name=roadDist][value="10k"]');
  await type('pr-10k', '45:00');
  await click('#profile-submit');
  ok(await wait(`!document.getElementById('v-plan').hidden && D.months['2027-01']`), 'plan generado sin carrera');
  let months = await J(`Object.keys(D.months).sort().map(k => [k, D.months[k].forecast, D.months[k].sessions.length])`);
  ok(months.length === 13 && months[12][0] === '2028-01' && months.slice(1).every(m => m[1] && m[2] > 10), 'sin carrera: 12 meses previstos con entrenos hasta enero de 2028');
  ok(await ev(`Object.values(D.months).flatMap(m => m.sessions).every(s => s.blk === 'continuo')`), 'todo en progresión continua');
  const cyc = await J(`(() => { const w = {}; Object.values(D.months).flatMap(m => m.sessions).forEach(s => { w[s.pw] = (w[s.pw] || 0) + s.durMin; }); return Object.entries(w).sort((a, b) => a[0] - b[0]).slice(0, 12).map(x => x[1]); })()`);
  console.log('semanas', JSON.stringify(cyc));
  ok(cyc[3] < cyc[2] && cyc[7] < cyc[6] && cyc[2] > cyc[0], 'bloques de 3 semanas de carga y 1 de descarga');
  ok(cyc[10] >= cyc[2], 'progresión suave de un bloque a otro');
  ok(await ev(`!document.getElementById('full-plan').hidden && document.getElementById('full-plan').textContent.includes('Plan continuo') && document.querySelectorAll('#full-plan .fp-w').length === 12`), 'tarjeta de plan continuo con 12 semanas');
  ok(await ev(`document.getElementById('month-sub').textContent.includes('semana 1 (progresión continua)')`), 'cabecera del mes');
  const size0 = await ev(`JSON.stringify(D).length`);
  console.log('tamaño de los datos', size0);
  ok(size0 < 250000, 'datos razonables con 12 meses previstos: ' + size0);
  // Rehacer lo previsto (p. ej. al guardar el perfil) no llena la lista de borrados
  const del0 = await ev(`Object.keys(D.deleted).length`);
  await ev(`refreshForecast(); refreshForecast(); save(); 1`);
  ok(await ev(`Object.keys(D.deleted).length`) === del0, 'los meses previstos conservan sus ids');

  // Zona objetivo en el calendario y en la sesión
  await ev(`location.hash = '#calendario'`);
  await wait(`!document.getElementById('v-cal').hidden`);
  const q = await ev(`(() => { const s = D.months['2027-01'].sessions.find(x => x.kind === 'hard'); return s.date; })()`);
  ok(await ev(`document.querySelector('[data-day="${q}"] .cz') !== null && document.querySelector('[data-day="${q}"]').getAttribute('aria-label').includes('zona objetivo')`), 'zona objetivo marcada en el calendario');
  await click(`[data-day="${q}"]`);
  ok(await wait(`document.querySelector('#cal-day .ztag') && /Umbral|anaeróbica|aeróbica/.test(document.querySelector('#cal-day .ztag').textContent)`), 'zona objetivo en la sesión');
  ok(await ev(`document.querySelector('#cal-day .zp').textContent.includes('ppm') && !/\\bZ[1-6]\\b/.test(document.getElementById('cal-day').textContent)`), 'pastillas con el nombre de la zona, sin «Z4»');
  await shot('64-calendario-zona-objetivo');
  for (let i = 0; i < 12; i++) await click('#cal-next');
  ok(await wait(`document.getElementById('cal-title').textContent.includes('2028') && document.getElementById('cal-month-summary').textContent.includes('previsto')`), 'el calendario llega a enero de 2028');

  /* ===== El cierre de mes mantiene siempre 12 meses por delante ===== */
  await ev(`(() => { D.months['2027-01'].sessions.forEach(s => { if (s.date < '2027-01-29') { s.done = true; s.doneAt = s.date + 'T19:00:00'; s.feel = 4; s.mt = Date.now(); } }); save(); return 1; })()`);
  await at('2027-01-29T09:00:00');
  months = await J(`Object.keys(D.months).sort().map(k => [k, D.months[k].forecast])`);
  ok(!months.find(m => m[0] === '2027-02')[1] && months[months.length - 1][0] === '2028-02' && months.filter(m => m[1]).length === 12, 'febrero fijado y el horizonte avanza a febrero de 2028: ' + months.length);
  ok(await wait(`document.getElementById('summary-dialog').open && document.getElementById('sum-body').textContent.includes('de los próximos meses')`), 'el resumen habla del resto del plan');
  await ev(`document.getElementById('summary-dialog').close()`);

  /* ===== Eficiencia: cálculo del desacople con un archivo del reloj ===== */
  const eff = await J(`effOf(Array.from({ length: 361 }, (_, i) => ({ t: i * 10000, dist: i * 33.3333, alt: 100, hr: i < 180 ? 140 : 150 })), 'run', 0, 12000)`);
  console.log('eff', JSON.stringify(eff));
  ok(eff && eff.p === 300 && eff.dec > 5 && eff.dec < 9 && eff.min === 60, 'ritmo 5:00/km y desacople ≈ 7 % con la FC subiendo a ritmo fijo');
  const effHill = await J(`effOf(Array.from({ length: 361 }, (_, i) => ({ t: i * 10000, dist: i * 20, alt: 1000 + i * 2, hr: 145 })), 'trail', 720, 7200)`);
  ok(effHill && effHill.gap && effHill.p < 500, 'en montaña, ritmo de esfuerzo (la subida cuenta): ' + (effHill && effHill.p));
  ok(await ev(`effOf([{ t: 0, dist: 0, hr: 140 }], 'run', 0, 0) === null && effOf(Array.from({ length: 100 }, (_, i) => ({ t: i * 10000, dist: i * 30, hr: 140 })), 'bike', 0, 3000) === null`), 'sin datos o sin correr, no hay eficiencia');

  /* ===== Datos a mano al marcar un rodaje ===== */
  await at('2027-02-24T10:00:00');
  const easy = await ev(`(() => { const s = D.months['2027-02'].sessions.filter(x => x.type === 'easy' && x.date <= '2027-02-24').pop(); return s.id; })()`);
  await ev(`location.hash = '#calendario'`);
  await wait(`!document.getElementById('v-cal').hidden`);
  await click(`[data-day="${await ev(`findSession('${easy}').s.date`)}"]`);
  await wait(`document.querySelector('#cal-day .logbox')`);
  await ev(`(() => { const b = document.querySelector('#cal-day .logbox'); b.open = true; b.querySelector('[data-log=sec]').value = '50:00'; b.querySelector('[data-log=km]').value = '9,5'; b.querySelector('[data-log=hr]').value = '300'; return 1; })()`);
  await click('#cal-day [data-act=log-save]');
  ok(await wait(`!document.querySelector('#cal-day .log-err').hidden && document.querySelector('#cal-day .log-err').textContent.includes('FC entre 60 y 230')`), 'FC imposible rechazada');
  await ev(`(() => { const b = document.querySelector('#cal-day .logbox'); b.querySelector('[data-log=hr]').value = '142'; return 1; })()`);
  await click('#cal-day [data-act=log-save]');
  ok(await wait(`findSession('${easy}').s.log && findSession('${easy}').s.log.sec === 3000 && findSession('${easy}').s.log.km === 9.5 && findSession('${easy}').s.log.hr === 142 && findSession('${easy}').s.done`), 'datos guardados y la sesión cuenta como hecha');
  ok(await wait(`document.querySelector('#cal-day .eff-line') && document.querySelector('#cal-day .eff-line').textContent.includes("5'16\\"/km a 142 ppm")`), 'línea de eficiencia en la sesión');
  await ev(`document.querySelector('#cal-day').scrollIntoView()`); await shot('65-datos-del-entreno');

  /* ===== Veredicto: mejora real, calor y fatiga ===== */
  // Enero (4–8 semanas antes): 5:30/km a 145 ppm. Febrero (últimas 4 semanas): 5:15/km a 142 ppm.
  const setLogs = (from, to, sec, hr, hot, feel) => ev(`(() => { let n = 0; Object.values(D.months).flatMap(m => m.sessions).filter(s => ['easy', 'long'].includes(s.type) && s.date >= '${from}' && s.date <= '${to}')
    .forEach(s => { const km = s.durMin / ${sec / 60}; Object.assign(s, { done: true, log: normalizeLog({ sec: s.durMin * 60, km, hr: ${hr}, hot: ${hot} }), feel: ${feel}, mt: Date.now() }); n++; }); save(); return n; })()`);
  console.log('logs', await setLogs('2026-12-29', '2027-01-27', 330, 145, false, 4), await setLogs('2027-01-28', '2027-02-24', 315, 142, false, 4));
  await ev(`location.hash = '#progreso'`);
  ok(await wait(`document.querySelector('#eff-box .eff-verdict.v-real') && document.getElementById('eff-box').textContent.includes('Mejora real')`), 'mejora real: mejor ritmo con menos pulsaciones');
  ok(await ev(`document.querySelectorAll('#eff-box tbody tr').length >= 2 && document.getElementById('eff-box').textContent.includes('m por latido')`), 'tabla mes a mes');
  await ev(`document.getElementById('eff-card').scrollIntoView()`); await shot('66-eficiencia');
  await setLogs('2027-01-28', '2027-02-24', 345, 150, true, 4);
  await ev(`renderProgress(); 1`);
  ok(await ev(`document.querySelector('#eff-box .v-heat') && document.getElementById('eff-box').textContent.includes('calor')`), 'peor eficiencia con calor: deriva por calor, no pérdida de forma');
  await setLogs('2027-01-28', '2027-02-24', 345, 150, false, 2);
  await ev(`renderProgress(); 1`);
  ok(await ev(`document.querySelector('#eff-box .v-fatigue') && document.getElementById('eff-box').textContent.includes('fatiga')`), 'peor eficiencia con malas sensaciones: fatiga');
  await setLogs('2027-01-28', '2027-02-24', 315, 142, false, 4);

  /* ===== Briefing de carrera: media maratón ===== */
  await ev(`location.hash = '#plan'`);
  await click('#run-card [data-run=race-add]');
  await wait(`document.getElementById('race-dialog').open`);
  await type('rc-name', 'Media de Málaga'); await type('rc-date', '2027-04-18'); await type('rc-dist', '21.1');
  await click('#rc-submit');
  await wait(`!document.getElementById('race-dialog').open`);
  const est = await J(`(() => { const e = raceEstimate(raceList().find(r => r.name === 'Media de Málaga')); return { kind: e.kind, t: Math.round(e.t / 60), lo: Math.round(e.lo / 60), hi: Math.round(e.hi / 60), safe: Math.round(e.safe / 60), notes: e.notes, basis: e.basis }; })()`);
  console.log('estimación', JSON.stringify(est));
  ok(est.kind === 'road21' && est.t >= 95 && est.t <= 115 && est.lo < est.t && est.hi > est.t && est.safe > est.hi, 'estimación de media maratón coherente con 45:00 en 10K');
  ok(est.basis.join().includes('marcas') && est.basis.join().includes('Resistencia aeróbica'), 'usa marcas y ritmo real en Resistencia aeróbica');
  await ev(`location.hash = '#progreso'`);
  ok(await wait(`document.getElementById('race-brief').textContent.includes('Rango objetivo realista') && document.querySelectorAll('#race-brief .brief-segs li').length === 4`), 'briefing con 4 tramos');
  ok(await ev(`/tope \\d+ ppm/.test(document.getElementById('race-brief').textContent) && document.getElementById('race-brief').textContent.includes('no encender el motor') && document.getElementById('race-brief').textContent.includes('/km')`), 'tramos con topes de pulsaciones y ritmos');
  ok(await ev(`['Hidratos', 'Líquidos', 'Sales'].every(t => document.getElementById('race-brief').textContent.includes(t))`), 'avituallamiento: hidratos, líquidos y sales');
  await ev(`document.getElementById('brief-card').scrollIntoView()`); await shot('67-briefing');
  // También en la ficha del día de carrera
  await ev(`location.hash = '#calendario'`);
  await wait(`!document.getElementById('v-cal').hidden`);
  await ev(`calView = '2027-04'; calSel = '2027-04-18'; renderCalendar(); 1`);
  ok(await wait(`document.querySelector('#cal-day .brief-box') && document.querySelector('#cal-day .brief-box').textContent.includes('Estrategia por tramos')`), 'briefing en la ficha de la carrera');
  // Tras la carrera, el plan sigue: transición y bloques continuos
  ok(await ev(`D.months['2027-04'].sessions.some(s => s.date > '2027-04-18' && s.blk === 'transicion') && D.months['2027-06'].sessions.every(s => s.blk === 'continuo')`), 'tras la carrera, transición y plan continuo');

  /* ===== Parón: la estimación pasa a conservadora ===== */
  await ev(`(() => { D.run.pauses.push({ from: '2027-02-01', to: '2027-02-14', reason: 'injury' }); return 1; })()`);
  const est2 = await J(`(() => { const e = raceEstimate(raceList().find(r => r.name === 'Media de Málaga')); return { t: Math.round(e.t / 60), c: e.conservative, notes: e.notes }; })()`);
  ok(est2.c && est2.t > est.t && est2.notes.join(' ').includes('lesión'), 'con lesión reciente: estimación conservadora y más lenta: ' + JSON.stringify(est2));
  await ev(`(() => { D.run.pauses.pop(); return 1; })()`);

  /* ===== Trail y oposiciones ===== */
  const trail = await J(`(() => { const p0 = { ...D.profile }; Object.assign(D.profile, { module: 'trail', dist: 42, elev: 2500, category: 'medio' }); const r = { id: 'x', name: 'Trail', date: '2027-04-18', dist: 42, elev: 2500 };
    const e = raceEstimate(r), h = briefHtml(r); Object.assign(D.profile, p0); return { kind: e.kind, t: Math.round(e.t / 60), segs: (h.match(/<li>/g) || []).length, motor: h.includes('no encender el motor'), solid: h.includes('Comida sólida') }; })()`);
  console.log('trail', JSON.stringify(trail));
  ok(trail.kind === 'trailM' && trail.t > 240 && trail.t < 480 && trail.segs === 3 && trail.motor && trail.solid, 'trail de 42 km y +2500: 3 tramos, salida controlada y comida sólida');
  const opos = await J(`(() => { const p0 = { ...D.profile }; Object.assign(D.profile, { module: 'opos', oposType: 'cnp' }); const r = { id: 'y', name: 'Examen', date: '2027-04-18', dist: null, elev: null };
    const e = raceEstimate(r), h = briefHtml(r); Object.assign(D.profile, p0); return { kind: e.kind, t: Math.round(e.t), segs: (h.match(/<li>/g) || []).length, split: h.includes('cada 200 m') }; })()`);
  ok(opos.kind === 'opos' && opos.t > 150 && opos.t < 300 && opos.segs === 3 && opos.split, 'oposición: 1000 m por parciales: ' + JSON.stringify(opos));

  await synced();
  const sd = (await (await fetch(BASE + '__sql', { method: 'POST', body: `select data from app_private.user_state s join app_private.users u on u.id = s.user_id where u.username = 'jose'` })).json())[0].data;
  ok(sd.v === 11 && Object.values(sd.months).some(m => m.sessions.some(s => s.log && s.log.hr === 142)), 'servidor en formato 11 con los datos del entreno');
  console.log('errores JS:', JSON.stringify(api.errors));
  ok(!api.errors.length, 'sin errores de JS');
  console.log(`${pass} OK, ${fail} FAIL`);
}
