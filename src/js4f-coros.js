
    /* ================= Paso 5: exportar la semana a COROS (entrenos .fit) =================
       Un archivo .fit de entreno (FIT «workout») por sesión de carrera, todos en un .zip.
       Fuera: bici, natación, elíptica, remo, movilidad, fuerza, carreras, días de descanso o vacaciones y lo ya hecho. */
    const FIT_EPOCH0 = 631065600;
    const FIT_CRC_T = [0x0000, 0xCC01, 0xD801, 0x1400, 0xF001, 0x3C00, 0x2800, 0xE401, 0xA001, 0x6C00, 0x7800, 0xB401, 0x5000, 0x9C01, 0x8801, 0x4400];
    function fitCrc(bytes, crc = 0) {
      for (const b of bytes) {
        let t = FIT_CRC_T[crc & 0xF]; crc = (crc >> 4) & 0x0FFF; crc = crc ^ t ^ FIT_CRC_T[b & 0xF];
        t = FIT_CRC_T[crc & 0xF]; crc = (crc >> 4) & 0x0FFF; crc = crc ^ t ^ FIT_CRC_T[(b >> 4) & 0xF];
      }
      return crc;
    }
    // Texto UTF-8 cortado sin partir caracteres, terminado en 0 y relleno hasta size.
    function fitStr(s, size) {
      const enc = new TextEncoder();
      let t = String(s || '').replace(/[{}]/g, '');
      let b = enc.encode(t);
      while (b.length > size - 1) { t = t.slice(0, -1); b = enc.encode(t); }
      const out = new Uint8Array(size); out.set(b); return out;
    }
    // Campos: [número, tamaño, tipo base]. Tipos: 0x00 enum, 0x84 uint16, 0x86 uint32, 0x8C uint32z, 0x07 texto.
    function fitWriter() {
      const parts = [];
      const def = (local, global, fields) => {
        const b = new Uint8Array(6 + fields.length * 3), v = new DataView(b.buffer);
        b[0] = 0x40 | local; b[1] = 0; b[2] = 0; v.setUint16(3, global, true); b[5] = fields.length;
        fields.forEach(([n, sz, bt], i) => { b[6 + i * 3] = n; b[7 + i * 3] = sz; b[8 + i * 3] = bt; });
        parts.push(b);
        return fields;
      };
      const data = (local, fields, vals) => {
        const len = 1 + fields.reduce((a, f) => a + f[1], 0), b = new Uint8Array(len), v = new DataView(b.buffer);
        b[0] = local;
        let p = 1;
        fields.forEach(([, sz, bt], i) => {
          const x = vals[i];
          if (bt === 0x07) b.set(fitStr(x, sz), p);
          else if (sz === 1) b[p] = x == null ? 0xFF : x;
          else if (sz === 2) v.setUint16(p, x == null ? 0xFFFF : x, true);
          else v.setUint32(p, x == null ? (bt === 0x8C ? 0 : 0xFFFFFFFF) : x, true);
          p += sz;
        });
        parts.push(b);
      };
      const done = () => {
        const size = parts.reduce((a, b) => a + b.length, 0), h = new Uint8Array(14), hv = new DataView(h.buffer);
        h[0] = 14; h[1] = 0x10; hv.setUint16(2, 2132, true); hv.setUint32(4, size, true); h.set([46, 70, 73, 84], 8);
        hv.setUint16(12, fitCrc(h.subarray(0, 12)), true);
        const out = new Uint8Array(14 + size + 2);
        out.set(h); let p = 14; parts.forEach(b => { out.set(b, p); p += b.length; });
        new DataView(out.buffer).setUint16(p, fitCrc(out.subarray(0, p)), true);
        return out;
      };
      return { def, data, done };
    }

    // Duración del texto de un paso: «15′», «1h 20′», «1′30″», «30″», «1000 m», «2 km».
    function stepDur(txt) {
      const t = String(txt || '');
      let m = t.match(/(\d+)h\s*(?:(\d+)′)?/);
      if (m) return { sec: Number(m[1]) * 3600 + Number(m[2] || 0) * 60 };
      m = t.match(/(\d+)′\s*(\d+)″/); if (m) return { sec: Number(m[1]) * 60 + Number(m[2]) };
      m = t.match(/(\d+)\s*[–-]\s*(\d+)′/); if (m) return { sec: Number(m[1]) * 60 };
      m = t.match(/(\d+)′/); if (m) return { sec: Number(m[1]) * 60 };
      m = t.match(/(\d+)″/); if (m) return { sec: Number(m[1]) };
      m = t.match(/(\d+(?:[.,]\d+)?)\s*km\b/); if (m) return { m: Math.round(Number(m[1].replace(',', '.')) * 1000) };
      m = t.match(/(\d{2,5})\s*m\b/); if (m) return { m: Number(m[1]) };
      return null;
    }
    const stepZones = txt => { const m = String(txt || '').match(/\{Z(\d)\}(?:\s*[–-]\s*\{Z(\d)\})?/); return m ? [Number(m[1]), Number(m[2] || m[1])] : null; };
    // Objetivo del paso según la guía del corredor: ritmo (m/s × 1000) o FC (ppm + 100); en mixto, FC.
    function stepTarget(z, p = D.profile) {
      if (!z || p.zoneMethod === 'talk') return { type: 2 };
      const [a, b] = z;
      if (guideOf(p) === 'pace' && paceBounds(p)) {
        const pb = paceBounds(p), slow = n => (n === 1 ? Math.round(pb[0] * 1.15) : pb[n - 2]), fast = n => (n === 6 ? Math.round(pb[4] * 0.9) : pb[n - 1] + 1);
        return { type: 0, lo: Math.round(1e6 / slow(a)), hi: Math.round(1e6 / fast(b)) };
      }
      const hb = hrBounds(p), lo = n => (n === 1 ? Math.round(hb[0] * 0.8) : hb[n - 2]), hi = n => (n === 6 ? hrMax(p) : hb[n - 1] - 1);
      return { type: 1, lo: lo(a) + 100, hi: hi(b) + 100 };
    }
    // Pasos FIT de una sesión: calentamiento, bloque (con repeticiones y recuperación) y vuelta a la calma.
    function workoutSteps(s) {
      const out = [], steps = (flatView(s).steps || []);
      const intensity = (k, main) => (/calentamiento/i.test(k) ? 2 : /vuelta a la calma|final/i.test(k) ? 3 : /recuperaci/i.test(k) ? 4 : main ? 0 : 0);
      const push = (name, txt, it, z = stepZones(txt)) => {
        const d = stepDur(txt), t = stepTarget(z);
        out.push({ name, notes: zText(txt).replace(/<[^>]+>/g, ''), dur: d ? (d.sec ? 0 : 1) : 5, val: d ? (d.sec ? d.sec * 1000 : d.m * 100) : null, it, ...t });
        return out.length - 1;
      };
      for (let i = 0; i < steps.length; i++) {
        const [k, x, main] = steps[i];
        const rep = String(x).match(/^(\d+)\s*×\s*/);
        if (main && rep) {
          const n = Number(rep[1]), body = String(x).slice(rep[0].length);
          const inner = body.match(/^(.*?)\s+con\s+(.+)$/);
          const first = push(k, inner ? inner[1] : body, 5);
          const nx = steps[i + 1];
          if (inner) push('Recuperación', inner[2], 4);
          else if (nx && /recuperaci/i.test(nx[0])) { push(nx[0], nx[1], 4); i++; }
          out.push({ name: '', dur: 6, val: first, type: 2, target: n, it: 0, repeat: true });
        } else push(k, x, intensity(k, main));
      }
      return out;
    }
    const corosInclude = s => !s.done && s.date >= todayKey() && !['cross', 'strength', 'race', 'rest'].includes(s.kind) && !['mobility', 'technique', 'mock', 'circuit', 'ostrength'].includes(s.type) && (flatView(s).steps || []).length > 0;
    function corosWhyOut(s) {
      if (s.done) return 'ya hecha';
      if (s.date < todayKey()) return 'pasada';
      if (s.kind === 'cross') return s.impact === 'none' ? 'sin impacto (bici, natación…): no se exporta' : 'poco impacto: no se exporta';
      if (s.kind === 'strength' || ['ostrength', 'circuit'].includes(s.type)) return 'fuerza: síguela en la app';
      if (s.type === 'mobility' || s.type === 'technique') return 'movilidad o técnica: síguela en la app';
      if (s.kind === 'race') return 'carrera: usa el briefing';
      if (s.type === 'mock') return 'simulacro: síguelo en la app';
      return 'sin pasos';
    }
    function workoutFit(s) {
      const w = fitWriter(), steps = workoutSteps(s), now = Math.floor(Date.now() / 1000) - FIT_EPOCH0;
      const fid = w.def(0, 0, [[0, 1, 0x00], [1, 2, 0x84], [2, 2, 0x84], [3, 4, 0x8C], [4, 4, 0x86]]);
      w.data(0, fid, [5, 255, 1, (Number.parseInt(String(s.id).replace(/\D/g, '').slice(-8), 10) || 1) >>> 0, now]);
      const wk = w.def(1, 26, [[4, 1, 0x00], [6, 2, 0x84], [8, 32, 0x07]]);
      w.data(1, wk, [1, steps.length, `${s.opt ? '(Opcional) ' : ''}${flatView(s).title}`]);
      const st = w.def(2, 27, [[254, 2, 0x84], [0, 24, 0x07], [1, 1, 0x00], [2, 4, 0x86], [3, 1, 0x00], [4, 4, 0x86], [5, 4, 0x86], [6, 4, 0x86], [7, 1, 0x00], [8, 80, 0x07]]);
      steps.forEach((x, i) => w.data(2, st, [i, x.name, x.dur, x.val, x.type, x.repeat ? x.target : x.type === 2 ? null : 0, x.repeat ? null : x.lo, x.repeat ? null : x.hi, x.it, x.notes || '']));
      return w.done();
    }

    // ZIP sin compresión (los .fit ya son pequeños).
    const CRC32_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
    const crc32 = b => { let c = 0xFFFFFFFF; for (const x of b) c = CRC32_T[(c ^ x) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    function zipStore(files) {
      const enc = new TextEncoder(), loc = [], cen = [];
      let off = 0;
      files.forEach(({ name, data }) => {
        const n = enc.encode(name), crc = crc32(data), h = new Uint8Array(30 + n.length), v = new DataView(h.buffer);
        v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint32(14, crc, true);
        v.setUint32(18, data.length, true); v.setUint32(22, data.length, true); v.setUint16(26, n.length, true); h.set(n, 30);
        const c = new Uint8Array(46 + n.length), cv = new DataView(c.buffer);
        cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint32(16, crc, true);
        cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, n.length, true); cv.setUint32(42, off, true); c.set(n, 46);
        loc.push(h, data); cen.push(c); off += h.length + data.length;
      });
      const csize = cen.reduce((a, b) => a + b.length, 0), e = new Uint8Array(22), ev = new DataView(e.buffer);
      ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true); ev.setUint32(12, csize, true); ev.setUint32(16, off, true);
      return new Blob([...loc, ...cen, e], { type: 'application/zip' });
    }
    const slugName = t => norm(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'entreno';
    function corosWeek(k) {
      const a = mondayOf(k), days = [0, 1, 2, 3, 4, 5, 6].map(d => addDays(a, d));
      const list = days.flatMap(d => dayList(d));
      return { a, b: days[6], days, inc: list.filter(corosInclude), out: list.filter(s => !corosInclude(s)) };
    }
    let corosAt = null;
    function openCoros(k = todayKey()) {
      corosAt = mondayOf(k < todayKey() ? todayKey() : k);
      corosRender();
      $('coros-dialog').showModal();
    }
    function corosRender() {
      const w = corosWeek(corosAt), T = todayKey(), vacOff = w.days.filter(d => { const v = vacationOn(d); return v && v.mode === 'off'; });
      $('coros-week').textContent = `${cap(fmtDayShort(w.a))} – ${fmtDayShort(w.b)}`;
      $('coros-prev').disabled = w.a <= mondayOf(T);
      $('coros-next').disabled = !D.months[monthOf(addDays(w.a, 7))];
      const g = D.profile.zoneMethod === 'talk' ? 'sin objetivo (entrenas por sensaciones)' : guideOf() === 'pace' && paceBounds() ? 'objetivo de ritmo' : 'objetivo de FC';
      $('coros-list').innerHTML = `${w.inc.length ? `<p class="section-t">Se exportan · ${w.inc.length} · ${esc(g)}</p><ul class="rc-list">${w.inc.map(s => `<li><span class="rc-d">${esc(cap(fmtDayShort(s.date)))}</span><span>${esc(flatView(s).title)}${s.opt ? ' <small class="muted">(opcional)</small>' : ''} <small class="muted">· ${workoutSteps(s).length} pasos</small></span><span class="x-ctl"><button type="button" class="btn" data-cfit="${esc(s.id)}" aria-label="Descargar este entreno">${icon('download')}</button></span></li>`).join('')}</ul>` : '<p class="small">Esta semana no hay entrenos de carrera pendientes que exportar.</p>'}
        ${w.out.length ? `<p class="section-t" style="margin-top:12px">No se exportan</p><ul class="rc-list kept">${w.out.map(s => `<li><span class="rc-d">${esc(cap(fmtDayShort(s.date)))}</span><span>${esc(s.title)} <small class="muted">(${esc(corosWhyOut(s))})</small></span></li>`).join('')}</ul>` : ''}
        ${vacOff.length ? `<p class="tiny muted" style="margin-top:8px">${vacOff.length} ${vacOff.length === 1 ? 'día' : 'días'} de vacaciones sin entrenar: no hay nada que exportar.</p>` : ''}`;
      $('coros-submit').disabled = !w.inc.length;
    }
    function downloadBlob(blob, name) {
      const a = document.createElement('a'), url = URL.createObjectURL(blob);
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    const fitName = s => `${s.date}_${slugName(flatView(s).title)}.fit`;
    function corosZip(k = corosAt) {
      const w = corosWeek(k), seen = new Set();
      const files = w.inc.map(s => { let n = fitName(s); while (seen.has(n)) n = n.replace(/\.fit$/, '-2.fit'); seen.add(n); return { name: n, data: workoutFit(s) }; });
      return { w, files, blob: files.length ? zipStore(files) : null };
    }
    $('coros-prev').addEventListener('click', () => { corosAt = addDays(corosAt, -7); corosRender(); });
    $('coros-next').addEventListener('click', () => { corosAt = addDays(corosAt, 7); corosRender(); });
    $('coros-list').addEventListener('click', e => {
      const b = e.target.closest('[data-cfit]');
      if (!b) return;
      const f = findSession(b.dataset.cfit);
      if (f) { downloadBlob(new Blob([workoutFit(f.s)], { type: 'application/octet-stream' }), fitName(f.s)); logEvent('coros_export', { n: 1 }); }
    });
    $('coros-form').addEventListener('submit', e => {
      e.preventDefault();
      const z = corosZip();
      if (!z.blob) return;
      downloadBlob(z.blob, `entrenos-${z.w.a}.zip`);
      logEvent('coros_export', { n: z.files.length });
      showToast(`${z.files.length} ${z.files.length === 1 ? 'entreno exportado' : 'entrenos exportados'}: impórtalos en COROS Training Hub`);
    });
    document.addEventListener('click', e => { const b = e.target.closest('[data-coros]'); if (b) { e.preventDefault(); openCoros(b.dataset.coros || todayKey()); } });
