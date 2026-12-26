// Plan completo hasta la carrera (semana a semana, meses previstos que se ajustan al cerrar
// cada mes) y zonas de FC propias del corredor.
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
  const click = sel => ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'NO'; el.click(); return 'ok'; })()`);
  const type = (id, v) => ev(`(() => { const el = document.getElementById('${id}'); el.value = ${JSON.stringify(v)}; el.dispatchEvent(new Event('input', {bubbles:true})); })()`);
  const synced = () => wait(`!SYNC.dirty && !SYNC.inflight`, 10000);
  const at = async now => { await synced(); await api.goto(`${BASE}?now=${now}#plan`); await wait(`D && document.getElementById('boot').hidden`, 10000); };
  const J = async e => JSON.parse(await ev(`JSON.stringify(${e})`));
  const shot = async name => { if (SHOTS) await api.shot(`${SHOTS}/${name}.png`, 390, 844); };

  await api.mobile(390, 844);

  /* ===== Alta: media maratón de Granada el 11 de abril ===== */
  await api.goto(`${BASE}?now=2026-12-01T09:00:00`);
  await wait(`!document.getElementById('login-form').hidden`);
  await type('login-user', 'jose'); await type('login-pass', 'PruebaJose1!');
  await click('#login-submit');
  await wait(`document.getElementById('profile-dialog').open`);
  await click('input[name=module][value=road]'); await click('input[name=roadDist][value="21k"]');
  await type('pr-10k', '48:00');
  await type('race-name', 'Media de Granada'); await type('race-date', '2027-04-11');
  await click('#profile-submit');
  ok(await wait(`!document.getElementById('v-plan').hidden && D.months['2026-12']`), 'plan generado');

  const months = await J(`Object.keys(D.months).sort().map(k => [k, D.months[k].forecast])`);
  ok(JSON.stringify(months) === JSON.stringify([['2026-12', false], ['2027-01', true], ['2027-02', true], ['2027-03', true], ['2027-04', true]]), 'meses hasta la carrera: ' + JSON.stringify(months));
  const all = await J(`Object.values(D.months).flatMap(m => m.sessions).sort((a, b) => a.date.localeCompare(b.date)).map(s => ({ d: s.date, t: s.type, k: s.kind, min: s.durMin, pw: s.pw, n: s.pwN, b: s.blk }))`);
  const pre = all.filter(s => s.d <= '2027-04-11');
  ok(pre.find(s => s.d === '2027-04-11' && s.t === 'race'), 'día de carrera el 11 de abril');
  ok(pre.every(s => s.pw >= 1 && s.n === 19), 'todas las sesiones con su semana (19 semanas)');
  const order = ['base', 'desarrollo', 'especifico', 'afinamiento'];
  ok(pre.every((s, i) => i === 0 || order.indexOf(s.b) >= order.indexOf(pre[i - 1].b)), 'fases en orden base → desarrollo → específico → afinamiento');
  const byPhase = Object.fromEntries(order.map(b => [b, [...new Set(pre.filter(s => s.b === b).map(s => s.pw))]]));
  console.log('fases', JSON.stringify(byPhase));
  ok(order.every(b => byPhase[b].length), 'están las cuatro fases');
  ok(!pre.some(s => s.b === 'base' && s.t === 'intervals'), 'en la base no hay series');
  ok(pre.some(s => s.b === 'especifico' && s.t === 'intervals'), 'en el específico sí');
  // Tirada larga: sube poco a poco (nunca más de un 15 % de una semana a otra) y baja al final
  const longs = [];
  for (let w = 1; w <= 19; w++) { const l = pre.filter(s => s.pw === w && s.k === 'long'); if (l.length) longs.push([w, Math.max(...l.map(s => s.min))]); }
  console.log('largas', JSON.stringify(longs));
  ok(longs.every((l, i) => i === 0 || l[1] <= Math.max(...longs.slice(Math.max(0, i - 6), i).map(x => x[1])) * 1.2 + 5), 'la tirada larga no sube más de un 20 % sobre las 6 semanas anteriores');
  const peak = longs.reduce((a, l) => (l[1] > a[1] ? l : a));
  ok(peak[0] <= 17 && longs[longs.length - 1][1] < peak[1], 'la tirada más larga llega 2–3 semanas antes y luego baja: S' + peak[0]);
  ok(Math.max(...longs.map(l => l[1])) > longs[0][1] + 15, 'la tirada larga crece a lo largo del plan');
  const weekMin = w => pre.filter(s => s.pw === w).reduce((a, s) => a + s.min, 0);
  ok(weekMin(18) < weekMin(16) && weekMin(19) < weekMin(16), 'semanas de afinamiento con menos volumen');

  // Vista de conjunto
  ok(await wait(`!document.getElementById('full-plan').hidden && document.querySelectorAll('#full-plan .fp-w').length === 19`), 'tarjeta con las 19 semanas');
  ok(await ev(`document.querySelector('#full-plan .fp-w.cur') === document.querySelector('#full-plan .fp-w') && document.getElementById('full-plan').textContent.includes('Media de Granada')`), 'semana actual destacada');
  ok(await ev(`document.querySelector('#weeks summary').textContent.includes('Semana 1 de 19')`), 'semanas del mes numeradas en el plan');
  ok(await ev(`document.getElementById('month-sub').textContent.includes('semana 1 de 19')`), 'cabecera con la semana del plan');
  await ev(`document.getElementById('full-plan').scrollIntoView()`); await shot('60-plan-completo');

  // Calendario: los meses previstos se ven
  await click('#full-plan .fp-w:nth-child(12) button');
  ok(await wait(`!document.getElementById('v-cal').hidden && document.getElementById('cal-title').textContent.toLowerCase().includes('febrero')`), 'la semana 12 abre febrero en el calendario');
  ok(await ev(`document.getElementById('cal-month-summary').textContent.includes('previsto') && document.querySelectorAll('#cal-grid .cal-day.fc').length > 10`), 'febrero sale como previsto');
  ok(await ev(`document.querySelector('#cal-day details[data-sid]') !== null`), 'detalle de la sesión prevista');
  await shot('61-calendario-previsto');
  await click('#cal-next'); await click('#cal-next');
  ok(await ev(`document.querySelector('[data-day="2027-04-11"]').classList.contains('k-race')`), 'abril con el día de carrera');

  /* ===== Cierre de diciembre con cumplimiento medio: lo previsto baja un escalón ===== */
  const febBefore = await ev(`D.months['2027-02'].sessions.reduce((a, s) => a + s.durMin, 0)`);
  await ev(`(() => { let i = 0; D.months['2026-12'].sessions.forEach(s => { if (s.date < '2026-12-29' && i++ % 5 < 3) { s.done = true; s.doneAt = s.date + 'T19:00:00'; s.feel = 3; s.mt = Date.now(); } }); save(); return 1; })()`);
  await at('2026-12-29T09:00:00');
  const jan = await J(`({ f: D.months['2027-01'].forecast, ph: D.months['2027-01'].phase, adj: D.months['2027-01'].adj, feb: D.months['2027-02'].forecast, fadj: D.months['2027-02'].adj })`);
  ok(!jan.f && jan.ph === 'consolidate' && jan.adj === -1 && jan.feb && jan.fadj === -1, 'enero fijado y el resto ajustado: ' + JSON.stringify(jan));
  const febAfter = await ev(`D.months['2027-02'].sessions.reduce((a, s) => a + s.durMin, 0)`);
  ok(febAfter < febBefore, `febrero previsto con menos carga (${febBefore} → ${febAfter} min)`);
  ok(await ev(`D.months['2027-02'].sessions.some(s => s.pw === 10)`), 'misma estructura de semanas');
  ok(await wait(`document.getElementById('summary-dialog').open && document.getElementById('sum-body').textContent.includes('hasta la carrera')`), 'el resumen explica el ajuste del resto del plan');
  await ev(`document.getElementById('summary-dialog').close()`);

  /* ===== Quitar la carrera: los meses previstos desaparecen ===== */
  await click('[data-race]:not([disabled])');
  await wait(`document.getElementById('race-dialog').open && !document.getElementById('rc-del').hidden`);
  await click('#rc-del');
  await wait(`document.getElementById('confirm-dialog').open`); await click('#cf-yes'); await api.sleep(300);
  ok(await wait(`!D.months['2027-02'] && !D.months['2027-04'] && D.months['2027-01'] && !D.months['2027-01'].forecast`), 'sin carrera: queda solo lo fijado');
  ok(await ev(`document.getElementById('full-plan').hidden`), 'sin tarjeta de plan completo');
  // Y al volver a poner una, se rehace hasta ella
  await click('#run-card [data-run=race-add]');
  await wait(`document.getElementById('race-dialog').open`);
  await type('rc-name', 'Maratón de Sevilla'); await type('rc-date', '2027-02-21'); await type('rc-dist', '42');
  await click('#rc-submit');
  ok(await wait(`D.months['2027-02'] && D.months['2027-02'].forecast && !D.months['2027-03']`), 'nueva carrera: plan hasta febrero');

  /* ===== Datos de antes del plan completo (formato 6): se completan solos ===== */
  await ev(`(() => { Object.keys(D.months).filter(k => k > '2026-12').forEach(k => delete D.months[k]); D.months['2026-12'].gen = 1; D.months['2026-12'].closed = false; D.months['2026-12'].evaluation = null; D.months['2026-12'].sessions.forEach(s => { s.pw = 0; s.blk = ''; }); save(); return 1; })()`);
  await at('2026-12-20T09:00:00');
  ok(await wait(`D.months['2027-02'] && D.months['2026-12'].gen === 2 && D.months['2026-12'].sessions.filter(s => s.date > '2026-12-20' && !s.done).every(s => s.pw > 0)`), 'plan antiguo completado hasta la carrera');
  ok(await ev(`D.months['2026-12'].sessions.filter(s => s.done).length > 5`), 'lo hecho se conserva');

  /* ===== Zonas de FC propias ===== */
  await click('[data-open="profile"]');
  await wait(`document.getElementById('profile-dialog').open`);
  ok(await ev(`!document.getElementById('hrz-f').hidden && document.getElementById('hrz-box').hidden`), 'opción de zonas propias con pulsómetro');
  await click('#hrz-on');
  ok(await ev(`!document.getElementById('hrz-box').hidden && Number(document.getElementById('hrz-1').value) > 0`), 'se rellenan con las estándar para editarlas');
  await click('input[name=zoneMethod][value=talk]');
  ok(await ev(`document.getElementById('hrz-f').hidden`), 'con Habla + RPE no se piden');
  await click('input[name=zoneMethod][value=hr]');
  for (const [i, v] of [100, 140, 130, 160, 175].entries()) await type(`hrz-${i + 1}`, String(v));
  await click('#profile-submit');
  ok(await ev(`document.getElementById('err-hrz').textContent.includes('mayor que la anterior') && document.getElementById('profile-dialog').open`), 'zonas desordenadas rechazadas');
  await type('hrz-2', '121'); await type('hrz-3', '139');
  await shot('62-zonas-propias');
  await click('#profile-submit');
  ok(await wait(`!document.getElementById('profile-dialog').open && JSON.stringify(D.profile.hrCustom) === '[100,121,139,160,175]'`), 'zonas propias guardadas');
  ok(await ev(`hrZones().Z2 === '121–138' && hrZones().Z5 === '175+'`), 'las sesiones usan mis zonas');
  ok(await ev(`zonePill('Z4').includes('160–174 lpm')`), 'etiqueta de zona con mis pulsaciones');
  ok(await ev(`JSON.stringify(zoneTimes([{ t: 0, hr: 125 }, { t: 10000, hr: 125 }, { t: 20000, hr: 170 }])) === '[0,10,0,10,0]'`), 'las actividades del reloj se reparten con mis zonas');
  await ev(`location.hash = '#progreso'`);
  ok(await wait(`document.getElementById('fc-box').textContent.includes('Zonas propias') && document.getElementById('tbl-zones').textContent.includes('121–138')`), 'tabla de zonas con las mías');
  // Quitarlas vuelve a las estándar
  await ev(`location.hash = '#plan'`);
  await click('[data-open="profile"]');
  await wait(`document.getElementById('profile-dialog').open && document.getElementById('hrz-on').checked`);
  await click('#hrz-on'); await click('#profile-submit');
  ok(await wait(`!document.getElementById('profile-dialog').open && D.profile.hrCustom === null`), 'vuelta a las zonas estándar');

  await synced();
  const sd = (await (await fetch(BASE + '__sql', { method: 'POST', body: `select data from app_private.user_state s join app_private.users u on u.id = s.user_id where u.username = 'jose'` })).json())[0].data;
  ok(sd.v === 7 && sd.months['2027-02'].forecast === true, 'servidor en formato 7 con los meses previstos');
  console.log('errores JS:', JSON.stringify(api.errors));
  ok(!api.errors.length, 'sin errores de JS');
  console.log(`${pass} OK, ${fail} FAIL`);
}
