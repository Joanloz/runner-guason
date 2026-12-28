
    /* ================= Zonas (tarjeta tipo COROS) ================= */
    let zoneView = 'hr';
    function renderZones() {
      const p = D.profile, z = hrZones(), paces = zonePaces();
      document.querySelectorAll('[data-zv]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.zv === zoneView)));
      const vals = zoneView === 'hr' ? z : paces;
      const unit = zoneView === 'hr' ? 'ppm' : '/km';
      $('zone-list').innerHTML = ZKEYS.map((k, i) => `<div class="zrow zc${i + 1}">
          <span class="zname"><b>${esc(ZONES[k].name)}</b><small>${esc(ZONES[k].use)} · RPE ${ZONES[k].rpe}</small></span>
          <span class="zval num">${vals ? `${esc(vals[k])}<small>${unit}</small>` : '—'}</span>
          <i class="zbar" style="--w:${40 + i * 12}%"></i></div>`).join('');
      const src = p.hrZ ? 'Rangos de FC introducidos por ti.' : p.lthr ? `Calculadas con tu FC de umbral (${p.lthr} ppm).`
        : `FC de umbral estimada en ${lthrOf()} ppm (≈90 % de tu FC máx. ${p.hrMax ? 'introducida' : 'estimada por edad'}, ${hrMax()}).`;
      const srcP = p.paceZ ? 'Ritmos introducidos por ti.' : p.ltPace ? `Calculados con tu ritmo umbral (${fmtPz(p.ltPace)}/km).`
        : ltPaceOf() ? `Ritmo umbral estimado con tu mejor marca: ${fmtPz(ltPaceOf())}/km.` : 'Añade una marca o tu ritmo umbral en el perfil para ver los ritmos.';
      $('fc-box').innerHTML = `${esc(zoneView === 'hr' ? src : srcP)}<br><span class="tiny muted">Las cambias en tu perfil, en «Mis zonas».</span>`;
      $('zones-note').textContent = p.zoneMethod === 'talk'
        ? 'Entrenas por sensaciones (habla + RPE): las zonas quedan como referencia. En montaña mandan la FC y el RPE, no el ritmo.'
        : 'En montaña mandan la FC y el RPE: el ritmo en subida no sirve como zona.';
    }

    /* ================= Eficiencia ritmo / FC ================= */
    // Solo sesiones suaves y continuas: las series y las carreras falsean la comparación.
    const AEROBIC = new Set(['easy', 'long', 'recovery', 'fondo', 'aerobic', 'technique']);
    function effPoints() {
      const out = [], used = new Set();
      Object.values(D.months).forEach(m => m.sessions.forEach(s => {
        if (!s.done || !AEROBIC.has(s.type)) return;
        const a = s.act ? findActivity(s.act) : null, hot = Boolean(s.log && s.log.hot);
        if (a && a.eff) {
          used.add(a.id);
          out.push({ date: s.date, p: a.eff.p, hr: a.eff.hr, ef: a.eff.ef, dec: a.eff.dec, min: a.eff.min, gap: a.eff.gap, hot, long: s.kind === 'long' || a.eff.min >= 75, sid: s.id, src: 'act' });
          return;
        }
        const l = s.log;
        if (l && l.sec && l.km && l.hr) {
          const m = l.km * 1000 + (l.up || 0) * 10;
          out.push({ date: s.date, p: Math.round(l.sec / (m / 1000)), hr: l.hr, ef: Math.round(m / (l.sec / 60) / l.hr * 100) / 100, dec: null, min: Math.round(l.sec / 60), gap: Boolean(l.up), hot, long: s.kind === 'long', sid: s.id, src: 'log' });
        }
      }));
      (D.activities || []).forEach(a => {
        if (!a.eff || used.has(a.id) || a.sessionId || !RUN_SPORTS.has(a.sport)) return;
        out.push({ date: a.date, p: a.eff.p, hr: a.eff.hr, ef: a.eff.ef, dec: a.eff.dec, min: a.eff.min, gap: a.eff.gap, hot: false, long: a.eff.min >= 75, sid: null, src: 'act' });
      });
      return out.filter(x => x.p >= 150 && x.p <= 1500).sort((a, b) => a.date.localeCompare(b.date));
    }
    const avgN = arr => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
    const fmtEf = v => v.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const decWord = d => (d == null ? '' : d < 5 ? 'estable' : d <= 10 ? 'deriva moderada' : 'deriva alta');
    function effWindow(pts, from, to) {
      const xs = pts.filter(x => x.date >= from && x.date < to);
      const z2 = xs.filter(x => hrZoneOf(x.hr) === 2);
      const decs = xs.filter(x => x.dec != null && x.min >= 60).map(x => x.dec);
      return { n: xs.length, ef: avgN(xs.map(x => x.ef)), p: avgN(xs.map(x => x.p)), hr: avgN(xs.map(x => x.hr)), z2p: z2.length ? avgN(z2.map(x => x.p)) : null, z2n: z2.length,
        dec: decs.length ? avgN(decs) : null, decN: decs.length, hot: xs.length ? xs.filter(x => x.hot).length / xs.length : 0 };
    }
    function effSummary(T = todayKey()) {
      const pts = effPoints();
      const now = effWindow(pts, addDays(T, -27), addDays(T, 1)), before = effWindow(pts, addDays(T, -55), addDays(T, -27));
      const feel = legStats(addDays(T, -27), addDays(T, 1)).avgFeel;
      const ch = now.ef && before.ef && before.n >= 3 ? now.ef / before.ef - 1 : null;
      let k = 'stable', text;
      const pc = v => `${Math.abs(Math.round(v * 1000) / 10).toLocaleString('es-ES')} %`;
      if (now.n < 3) { k = 'none'; text = 'Faltan datos: importa rodajes del reloj con pulso o anota tiempo, km y FC media al marcar tus rodajes y tiradas largas (hacen falta 3 en las últimas 4 semanas).'; }
      else if (ch == null) { k = 'start'; text = 'Primeras referencias guardadas. En cuanto haya 4 semanas anteriores con datos se verá si mejoras.'; }
      else if (ch >= 0.02 && (now.dec == null || now.dec <= 5)) { k = 'real'; text = `Mejora real: ${pc(ch)} más metros por latido que el mes anterior (mejor ritmo a las mismas ppm o el mismo ritmo con menos)${now.dec != null ? ' y el corazón aguanta estable en las largas' : ''}.`; }
      else if (ch >= 0.02) { k = 'mixed'; text = `Más eficiente en los rodajes (+${pc(ch)}), pero en las tiradas largas aún hay deriva (desacople medio ${dec1(now.dec)} %): sigue sumando volumen en Resistencia aeróbica.`; }
      else if (ch <= -0.03 && now.hot >= 0.4) { k = 'heat'; text = `La eficiencia baja un ${pc(ch)}, pero ${Math.round(now.hot * 100)} % de las salidas fueron con calor: es deriva por calor, no pérdida de forma. Compara con días frescos.`; }
      else if (ch <= -0.03 && ((feel != null && feel <= 2.8) || (now.dec != null && now.dec > 8))) { k = 'fatigue'; text = `La eficiencia baja un ${pc(ch)}${now.dec != null && now.dec > 8 ? ` y el desacople sube a ${dec1(now.dec)} %` : ''}${feel != null && feel <= 2.8 ? ' con malas sensaciones' : ''}: señal de fatiga acumulada. Prioriza descanso y rodajes de verdad suaves.`; }
      else if (ch <= -0.03) { k = 'down'; text = `Eficiencia un ${pc(ch)} más baja que el mes anterior, sin calor ni malas sensaciones anotadas: revisa sueño y estrés, y que los rodajes sean suaves de verdad.`; }
      else text = `Eficiencia estable (${ch >= 0 ? '+' : '−'}${pc(ch)}). Es normal en semanas de carga: la mejora suele verse tras 6–8 semanas de base.`;
      if (k !== 'none' && now.dec != null && now.dec > 10 && k !== 'fatigue') text += ` Ojo: desacople alto en las largas (${dec1(now.dec)} %), sobre todo si fueron con calor o sin comer.`;
      return { pts, now, before, ch, k, text };
    }
    // Línea de eficiencia de una sesión hecha, comparada con las 5 anteriores del mismo tipo.
    function sessionEffLine(s) {
      if (!s.done) return '';
      const pts = effPoints(), i = pts.findIndex(x => x.sid === s.id);
      if (i < 0) return '';
      const x = pts[i], prev = pts.slice(0, i).filter(y => y.long === x.long).slice(-5);
      const ref = prev.length >= 2 ? avgN(prev.map(y => y.ef)) : null;
      const cmp = ref ? x.ef / ref - 1 : null;
      return `<div class="eff-line">${icon('heart')}<div><b>Ritmo ${fmtPz(x.p)}/km${x.gap ? ' de esfuerzo' : ''} a ${x.hr} ppm · ${fmtEf(x.ef)} m/latido</b>
        <span>${x.dec != null ? `Desacople ${dec1(x.dec)} % (${decWord(x.dec)}). ` : ''}${cmp == null ? 'Aún hay pocas sesiones para comparar.' : `${cmp >= 0 ? '+' : '−'}${Math.abs(Math.round(cmp * 1000) / 10).toLocaleString('es-ES')} % frente a ${x.long ? 'tus últimas tiradas largas' : 'tus últimos rodajes'}.`}${x.hot ? ' Con calor.' : ''}</span></div></div>`;
    }
    function renderEff() {
      const e = effSummary(), T = todayKey();
      const kpi = (b, s) => `<div class="kpi"><b>${b}</b><span>${s}</span></div>`;
      const arrow = (a, b, lowerBetter) => (a == null || b == null ? '' : Math.abs(a / b - 1) < 0.01 ? ' =' : (a < b) === lowerBetter ? ' ▲' : ' ▼');
      const months = [];
      for (let mk = monthOf(addDays(T, -150)); mk <= monthOf(T); mk = nextMonth(mk)) {
        const w = effWindow(e.pts, `${mk}-01`, addDays(lastDayKey(mk), 1));
        if (w.n) months.push({ mk, w });
      }
      const longs = e.pts.filter(x => x.dec != null && x.min >= 60).slice(-5).reverse();
      $('eff-box').innerHTML = `
        <p class="eff-verdict v-${e.k}">${icon(e.k === 'real' ? 'check' : e.k === 'none' || e.k === 'start' ? 'info' : 'alert')}<span>${esc(e.text)}</span></p>
        ${e.now.n ? `<div class="kpis">
          ${kpi(fmtEf(e.now.ef) + `<small class="tr">${arrow(e.now.ef, e.before.ef, false)}</small>`, 'm por latido · 4 sem.')}
          ${kpi(e.now.z2p ? fmtPz(e.now.z2p) + `<small class="tr">${arrow(e.now.z2p, e.before.z2p, true)}</small>` : '—', `ritmo en R. aeróbica (${esc(hrZones().Z2)} ppm)`)}
          ${kpi(e.now.dec == null ? '—' : `${dec1(e.now.dec)} %`, 'desacople en largas')}
        </div>` : ''}
        ${months.length ? `<div class="tbl-wrap" style="margin-top:12px"><table class="tbl">
          <thead><tr><th>Mes</th><th class="r">Salidas</th><th class="r">Ritmo</th><th class="r">FC</th><th class="r">m/latido</th><th class="r">En R. aeróbica</th></tr></thead>
          <tbody>${months.slice().reverse().map(({ mk, w }) => `<tr><td style="white-space:nowrap">${esc(fmtMonthYear(mk))}</td><td class="r">${w.n}</td>
            <td class="r num">${fmtPz(w.p)}</td><td class="r num">${Math.round(w.hr)}</td><td class="r num">${fmtEf(w.ef)}</td><td class="r num">${w.z2p ? fmtPz(w.z2p) : '—'}</td></tr>`).join('')}</tbody></table></div>` : ''}
        ${longs.length ? `<p class="section-t" style="margin-top:14px">Desacople en tiradas largas</p><ul class="dec-list">${longs.map(x => `<li><span>${esc(cap(fmtDayShort(x.date)))} · ${hm(x.min)}</span>
          <b class="num d-${x.dec < 5 ? 'ok' : x.dec <= 10 ? 'mid' : 'bad'}">${dec1(x.dec)} % · ${esc(decWord(x.dec))}${x.hot ? ' · calor' : ''}</b></li>`).join('')}</ul>` : ''}
        <p class="hint">Metros por latido = ritmo ÷ FC media (más es mejor). Solo cuentan rodajes y tiradas suaves${D.profile.module === 'trail' ? '; en montaña, con ritmo de esfuerzo (100 m de subida = 1 km)' : ''}. El desacople compara la 1.ª y la 2.ª mitad de las salidas de más de 1 h: por debajo del 5 % es buena base aeróbica.</p>`;
    }

    /* ================= Briefing de carrera ================= */
    let briefSel = null;
    const fmtHm = sec => { const m = Math.round(sec / 60); return `${Math.floor(m / 60)}h${pad(m % 60)}`; };
    const fmtClock = sec => (sec >= 3600 ? fmtHm(sec) : `${Math.floor(sec / 60)}:${pad(Math.round(sec % 60))}`);
    function raceKind(r, p) {
      if (p.module === 'opos') return 'opos';
      const km = r.dist || (p.module === 'road' ? ROAD[p.roadDist].km : p.dist);
      if (p.module === 'road') return km <= 10.5 ? 'road10' : km <= 25 ? 'road21' : 'road42';
      const ek = km + (r.elev != null ? r.elev : p.elev) / 100;
      return km >= 60 || ek >= 90 ? 'ultra' : km >= 30 || ek >= 45 ? 'trailM' : 'trailS';
    }
    // Estimación orientativa: marcas (Riegel) + ritmo real en Resistencia aeróbica, corregida por cumplimiento, parones y tiradas.
    function raceEstimate(r) {
      const p = profileFor(r.date), T = todayKey(), kind = raceKind(r, p);
      const km = p.module === 'opos' ? 1 : r.dist || (p.module === 'road' ? ROAD[p.roadDist].km : p.dist);
      const elev = p.module === 'trail' ? (r.elev != null ? r.elev : p.elev) : 0;
      const eff = effSummary(T), notes = [], basis = [];
      let t10 = null;
      const pr = pace10k(p);
      if (pr) { t10 = pr; basis.push('tus marcas'); }
      if (eff.now.z2p && eff.now.z2n >= 3) {
        const tr = eff.now.z2p / 1.22;
        t10 = t10 ? t10 * 0.7 + tr * 0.3 : tr;
        basis.push('tu ritmo real en Resistencia aeróbica');
      }
      if (!t10 && p.ltPace) { t10 = p.ltPace / 1.04; basis.push('tu ritmo umbral'); }
      if (!t10) return { kind, km, elev, t: null, notes: ['Sin marcas ni rodajes con pulso no se puede estimar el tiempo: añade una marca en tu perfil o importa salidas del reloj.'] };
      let t;
      if (p.module === 'opos') t = t10 * 10 * Math.pow(0.1, 1.06);
      else if (p.module === 'road') t = t10 * 10 * Math.pow(km / 10, 1.06);
      else {
        const ek = km + elev / 100;
        t = t10 * 10 * Math.pow(ek / 10, 1.07) * 1.12 * (km > 42 ? 1 + 0.003 * (km - 42) : 1);
      }
      let adj = 1;
      const st = legStats(addDays(T, -56), T);
      if (st.compliance != null && st.due >= 6) {
        if (st.compliance < 0.45) { adj += 0.08; notes.push(`Cumplimiento bajo en las últimas 8 semanas (${pct(st.compliance)}).`); }
        else if (st.compliance < 0.7) { adj += 0.04; notes.push(`Cumplimiento medio en las últimas 8 semanas (${pct(st.compliance)}).`); }
      }
      const sick = sickDays(addDays(T, -42), T);
      const pauses = (D.run.pauses || []).filter(x => x.to >= addDays(T, -56)).reduce((a, x) => a + diffDays(x.from, x.to) + 1, 0);
      if (sick >= 7 || pauses >= 10) { adj += 0.05; notes.push(sick >= 7 ? `${sick} días de lesión o enfermedad en las últimas 6 semanas.` : `Parón reciente de ${pauses} días.`); }
      const cap0 = safetyCap(p), estMin = t * adj / 60;
      if (p.module !== 'opos' && estMin > 100 && cap0 && cap0.baseMin < estMin * 0.5) { adj += 0.05; notes.push(cap0.baseMin ? `Tu salida más larga reciente (${hm(cap0.baseMin)}) se queda corta para una carrera de ≈${hm(Math.round(estMin))}.` : 'No hay tiradas largas en las últimas 6 semanas.'); }
      const lastMark = D.marks.map(m => m.date).sort().pop();
      if (pr && (!lastMark || lastMark < addDays(T, -365))) { adj += 0.03; notes.push('Tus marcas tienen más de un año.'); }
      if (['down', 'fatigue'].includes(eff.k)) { adj += 0.02; notes.push('La eficiencia ritmo/FC ha bajado este mes.'); }
      const weeks = Math.floor(diffDays(T, r.date) / 7);
      if (weeks >= 8) notes.push(`Faltan ${weeks} semanas: la estimación es con tu forma de hoy y se irá afinando con lo que entrenes.`);
      const tt = t * adj;
      return { kind, km, elev, t: tt, lo: tt * 0.98, hi: tt * 1.03, safe: tt * (p.module === 'trail' ? 1.12 : 1.06), conservative: adj > 1.001, notes, basis };
    }
    // Tramos con zona objetivo y tope de pulsaciones (o habla/RPE).
    function raceSegments(est) {
      const p = D.profile, b = hrBounds(), talk = p.zoneMethod === 'talk';
      const top = n => (talk ? `hasta «${ZONES[`Z${n}`].say}»` : `tope ${b[n - 1] - 1} ppm`);
      const km = est.km, f = x => (Math.round(x * 10) / 10).toLocaleString('es-ES');
      const pace = est.t && est.kind !== 'opos' && p.module === 'road' ? est.t / km : null;
      const at = frac => (!est.t ? '' : est.kind === 'opos' ? ` · paso ≈${fmtClock(est.t * frac)}` : ` · paso ≈${est.t * frac >= 3600 ? fmtHm(est.t * frac) : `${Math.round(est.t * frac / 60)}′`}`);
      const S = (name, z, cap, text, frac) => ({ name: name + at(frac), z, cap, text });
      switch (est.kind) {
        case 'opos': {
          const sp = est.t ? ` (≈${fmtClock(est.t / 5)} cada 200 m)` : '';
          return [S('0–200 m', '{Z5}', top(5), 'Salida rápida pero controlada: no gastes la prueba en la primera curva.', 0.2),
            S('200–800 m', '{Z5}', top(5), `Ritmo objetivo constante${sp}; relaja hombros y respira.`, 0.8),
            S('800–1000 m', '{Z6}', 'a tope', 'Lo que quede: cambia de ritmo a 200 m y llega sin reservas.', 1)];
        }
        case 'road10': return [
          S(`Km 0–${km > 6 ? 2 : 1}`, '{Z3}–{Z4}', top(4), `Ritmo objetivo o 3–5″ más lento${pace ? ` (≈${fmtPz(pace + 4)}/km)` : ''}: la FC tarda en subir, no persigas a nadie.`, km > 6 ? 2 / km : 1 / km),
          S(`Km ${km > 6 ? 2 : 1}–${f(km - (km > 6 ? 2 : 1))}`, '{Z4}–{Z5}', top(5), `Ritmo objetivo${pace ? ` ≈${fmtPz(pace)}/km` : ''}. Si a mitad ya vas por encima del tope, afloja 5″.`, (km - (km > 6 ? 2 : 1)) / km),
          S(`Últimos ${km > 6 ? 2 : 1} km`, '{Z5}–{Z6}', 'a tope', 'Progresivo hasta vaciarte: lo que quede.', 1)];
        case 'road21': return [
          S('Km 0–3', '{Z3}', top(3), `Para no encender el motor: 5–10″ más lento que el objetivo${pace ? ` (≈${fmtPz(pace + 7)}/km)` : ''}.`, 3 / km),
          S(`Km 3–${f(km - 5)}`, '{Z3}–{Z4}', top(4), `Ritmo objetivo${pace ? ` ≈${fmtPz(pace)}/km` : ''}, regular. Bebe en cada avituallamiento.`, (km - 5) / km),
          S(`Km ${f(km - 5)}–${f(km - 2)}`, '{Z4}', top(5), 'Mantén el ritmo aunque suba la FC: es lo normal al final.', (km - 2) / km),
          S('Últimos 2 km', '{Z5}–{Z6}', 'a tope', 'Si vas entero, aprieta hasta meta.', 1)];
        case 'road42': return [
          S('Km 0–5', '{Z2}–{Z3}', top(3), `Más lento que el objetivo${pace ? ` (≈${fmtPz(pace + 8)}/km)` : ''}: los minutos que «ganes» aquí se pagan en el 35.`, 5 / km),
          S('Km 5–30', '{Z3}', top(3), `Ritmo objetivo${pace ? ` ≈${fmtPz(pace)}/km` : ''} y sin subir del tope. Come desde el km 8.`, 30 / km),
          S(`Km 30–${f(km - 5)}`, '{Z3}–{Z4}', top(4), 'Aguanta el ritmo: la FC sube sola por la fatiga, no la persigas.', (km - 5) / km),
          S('Últimos 5 km', '{Z4}–{Z5}', 'libre', 'Lo que quede: progresivo si las piernas responden.', 1)];
        case 'trailS': return [
          S(`Km 0–${f(km * 0.2)}`, '{Z2}–{Z3}', top(3), 'Salida controlada; en las primeras subidas camina antes de pasar del tope.', 0.2),
          S(`Km ${f(km * 0.2)}–${f(km * 0.8)}`, '{Z3}', top(4), 'Bloque central en Potencia aeróbica; las subidas, como mucho en Umbral. Baja con técnica, sin frenar.', 0.8),
          S(`Km ${f(km * 0.8)}–${f(km)}`, '{Z4}–{Z5}', 'según lo que quede', 'Progresivo: si vas entero, a tope en la última subida y en el llano final.', 1)];
        case 'trailM': return [
          S(`Km 0–${f(km * 0.3)}`, '{Z2}', top(2), 'Para no encender el motor: en subida camina en cuanto pases del tope. Come y bebe desde el principio.', 0.3),
          S(`Km ${f(km * 0.3)}–${f(km * 0.8)}`, '{Z2}–{Z3}', top(3), 'Bloque central: regular en Resistencia aeróbica, subidas en Potencia aeróbica.', 0.8),
          S(`Km ${f(km * 0.8)}–${f(km)}`, '{Z3}–{Z4}', 'según lo que quede', 'Si llegas entero, aprieta. Si no, mantén y asegura la meta.', 1)];
        default: return [
          S(`Km 0–${f(km * 0.4)}`, '{Z1}–{Z2}', top(2), 'Muy controlado: es una carrera de comer y gestionar. Marcha potente en todas las subidas largas.', 0.4),
          S(`Km ${f(km * 0.4)}–${f(km * 0.85)}`, '{Z2}', top(2), 'Mismo tope aunque te encuentres bien; subidas cortas como mucho en Potencia aeróbica.', 0.85),
          S(`Km ${f(km * 0.85)}–${f(km)}`, '{Z2}–{Z3}', 'libre', 'Solo en los últimos 5–10 km, si vas entero, sube el ritmo.', 1)];
      }
    }
    function raceFuel(est) {
      const p = D.profile, kg = p.weight, h = est.t ? est.t / 3600 : null;
      const out = [['Desayuno (2,5–3 h antes)', `≈${Math.round(kg * 1.5)} g de hidratos que ya hayas probado (pan blanco con miel, plátano).`], ['≈1 h antes', 'Un plátano o una barrita + 300 ml de agua.']];
      if (est.kind === 'opos') return [...out.slice(0, 1), ['Antes de la prueba', 'Agua a sorbos entre pruebas; nada nuevo ese día.']];
      if (!h || h < 1) out.push(['Durante', 'No hacen falta hidratos: agua si hace calor. Un gel 10′ antes de salir es opcional.']);
      else {
        const [c1, c2, f1, f2, n1, n2] = h > 2.5 ? [60, 90, 500, 800, 400, 700] : [30, 60, 400, 600, 300, 500];
        const tot = Math.round((c1 + c2) / 2 * h);
        out.push(['Hidratos', `${c1}–${c2} g por hora desde el principio (≈${tot} g en total, unos ${Math.max(1, Math.round(tot / 25))} geles o su equivalente en barritas, dátiles o comida de avituallamiento).`]);
        out.push(['Líquidos', `${f1}–${f2} ml por hora, a sorbos en cada avituallamiento; con calor, en la parte alta.`]);
        out.push(['Sales', `${n1}–${n2} mg de sodio por hora (pastillas o bebida isotónica); con calor o si sudas mucha sal, hasta 1000 mg.`]);
        if (h > 4) out.push(['Comida sólida', 'Cada 2–3 h algo salado y sólido (bocadillo pequeño, patata cocida, caldo) para no aborrecer lo dulce.']);
      }
      return out;
    }
    function briefHtml(r, compact = false) {
      const est = raceEstimate(r), opos = D.profile.module === 'opos';
      const segs = raceSegments(est), fuel = raceFuel(est);
      const head = `${est.kind === 'opos' ? 'Prueba de 1000 m' : `${(est.km || 0).toLocaleString('es-ES')} km`}${est.elev ? ` · +${est.elev.toLocaleString('es-ES')} m` : ''} · ${esc(MODULES[D.profile.module])}`;
      const time = est.t ? `<div class="brief-est">
          <div><span>Rango objetivo realista</span><b class="num">${fmtClock(est.lo)} – ${fmtClock(est.hi)}</b></div>
          <div><span>Tiempo cómodo / seguro</span><b class="num">${fmtClock(est.safe)}</b></div></div>
          <p class="tiny muted" style="margin:6px 0 0">Orientativo, según ${esc(est.basis.join(' y '))}${est.kind.startsWith('trail') || est.kind === 'ultra' ? ', el desnivel y el terreno' : ''}.</p>` : '';
      const notes = est.notes.length ? `<p class="note${est.conservative ? ' warn' : ''}">${icon(est.conservative ? 'alert' : 'info')}<span>${est.conservative ? '<b>Estimación conservadora.</b> ' : ''}${esc(est.notes.join(' '))}${est.conservative ? ' Sal aún más controlado y usa el tiempo seguro como referencia.' : ''}</span></p>` : '';
      return `<div class="brief">
        ${compact ? '' : `<p class="brief-h"><b>${esc(r.name || (opos ? 'Examen' : 'Carrera'))}</b> · ${esc(cap(fmtDay(r.date)))}<br><span class="small muted">${head}</span></p>`}
        ${time}${notes}
        <p class="section-t">Estrategia por tramos</p>
        <ol class="brief-segs">${segs.map(s => `<li><div class="bs-h"><b>${esc(s.name)}</b><span class="tiny muted">${esc(s.cap)}</span></div><div class="bs-z">${fmt(s.z)}</div><p>${esc(s.text)}</p></li>`).join('')}</ol>
        <p class="section-t">Avituallamiento</p>
        <div class="guide">${fuel.map(([t, d]) => `<div><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join('')}</div>
      </div>`;
    }
    const raceOfSession = s => (s && s.type === 'race' ? raceList().find(r => r.date === s.date) || null : null);
    function renderBrief() {
      const T = todayKey(), list = raceList().filter(r => r.date >= T);
      $('brief-card').hidden = false;
      if (!list.length) {
        $('brief-races').innerHTML = '';
        $('race-brief').innerHTML = `<p class="hint" style="margin:0">${D.profile.module === 'opos' ? 'Añade la fecha del examen' : 'Añade una carrera'} en «En curso» y aquí verás la estrategia por tramos, el tiempo estimado y el avituallamiento.</p>`;
        return;
      }
      if (!briefSel || !list.some(r => r.id === briefSel)) briefSel = list[0].id;
      $('brief-races').innerHTML = list.length > 1 ? list.map(r => `<button type="button" class="chip" data-brief="${esc(r.id)}" aria-pressed="${r.id === briefSel}">${esc(r.name || fmtDate(r.date))}</button>`).join('') : '';
      $('race-brief').innerHTML = briefHtml(list.find(r => r.id === briefSel));
    }
