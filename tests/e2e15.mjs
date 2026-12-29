// Paso 5: asistente con vacaciones, molestias, fijar y «qué ha cambiado» (respetando lo hecho y lo fijado)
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
  const last = () => ev(`[...document.querySelectorAll('#chat-log .msg.bot')].pop().textContent.replace(/\\s+/g, ' ')`);
  const ask = async t => { await ev(`chatAsk(${JSON.stringify(t)})`); return last(); };
  const apply = () => click('#chat-log [data-chat=apply]');
  // Buffer.from(await ev(`(() => { const b = ${expr}; let s = ''; b.forEach(x => s += String.fromCharCode(x)); return btoa(s); })()`), 'base64');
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
  ok(await wait(`document.getElementById('chat-dialog').open && document.querySelectorAll('#chat-chips .chip').length >= 10 && !CHAT_CHIPS.some(c => /COROS/.test(c))`), 'chips nuevos (vacaciones, molestia, fijar, qué ha cambiado), sin COROS');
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
  ok(/Aún no entiendo/.test(r) && true, 'ya no hay exportación a COROS');
  ok(await ev(`!document.getElementById('coros-dialog') && !document.querySelector('.coros-btn')`), 'ni ventana ni botón de COROS');
  console.log(`${pass} OK, ${fail} FAIL`);
}
