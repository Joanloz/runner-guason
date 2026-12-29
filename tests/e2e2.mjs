const BASE = 'http://localhost:8790/';
export default async function (api) {
  let pass = 0, fail = 0;
  const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const ev = e => api.eval(e);
  async function wait(expr, ms = 6000) {
    for (let t = 0; t < ms; t += 100) { const v = await ev(expr); if (v && !String(v).startsWith('EXC')) return v; await api.sleep(100); }
    return false;
  }
  const click = sel => ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'NO'; el.click(); return 'ok'; })()`);
  const sql = async q => (await fetch(BASE + '__sql', { method: 'POST', body: q })).json();
  const at = async now => { await api.goto(BASE + '?now=' + now); await wait(`typeof D !== 'undefined' && D && D.profile && document.getElementById('boot').hidden`); await api.sleep(300); };
  const J = async e => { const v = await ev(`JSON.stringify(${e})`); try { return JSON.parse(v); } catch { console.log('EVAL', v); return null; } };

  await api.mobile(390, 844);
  // ---- Datos antiguos (antes del login) ----
  await api.goto(BASE + '?now=2026-11-03T08:00:00');
  await ev(`localStorage.setItem('guason-trail-v1:alejandro', JSON.stringify({ onboarded: true, age: 30, height: 180, weight: 75, days: 5, prs: { k5: '22:00', k10: '', k21: '', k42: '' }, zoneMethod: 'hr', category: 'ultra', dist: 70, elev: 3800,
    library: [{ id: 'old1', name: 'Ultra Pirineo', race: 'UTMB', date: '2027-08-28', dist: 100, elev: 6000, days: 5, notes: 'x', createdAt: 1, updatedAt: 1 }] }))`);
  await ev(`document.getElementById('login-user').value = 'Alejandro'; document.getElementById('login-pass').value = 'PruebaAlejandro1!'; document.getElementById('login-remember').checked = true; document.getElementById('login-submit').click()`);
  ok(await wait(`typeof D !== 'undefined' && D && D.profile.onboarded && !document.getElementById('v-plan').hidden`), 'migración: sin onboarding');
  ok(await ev(`!document.getElementById('profile-dialog').open`), 'no abre diagnóstico');
  ok(await ev(`D.library.length === 1 && D.library[0].name === 'Ultra Pirineo' && D.profile.dist === 70 && D.profile.days === 5`), 'perfil y biblioteca migrados');
  ok(await ev(`localStorage.getItem('guason-trail-v1:alejandro') === null`), 'clave antigua retirada');
  const nov = await J(`{ from: D.months['2026-11'].from, step: D.months['2026-11'].step, n: D.months['2026-11'].sessions.length, f: D.months['2026-11'].factor }`);
  console.log('nov', JSON.stringify(nov));
  ok(nov.from === '2026-11-03', 'noviembre desde el día 3');

  // ---- Sueño: lunes 9 = cuestas → ajustada ----
  await at('2026-11-09T08:00:00');
  const t3 = await ev(`sessionOn('2026-11-09').type`), t3title = await ev(`sessionOn('2026-11-09').title`);
  await click('#btn-sleep-bad');
  ok(await wait(`document.getElementById('today-title').textContent.includes('mal descanso')`), 'ajuste por sueño (' + t3 + ')');
  ok(await ev(`sessionOn('2026-11-09').title`) === t3title, 'la sesión del plan queda intacta (solo cambia lo que se ve hoy)');
  await click('#btn-sleep-bad');
  ok(await wait(`!document.getElementById('today-title').textContent.includes('mal descanso')`), 'desmarcar sueño');

  // ---- 20 de noviembre: marcado retroactivo ----
  await at('2026-11-20T10:00:00');
  const due = await J(`D.months['2026-11'].sessions.filter(s => s.date <= '2026-11-20').map(s => s.id)`);
  // Hace todas menos la primera, sensaciones Bien
  for (const id of due.slice(1)) await ev(`toggleDone('${id}'); setFeel('${id}', 4)`);
  const st = await J(`monthStats(D.months['2026-11'])`);
  console.log('stats nov 20', JSON.stringify(st));
  ok(st.done === due.length - 1 && st.late >= 1 && st.doneOnTime === 1, 'tardíos y al día distinguidos');
  ok(await ev(`sessionOn('2026-11-19').late === false && sessionOn('2026-11-10').late === true`), 'flag tardío por fecha');
  ok(await ev(`D.months['2026-12'] && D.months['2026-12'].forecast === true`), 'diciembre previsto, aún sin confirmar');

  // ---- 28 de noviembre: cierre y mes siguiente ----
  await at('2026-11-28T10:00:00');
  ok(await wait(`D.months['2026-12'] && D.months['2026-11'].closed`), 'cierre 2 días antes');
  ok(await wait(`document.getElementById('summary-dialog').open`), 'resumen abierto');
  const first = await J(`{ phase: D.months['2026-12'].phase, c: D.months['2026-11'].evaluation.compliance }`);
  console.log('primera evaluación', JSON.stringify(first));
  ok(first.phase === 'consolidate', 'sin marcar la última semana: consolidar');
  await click('#summary-dialog .sheet-foot [data-close]');
  // Marca tarde la última semana → se repite la evaluación
  const rest = await J(`D.months['2026-11'].sessions.filter(s => s.date < '2026-11-28' && !s.done && s.date > '2026-11-03').map(s => s.id)`);
  for (const id of rest) await ev(`toggleDone('${id}')`);
  ok(await wait(`D.months['2026-12'].phase === 'build'`), 'reevaluado a progresión');
  ok(await ev(`D.seen.pendingSummary === '2026-12' && !D.seen['ok:2026-12']`), 'resumen pendiente de nuevo');
  await ev(`openSummary('2026-12')`);
  const dec = await J(`{ phase: D.months['2026-12'].phase, step: D.months['2026-12'].step, from: D.months['2026-12'].from, f: D.months['2026-12'].factor, dec: D.months['2026-11'].evaluation.decision }`);
  console.log('dic', JSON.stringify(dec), 'sum:', (await ev(`document.getElementById('sum-body').textContent.replace(/\\s+/g,' ').slice(0,300)`)));
  ok(dec.phase === 'build' && dec.step === nov.step + 1 && dec.from === '2026-12-01' && dec.f > nov.f, 'progresión conservadora');
  ok(dec.f / nov.f < 1.08, 'sin saltos bruscos');
  await click('#summary-dialog .sheet-foot [data-close]');
  ok(await ev(`D.seen['ok:2026-12'] === true`), 'resumen visto');
  // Volver a entrar no regenera ni cambia nada
  const decIds = await J(`D.months['2026-12'].sessions.map(s => s.id).join()`);
  await at('2026-11-29T10:00:00');
  ok(await ev(`!document.getElementById('summary-dialog').open`), 'resumen no se repite');
  ok((await J(`D.months['2026-12'].sessions.map(s => s.id).join()`)) === decIds, 'mes siguiente congelado');
  // Editar perfil no toca el plan
  await ev(`openProfile()`); await ev(`document.getElementById('weight-input').value = '80'`); await click('#profile-submit');
  await wait(`!document.getElementById('profile-dialog').open`);
  ok((await J(`D.months['2026-12'].sessions.map(s => s.id).join()`)) === decIds && await ev(`D.profile.weight === 80`), 'editar perfil no altera el plan');
  // Los días restantes de noviembre siguen siendo marcables
  const s29 = await ev(`sessionOn('2026-11-29') ? sessionOn('2026-11-29').id : (sessionOn('2026-11-28') || {}).id`);
  if (s29) { await ev(`toggleDone('${s29}')`); ok(await ev(`findSession('${s29}').s.done`), 'marcar tras cierre'); }

  // ---- Febrero 2027 sin haber entrado en diciembre ni enero ----
  await at('2027-02-10T09:00:00');
  ok(await wait(`D.months['2027-02'] && D.months['2026-12'].closed`), 'mes vencido evaluado');
  const feb = await J(`{ phase: D.months['2027-02'].phase, step: D.months['2027-02'].step, from: D.months['2027-02'].from, q: D.months['2027-02'].sessions.filter(s => QUALITY.has(s.type)).length, types: [...new Set(D.months['2027-02'].sessions.map(s => s.type))], ev: D.months['2026-12'].evaluation.compliance, jan: !!D.months['2027-01'], longs: D.months['2027-02'].sessions.filter(s => s.kind === 'long').map(s => s.durMin) }`);
  console.log('feb', JSON.stringify(feb));
  ok(feb.phase === 'reload' && feb.step === dec.step - 1 && feb.ev === 0 && !feb.jan && feb.from === '2027-02-10', 'reenganche tras 0 %');
  ok(feb.q === 0 && feb.types.includes('fartlek'), 'sin series en reenganche');
  const sumTxt = await ev(`document.getElementById('sum-body').textContent`);
  ok(/0 %/.test(sumTxt) && /un mes sin plan/.test(sumTxt) && /Nunca se compensa/.test(sumTxt), 'resumen explica el ajuste');
  await click('#summary-dialog .sheet-foot [data-close]');

  // ---- Racha de malas sensaciones ----
  await at('2027-02-16T09:00:00');
  const fs2 = await J(`D.months['2027-02'].sessions.filter(s => s.date <= '2027-02-16').map(s => s.id)`);
  await ev(`setFeel('${fs2[0]}', 2)`);
  ok(!(await ev(`document.getElementById('toast').classList.contains('warn')`)), 'una mala sola no avisa');
  await ev(`setFeel('${fs2[1]}', 1)`);
  ok(await wait(`document.getElementById('toast').classList.contains('warn') && /malas sensaciones/.test(document.getElementById('toast-txt').textContent)`), 'aviso de racha');
  await ev(`document.getElementById('toast').hidden = true`);
  await ev(`setFeel('${fs2[1]}', 1); setFeel('${fs2[1]}', 1)`);
  ok(!(await ev(`document.getElementById('toast').classList.contains('warn')`)), 'aviso de racha no repetido');

  // ---- Sin conexión ----
  await fetch(BASE + '__offline?v=1');
  await ev(`toggleDone('${fs2[2]}')`);
  ok(await wait(`SYNC.offline === true && SYNC.dirty === true`, 5000), 'sin conexión: queda pendiente');
  ok(await ev(`(renderSync(), document.getElementById('sync-line').textContent.includes('Sin conexión'))`), 'aviso sin conexión');
  await fetch(BASE + '__offline?v=0');
  await ev(`window.dispatchEvent(new Event('online'))`);
  ok(await wait(`SYNC.dirty === false`, 6000), 'sube al volver la conexión');

  // ---- Conflicto con otro dispositivo ----
  const sid = fs2[3];
  await sql(`update app_private.user_state set version = version + 3,
    data = jsonb_set(data, '{marks}', (data->'marks') || '[{"id":"otro-dispo","key":"k10","date":"2027-02-01","time":"46:30"}]'::jsonb)
    where user_id = (select id from app_private.users where username = 'alejandro')`);
  await ev(`toggleDone('${sid}')`);
  ok(await wait(`SYNC.dirty === false && D.marks.some(m => m.id === 'otro-dispo') && findSession('${sid}').s.done`, 8000), 'conflicto mezclado');
  const srv = await sql(`select (select count(*) from jsonb_array_elements(data->'marks') m where m->>'id' = 'otro-dispo') as n,
    (select count(*) from jsonb_each(data->'months') mo, jsonb_array_elements(mo.value->'sessions') s where s->>'id' = '${sid}' and (s->>'done')::boolean) as done
    from app_private.user_state where user_id = (select id from app_private.users where username = 'alejandro')`);
  ok(srv[0].n === 1 && srv[0].done === 1, 'servidor con ambos cambios');

  // ---- Cambio a asfalto aplicando ya, con fecha de carrera ----
  await ev(`openProfile()`);
  await ev(`document.querySelector('input[name=module][value=road]').click(); document.querySelector('input[name=roadDist][value="21k"]').click(); document.getElementById('race-date').value = '2027-02-27'; document.getElementById('race-name').value = 'Media de Prueba'; document.getElementById('redo-now').checked = true`);
  ok(await ev(`!document.querySelector('[data-mod=road]').hidden && document.querySelector('[data-mod=trail]').hidden`), 'campos de asfalto');
  await click('#profile-submit');
  await wait(`!document.getElementById('profile-dialog').open`);
  const road = await J(`D.months['2027-02'].sessions.map(s => s.date.slice(8) + ':' + s.type + (s.done ? '✓' : ''))`);
  console.log('road', road.join(' '));
  ok(await ev(`sessionOn('2027-02-27') && sessionOn('2027-02-27').type === 'race'`), 'día de carrera');
  ok(await ev(`sessionOn('2027-02-27').fuel.length === 3 && /Desayuno/.test(sessionOn('2027-02-27').fuel[0])`), 'guía nutricional de carrera');
  ok(await ev(`D.months['2027-02'].sessions.filter(s => s.date > '2027-02-20' && s.date < '2027-02-27').every(s => s.kind !== 'long' && !QUALITY.has(s.type))`), 'semana de afinamiento');
  ok(await ev(`D.months['2027-02'].sessions.filter(s => s.date <= '2027-02-16').every(s => !['intervals','tempo'].includes(s.type))`), 'pasado no rehecho');
  ok(await ev(`D.months['2027-02'].sessions.filter(s => s.done).length >= 2`), 'ticks conservados');

  // ---- Oposiciones (vista previa con la biblioteca) ----
  await ev(`D.library.push(sanitizePlan({ id: 'op1', name: 'Bomberos 2027', module: 'opos', oposType: 'bomberos', days: 6 })); renderLibrary(); openPlan('op1')`);
  const opTxt = await ev(`document.getElementById('pd-week').textContent`);
  ok(/Press banca/.test(opTxt) && /Natación/.test(opTxt) && /1000 m/.test(opTxt), 'semana de bomberos');
  await ev(`document.getElementById('plan-dialog').close()`);
  const cnp = await J(`(() => { const p = { ...D.profile, module: 'opos', oposType: 'cnp', days: 5 }; return generateSessions('2027-03', p, 'build', 1).map(s => s.type); })()`);
  ok(cnp.includes('mock') && cnp.includes('series') && cnp.includes('circuit'), 'CNP con simulacro: ' + [...new Set(cnp)].join(','));
  const nutri = await J(`(() => { const p = { ...D.profile, module: 'trail', dist: 70 }; const s = generateSessions('2027-03', p, 'build', 1); return { long: s.find(x => x.kind === 'long').fuel, hills: s.find(x => x.type === 'hills').fuel, str: s.find(x => x.kind === 'strength').fuel }; })()`);
  ok(nutri.long.length === 2 && /1 h antes/.test(nutri.long[0]) && nutri.hills.length === 1 && nutri.str === null, 'nutrición según sesión');

  // ---- Restaurar copia ----
  const snap = await ev(`JSON.stringify({ app: 'de-trail-guason', kind: 'backup', version: 3, user: 'alejandro', exportedAt: '2027-02-01T10:00:00Z', data: { ...D, marks: [] } })`);
  await ev(`void importBackup(new File([${JSON.stringify(snap)}], 'b.json'))`);
  ok(await wait(`document.getElementById('confirm-dialog').open`), 'confirmar restauración');
  await click('#cf-yes');
  ok(await wait(`D.marks.length === 0 && D.months['2027-02']`), 'copia restaurada');

  // ---- Calendario: navegar a años pasados ----
  await ev(`location.hash = '#calendario'`);
  await wait(`!document.getElementById('v-cal').hidden`);
  ok(await ev(`[...document.querySelectorAll('#cal-years [data-year]')].map(b => b.dataset.year).join() === '2026,2027,2028'`), 'años navegables');
  await click('[data-year="2026"]');
  ok(await wait(`document.getElementById('cal-title').textContent.toLowerCase().includes('febrero de 2026')`), 'ir a 2026');
  await ev(`calView = '2026-11'; renderCalendar()`);
  ok(await ev(`document.querySelectorAll('#cal-grid .s-done').length >= 13`), 'historial de noviembre');
  ok((await ev(`document.getElementById('cal-month-summary').textContent`)).includes('marcadas tarde'), 'resumen distingue tardías');

  // ---- Progreso con varios meses ----
  await ev(`location.hash = '#progreso'`);
  await wait(`document.querySelectorAll('#chart-comp .hit').length > 0`);
  ok(await ev(`document.querySelectorAll('#chart-comp .hit').length === 3`), 'gráfico con 3 meses (nov, dic, feb)');
  ok(await ev(`document.querySelectorAll('#tbl-months tbody tr').length === 3`), 'tabla de meses');

  console.log('errores JS:', JSON.stringify(api.errors));
  ok(api.errors.length === 0, 'sin errores JS');
  console.log(`${pass} OK, ${fail} FAIL`);
}
