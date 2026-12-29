// Paso 5: asistente con vacaciones, molestias, fijar y «qué ha cambiado» (respetando lo hecho y lo fijado)
// y exportador semanal de entrenos .fit para COROS (fuera bici, movilidad, fuerza y descansos).
const BASE = 'http://localhost:8790/';
const SHOTS = process.env.SHOTS || '';
// Decodificador FIT independiente (cabecera, CRC y mensajes) para comprobar lo que genera la app.
const CRC_T = [0x0000, 0xCC01, 0xD801, 0x1400, 0xF001, 0x3C00, 0x2800, 0xE401, 0xA001, 0x6C00, 0x7800, 0xB401, 0x5000, 0x9C01, 0x8801, 0x4400];
function crc16(b) { let c = 0; for (const x of b) { let t = CRC_T[c & 15]; c = (c >> 4) & 0xFFF; c ^= t ^ CRC_T[x & 15]; t = CRC_T[c & 15]; c = (c >> 4) & 0xFFF; c ^= t ^ CRC_T[(x >> 4) & 15]; } return c; }
function decodeFit(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), hs = buf[0], size = dv.getUint32(4, true);
  const r = { ok: hs === 14 && String.fromCharCode(...buf.slice(8, 12)) === '.FIT' && buf.length === hs + size + 2, msgs: [] };
  r.hcrc = dv.getUint16(12, true) === crc16(buf.slice(0, 12));
  r.crc = dv.getUint16(hs + size, true) === crc16(buf.slice(0, hs + size));
  const defs = {};
  let p = hs;
  while (p < hs + size) {
    const h = buf[p++];
    if (h & 0x40) {
      const g = dv.getUint16(p + 2, true), n = buf[p + 4], f = [];
      for (let i = 0; i < n; i++) f.push([buf[p + 5 + i * 3], buf[p + 6 + i * 3], buf[p + 7 + i * 3]]);
      defs[h & 15] = { g, f }; p += 5 + n * 3;
    } else {
      const d = defs[h & 15], v = {};
      for (const [num, sz, bt] of d.f) {
        if (bt === 7) v[num] = new TextDecoder().decode(buf.slice(p, p + sz)).replace(/\0.*$/s, '');
        else v[num] = sz === 1 ? buf[p] : sz === 2 ? dv.getUint16(p, true) : dv.getUint32(p, true);
        p += sz;
      }
      r.msgs.push({ g: d.g, v });
    }
  }
  return r;
}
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
  const last = () => ev(`[...document.querySelectorAll('#chat-log .msg.bot')].pop().textContent.replace(/\\s+/g, ' ')`);
  const ask = async t => { await ev(`chatAsk(${JSON.stringify(t)})`); return last(); };
  const apply = () => click('#chat-log [data-chat=apply]');
  const fitOf = async expr => Buffer.from(await ev(`(() => { const b = ${expr}; let s = ''; b.forEach(x => s += String.fromCharCode(x)); return btoa(s); })()`), 'base64');
  const shot = async (name, sel) => { if (!SHOTS) return; if (sel) await ev(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: 'start' })`); await api.sleep(250); await api.shot(`${SHOTS}/${name}.png`, 390, 844); };
  await api.mobile(390, 844);

  console.log('== Alta: trail, martes 5 de enero, guía por FC');
  await api.goto(`${BASE}?now=2027-01-05T08:00:00`);
  await wait(`!document.getElementById('login-form').hidden`);
  await type('login-user', 'jose'); await type('login-pass', 'PruebaJose1!');
  await click('#login-submit');
  await wait(`document.getElementById('profile-dialog').open`);
  await type('pr-10k', '45:00');
  await click('#profile-submit');
  ok(await wait(`!document.getElementById('v-plan').hidden && D.months['2027-01']`), 'plan generado');

  console.log('== Asistente');
  await ev(`openChat()`);
  ok(await wait(`document.getElementById('chat-dialog').open && document.querySelectorAll('#chat-chips .chip').length >= 11`), 'chips nuevos (vacaciones, molestia, fijar, qué ha cambiado, COROS)');
  // Fijar
  const tmr = await ev(`addDays(todayKey(), 1)`);
  let r = await ask('fija el entreno de mañana');
  ok(/Fijo «/.test(r), 'propone fijar el de mañana · ' + r.slice(0, 90));
  await apply();
  ok(await wait(`dayList('${tmr}').some(s => !s.extra && s.pinned)`), 'fijado desde el asistente');
  r = await ask('no lo cambies mañana');
  ok(/ya está fijada/.test(r), 'ya fijada');
  // Mover respeta la fijada de mañana
  r = await ask('muévelo a mañana');
  ok(/fijada: no la toco/.test(r) && !(await ev(`!!document.querySelector('#chat-log .msg.bot:last-child [data-chat=apply]')`)), 'no intercambia con una sesión fijada · ' + r.slice(0, 90));
  // Vacaciones
  r = await ask('me voy de vacaciones del 18 al 24');
  ok(/Vacaciones sin entrenar del 18 ene 2027 al 24 ene 2027 \(7 días\)/.test(r) && /Vuelta progresiva/.test(r), 'entiende las fechas y enseña la vuelta · ' + r.slice(0, 140));
  await apply();
  ok(await wait(`D.vacations.length === 1 && D.vacations[0].startDate === '2027-01-18' && D.vacations[0].endDate === '2027-01-24' && D.vacations[0].mode === 'off'`), 'vacaciones guardadas');
  ok(await ev(`D.months['2027-01'].sessions.filter(s => !s.extra && s.date >= '2027-01-18' && s.date <= '2027-01-24').length === 0`), 'sin entrenos esos días');
  ok(await ev(`dayList('${tmr}').some(s => !s.extra && s.pinned)`), 'la fijada sigue');
  r = await ask('este finde de viaje, correré algo');
  ok(/Vacaciones flexibles del 9 ene 2027 al 10 ene 2027/.test(r), 'finde flexible · ' + r.slice(0, 100));
  r = await ask('15 días desde el 3 de agosto');
  ok(/del 3 ago 2027 al 17 ago 2027 \(15 días\)/.test(r), '15 días desde una fecha con mes · ' + r.slice(0, 100));
  r = await ask('me voy de vacaciones');
  ok(/¿Qué días\?/.test(r), 'sin fechas, pregunta');
  // Qué ha cambiado
  r = await ask('¿qué ha cambiado?');
  ok(/Viaje o vacaciones/.test(r) && /cambios desde el 18 ene 2027/.test(r) && /→/.test(r), 'cuenta lo que cambió · ' + r.slice(0, 120));
  // Molestia
  r = await ask('me duele el gemelo, 5 de 10');
  ok(/Molestia en gemelo, dolor 5\/10/.test(r) && /→/.test(r), 'molestia con zona y dolor · ' + r.slice(0, 120));
  await apply();
  ok(await wait(`injuryActive() && D.injury.area === 'gemelo' && D.injury.painLevel === 5`), 'molestia guardada');
  ok(await ev(`Object.values(D.months).flatMap(m => m.sessions).filter(s => !s.extra && s.date > todayKey() && s.date <= addDays(todayKey(), 10) && !protectedWhy(s)).every(s => s.impact === 'none')`), 'sin impacto los próximos días (salvo lo fijado)');
  ok(await ev(`dayList('${tmr}').some(s => !s.extra && s.pinned && s.impact !== 'none')`), 'la fijada no se convierte');
  r = await ask('me duele la rodilla');
  ok(/pongo 4/.test(r), 'sin número: avisa de que pone 4');
  r = await ask('ya no me duele');
  ok(/Quito la molestia de gemelo/.test(r), 'alta');
  await apply();
  ok(await wait(`!injuryActive()`), 'alta aplicada');
  r = await ask('desfija el de mañana');
  await apply();
  ok(await wait(`!dayList('${tmr}').some(s => s.pinned)`), 'desfijar desde el asistente');
  await shot('90-asistente', '#chat-log .msg.bot:last-child');
  r = await ask('exportar a coros');
  ok(/Te abro la ventana de exportación/.test(r), 'el asistente lleva a COROS');
  await apply();
  ok(await wait(`document.getElementById('coros-dialog').open && !document.getElementById('chat-dialog').open`), 'abre la exportación');
  await ev(`document.getElementById('coros-dialog').close()`);

  console.log('== COROS: archivos .fit');
  // Una bici extra y una fuerza en la semana del 11: no se exportan.
  await ev(`(() => { putExtra(buildExtra({ type: 'bike', date: '2027-01-12', dur: 60, zone: 'Z2' })); })()`);
  const wk = await ev(`JSON.stringify(corosWeek('2027-01-11'), (k, v) => k === 'inc' || k === 'out' ? v.map(s => s.type) : v)`);
  const W = JSON.parse(wk);
  ok(W.inc.length >= 3 && W.inc.every(t => !['bike', 'strength', 'strength2', 'mobility', 'race', 'swim'].includes(t)), 'se exportan solo entrenos de carrera · ' + W.inc.join());
  ok(W.out.includes('bike') && W.out.some(t => /strength/.test(t)), 'bici y fuerza quedan fuera · ' + W.out.join());
  await click('.coros-btn');
  ok(await wait(`document.getElementById('coros-dialog').open && document.querySelectorAll('#coros-list [data-cfit]').length > 0`), 'ventana desde el botón de la semana');
  ok(/No se exportan/.test(await ev(`document.getElementById('coros-list').textContent`)), 'enseña lo que no se exporta y por qué');
  await ev(`corosAt = '2027-01-11'; corosRender()`);
  ok(/sin impacto \(bici, natación…\): no se exporta/.test(await ev(`document.getElementById('coros-list').textContent`)), 'motivo de la bici');
  await shot('91-coros');
  ok(await ev(`(() => { corosAt = '2027-01-18'; corosRender(); return document.getElementById('coros-submit').disabled && /vacaciones sin entrenar/.test(document.getElementById('coros-list').textContent); })()`), 'semana de vacaciones: nada que exportar');
  await ev(`document.getElementById('coros-dialog').close()`);
  // Series: calentamiento, trabajo, recuperación, repetir N, vuelta a la calma; objetivo de FC.
  const sid = await ev(`(() => { const s = Object.values(D.months).flatMap(m => m.sessions).find(s => s.date > todayKey() && /^\\d+×\\d+′ /.test((s.steps || []).find(x => x[2])?.[1] || '') && (s.steps || []).some(x => /Recuperaci/.test(x[0]) && /^\\d+′ /.test(x[1]))); return s ? s.id : ''; })()`);
  ok(sid, 'hay una sesión de series');
  const S = JSON.parse(await ev(`JSON.stringify(findSession('${sid}').s)`));
  const mainTxt = S.steps.find(x => x[2])[1], reps = Number(mainTxt.match(/^(\d+)×(\d+)′/)[1]), repMin = Number(mainTxt.match(/^(\d+)×(\d+)′/)[2]);
  const zz = mainTxt.match(/\{Z(\d)\}(?:–\{Z(\d)\})?/), za = Number(zz[1]), zb2 = Number(zz[2] || zz[1]), recMin = Number(S.steps.find(x => /Recuperaci/.test(x[0]))[1].match(/^(\d+)′/)[1]);
  const f = decodeFit(await fitOf(`workoutFit(findSession('${sid}').s)`));
  ok(f.ok && f.hcrc && f.crc, 'FIT válido: cabecera y CRC');
  const fid = f.msgs.find(m => m.g === 0), wkt = f.msgs.find(m => m.g === 26), st = f.msgs.filter(m => m.g === 27).map(m => m.v);
  ok(fid && fid.v[0] === 5, 'tipo de archivo: entreno (workout)');
  ok(wkt && wkt.v[4] === 1 && wkt.v[6] === st.length && wkt.v[8] === S.title.slice(0, 31), 'carrera, nº de pasos y nombre · ' + (wkt && wkt.v[8]));
  ok(st.length === 5 && st[0][7] === 2 && st[0][1] === 0 && st[0][2] === 15 * 60000, 'calentamiento de 15′');
  ok(st[1][2] === repMin * 60000 && st[1][7] === 5 && st[1][3] === 1, `serie de ${repMin}′ con objetivo de FC`);
  const hb = JSON.parse(await ev(`JSON.stringify(hrBounds())`));
  ok(st[1][5] === hb[za - 2] + 100 && st[1][6] === (zb2 === 6 ? null : hb[zb2 - 1] - 1) + 100, `FC de Z${za}–Z${zb2} (${hb[za - 2]}–${hb[zb2 - 1] - 1}) · ${mainTxt}`);
  ok(st[2][7] === 4 && st[2][2] === recMin * 60000, `recuperación de ${recMin}′`);
  ok(st[3][1] === 6 && st[3][2] === 1 && st[3][4] === reps, `repetir ${reps} veces desde la serie`);
  ok(st[4][7] === 3 && st[4][2] === 10 * 60000, 'vuelta a la calma de 10′');
  // Guía por ritmo: objetivo de velocidad.
  await ev(`D.profile.guide = 'pace'`);
  const fp = decodeFit(await fitOf(`workoutFit(findSession('${sid}').s)`)), sp = fp.msgs.filter(m => m.g === 27).map(m => m.v)[1];
  const pb = JSON.parse(await ev(`JSON.stringify(paceBounds())`));
  ok(sp[3] === 0 && sp[5] === Math.round(1e6 / pb[za - 2]) && sp[6] === Math.round(1e6 / (pb[zb2 - 1] + 1)), 'con guía por ritmo: objetivo de ritmo');
  await ev(`D.profile.guide = 'hr'`);
  // Tirada larga con duración en horas.
  const lid = await ev(`Object.values(D.months).flatMap(m => m.sessions).find(s => s.date > todayKey() && s.kind === 'long' && /h/.test((s.steps || []).find(x => x[2])?.[1] || '')).id`);
  const L = JSON.parse(await ev(`JSON.stringify(findSession('${lid}').s)`)), lm = L.steps.find(x => x[2])[1].match(/(\d+)h(?:\s*(\d+)′)?/);
  const fl = decodeFit(await fitOf(`workoutFit(findSession('${lid}').s)`)), ls = fl.msgs.filter(m => m.g === 27).map(m => m.v).find(v => v[7] === 0);
  ok(fl.crc && ls && ls[2] === (Number(lm[1]) * 60 + Number(lm[2] || 0)) * 60000, 'tirada larga: duración en horas · ' + L.steps.find(x => x[2])[1]);
  // El .zip de la semana.
  const zb = Buffer.from(await ev(`(async () => { const z = corosZip('2027-01-11'); const b = new Uint8Array(await z.blob.arrayBuffer()); let s = ''; b.forEach(x => s += String.fromCharCode(x)); return btoa(s); })()`), 'base64');
  const e = zb.length - 22;
  ok(zb.readUInt32LE(e) === 0x06054b50 && zb.readUInt16LE(e + 10) === W.inc.length, `zip con ${W.inc.length} .fit`);
  const n0 = zb.readUInt16LE(26), name0 = zb.slice(30, 30 + n0).toString(), sz0 = zb.readUInt32LE(18);
  ok(/^2027-01-1\d_[a-z0-9-]+\.fit$/.test(name0) && decodeFit(zb.slice(30 + n0, 30 + n0 + sz0)).crc, 'primer archivo del zip válido · ' + name0);
  console.log(`${pass} OK, ${fail} FAIL`);
}
