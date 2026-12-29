// Paso 3: persistencia y sincronización. Varias sesiones por fecha, mergeData por id (gana mt), vacaciones, lesión y tests,
// emparejado de actividades con doble sesión y separación de lo que no tiene impacto (bici, natación, gimnasio, movilidad).
import { makeFit } from './fitgen.mjs';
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
  const importFiles = files => ev(`(async () => { await openImport([${files.map(([name, buf]) =>
    `new File([Uint8Array.from(atob(${JSON.stringify(Buffer.from(buf).toString('base64'))}), c => c.charCodeAt(0))], ${JSON.stringify(name)})`).join(',')}]); return 'ok'; })()`);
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

  console.log('== mergeData');
  const mg = await J(`(() => {
    const L = clone(D), R = clone(D), mL = L.months['2027-01'], mR = R.months['2027-01'];
    const plan = mL.sessions.filter(s => !s.extra);
    const k1 = plan[2].date, k2 = plan[3].date, k3 = plan[4].date;
    // 1) Un dispositivo marca hecha; el otro regenera ese día con otro id y más tarde.
    const a = mL.sessions.find(s => s.date === k1); Object.assign(a, { done: true, doneAt: 'x', mt: 1000 });
    const rr = mR.sessions.find(s => s.date === k1); Object.assign(rr, { id: 'regen-1', title: 'Regenerada', mt: 5000 });
    // 2) Fijada en local frente a regenerada en remoto.
    const p = mL.sessions.find(s => s.date === k2); Object.assign(p, { pinned: true, mt: 1000 });
    Object.assign(mR.sessions.find(s => s.date === k2), { id: 'regen-2', mt: 5000 });
    // 3) Varias sesiones el mismo día: una extra en cada dispositivo y una editada en los dos.
    const x = id => normalizeSession({ ...buildExtra({ date: k3, type: 'technique', slot: 'pm' }), id });
    mL.sessions.push({ ...x('ex-L'), slot: 'am' }, { ...x('ex-both'), title: 'Vieja', mt: 100 });
    mR.sessions.push(x('ex-R'), { ...x('ex-both'), title: 'Nueva', mt: 900, impact: 'low', kind: 'cross', act: 'act-9' });
    // 4) Sin tocar: gana la más reciente.
    const k4 = plan[5].date; Object.assign(mR.sessions.find(s => s.date === k4), { title: 'Remota más nueva', mt: 9e12 });
    // Vacaciones, lesión, tests y registro.
    L.vacations = [{ id: 'v1', startDate: '2027-03-01', endDate: '2027-03-07', mode: 'off', mt: 50 }, { id: 'v3', startDate: '2027-05-01', endDate: '2027-05-03', mode: 'flex', mt: 10 }];
    R.vacations = [{ id: 'v1', startDate: '2027-03-01', endDate: '2027-03-10', mode: 'off', mt: 30 }, { id: 'v2', startDate: '2027-04-01', endDate: '2027-04-04', mode: 'flex', mt: 20 }];
    R.deleted = { ...R.deleted, v3: Date.now() };
    L.injury = { active: true, area: 'tobillo', painLevel: 4, last24hOk: true, since: '2027-01-05', mt: 200 };
    R.injury = { active: false, area: '', painLevel: 0, last24hOk: true, since: null, mt: 100 };
    L.tests = [{ id: 'test-a', sessionId: 'a', test: '5k', status: 'applied', mt: 300, notes: [] }];
    R.tests = [{ id: 'test-a', sessionId: 'a', test: '5k', status: 'ready', mt: 200, notes: [] }, { id: 'test-b', sessionId: 'b', test: 'lt20', status: 'pending_file', mt: 10, notes: [] }];
    L.lastReconcileLog = { at: 10, reason: 'viejo' }; R.lastReconcileLog = { at: 20, reason: 'nuevo' };
    const M = mergeData(L, R), m = M.months['2027-01'];
    const day = k => m.sessions.filter(s => s.date === k);
    const ex = day(k3).filter(s => s.extra);
    return {
      done: day(k1).filter(s => !s.extra).length === 1 && day(k1)[0].done && day(k1)[0].id === a.id,
      pinned: day(k2).filter(s => !s.extra).length === 1 && day(k2)[0].pinned,
      extras: ex.map(s => s.id).sort().join(), both: ex.find(s => s.id === 'ex-both'), exL: ex.find(s => s.id === 'ex-L'),
      plan3: day(k3).filter(s => !s.extra).length, newer: day(k4)[0].title,
      vac: M.vacations.map(v => v.id + ':' + v.endDate).sort().join(), inj: M.injury.area, tests: M.tests.map(t => t.id + ':' + t.status).sort().join(), log: M.lastReconcileLog.reason,
      alias: normalizeSession({ date: '2027-01-10', title: 'x', activityId: 'act-z' }).act
    };
  })()`);
  ok(mg.done, 'una sesión hecha en un dispositivo gana a la regenerada en otro, aunque sea más nueva');
  ok(mg.pinned, 'una fijada también gana a la regenerada');
  ok(mg.extras === 'ex-L,ex-R,ex-both' && mg.plan3 === 1, 'varias sesiones por día: las extra de cada dispositivo se suman por id');
  ok(mg.both && mg.both.title === 'Nueva' && mg.both.impact === 'low' && mg.both.kind === 'cross' && mg.both.act === 'act-9' && mg.both.slot === 'pm', 'la misma sesión en los dos: gana mt más reciente con id, franja, tipo, impacto y actividad');
  ok(mg.exL && mg.exL.slot === 'am', 'cada una conserva su franja');
  ok(mg.newer === 'Remota más nueva', 'sin tocar, gana la modificada más tarde');
  ok(mg.vac === 'v1:2027-03-07,v2:2027-04-04', 'vacaciones: por id, gana la más reciente y los borrados mandan · ' + mg.vac);
  ok(mg.inj === 'tobillo', 'lesión: gana la más reciente');
  ok(mg.tests === 'test-a:applied,test-b:pending_file' && mg.log === 'nuevo', 'tests por id (gana mt) y registro del último reajuste más reciente');
  ok(mg.alias === 'act-z', 'activityId se guarda como la actividad vinculada');

  console.log('== Importar con doble sesión');
  await api.goto(`${BASE}?now=2027-01-20T20:00:00`);
  await wait(`typeof D !== 'undefined' && D && D.profile && document.getElementById('boot').hidden`);
  await api.sleep(400);
  const days = await J(`(() => {
    const T = todayKey(), plan = D.months['2027-01'].sessions.filter(s => !s.extra && s.date < T && s.date >= addDays(T, -9) && isImpact(s) && !QUALITY.has(s.type));
    const amb = plan[plan.length - 1], solo = plan[plan.length - 3] || plan[0];
    // Doble sesión de carrera el mismo día: rodaje del plan + rodaje extra.
    putExtra(buildExtra({ date: amb.date, type: 'easy', slot: 'pm' }));
    // Día con rodaje + fuerza: la carrera se vincula sola al rodaje.
    putExtra(buildExtra({ date: solo.date, type: 'strength', slot: 'pm' }));
    // Día con bici (alternativa por lesión): una salida en bici se vincula a la bici.
    const bk = D.months['2027-01'].sessions.find(s => !s.extra && s.date < T && s.date !== amb.date && s.date !== solo.date && s.date >= addDays(T, -9));
    Object.assign(bk, buildInjuryAlternative(bk, { active: true, painLevel: 3, last24hOk: true }, null));
    save();
    return { amb: amb.date, ambId: amb.id, solo: solo.date, soloId: solo.id, bk: bk.date, bkId: bk.id, bkType: bk.type };
  })()`);
  ok(days.bkType === 'bike', 'preparado un día con bici');
  await importFiles([['doble.fit', makeFit({ start: `${days.amb}T07:00:00Z`, minutes: 45, km: 8, climb: 50, hr: 140 })]]);
  await wait(`document.getElementById('import-dialog').open`);
  const dlg = await J(`(() => { const s = document.querySelector('[data-im="0"]'); return { v: s.value, t: s.options[0].textContent, n: s.options.length }; })()`);
  ok(dlg.v === '' && /pendiente de vincular/i.test(dlg.t) && dlg.n >= 3, 'dos rodajes el mismo día: no elige solo, queda «pendiente de vincular» · ' + JSON.stringify(dlg));
  await click('#im-submit');
  await wait(`D.activities.length === 1 && !document.getElementById('import-dialog').open`);
  ok(await ev(`D.activities[0].pendingLink === true && !D.activities[0].sessionId && dayList('${days.amb}').every(s => !s.done)`), 'importada como pendiente de vincular, sin marcar ninguna');
  ok(await ev(`(() => { const f = linkActivity(D.activities[0], '${days.ambId}'); return f && D.activities[0].pendingLink === false && findSession('${days.ambId}').s.act === D.activities[0].id; })()`), 'al vincularla a mano deja de estar pendiente');
  await importFiles([['rodaje.fit', makeFit({ start: `${days.solo}T07:00:00Z`, minutes: 50, km: 9, climb: 50, hr: 138 })],
    ['bici.fit', makeFit({ start: `${days.bk}T08:00:00Z`, minutes: 60, km: 25, climb: 200, hr: 125, sport: 'cycling', subSport: 'road' })]]);
  await wait(`document.getElementById('import-dialog').open && document.querySelectorAll('#im-list .im-row').length === 2`);
  const sel = await J(`[...document.querySelectorAll('#im-list select')].map(s => s.value)`);
  ok(sel.includes(days.soloId), 'rodaje + fuerza el mismo día: la carrera se vincula al rodaje');
  ok(sel.includes(days.bkId), 'una salida en bici se vincula a la sesión de bici (por tipo)');
  await click('#im-submit');
  await wait(`D.activities.length === 3`);

  console.log('== Sin impacto: no cuenta para el tope ni para m/latido');
  const imp = await J(`(() => {
    const T = todayKey(), all = Object.values(D.months).flatMap(m => m.sessions);
    const saved = all.map(s => [s, s.done, s.act]);
    const acts = D.activities, st0 = D.run.startedAt; D.activities = acts.filter(a => !RUN_SPORTS.has(a.sport)); D.run.startedAt = '2026-11-02';
    all.forEach(s => { s.done = false; s.act = null; });
    // 20 días solo con bici y natación.
    for (let i = 1; i <= 20; i += 2) D.months['2027-01'].sessions.push(normalizeSession({ id: 'cx' + i, date: addDays(T, -i), title: 'Bici', type: i % 4 ? 'bike' : 'swim', kind: 'cross', impact: 'none', durMin: 60, done: true, mt: 1,
      log: { sec: 3600, km: 25, hr: 120 } }));
    const strict = safetyCap(D.profile).strict, stop = stoppedDays();
    const eff = effPoints().filter(p => /^cx/.test(p.sid || '')).length;
    const run = D.months['2027-01'].sessions.find(s => s.date === addDays(T, -2) && isImpact(s)) || D.months['2027-01'].sessions.find(s => s.date < T && isImpact(s));
    run.done = true;
    const after = stoppedDays();
    run.done = false;
    D.months['2027-01'].sessions = D.months['2027-01'].sessions.filter(s => !/^cx/.test(s.id));
    saved.forEach(([s, d, a]) => { s.done = d; s.act = a; }); D.activities = acts; D.run.startedAt = st0;
    return { strict, stop, eff, after };
  })()`);
  ok(imp.stop > 14 && imp.strict, 'tres semanas solo con bici o natación: el tope de seguridad de carrera es estricto · ' + imp.stop);
  ok(imp.eff === 0, 'las sesiones sin impacto no entran en m/latido');
  ok(imp.after < imp.stop, 'un rodaje sí corta el parón');
  ok(await ev(`effPoints().every(p => p.src !== 'act' || RUN_SPORTS.has((D.activities.find(a => a.eff && a.eff.p === p.p) || { sport: 'run' }).sport))`), 'la bici importada no entra en m/latido');

  console.log('== Servidor');
  await ev(`(() => { D.vacations = [{ id: 'v9', startDate: '2027-04-01', endDate: '2027-04-04', mode: 'flex', mt: Date.now() }]; D.injury = { active: false, painLevel: 0, last24hOk: true, mt: Date.now() }; save(); })()`);
  await synced();
  const sd = (await (await fetch(BASE + '__sql', { method: 'POST', body: `select data from app_private.user_state s join app_private.users u on u.id = s.user_id where u.username = 'jose'` })).json())[0].data;
  const jan = sd.months['2027-01'].sessions;
  ok(sd.v === 11 && sd.vacations.length === 1 && sd.injury && Array.isArray(sd.tests), 'servidor en formato 11 con vacaciones, lesión y tests');
  ok(jan.filter(s => s.date === days.amb).length === 2 && jan.some(s => s.extra && s.slot === 'pm') && jan.some(s => s.kind === 'cross' && s.impact === 'none' && s.type === 'bike'), 'varias sesiones por fecha con franja, tipo e impacto');
  ok(sd.activities.some(a => a.sessionId === days.bkId) && sd.activities.every(a => typeof a.pendingLink === 'boolean'), 'actividades con su vínculo y estado pendiente');
  console.log(`${pass} OK, ${fail} FAIL`);
}
