// Paso 6 (auditoría): reconcileFutureSessions respeta hecho / actividad / fijada / borrada en 120 días,
// y bici, natación y gimnasio no inflan el tope de seguridad, los días parados ni la propuesta de «+1 día».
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
  await api.mobile(390, 844);

  console.log('== Alta: trail, 5 de enero');
  await api.goto(`${BASE}?now=2027-01-05T08:00:00`);
  await wait(`!document.getElementById('login-form').hidden`);
  await type('login-user', 'jose'); await type('login-pass', 'PruebaJose1!');
  await click('#login-submit');
  await wait(`document.getElementById('profile-dialog').open`);
  await type('pr-10k', '45:00');
  await click('#profile-submit');
  ok(await wait(`!document.getElementById('v-plan').hidden && D.months['2027-04']`), 'plan con 4 meses o más');

  console.log('== 120 días: lo protegido no cambia');
  // Marca sesiones futuras repartidas en 120 días: hecha, con actividad, fijada, con sensación; y borra otras.
  const marks = await J(`(() => {
    const T = todayKey(), end = addDays(T, 120), list = Object.values(D.months).flatMap(m => m.sessions).filter(s => !s.extra && s.date > T && s.date <= end).sort((a, b) => a.date.localeCompare(b.date));
    const pick = (i) => list[Math.floor(i * (list.length - 1) / 11)];
    const out = { done: [], act: [], pinned: [], feel: [], del: [] };
    [0, 4, 8].forEach(i => { const s = pick(i); s.done = true; s.mt = Date.now(); out.done.push(s.id); });
    [1, 5, 9].forEach(i => { const s = pick(i); s.act = 'a' + i; s.done = true; s.mt = Date.now(); out.act.push(s.id); });
    [2, 6, 10].forEach(i => { const s = pick(i); s.pinned = true; s.mt = Date.now(); out.pinned.push(s.id); });
    [3, 7].forEach(i => { const s = pick(i); s.feel = 4; s.mt = Date.now(); out.feel.push(s.id); });
    const lastPinned = list.find(s => s.id === out.pinned[2]);
    out.lastDate = lastPinned.date;
    // Borradas: dos sesiones; deben seguir sin aparecer.
    [11].forEach(i => { const s = list[list.length - 2]; const m = D.months[monthOf(s.date)]; m.sessions = m.sessions.filter(x => x.id !== s.id); D.deleted[s.id] = Date.now(); out.del.push(s.id); });
    save();
    return out;
  })()`);
  ok(marks && marks.lastDate > await ev(`addDays(todayKey(), 90)`), 'hay protegidas más allá de 90 días · ' + (marks && marks.lastDate));
  const ids = [...marks.done, ...marks.act, ...marks.pinned, ...marks.feel];
  const snap = await J(`${JSON.stringify(ids)}.map(id => { const f = findSession(id); return f ? JSON.stringify(f.s) : null; })`);
  // Varios motivos de reajuste seguidos.
  for (const step of [
    `D.profile.days = 6; D.profile.layout = null; reconcileFutureSessions(D, { reason: 'perfil' })`,
    `D.injury = { active: true, area: 'tobillo', painLevel: 5, last24hOk: true, since: todayKey(), mt: Date.now() }; reconcileFutureSessions(D, { reason: 'lesión' })`,
    `D.injury = { ...D.injury, active: false, painLevel: 0, mt: Date.now() }; reconcileFutureSessions(D, { reason: 'alta' })`,
    `applyReturnRamp({ id: 'v-aud', startDate: addDays(todayKey(), 20), endDate: addDays(todayKey(), 34), mode: 'off' })`,
    `D.profile.days = 3; D.profile.layout = null; reconcileFutureSessions(D, { reason: 'perfil', from: addDays(todayKey(), 1), months: 6 })`,
  ]) await ev(`(() => { ${step}; save(); })()`);
  const after = await J(`${JSON.stringify(ids)}.map(id => { const f = findSession(id); return f ? JSON.stringify(f.s) : null; })`);
  ok(after.every((x, i) => x !== null && x === snap[i]), `hechas, con actividad, fijadas y con sensación intactas tras 5 reajustes (${ids.length})`);
  ok(await ev(`${JSON.stringify(marks.del)}.every(id => !findSession(id) && D.deleted[id])`), 'las borradas no reaparecen');
  ok(await ev(`(() => { const seen = new Set(); return Object.values(D.months).flatMap(m => m.sessions).every(s => { if (seen.has(s.id)) return false; seen.add(s.id); return true; }); })()`), 'sin ids duplicados');
  ok(await ev(`Object.values(D.months).flatMap(m => m.sessions).filter(s => s.date <= todayKey()).every(s => true) && D.lastReconcileLog.kept.length >= 1`), 'el registro lista lo respetado');
  const pastSnap = await ev(`JSON.stringify(Object.values(D.months).flatMap(m => m.sessions).filter(s => s.date <= todayKey()))`);
  await ev(`(() => { D.profile.days = 5; D.profile.layout = null; reconcileFutureSessions(D, { reason: 'perfil' }); save(); })()`);
  ok(await ev(`JSON.stringify(Object.values(D.months).flatMap(m => m.sessions).filter(s => s.date <= todayKey()))`) === pastSnap, 'hoy y el pasado no se tocan');

  console.log('== Sin impacto: no infla tope, días parados ni «+1 día»');
  // Simula un mes después: 4 semanas hechas, con buenas sensaciones.
  const base = await J(`(() => { const ref = '2027-02-15'; return { cap: safetyCap(D.profile, ref), stop: stoppedDays(ref), cf: comfortCheck(ref) }; })()`);
  await ev(`(() => {
    const ref = '2027-02-15';
    for (let d = 1; d <= 28; d++) {
      const k = addDays(ref, -d);
      ['bike', 'swim', 'gym'].forEach((t, i) => { if ((d + i) % 3 === 0) { const x = buildExtra({ type: t === 'gym' ? 'strength' : t, date: k, dur: t === 'bike' ? 300 : 90, zone: 'Z2' }); x.done = true; x.feel = 5; putExtra(x); } });
    }
    D.activities.push(normalizeActivity({ id: 'bk1', src: 'fit', file: 'bici.fit', start: '2027-02-10T08:00:00Z', durSec: 6 * 3600, distM: 150000, ascM: 2500, avgHr: 130, sport: 'bike' }));
    D.activities.push(normalizeActivity({ id: 'sw1', src: 'fit', file: 'nado.fit', start: '2027-02-11T08:00:00Z', durSec: 2 * 3600, distM: 5000, ascM: 0, avgHr: 120, sport: 'swim' }));
    save();
  })()`);
  const now = await J(`(() => { const ref = '2027-02-15'; return { cap: safetyCap(D.profile, ref), stop: stoppedDays(ref), cf: comfortCheck(ref) }; })()`);
  ok(JSON.stringify(now.cap) === JSON.stringify(base.cap), 'bici de 5–6 h, natación y gimnasio no suben el tope de la tirada · ' + JSON.stringify(now.cap));
  ok(now.stop === base.stop, `los días parados no cambian (${base.stop})`);
  ok(JSON.stringify(now.cf) === JSON.stringify(base.cf), 'la propuesta de «+1 día» no cambia por sesiones sin impacto · ' + JSON.stringify(now.cf));
  // Y una tirada larga de carrera hecha sí cuenta.
  await ev(`(() => { const s = Object.values(D.months).flatMap(m => m.sessions).find(s => s.kind === 'long' && s.date < '2027-02-15' && s.date >= '2027-01-20' && !s.extra); s.done = true; s.durMin = 200; s.mt = Date.now(); save(); })()`);
  const run = await J(`safetyCap(D.profile, '2027-02-15')`);
  ok(JSON.stringify(run) !== JSON.stringify(base.cap), 'una tirada larga de carrera sí mueve el tope');
  console.log(`${pass} OK, ${fail} FAIL`);
}
