
    /* ================= Catálogos ================= */
    const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
    const DAY_ABBR = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
    const MODULES = { trail: 'Trail Running', road: 'Asfalto', opos: 'Oposiciones' };
    const CATS = {
      corto:      { name: 'Trail Corto',       def: [20, 1100],  longMin: 105, long: '1h30–2h15' },
      medio:      { name: 'Trail Medio / 42K', def: [45, 2400],  longMin: 180, long: '2h30–3h30' },
      ultra:      { name: 'Ultra Trail',       def: [70, 3800],  longMin: 250, long: '3h30–5h00' },
      gran_ultra: { name: 'Gran Ultra +80K',   def: [105, 5800], longMin: 320, long: '4h30–6h30' }
    };
    const ROAD = {
      '5k':  { name: '5K',            km: 5,       longMin: 60 },
      '10k': { name: '10K',           km: 10,      longMin: 75 },
      '21k': { name: 'Media maratón', km: 21.0975, longMin: 100 },
      '42k': { name: 'Maratón',       km: 42.195,  longMin: 140 }
    };
    const OPOS = {
      cnp:      { name: 'Policía Nacional (CNP)', short: 'CNP' },
      local:    { name: 'Policía Local',          short: 'Policía Local' },
      bomberos: { name: 'Bomberos',               short: 'Bomberos' }
    };
    const MARKS = { k1: { name: '1 km', km: 1 }, k5: { name: '5 km', km: 5 }, k10: { name: '10 km', km: 10 }, k21: { name: 'Media maratón', km: 21.0975 }, k42: { name: 'Maratón', km: 42.195 } };
    const ZONES = {
      Z1: { n: 1, talk: 'Habla fluida sin pausas', short: 'habla fluida', rpe: '2–3', use: 'Recuperación y calentamientos' },
      Z2: { n: 2, talk: 'Conversación cómoda en frases', short: 'frases completas', rpe: '3–4', use: 'Base aeróbica: la mayor parte del volumen' },
      Z3: { n: 3, talk: 'Frases cortas (3–5 palabras)', short: 'frases cortas', rpe: '5–6', use: 'Ritmo de maratón, repechos largos' },
      Z4: { n: 4, talk: '1–2 palabras sueltas', short: 'palabras sueltas', rpe: '7–8', use: 'Umbral: series de 4–10 minutos' },
      Z5: { n: 5, talk: 'Sin poder hablar', short: 'sin hablar', rpe: '9–10', use: 'Cuestas y series cortas, velocidad' }
    };
    const ZONE_BOUNDS = [0.55, 0.65, 0.75, 0.84, 0.92]; // % FC máx.
    const FEEL = { 1: 'Muy mal', 2: 'Mal', 3: 'Regular', 4: 'Bien', 5: 'Muy bien' };
    const PHASES = {
      start:       { name: 'Inicio',        icon: 'flag' },
      build:       { name: 'Progresión',    icon: 'chart' },
      consolidate: { name: 'Consolidación', icon: 'target' },
      reload:      { name: 'Reenganche',    icon: 'leaf' }
    };
    const LEVEL_LABEL = { alto: 'Perfil Alto', intermedio: 'Perfil Intermedio', base: 'Perfil Base' };

    // Semana tipo por módulo y días (0 = lunes). Nunca dos días seguidos de carga alta.
    const LAYOUTS = {
      trail: {
        3: ['rest', 'hills', 'rest', 'strength', 'rest', 'long', 'rest'],
        4: ['rest', 'hills', 'strength', 'easy', 'rest', 'long', 'rest'],
        5: ['hills', 'strength', 'easy', 'threshold', 'rest', 'long', 'rest'],
        6: ['hills', 'strength', 'easy', 'threshold', 'strength2', 'long', 'rest'],
        7: ['hills', 'strength', 'easy', 'threshold', 'strength2', 'long', 'recovery']
      },
      road: {
        3: ['rest', 'intervals', 'rest', 'easy', 'rest', 'long', 'rest'],
        4: ['rest', 'intervals', 'strength', 'easy', 'rest', 'long', 'rest'],
        5: ['intervals', 'strength', 'easy', 'tempo', 'rest', 'long', 'rest'],
        6: ['intervals', 'strength', 'easy', 'tempo', 'easy', 'long', 'rest'],
        7: ['intervals', 'strength', 'easy', 'tempo', 'easy', 'long', 'recovery']
      },
      opos: {
        3: ['rest', 'series', 'rest', 'ostrength', 'rest', 'speed', 'rest'],
        4: ['rest', 'series', 'ostrength', 'aerobic', 'rest', 'speed', 'rest'],
        5: ['series', 'ostrength', 'aerobic', 'circuit', 'rest', 'speed', 'rest'],
        6: ['series', 'ostrength', 'aerobic', 'circuit', 'strength2', 'speed', 'rest'],
        7: ['series', 'ostrength', 'aerobic', 'circuit', 'strength2', 'speed', 'fondo']
      }
    };
    const QUALITY = new Set(['hills', 'threshold', 'intervals', 'tempo', 'series', 'speed', 'mock']);
    // Sesiones que se pueden elegir en el diseñador de la semana tipo, por módulo.
    const TYPE_NAMES = {
      rest: 'Descanso', easy: 'Rodaje', long: 'Tirada larga', recovery: 'Regenerativo', hills: 'Cuestas', threshold: 'Umbral',
      intervals: 'Series', tempo: 'Tempo', strength: 'Fuerza', strength2: 'Fuerza suave / excéntrica', technique: 'Técnica y movilidad',
      fartlek: 'Fartlek suave', series: 'Series (1000 m)', speed: 'Velocidad / agilidad', aerobic: 'Rodaje aeróbico',
      circuit: 'Técnica específica', ostrength: 'Fuerza de la oposición', fondo: 'Fondo aeróbico'
    };
    const MODULE_TYPES = {
      trail: ['rest', 'easy', 'long', 'hills', 'threshold', 'recovery', 'fartlek', 'strength', 'strength2', 'technique'],
      road: ['rest', 'easy', 'long', 'intervals', 'tempo', 'recovery', 'fartlek', 'strength', 'strength2', 'technique'],
      opos: ['rest', 'aerobic', 'fondo', 'series', 'speed', 'circuit', 'ostrength', 'strength2', 'fartlek', 'technique']
    };
    // Semana tipo personalizada (7 días, lunes primero) o null si no es válida.
    function validLayout(l, module) {
      if (!Array.isArray(l) || l.length !== 7 || !MODULE_TYPES[module]) return null;
      if (!l.every(t => MODULE_TYPES[module].includes(t))) return null;
      const n = l.filter(t => t !== 'rest').length;
      return n >= 3 && n <= 7 ? l.slice() : null;
    }
    const layoutFor = p => validLayout(p.layout, p.module) || LAYOUTS[p.module][p.days];
    const layoutDays = l => l.filter(t => t !== 'rest').length;

    /* ================= Datos del corredor ================= */
    const DEFAULT_PROFILE = {
      onboarded: false, age: 38, height: 176, weight: 72, hrMax: null, days: 4, zoneMethod: 'hr',
      prs: { k1: '', k5: '', k10: '', k21: '', k42: '' },
      module: 'trail', category: 'gran_ultra', dist: 105, elev: 5800, roadDist: '10k', oposType: 'cnp',
      raceName: '', raceDate: '', layout: null, updatedAt: 0
    };
    // Plan en curso: activo, en pausa, finalizado o ninguno.
    const RUN_STATUS = ['active', 'paused', 'finished', 'none'];
    const defaultRun = () => ({ id: null, planId: null, name: '', status: 'none', startedAt: null, pausedAt: null, finishedAt: null, pauses: [], fresh: false, updatedAt: 0 });
    const defaultData = () => ({
      v: DATA_V, profile: clone(DEFAULT_PROFILE), months: {}, marks: [], library: [], deleted: {}, run: defaultRun(), runs: [], activities: [],
      sleep: { date: null, bad: false }, warned: {}, seen: {}, updatedAt: 0
    });

    function normalizeProfile(p) {
      const d = clone(DEFAULT_PROFILE);
      if (!p || typeof p !== 'object') return d;
      const num = (v, a, b, def) => (Number.isFinite(Number(v)) && Number(v) >= a && Number(v) <= b ? Number(v) : def);
      const out = {
        ...d,
        onboarded: Boolean(p.onboarded),
        age: num(p.age, 14, 85, d.age), height: num(p.height, 140, 215, d.height), weight: num(p.weight, 40, 140, d.weight),
        hrMax: p.hrMax ? num(p.hrMax, 120, 230, null) : null,
        days: LAYOUTS.trail[p.days] ? Number(p.days) : d.days,
        zoneMethod: ['hr', 'talk', 'test'].includes(p.zoneMethod) ? p.zoneMethod : d.zoneMethod,
        module: MODULES[p.module] ? p.module : d.module,
        category: CATS[p.category] ? p.category : d.category,
        dist: num(p.dist, 10, 170, d.dist), elev: num(p.elev, 300, 11000, d.elev),
        roadDist: ROAD[p.roadDist] ? p.roadDist : d.roadDist,
        oposType: OPOS[p.oposType] ? p.oposType : d.oposType,
        raceName: typeof p.raceName === 'string' ? p.raceName.slice(0, 60) : '',
        raceDate: isDateKey(p.raceDate) ? p.raceDate : '',
        layout: null,
        updatedAt: Number(p.updatedAt) || 0
      };
      out.layout = validLayout(p.layout, out.module);
      if (out.layout) out.days = layoutDays(out.layout);
      out.prs = {};
      Object.keys(MARKS).forEach(k => { out.prs[k] = typeof (p.prs || {})[k] === 'string' ? p.prs[k].slice(0, 8) : ''; });
      return out;
    }
    function normalizeSession(s) {
      if (!s || typeof s !== 'object' || !isDateKey(s.date) || typeof s.title !== 'string') return null;
      return {
        id: String(s.id || newId()).slice(0, 40), date: s.date, orig: isDateKey(s.orig) ? s.orig : s.date,
        week: Number(s.week) || 0, type: String(s.type || 'easy'), kind: String(s.kind || 'run'), load: ['high', 'mid', 'low'].includes(s.load) ? s.load : 'low',
        icon: String(s.icon || 'run'), label: String(s.label || ''), title: s.title, dur: String(s.dur || ''), durMin: Number(s.durMin) || 0,
        steps: Array.isArray(s.steps) ? s.steps : null, items: Array.isArray(s.items) ? s.items : null,
        note: typeof s.note === 'string' ? s.note : '', fuel: Array.isArray(s.fuel) ? s.fuel : null,
        done: Boolean(s.done), doneAt: s.doneAt || null, late: Boolean(s.late),
        feel: [1, 2, 3, 4, 5].includes(s.feel) ? s.feel : null, feelAt: s.feelAt || null, feelLate: Boolean(s.feelLate),
        act: typeof s.act === 'string' ? s.act.slice(0, 40) : null, doneBy: s.doneBy === 'act' ? 'act' : null,
        mt: Number(s.mt) || 0
      };
    }
    function normalizeMonth(m, key) {
      if (!m || typeof m !== 'object') return null;
      return {
        key, createdAt: Number(m.createdAt) || 0, from: isDateKey(m.from) ? m.from : `${key}-01`,
        phase: PHASES[m.phase] ? m.phase : 'start', step: clamp(Number(m.step) || 0, 0, 6), factor: Number(m.factor) || 1,
        module: MODULES[m.module] ? m.module : 'trail', goal: String(m.goal || ''), days: Number(m.days) || 4,
        sessions: (Array.isArray(m.sessions) ? m.sessions : []).map(normalizeSession).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date)),
        closed: Boolean(m.closed), closedAt: m.closedAt || null, evaluation: m.evaluation || null, basedOn: m.basedOn || null,
        redoneAt: m.redoneAt || null, planName: typeof m.planName === 'string' ? m.planName.slice(0, 60) : ''
      };
    }
    function normalizeRun(r, profile, library, months) {
      const d = defaultRun();
      if (!r || typeof r !== 'object') {
        // Datos de antes de existir «plan en curso»: si ya había plan, está activo.
        if (!profile.onboarded) return d;
        const pl = library.find(p => p.id === raw_seen_active && p.module === profile.module && p.days === profile.days);
        const firsts = Object.values(months).map(m => m.from).sort();
        return { ...d, id: 'run-inicial', planId: pl ? pl.id : null, name: pl ? pl.name : '', status: 'active', startedAt: firsts[0] || null };
      }
      const dk = v => (isDateKey(v) ? v : null);
      return {
        id: typeof r.id === 'string' ? r.id.slice(0, 40) : 'run-inicial', planId: typeof r.planId === 'string' ? r.planId.slice(0, 40) : null,
        name: typeof r.name === 'string' ? r.name.slice(0, 60) : '', status: RUN_STATUS.includes(r.status) ? r.status : 'none',
        startedAt: dk(r.startedAt), pausedAt: dk(r.pausedAt), finishedAt: dk(r.finishedAt),
        pauses: (Array.isArray(r.pauses) ? r.pauses : []).filter(x => x && dk(x.from) && dk(x.to)).map(x => ({ from: x.from, to: x.to })).slice(-50),
        fresh: Boolean(r.fresh), updatedAt: Number(r.updatedAt) || 0
      };
    }
    let raw_seen_active = null;
    function normalizeData(raw) {
      const d = defaultData();
      if (!raw || typeof raw !== 'object') return d;
      if (!raw.v || raw.v < 3) return fromLegacy(raw);
      d.profile = normalizeProfile(raw.profile);
      Object.keys(raw.months || {}).forEach(k => {
        if (/^\d{4}-\d{2}$/.test(k)) { const m = normalizeMonth(raw.months[k], k); if (m) d.months[k] = m; }
      });
      d.marks = (Array.isArray(raw.marks) ? raw.marks : []).filter(m => m && MARKS[m.key] && isDateKey(m.date) && parseTimeToSec(m.time) > 0)
        .map(m => ({ id: String(m.id || newId()), key: m.key, date: m.date, time: String(m.time), sec: parseTimeToSec(m.time) }));
      d.library = (Array.isArray(raw.library) ? raw.library : []).map(sanitizePlan).filter(Boolean);
      d.deleted = {};
      // Las marcas de borrado se guardan 120 días (bastan para mezclar dispositivos).
      const old = Date.now() - 120 * 864e5;
      Object.entries(raw.deleted && typeof raw.deleted === 'object' ? raw.deleted : {}).forEach(([k, v]) => { if (Number(v) > old) d.deleted[k] = Number(v); });
      raw_seen_active = raw.seen && typeof raw.seen.activePlan === 'string' ? raw.seen.activePlan : null;
      d.run = normalizeRun(raw.run, d.profile, d.library, d.months);
      d.activities = (Array.isArray(raw.activities) ? raw.activities : []).map(normalizeActivity).filter(Boolean)
        .filter(a => !d.deleted[a.id]).sort((a, b) => a.start.localeCompare(b.start)).slice(-1500);
      d.runs = (Array.isArray(raw.runs) ? raw.runs : []).filter(x => x && typeof x === 'object' && isDateKey(x.from || '') && isDateKey(x.to || ''))
        .map(x => ({ id: String(x.id || newId()).slice(0, 40), planId: typeof x.planId === 'string' ? x.planId : null, name: String(x.name || '').slice(0, 60),
          from: x.from, to: x.to, reason: x.reason === 'replaced' ? 'replaced' : 'finished', done: Number(x.done) || 0, due: Number(x.due) || 0,
          compliance: x.compliance == null ? null : Number(x.compliance), pausedDays: Number(x.pausedDays) || 0 })).slice(-100);
      d.sleep = raw.sleep && typeof raw.sleep === 'object' ? { date: raw.sleep.date || null, bad: Boolean(raw.sleep.bad) } : d.sleep;
      d.warned = raw.warned && typeof raw.warned === 'object' ? raw.warned : {};
      d.seen = raw.seen && typeof raw.seen === 'object' ? raw.seen : {};
      d.updatedAt = Number(raw.updatedAt) || 0;
      return d;
    }
    // Datos de la versión anterior (solo localStorage, sin meses).
    function fromLegacy(old) {
      const d = defaultData();
      d.profile = normalizeProfile({ ...old, module: 'trail', prs: { ...(old.prs || {}) }, updatedAt: Date.now() });
      d.library = (Array.isArray(old.library) ? old.library : []).map(p => sanitizePlan({ ...p, module: 'trail' })).filter(Boolean);
      Object.entries(d.profile.prs).forEach(([k, t]) => {
        if (parseTimeToSec(t) > 0) d.marks.push({ id: newId(), key: k, date: todayKey(), time: t, sec: parseTimeToSec(t) });
      });
      d.run = normalizeRun(null, d.profile, d.library, d.months);
      return d;
    }

    /* ================= Nivel, zonas y ritmos ================= */
    const PR_REF = { k1: 4 * 60, k5: 23 * 60, k10: 48 * 60, k21: 108 * 60, k42: 228 * 60 };
    function computeLevelIndex(p = D.profile) {
      const scores = Object.entries(PR_REF).map(([k, ref]) => {
        const sec = parseTimeToSec(p.prs[k]);
        return sec > 0 ? clamp(ref / sec, 0.7, 1.35) : null;
      }).filter(v => v !== null);
      return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 1.0;
    }
    const levelKey = idx => (idx >= 1.16 ? 'alto' : idx >= 0.98 ? 'intermedio' : 'base');
    const categoryForDist = d => (d >= 80 ? 'gran_ultra' : d >= 50 ? 'ultra' : d >= 32 ? 'medio' : 'corto');
    const estimatedHrMax = (p = D.profile) => Math.round(208 - 0.7 * p.age); // Tanaka
    const hrMax = (p = D.profile) => p.hrMax || estimatedHrMax(p);
    function hrZones(p = D.profile) {
      const b = ZONE_BOUNDS.map(x => Math.round(hrMax(p) * x));
      return { Z1: `${b[0]}–${b[1]}`, Z2: `${b[1] + 1}–${b[2]}`, Z3: `${b[2] + 1}–${b[3]}`, Z4: `${b[3] + 1}–${b[4]}`, Z5: `${b[4] + 1}+` };
    }
    // 10K equivalente (Riegel) a partir de la mejor marca registrada.
    function pace10k(p = D.profile) {
      const t = Object.entries(MARKS).map(([k, m]) => {
        const sec = parseTimeToSec(p.prs[k]);
        return sec > 0 ? sec * Math.pow(10 / m.km, 1.06) : null;
      }).filter(Boolean);
      return t.length ? Math.min(...t) / 10 : null;
    }
    function zonePaces(p = D.profile) {
      const t = pace10k(p);
      if (!t) return null;
      const r = (a, b) => `${fmtPace(t * a)}–${fmtPace(t * b)}`;
      return { Z1: `> ${fmtPace(t * 1.30)}`, Z2: r(1.15, 1.30), Z3: r(1.06, 1.15), Z4: r(0.98, 1.06), Z5: `< ${fmtPace(t * 0.98)}` };
    }
    function zonePill(z) {
      const info = ZONES[z], p = D.profile;
      const hr = hrZones()[z] + ' lpm';
      const detail = p.zoneMethod === 'hr' ? hr : p.zoneMethod === 'talk' ? `${info.short} · RPE ${info.rpe}` : `${info.short} · ≈${hr}`;
      return `<span class="zp zc${info.n}">${z}<small>${esc(detail)}</small></span>`;
    }
    const fmt = txt => esc(txt).replace(/\{(Z[1-5])\}/g, (_, z) => zonePill(z));

    function goalLabel(p = D.profile) {
      if (p.module === 'road') return `Asfalto · ${ROAD[p.roadDist].name}`;
      if (p.module === 'opos') return `Oposición · ${OPOS[p.oposType].short}`;
      return `${CATS[p.category].name} · ${p.dist} km`;
    }

    /* ================= Sesiones ================= */
    const hm = min => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ' ' + pad(min % 60) + '′' : ''}` : `${min}′`);
    function ctxFor(p, f = 1, w = 1, reload = false) {
      const lv = levelKey(computeLevelIndex(p));
      const cat = CATS[p.category];
      const bmi = p.weight / Math.pow(p.height / 100, 2);
      const ratio = p.elev / p.dist;
      return {
        p, lv, f, w, q: f * w, reload, cat, ratio,
        longDplus: clamp(Math.round((p.elev * 0.35) / 50) * 50, 200, 2500),
        vertical: ratio >= 50 ? 'Carrera muy vertical: entrena marcha potente con bastones en las subidas largas.'
          : ratio >= 30 ? 'Desnivel medio-alto: en pendientes de más del 12–15 % alterna carrera y marcha potente.'
          : 'Perfil corredor: intenta mantener la carrera en los repechos cortos.',
        impact: (bmi >= 27 || p.weight >= 85) ? 'Ajuste por peso: prioriza superficie blanda y baja con control.'
          : 'Controla el impacto y mantén una cadencia estable.',
        pace: pace10k(p)
      };
    }
    const lvPick = (c, alto, inter, base) => ({ alto, intermedio: inter, base }[c.lv]);
    const paceHint = (c, factor) => (c.pace ? ` (≈${fmtPace(c.pace * factor)}/km)` : '');

    function makeSession(type, c) {
      const q = c.q, p = c.p, sets = c.reload ? 2 : 3;
      switch (type) {
        case 'hills': {
          const n = clamp(Math.round(lvPick(c, 12, 10, 8) * q), 5, 16);
          return { type, kind: 'hard', load: 'high', icon: 'bolt', label: 'Calidad', title: `${n}×1′ cuestas`, durMin: 25 + n * 3,
            steps: [['Calentamiento', "15′ en {Z2}"], ['Bloque principal', `${n}×1′ subida progresiva en {Z5}`, true], ['Recuperación', "2′ bajando al trote en {Z1}"], ['Vuelta a la calma', "10′ en {Z1}"]],
            note: c.impact };
        }
        case 'threshold': {
          const n = clamp(Math.round(lvPick(c, 6, 5, 4) * q), 3, 8);
          return { type, kind: 'hard', load: 'high', icon: 'bolt', label: 'Calidad', title: `${n}×4′ umbral`, durMin: 25 + n * 6,
            steps: [['Calentamiento', "15′ en {Z2}"], ['Bloque principal', `${n}×4′ en {Z4}`, true], ['Recuperación', "2′ entre series en {Z1}"], ['Vuelta a la calma', "10′ en {Z1}"]],
            note: 'Controla el último minuto de cada bloque para no fundirte.' };
        }
        case 'intervals': {
          const short = p.roadDist === '5k' || p.roadDist === '10k';
          const n = clamp(Math.round(lvPick(c, 7, 6, 5) * q), 4, 10);
          const rep = short ? '800 m' : '1000 m';
          return { type, kind: 'hard', load: 'high', icon: 'bolt', label: 'Calidad', title: `${n}×${rep}`, durMin: 25 + n * 6,
            steps: [['Calentamiento', "15′ en {Z2} + 4 rectas progresivas"], ['Bloque principal', `${n}×${rep} en ${short ? '{Z4}–{Z5}' : '{Z4}'}${paceHint(c, short ? 0.96 : 1.0)}`, true],
              ['Recuperación', "2′ al trote en {Z1}"], ['Vuelta a la calma', "10′ en {Z1}"]],
            note: 'Todas las series al mismo ritmo: la última igual que la primera.' };
        }
        case 'tempo': {
          const long = p.roadDist === '21k' || p.roadDist === '42k';
          const main = clamp(round5((long ? 30 : 20) * q), 15, long ? 60 : 35);
          return { type, kind: 'hard', load: 'high', icon: 'bolt', label: 'Calidad', title: `${main}′ ${long ? 'a ritmo de carrera' : 'de tempo'}`, durMin: 25 + main,
            steps: [['Calentamiento', "15′ en {Z2}"], ['Bloque principal', `${main}′ continuos en ${long ? '{Z3}' : '{Z3}–{Z4}'}${paceHint(c, long ? (p.roadDist === '42k' ? 1.12 : 1.05) : 1.03)}`, true], ['Vuelta a la calma', "10′ en {Z1}"]],
            note: 'Ritmo sostenido y cómodo-duro: debes poder decir frases cortas.' };
        }
        case 'easy': {
          const main = clamp(round5(50 * q), 25, 80);
          return { type, kind: 'run', load: 'low', icon: 'run', label: 'Aeróbico', title: 'Rodaje continuo', durMin: main + 18,
            steps: [['Calentamiento', "10′ en {Z1}"], ['Bloque principal', `${main}′ continuos en {Z2}${paceHint(c, 1.22)}`, true], ['Vuelta a la calma', "8′ en {Z1}"]],
            note: 'Si no puedes hablar en frases completas, baja a Z1.' };
        }
        case 'long': {
          if (p.module === 'road') {
            const min = clamp(round5(ROAD[p.roadDist].longMin * q), 45, 170);
            const finish = !c.reload && (p.roadDist === '21k' || p.roadDist === '42k') && c.w >= 1 ? clamp(round5(min * 0.2), 10, 30) : 0;
            return { type, kind: 'long', load: 'high', icon: 'run', label: 'Tirada larga', title: 'Tirada larga', durMin: min,
              steps: [['Calentamiento', "10′ en {Z1}"], ['Bloque principal', `${hm(min - 10 - finish)} en {Z2}`, true],
                ...(finish ? [['Final', `${finish}′ en {Z3} a ritmo objetivo`]] : []), ['Avituallamiento', 'Agua cada 20–25′; gel a partir de 75′']],
              note: 'Llano o con poco desnivel; zapatilla de carrera.' };
          }
          if (p.module === 'opos') return makeSession('fondo', c);
          const min = clamp(round5(c.cat.longMin * q), 60, 390);
          const dplus = clamp(Math.round((c.longDplus * q) / 50) * 50, 150, 2800);
          return { type, kind: 'long', load: 'high', icon: 'mountain', label: 'Tirada larga', title: 'Tirada larga de montaña', durMin: min,
            steps: [['Calentamiento', "15′ en {Z1}"], ['Bloque principal', c.reload ? `${hm(min - 15)} solo en {Z1}–{Z2}` : `${hm(min - 15)} en {Z2} con repechos en {Z3}`, true],
              ['Desnivel objetivo', `≈ ${dplus} m D+`], ['Avituallamiento', "Cada 35–45′: líquidos e hidratos"]],
            note: c.reload ? 'Mes de reenganche: tiempo en pie, sin apretar en las subidas.' : c.vertical };
        }
        case 'recovery': {
          const main = clamp(round5(35 * Math.min(q, 1.1)), 25, 45);
          return { type, kind: 'run', load: 'low', icon: 'leaf', label: 'Regenerativo', title: 'Descarga regenerativa', durMin: main + 10,
            steps: [['Movilidad', "5′ suave"], ['Bloque principal', `${main}′ en {Z1}`, true], ['Final', "5′ de estiramientos suaves"]],
            note: 'Solo si te sientes fresco; si no, descanso total.' };
        }
        case 'fondo': {
          const main = clamp(round5(45 * q), 25, 70);
          return { type, kind: 'run', load: 'mid', icon: 'run', label: 'Fondo', title: 'Fondo aeróbico', durMin: main + 10,
            steps: [['Calentamiento', "5′ en {Z1}"], ['Bloque principal', `${main}′ continuos en {Z2}`, true], ['Final', "5′ en {Z1} + movilidad"]],
            note: 'La base aeróbica sostiene la prueba de resistencia: no la conviertas en una serie.' };
        }
        case 'aerobic': {
          const main = clamp(round5(35 * q), 20, 55);
          return { type, kind: 'run', load: 'low', icon: 'run', label: 'Aeróbico', title: 'Rodaje aeróbico', durMin: main + 10,
            steps: [['Calentamiento', "5′ en {Z1}"], ['Bloque principal', `${main}′ en {Z2}`, true], ['Técnica', '4×20″ de skipping y talones + 4 rectas de 80 m']],
            note: 'Rodaje suave: es lo que te deja recuperar para las sesiones fuertes.' };
        }
        case 'series': {
          const n = clamp(Math.round(lvPick(c, 8, 6, 6) * q), 4, 10);
          const rep = c.lv === 'base' ? '300 m' : '400 m';
          return { type, kind: 'hard', load: 'high', icon: 'bolt', label: 'Calidad', title: `${n}×${rep} (prueba de 1000 m)`, durMin: 25 + n * 3,
            steps: [['Calentamiento', "15′ en {Z2} + movilidad y 3 rectas"], ['Bloque principal', `${n}×${rep} en {Z5} a ritmo de tu objetivo de 1000 m`, true],
              ['Recuperación', "1′30″ andando o al trote en {Z1}"], ['Vuelta a la calma', "10′ en {Z1}"]],
            note: 'Apunta el tiempo de cada serie: deben salir parejas.' };
        }
        case 'speed': {
          const n = clamp(Math.round(lvPick(c, 8, 7, 6) * q), 4, 10);
          if (p.oposType === 'cnp') return { type, kind: 'hard', load: 'high', icon: 'bolt', label: 'Calidad', title: `Circuito de agilidad ×${clamp(Math.round(n / 2), 3, 5)}`, durMin: 50,
            steps: [['Calentamiento', "15′ en {Z2} + movilidad de cadera y tobillo"], ['Técnica', 'Salida, giro en picas y paso de valla/colchoneta por partes'],
              ['Bloque principal', `${clamp(Math.round(n / 2), 3, 5)} circuitos completos al 90 %, 3′ de pausa`, true], ['Vuelta a la calma', "10′ en {Z1}"]],
            note: 'Calidad antes que cantidad: si fallas la técnica, para y descansa.' };
          return { type, kind: 'hard', load: 'high', icon: 'bolt', label: 'Calidad', title: `${n}×${p.oposType === 'bomberos' ? '60' : '50'} m velocidad`, durMin: 45,
            steps: [['Calentamiento', "15′ en {Z2} + técnica de carrera"], ['Bloque principal', `${n}×${p.oposType === 'bomberos' ? '60' : '50'} m al 95 % desde salida de pie`, true],
              ['Recuperación', '2′–3′ completa andando'], ['Final', '3×80 m progresivos y 10′ en {Z1}']],
            note: 'Recuperación completa entre series: la velocidad no se entrena cansado.' };
        }
        case 'mock':
          return { type, kind: 'hard', load: 'high', icon: 'flag', label: 'Simulacro', title: 'Simulacro de las pruebas', durMin: 75,
            steps: [['Calentamiento', "20′ como el día del examen"], ['Bloque principal', 'Todas las pruebas en el orden de tu convocatoria, con las pausas reales', true], ['Vuelta a la calma', "10′ en {Z1}"]],
            note: 'Anota cada resultado: te dice qué prueba priorizar el mes que viene. Las bases cambian según convocatoria.' };
        case 'circuit': {
          if (p.oposType === 'bomberos') return { type, kind: 'strength', load: 'mid', icon: 'activity', label: 'Técnica', title: 'Natación técnica', durMin: 45,
            items: [['Calentamiento', '200 m suaves'], ['Técnica de crol', '8×25 m'], ['Series', `${clamp(Math.round(6 * q), 4, 8)}×50 m al 85 %, 1′ de pausa`], ['Salida y viraje', '6 repeticiones']] };
          if (p.oposType === 'local') return { type, kind: 'strength', load: 'mid', icon: 'activity', label: 'Técnica', title: 'Técnica de salto y carrera', durMin: 45,
            items: [['Skipping y talones', '4×20 m'], ['Salto horizontal (técnica)', `${sets + 2}×3`], ['Multisaltos', '4×5'], ['Rectas progresivas', '4×80 m']] };
          return { type, kind: 'strength', load: 'mid', icon: 'activity', label: 'Técnica', title: 'Técnica del circuito de agilidad', durMin: 40,
            items: [['Giros y cambios de dirección', '6 repeticiones por lado'], ['Paso de valla', '8 repeticiones'], ['Voltereta / colchoneta', '6 repeticiones'], ['Tramos del circuito al 70 %', '4 repeticiones']] };
        }
        case 'ostrength': {
          const s = c.reload ? 3 : 5;
          const items = p.oposType === 'bomberos'
            ? [['Press banca (técnica, peso de la prueba)', `${s}×5`], ['Dominadas', `${s} series al 70 % de tu máximo`], ['Trepa o remo con toalla', `${sets + 1}×6`], ['Peso muerto rumano', `${sets}×6`]]
            : p.oposType === 'local'
              ? [['Dominadas o flexiones (según bases)', `${s} series al 70 % de tu máximo`], ['Sentadilla con salto', `${sets}×8`], ['Abdominales', `${sets}×20`], ['Plancha', `${sets}×40″`]]
              : [['Dominadas (o suspensión en barra)', `${s} series al 70 % de tu máximo`], ['Remo invertido', `${sets}×10`], ['Saltos al cajón', `${sets}×6`], ['Plancha lateral', `${sets}×30″`]];
          return { type, kind: 'strength', load: 'mid', icon: 'dumbbell', label: 'Fuerza', title: 'Fuerza específica de la oposición', durMin: 50, items };
        }
        case 'strength':
          return { type, kind: 'strength', load: 'mid', icon: 'dumbbell', label: 'Fuerza', title: 'Tren inferior y core', durMin: 50,
            items: [['Sentadilla búlgara', `${sets}×8 / pierna`], ['Peso muerto rumano', `${sets}×8`], ['Step-up alto', `${sets}×10`], ['Plancha lateral + antirrotación', `${sets}×35″`]] };
        case 'strength2':
          return { type, kind: 'strength', load: 'low', icon: 'dumbbell', label: 'Fuerza', title: 'Excéntrica y movilidad', durMin: 45,
            items: [['Descenso controlado en cajón', `${sets}×6`], ['Gemelo excéntrico', `${sets}×12`], ['Tibial anterior', `${sets}×15`], ['Movilidad de tobillo y cadera', '10′']] };
        case 'technique':
          return { type, kind: 'strength', load: 'low', icon: 'leaf', label: 'Técnica', title: 'Técnica y movilidad', durMin: 45,
            steps: [['Calentamiento', "10′ en {Z1}"], ['Bloque principal', p.module === 'trail' ? "15′ de técnica de bajada y pasos cortos en {Z1}–{Z2}" : "4×20″ skipping, talones y zancada + 4 rectas suaves", true], ['Final', "10′ en {Z2} + 10′ de movilidad"]],
            note: 'Sesión de reenganche: sin cronómetro.' };
        case 'fartlek':
          return { type, kind: 'run', load: 'mid', icon: 'run', label: 'Reenganche', title: 'Fartlek suave por sensaciones', durMin: 45,
            steps: [['Calentamiento', "15′ en {Z1}–{Z2}"], ['Bloque principal', "6×1′ en {Z3} con 2′ en {Z1}", true], ['Vuelta a la calma', "10′ en {Z1}"]],
            note: 'Sustituye a las series este mes: activar sin acumular fatiga.' };
        case 'activation':
          return { type, kind: 'run', load: 'low', icon: 'run', label: 'Activación', title: 'Activación precompetición', durMin: 35,
            steps: [['Calentamiento', "15′ en {Z1}–{Z2}"], ['Bloque principal', "4×20″ progresivos hasta {Z4}, 1′ de pausa", true], ['Vuelta a la calma', "10′ en {Z1}"]],
            note: 'Semana de la carrera: menos volumen, mantener chispa.' };
        case 'steptest':
          return { type, kind: 'run', load: 'mid', icon: 'timer', label: 'Test', title: 'Test escalonado (calibración)', durMin: 40,
            steps: [['Calentamiento', "10′ muy suave en {Z1}"], ['Bloque principal', '5 bloques de 3′ subiendo un punto de esfuerzo cada bloque: habla fluida → frases → frases cortas → palabras → sin hablar', true],
              ['Anota', 'La FC del final de cada bloque y en cuál dejas de poder decir frases: ese es tu umbral (Z4)'], ['Vuelta a la calma', "10′ en {Z1}"]],
            note: 'No es un 5 km a tope: para si notas que no controlas el esfuerzo.' };
        case 'race':
          return { type, kind: 'race', load: 'high', icon: 'flag', label: 'Carrera', title: p.raceName ? `Día de carrera: ${p.raceName}` : 'Día de carrera / examen', durMin: 0,
            steps: [['Calentamiento', "10′–15′ en {Z1} + 3 rectas (en ultras basta andar y movilidad)"], ['Salida', 'Los primeros kilómetros más lentos de lo que te pide el cuerpo', true], ['Gestión', 'Sube por FC/RPE, no por ritmo; come y bebe desde el principio']],
            note: 'Nada nuevo el día de la carrera: ni zapatillas, ni geles, ni desayuno.' };
        default:
          return { type: 'rest', kind: 'rest', load: 'low', icon: 'bed', label: 'Descanso', title: 'Descanso', durMin: 0 };
      }
    }

    // Recomendación de comida ~1 h antes para entrenar la tolerancia digestiva.
    function fuelFor(s, c) {
      const kg = c.p.weight;
      if (s.type === 'race') return [
        `Desayuno 2,5–3 h antes: ≈${Math.round(kg * 1.5)} g de hidratos (pan blanco con miel o mermelada, plátano, café si lo tomas siempre).`,
        '1 h antes: lo mismo que has ensayado en las tiradas (plátano o barrita) + 300 ml de agua.',
        c.p.module === 'trail' && c.p.dist >= 42 ? 'Durante: 60–90 g de hidratos por hora y 400–800 ml de líquido con sales.' : 'Durante (si pasa de 60′): 30–60 g de hidratos por hora y agua a sorbos.'
      ];
      if (s.kind === 'long' || s.type === 'fondo' && s.durMin >= 60 || s.durMin >= 80) {
        const during = c.p.module === 'trail' && c.p.dist >= 42 ? '60–90 g' : '30–60 g';
        return [
          `≈1 h antes (≈${clamp(Math.round(kg), 50, 80)} g de hidratos): tostada grande de pan blanco con miel o mermelada + medio plátano + 400 ml de agua. Ensaya aquí tu desayuno de carrera.`,
          `Durante: a partir de los 60′, ${during} de hidratos por hora (gel, dátiles, membrillo) y bebe a sorbos; con calor, añade sales.`
        ];
      }
      if (QUALITY.has(s.type) || s.type === 'steptest') return [
        `≈1 h antes (≈${clamp(Math.round(kg * 0.5), 30, 45)} g de hidratos): 1 plátano maduro, o 2 biscotes con mermelada, o un yogur con miel. Poca grasa y poca fibra, y 300 ml de agua.`
      ];
      return null;
    }

    /* ================= Mes congelado ================= */
    const stepFactor = step => 1 + 0.06 * clamp(step, 0, 6);
    const startStep = p => ({ base: 0, intermedio: 1, alto: 2 }[levelKey(computeLevelIndex(p))]);
    // Microciclo del mes: progresión suave y semana 4 de descarga.
    function weekMult(wi, phase) {
      const m = phase === 'reload' ? [0.95, 1, 1, 0.9, 0.95, 0.95] : [1, 1.05, 1.1, 0.8, 0.95, 0.95];
      return m[clamp(wi, 0, 5)];
    }
    const lastDayKey = mk => `${mk}-${pad(daysInMonth(mk))}`;

    function planTypeFor(dateKey, p, phase, firstWd, mk, hardIdx) {
      const wd = weekdayIdx(dateKey);
      let type = layoutFor(p)[wd];
      if (isDateKey(p.raceDate)) {
        const until = diffDays(dateKey, p.raceDate);
        if (until === 0) return 'race';
        if (until > 0 && until <= 6) { if (type === 'long' || type === 'fondo') type = 'easy'; else if (QUALITY.has(type)) type = 'activation'; }
        else if (until < 0 && until >= -3) return until === -1 || type === 'rest' ? 'rest' : 'recovery';
      }
      if (type === 'rest') return type;
      if (phase === 'reload' && QUALITY.has(type)) return hardIdx % 2 === 0 ? 'fartlek' : 'technique';
      return type;
    }

    function generateSessions(mk, p, phase, step, fromKey) {
      const f = stepFactor(step) * (phase === 'reload' ? 0.75 : 1);
      const firstWd = weekdayIdx(`${mk}-01`);
      const out = [];
      let hardIdx = 0;
      const weeks = Math.ceil((firstWd + daysInMonth(mk)) / 7);
      for (let d = 1; d <= daysInMonth(mk); d++) {
        const k = `${mk}-${pad(d)}`;
        if (fromKey && k < fromKey) continue;
        const wi = Math.floor((firstWd + d - 1) / 7);
        let type = planTypeFor(k, p, phase, firstWd, mk, hardIdx);
        if (QUALITY.has(layoutFor(p)[weekdayIdx(k)])) hardIdx++;
        if (type === 'rest') continue;
        // Simulacro de oposición en la 3.ª semana de los meses normales.
        if (p.module === 'opos' && type === 'speed' && wi === 2 && weeks >= 4 && (phase === 'build' || phase === 'consolidate')) type = 'mock';
        const c = ctxFor(p, f, weekMult(wi, phase), phase === 'reload');
        const s = makeSession(type, c);
        s.dur = s.type === 'race' ? '' : s.kind === 'strength' ? `${s.durMin}′` : `≈ ${hm(s.durMin)}`;
        s.fuel = fuelFor(s, c);
        out.push({ id: newId(), date: k, orig: k, week: wi, ...s, done: false, doneAt: null, late: false, feel: null, feelAt: null, feelLate: false, mt: Date.now() });
      }
      return out;
    }

    // Con «test escalonado», el primer entreno del primer mes es el test.
    function addStepTest(sessions, prog) {
      const p = D.profile;
      if (prog.phase !== 'start' || p.zoneMethod !== 'test' || !sessions.length || prog.noTest) return;
      const first = sessions.find(s => s.kind !== 'strength') || sessions[0];
      const c = ctxFor(p);
      Object.assign(first, makeSession('steptest', c), { dur: '≈ 40′' });
      first.fuel = fuelFor(first, c);
    }
    function createMonth(mk, prog, fromKey) {
      const p = D.profile, run = D.run;
      if (run && run.startedAt && monthOf(run.startedAt) === mk && run.startedAt > (fromKey || `${mk}-01`)) fromKey = run.startedAt;
      if (run && run.startedAt && mk >= monthOf(run.startedAt)) run.fresh = false;
      const sessions = generateSessions(mk, p, prog.phase, prog.step, fromKey);
      addStepTest(sessions, prog);
      D.months[mk] = {
        key: mk, createdAt: Date.now(), from: fromKey || `${mk}-01`, phase: prog.phase, step: prog.step,
        factor: +(stepFactor(prog.step) * (prog.phase === 'reload' ? 0.75 : 1)).toFixed(2),
        module: p.module, goal: goalLabel(p), days: p.days, sessions,
        closed: false, closedAt: null, evaluation: null, basedOn: prog.basedOn || null, redoneAt: null, planName: runName()
      };
      logEvent('month_new', { month: mk, phase: prog.phase, sessions: sessions.length });
      return D.months[mk];
    }

    // Rehace solo lo pendiente desde mañana, con la misma fase y nivel.
    function redoFromTomorrow(mk) {
      const m = D.months[mk];
      if (!m) return 0;
      const from = addDays(todayKey(), 1);
      const fresh = generateSessions(mk, D.profile, m.phase, m.step, from > `${mk}-01` ? from : `${mk}-01`);
      const keep = m.sessions.filter(s => s.date < from || s.done);
      m.sessions.forEach(s => { if (!keep.includes(s)) D.deleted[s.id] = Date.now(); });
      const taken = new Set(keep.map(s => s.date));
      m.sessions = [...keep, ...fresh.filter(s => !taken.has(s.date))].sort((a, b) => a.date.localeCompare(b.date));
      m.module = D.profile.module; m.goal = goalLabel(); m.days = D.profile.days; m.redoneAt = Date.now();
      logEvent('plan_redo', { month: mk });
      return fresh.length;
    }

    /* ================= Evaluación del mes ================= */
    // Vencidas: las anteriores a upTo; la del propio día solo cuenta si ya está hecha.
    function monthStats(m, upTo = todayKey()) {
      const due = m.sessions.filter(s => s.date < upTo || (s.date === upTo && s.done));
      const done = m.sessions.filter(s => s.done);
      const feels = [...m.sessions].filter(s => s.feel).sort((a, b) => a.date.localeCompare(b.date));
      let streak = 0, maxStreak = 0;
      feels.forEach(s => { streak = s.feel <= 2 ? streak + 1 : 0; maxStreak = Math.max(maxStreak, streak); });
      const neg = feels.filter(s => s.feel <= 2).length;
      return {
        total: m.sessions.length, due: due.length, done: done.length,
        doneOnTime: done.filter(s => !s.late).length, late: done.filter(s => s.late).length,
        compliance: due.length ? Math.min(1, done.length / due.length) : null,
        feels: feels.length, avgFeel: feels.length ? feels.reduce((a, s) => a + s.feel, 0) / feels.length : null,
        neg, negShare: feels.length ? neg / feels.length : 0, negStreak: maxStreak,
        missed: due.filter(s => !s.done && s.date < upTo).length
      };
    }
    const feelWord = v => (v == null ? '—' : FEEL[clamp(Math.round(v), 1, 5)]);
    const dec1 = v => v.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

    function decide(st) {
      const r = [];
      const c = st.compliance;
      if (st.due === 0) {
        r.push('El mes empezó demasiado tarde para evaluarlo: se mantiene el mismo nivel.');
        return { decision: 'consolidate', reasons: r };
      }
      r.push(st.done === 0
        ? `No hay ninguna sesión marcada como hecha: cuenta como 0 % de ${st.due}, sin bloquear el avance.`
        : `Has completado ${st.done} de ${st.due} sesiones (${pct(c)}).${st.late ? ` ${st.late} se marcaron más tarde.` : ''}`);
      if (st.feels) r.push(`Sensación media: ${feelWord(st.avgFeel)} (${dec1(st.avgFeel)} de 5); ${st.neg} de ${st.feels} con Mal o Muy mal.`);
      const badStreak = st.negStreak >= 3 || (st.feels >= 3 && st.negShare >= 0.5);
      if (badStreak) r.push(st.negStreak >= 3 ? `Racha de ${st.negStreak} sesiones seguidas con sensación Mal o Muy mal.` : 'La mitad o más de las sesiones fueron con malas sensaciones.');
      if (c < 0.45 || st.done === 0 || badStreak) {
        r.push('Nunca se compensa lo perdido: mes de reenganche con un 25 % menos de volumen, sesiones más cortas, más base en Z1–Z2 y técnica en lugar de series.');
        return { decision: 'reload', reasons: r };
      }
      if (c >= 0.78 && st.negShare <= 0.25) {
        r.push('Buen cumplimiento sin exceso de malas sensaciones: subimos un escalón (≈ +6 % de volumen), sin saltos bruscos.');
        return { decision: 'build', reasons: r };
      }
      r.push(c >= 0.78
        ? 'Has cumplido, pero con demasiadas malas sensaciones: repetimos el mismo nivel sin añadir carga.'
        : 'Cumplimiento medio: consolidamos el mismo nivel del mes, sin añadir carga extra.');
      return { decision: 'consolidate', reasons: r };
    }

    function closeMonth(m, upTo) {
      const st = monthStats(m, upTo);
      const { decision, reasons } = decide(st);
      m.closed = true; m.closedAt = new Date().toISOString();
      m.evaluation = { ...st, decision, reasons, upTo };
      logEvent('month_close', { month: m.key, compliance: st.compliance == null ? null : Math.round(st.compliance * 100), decision });
    }
    function nextProg(m, gap) {
      const ev = m.evaluation;
      const stats = { compliance: ev.compliance, done: ev.done, due: ev.due, avgFeel: ev.avgFeel, late: ev.late };
      if (D.run.fresh) return { phase: 'start', step: startStep(D.profile), basedOn: { key: m.key, decision: 'start', title: `Inicio de «${runName()}»`, reasons: [`Empieza el plan «${runName()}»: fase de inicio según tu nivel por marcas y tus días disponibles.`], stats: null } };
      if (m.phase === 'start' && D.run.startedAt && diffDays(D.run.startedAt, ev.upTo) < 10 && ev.decision !== 'reload')
        return { phase: 'start', step: m.step, basedOn: { key: m.key, decision: 'start', reasons: ['El plan empezó hace pocos días: se mantiene la fase de inicio un mes más antes de evaluar.'], stats } };
      let phase = ev.decision, step = m.step;
      const reasons = [...ev.reasons];
      if (gap > 0) {
        phase = 'reload';
        reasons.push(`Además, ${gap === 1 ? 'hubo un mes' : `hubo ${gap} meses`} sin plan activo: volvemos con calma.`);
      }
      if (phase === 'build') step = Math.min(6, step + 1);
      if (phase === 'reload') step = Math.max(0, step - 1);
      if (m.module !== D.profile.module) { step = startStep(D.profile); reasons.push(`Cambio a ${MODULES[D.profile.module]}: se parte de tu nivel inicial en este módulo.`); }
      return { phase, step, basedOn: { key: m.key, decision: phase, reasons, stats } };
    }

    // Se llama al abrir la app: crea el mes en curso o cierra el que vence.
    function ensureMonths() {
      if (!D.profile.onboarded || D.run.status !== 'active') return false;
      const T = todayKey(), K = monthOf(T);
      if (D.run.startedAt && monthOf(D.run.startedAt) > K) return false; // el plan empieza el mes que viene
      const keys = Object.keys(D.months).sort();
      let changed = false, summary = null;
      if (!keys.length) {
        createMonth(K, { phase: 'start', step: startStep(D.profile) }, T);
        changed = true;
      } else {
        const last = keys[keys.length - 1];
        if (last < K) {
          const lm = D.months[last];
          if (!lm.closed) closeMonth(lm, addDays(lastDayKey(last), 1));
          let gap = 0;
          for (let mk = nextMonth(last); mk < K; mk = nextMonth(mk)) gap++;
          createMonth(K, nextProg(lm, gap), T);
          summary = K; changed = true;
        }
        // 2–3 días antes de fin de mes se evalúa y se genera el siguiente.
        const cur = D.months[K];
        if (cur && !cur.closed && T >= addDays(lastDayKey(K), -2) && !D.months[nextMonth(K)]) {
          closeMonth(cur, T);
          createMonth(nextMonth(K), nextProg(cur, 0), null);
          summary = nextMonth(K); changed = true;
        }
      }
      if (summary) D.seen.pendingSummary = summary;
      return changed;
    }

    const statsUpTo = mk => (mk < monthOf(todayKey()) ? addDays(lastDayKey(mk), 1) : todayKey());
    // Si se marca algo del mes ya evaluado antes de que empiece el siguiente,
    // se repite la evaluación y se rehace el mes siguiente (aún no ha empezado).
    function reevaluateIfPending(mk) {
      const m = D.months[mk], nk = nextMonth(mk), n = D.months[nk];
      if (!m || !m.closed || !n || todayKey() >= `${nk}-01` || n.sessions.some(s => s.done || s.feel)) return null;
      const before = n.phase;
      m.closed = false;
      closeMonth(m, todayKey());
      delete D.months[nk];
      createMonth(nk, nextProg(m, 0), null);
      D.seen.pendingSummary = nk;
      delete D.seen[`ok:${nk}`];
      return D.months[nk].phase !== before ? D.months[nk].phase : null;
    }

    /* ================= Plan en curso: empezar, pausar, retomar, finalizar ================= */
    const runName = () => (D.run && D.run.name) || goalLabel();
    const runOpen = () => D.run.status === 'active' || D.run.status === 'paused';
    const minKey = (a, b) => (a < b ? a : b);
    // Quita lo pendiente desde «from» (lo hecho o con sensación se conserva siempre).
    function clearPendingFrom(from) {
      let removed = 0;
      Object.keys(D.months).sort().forEach(k => {
        if (k < monthOf(from)) return;
        const m = D.months[k];
        const keep = m.sessions.filter(s => s.date < from || s.done || s.feel);
        m.sessions.forEach(s => { if (!keep.includes(s)) { D.deleted[s.id] = Date.now(); removed++; } });
        m.sessions = keep;
        if (k > monthOf(from) && !keep.length) { D.deleted[`month:${k}`] = Date.now(); delete D.months[k]; }
      });
      return removed;
    }
    // Rehace el mes desde «from» con otra fase o nivel; lo anterior y lo hecho no se tocan.
    function regenMonth(m, prog, from) {
      const fresh = generateSessions(m.key, D.profile, prog.phase, prog.step, from);
      addStepTest(fresh, prog);
      const keep = m.sessions.filter(s => s.date < from || s.done || s.feel);
      m.sessions.forEach(s => { if (!keep.includes(s)) D.deleted[s.id] = Date.now(); });
      const taken = new Set(keep.map(s => s.date));
      m.sessions = [...keep, ...fresh.filter(s => !taken.has(s.date))].sort((a, b) => a.date.localeCompare(b.date));
      Object.assign(m, {
        phase: prog.phase, step: prog.step, factor: +(stepFactor(prog.step) * (prog.phase === 'reload' ? 0.75 : 1)).toFixed(2),
        module: D.profile.module, goal: goalLabel(), days: D.profile.days, closed: false, closedAt: null, evaluation: null,
        redoneAt: Date.now(), planName: runName()
      });
      if (prog.basedOn) m.basedOn = prog.basedOn;
      delete D.seen[`ok:${m.key}`];
      return fresh.length;
    }
    // Sesiones del plan en curso (o de uno ya terminado) hasta «upTo».
    function runStats(run, upTo = todayKey()) {
      const from = run.startedAt || '0000-00-00', to = run.finishedAt || '9999-12-31';
      const list = Object.values(D.months).flatMap(m => m.sessions).filter(s => s.date >= from && s.date <= to);
      const due = list.filter(s => s.date < upTo || (s.date === upTo && s.done));
      const done = list.filter(s => s.done).length;
      const pausedDays = run.pauses.reduce((a, p) => a + diffDays(p.from, p.to) + 1, 0) + (run.status === 'paused' && run.pausedAt ? diffDays(run.pausedAt, upTo) : 0);
      return { total: list.length, due: due.length, done, compliance: due.length ? Math.min(1, done / due.length) : null, pausedDays };
    }
    // Copia el objetivo y la semana tipo de una planificación al perfil.
    function applyGoal(pl) {
      Object.assign(D.profile, {
        module: pl.module, category: pl.category, dist: pl.dist, elev: pl.elev, roadDist: pl.roadDist, oposType: pl.oposType,
        days: pl.days, layout: validLayout(pl.layout, pl.module), raceName: pl.race, raceDate: pl.date, updatedAt: Date.now()
      });
    }
    function finishRun(reason = 'finished') {
      const T = todayKey(), r = D.run;
      if (!runOpen()) return null;
      if (r.status === 'paused' && r.pausedAt && r.pausedAt < T) r.pauses.push({ from: r.pausedAt, to: addDays(T, -1) });
      clearPendingFrom(T);
      const m = D.months[monthOf(T)];
      if (m && !m.closed) closeMonth(m, T);
      Object.assign(r, { status: 'finished', finishedAt: T, pausedAt: null, fresh: false, updatedAt: Date.now() });
      const st = runStats(r, addDays(T, 1));
      const entry = { id: r.id || newId(), planId: r.planId, name: runName(), from: r.startedAt || T, to: T, reason, done: st.done, due: st.due, compliance: st.compliance, pausedDays: st.pausedDays };
      D.runs = D.runs.filter(x => x.id !== entry.id).concat(entry);
      logEvent('plan_finish', { name: entry.name, reason, done: st.done, due: st.due });
      return entry;
    }
    // Empieza una planificación de la biblioteca (o el objetivo del perfil si pl es null).
    function startRun(pl, startKey) {
      const T = todayKey();
      if (!isDateKey(startKey) || startKey < T) startKey = T;
      if (runOpen()) finishRun('replaced');
      if (pl) applyGoal(pl);
      clearPendingFrom(T);
      D.run = { ...defaultRun(), id: newId(), planId: pl ? pl.id : null, name: pl ? pl.name : '', status: 'active', startedAt: startKey, fresh: true, updatedAt: Date.now() };
      D.seen.activePlan = pl ? pl.id : null;
      const K = monthOf(T);
      if (monthOf(startKey) === K) {
        const prog = { phase: 'start', step: startStep(D.profile) };
        if (D.months[K]) regenMonth(D.months[K], prog, startKey); else createMonth(K, prog, startKey);
        D.run.fresh = false;
      }
      ensureMonths();
      logEvent('plan_start', { name: D.run.name, start: startKey });
    }
    function pauseRun() {
      const T = todayKey();
      if (D.run.status !== 'active') return 0;
      const n = clearPendingFrom(T);
      Object.assign(D.run, { status: 'paused', pausedAt: T, updatedAt: Date.now() });
      logEvent('plan_pause', { name: runName() });
      return n;
    }
    // Al retomar: pausas cortas siguen igual; desde 14 días, reenganche (−25 % de volumen).
    function resumeRun() {
      const T = todayKey(), r = D.run;
      if (r.status !== 'paused') return null;
      const from = r.pausedAt || T, len = Math.max(0, diffDays(from, T));
      if (len > 0) r.pauses.push({ from, to: addDays(T, -1) });
      Object.assign(r, { status: 'active', pausedAt: null, updatedAt: Date.now() });
      const long = len >= 14;
      const why = `Vuelves tras ${len} días de pausa: reenganche con un 25 % menos de volumen, más base en Z1–Z2 y técnica en lugar de series.`;
      const K = monthOf(T), keys = Object.keys(D.months).sort(), last = keys[keys.length - 1];
      if (r.startedAt && r.startedAt > T) { /* aún no había empezado */ }
      else if (!last) createMonth(K, { phase: long ? 'reload' : 'start', step: startStep(D.profile) }, T);
      else if (last < K) {
        const lm = D.months[last];
        if (!lm.closed) closeMonth(lm, minKey(addDays(lastDayKey(last), 1), from));
        let gap = 0;
        for (let mk = nextMonth(last); mk < K; mk = nextMonth(mk)) gap++;
        const prog = nextProg(lm, gap);
        if (long && prog.phase !== 'reload') { prog.phase = 'reload'; prog.step = Math.max(0, lm.step - 1); }
        if (long) prog.basedOn.reasons.push(why);
        createMonth(K, prog, T);
      } else {
        const m = D.months[K];
        regenMonth(m, long ? { phase: 'reload', step: Math.max(0, m.step - 1), basedOn: { key: prevMonth(K), decision: 'reload', title: 'Vuelta de la pausa', reasons: [why], stats: null } }
          : { phase: m.phase, step: m.step, noTest: true }, T);
      }
      ensureMonths();
      logEvent('plan_resume', { name: runName(), days: len });
      return { days: len, reload: long };
    }

    /* ================= Mezcla entre dispositivos ================= */
    // localOld: los datos locales vienen de una versión anterior de la app (sin semana
    // a medida ni archivado): esos campos se toman del servidor.
    function mergeData(local, remote, localOld = false) {
      const out = clone(remote);
      if ((local.profile.updatedAt || 0) > (remote.profile.updatedAt || 0)) {
        out.profile = clone(local.profile);
        const rp = remote.profile;
        if (!out.profile.layout && rp.layout && out.profile.module === rp.module && out.profile.days === rp.days) out.profile.layout = rp.layout;
      }
      out.deleted = { ...remote.deleted };
      Object.entries(local.deleted || {}).forEach(([k, v]) => { out.deleted[k] = Math.max(out.deleted[k] || 0, v); });
      const marks = new Map(remote.marks.map(m => [m.id, m]));
      local.marks.forEach(m => { if (!marks.has(m.id)) marks.set(m.id, m); });
      out.marks = [...marks.values()].filter(m => !out.deleted[m.id]);
      const lib = new Map(remote.library.map(p => [p.id, p]));
      local.library.forEach(p => {
        const r = lib.get(p.id);
        if (!r || p.updatedAt > r.updatedAt) lib.set(p.id, localOld && r ? { ...p, archived: r.archived, layout: p.module === r.module && p.days === r.days ? r.layout : null } : p);
      });
      out.library = [...lib.values()].filter(p => !(out.deleted[p.id] >= p.updatedAt));
      new Set([...Object.keys(local.months), ...Object.keys(remote.months)]).forEach(k => {
        const strip = m => m && { ...m, sessions: m.sessions.filter(s => !out.deleted[s.id]) };
        const a = strip(remote.months[k]), b = strip(local.months[k]);
        if (!a) { out.months[k] = clone(b); return; }
        if (!b) return;
        const base = clone(a.createdAt <= b.createdAt ? a : b), other = a.createdAt <= b.createdAt ? b : a;
        const byId = new Map(other.sessions.map(s => [s.id, s]));
        base.sessions = base.sessions.map(s => {
          const o = byId.get(s.id) || other.sessions.find(x => x.orig === s.orig && x.type === s.type);
          return o && o.mt > s.mt ? { ...clone(o), id: s.id } : s;
        });
        other.sessions.forEach(s => { if (!base.sessions.some(x => x.id === s.id || (x.orig === s.orig && x.type === s.type))) base.sessions.push(clone(s)); });
        // Un día, una sesión: si quedan dos, gana la modificada más tarde.
        const byDate = new Map();
        base.sessions.forEach(s => { const x = byDate.get(s.date); if (!x || s.mt > x.mt) byDate.set(s.date, s); });
        base.sessions = [...byDate.values()].sort((x, y) => x.date.localeCompare(y.date));
        base.closed = a.closed || b.closed;
        base.evaluation = base.evaluation || other.evaluation;
        base.closedAt = base.closedAt || other.closedAt;
        out.months[k] = base;
      });
      Object.keys(out.months).forEach(k => {
        if ((out.deleted[`month:${k}`] || 0) >= (out.months[k].createdAt || 0)) { delete out.months[k]; return; }
        out.months[k].sessions = out.months[k].sessions.filter(s => !out.deleted[s.id]);
      });
      if ((local.run.updatedAt || 0) > (remote.run.updatedAt || 0)) out.run = clone(local.run);
      const acts = new Map(remote.activities.map(a => [a.id, a]));
      local.activities.forEach(a => { const r = acts.get(a.id); if (!r || (!r.sessionId && a.sessionId)) acts.set(a.id, a); });
      out.activities = [...acts.values()].filter(a => !out.deleted[a.id]);
      const runs = new Map(remote.runs.map(x => [x.id, x]));
      local.runs.forEach(x => { if (!runs.has(x.id)) runs.set(x.id, x); });
      out.runs = [...runs.values()].sort((a, b) => a.to.localeCompare(b.to));
      if ((local.sleep.date || '') > (remote.sleep.date || '')) out.sleep = clone(local.sleep);
      out.warned = { ...remote.warned, ...local.warned };
      out.seen = { ...remote.seen, ...local.seen };
      if (remote.seen.pendingSummary === undefined && local.seen.pendingSummary === undefined) delete out.seen.pendingSummary;
      out.updatedAt = Math.max(local.updatedAt || 0, remote.updatedAt || 0);
      return normalizeData(out);
    }

    // Resumen que ve el administrador (sin datos personales de salud más allá de lo necesario).
    function buildSummary() {
      if (!D) return {};
      const keys = Object.keys(D.months).sort().slice(-12);
      const T = todayKey();
      const months = keys.map(k => {
        const m = D.months[k], st = monthStats(m, statsUpTo(k));
        return { key: k, phase: m.phase, done: st.done, due: st.due, compliance: st.compliance, avgFeel: st.avgFeel, late: st.late };
      });
      const cur = months.find(m => m.key === monthOf(T)) || null;
      return { module: D.profile.module, goal: goalLabel(), onboarded: D.profile.onboarded, days: D.profile.days, current: cur, months, marks: D.marks.length,
        run: { status: D.run.status, name: runName(), startedAt: D.run.startedAt, pausedAt: D.run.pausedAt } };
    }
