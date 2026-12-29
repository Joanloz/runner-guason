// Paso 2: tests de calibración contextuales (isTest) y recalibración de FC, ritmo y zonas desde el archivo del reloj.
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
  const boot = () => wait(`typeof D !== 'undefined' && D && D.profile && document.getElementById('boot').hidden`);
  await api.mobile(390, 844);

  console.log('== Alta: trail sin carrera (plan continuo), martes 5 de enero');
  await api.goto(`${BASE}?now=2027-01-05T08:00:00`);
  await wait(`!document.getElementById('login-form').hidden`);
  await type('login-user', 'jose'); await type('login-pass', 'PruebaJose1!');
  await click('#login-submit');
  await wait(`document.getElementById('profile-dialog').open`);
  await type('pr-10k', '45:00');
  await click('#profile-submit');
  ok(await wait(`!document.getElementById('v-plan').hidden && D.months['2027-02']`), 'plan generado');

  console.log('== Dónde programa el entrenador los tests');
  const sch = await J(`(() => {
    const all = Object.values(D.months).flatMap(m => m.sessions).filter(s => !s.extra).sort((a, b) => a.date.localeCompare(b.date));
    const t = all.filter(s => s.isTest);
    const weeks = t.map(s => mondayOf(s.date));
    const gaps = t.slice(1).map((s, i) => diffDays(t[i].date, s.date));
    return { dates: t.map(s => s.date), n: t.length, kinds: [...new Set(t.map(s => s.test))], perWeek: new Set(weeks).size === weeks.length, gaps, minGap: Math.min(...gaps),
      deload: t.some(s => /Semana de descarga/.test(s.note || '')), first: t[0] && t[0].date, type: t[0] && t[0].type, steps: t[0] && t[0].steps.map(x => x[0]),
      note: t[0] && t[0].note, z: t.every(s => s.kind === 'hard') };
  })()`);
  const inYear = d => d >= '2027-01-05' && d < '2028-01-05';
  ok(sch.dates.filter(inYear).length === 2 && sch.perWeek && sch.minGap >= 182 && Math.max(...sch.gaps) <= 230, '2 tests al año (por defecto), separados entre 26 y 32 semanas · ' + sch.dates.join(' '));
  ok(sch.kinds.every(k => ['lt20', 'hill_test'].includes(k)) && sch.type === 'test', 'trail: test de umbral o en subida · ' + sch.kinds);
  ok(!sch.deload && sch.first >= '2027-01-11' && sch.first < '2027-04-12', 'nunca en semana de descarga; el primero en los 3 primeros meses · ' + sch.first);
  ok(/semana tranquila/.test(sch.note) && /2 tests al año/.test(sch.note), 'explica que es una semana tranquila');
  const one = await J(`(() => { D.profile.testsPerYear = 1; reconcileFutureSessions(D, { reason: 'perfil' });
    const d = Object.values(D.months).flatMap(m => m.sessions).filter(s => s.isTest).map(s => s.date).sort();
    const r = { d, note: (Object.values(D.months).flatMap(m => m.sessions).find(s => s.isTest) || {}).note };
    D.profile.testsPerYear = 2; reconcileFutureSessions(D, { reason: 'perfil' }); return r; })()`);
  ok(one.d.filter(inYear).length === 1 && /1 test al año/.test(one.note), '1 test al año si lo eliges · ' + one.d.join(' '));
  ok(await ev(`(() => { const p = normalizeProfile({ ...D.profile, testsPerYear: 1 }); const q = normalizeProfile({ ...D.profile, testsPerYear: 7 }); return p.testsPerYear === 1 && q.testsPerYear === 2; })()`), 'la elección se guarda en el perfil (1 o 2)');
  ok(/sube el archivo del reloj/i.test(sch.note) && sch.steps.includes('Test'), 'el test explica el protocolo y pide el archivo');
  const kinds = await J(`(() => { const p = D.profile, f = (o, mw = { phase: 'continuo', cyc: 1 }) => testKindFor({ ...p, ...o }, mw);
    return { road10: f({ module: 'road', roadDist: '10k' }), roadM: f({ module: 'road', roadDist: 'maraton' }), opos: f({ module: 'opos' }), base: f({ prs: { ...p.prs, k10: '65:00' } }), hill: f({ module: 'trail', elev: 3000 }, { phase: 'base' }) }; })()`);
  ok(kinds.road10 === '5k' && kinds.roadM === 'lt20' && kinds.opos === '1k_op' && kinds.base === 'fartlek_15_20' && kinds.hill === 'hill_test', 'tipo de test según módulo y nivel · ' + JSON.stringify(kinds));

  console.log('== Nunca con carreras encadenadas, lesión ni vuelta de vacaciones');
  const ctx = await J(`(() => {
    const T = todayKey(), tests = () => Object.values(D.months).flatMap(m => m.sessions).filter(s => s.isTest && !s.done);
    // Carrera lejana: test en la semana 2 de la base.
    saveRace({ id: 'c1', name: 'Trail de mayo', date: '2027-06-20', dist: 30, elev: 1500 });
    reconcileFutureSessions(D, { reason: 'carrera' });
    const base = tests().filter(s => s.date <= '2027-06-20').map(s => s.date);
    // Segunda carrera a 6 semanas: el tramo encadenado no lleva test.
    saveRace({ id: 'c2', name: 'Trail de agosto', date: '2027-08-01', dist: 25, elev: 1200 });
    reconcileFutureSessions(D, { reason: 'carrera' });
    const chained = tests().filter(s => s.date > '2027-06-20' && s.date <= '2027-08-01').length;
    deleteRace('c2'); deleteRace('c1');
    reconcileFutureSessions(D, { reason: 'sin carreras' });
    const first = tests()[0].date;
    D.injury = { active: true, painLevel: 3, last24hOk: true, since: T, mt: Date.now() };
    reconcileFutureSessions(D, { reason: 'lesión' });
    const inj = tests().filter(s => s.date <= addDays(T, 28)).length;
    D.injury = null;
    const vacEnd = addDays(first, -3);
    applyReturnRamp({ id: 'v1', startDate: addDays(vacEnd, -6), endDate: vacEnd, mode: 'off' });
    const vac = tests().filter(s => s.date <= addDays(vacEnd, 14)).length;
    D.vacations = [];
    reconcileFutureSessions(D, { reason: 'fin' });
    return { base, chained, first, inj, vac, back: tests()[0].date === first };
  })()`);
  ok(ctx.base.length >= 1 && ctx.base[0] < '2027-01-25', 'con carrera lejana: test en la semana 2 de la base · ' + ctx.base.join(' '));
  ok(ctx.chained === 0, 'entre carreras encadenadas no hay test');
  ok(ctx.inj === 0 || ctx.first > addDaysJS('2027-01-05', 28), 'con lesión no hay test en las 4 semanas siguientes');
  ok(ctx.vac === 0, 'en la vuelta de unas vacaciones no hay test');
  ok(ctx.back, 'al quitar carreras, lesión y vacaciones el test vuelve a su sitio');

  console.log('== Hecho sin archivo: pendiente, sin tocar las zonas');
  const pre = await J(`(() => {
    D.profile.module = 'road'; D.profile.roadDist = '10k'; D.profile.layout = null; D.profile.updatedAt = Date.now();
    saveRace({ id: 'c9', name: '10K de junio', date: '2027-06-27', dist: 10 });
    reconcileFutureSessions(D, { reason: 'perfil' });
    const s = Object.values(D.months).flatMap(m => m.sessions).find(s => s.isTest);
    const pin = Object.values(D.months).flatMap(m => m.sessions).find(s => !s.isTest && !s.extra && s.date > s.date && false) || null;
    localStorage.setItem('t-id', s.id);
    return { id: s.id, date: s.date, test: s.test, z: JSON.stringify([hrBounds(), paceBounds(), D.profile.lthr, D.profile.ltPace]) };
  })()`);
  ok(pre.test === '5k' && pre.date < '2027-01-25', 'asfalto 10K: test de 5 km en la semana 2 de la base · ' + pre.date);
  // Día del test por la tarde: se marca hecho sin archivo.
  await ev(`save()`); await synced();
  await api.goto(`${BASE}?now=${pre.date}T20:00:00`);
  await boot(); await api.sleep(400);
  const pend = await J(`(() => { const f = findSession(localStorage.getItem('t-id')); f.s.done = true; f.s.doneAt = new Date().toISOString(); f.s.mt = Date.now(); syncTestProposals(); save();
    const t = D.tests.find(x => x.sessionId === f.s.id); return { st: t && t.status, notes: t && t.notes, pt: pendingTest() && pendingTest().id, z: JSON.stringify([hrBounds(), paceBounds(), D.profile.lthr, D.profile.ltPace]) }; })()`);
  ok(pend.st === 'pending_file' && /pendiente de archivo/i.test(pend.notes.join()) && pend.pt, 'test hecho sin archivo: «pendiente de archivo»');
  ok(pend.z === pre.z, 'las zonas no se tocan a ciegas');

  console.log('== Con el archivo: métricas y propuesta');
  // 40′ a 5:00/km en llano, FC media 165: 5 km en 25:00.
  const fit = makeFit({ start: `${pre.date}T17:00:00Z`, minutes: 40, km: 8, climb: 0, hr: 165, subSport: 'street' });
  await importFiles([['test-5k.fit', fit]]);
  await wait(`document.getElementById('import-dialog').open`);
  await ev(`(() => { const s = document.querySelector('[data-im="0"]'); s.value = localStorage.getItem('t-id'); })()`);
  await click('#im-submit');
  ok(await wait(`D.activities.length === 1 && !document.getElementById('import-dialog').open`), 'actividad importada y vinculada al test');
  const prop = await J(`(() => { const a = D.activities[0], t = D.tests.find(x => x.sessionId === localStorage.getItem('t-id')); return { best: a.best, t }; })()`);
  const b = prop.best, t = prop.t;
  ok(b && b.k5 && Math.abs(b.k5.sec - 1500) <= 15 && b.k1 && Math.abs(b.k1.sec - 300) <= 12 && b.w20 && Math.abs(b.w20.d - 4000) <= 60 && b.l20 && b.k5.hr >= 155 && b.k5.hr <= 175, 'mejores tramos: 1 km, 5 km, 20′ y últimos 20′ de 30′ · ' + JSON.stringify(b));
  ok(t && t.status === 'ready' && t.actId === prop.t.actId && t.metrics && t.metrics.hr && t.metrics.ef, 'propuesta lista con ritmo, FC y m/latido · ' + (t && t.status));
  ok(t.proposed.ltPace >= 315 && t.proposed.ltPace <= 325 && t.proposed.lthr >= 152 && t.proposed.lthr <= 168, '5 km en 25:00 → umbral ≈ 5:20/km y FC ≈ FC del 5K / 1,03 · ' + JSON.stringify([t.proposed.ltPace, t.proposed.lthr]));
  ok(t.proposed.hrZ.length === 5 && t.proposed.paceZ.length === 5 && t.proposed.hrZ.every((x, i) => !i || x > t.proposed.hrZ[i - 1]) && t.mark && t.mark.key === 'k5', 'zonas Z1–Z6 propuestas y marca de 5 km');
  ok(await ev(`JSON.stringify([hrBounds(), paceBounds(), D.profile.lthr, D.profile.ltPace])`) === pre.z, 'hasta aplicar, el perfil no cambia');

  console.log('== Aplicar: respeta lo hecho y lo fijado');
  const ap = await J(`(() => {
    const fut = Object.values(D.months).flatMap(m => m.sessions).filter(s => s.date > todayKey() && !s.extra && !s.isTest);
    fut[0].pinned = true; fut[1].done = true;
    const snap = JSON.stringify([fut[0], fut[1]]);
    const t = pendingTest(), n = applyTestProposal(t.id);
    const p = D.profile;
    return { n, same: JSON.stringify([findSession(fut[0].id).s, findSession(fut[1].id).s]) === snap, st: D.tests.find(x => x.id === t.id).status,
      lthr: p.lthr, lt: p.ltPace, hrZ: JSON.stringify(p.hrZ) === JSON.stringify(t.proposed.hrZ), paceZ: JSON.stringify(p.paceZ) === JSON.stringify(t.proposed.paceZ),
      mark: D.marks.some(m => m.key === 'k5' && m.date === t.date), log: D.lastReconcileLog.reason, kept: D.lastReconcileLog.kept.map(k => k.why) };
  })()`);
  ok(ap.st === 'applied' && ap.lthr && ap.lt && ap.hrZ && ap.paceZ, 'aplicada: FC y ritmo de umbral y zonas nuevas en el perfil');
  ok(ap.mark, 'la marca de 5 km pasa al historial');
  ok(ap.log === 'test' && ap.same && ap.kept.includes('fijada') && ap.kept.includes('hecha'), 'rehace lo futuro con reconcileFutureSessions sin tocar lo hecho ni lo fijado');

  console.log('== Otros tests, editar y mantener');
  const oth = await J(`(() => {
    const s = { id: 'x', date: todayKey(), isTest: true };
    const A = best => ({ id: 'a', durSec: 3300, distM: 11000, ascM: 20, avgHr: 160, eff: { p: 300, hr: 160, ef: 2.1, dec: 3 }, best });
    const lt = testProposalFor({ ...s, test: 'lt20' }, A({ l20: { sec: 1200, d: 4200, hr: 171 } }));
    const hill = testProposalFor({ ...s, test: 'hill_test' }, { ...A({ c20: { sec: 1200, up: 300, hr: 172 } }), ascM: 900 });
    const k1 = testProposalFor({ ...s, test: '1k_op' }, A({ k1: { sec: 210, hr: 180 } }));
    const fk = testProposalFor({ ...s, test: 'fartlek_15_20' }, A({}));
    const none = testProposalFor({ ...s, test: 'lt20' }, A(null));
    const crazy = testProposalFor({ ...s, test: 'lt20' }, A({ l20: { sec: 1200, d: 4200, hr: 240 } }));
    // Editar y aplicar
    D.tests.push({ ...lt, id: 'test-edit', sessionId: 'edit', status: 'ready' });
    applyTestProposal('test-edit', { lthr: 168 });
    const edited = { lthr: D.profile.lthr, hrZ: JSON.stringify(D.profile.hrZ) === JSON.stringify(hrBoundsStd({ ...D.profile, lthr: 168 })) };
    D.tests.push({ ...k1, id: 'test-keep', sessionId: 'keep', status: 'ready' });
    const before = D.profile.ltPace; keepTestProposal('test-keep');
    return { lt: [lt.status, lt.proposed.lthr, lt.proposed.ltPace], hill: [hill.status, hill.proposed.lthr, hill.proposed.ltPace, hill.metrics.vam], k1: [k1.status, k1.proposed.ltPace, k1.mark.key],
      fk: fk.status, none: none.status, crazy: crazy.status, edited, kept: D.tests.find(x => x.id === 'test-keep').status === 'kept' && D.profile.ltPace === before };
  })()`);
  ok(oth.lt[0] === 'ready' && oth.lt[1] === 171 && Math.abs(oth.lt[2] - 286) <= 1, 'umbral de 30′: FC media de los últimos 20′ y su ritmo · ' + oth.lt);
  ok(oth.hill[0] === 'ready' && oth.hill[1] === 169 && oth.hill[2] === null && oth.hill[3] === 900, 'test en subida: FC de umbral y m/h, sin tocar el ritmo · ' + oth.hill);
  ok(oth.k1[0] === 'ready' && oth.k1[1] === 252 && oth.k1[2] === 'k1', 'test de 1000 m: ritmo umbral estimado y marca de 1 km · ' + oth.k1);
  ok(oth.fk === 'check' && oth.none === 'no_data' && oth.crazy === 'no_data', 'fartlek de control no cambia zonas; sin datos o con datos imposibles, tampoco · ' + [oth.fk, oth.none, oth.crazy]);
  ok(oth.edited.lthr === 168 && oth.edited.hrZ, '«Editar y aplicar»: la FC editada recalcula las zonas');
  ok(oth.kept, '«Mantener»: no cambia nada');

  console.log('== Se guarda en el servidor');
  await ev(`save()`); await synced();
  const sd = (await (await fetch(BASE + '__sql', { method: 'POST', body: `select data from app_private.user_state s join app_private.users u on u.id = s.user_id where u.username = 'jose'` })).json())[0].data;
  ok(Array.isArray(sd.tests) && sd.tests.some(x => x.status === 'applied') && sd.activities[0].best && sd.activities[0].best.k5, 'servidor: propuestas de los tests y mejores tramos de la actividad');
  ok(Object.values(sd.months).some(m => m.sessions.some(s => s.isTest && s.test)), 'servidor: sesiones de test con isTest y tipo');
  console.log(`${pass} OK, ${fail} FAIL`);
}
function addDaysJS(k, n) { const d = new Date(k + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
