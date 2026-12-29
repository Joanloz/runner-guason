// Paso 1 (motor): reajuste de lo futuro sin congelación rígida, alternativas sin impacto por lesión,
// vacaciones (off / flex) y vuelta progresiva. Todo en src/js2-engine.js.
const BASE = 'http://localhost:8790/';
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
  await api.mobile(390, 844);

  console.log('== Alta: trail, 4 días, martes 5 de enero');
  await api.goto(`${BASE}?now=2027-01-05T08:00:00`);
  await wait(`!document.getElementById('login-form').hidden`);
  await type('login-user', 'jose'); await type('login-pass', 'PruebaJose1!');
  await click('#login-submit');
  await wait(`document.getElementById('profile-dialog').open`);
  await type('pr-10k', '45:00');
  await click('#profile-submit');
  ok(await wait(`!document.getElementById('v-plan').hidden && D.months['2027-01'] && D.months['2027-02']`), 'plan generado');

  console.log('== reconcileFutureSessions respeta lo tocado');
  const prep = await J(`(() => {
    const T = todayKey(), jan = D.months['2027-01'];
    const fut = jan.sessions.filter(s => s.date > T && !s.extra);
    const [a, b, c, d, f] = fut;
    a.done = true; a.doneAt = Date.now();
    b.act = 'act-reloj-1'; b.done = true; b.doneBy = 'act';
    c.pinned = true;
    d.feel = 4;
    D.deleted[f.id] = Date.now();
    const x = normalizeSession(buildExtra({ date: fut[6].date, type: 'technique', slot: 'pm' }));
    jan.sessions.push(x);
    const ids = [a.id, b.id, c.id, d.id, f.id, x.id];
    const snap = JSON.stringify(ids.map(id => findSession(id).s));
    const past = JSON.stringify(Object.values(D.months).flatMap(m => m.sessions).filter(s => s.date <= T));
    D.profile.days = 5; D.profile.layout = null;
    const n = reconcileFutureSessions(D, { reason: 'perfil' });
    const after = ids.map(id => { const r = findSession(id); return r ? r.s : null; });
    return { ids, n, same: snap === JSON.stringify(after), pastSame: past === JSON.stringify(Object.values(D.months).flatMap(m => m.sessions).filter(s => s.date <= T)),
      log: D.lastReconcileLog, dup: Object.values(D.months).some(m => { const ds = m.sessions.filter(s => !s.extra).map(s => s.date); return new Set(ds).size !== ds.length; }),
      revived: Object.values(D.months).flatMap(m => m.sessions).filter(s => D.deleted[s.id] && s.id !== f.id).length,
      febDays: (() => { const fb = D.months['2027-02'].sessions.filter(s => !s.extra && s.date >= '2027-02-08' && s.date <= '2027-02-14'); return fb.length; })() };
  })()`);
  ok(prep && prep.n > 0, 'cambia lo futuro al editar el perfil (antes quedaba congelado) · ' + (prep && prep.n));
  ok(prep.same, 'no toca sesiones hechas, con actividad (activityId), fijadas, con sensación, extra ni borradas');
  ok(prep.pastSame, 'lo de hoy y lo pasado no cambia');
  ok(!prep.dup && prep.revived === 0, 'una sesión del plan por día y no revive nada borrado');
  ok(prep.febDays === 5, 'los meses previstos también siguen al perfil (5 días) · ' + prep.febDays);
  const L = prep.log;
  ok(L && L.reason === 'perfil' && L.from === '2027-01-06' && L.changed.length + L.added.length + L.removed.length > 0, 'lastReconcileLog con lo que cambia');
  ok(['hecha', 'con actividad', 'fijada', 'con sensación', 'borrada', 'entreno extra'].every(w => L.kept.some(k => k.why === w)), 'el registro dice qué se respeta y por qué · ' + JSON.stringify(L.kept.map(k => k.why)));
  ok(await ev(`reconcileFutureSessions(D, { reason: 'otra vez' }) === 0`), 'sin cambios en el perfil, el reajuste no cambia nada');
  ok(await ev(`(() => { const s = D.months['2027-02'].sessions.find(s => !s.extra); s.pinned = true; const j = JSON.stringify(s); D.profile.days = 4; D.profile.layout = null; refreshForecast(); redoFromTomorrow('2027-01'); return JSON.stringify(findSession(s.id).s) === j; })()`),
    'refreshForecast y redoFromTomorrow tampoco tocan lo fijado');

  console.log('== buildInjuryAlternative');
  const alt = await J(`(() => {
    const all = Object.values(D.months).flatMap(m => m.sessions).filter(s => !s.extra);
    const hard = all.find(s => s.kind === 'hard'), long = all.find(s => s.kind === 'long'), easy = all.find(s => s.type === 'easy'), str = all.find(s => s.type === 'strength');
    const cap = safetyCap(D.profile), I = (p, ok24 = true) => ({ active: true, painLevel: p, last24hOk: ok24 });
    const b = (s, i) => { const r = buildInjuryAlternative(s, i, cap); return { type: r.type, kind: r.kind, impact: r.impact, alt: r.alt, dplus: r.dplus, dur: r.durMin, same: r === s, items: (r.items || []).map(x => x[0]).join() }; };
    return { cap, h0: b(hard, I(0)), h3: b(hard, I(3)), e3: b(easy, I(3)), h5: b(hard, I(5)), l5: b(long, I(5)), e5: b(easy, I(5)), e5n: b(easy, I(5, false)), h8: b(hard, I(8)), s3: b(str, I(3)),
      race: buildInjuryAlternative({ type: 'race', kind: 'race', title: 'Carrera', date: '2027-01-20' }, I(5)).type };
  })()`);
  ok(alt.h0.same, 'sin dolor y bien en 24 h: la sesión sigue igual');
  ok(alt.h3.type === 'bike' && alt.h3.impact === 'none' && alt.h3.kind === 'cross' && alt.h3.alt === 'hills', 'dolor leve: la calidad pasa a bici sin impacto (guarda la original)');
  ok(['elliptical', 'row'].includes(alt.e3.type) && alt.e3.impact === 'low', 'dolor leve: el rodaje pasa a elíptica o remo');
  ok(alt.h5.type === 'aquajog' && alt.l5.type === 'bike' && alt.l5.dplus === 0 && ['swim', 'bike'].includes(alt.e5.type), 'dolor medio: aquajogging, bici larga y natación, sin D+');
  ok(alt.e5n.type === 'mobility' && alt.h8.type === 'mobility', 'peor en 24 h o dolor fuerte: movilidad o descanso');
  ok(alt.s3.type === 'gym' && alt.s3.kind === 'strength' && alt.s3.impact === 'none' && !/búlgara|salto|pogo|excéntric/i.test(alt.s3.items), 'la fuerza pasa a fuerza adaptada sin saltos ni excéntricos');
  ok(alt.race === 'race', 'la carrera no se sustituye');
  ok(await ev(`(() => { const cap0 = JSON.stringify(safetyCap(D.profile)); D.months['2027-01'].sessions.push(normalizeSession({ id: 'bici-larga', date: '2027-01-04', type: 'bike', kind: 'cross', impact: 'none', title: 'Bici larga', durMin: 240, done: true, mt: 1 }));
    const same = JSON.stringify(safetyCap(D.profile)) === cap0; D.months['2027-01'].sessions = D.months['2027-01'].sessions.filter(s => s.id !== 'bici-larga'); return same; })()`), 'una bici larga hecha no infla el tope de seguridad de carrera');

  console.log('== Lesión activa en el plan');
  const inj = await J(`(() => {
    const T = todayKey();
    D.injury = { active: true, area: 'rodilla', painLevel: 5, last24hOk: true, since: T, mt: Date.now() };
    const n = reconcileFutureSessions(D, { reason: 'lesión' });
    const all = Object.values(D.months).flatMap(m => m.sessions).filter(s => !s.extra && s.date > T);
    const near = all.filter(s => s.date <= addDays(T, 10) && !protectedWhy(s)), far = all.filter(s => s.date > addDays(T, 12));
    const r = { n, near: near.map(s => s.type + '/' + s.impact), farRun: far.some(s => s.kind === 'hard' || s.kind === 'long'), why: D.lastReconcileLog.changed.some(c => c.why === 'lesión') };
    D.injury = { ...D.injury, active: false, painLevel: 0, mt: Date.now() };
    r.back = reconcileFutureSessions(D, { reason: 'alta' }) > 0 && Object.values(D.months).flatMap(m => m.sessions).filter(s => s.date > T && s.date <= addDays(T, 10) && !s.extra).every(s => !s.impact || protectedWhy(s));
    return r;
  })()`);
  ok(inj.n > 0 && inj.near.length && inj.near.every(t => /^(bike|swim|aquajog|gym|mobility)\/(none)$/.test(t)), 'con dolor 5/10, los próximos 10 días sin impacto · ' + inj.near.join(' '));
  ok(inj.farRun && inj.why, 'más allá sigue el plan de carrera y el registro explica el cambio');
  ok(inj.back, 'al dar el alta vuelve la carrera (lo hecho no cambia)');

  console.log('== Vacaciones y vuelta progresiva');
  const vac = await J(`(() => {
    const r1 = applyReturnRamp({ id: 'vac-1', startDate: '2027-01-18', endDate: '2027-01-24', mode: 'off' });
    const jan = D.months['2027-01'].sessions.filter(s => !s.extra);
    const inOff = jan.filter(s => s.date >= '2027-01-18' && s.date <= '2027-01-24' && !protectedWhy(s)).length;
    const back = jan.filter(s => s.date >= '2027-01-25' && s.date <= '2027-01-27');
    const backQ = jan.filter(s => s.date >= '2027-01-25' && s.date <= '2027-01-27');
    const r2 = applyReturnRamp({ id: 'vac-2', startDate: '2027-02-01', endDate: '2027-02-14', mode: 'flex' });
    const feb = D.months['2027-02'], flex = feb.sessions.filter(s => s.date >= '2027-02-01' && s.date <= '2027-02-14' && !s.extra && !protectedWhy(s));
    const st = monthStats(feb, '2027-02-28');
    const r3 = applyReturnRamp({ id: 'vac-3', startDate: '2027-03-01', endDate: '2027-03-30', mode: 'off' });
    const mar = (D.months['2027-03'] || { sessions: [] }).sessions.filter(s => !s.extra), apr = (D.months['2027-04'] || { sessions: [] }).sessions.filter(s => !s.extra);
    const ret = [...mar, ...apr].filter(s => s.date >= '2027-03-31' && s.date <= '2027-04-09');
    return { l1: r1.ramp.label, inOff, backWhy: back.filter(s => s.kind !== 'strength').every(s => s.why === 'vuelta'), backQ: backQ.some(s => QUALITY.has(s.type)), note: (back[0] || {}).note || '',
      l2: r2.ramp.label, flexN: flex.length, flexOpt: flex.every(s => s.opt), flexQ: flex.some(s => QUALITY.has(s.type) || s.kind === 'long'),
      total: st.total, nonOpt: feb.sessions.filter(s => !s.extra && !s.opt).length,
      l3: r3.ramp.label, marOff: mar.filter(s => s.date <= '2027-03-30').length, retQ: ret.some(s => QUALITY.has(s.type)), retN: ret.length,
      strict: safetyCap(D.profile, '2027-03-31').strict, nv: D.vacations.length };
  })()`);
  ok(vac.l1 === 'una semana' && vac.inOff === 0, 'vacaciones «off» de 7 días: sin entrenos esos días');
  ok(vac.backWhy && !vac.backQ && /Vuelta de vacaciones/.test(vac.note), 'vuelta de una semana: rampa con 3 días sin series · ' + vac.note);
  ok(vac.l2 === 'una semana' && vac.flexN > 0 && vac.flexOpt && !vac.flexQ, 'vacaciones «flex»: rodajes suaves opcionales, sin calidad ni largas');
  ok(vac.total === vac.nonOpt, 'las opcionales no hechas no cuentan para el cumplimiento');
  ok(vac.l3 === 'un mes' && vac.marOff === 0 && vac.retN > 0 && !vac.retQ, 'un mes fuera: rampa de vuelta larga sin calidad los primeros 10 días');
  ok(vac.strict === true, 'tras un mes de vacaciones el tope de seguridad es estricto');
  ok(vac.nv === 3, 'vacaciones guardadas');

  console.log('== Se conserva al guardar y recargar');
  await ev(`(() => { const s = Object.values(D.months).flatMap(m => m.sessions).find(s => s.date > todayKey() && !s.extra && !s.done); s.pinned = true; window.__pin = s.id; localStorage.setItem('pin-id', s.id); save(); })()`);
  await synced();
  await api.goto(`${BASE}?now=2027-01-05T09:00:01`);
  await wait(`typeof D !== 'undefined' && D && D.profile && document.getElementById('boot').hidden`);
  await api.sleep(500);
  const kept = await J(`(() => { const s = findSession(localStorage.getItem('pin-id')); return { pin: s && s.s.pinned, nv: D.vacations.length, modes: D.vacations.map(v => v.mode).join(), inj: D.injury && D.injury.area, log: D.lastReconcileLog && D.lastReconcileLog.reason }; })()`);
  ok(kept && kept.pin && kept.nv === 3 && kept.modes === 'off,flex,off' && kept.inj === 'rodilla' && kept.log, 'fijadas, vacaciones, lesión y registro sobreviven a la recarga · ' + JSON.stringify(kept));
  const sd = (await (await fetch(BASE + '__sql', { method: 'POST', body: `select data from app_private.user_state s join app_private.users u on u.id = s.user_id where u.username = 'jose'` })).json())[0].data;
  ok(Array.isArray(sd.vacations) && sd.vacations.length === 3 && sd.lastReconcileLog, 'el servidor guarda vacaciones y registro');
  console.log(`${pass} OK, ${fail} FAIL`);
}
