// Edición anterior de carrera con freno anti-reventón: formulario, briefing, insignia y enganche en reconcileFutureSessions.
const BASE = 'http://localhost:8790/';
const SHOTS = process.env.SHOTS;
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
  const radio = (name, v) => ev(`(() => { const r = document.querySelector('input[name=${name}][value=${v}]'); r.checked = true; r.dispatchEvent(new Event('change', {bubbles:true})); })()`);
  await api.mobile(390, 844);
  const shot = async (name, sel) => { if (!SHOTS) return; if (sel) await ev(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: name === "e17-badge" ? "center" : "start" })`); await api.sleep(250); await api.shot(`${SHOTS}/${name}.png`, 390, 844); };

  console.log('== Alta: trail, 5 de enero');
  await api.goto(`${BASE}?now=2027-01-05T08:00:00`);
  await wait(`!document.getElementById('login-form').hidden`);
  await type('login-user', 'jose'); await type('login-pass', 'PruebaJose1!');
  await click('#login-submit');
  await wait(`document.getElementById('profile-dialog').open`);
  await type('pr-10k', '45:00');
  await click('#profile-submit');
  ok(await wait(`!document.getElementById('v-plan').hidden && D.months['2027-04'] && D.run.status === 'active'`), 'plan activo');

  console.log('== Formulario: bloque «Edición anterior»');
  const fillRace = async (time, focus) => {
    await ev(`openRace(${JSON.stringify(await ev(`(D.run.races.find(r => r.date === '2027-05-16') || {}).id || ''`)) || 'null'})`);
    await type('rc-name', 'Trail del Guasón'); await type('rc-date', '2027-05-16'); await type('rc-dist', '25'); await type('rc-elev', '1200');
    await ev(`document.getElementById('rc-prev').open = true`);
    await ev(`document.getElementById('rc-prev-year').value = '2026'`);
    await type('rc-prev-time', time);
    if (focus) await radio('rcFocus', focus);
    await click('#rc-submit');
  };
  await ev(`openRace(null)`);
  ok(await ev(`document.getElementById('rc-prev') && !document.getElementById('rc-prev').hidden && document.getElementById('rc-prev-year').options.length >= 5`), 'bloque con selector de año');
  ok(await ev(`document.getElementById('rc-prev-time').type === 'text' && document.getElementById('rc-prev-time').placeholder === '1:00:00'`), 'campo de tiempo de texto (teclado con «:»)');
  ok(await ev(`[...document.querySelectorAll('input[name=rcFocus]')].map(r => r.value).join() === 'beat,match,ref'`), 'tres enfoques');
  ok(/nunca salta el límite de seguridad ni manda más que el reloj/.test(await ev(`document.getElementById('rc-prev').textContent`)), 'nota del freno');
  await ev(`document.getElementById('race-dialog').close()`);
  // Formato malo: no guarda.
  await fillRace('2h30', 'beat');
  ok(await ev(`document.getElementById('race-dialog').open && document.getElementById('err-rc-prev-time').textContent.length > 0`), 'tiempo mal escrito: error y no se guarda');
  await ev(`document.getElementById('race-dialog').close()`);
  await fillRace('2:40:00', 'beat');
  const race = await J(`D.run.races.find(r => r.date === '2027-05-16')`);
  ok(race && race.prevEditionTimeSec === 9600 && race.prevEditionYear === 2026 && race.prevEditionFocus === 'beat', 'guarda año, tiempo (s) y enfoque · ' + JSON.stringify(race && [race.prevEditionYear, race.prevEditionTimeSec, race.prevEditionFocus]));

  if (SHOTS) { await ev(`openRace(D.run.races.find(r => r.date === '2027-05-16').id)`); await shot('e17-form', '#rc-prev'); await shot('e17-brief', '#rc-brief'); await ev(`document.getElementById('race-dialog').close()`); }
  console.log('== Sesiones clave del bloque específico');
  const S = await J(`Object.values(D.months).flatMap(m => m.sessions).filter(s => s.date > todayKey() && s.date <= '2027-05-16').map(s => ({ id: s.id, date: s.date, type: s.type, kind: s.kind, blk: s.blk, pw: s.pw, ref: s.prevRef || null, brake: s.brake || null, note: s.note || '', dur: s.durMin, dplus: s.dplus || 0, deload: /descarga/i.test(s.note || '') }))`);
  const refd = S.filter(s => s.ref);
  ok(refd.length >= 3, `hay sesiones clave con referencia (${refd.length})`);
  ok(refd.every(s => s.blk === 'especifico'), 'solo en el bloque específico');
  ok(refd.every(s => s.kind === 'hard' || s.kind === 'long'), 'nunca en rodajes suaves, fuerza ni regenerativos');
  ok(S.filter(s => s.blk === 'afinamiento').every(s => !s.ref), 'nunca en el afinamiento');
  // Misma semana: o se endurece la calidad o la tirada larga, nunca las dos.
  const weeks = new Map();
  refd.forEach(s => { const w = s.pw; if (!weeks.has(w)) weeks.set(w, { q: 0, l: 0 }); if (/se endurece la calidad/.test(s.note)) weeks.get(w).q++; if (/tirada larga más exigente/.test(s.note)) weeks.get(w).l++; });
  ok([...weeks.values()].every(w => !(w.q && w.l)), 'nunca calidad dura y tirada larga máxima en la misma semana · ' + JSON.stringify([...weeks.entries()]));
  ok([...weeks.values()].some(w => w.q || w.l), 'el empuje se aplica en alguna semana');
  const capOk = await ev(`(() => { const T = todayKey(), c0 = safetyCap(D.profile); return Object.values(D.months).flatMap(m => m.sessions).filter(s => s.prevRef && s.kind === 'long').every(s => { const c = projectCap(c0, s.date, T); return s.durMin <= Math.max(60, c.longMin) && (s.dplus || 0) <= Math.max(150, c.dplus); }); })()`);
  ok(capOk, 'las tiradas con referencia no pasan el tope de seguridad (+20 % tiempo, +25 % D+)');
  ok(await ev(`Object.values(D.months).flatMap(m => m.sessions).filter(s => s.prevRef && /descarga/i.test(s.note || '')).length === 0`), 'nunca en semanas de descarga');

  console.log('== Insignia y briefing');
  const sid = refd[0].id;
  ok(await ev(`(() => { const f = findSession(${JSON.stringify(sid)}); return /Ref\\. 2:40:00 · freno activo/.test(sessionCard(f.s)); })()`), 'insignia «Ref. 2:40:00 · freno activo»');
  const easy = S.find(s => s.kind === 'run' && !s.ref);
  ok(easy && await ev(`!/freno activo/.test(sessionCard(findSession(${JSON.stringify(easy.id)}).s))`), 'sin insignia en un rodaje suave');
  const bk = await J(`antiBlowout(D.run.races.find(r => r.date === '2027-05-16'))`);
  ok(bk && bk.est > 0 && bk.target > 0 && ['green', 'weeks'].includes(bk.status), 'freno calculado · ' + JSON.stringify(bk && { est: Math.round(bk.est), target: Math.round(bk.target), status: bk.status, push: bk.push }));
  const brief = await ev(`briefHtml(D.run.races.find(r => r.date === '2027-05-16'))`);
  ok(/Rango objetivo realista/.test(brief), 'la estimación actual sigue siendo el valor principal');
  ok(/Año anterior \(2026\)/.test(brief) && /Objetivo con freno/.test(brief) && /Estado del freno/.test(brief) && brief.includes('2:40:00'), 'fila comparativa en el briefing');
  ok(brief.indexOf('Rango objetivo realista') < brief.indexOf('Año anterior'), 'la fila va debajo de la estimación');

  if (SHOTS) { await ev(`(() => { const f = findSession(${JSON.stringify(sid)}); const d = document.createElement('div'); d.id = 'shot-badge'; d.className = 'card'; d.innerHTML = sessionCard(f.s); document.getElementById('run-card').before(d); })()`); await shot('e17-badge', '#shot-badge'); await ev(`document.getElementById('shot-badge').remove()`); }
  console.log('== Ajustado por semanas');
  await fillRace('1:40:00', 'beat');
  const bw = await J(`antiBlowout(D.run.races.find(r => r.date === '2027-05-16'))`);
  ok(bw.status === 'weeks' && bw.target > bw.prev * 0.98 && bw.target < bw.est && bw.antiBlowoutReason.length > 10, 'objetivo imposible: se queda en lo seguro para las semanas que faltan · ' + JSON.stringify({ t: Math.round(bw.target), est: Math.round(bw.est), r: bw.antiBlowoutReason }));
  ok(bw.push <= 1.04, `empuje acotado (${bw.push.toFixed(3)})`);
  ok(/Ajustado por semanas/.test(await ev(`briefHtml(D.run.races.find(r => r.date === '2027-05-16'))`)), 'briefing: «Ajustado por semanas» con motivo');

  console.log('== Lo protegido no cambia al tocar la edición anterior');
  const prot = await J(`(() => { const list = Object.values(D.months).flatMap(m => m.sessions).filter(s => s.prevRef).slice(0, 3); list[0].pinned = true; list[1].done = true; list[2].feel = 4; list.forEach(s => s.mt = Date.now()); save(); return list.map(s => s.id); })()`);
  const before = await J(`${JSON.stringify(prot)}.map(id => JSON.stringify(findSession(id).s))`);
  await fillRace('2:30:00', 'match');
  ok(await ev(`D.lastReconcileLog && D.lastReconcileLog.reason === 'edición anterior'`), 'el cambio pasa por reconcileFutureSessions');
  const afterP = await J(`${JSON.stringify(prot)}.map(id => { const f = findSession(id); return f ? JSON.stringify(f.s) : null; })`);
  ok(afterP.every((x, i) => x === before[i]), 'fijada, hecha y con sensación intactas');
  ok(await ev(`(() => { const seen = new Set(); return Object.values(D.months).flatMap(m => m.sessions).every(s => { if (seen.has(s.id)) return false; seen.add(s.id); return true; }); })()`), 'sin ids duplicados');

  console.log('== Solo referencia: no cambia la carga');
  await fillRace('2:30:00', 'ref');
  const withRef = await J(`Object.values(D.months).flatMap(m => m.sessions).filter(s => s.prevRef && !s.pinned && !s.done && !s.feel).map(s => [s.date, s.durMin])`);
  ok(withRef.length > 0 && await ev(`Object.values(D.months).flatMap(m => m.sessions).filter(s => s.prevRef && !s.done).every(s => /como referencia/.test(s.note) || s.pinned || s.feel)`), 'nota «como referencia»');
  await fillRace('', null);
  ok(await ev(`!D.run.races.find(r => r.date === '2027-05-16').prevEditionTimeSec`), 'vaciar el tiempo quita la edición anterior');
  ok(await ev(`Object.values(D.months).flatMap(m => m.sessions).filter(s => s.prevRef && !s.pinned && !s.done && !s.feel).length === 0`), 'sin edición anterior no queda ninguna insignia nueva');

  console.log('== Frenado por fatiga o lesión');
  await fillRace('2:40:00', 'beat');
  // Test con archivo del reloj que sale peor que las zonas actuales.
  await ev(`(() => { D.tests.push({ id: 'test-x', sessionId: 'x', test: 'lt20', date: addDays(todayKey(), -3), actId: 'a-test', status: 'ready', cur: { ltPace: 300, lthr: 170 }, proposed: { ltPace: 320, lthr: 165 }, metrics: {}, notes: [], mt: Date.now() }); })()`);
  let bf = await J(`antiBlowout(D.run.races.find(r => r.date === '2027-05-16'))`);
  ok(bf.status === 'fatigue' && /test del reloj/.test(bf.antiBlowoutReason) && bf.push < 1 && bf.target >= bf.est, 'test con archivo peor: frenado, objetivo no baja de la estimación');
  await ev(`D.tests = D.tests.filter(t => t.id !== 'test-x')`);
  // Fatiga a 24 h: lo último hecho con mala sensación.
  await ev(`(() => { const s = Object.values(D.months).flatMap(m => m.sessions).filter(s => s.date <= todayKey() && s.kind !== 'strength' && !s.extra).pop(); if (s) { s.done = true; s.feel = 1; s.mt = Date.now(); } })()`);
  bf = await J(`antiBlowout(D.run.races.find(r => r.date === '2027-05-16'))`);
  ok(bf.status === 'fatigue' && /24/.test(bf.antiBlowoutReason), 'fatiga a 24 h: frenado · ' + bf.antiBlowoutReason);
  await ev(`(() => { Object.values(D.months).flatMap(m => m.sessions).forEach(s => { if (s.feel === 1) s.feel = 4; }); })()`);
  // Lesión: aplaza el objetivo y nada de insignia en las alternativas sin impacto.
  await ev(`(() => { D.injury = { active: true, area: 'rodilla', painLevel: 5, last24hOk: false, since: todayKey(), mt: Date.now() }; reconcileFutureSessions(D, { reason: 'lesión' }); save(); })()`);
  bf = await J(`antiBlowout(D.run.races.find(r => r.date === '2027-05-16'))`);
  ok(bf.status === 'fatigue' && /aplaza/.test(bf.antiBlowoutReason), 'lesión: objetivo aplazado');
  const bb = await ev(`briefHtml(D.run.races.find(r => r.date === '2027-05-16'))`);
  ok(/Frenado por fatiga o lesión/.test(bb) && /Frenado: molestia/.test(bb), 'briefing: estado y línea con el motivo');
  ok(await ev(`Object.values(D.months).flatMap(m => m.sessions).filter(s => s.kind === 'cross' || s.alt).every(s => !s.prevRef)`), 'sin insignia en las alternativas de lesión');
  ok(await ev(`Object.values(D.months).flatMap(m => m.sessions).filter(s => s.prevRef && !s.done && !s.pinned && !s.feel && s.blk === 'especifico').every(s => s.brake === 'fatigue' && /baja un 8 %/.test(s.note))`), 'las sesiones clave bajan un 8 % mientras dura el freno');
  await ev(`(() => { D.injury = { ...D.injury, active: false, painLevel: 0, last24hOk: true, mt: Date.now() }; reconcileFutureSessions(D, { reason: 'alta' }); save(); })()`);
  ok(await J(`antiBlowout(D.run.races.find(r => r.date === '2027-05-16')).status`) !== 'fatigue', 'tras el alta el freno se suelta');

  console.log('== Persistencia');
  await api.goto(`${BASE}?now=2027-01-05T09:00:00`);
  await wait(`typeof D !== 'undefined' && D.run && D.run.races.length`);
  ok(await ev(`(() => { const r = D.run.races.find(r => r.date === '2027-05-16'); return r && r.prevEditionTimeSec === 9600 && r.prevEditionFocus === 'beat'; })()`), 'la edición anterior se conserva al recargar');
  console.log(`${pass} OK, ${fail} FAIL`);
}
