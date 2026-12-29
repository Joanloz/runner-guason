
    /* ================= Actividades del reloj (FIT, GPX, TCX) =================
       Se leen en el propio móvil: solo se guarda el resumen (fecha, duración,
       distancia, desnivel, pulso y tiempo en zonas), nunca el recorrido. */
    const SPORTS = { run: 'Carrera', trail: 'Trail', bike: 'Ciclismo', swim: 'Natación', gym: 'Fuerza / gimnasio', walk: 'Caminata', hike: 'Senderismo', other: 'Actividad' };
    const RUN_SPORTS = new Set(['run', 'trail', 'walk', 'hike']);

    // FIT: formato binario de Garmin que usan COROS, Garmin, Suunto, Polar, Wahoo…
    function parseFit(buf) {
      const dv = new DataView(buf), out = { sessions: [], records: [], fileType: null };
      const FIT_EPOCH = 631065600; // 1989-12-31 en segundos Unix
      let pos = 0;
      while (pos + 12 <= dv.byteLength) {
        const hs = dv.getUint8(pos);
        if ((hs !== 12 && hs !== 14) || String.fromCharCode(dv.getUint8(pos + 8), dv.getUint8(pos + 9), dv.getUint8(pos + 10), dv.getUint8(pos + 11)) !== '.FIT') {
          if (!out.sessions.length && !out.records.length) throw new Error('not_fit');
          break;
        }
        const end = Math.min(dv.byteLength, pos + hs + dv.getUint32(pos + 4, true));
        pos += hs;
        const defs = {};
        let lastTs = null;
        while (pos < end) {
          const h = dv.getUint8(pos++);
          let local, def, ts = null;
          if (h & 0x80) { // cabecera con marca de tiempo comprimida
            local = (h >> 5) & 3;
            const off = h & 0x1f;
            if (lastTs != null) { ts = (lastTs & ~0x1f) + off; if (off < (lastTs & 0x1f)) ts += 0x20; lastTs = ts; }
          } else if (h & 0x40) { // definición
            local = h & 0x0f;
            const le = dv.getUint8(pos + 1) === 0;
            const gnum = dv.getUint16(pos + 2, le), n = dv.getUint8(pos + 4);
            pos += 5;
            const fields = [];
            for (let i = 0; i < n; i++) { fields.push([dv.getUint8(pos), dv.getUint8(pos + 1), dv.getUint8(pos + 2)]); pos += 3; }
            let dev = 0;
            if (h & 0x20) { const nd = dv.getUint8(pos++); for (let i = 0; i < nd; i++) { dev += dv.getUint8(pos + 1); pos += 3; } }
            defs[local] = { le, gnum, fields, dev };
            continue;
          } else local = h & 0x0f;
          def = defs[local];
          if (!def) throw new Error('bad_fit');
          const v = {};
          for (const [num, size, bt] of def.fields) {
            if (pos + size > dv.byteLength) throw new Error('bad_fit');
            v[num] = fitValue(dv, pos, size, bt & 0x1f, def.le);
            pos += size;
          }
          pos += def.dev;
          if (v[253] != null) { lastTs = v[253]; ts = v[253]; }
          if (def.gnum === 0 && v[0] != null) out.fileType = v[0];
          else if (def.gnum === 18) out.sessions.push({ start: v[2], ts, elapsed: v[7], timer: v[8], dist: v[9], asc: v[22], avgHr: v[16], maxHr: v[17], sport: v[5], sub: v[6] });
          else if (def.gnum === 20 && ts != null) out.records.push({ ts, hr: v[3], dist: v[5], alt: v[78] != null ? v[78] : v[2] });
        }
        pos = end + 2; // CRC
      }
      if (out.fileType != null && out.fileType !== 4) throw new Error('not_activity');
      const toIso = t => new Date((t + FIT_EPOCH) * 1000).toISOString();
      const recs = out.records.map(r => ({ t: (r.ts + FIT_EPOCH) * 1000, hr: r.hr || null, alt: r.alt != null ? r.alt / 5 - 500 : null, dist: r.dist != null ? r.dist / 100 : null }));
      const s = out.sessions;
      if (s.length) {
        const first = s[0], sum = k => s.reduce((a, x) => a + (x[k] || 0), 0);
        const timer = sum('timer') || sum('elapsed');
        const hrs = s.filter(x => x.avgHr && x.timer);
        return {
          start: toIso(first.start != null ? first.start : first.ts), durSec: Math.round(timer / 1000), distM: Math.round(sum('dist') / 100), ascM: Math.round(sum('asc')) || ascentOf(recs),
          avgHr: hrs.length ? Math.round(hrs.reduce((a, x) => a + x.avgHr * x.timer, 0) / hrs.reduce((a, x) => a + x.timer, 0)) : avgOf(recs.map(r => r.hr)),
          maxHr: Math.max(0, ...s.map(x => x.maxHr || 0)) || null, sport: fitSport(first.sport, first.sub), recs
        };
      }
      if (!recs.length) throw new Error('empty');
      return { start: new Date(recs[0].t).toISOString(), durSec: movingSec(recs), distM: Math.round(recs[recs.length - 1].dist || 0), ascM: ascentOf(recs), avgHr: avgOf(recs.map(r => r.hr)), maxHr: Math.max(0, ...recs.map(r => r.hr || 0)) || null, sport: 'run', recs };
    }
    function fitValue(dv, p, size, t, le) {
      const SZ = { 0: 1, 1: 1, 2: 1, 3: 2, 4: 2, 5: 4, 6: 4, 8: 4, 9: 8, 10: 1, 11: 2, 12: 4, 13: 1 };
      if (!SZ[t] || size < SZ[t]) return null; // texto, 64 bits o tamaño raro: no se necesitan
      let v;
      switch (t) {
        case 0: case 2: case 10: case 13: v = dv.getUint8(p); return v === (t === 10 ? 0 : 0xff) ? null : v;
        case 1: v = dv.getInt8(p); return v === 0x7f ? null : v;
        case 3: v = dv.getInt16(p, le); return v === 0x7fff ? null : v;
        case 4: case 11: v = dv.getUint16(p, le); return v === (t === 11 ? 0 : 0xffff) ? null : v;
        case 5: v = dv.getInt32(p, le); return v === 0x7fffffff ? null : v;
        case 6: case 12: v = dv.getUint32(p, le); return v === (t === 12 ? 0 : 0xffffffff) ? null : v;
        case 8: v = dv.getFloat32(p, le); return Number.isFinite(v) ? v : null;
        case 9: v = dv.getFloat64(p, le); return Number.isFinite(v) ? v : null;
      }
      return null;
    }
    function fitSport(sp, sub) {
      if (sp === 1) return sub === 3 ? 'trail' : 'run';
      return { 2: 'bike', 5: 'swim', 4: 'gym', 10: 'gym', 11: 'walk', 17: 'hike', 20: 'gym' }[sp] || 'other';
    }
    const avgOf = arr => { const v = arr.filter(x => x > 0); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
    // Desnivel positivo con un umbral de 4 m para no sumar el ruido del altímetro.
    function ascentOf(recs) {
      let ref = null, up = 0;
      recs.forEach(r => {
        if (r.alt == null) return;
        if (ref == null) ref = r.alt;
        else if (r.alt > ref + 4) { up += r.alt - ref; ref = r.alt; } else if (r.alt < ref) ref = r.alt;
      });
      return Math.round(up);
    }
    // Tiempo en movimiento: no cuenta huecos de más de 60 s entre puntos (paradas, pausa del reloj).
    function movingSec(recs) {
      let s = 0;
      for (let i = 1; i < recs.length; i++) { const d = (recs[i].t - recs[i - 1].t) / 1000; if (d > 0 && d <= 60) s += d; }
      return Math.round(s);
    }
    const haversine = (a, b) => {
      const R = 6371000, r = x => x * Math.PI / 180;
      const dLat = r(b.lat - a.lat), dLon = r(b.lon - a.lon);
      const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLon / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(h));
    };
    const xmlKids = (el, name) => [...el.getElementsByTagNameNS('*', name)];
    const xmlText = (el, name) => { const x = el && el.getElementsByTagNameNS('*', name)[0]; return x ? x.textContent.trim() : null; };
    function xmlDoc(text) {
      const doc = new DOMParser().parseFromString(text, 'application/xml');
      if (doc.getElementsByTagName('parsererror').length) throw new Error('bad_xml');
      return doc;
    }
    function gpxSport(t) {
      t = normText(t || '');
      if (/trail|montan/.test(t)) return 'trail';
      if (/run|carrera|correr/.test(t)) return 'run';
      if (/bik|cycl|cicl|bici/.test(t)) return 'bike';
      if (/swim|nata/.test(t)) return 'swim';
      if (/hik|sender/.test(t)) return 'hike';
      if (/walk|camin/.test(t)) return 'walk';
      if (/strength|gym|fuerza|training/.test(t)) return 'gym';
      return 'run';
    }
    function parseGpx(text) {
      const doc = xmlDoc(text);
      const pts = xmlKids(doc, 'trkpt').map(p => ({
        lat: Number(p.getAttribute('lat')), lon: Number(p.getAttribute('lon')),
        alt: xmlText(p, 'ele') != null ? Number(xmlText(p, 'ele')) : null,
        t: Date.parse(xmlText(p, 'time') || ''), hr: Number(xmlText(p, 'hr')) || null
      })).filter(p => Number.isFinite(p.t));
      if (pts.length < 2) throw new Error('empty');
      let dist = 0;
      pts[0].dist = 0;
      for (let i = 1; i < pts.length; i++) { if (Number.isFinite(pts[i].lat) && Number.isFinite(pts[i - 1].lat)) dist += haversine(pts[i - 1], pts[i]); pts[i].dist = dist; }
      return {
        start: new Date(pts[0].t).toISOString(), durSec: movingSec(pts), distM: Math.round(dist), ascM: ascentOf(pts),
        avgHr: avgOf(pts.map(p => p.hr)), maxHr: Math.max(0, ...pts.map(p => p.hr || 0)) || null,
        sport: gpxSport(xmlText(doc.getElementsByTagNameNS('*', 'trk')[0], 'type') || xmlText(doc, 'name')), recs: pts
      };
    }
    function parseTcx(text) {
      const doc = xmlDoc(text);
      const act = doc.getElementsByTagNameNS('*', 'Activity')[0];
      if (!act) throw new Error('empty');
      const laps = xmlKids(act, 'Lap');
      const pts = xmlKids(act, 'Trackpoint').map(p => ({
        t: Date.parse(xmlText(p, 'Time') || ''), alt: xmlText(p, 'AltitudeMeters') != null ? Number(xmlText(p, 'AltitudeMeters')) : null,
        dist: xmlText(p, 'DistanceMeters') != null ? Number(xmlText(p, 'DistanceMeters')) : null,
        hr: Number(xmlText(p.getElementsByTagNameNS('*', 'HeartRateBpm')[0], 'Value')) || null
      })).filter(p => Number.isFinite(p.t));
      const lapNum = (l, n) => Number(xmlText(l, n)) || 0;
      const time = laps.reduce((a, l) => a + lapNum(l, 'TotalTimeSeconds'), 0);
      const avg = laps.map(l => [Number(xmlText(l.getElementsByTagNameNS('*', 'AverageHeartRateBpm')[0], 'Value')) || 0, lapNum(l, 'TotalTimeSeconds')]).filter(x => x[0] && x[1]);
      const start = Date.parse(laps[0] ? laps[0].getAttribute('StartTime') : '') || (pts[0] && pts[0].t);
      if (!start) throw new Error('empty');
      return {
        start: new Date(start).toISOString(), durSec: Math.round(time) || movingSec(pts), distM: Math.round(laps.reduce((a, l) => a + Number(l.getElementsByTagNameNS('*', 'DistanceMeters')[0] ? l.getElementsByTagNameNS('*', 'DistanceMeters')[0].textContent : 0), 0)),
        ascM: ascentOf(pts), avgHr: avg.length ? Math.round(avg.reduce((a, x) => a + x[0] * x[1], 0) / avg.reduce((a, x) => a + x[1], 0)) : avgOf(pts.map(p => p.hr)),
        maxHr: Math.max(0, ...laps.map(l => Number(xmlText(l.getElementsByTagNameNS('*', 'MaximumHeartRateBpm')[0], 'Value')) || 0), ...pts.map(p => p.hr || 0)) || null,
        sport: gpxSport(act.getAttribute('Sport')), recs: pts
      };
    }
    // Tiempo (s) en cada una de las 6 zonas de FC del perfil, a partir de los puntos con pulso.
    function zoneTimes(recs) {
      const bounds = hrBounds();
      const z = [0, 0, 0, 0, 0, 0];
      let any = false;
      for (let i = 1; i < recs.length; i++) {
        const hr = recs[i].hr, dt = (recs[i].t - recs[i - 1].t) / 1000;
        if (!hr || dt <= 0 || dt > 60) continue;
        any = true;
        z[hrZoneOf(hr, bounds) - 1] += dt;
      }
      return any ? z.map(Math.round) : null;
    }
    // Eficiencia y desacople (ritmo frente a FC) de una salida de carrera con pulso y distancia.
    // Base: deriva cardíaca como medida de la base aeróbica (Uphill Athlete · Koop); D+ como carga real.
    //  · Se quitan los primeros 10′ (5′ si dura menos de 40′) de calentamiento.
    //  · En montaña se usa el ritmo de esfuerzo: cada 100 m de subida cuentan como 1 km.
    //  · Desacople: cuánto cae la relación ritmo/FC de la 1.ª a la 2.ª mitad (solo desde 40′).
    function effOf(recs, sport, ascM, distM) {
      const pts = (recs || []).filter(r => Number.isFinite(r.t) && r.dist != null && Number.isFinite(r.dist));
      if (pts.length < 20 || !RUN_SPORTS.has(sport)) return null;
      const seg = [];
      let moving = 0;
      for (let i = 1; i < pts.length; i++) {
        const dt = (pts[i].t - pts[i - 1].t) / 1000, dd = pts[i].dist - pts[i - 1].dist;
        if (dt <= 0 || dt > 60 || dd < 0 || dd > dt * 12) continue;
        seg.push({ at: moving, dt, dd, alt: pts[i].alt, hr: pts[i].hr || 0 });
        moving += dt;
      }
      if (moving < 20 * 60) return null;
      const skip = moving >= 40 * 60 ? 600 : 300;
      const use = seg.filter(x => x.at >= skip);
      const hill = sport === 'trail' || sport === 'hike' || (distM > 0 && ascM / (distM / 1000) >= 15);
      const half = (from, to) => {
        const xs = use.filter(x => x.at >= from && x.at < to && x.hr > 0);
        const t = xs.reduce((a, x) => a + x.dt, 0);
        if (t < 300) return null;
        const d = xs.reduce((a, x) => a + x.dd, 0), up = hill ? ascentOf(xs) : 0;
        const hr = xs.reduce((a, x) => a + x.hr * x.dt, 0) / t, eff = d + (hill ? up * 10 : 0);
        return eff > 0 ? { t, d, hr, pace: t / (eff / 1000), ef: (eff / (t / 60)) / hr } : null;
      };
      const all = half(skip, moving + 1);
      if (!all) return null;
      const mid = skip + (moving - skip) / 2, a = moving >= 40 * 60 ? half(skip, mid) : null, b = a ? half(mid, moving + 1) : null;
      return { p: Math.round(all.pace), hr: Math.round(all.hr), ef: Math.round(all.ef * 100) / 100, dec: a && b ? Math.round((a.ef - b.ef) / a.ef * 1000) / 10 : null, gap: hill, min: Math.round(moving / 60) };
    }
    // Mejores tramos de la salida (para los tests): 20′ y 30′ (últimos 20′), 1 km y 5 km más rápidos y 20′ con más subida.
    function bestEfforts(recs) {
      const P = (recs || []).filter(r => Number.isFinite(r.t) && r.dist != null && Number.isFinite(r.dist));
      if (P.length < 30) return null;
      const T = i => P[i].t / 1000, n = P.length;
      const hrAvg = (i, j) => { let s = 0, c = 0; for (let x = i; x <= j; x++) if (P[x].hr) { s += P[x].hr; c++; } return c ? Math.round(s / c) : null; };
      const cu = [0]; let ref = P[0].alt;
      for (let x = 1; x < n; x++) { const a = P[x].alt; let u = cu[x - 1]; if (a != null) { if (ref == null) ref = a; else if (a > ref + 3) { u += a - ref; ref = a; } else if (a < ref) ref = a; } cu.push(u); }
      const win = (W, val) => { let best = null, j = 0; for (let i = 0; i < n; i++) { if (j < i) j = i; while (j + 1 < n && T(j + 1) - T(i) <= W) j++; const dt = T(j) - T(i); if (dt >= W * 0.97) { const v = val(i, j); if (!best || v > best.v) best = { v, i, j }; } } return best; };
      const dist = (D0) => { let best = null, j = 0; for (let i = 0; i < n; i++) { while (j < n && P[j].dist - P[i].dist < D0) j++; if (j >= n) break; const dt = T(j) - T(i); if (!best || dt < best.dt) best = { dt, i, j }; } return best; };
      const out = {};
      const w20 = win(1200, (i, j) => P[j].dist - P[i].dist);
      if (w20) out.w20 = { sec: Math.round(T(w20.j) - T(w20.i)), d: Math.round(P[w20.j].dist - P[w20.i].dist), hr: hrAvg(w20.i, w20.j) };
      const w30 = win(1800, (i, j) => P[j].dist - P[i].dist);
      if (w30) { let i = w30.i; while (i < w30.j && T(i) - T(w30.i) < 600) i++; out.l20 = { sec: Math.round(T(w30.j) - T(i)), d: Math.round(P[w30.j].dist - P[i].dist), hr: hrAvg(i, w30.j) }; }
      const k1 = dist(1000), k5 = dist(5000);
      if (k1) out.k1 = { sec: Math.round(k1.dt), hr: hrAvg(k1.i, k1.j) };
      if (k5) out.k5 = { sec: Math.round(k5.dt), hr: hrAvg(k5.i, k5.j) };
      const c20 = win(1200, (i, j) => cu[j] - cu[i]);
      if (c20 && cu[c20.j] - cu[c20.i] >= 100) out.c20 = { up: Math.round(cu[c20.j] - cu[c20.i]), sec: Math.round(T(c20.j) - T(c20.i)), hr: hrAvg(c20.i, c20.j) };
      return Object.keys(out).length ? out : null;
    }
    function normalizeBest(b) {
      if (!b || typeof b !== 'object') return null;
      const o = {}, n = (v, a, c) => (Number.isFinite(Number(v)) && Number(v) >= a && Number(v) <= c ? Math.round(Number(v)) : null);
      [['w20', 'd'], ['l20', 'd'], ['k1', null], ['k5', null], ['c20', 'up']].forEach(([k, extra]) => {
        const x = b[k];
        if (!x || typeof x !== 'object' || !n(x.sec, 60, 20000)) return;
        o[k] = { sec: n(x.sec, 60, 20000), hr: n(x.hr, 60, 230) };
        if (extra) { o[k][extra] = n(x[extra], 0, 50000); if (o[k][extra] == null) delete o[k]; }
      });
      return Object.keys(o).length ? o : null;
    }
    async function readActivityFile(file) {
      const name = String(file.name || 'actividad').slice(0, 80), ext = (name.match(/\.(\w+)$/) || [])[1];
      const kind = (ext || '').toLowerCase();
      if (file.size > 25e6) throw new Error('too_big');
      let a;
      if (kind === 'gpx') a = parseGpx(await file.text());
      else if (kind === 'tcx') a = parseTcx(await file.text());
      else {
        const buf = await file.arrayBuffer();
        const head = new TextDecoder().decode(new Uint8Array(buf.slice(0, 200)));
        a = /<gpx/i.test(head) ? parseGpx(new TextDecoder().decode(buf)) : /TrainingCenterDatabase/.test(head) ? parseTcx(new TextDecoder().decode(buf)) : parseFit(buf);
      }
      if (!a.start || isNaN(Date.parse(a.start))) throw new Error('empty');
      const zones = zoneTimes(a.recs || []), eff = effOf(a.recs, a.sport, a.ascM || 0, a.distM || 0), best = RUN_SPORTS.has(a.sport) ? bestEfforts(a.recs) : null;
      return normalizeActivity({ id: newId(), src: kind || 'fit', file: name, start: a.start, durSec: a.durSec, distM: a.distM, ascM: a.ascM, avgHr: a.avgHr, maxHr: a.maxHr, sport: a.sport, zones, eff, best, importedAt: Date.now() });
    }
    function normalizeActivity(a) {
      if (!a || typeof a !== 'object' || !a.start || isNaN(Date.parse(a.start))) return null;
      const n = (v, max) => (Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= max ? Math.round(Number(v)) : 0);
      const start = new Date(a.start).toISOString();
      return {
        id: String(a.id || newId()).slice(0, 40), src: ['fit', 'gpx', 'tcx', 'strava'].includes(a.src) ? a.src : 'fit', file: String(a.file || '').slice(0, 80),
        ext: /^\d{1,20}$/.test(String(a.ext || '')) ? String(a.ext) : null,
        start, date: isDateKey(a.date) ? a.date : dkey(new Date(start)), durSec: n(a.durSec, 7 * 86400), distM: n(a.distM, 1e6), ascM: n(a.ascM, 30000),
        avgHr: n(a.avgHr, 250) || null, maxHr: n(a.maxHr, 250) || null, sport: SPORTS[a.sport] ? a.sport : 'other',
        zones: Array.isArray(a.zones) && (a.zones.length === 5 || a.zones.length === 6) ? a.zones.map(z => n(z, 7 * 86400)) : null,
        eff: normalizeEff(a.eff), best: normalizeBest(a.best),
        sessionId: typeof a.sessionId === 'string' ? a.sessionId.slice(0, 40) : null, pendingLink: Boolean(a.pendingLink) && !a.sessionId, importedAt: Number(a.importedAt) || 0
      };
    }
    function normalizeEff(e) {
      if (!e || typeof e !== 'object') return null;
      const p = Number(e.p), hr = Number(e.hr), ef = Number(e.ef), dec = e.dec == null ? null : Number(e.dec);
      if (!(p >= 120 && p <= 1800 && hr >= 60 && hr <= 230 && ef > 0 && ef < 100)) return null;
      return { p: Math.round(p), hr: Math.round(hr), ef: Math.round(ef * 100) / 100, dec: Number.isFinite(dec) && Math.abs(dec) < 80 ? Math.round(dec * 10) / 10 : null, gap: Boolean(e.gap), min: Number(e.min) || 0 };
    }
    const findActivity = id => D.activities.find(a => a.id === id);
    // Misma salida si empieza a menos de 2 minutos (el deporte puede venir distinto según la fuente).
    const isDuplicate = a => D.activities.find(x => Math.abs(Date.parse(x.start) - Date.parse(a.start)) < 120e3);
    function actSummary(a) {
      return [a.durSec ? hm(Math.round(a.durSec / 60)) : null, a.distM ? `${(a.distM / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })} km` : null,
        a.ascM ? `+${a.ascM.toLocaleString('es-ES')} m` : null, a.avgHr ? `${a.avgHr} lpm` : null].filter(Boolean).join(' · ');
    }
    // Lectura rápida de la salida al importarla: reparto 80/20 por FC y deriva en salidas largas.
    function actInsight(a) {
      const out = [];
      if (a.zones) {
        const tot = a.zones.reduce((x, y) => x + y, 0), easy = a.zones[0] + a.zones[1];
        if (tot >= 1200) out.push(`${Math.round(easy / tot * 100)} % en Recuperación y Resistencia aeróbica${cite('seiler')}`);
      }
      if (a.eff && a.eff.dec != null) out.push(`desacople ${a.eff.dec.toLocaleString('es-ES')} %${a.eff.dec < 5 ? ', base aeróbica estable' : a.eff.dec <= 10 ? ', deriva moderada' : ', deriva alta: falta base o hubo calor/poca comida'}${a.eff.gap ? ' (ritmo de esfuerzo con D+)' : ''}${cite('uphill')}`);
      return out.length ? `<span class="im-eff hint">${esc(cap(out.join(' · ')))}</span>` : '';
    }
    const zoneLine = a => (a.zones ? a.zones.map((s, i) => (s >= 60 ? `<span class="zp zc${i + 1}">${esc(ZONES[ZKEYS[i]].short)} ${Math.round(s / 60)}′</span>` : '')).join('') : '');
    // Sesiones que puede cubrir una actividad: hasta 2 días antes o después y nunca futuras.
    // Todas las sesiones del día (también las extra), puntuadas por id, ventana de fechas y tipo.
    function candidateSessions(a) {
      const T = todayKey(), out = [];
      const fitsOf = s => {
        const run = isImpact(s);
        if (RUN_SPORTS.has(a.sport)) return run;
        if (a.sport === 'gym') return s.kind === 'strength';
        if (a.sport === 'bike') return s.type === 'bike';
        if (a.sport === 'swim') return s.type === 'swim' || s.type === 'aquajog';
        return !run && s.kind !== 'strength';
      };
      for (let d = -2; d <= 2; d++) {
        const k = addDays(a.date, d);
        if (k > T) continue;
        dayList(k).forEach(s => {
          if (a.sessionId === s.id) { out.push({ s, score: 100, fits: true }); return; }
          const fits = fitsOf(s);
          out.push({ s, fits, score: (d === 0 ? 10 : 4 - Math.abs(d)) + (fits ? 5 : 0) + (s.act ? -20 : s.done ? 0 : 2) });
        });
      }
      return out.sort((x, y) => y.score - x.score);
    }
    // Sesión que se vincula sola, o null. Si hay dos del mismo tipo libres ese día (doble sesión), queda pendiente de vincular.
    function bestCandidate(a, c = candidateSessions(a)) {
      const free = c.filter(o => o.score >= 15 && !o.s.act);
      if (!free.length) return { s: null, ambiguous: false };
      if (free[0].score >= 100) return { s: free[0].s, ambiguous: false };
      const tie = free.filter(o => o.s.date === free[0].s.date && o.fits && Math.abs(o.score - free[0].score) <= 2);
      return tie.length > 1 ? { s: null, ambiguous: true } : { s: free[0].s, ambiguous: false };
    }
    function linkActivity(a, sessionId) {
      const prev = a.sessionId && findSession(a.sessionId);
      if (prev && prev.s.act === a.id) unlinkSession(prev.s);
      a.sessionId = null;
      const f = sessionId && findSession(sessionId);
      if (!f) return null;
      const s = f.s;
      if (s.act && s.act !== a.id) { const o = findActivity(s.act); if (o) o.sessionId = null; }
      const wasDone = s.done;
      Object.assign(s, { act: a.id, mt: Date.now() });
      a.pendingLink = false;
      if (!wasDone) Object.assign(s, { done: true, doneAt: a.start, late: false, doneBy: 'act' });
      a.sessionId = s.id;
      if (s.isTest) syncTestProposals();
      return f;
    }
    function unlinkSession(s) {
      if (s.doneBy === 'act') Object.assign(s, { done: false, doneAt: null, late: false, doneBy: null });
      Object.assign(s, { act: null, mt: Date.now() });
    }

    /* ---------- Importar ---------- */
    let importing = [];
    async function openImport(files) {
      files = [...files].slice(0, 30);
      if (!files.length) return;
      importing = [];
      for (const f of files) {
        try {
          const a = await readActivityFile(f);
          importing.push({ a, dup: isDuplicate(a), err: null });
        } catch (e) {
          importing.push({ a: null, name: f.name, err: { not_fit: 'No es un archivo de actividad (.fit, .gpx o .tcx).', not_activity: 'Es un archivo FIT, pero no de una actividad (quizá un entreno o una ruta).', too_big: 'Archivo demasiado grande.', empty: 'El archivo no tiene datos de la actividad.' }[e.message] || 'No se ha podido leer el archivo.' });
        }
      }
      importing.sort((x, y) => (x.a ? x.a.start : '').localeCompare(y.a ? y.a.start : ''));
      renderImport();
      if (!$('import-dialog').open) $('import-dialog').showModal();
    }
    function renderImport() {
      const okN = importing.filter(x => x.a && !x.dup).length;
      $('im-sub').textContent = `${importing.length} archivo${importing.length === 1 ? '' : 's'} · ${okN} para importar`;
      $('im-list').innerHTML = importing.map((x, i) => {
        if (!x.a) return `<li class="im-row bad">${icon('alert')}<div><b>${esc(x.name)}</b><span>${esc(x.err)}</span></div></li>`;
        const a = x.a, c = candidateSessions(a), bc = bestCandidate(a, c), best = bc.s ? { s: bc.s } : null;
        const opts = c.map(o => `<option value="${esc(o.s.id)}"${best && best.s.id === o.s.id ? ' selected' : ''}>${esc(cap(fmtDayShort(o.s.date)))} · ${esc(o.s.title)}${o.s.act ? ' (ya tiene actividad)' : o.s.done ? ' (ya marcada)' : ''}</option>`).join('');
        return `<li class="im-row${x.dup ? ' dup' : ''}">${icon(RUN_SPORTS.has(a.sport) ? 'run' : a.sport === 'gym' ? 'dumbbell' : 'activity')}
          <div style="min-width:0"><b>${esc(cap(fmtDayShort(a.date)))} · ${esc(fmtTime(a.start))} · ${esc(SPORTS[a.sport])}</b><span class="num">${esc(actSummary(a)) || 'Sin datos'}</span>${actInsight(a)}
            ${x.dup ? '<span class="warn-line">Ya estaba importada: se omite.</span>' : `<label class="im-link">Sesión del plan
              <select data-im="${i}"><option value="">${bc.ambiguous ? 'Pendiente de vincular: hay dos sesiones ese día' : 'Sin vincular a ninguna sesión'}</option>${opts}</select></label>`}</div></li>`;
      }).join('');
      $('im-submit').disabled = !okN;
      $('im-submit').textContent = okN ? `Importar ${okN} actividad${okN === 1 ? '' : 'es'}` : 'Nada que importar';
    }
    function submitImport(e) {
      e.preventDefault();
      let n = 0, linked = 0;
      const months = new Set();
      importing.forEach((x, i) => {
        if (!x.a || x.dup) return;
        const sel = document.querySelector(`[data-im="${i}"]`);
        D.activities.push(x.a);
        const f = sel && sel.value ? linkActivity(x.a, sel.value) : null;
        if (!f && bestCandidate(x.a).ambiguous) x.a.pendingLink = true;
        if (f) { linked++; months.add(f.m.key); }
        n++;
      });
      if (!n) return;
      logEvent('activity_import', { n, linked });
      let changed = null;
      months.forEach(k => { changed = reevaluateIfPending(k) || changed; });
      save(); rerender();
      $('import-dialog').close();
      showToast(`${n} actividad${n === 1 ? '' : 'es'} importada${n === 1 ? '' : 's'}${linked ? ` · ${linked} sesión${linked === 1 ? '' : 'es'} marcada${linked === 1 ? '' : 's'} como hecha${linked === 1 ? '' : 's'}` : ''}`);
    }
    async function deleteActivity(id) {
      const a = findActivity(id);
      if (!a) return;
      const f = a.sessionId && findSession(a.sessionId);
      const auto = f && f.s.act === id && f.s.doneBy === 'act';
      if (!await confirmDialog('¿Quitar la actividad?', `Se quita el registro del ${fmtDate(a.date)}.${auto ? ' La sesión que marcó como hecha volverá a quedar sin hacer.' : ''}`, 'Quitar')) return;
      if (f && f.s.act === id) unlinkSession(f.s);
      D.activities.splice(D.activities.indexOf(a), 1);
      D.deleted[id] = Date.now();
      logEvent('activity_delete', { date: a.date });
      if (f) reevaluateIfPending(f.m.key);
      save(); rerender();
      showToast('Actividad quitada');
    }
    // Archivos compartidos con la app desde otra app (Android): los guarda el service worker.
    async function takeSharedFiles() {
      if (!('caches' in window)) return [];
      const scope = location.pathname.replace(/[^/]*$/, '');
      const c = await caches.open(`guason${scope.replace(/[^a-z0-9]+/gi, '-')}share`);
      const files = [];
      for (const k of await c.keys()) {
        const r = await c.match(k);
        if (r) files.push(new File([await r.blob()], decodeURIComponent(r.headers.get('X-Name') || 'actividad.fit')));
        await c.delete(k);
      }
      return files;
    }

    /* ---------- Strava (cada usuario conecta su propia cuenta) ----------
       Las claves de Strava solo las ve la Edge Function «strava» de Supabase. */
    let STRAVA = null; // { linked, athlete, last_sync } · null = aún no se sabe
    const STRAVA_ON = false; // parado: hace falta una suscripción de Strava. Ponerlo a true para ofrecer «Conectar».
    let stravaBusy = false;
    async function stravaCall(action, extra = {}) {
      let res;
      try {
        res = await fetch(`${CONFIG.url.replace(/\/$/, '')}/functions/v1/strava`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CONFIG.key },
          body: JSON.stringify({ action, token: AUTH && AUTH.token, schema: CONFIG.schema || 'public', ...extra }), cache: 'no-store'
        });
      } catch (e) { throw new ApiError('offline'); }
      const b = await res.json().catch(() => ({}));
      if (!res.ok) throw new ApiError(b.error || `http_${res.status}`, res.status);
      return b;
    }
    const STRAVA_ERR = {
      offline: 'Sin conexión con Strava.', not_configured: 'La conexión con Strava aún no está activada en el servidor.',
      revoked: 'Strava ha retirado el permiso. Vuelve a conectar la cuenta.', rate_limit: 'Strava está limitando las peticiones. Prueba en 15 minutos.',
      scope: 'Hace falta permitir el acceso a tus actividades para sincronizar.', strava_denied: 'Strava no ha aceptado la conexión. Inténtalo otra vez.',
      not_linked: 'No hay ninguna cuenta de Strava conectada.'
    };
    const stravaMsg = e => STRAVA_ERR[e.code] || 'No se ha podido hablar con Strava.';
    async function loadStravaStatus() {
      try { STRAVA = await rpc('strava_status', { p_token: AUTH.token }); } catch (e) { STRAVA = null; }
      renderStrava();
      return STRAVA;
    }
    function renderStrava() {
      const box = $('strava-box');
      if (!box) return;
      if (!STRAVA) { box.innerHTML = ''; return; }
      if (!STRAVA.linked) {
        if (!STRAVA_ON && localStorage.getItem(LS('strava-on')) !== '1') { box.innerHTML = ''; return; } // (la clave solo la usan las pruebas)
        box.innerHTML = `<button type="button" class="btn strava-btn" data-strava="connect">Conectar con Strava</button>
          <span class="tiny muted">Las actividades nuevas de Strava llegan solas cada vez que abres la app. Sirve para COROS, Garmin, Suunto… si tu reloj ya las sube a Strava.</span>`;
        return;
      }
      const when = STRAVA.last_sync ? `última sincronización ${ago(STRAVA.last_sync)}` : 'aún sin sincronizar';
      box.innerHTML = `<div class="strava-row"><div style="min-width:0"><b class="strava-t">Strava conectado</b><span class="tiny muted">${esc(STRAVA.athlete || 'Tu cuenta')} · ${esc(when)}</span></div>
        <button type="button" class="btn" data-strava="sync"${stravaBusy ? ' disabled' : ''}>${stravaBusy ? '<span class="spinner"></span>' : icon('refresh')} Sincronizar</button></div>
        <button type="button" class="link-btn tiny" data-strava="disconnect">Desconectar Strava</button>`;
    }
    function ago(iso) {
      const m = Math.round((Date.now() - Date.parse(iso)) / 60e3);
      return m < 1 ? 'ahora mismo' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`;
    }
    async function stravaConnect() {
      try {
        const { client_id } = await stravaCall('config');
        const state = newId();
        sessionStorage.setItem(LS('strava-state'), state);
        const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
        const q = new URLSearchParams({ client_id, redirect_uri: `${location.origin}${location.pathname}?strava=1`, response_type: 'code', approval_prompt: 'auto', scope: 'read,activity:read_all', state });
        goTo(`https://www.strava.com/oauth/${mobile ? 'mobile/' : ''}authorize?${q}`);
      } catch (e) { showToast(stravaMsg(e)); }
    }
    const goTo = url => (window.__goTo || (u => location.assign(u)))(url); // __goTo: solo en las pruebas
    // Vuelta desde Strava: ?strava=1&state=…&code=…&scope=… (o &error=access_denied).
    function captureStravaReturn() {
      const q = new URLSearchParams(location.search);
      if (!q.has('strava')) return;
      sessionStorage.setItem(LS('strava-cb'), JSON.stringify({ code: q.get('code'), state: q.get('state'), scope: q.get('scope'), error: q.get('error') }));
      history.replaceState(null, '', location.pathname + '#progreso');
    }
    async function stravaAfterStart() {
      const raw = sessionStorage.getItem(LS('strava-cb'));
      if (raw) {
        sessionStorage.removeItem(LS('strava-cb'));
        const cb = JSON.parse(raw), expected = sessionStorage.getItem(LS('strava-state'));
        sessionStorage.removeItem(LS('strava-state'));
        if (cb.error) showToast('Has cancelado la conexión con Strava');
        else if (!cb.code || !expected || cb.state !== expected) showToast('La conexión con Strava no es válida. Inténtalo otra vez.');
        else {
          try {
            const r = await stravaCall('connect', { code: cb.code, scope: cb.scope || '' });
            showToast(`Strava conectado${r.athlete ? `: ${r.athlete}` : ''}`);
            await loadStravaStatus();
            return syncStrava(true);
          } catch (e) { showToast(stravaMsg(e)); }
        }
      }
      const st = await loadStravaStatus();
      if (st && st.linked && (!st.last_sync || Date.now() - Date.parse(st.last_sync) > 30 * 60e3)) syncStrava(false);
    }
    // Trae las actividades nuevas y marca como hechas las sesiones que encajan.
    async function syncStrava(manual) {
      if (stravaBusy) return;
      stravaBusy = true; renderStrava();
      let n = 0, linked = 0;
      const months = new Set();
      try {
        for (let round = 0; round < 4; round++) {
          // Desde 3 días antes de la última conocida: el reloj puede subir tarde una salida anterior.
          const mine = D.activities.filter(a => a.ext).map(a => Date.parse(a.start));
          const after = Math.floor((mine.length ? Math.max(...mine) - 3 * 86400e3 : Date.now() - 30 * 86400e3) / 1000);
          const skip = [...D.activities.filter(a => a.ext).map(a => a.ext), ...Object.keys(D.deleted).filter(k => /^st\d+$/.test(k)).map(k => k.slice(2))];
          const r = await stravaCall('sync', { after, skip });
          for (const raw of r.activities || []) {
            if (D.deleted[raw.id] || findActivity(raw.id)) continue;
            const t0 = Date.parse(raw.start);
            const recs = (raw.hr || []).map(([s, hr]) => ({ t: t0 + s * 1000, hr }));
            const a = normalizeActivity({ ...raw, zones: recs.length ? zoneTimes(recs) : null, importedAt: Date.now() });
            if (!a) continue;
            const dup = isDuplicate(a);
            if (dup) { if (!dup.ext) dup.ext = a.ext; continue; } // ya importada desde el archivo
            D.activities.push(a);
            n++;
            const bc = bestCandidate(a);
            const f = bc.s ? linkActivity(a, bc.s.id) : null;
            if (!f && bc.ambiguous) a.pendingLink = true;
            if (f) { linked++; months.add(f.m.key); }
          }
          if (!r.more) break;
        }
        if (n) {
          logEvent('strava_sync', { n, linked });
          months.forEach(k => reevaluateIfPending(k));
          save(); rerender();
        }
        if (n || manual) showToast(n ? `Strava: ${n} actividad${n === 1 ? '' : 'es'} nueva${n === 1 ? '' : 's'}${linked ? ` · ${linked} sesión${linked === 1 ? '' : 'es'} marcada${linked === 1 ? '' : 's'} como hecha${linked === 1 ? '' : 's'}` : ''}` : 'Strava: no hay actividades nuevas');
      } catch (e) {
        if (manual || e.code === 'revoked') showToast(stravaMsg(e));
      } finally {
        stravaBusy = false;
        await loadStravaStatus();
      }
    }
    async function stravaDisconnect() {
      if (!await confirmDialog('¿Desconectar Strava?', 'Dejarán de llegar actividades nuevas. Las que ya tienes en la app se quedan.', 'Desconectar')) return;
      try { await stravaCall('disconnect'); showToast('Strava desconectado'); } catch (e) { showToast(stravaMsg(e)); }
      loadStravaStatus();
    }
