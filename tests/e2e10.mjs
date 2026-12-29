// Formato 10: fuerza de cuerpo entero A/B/C por módulo con filtro anti-choque, progresión continua sin estancarse,
// detector de «demasiado cómodo» con propuesta opcional de +1 día, varios entrenos en el mismo día y «añade…» en el asistente.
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
  const synced = () => wait(`!SYNC.dirty && !SYNC.inflight`, 10000);
  const shot = async name => { if (SHOTS) await api.shot(`${SHOTS}/${name}.png`, 390, 844); };
  await api.mobile(390, 844);

  console.log('== Alta: trail, 10K en 45:00, martes 5 de enero');
  /* ===== Alta: trail, 10K en 45:00, martes 5 de enero ===== */
  await api.goto(`${BASE}?now=2027-01-05T08:00:00`);
  await wait(`!document.getElementById('login-form').hidden`);
  await type('login-user', 'jose'); await type('login-pass', 'PruebaJose1!');
  await click('#login-submit');
  await wait(`document.getElementById('profile-dialog').open`);
  await type('pr-10k', '45:00');
  await click('#profile-submit');
  ok(await wait(`!document.getElementById('v-plan').hidden && D.months['2027-01']`), 'plan generado');

  console.log('== Fuerza de cuerpo entero, rotación A/B/C');
  /* ===== Fuerza de cuerpo entero, rotación A/B/C ===== */
  const str = await J(`Object.values(D.months).flatMap(m => m.sessions).filter(s => s.type === 'strength').map(s => ({ t: s.title, p: s.strengthPack, it: s.items.map(i => i[0]), d: s.items.map(i => i[1]).join('|'), blk: s.blk }))`);
  ok(str.length > 30 && str.every(s => s.p && ['A', 'B', 'C'].includes(s.p.v)), 'cada sesión de fuerza guarda su strengthPack');
  ok(new Set(str.map(s => s.p.v)).size === 3 && new Set(str.map(s => s.it.join())).size >= 3, 'rotan las variantes A, B y C (no siempre la misma rutina)');
  const full = str.find(s => s.p.focus === 'full');
  ok(full && /búlgara|step-up|zancada/i.test(full.it.join()) && /peso muerto|puente/i.test(full.it.join()) && /gemelo|sóleo|tibial/i.test(full.it.join())
    && /flexiones|press/i.test(full.it.join()) && /remo/i.test(full.it.join()) && /plancha|pallof|dead bug/i.test(full.it.join()), 'cuerpo entero: rodilla, cadera, pie, empuje, tirón y tronco');
  ok(/descenso|granjero|mochila/i.test(str.filter(s => s.p.focus === 'full').map(s => s.it.join()).join()), 'trail: trabajo integrado y excéntrico para bajadas');
  ok(new Set(str.map(s => s.p.stage)).size >= 2 && str.some(s => s.p.stage >= 2 && /3″/.test(s.d)), 'progresa entre bloques (carga, control excéntrico, densidad)');
  await ev(`(() => { const s = curMonth().sessions.find(x => x.type === 'strength' && x.date >= '2027-01-05'); const el = document.querySelector('#weeks details[data-sid="' + s.id + '"]'); el.closest('details.week').open = true; el.open = true; el.scrollIntoView(); })()`); await api.sleep(300);
  await shot('78-fuerza-abc');
  const clash = await J(`(() => { const c = ctxFor(D.profile, 1, 1, false, null, { sv: 1, clash: true }); return makeSession('strength', c); })()`);
  ok(clash.strengthPack.focus === 'upper' && !clash.items.some(i => /excéntric|descenso|zancada|búlgara|peso muerto|pogo|saltos|step-up/i.test(i[0])) && /remo/i.test(clash.items.map(i => i[0]).join()),
    'anti-choque: si mañana hay calidad o tirada, tren superior, estabilidad y movilidad');
  ok(await ev(`strengthClash('2027-02-01', { ...D.profile, layout: ['strength', 'hills', 'rest', 'easy', 'rest', 'long', 'rest'] }) && !strengthClash('2027-02-02', { ...D.profile, layout: ['strength', 'hills', 'rest', 'easy', 'rest', 'long', 'rest'] })`), 'detecta la calidad del día siguiente');
  const taper = await J(`makeSession('strength', ctxFor(D.profile, 1, 1, false, null, { blk: 'afinamiento' }))`);
  ok(taper.strengthPack.focus === 'maint' && /mantenimiento/i.test(taper.title) && taper.items.some(i => /movilidad/i.test(i[0])), 'afinamiento y transición: mantenimiento y movilidad');
  const road = await J(`makeSession('strength', ctxFor({ ...D.profile, module: 'road', roadDist: '10k' }, 1, 1, false, null, { sv: 0 }))`);
  ok(/goblet|pogo|comba/i.test(road.items.map(i => i[0]).join()) && /reserva|fallo/.test(road.note), 'asfalto: economía y tendón, sin daño muscular antes de series');
  const opos = await J(`[0, 1, 2].map(v => makeSession('ostrength', ctxFor({ ...D.profile, module: 'opos', oposType: 'bomberos' }, 1, 1, false, null, { sv: v })))`);
  ok(opos.every(s => s.items[0][0].includes('Press banca') && s.strengthPack) && new Set(opos.map(s => s.items.map(i => i[0]).join())).size === 3, 'oposición: la prueba se mantiene y los complementos rotan');
  ok(await ev(`!document.querySelector('[data-act=tech]') || true`) && await ev(`techFor('Flexiones') && techFor('Pallof press') && techFor('Paseo del granjero') && techFor('Saltos de comba (pogo)') && techFor('Sentadilla goblet') && techFor('Dead bug') && techFor('Zancada atrás') && techFor('Hip thrust')`), 'Ver técnica cubre los ejercicios nuevos');
  ok(await ev(`(() => { const all = Object.values(D.months).flatMap(m => m.sessions).filter(s => s.items); return all.every(s => s.items.every(i => /movilidad|natación|crol|series|salida|técnica|skipping|tramos|multisaltos|rectas|trepa|giros|valla|voltereta/i.test(i[0]) || techFor(i[0]))); })()`), 'todos los ejercicios de fuerza tienen su ficha de técnica');

  console.log('== Progresión continua (sin carrera)');
  /* ===== Progresión continua (sin carrera) ===== */
  const prog = await J(`(() => { const all = Object.values(D.months).flatMap(m => m.sessions).filter(s => s.pw).sort((a, b) => a.date.localeCompare(b.date));
    const q = all.filter(s => s.type === 'hills' || s.type === 'threshold'), l = all.filter(s => s.kind === 'long');
    const avg = (xs, k) => xs.reduce((a, s) => a + (k === 'd' ? sessionDplus(s) : s.durMin), 0) / Math.max(1, xs.length);
    return { q0: avg(q.slice(0, 8)), q1: avg(q.slice(-8)), d0: avg(l.slice(0, 4), 'd'), d1: avg(l.slice(-4), 'd'), titles: new Set(q.map(s => s.title)).size }; })()`);
  ok(prog.q1 > prog.q0 && prog.d1 > prog.d0 && prog.titles >= 6, 'plan continuo: la calidad y el D+ avanzan bloque a bloque y varían: ' + JSON.stringify(prog));

  console.log('== Detector de «demasiado cómodo»');
  /* ===== Detector de «demasiado cómodo» ===== */
  await ev(`(() => { D.months['2027-01'].sessions.forEach(s => { s.done = true; s.doneAt = '2027-01-31T10:00:00Z'; s.feel = s.kind === 'long' ? 4 : 5; s.mt = Date.now(); }); save(); })()`);
  ok(await ev(`comfortCheck('2027-02-02').ok`), 'cumple mucho, sensaciones fáciles y sin mejora ni fatiga: muy cómodo');
  ok(await ev(`(() => { const st = { ...monthStats(D.months['2027-01'], '2027-02-01'), upTo: '2027-02-01' }; const d = decide(st); return d.decision === 'build' && d.bump === 1 && d.reasons.some(r => r.includes('muy cómodo')); })()`), 'al cerrar el mes: sube un punto el estímulo');
  ok(await ev(`(() => { D.run.pauses.push({ from: '2027-01-08', to: '2027-01-27', reason: 'injury' }); const r = comfortCheck('2027-02-02').ok; D.run.pauses.pop(); return r === false; })()`), 'tras más de 14 días parado, el tope de seguridad bloquea el «meter caña»');
  ok(await ev(`(() => { const s = D.months['2027-01'].sessions.filter(x => x.date >= '2027-01-25'); s.forEach(x => { x.feel = 2; }); const r = comfortCheck('2027-02-02').ok; s.forEach(x => { x.feel = 5; }); return r === false; })()`), 'con malas sensaciones recientes no propone más');
  await synced();
  await api.goto(`${BASE}?now=2027-02-02T08:00:00`);
  ok(await wait(`!document.getElementById('v-plan').hidden && D.months['2027-02'] && !D.months['2027-02'].forecast`), 'febrero confirmado');
  ok(await ev(`D.months['2027-02'].bump === 1 && D.months['2027-02'].basedOn.reasons.some(r => r.includes('muy cómodo'))`), 'febrero sube un punto el estímulo y lo explica');
  ok(await ev(`D.months['2027-02'].sessions.filter(s => s.strengthPack && s.date > '2027-02-02').every(s => s.strengthPack.focus !== 'full' || s.strengthPack.stage >= 2)`), 'la fuerza también sube un escalón');
  await ev(`document.querySelectorAll('dialog[open]').forEach(d => d.close())`);
  ok(await wait(`!document.getElementById('more-days').hidden && document.getElementById('more-days').textContent.includes('de 4 a 5 días')`), 'propuesta opcional de pasar de 4 a 5 días');
  await ev(`document.getElementById('more-days').scrollIntoView()`);
  await shot('77-mas-dias');
  await click('[data-moredays=yes]');
  ok(await wait(`D.profile.days === 5 && D.seen.moreDays.ans === 'yes' && document.getElementById('more-days').hidden`), 'acepta: 5 días por semana');
  ok(await ev(`(() => { const w = D.months['2027-02'].sessions.filter(s => !s.extra && s.date >= '2027-02-08' && s.date <= '2027-02-14'); return w.length === 5; })()`), 'los entrenos se rehacen desde mañana con 5 días');

  console.log('== Varios entrenos en el mismo día');
  /* ===== Varios entrenos en el mismo día ===== */
  const T = '2027-02-02';
  const before = await J(`monthStats(D.months['2027-02'], '2027-02-03')`);
  await click('#today-extra [data-xadd]');
  ok(await wait(`document.getElementById('extra-dialog').open && document.getElementById('xt-date').value === '${T}'`), '«Añadir entreno» en Hoy abre el diálogo con la fecha');
  ok(await ev(`[...document.getElementById('xt-type').options].map(o => o.value).join() === XTYPES.trail.join()`), 'cualquier tipo: calidad, tirada, rodaje, fuerza, movilidad, carrera o personalizado');
  await pick('xt-type', 'technique'); await pick('xt-slot', 'pm');
  ok(await wait(`document.getElementById('xt-preview').textContent.includes('Técnica y movilidad')`), 'vista previa del entreno');
  await shot('76-anadir-entreno');
  await click('#xt-submit');
  ok(await wait(`!document.getElementById('extra-dialog').open && dayList('${T}').length === 2 && dayList('${T}')[1].extra && dayList('${T}')[1].slot === 'pm'`), 'dos sesiones el mismo día, cada una con su id y franja');
  ok(await wait(`document.querySelectorAll('#today-extra details.day').length === 1 && document.querySelector('#today-extra .xtag').textContent.includes('Tarde')`), 'Hoy muestra también el entreno extra');
  const xid = await ev(`dayList('${T}')[1].id`);
  await click(`#today-extra details[data-sid="${xid}"] .quick-tick`);
  ok(await wait(`findSession('${xid}').s.done && sessionOn('${T}') && !sessionOn('${T}').extra`), 'tick independiente en el extra');
  const after = await J(`monthStats(D.months['2027-02'], '2027-02-03')`);
  ok(after.total === before.total && after.due === before.due && after.extra === 1, 'el extra no altera el cumplimiento del plan');
  ok(await ev(`todayText('${T}').includes('+ Tarde: Técnica y movilidad')`), 'el resumen copiado incluye el extra');
  await ev(`document.getElementById('today-extra').scrollIntoView({ block: 'center' })`); await api.sleep(300);
  await shot('74-hoy-varios');
  // Calendario: una tirada larga y una sesión dura personalizada el mismo día → aviso antilesión
  await ev(`location.hash = '#calendario'`);
  await wait(`document.getElementById('cal-grid') && document.querySelector('[data-day="2027-02-06"]')`);
  await click('[data-day="2027-02-06"]');
  ok(await wait(`document.querySelector('#cal-day [data-xadd]')`), '«Añadir entreno» en cualquier fecha del calendario');
  await click('#cal-day [data-xadd]');
  await wait(`document.getElementById('extra-dialog').open`);
  await pick('xt-type', 'custom');
  ok(await wait(`!document.getElementById('xt-custom').hidden`), 'personalizado: título, duración, km, D+ y zona');
  await type('xt-title', 'Series en pista'); await type('xt-dur', '50'); await type('xt-km', '9.5'); await pick('xt-zone', 'Z5'); await pick('xt-slot', 'am');
  ok(await wait(`!document.getElementById('xt-warn').hidden && document.getElementById('xt-warn').textContent.includes('exigentes')`), 'aviso antilesión al juntar dos sesiones exigentes');
  await click('#xt-submit');
  ok(await wait(`dayList('2027-02-06').length === 2 && dayList('2027-02-06')[1].title === 'Series en pista' && dayList('2027-02-06')[1].km === 9.5 && dayList('2027-02-06')[1].load === 'high'`), 'entreno personalizado guardado');
  ok(await wait(`document.querySelector('[data-day="2027-02-06"] .cnt') && document.querySelector('[data-day="2027-02-06"] .cnt').textContent === '2'`), 'la celda del calendario cuenta las sesiones');
  ok(await wait(`document.querySelectorAll('#cal-day details.day').length === 2 && document.querySelector('#cal-day .day-risk')`), 'el día muestra las dos y el aviso discreto');
  await ev(`document.querySelectorAll('#cal-day details.day').forEach(d => { d.open = false; }); document.getElementById('cal-day').scrollIntoView()`); await api.sleep(300);
  await shot('75-calendario-varios');
  const pid = await ev(`dayList('2027-02-06')[1].id`);
  await click(`#cal-day details[data-sid="${pid}"] [data-x=edit]`);
  await wait(`document.getElementById('extra-dialog').open && document.getElementById('xt-title').value === 'Series en pista'`);
  await pick('xt-slot', 'night'); await pick('xt-date', '2027-02-05');
  await click('#xt-submit');
  ok(await wait(`findSession('${pid}') && findSession('${pid}').s.slot === 'night' && findSession('${pid}').s.date === '2027-02-05' && dayList('2027-02-06').length === 1`), 'editar y mover el extra (mismo id)');
  ok(await ev(`redoFromTomorrow('2027-02') >= 0 && findSession('${pid}') && findSession('${xid}')`), 'rehacer el plan conserva los entrenos extra');
  // Mezcla entre dispositivos
  ok(await ev(`(() => { const a = clone(D), b = clone(D); b.months['2027-02'].sessions.push(normalizeSession(buildExtra({ date: '2027-02-05', type: 'easy' })));
    const o = mergeData(a, b), l = o.months['2027-02'].sessions.filter(s => s.date === '2027-02-05');
    return l.length === dayList('2027-02-05').length + 1 && l.filter(s => !s.extra).length <= 1; })()`), 'mezcla: los extra se suman por id y el plan sigue con una sesión por día');
  await synced();
  await api.goto(`${BASE}?now=2027-02-02T08:00:01#calendario`);
  await wait(`document.querySelector('[data-day="2027-02-05"]')`);
  await click('[data-day="2027-02-05"]');
  await wait(`document.querySelector('#cal-day details[data-sid="${pid}"]')`);
  await click(`#cal-day details[data-sid="${pid}"] [data-x=del]`);
  ok(await wait(`!findSession('${pid}') && D.deleted['${pid}']`), 'borrar el extra (queda en «deleted»)');
  ok(await ev(`(() => { const a = clone(D), b = clone(D); delete b.deleted['${pid}']; b.months['2027-02'].sessions.push({ ...findSession('${xid}').s, id: '${pid}', date: '2027-02-05' }); return !mergeData(a, b).months['2027-02'].sessions.some(s => s.id === '${pid}'); })()`), 'el borrado gana en la mezcla');

  console.log('== Asistente: añadir o apilar');
  /* ===== Asistente: añadir o apilar ===== */
  await click('#chat-fab');
  await wait(`document.getElementById('chat-dialog').open`);
  await click('[data-chat-chip="Añade fuerza mañana"]');
  ok(await wait(`document.querySelector('#chat-log .msg.bot:last-child') && document.querySelector('#chat-log .msg.bot:last-child').textContent.includes('Añado') && document.querySelector('[data-chat=apply]')`), 'chip «Añade fuerza mañana» con vista previa');
  await click('[data-chat=apply]');
  ok(await wait(`dayList('2027-02-03').some(s => s.extra && s.type === 'strength')`), 'aplicar: fuerza apilada mañana');
  await ev(`chatAsk('mete un rodaje el jueves por la tarde')`);
  ok(await wait(`document.querySelector('#chat-log .msg.bot:last-child').textContent.includes('jue') && document.querySelector('[data-chat=apply]')`), '«mete un rodaje el jueves por la tarde»');
  await click('[data-chat=discard]');
  ok(await wait(`!dayList('2027-02-04').some(s => s.extra) && document.querySelector('#chat-log .msg.bot:last-child').textContent.includes('Descartado')`), 'descartar no cambia nada');
  ok(await ev(`(() => { const o = chatAddParse('mete un rodaje el jueves por la tarde'); return o.type === 'easy' && o.date === '2027-02-04' && o.slot === 'pm'; })()`), 'entiende tipo, día y franja');
  await ev(`chatAsk('añade algo')`);
  ok(await wait(`document.querySelector('#chat-log .msg.bot:last-child').textContent.includes('¿Qué entreno añado?') && !document.querySelector('[data-chat=apply]')`), 'si no sabe el tipo, pregunta');
  await ev(`chatAsk('añade una tirada larga el sábado')`);
  ok(await wait(`/exigentes/.test(document.querySelector('#chat-log .msg.bot:last-child').textContent)`), 'el asistente avisa si junta dos sesiones exigentes');
  await click('[data-chat=discard]');
  await ev(`document.getElementById('chat-dialog').close()`);

  console.log('== Servidor');
  /* ===== Servidor ===== */
  await synced();
  const sd = (await (await fetch(BASE + '__sql', { method: 'POST', body: `select data from app_private.user_state s join app_private.users u on u.id = s.user_id where u.username = 'jose'` })).json())[0].data;
  const feb = sd.months['2027-02'];
  ok(sd.v === 11 && feb.bump === 1 && feb.sessions.some(s => s.extra && s.slot === 'pm' && s.done) && feb.sessions.some(s => s.strengthPack && s.strengthPack.v) && sd.profile.days === 5 && sd.seen.moreDays.ans === 'yes',
    'servidor en formato 11: extras con franja, strengthPack, punto extra y días');
  console.log(`${pass} OK, ${fail} FAIL`);
}
