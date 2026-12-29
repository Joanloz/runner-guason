// Importar actividades del reloj: FIT (kit oficial de Garmin y casos raros a mano), GPX, TCX,
const DATA6 = 11;
// vinculación con sesiones, duplicados, errores, borrado y archivos compartidos.
import { makeFit, decodeFit } from './fitgen.mjs';
const BASE = 'http://localhost:8790/';

// FIT a mano: big-endian, campos de desarrollador y marcas de tiempo comprimidas.
function rawFit() {
  const b = [];
  const u8 = v => b.push(v & 0xff), u16be = v => { u8(v >> 8); u8(v); }, u32be = v => { u8(v >>> 24); u8(v >>> 16); u8(v >>> 8); u8(v); };
  const ts0 = Math.floor(Date.parse('2026-12-19T09:00:00Z') / 1000) - 631065600;
  // file_id (local 0): type=activity
  u8(0x40); u8(0); u8(1); u16be(0); u8(1); u8(0); u8(1); u8(0x00);
  u8(0x00); u8(4);
  // record (local 1) con 1 campo de desarrollador: timestamp, heart_rate, distance
  u8(0x61); u8(0); u8(1); u16be(20); u8(3); u8(253); u8(4); u8(0x86); u8(3); u8(1); u8(0x02); u8(5); u8(4); u8(0x86); u8(1); u8(0); u8(2); u8(0);
  for (let i = 0; i < 4; i++) { u8(0x01); u32be(ts0 + i * 10); u8(150); u32be(i * 3000); u16be(0xabcd); }
  // record comprimido (local 2, solo heart_rate)
  u8(0x42); u8(0); u8(1); u16be(20); u8(1); u8(3); u8(1); u8(0x02);
  for (let i = 4; i < 10; i++) { const t = ts0 + i * 10; u8(0x80 | (2 << 5) | (t & 0x1f)); u8(160); }
  // session (local 3)
  u8(0x43); u8(0); u8(1); u16be(18); u8(6); u8(253); u8(4); u8(0x86); u8(2); u8(4); u8(0x86); u8(8); u8(4); u8(0x86); u8(9); u8(4); u8(0x86); u8(5); u8(1); u8(0x00); u8(16); u8(1); u8(0x02);
  u8(0x03); u32be(ts0 + 90); u32be(ts0); u32be(1800 * 1000); u32be(500000); u8(1); u8(155);
  const data = Buffer.from(b), head = Buffer.alloc(14);
  head[0] = 14; head[1] = 0x20; head.writeUInt16LE(2100, 2); head.writeUInt32LE(data.length, 4); head.write('.FIT', 8);
  return Buffer.concat([head, data, Buffer.alloc(2)]);
}
const gpx = (startIso, kmh = 10) => {
  const t0 = Date.parse(startIso), pts = [];
  for (let i = 0; i <= 360; i++) {
    const lat = 42.6 + i * (kmh / 3.6 * 10) / 111320; // 10 s por punto hacia el norte
    pts.push(`<trkpt lat="${lat.toFixed(7)}" lon="0.5"><ele>${(1000 + 200 * Math.sin(Math.PI * i / 360)).toFixed(1)}</ele><time>${new Date(t0 + i * 10000).toISOString()}</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${130 + (i % 20)}</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>`);
  }
  return `<?xml version="1.0"?><gpx version="1.1" creator="COROS" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1"><trk><name>Carrera</name><type>running</type><trkseg>${pts.join('')}</trkseg></trk></gpx>`;
};
const tcx = startIso => {
  const t0 = Date.parse(startIso), pts = [];
  for (let i = 0; i <= 270; i++) pts.push(`<Trackpoint><Time>${new Date(t0 + i * 10000).toISOString()}</Time><AltitudeMeters>${300 + (i % 90 < 45 ? i % 90 : 90 - i % 90)}</AltitudeMeters><DistanceMeters>${i * 30}</DistanceMeters><HeartRateBpm><Value>135</Value></HeartRateBpm></Trackpoint>`);
  return `<?xml version="1.0"?><TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="Running"><Id>${startIso}</Id>
    <Lap StartTime="${startIso}"><TotalTimeSeconds>2700</TotalTimeSeconds><DistanceMeters>8100</DistanceMeters><AverageHeartRateBpm><Value>135</Value></AverageHeartRateBpm><MaximumHeartRateBpm><Value>150</Value></MaximumHeartRateBpm><Track>${pts.join('')}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`;
};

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
  const sql = async q => (await fetch(BASE + '__sql', { method: 'POST', body: q })).json();
  const importFiles = files => ev(`(async () => { await openImport([${files.map(([name, buf]) =>
    `new File([Uint8Array.from(atob(${JSON.stringify(Buffer.from(buf).toString('base64'))}), c => c.charCodeAt(0))], ${JSON.stringify(name)})`).join(',')}]); return 'ok'; })()`);
  const yes = async () => { await wait(`document.getElementById('confirm-dialog').open`); await click('#cf-yes'); await api.sleep(200); };

  // El kit oficial confirma que el archivo generado es válido
  const fit1 = makeFit({ start: '2026-12-15T07:30:00Z', minutes: 65, climb: 540, km: 12.4, hr: 142 });
  const ref = decodeFit(fit1);
  ok(!ref.errors.length && ref.session.totalDistance === 12400, 'FIT de referencia válido');

  await api.mobile(390, 844);
  await api.goto(BASE + '?now=2026-12-15T20:00:00');
  await wait(`!document.getElementById('login-form').hidden`);
  await type('login-user', 'jose'); await type('login-pass', 'PruebaJose1!');
  await click('#login-submit');
  await wait(`document.getElementById('profile-dialog').open`);
  await type('pr-10k', '45:00');
  await click('#profile-submit');
  await wait(`!document.getElementById('v-plan').hidden`);
  const s15 = await ev(`sessionOn('2026-12-15') && sessionOn('2026-12-15').id`);
  ok(s15 && await ev(`sessionOn('2026-12-15').type === 'hills'`), 'hay sesión el 15 (cuestas)');

  /* FIT del día 15 → vincula con la sesión de ese día */
  await importFiles([['coros-trail.fit', fit1]]);
  ok(await wait(`document.getElementById('import-dialog').open && document.querySelectorAll('#im-list .im-row').length === 1`), 'diálogo con la actividad');
  ok(await ev(`document.querySelector('[data-im="0"]').value === ${JSON.stringify(s15)}`), 'propone la sesión del mismo día');
  ok(await ev(`document.getElementById('im-list').textContent.includes('Trail') && document.getElementById('im-list').textContent.includes('12,4 km')`), 'resumen en el diálogo');
  ok(await ev(`(() => { const e = document.querySelector('#im-list .im-eff'); return e && /% en Recuperación y Resistencia aeróbica/.test(e.textContent) && e.textContent.includes('Seiler'); })()`), 'lectura 80/20 al importar, con su fuente');
  await click('#im-submit');
  ok(await wait(`D.activities.length === 1 && !document.getElementById('import-dialog').open`), 'importada');
  const a1 = JSON.parse(await ev(`JSON.stringify(D.activities[0])`));
  ok(a1.durSec === 3900 && a1.distM === 12400 && a1.ascM === 540 && a1.avgHr === 142 && a1.maxHr === 157 && a1.sport === 'trail' && a1.date === '2026-12-15', 'datos del FIT ' + JSON.stringify(a1));
  ok(Array.isArray(a1.zones) && a1.zones.reduce((x, y) => x + y, 0) > 3800, 'tiempo en zonas ' + JSON.stringify(a1.zones));
  ok(await ev(`(() => { const s = sessionOn('2026-12-15'); return s.done && !s.late && s.doneBy === 'act' && s.act === D.activities[0].id; })()`), 'sesión hecha a su hora por la actividad');
  ok(await ev(`(() => { const d = document.querySelector('details[data-sid="${s15}"]'); return d && d.textContent.includes('Registrado en el reloj'); })()`), 'la sesión muestra el registro del reloj');

  /* Duplicado */
  await importFiles([['otra-vez.fit', fit1]]);
  ok(await wait(`document.getElementById('import-dialog').open && document.querySelector('#im-list .dup') && document.getElementById('im-submit').disabled`), 'duplicado detectado');
  await ev(`document.getElementById('import-dialog').close()`);

  /* GPX de carrera el día 16 (toca fuerza) → no se vincula solo; TCX del 17 (rodaje) sí */
  await ev(`window.__GUASON_NOW__ = '2026-12-19T20:00:00'`);
  await importFiles([['salida.gpx', Buffer.from(gpx('2026-12-16T17:00:00Z'))], ['rodaje.tcx', Buffer.from(tcx('2026-12-17T18:00:00Z'))], ['raro.fit', rawFit()],
    ['foto.jpg', Buffer.from('no soy un fit')], ['entreno.fit', makeFit({ start: '2026-12-18T07:00:00Z', fileType: 'workout' })]]);
  await wait(`document.querySelectorAll('#im-list .im-row').length === 5`);
  ok(await ev(`document.querySelectorAll('#im-list .im-row.bad').length === 2`), 'dos archivos no válidos avisados');
  const rows = JSON.parse(await ev(`JSON.stringify(importing.map(x => x.a ? { d: x.a.date, sp: x.a.sport, km: x.a.distM, t: x.a.durSec, up: x.a.ascM, hr: x.a.avgHr } : x.err))`));
  console.log('filas:', JSON.stringify(rows));
  const g = rows.find(r => r.d === '2026-12-16'), t = rows.find(r => r.d === '2026-12-17'), r = rows.find(r => r.d === '2026-12-19');
  ok(g && g.sp === 'run' && Math.abs(g.km - 10000) < 150 && g.t === 3600 && g.up >= 180 && g.up <= 200 && g.hr >= 135 && g.hr <= 145, 'GPX leído');
  ok(t && t.sp === 'run' && t.km === 8100 && t.t === 2700 && t.hr === 135 && t.up > 30, 'TCX leído');
  ok(r && r.sp === 'run' && r.km === 5000 && r.t === 1800 && r.hr === 155, 'FIT big-endian, comprimido y con campos de desarrollador');
  ok(rows.some(x => typeof x === 'string' && x.includes('no de una actividad')), 'FIT que no es actividad');
  ok(await ev(`(() => { const i = importing.findIndex(x => x.a && x.a.date === '2026-12-16'); return document.querySelector('[data-im="' + i + '"]').value === ''; })()`), 'carrera en día de fuerza: sin vincular por defecto');
  ok(await ev(`(() => { const i = importing.findIndex(x => x.a && x.a.date === '2026-12-17'); return document.querySelector('[data-im="' + i + '"]').value === sessionOn('2026-12-17').id; })()`), 'rodaje del 17 vinculado');
  await click('#im-submit');
  ok(await wait(`D.activities.length === 4`), 'tres más importadas');
  ok(await ev(`sessionOn('2026-12-17').done && !sessionOn('2026-12-16').done`), 'solo se marca la vinculada');
  ok(await ev(`sessionOn('2026-12-17').late === false`), 'importada días después: no cuenta como tardía');

  /* Calendario y progreso */
  await ev(`location.hash = '#calendario'`); await wait(`!document.getElementById('v-cal').hidden`);
  await ev(`calSel = '2026-12-16'; renderCalendar()`);
  ok(await ev(`document.getElementById('cal-day').textContent.includes('Actividad del reloj') && document.getElementById('cal-day').textContent.includes('Sin sesión del plan vinculada')`), 'calendario muestra la actividad suelta');
  await ev(`location.hash = '#progreso'`); await wait(`!document.getElementById('v-prog').hidden`);
  ok(await ev(`document.querySelectorAll('#act-list li').length === 4`), 'lista de actividades en progreso');

  /* Quitar una actividad vinculada desmarca la sesión */
  const id17 = await ev(`sessionOn('2026-12-17').act`);
  await click(`[data-act-del="${id17}"]`);
  await yes();
  ok(await wait(`D.activities.length === 3 && !sessionOn('2026-12-17').done && !sessionOn('2026-12-17').act`), 'quitar desmarca la sesión');
  // Un tick puesto a mano no se quita al borrar la actividad
  await ev(`(() => { const s = sessionOn('2026-12-16'); s.done = true; s.mt = Date.now(); linkActivity(D.activities.find(a => a.date === '2026-12-16'), s.id); save(); rerender(); })()`);
  const id16 = await ev(`sessionOn('2026-12-16').act`);
  await click(`[data-act-del="${id16}"]`);
  await yes();
  ok(await wait(`D.activities.length === 2 && sessionOn('2026-12-16').done`), 'el tick manual se respeta');

  /* Servidor */
  await wait(`!SYNC.dirty && !SYNC.inflight`, 10000);
  const sd = (await sql(`select data from app_private.user_state s join app_private.users u on u.id = s.user_id where u.username = 'jose'`))[0].data;
  ok(sd.v === DATA6 && sd.activities.length === 2 && sd.activities.every(a => !a.recs), 'servidor: formato 5, solo resúmenes');
  ok(JSON.stringify(sd).length < 250000, 'datos razonables (12 meses previstos): ' + JSON.stringify(sd).length);

  /* Archivos compartidos (lo que deja el service worker) */
  await ev(`(async () => { const c = await caches.open('guason-share'); await c.put(new Request('/__share/1'), new Response(new Blob([Uint8Array.from(atob(${JSON.stringify(makeFit({ start: '2026-12-19T16:00:00Z', minutes: 30 }).toString('base64'))}), c => c.charCodeAt(0))]), { headers: { 'X-Name': 'compartido.fit' } })); })()`);
  await api.goto(BASE + '?now=2026-12-19T20:00:00#importar');
  ok(await wait(`document.getElementById('import-dialog').open && document.getElementById('im-list').textContent.includes('Trail')`, 10000), 'abre la importación con el archivo compartido');
  ok(await ev(`location.hash === '#progreso'`), 'vuelve a progreso');
  ok(await ev(`caches.open('guason-share').then(c => c.keys()).then(k => k.length === 0)`), 'el archivo compartido se recoge una sola vez');

  console.log('errores JS:', JSON.stringify(api.errors));
  ok(!api.errors.length, 'sin errores JS');
  console.log(`${pass} OK, ${fail} FAIL`);
}
