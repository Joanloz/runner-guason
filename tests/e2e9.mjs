// Formato 9: criterios de entrenador, guía FC/ritmo/mixto, tirada en llano, «Cómo ejecutarlo», resumen de hoy,
// asistente con vista previa, técnica de fuerza, gráficos de eficiencia, perfil GPX de la carrera y aviso de calor.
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
  const shot = async name => { if (SHOTS) await api.shot(`${SHOTS}/${name}.png`, 390, 844); };
  async function addRace(name, date, dist, elev) {
    await click('#run-card [data-run=race-add]');
    await wait(`document.getElementById('race-dialog').open`);
    await type('rc-name', name); await type('rc-date', date); await type('rc-dist', String(dist)); if (elev != null) await type('rc-elev', String(elev));
    await click('#rc-submit');
    return wait(`!document.getElementById('race-dialog').open && D.run.races.some(r => r.name === ${JSON.stringify(name)})`);
  }
  await api.mobile(390, 844);

  /* ===== Alta: trail, 10K en 45:00, martes 5 de enero (cuestas) ===== */
  await api.goto(`${BASE}?now=2027-01-05T08:00:00`);
  await wait(`!document.getElementById('login-form').hidden`);
  await type('login-user', 'jose'); await type('login-pass', 'PruebaJose1!');
  await click('#login-submit');
  await wait(`document.getElementById('profile-dialog').open`);
  await type('pr-10k', '45:00');
  await click('#profile-submit');
  ok(await wait(`!document.getElementById('v-plan').hidden && D.months['2027-01']`), 'plan generado');
  ok(await addRace('Trail de la Sierra', '2027-04-18', 42, 2500), 'carrera 1');
  ok(await addRace('Ultra del Norte', '2027-07-10', 70, 4200), 'carrera 2');
  ok(await wait(`document.querySelector('#run-card .race-seq') && document.querySelectorAll('#run-card .race-seq .chip').length === 2 && document.querySelector('#run-card .race-seq').textContent.includes('→')`), 'secuencia Carrera 1 → Carrera 2');
  ok(await ev(`getComputedStyle(document.querySelector('#run-card .rl-main b')).whiteSpace === 'normal'`), 'los nombres de carrera no se recortan en el móvil');
  await click('#run-card .race-seq [data-race]');
  ok(await wait(`document.getElementById('race-dialog').open && !document.getElementById('rc-brief').hidden && document.getElementById('rc-brief-body').textContent.includes('Estrategia por tramos')`), 'al tocar la carrera se ve su ficha con el briefing');
  await ev(`document.getElementById('race-dialog').close()`);

  /* ===== Guía FC / Ritmo / Mixto ===== */
  ok(await ev(`guideOf() === 'hr' && document.querySelector('#today-meta .zp').textContent.includes('ppm')`), 'trail por defecto: guía por FC');
  await click('#today-meta [data-coach=guide]');
  ok(await wait(`D.profile.guide === 'pace' && document.querySelector('#today-meta .zp').textContent.includes('/km') && !document.querySelector('#today-meta .zp').textContent.includes('ppm')`), 'insignia de Hoy: guía por ritmo');
  ok(await ev(`document.querySelector('#today-meta .gbadge').textContent.includes('Ritmo')`), 'la insignia muestra la guía');
  await click('#today-actions [data-act=done]');
  ok(await wait(`sessionOn('2027-01-05').done`), 'en modo Ritmo se marca el tick sin FC');
  await click('#today-actions [data-act=done]');
  await wait(`!sessionOn('2027-01-05').done`);
  await ev(`openProfile()`);
  ok(await ev(`document.querySelector('input[name=guide][value=pace]').checked`), 'el perfil muestra la guía elegida');
  await click('input[name=guide][value=mixed]'); await click('#profile-submit');
  ok(await wait(`D.profile.guide === 'mixed' && /ppm.*\\/km/.test(document.querySelector('#today-meta .zp').textContent)`), 'guía mixta desde el perfil: FC y ritmo');
  ok(await ev(`buildSummary().guide === 'mixed'`), 'el administrador ve la guía');
  await shot('69-hoy-guia-copiar');

  /* ===== Criterios del motor ===== */
  const lt = await J(`ltPaceInfo()`);
  ok(lt.provisional && lt.src === 'est' && lt.sec === Math.round(270 * 1.04), 'ritmo umbral estimado (10K + 4 %) y provisional: ' + JSON.stringify(lt));
  await ev(`location.hash = '#progreso'`);
  await wait(`!document.getElementById('v-prog').hidden`);
  await click('[data-zv=pace]');
  ok(await wait(`document.getElementById('fc-box').textContent.includes('provisional') && document.getElementById('fc-box').textContent.includes('Valídalo')`), 'los ritmos estimados se marcan como provisionales');
  await click('[data-zv=hr]');
  const hills = await J(`[...new Set(Object.values(D.months).flatMap(m => m.sessions).filter(s => s.type === 'hills').map(s => s.title.replace(/\\d+/g, 'n')))]`);
  ok(hills.length >= 3 && hills.every(t => t.includes('cuestas')), 'las cuestas varían de una semana a otra: ' + hills.join(' | '));
  const thr = await J(`[...new Set(generateSessions('2027-03', { ...D.profile, days: 5 }, 'build', 1).filter(s => s.type === 'threshold').map(s => s.title.replace(/\\d+/g, 'n')))]`);
  ok(thr.length >= 2 && thr.every(t => /umbral/.test(t)), 'el umbral cambia de formato: ' + thr.join(' | '));
  const pw = await J(`(() => { const w = planWeeks().weeks; return w.map(x => x.easy); })()`);
  const avg = pw.reduce((a, b) => a + b, 0) / pw.length;
  ok(avg >= 0.75 && avg < 0.95, '80/20: ' + Math.round(avg * 100) + ' % del tiempo suave');
  await ev(`location.hash = '#plan'`);
  await wait(`!document.getElementById('v-plan').hidden`);
  ok(await wait(`document.querySelector('#full-plan .fp-8020') && document.getElementById('full-plan').textContent.includes('% suave') && document.querySelector('#full-plan details.method').textContent.includes('Seiler')`), 'reparto 80/20 y base metodológica en el plan');
  const dl = await J(`(() => { const all = Object.values(D.months).flatMap(m => m.sessions).filter(s => s.kind === 'long' && s.date < '2027-04-01').sort((a, b) => a.date.localeCompare(b.date));
    const i = all.findIndex(s => /Semana de descarga/.test(s.note) && s.blk !== 'afinamiento'); if (i < 1) return null; return { d: all[i].dplus, d0: all[i - 1].dplus, t: all[i].durMin, t0: all[i - 1].durMin, note: all[i].note }; })()`);
  ok(dl && dl.t < dl.t0 && dl.d >= dl.d0 * 0.85 && /desnivel/.test(dl.note), 'descarga en trail largo: menos tiempo y casi el mismo D+: ' + JSON.stringify(dl));
  const sp = await J(`(() => { const s = generateSessions('2027-03', { ...D.profile, module: 'opos', oposType: 'cnp', days: 5 }, 'build', 1); return s.filter(x => /descarga/.test(x.note || '')).map(x => x.note)[0] || ''; })()`);
  ok(/fresco de piernas|chispa/.test(sp), 'descarga en oposiciones: frescura neuromuscular');
  const fuel = await J(`(() => { const s = generateSessions('2027-03', { ...D.profile, dist: 70 }, 'build', 2); const L = s.filter(x => x.kind === 'long').sort((a, b) => b.durMin - a.durMin)[0];
    const e = s.find(x => x.type === 'easy'), h = s.find(x => x.type === 'hills'); return { long: L.fuel[1], easy: e.fuel, hills: h.fuel.join(' ') }; })()`);
  ok(/cada 30–45′/.test(fuel.long) && /sodio/.test(fuel.long) && fuel.easy === null && /no hacen falta geles|gel solo si/.test(fuel.hills), 'avituallamiento escalonado por duración: ' + JSON.stringify(fuel));
  const dec = await J(`(() => { const b = { due: 20, done: 18, compliance: 0.9, late: 0, feels: 10, avgFeel: 4, neg: 0, negShare: 0, negStreak: 0, keyDue: 8, keyMissed: 0, longMissed: 0, tailNeg: 0 };
    return [decide(b).decision, decide({ ...b, keyMissed: 3, longMissed: 2 }), decide({ ...b, tailNeg: 2, neg: 2, negShare: 0.2 })].map(x => typeof x === 'string' ? x : x.decision + '|' + x.reasons.join(' ')); })()`);
  ok(dec[0] === 'build' && dec[1].startsWith('consolidate') && dec[1].includes('sesiones clave') && dec[2].startsWith('consolidate') && dec[2].includes('fatiga'), 'subir escalón exige sesiones clave y sin fatiga: ' + dec.map(x => x.slice(0, 40)).join(' / '));
  const cap = await J(`(() => { const c0 = safetyCap(D.profile); D.run.pauses.push({ from: '2026-12-01', to: '2026-12-20', reason: 'break' }); const c1 = safetyCap(D.profile); D.run.pauses.pop();
    return { s0: c0.strict, s1: c1.strict, p0: projectCap(c0, '2027-02-02', '2027-01-05').longMin, p1: projectCap(c1, '2027-02-02', '2027-01-05').longMin, note: capNote(c1) }; })()`);
  ok(!cap.s0 && cap.s1 && cap.p1 < cap.p0 && cap.note.includes('manda sobre el % del plan'), 'tras más de 14 días parado el tope de seguridad manda: ' + JSON.stringify(cap));
  const est = await J(`(() => { const r = { id: 'z', name: 'Técnica', date: '2027-06-01', dist: 50, elev: 3600 }; const e = raceEstimate(r); return { t: e.t, notes: e.notes.join(' ') }; })()`);
  ok(/Bajadas muy exigentes/.test(est.notes) && /colchón extra/.test(est.notes), 'colchón extra en ultras técnicos y sin tiradas largas recientes');

  /* ===== Sesión: «Cómo ejecutarlo», técnica, llano ===== */
  ok(await ev(`document.querySelector('#weeks details[data-sid] .howto') && document.querySelector('#weeks .howto').textContent.includes('Cómo ejecutarlo')`), '«Cómo ejecutarlo» en cada sesión');
  ok(await ev(`/Guía mixta/.test(document.querySelector('#weeks .howto').textContent)`), 'la pauta cambia con la guía');
  await ev(`document.querySelector('#weeks .howto').scrollIntoView({ block: 'center' })`); await shot('73-como-ejecutarlo');
  const str = await ev(`sessionOn('2027-01-06').id`);
  await ev(`document.querySelector('#weeks details[data-sid="${str}"]').open = true`);
  await click(`#weeks details[data-sid="${str}"] [data-act=tech]`);
  ok(await wait(`document.getElementById('tech-dialog').open && document.querySelector('#tech-body svg.tech-fig line.tl') && document.getElementById('tech-body').textContent.includes('Errores típicos') && document.getElementById('tech-body').textContent.includes('requiere conexión')`), 'Ver técnica: figura sin conexión, pasos, errores y vídeo opcional');
  ok(await ev(`document.getElementById('tech-sub').textContent.includes('×')`), 'con la dosis del día');
  await shot('70-tecnica');
  await ev(`document.getElementById('tech-dialog').close()`);
  const lg = await ev(`sessionOn('2027-01-09').id`);
  await ev(`document.querySelector('#weeks details[data-sid="${lg}"]').open = true`);
  await click(`#weeks details[data-sid="${lg}"] [data-act=flat]`);
  ok(await wait(`sessionOn('2027-01-09').flat && sessionDplus(sessionOn('2027-01-09')) === 0 && document.querySelector('#weeks details[data-sid="${lg}"] .day-title').textContent === 'Tirada larga en llano'`), 'tirada larga pasada a llano sin romper el plan');
  ok(await ev(`!document.querySelector('#weeks details[data-sid="${lg}"]').textContent.includes('Desnivel objetivo') && sessionOn('2027-01-09').steps.some(x => x[0] === 'Desnivel objetivo')`), 'se oculta el D+ pero la sesión original se conserva');
  await ev(`document.querySelector('#weeks details[data-sid="${lg}"]').open = true`);
  await click(`#weeks details[data-sid="${lg}"] [data-act=flat]`);
  ok(await wait(`!sessionOn('2027-01-09').flat`), 'y vuelve a montaña');

  /* ===== Resumen de hoy en texto ===== */
  await click('#today-actions [data-coach=copy]');
  await wait(`window.lastCopied`); console.log('copiado:', JSON.stringify(await ev(`window.lastCopied`)));
  ok(await wait(`window.lastCopied && window.lastCopied.startsWith('Guasón · Martes') && /cuestas/.test(window.lastCopied) && /ppm/.test(window.lastCopied) && !/\{Z|<span|<li/.test(window.lastCopied)`), 'copiar resumen de hoy en texto plano');

  /* ===== Asistente ===== */
  ok(await ev(`!document.getElementById('chat-fab').hidden`), 'botón flotante del asistente');
  await click('#chat-fab');
  ok(await wait(`document.getElementById('chat-dialog').open && document.querySelectorAll('#chat-chips .chip').length === CHAT_CHIPS.length && CHAT_CHIPS.length >= 6`), 'asistente con chips rápidos');
  await click('[data-chat-chip="Estoy cansado hoy"]');
  ok(await wait(`document.querySelector('#chat-log .msg.bot:last-child [data-chat=apply]') && document.querySelector('#chat-log .msg.bot:last-child').textContent.includes('Regenerativo')`), 'cansado: vista previa con Aplicar y Descartar');
  ok(await ev(`!D.sleep.bad`), 'sin aplicar no cambia nada');
  await click('#chat-log [data-chat=apply]');
  ok(await wait(`D.sleep.bad && D.sleep.why === 'tired' && document.getElementById('today-title').textContent.includes('cansancio') && sessionOn('2027-01-05').type === 'hills'`), 'aplicado: solo la sesión de hoy, el mes sigue congelado');
  await ev(`chatAsk('muévelo a mañana')`);
  ok(await wait(`document.querySelector('#chat-log .msg.bot:last-child').textContent.includes('pasa a mañana')`), 'mover: vista previa');
  await click('#chat-log [data-chat=discard]');
  ok(await wait(`document.querySelector('#chat-log .msg.bot:last-child').textContent.includes('Descartado') && sessionOn('2027-01-05').type === 'hills'`), 'descartar no mueve nada');
  await ev(`chatAsk('Hazlo en llano')`);
  ok(await wait(`document.querySelector('#chat-log .msg.bot:last-child').textContent.includes('Tirada larga en llano')`), 'llano: propone la tirada del sábado');
  await click('#chat-log [data-chat=apply]');
  ok(await wait(`sessionOn('2027-01-09').flat`), 'llano aplicado desde el asistente');
  await ev(`chatAsk('pásalo a ritmo')`);
  await click('#chat-log [data-chat=apply]');
  ok(await wait(`D.profile.guide === 'pace'`), 'pásalo a ritmo');
  await ev(`chatAsk('Explícame este entreno')`);
  ok(await wait(`document.querySelector('#chat-log .msg.bot:last-child').textContent.includes('Cómo ejecutarlo') && !document.querySelector('#chat-log .msg.bot:last-child [data-chat]')`), 'explicar: sin cambios que aplicar');
  await ev(`chatAsk('quiero un unicornio')`);
  ok(await wait(`document.querySelector('#chat-log .msg.bot:last-child').textContent.includes('Prueba con')`), 'lo que no entiende: sugerencias');
  ok(await ev(`!/sk-ant-|sk-[A-Za-z0-9]{20,}|service_role/i.test(document.documentElement.outerHTML)`), 'sin claves de API privadas en la app');
  await shot('71-asistente');
  await ev(`document.getElementById('chat-dialog').close()`);
  await ev(`setGuide('hr', true)`);

  /* ===== Gráficos de eficiencia ===== */
  const ch = await ev(`(() => { const pts = []; for (let i = 0; i < 10; i++) pts.push({ date: addDays('2026-11-02', i * 7), p: 330 - i, hr: 140, ef: 1.2 + i * 0.01, dec: i % 3 ? 4 + i : null, min: i % 3 ? 90 : 50, hot: i === 4 });
    const h = effCharts(pts); return (h.match(/<svg/g) || []).length + '|' + h.includes('Metros por latido') + '|' + h.includes('Desacople') + '|' + (h.match(/<title>/g) || []).length; })()`);
  ok(ch.startsWith('2|true|true') && Number(ch.split('|')[3]) >= 10, 'gráficos separados de m/latido y desacople con detalle al pasar: ' + ch);

  /* ===== Perfil del recorrido desde GPX ===== */
  const gpx = (() => {
    const pts = [];
    for (let i = 0; i <= 200; i++) {
      const km = i * 0.1, ele = km <= 5 ? 500 + km * 160 : km <= 10 ? 1300 - (km - 5) * 140 : km <= 15 ? 600 : 600 + (km - 15) * 80;
      pts.push(`<trkpt lat="${(40 + i * 0.0009).toFixed(6)}" lon="-3.700000"><ele>${ele.toFixed(1)}</ele></trkpt>`);
    }
    return `<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Sierra</name><trkseg>${pts.join('')}</trkseg></trk></gpx>`;
  })();
  const pr = await J(`(() => { const p = routeFromGpx(${JSON.stringify(gpx)}, 'Sierra'); return { km: p.km, up: p.up, dn: p.dn, cl: p.cl, n: p.pts.length }; })()`);
  ok(pr && Math.abs(pr.km - 20) < 0.5 && pr.up > 1100 && pr.up < 1300 && pr.dn > 600 && pr.dn < 760 && pr.cl.length >= 3 && pr.cl[0][2] > 700 && pr.cl[1][2] < -600, 'GPX: distancia, desnivel y subidas/bajadas: ' + JSON.stringify(pr));
  // Desde la ficha de la carrera
  await ev(`(() => { window.__f = new File([${JSON.stringify(gpx)}], 'sierra.gpx', { type: 'application/gpx+xml' }); return 1; })()`);
  await ev(`openRace(D.run.races[0].id); readRaceGpx(window.__f)`);
  ok(await wait(`document.getElementById('rc-gpx-info').textContent.includes('Perfil cargado')`), 'GPX leído en la ficha de la carrera');
  await click('#rc-submit');
  ok(await wait(`!document.getElementById('race-dialog').open && D.run.races[0].prof && D.run.races[0].prof.cl.length >= 3`), 'perfil guardado con la carrera');
  const bh = await ev(`briefHtml(D.run.races[0])`);
  ok(bh.includes('Perfil del recorrido') && bh.includes('subida +') && bh.includes('bajada') && bh.includes('según el perfil') && bh.includes('En el recorrido'), 'briefing por subidas, bajadas y avituallamiento según el perfil');
  ok((bh.match(/<li>/g) || []).length === await ev(`D.run.races[0].prof.cl.length`), 'un tramo por cada subida, bajada o llano');
  await ev(`location.hash = '#progreso'`);
  await wait(`!document.getElementById('v-prog').hidden && document.querySelector('#race-brief .prof')`);
  await ev(`document.getElementById('brief-card').scrollIntoView()`);
  await shot('72-briefing-perfil');

  /* ===== Aviso de calor (opcional, con la previsión simulada) ===== */
  ok(await ev(`heatCfg().on === false && heatOn('2027-01-05') === null`), 'el aviso de calor viene apagado');
  await ev(`(() => { window.__heatUrl = ''; heatFetch = async url => { window.__heatUrl = url; return { daily: { time: ['2027-01-05', '2027-01-06', '2027-01-09'], temperature_2m_max: [31, 18, 29], apparent_temperature_max: [33, 17, 28] } }; }; heatEnable(true, { lat: 40.4372, lon: -3.7123 }); return 1; })()`);
  ok(await wait(`heatOn('2027-01-05') === 33`), 'previsión leída');
  ok(await ev(`/latitude=40\\.4&longitude=-3\\.7&/.test(window.__heatUrl)`), 'solo se envía la ubicación redondeada (≈10 km)');
  await ev(`location.hash = '#plan'`);
  ok(await wait(`document.getElementById('today-heat').textContent.includes('Calor previsto: 33 °C')`), 'aviso de calor en Hoy');
  ok(await ev(`!localStorage.getItem(heatKey()).includes('40.43') && !JSON.stringify(D).includes('40.4')`), 'la ubicación no se guarda en los datos del servidor');
  await ev(`heatFetch = async () => { throw new Error('offline'); }; heatRefresh(true); 1`);
  ok(await wait(`heatCfg().err`) && await ev(`heatOn('2027-01-05') === 33 && !document.getElementById('v-plan').hidden`), 'si falla la previsión no bloquea nada');
  await ev(`heatEnable(false)`);
  ok(await wait(`!document.getElementById('today-heat').textContent.includes('Calor')`), 'apagado: sin avisos');

  /* ===== Planes: base libre y guía en el diseñador ===== */
  const pl = await J(`(() => { const x = sanitizePlan({ name: 'Base de invierno', module: 'trail', days: 4, free: true, guide: 'pace', race: 'X', date: '2027-05-01' }); const p0 = { ...D.profile }; applyGoal(x); const r = { free: x.free, guide: x.guide, rd: D.profile.raceDate, g: D.profile.guide }; Object.assign(D.profile, p0); return r; })()`);
  ok(pl.free && pl.guide === 'pace' && pl.rd === '' && pl.g === 'pace', 'plan de base libre sin carrera y con su guía');
  await ev(`location.hash = '#disenar'`);
  ok(await wait(`!document.getElementById('v-design').hidden && document.getElementById('dz-free') && document.querySelector('input[name=dz-guide]:checked')`), 'el diseñador tiene base libre y guía');
  await click('#dz-free');
  ok(await ev(`document.getElementById('dz-date').disabled`), 'base libre desactiva la fecha');

  await synced();
  const sd = (await (await fetch(BASE + '__sql', { method: 'POST', body: `select data from app_private.user_state s join app_private.users u on u.id = s.user_id where u.username = 'jose'` })).json())[0].data;
  console.log('srv', JSON.stringify({ v: sd.v, prof: !!sd.run.races[0].prof, flat: (sd.months['2027-01'].sessions.find(s => s.date === '2027-01-09') || {}).flat, g: sd.profile.guide }));
  ok(sd.v === 11 && sd.run.races[0].prof && sd.run.races[0].prof.pts.length > 40 && sd.months['2027-01'].sessions.find(s => s.date === '2027-01-09').flat === true && sd.profile.guide === 'hr', 'servidor en formato 11: perfil GPX, tirada en llano y guía');
  ok(JSON.stringify(sd).length < 300000, 'datos razonables: ' + JSON.stringify(sd).length);
  console.log('errores JS:', JSON.stringify(api.errors));
  ok(!api.errors.length, 'sin errores de JS');
  console.log(`${pass} OK, ${fail} FAIL`);
}
