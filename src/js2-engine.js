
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
    // Seis zonas (esquema tipo COROS), iguales para FC y para ritmo.
    const ZONES = {
      Z1: { n: 1, name: 'Recuperación',           short: 'Recuperación',  talk: 'Habla fluida sin pausas',       say: 'habla fluida',     rpe: '1–2',  use: 'Recuperación, calentamiento y vuelta a la calma' },
      Z2: { n: 2, name: 'Resistencia Aeróbica',   short: 'R. aeróbica',   talk: 'Conversación cómoda en frases', say: 'frases completas', rpe: '3–4',  use: 'Base aeróbica: la mayor parte del volumen' },
      Z3: { n: 3, name: 'Potencia Aeróbica',      short: 'P. aeróbica',   talk: 'Frases cortas (3–5 palabras)',  say: 'frases cortas',    rpe: '5–6',  use: 'Tempo largo, ritmo de maratón y repechos' },
      Z4: { n: 4, name: 'Umbral',                 short: 'Umbral',        talk: '1–2 palabras sueltas',          say: 'palabras sueltas', rpe: '7',    use: 'Umbral: bloques de 4 a 20 minutos' },
      Z5: { n: 5, name: 'Resistencia anaeróbica', short: 'R. anaeróbica', talk: 'Casi sin poder hablar',         say: 'casi sin hablar',  rpe: '8–9',  use: 'Series de 2 a 5 minutos' },
      Z6: { n: 6, name: 'Potencia Anaeróbica',    short: 'P. anaeróbica', talk: 'Sin poder hablar',              say: 'sin hablar',       rpe: '10',   use: 'Cuestas cortas, sprints y series de menos de 1 minuto' }
    };
    const ZKEYS = Object.keys(ZONES);
    // Inicio de las zonas 2 a 6 respecto a la FC de umbral (con umbral 171: <134, 134–151, 152–160, 161–171, 172–178, >178).
    const HR_LT = [0.785, 0.89, 0.94, 1.006, 1.047];
    // Ritmo: inicio (el valor más lento) de las zonas 2 a 6 respecto al ritmo umbral, en % de su velocidad.
    const PACE_LT = [0.78, 0.86, 0.91, 1.0, 1.1];
    const FEEL = { 1: 'Muy mal', 2: 'Mal', 3: 'Regular', 4: 'Bien', 5: 'Muy bien' };
    const PHASES = {
      start:       { name: 'Inicio',        icon: 'flag' },
      build:       { name: 'Progresión',    icon: 'chart' },
      consolidate: { name: 'Consolidación', icon: 'target' },
      reload:      { name: 'Reenganche',    icon: 'leaf' },
      plan:        { name: 'Previsto',      icon: 'calendar' }
    };
    // Fases del plan completo hasta la carrera (semana a semana).
    const MACRO = {
      base:        { name: 'Base',        tip: 'Volumen suave en Recuperación y Resistencia aeróbica, técnica y fuerza; la calidad es corta y controlada.' },
      desarrollo:  { name: 'Desarrollo',  tip: 'Sube el volumen poco a poco y entran las series del plan.' },
      especifico:  { name: 'Específico',  tip: 'Las sesiones se parecen a la carrera: ritmo, desnivel y tirada larga más larga.' },
      afinamiento: { name: 'Afinamiento', tip: 'Menos volumen y la misma chispa para llegar fresco a la carrera.' },
      transicion:  { name: 'Transición',  tip: 'Tras la carrera: días suaves y sin series para recuperar antes de volver a construir.' },
      continuo:    { name: 'Progresión continua', tip: 'Sin carrera a la vista: bloques de 4 semanas (3 de carga que sube poco a poco + 1 de descarga) para mantener y mejorar la base.' }
    };
    // Meses que el calendario tiene siempre previstos por delante, haya o no carreras.
    const PLAN_MONTHS = 12;
    // Base metodológica: cada regla del motor cita de dónde sale.
    const METHOD = {
      physio:   { who: 'Wilmore, Costill y Kenney', title: 'Fisiología del ejercicio', what: 'Sistemas energéticos, lactato y recuperación: la adaptación ocurre al descansar, por eso cada carga va seguida de días suaves y cada 4 semanas hay descarga.' },
      friel:    { who: 'Joe Friel', title: 'Periodización por fases', what: 'Base → Construcción (desarrollo) → Específico → Afinado → Transición, y sin carrera bloques de 3 semanas de carga + 1 de descarga.' },
      seiler:   { who: 'Seiler · Fitzgerald (80/20)', title: 'Distribución polarizada', what: 'Alrededor del 80 % del tiempo en Recuperación y Resistencia aeróbica; la calidad es poca, concreta y de verdad.' },
      daniels:  { who: 'Daniels · Pfitzinger', title: 'Ritmos y calidad', what: 'Cada sesión tiene un propósito (umbral, VO₂, económica) y los formatos rotan semana a semana para no repetir el mismo estímulo.' },
      uphill:   { who: 'House, Johnston y Jornet (Uphill Athlete) · Koop', title: 'Montaña y durabilidad', what: 'El D+ es carga real (100 m ≈ 1 km), la deriva cardíaca mide la base aeróbica, las bajadas se entrenan y la especificidad crece al acercarse la carrera.' },
      dicharry: { who: 'Jay Dicharry', title: 'Prevención y economía', what: 'Progresiones seguras (topes de la tirada larga y de la carga semanal), fuerza y excéntricos para tendones, y aviso si se juntan días duros.' }
    };
    const cite = k => ` (${METHOD[k].who})`;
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
      circuit: 'Técnica específica', ostrength: 'Fuerza de la oposición', fondo: 'Fondo aeróbico', test: 'Test de calibración',
      bike: 'Bici (sin impacto)', swim: 'Natación', aquajog: 'Aquajogging', elliptical: 'Elíptica', row: 'Remo', gym: 'Fuerza adaptada', mobility: 'Movilidad o descanso'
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
      raceName: '', raceDate: '', layout: null, lthr: null, ltPace: null, hrZ: null, paceZ: null, guide: null, testsPerYear: 2, updatedAt: 0
    };
    // Guía de las sesiones: FC, ritmo o las dos (null = según el módulo).
    const GUIDES = { hr: 'FC', pace: 'Ritmo', mixed: 'Mixto' };
    const guideOf = (p = D.profile) => p.guide || (p.module === 'road' ? 'mixed' : 'hr');
    // Zonas propias de FC: pulsación a la que empieza cada zona de la 2 a la 6 (5 valores crecientes).
    function validHrZ(z) {
      if (!Array.isArray(z) || z.length !== 5) return null;
      const v = z.map(Number);
      if (!v.every(x => Number.isInteger(x) && x >= 60 && x <= 230)) return null;
      return v.every((x, i) => i === 0 || x > v[i - 1]) ? v : null;
    }
    // Zonas propias de ritmo: ritmo más lento (s/km) de cada zona de la 2 a la 6 (5 valores decrecientes).
    function validPaceZ(z) {
      if (!Array.isArray(z) || z.length !== 5) return null;
      const v = z.map(Number);
      if (!v.every(x => Number.isInteger(x) && x >= 120 && x <= 900)) return null;
      return v.every((x, i) => i === 0 || x < v[i - 1]) ? v : null;
    }
    // Las 5 zonas propias de la versión anterior (inicio de Z1…Z5) pasan a las 6 zonas.
    function hrZFromOld(z) {
      if (!Array.isArray(z) || z.length !== 5) return null;
      const v = z.map(Number);
      if (!v.every((x, i) => Number.isInteger(x) && x >= 60 && x <= 230 && (i === 0 || x > v[i - 1]))) return null;
      return validHrZ([v[1], v[2], v[3], v[4], Math.min(230, v[4] + Math.max(4, Math.round((v[4] - v[3]) * 0.6)))]);
    }
    // Plan en curso: activo, en pausa, finalizado o ninguno.
    const RUN_STATUS = ['active', 'paused', 'finished', 'none'];
    const defaultRun = () => ({ id: null, planId: null, name: '', status: 'none', startedAt: null, pausedAt: null, finishedAt: null, pauses: [], fresh: false,
      races: [], legs: [], pauseReason: null, easeUntil: null, updatedAt: 0 });
    // Motivos de pausa: lesión y enfermedad vuelven con más cautela que un parón.
    const PAUSE_REASONS = { injury: 'Lesión', illness: 'Enfermedad', break: 'Parón (viaje, trabajo…)', other: 'Otro motivo' };
    const SICK = new Set(['injury', 'illness']);
    function normalizeRace(x) {
      if (!x || typeof x !== 'object' || !isDateKey(x.date)) return null;
      const n = (v, a, b) => (v !== null && v !== '' && Number.isFinite(Number(v)) && Number(v) >= a && Number(v) <= b ? Math.round(Number(v) * 10) / 10 : null);
      return { id: String(x.id || newId()).slice(0, 40), name: typeof x.name === 'string' ? x.name.slice(0, 60) : '', date: x.date,
        dist: n(x.dist, 1, 250), elev: n(x.elev, 0, 11000), legDone: Boolean(x.legDone), prof: normalizeProf(x.prof), ...normalizePrev(x) };
    }
    // Edición anterior (opcional): año, tiempo en segundos y enfoque (beat | match | ref).
    function normalizePrev(x) {
      const sec = Math.round(Number(x.prevEditionTimeSec));
      if (!(sec >= 60 && sec <= 360000)) return { prevEditionYear: null, prevEditionTimeSec: null, prevEditionFocus: null };
      const y = Math.round(Number(x.prevEditionYear));
      return { prevEditionYear: y >= 1980 && y <= 2100 ? y : null, prevEditionTimeSec: sec, prevEditionFocus: ['beat', 'match', 'ref'].includes(x.prevEditionFocus) ? x.prevEditionFocus : 'match' };
    }
    // Perfil del recorrido (de un GPX): puntos [km×10, altitud], subidas y bajadas.
    function normalizeProf(o) {
      if (!o || typeof o !== 'object' || !Array.isArray(o.pts) || o.pts.length < 2 || o.pts.length > 400) return null;
      const pts = o.pts.filter(q => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite)).map(q => [Math.round(q[0]), Math.round(q[1])]);
      if (pts.length < 2) return null;
      const cl = (Array.isArray(o.cl) ? o.cl : []).filter(q => Array.isArray(q) && q.length === 3 && q.every(Number.isFinite)).slice(0, 40).map(q => q.map(Math.round));
      return { km: Math.round(Number(o.km) * 10) / 10 || pts[pts.length - 1][0] / 10, up: Math.round(Number(o.up)) || 0, dn: Math.round(Number(o.dn)) || 0, pts, cl, name: typeof o.name === 'string' ? o.name.slice(0, 60) : '' };
    }
    function normalizeLeg(x) {
      if (!x || typeof x !== 'object' || !isDateKey(x.from || '') || !isDateKey(x.to || '')) return null;
      const num = v => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
      return { raceId: String(x.raceId || '').slice(0, 40), name: String(x.name || '').slice(0, 60), from: x.from, to: x.to, done: Number(x.done) || 0, due: Number(x.due) || 0,
        compliance: num(x.compliance), avgFeel: num(x.avgFeel), sick: Number(x.sick) || 0, phase: PHASES[x.phase] ? x.phase : 'consolidate', drop: Number(x.drop) || 0 };
    }
    const defaultData = () => ({
      v: DATA_V, profile: clone(DEFAULT_PROFILE), months: {}, marks: [], library: [], deleted: {}, run: defaultRun(), runs: [], activities: [],
      sleep: { date: null, bad: false }, warned: {}, seen: {}, vacations: [], injury: null, tests: [], lastReconcileLog: null, updatedAt: 0
    });
    function normalizeInjury(x) {
      if (!x || typeof x !== 'object') return null;
      return { active: Boolean(x.active), area: typeof x.area === 'string' ? x.area.slice(0, 40) : '', painLevel: clamp(Math.round(Number(x.painLevel) || 0), 0, 10),
        last24hOk: x.last24hOk !== false, since: isDateKey(x.since) ? x.since : null, mt: Number(x.mt) || 0 };
    }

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
        layout: null, lthr: p.lthr ? num(p.lthr, 100, 220, null) : null, ltPace: p.ltPace ? num(p.ltPace, 120, 900, null) : null,
        hrZ: validHrZ(p.hrZ) || hrZFromOld(p.hrCustom), paceZ: validPaceZ(p.paceZ), guide: GUIDES[p.guide] ? p.guide : null, testsPerYear: Number(p.testsPerYear) === 1 ? 1 : 2,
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
        act: typeof s.act === 'string' ? s.act.slice(0, 40) : typeof s.activityId === 'string' ? s.activityId.slice(0, 40) : null, doneBy: s.doneBy === 'act' ? 'act' : null,
        dplus: Number(s.dplus) > 0 ? Math.round(Number(s.dplus)) : 0, capped: Boolean(s.capped),
        pw: Number(s.pw) > 0 ? Math.round(Number(s.pw)) : 0, pwN: Number(s.pwN) > 0 ? Math.round(Number(s.pwN)) : 0, blk: MACRO[s.blk] ? s.blk : '',
        log: normalizeLog(s.log), flat: Boolean(s.flat), mt: Number(s.mt) || 0,
        extra: Boolean(s.extra), slot: SLOTS[s.slot] ? s.slot : '', km: Number(s.km) > 0 && Number(s.km) <= 300 ? Math.round(Number(s.km) * 10) / 10 : 0,
        strengthPack: normalizePack(s.strengthPack),
        pinned: Boolean(s.pinned), impact: ['none', 'low'].includes(s.impact) ? s.impact : '', alt: typeof s.alt === 'string' ? s.alt.slice(0, 20) : '',
        opt: Boolean(s.opt), why: typeof s.why === 'string' ? s.why.slice(0, 20) : '',
        isTest: Boolean(s.isTest), test: s.isTest && typeof s.test === 'string' ? s.test.slice(0, 20) : ''
      };
    }
    // Franja opcional de los entrenos extra (varios en el mismo día).
    const SLOTS = { am: 'Mañana', pm: 'Tarde', night: 'Noche' };
    const SLOT_ORDER = { am: 1, '': 2, pm: 3, night: 4 };
    function normalizePack(x) {
      if (!x || typeof x !== 'object' || !['A', 'B', 'C'].includes(x.v)) return null;
      return { v: x.v, stage: clamp(Number(x.stage) || 0, 0, 3), focus: ['full', 'upper', 'maint'].includes(x.focus) ? x.focus : 'full', clash: Boolean(x.clash) };
    }
    // Datos opcionales anotados a mano al hacer la sesión: tiempo, km, FC media, D+ y calor.
    function normalizeLog(l) {
      if (!l || typeof l !== 'object') return null;
      const n = (v, a, b, d = 0) => (v != null && v !== '' && Number.isFinite(Number(v)) && Number(v) >= a && Number(v) <= b ? Math.round(Number(v) * 10 ** d) / 10 ** d : null);
      const o = { sec: n(l.sec, 60, 86400), km: n(l.km, 0.1, 300, 2), hr: n(l.hr, 60, 230), up: n(l.up, 0, 11000), hot: Boolean(l.hot) };
      return o.sec || o.km || o.hr || o.up || o.hot ? o : null;
    }
    function normalizeMonth(m, key) {
      if (!m || typeof m !== 'object') return null;
      return {
        key, createdAt: Number(m.createdAt) || 0, from: isDateKey(m.from) ? m.from : `${key}-01`,
        phase: PHASES[m.phase] ? m.phase : 'start', step: clamp(Number(m.step) || 0, 0, 6), factor: Number(m.factor) || 1,
        module: MODULES[m.module] ? m.module : 'trail', goal: String(m.goal || ''), days: Number(m.days) || 4,
        sessions: (Array.isArray(m.sessions) ? m.sessions : []).map(normalizeSession).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date)),
        closed: Boolean(m.closed), closedAt: m.closedAt || null, evaluation: m.evaluation || null, basedOn: m.basedOn || null,
        redoneAt: m.redoneAt || null, planName: typeof m.planName === 'string' ? m.planName.slice(0, 60) : '',
        forecast: Boolean(m.forecast), adj: clamp(Number(m.adj) || 0, -3, 0), gen: Number(m.gen) || 1, bump: m.bump ? 1 : 0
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
        pauses: (Array.isArray(r.pauses) ? r.pauses : []).filter(x => x && dk(x.from) && dk(x.to))
          .map(x => ({ from: x.from, to: x.to, reason: PAUSE_REASONS[x.reason] ? x.reason : 'other' })).slice(-50),
        fresh: Boolean(r.fresh),
        races: (Array.isArray(r.races) ? r.races : []).map(normalizeRace).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date)).slice(-20),
        legs: (Array.isArray(r.legs) ? r.legs : []).map(normalizeLeg).filter(Boolean).slice(-30),
        pauseReason: PAUSE_REASONS[r.pauseReason] ? r.pauseReason : null, easeUntil: dk(r.easeUntil),
        updatedAt: Number(r.updatedAt) || 0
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
      // Datos de antes de las carreras encadenadas: la carrera del perfil pasa a ser la primera.
      if (!(raw.run && Array.isArray(raw.run.races)) && d.run.status !== 'none' && isDateKey(d.profile.raceDate))
        d.run.races = [normalizeRace({ id: 'carrera-perfil', ...raceFromProfile(d.profile), legDone: d.profile.raceDate < todayKey() })];
      d.activities = (Array.isArray(raw.activities) ? raw.activities : []).map(normalizeActivity).filter(Boolean)
        .filter(a => !d.deleted[a.id]).sort((a, b) => a.start.localeCompare(b.start)).slice(-1500);
      d.runs = (Array.isArray(raw.runs) ? raw.runs : []).filter(x => x && typeof x === 'object' && isDateKey(x.from || '') && isDateKey(x.to || ''))
        .map(x => ({ id: String(x.id || newId()).slice(0, 40), planId: typeof x.planId === 'string' ? x.planId : null, name: String(x.name || '').slice(0, 60),
          from: x.from, to: x.to, reason: x.reason === 'replaced' ? 'replaced' : 'finished', done: Number(x.done) || 0, due: Number(x.due) || 0,
          compliance: x.compliance == null ? null : Number(x.compliance), pausedDays: Number(x.pausedDays) || 0 })).slice(-100);
      d.sleep = raw.sleep && typeof raw.sleep === 'object' ? { date: raw.sleep.date || null, bad: Boolean(raw.sleep.bad), ...(raw.sleep.why === 'tired' ? { why: 'tired' } : {}) } : d.sleep;
      d.warned = raw.warned && typeof raw.warned === 'object' ? raw.warned : {};
      d.seen = raw.seen && typeof raw.seen === 'object' ? raw.seen : {};
      d.vacations = (Array.isArray(raw.vacations) ? raw.vacations : []).map(normalizeVacation).filter(v => v && !d.deleted[v.id]).slice(-40);
      d.injury = normalizeInjury(raw.injury);
      d.tests = (Array.isArray(raw.tests) ? raw.tests : []).map(normalizeTest).filter(Boolean).slice(-30);
      d.lastReconcileLog = raw.lastReconcileLog && typeof raw.lastReconcileLog === 'object' ? raw.lastReconcileLog : null;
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
    // FC de umbral: la introducida o ≈ 90 % de la FC máx.
    const lthrOf = (p = D.profile) => p.lthr || Math.round(hrMax(p) * 0.9);
    const hrBoundsStd = (p = D.profile) => HR_LT.map(x => Math.round(lthrOf(p) * x));
    // Inicio (lpm) de las zonas 2 a 6: las propias del corredor o las calculadas con su umbral.
    const hrBounds = (p = D.profile) => (p.hrZ ? p.hrZ.slice() : hrBoundsStd(p));
    function hrZones(p = D.profile) {
      const b = hrBounds(p);
      return { Z1: `<${b[0]}`, Z2: `${b[0]}–${b[1] - 1}`, Z3: `${b[1]}–${b[2] - 1}`, Z4: `${b[2]}–${b[3] - 1}`, Z5: `${b[3]}–${b[4] - 1}`, Z6: `>${b[4] - 1}` };
    }
    // Zona (1–6) de una pulsación.
    const hrZoneOf = (hr, b = hrBounds()) => 1 + b.filter(x => hr >= x).length;
    // 10K equivalente (Riegel) a partir de la mejor marca registrada.
    function pace10k(p = D.profile) {
      const t = Object.entries(MARKS).map(([k, m]) => {
        const sec = parseTimeToSec(p.prs[k]);
        return sec > 0 ? sec * Math.pow(10 / m.km, 1.06) : null;
      }).filter(Boolean);
      return t.length ? Math.min(...t) / 10 : null;
    }
    // Ritmo umbral (s/km): el introducido o ≈ 4 % más lento que el ritmo de 10K equivalente.
    // Sin dato propio se estima con prudencia: +5 % sobre el 10K equivalente, +2 % más si la marca
    // es antigua y +2 % si solo hay marcas cortas (1–5 km, que exageran la resistencia). Queda como provisional.
    function ltPaceInfo(p = D.profile) {
      if (p.ltPace) return { sec: p.ltPace, src: 'own', provisional: false, why: [] };
      const t = pace10k(p);
      if (!t) return { sec: null, src: null, provisional: true, why: [] };
      let k = 1.04;
      const why = [];
      const dated = (typeof D !== 'undefined' && D && D.marks) ? D.marks.map(m => m.date).sort().pop() : null;
      if (!dated || dated < addDays(todayKey(), -365)) { k += 0.02; why.push('marca de hace más de un año'); }
      if (!['k10', 'k21', 'k42'].some(x => parseTimeToSec(p.prs[x]) > 0)) { k += 0.02; why.push('solo marcas cortas'); }
      return { sec: Math.round(t * k), src: 'est', provisional: true, why };
    }
    const ltPaceOf = (p = D.profile) => ltPaceInfo(p).sec;
    function paceBoundsStd(p = D.profile) {
      const t = ltPaceOf(p);
      return t ? PACE_LT.map((x, i) => (i === 3 ? t - 1 : i === 4 ? Math.floor(t / x) : Math.round(t / x))) : null;
    }
    // Ritmo más lento (s/km) de las zonas 2 a 6: los propios o los calculados con el ritmo umbral.
    const paceBounds = (p = D.profile) => (p.paceZ ? p.paceZ.slice() : paceBoundsStd(p));
    // Ritmo en formato de reloj: 4'39".
    const fmtPz = sec => `${Math.floor(sec / 60)}'${pad(Math.round(sec % 60) % 60)}"`;
    // Lee 4:39, 4'39 o 4'39" (también 439) → segundos.
    function parsePz(str) {
      const m = String(str || '').trim().match(/^(\d{1,2})\s*[:'´’.,]\s*(\d{1,2})\s*["”]?$/) || String(str || '').trim().match(/^(\d)(\d{2})$/);
      if (!m) return null;
      const s = Number(m[1]) * 60 + Number(m[2]);
      return Number(m[2]) < 60 && s >= 120 && s <= 900 ? s : null;
    }
    function zonePaces(p = D.profile) {
      const b = paceBounds(p);
      if (!b) return null;
      return { Z1: `>${fmtPz(b[0])}`, Z2: `${fmtPz(b[1] + 1)}–${fmtPz(b[0])}`, Z3: `${fmtPz(b[2] + 1)}–${fmtPz(b[1])}`, Z4: `${fmtPz(b[3] + 1)}–${fmtPz(b[2])}`,
        Z5: `${fmtPz(b[4] + 1)}–${fmtPz(b[3])}`, Z6: `<${fmtPz(b[4] + 1)}` };
    }
    // Ritmo central de una zona (s/km), para estimaciones.
    function zonePaceMid(z, p = D.profile) {
      const b = paceBounds(p), n = ZONES[z].n;
      if (!b) return null;
      if (n === 1) return Math.round(b[0] * 1.06);
      if (n === 6) return Math.round(b[4] * 0.96);
      return Math.round((b[n - 2] + b[n - 1] + 1) / 2);
    }
    function zonePill(z) {
      const info = ZONES[z], p = D.profile;
      const g = guideOf(p), zp = zonePaces(), hr = hrZones()[z] + ' ppm', pace = zp ? `${zp[z]}/km` : '';
      const pz = g === 'mixed' && pace ? ` · ${pace}` : '';
      const detail = p.zoneMethod === 'talk' ? `${info.say} · RPE ${info.rpe}`
        : g === 'pace' && pace ? `${pace}${p.module === 'trail' ? ' · en subida, RPE ' + info.rpe : ''}`
        : p.zoneMethod === 'hr' ? hr + pz : `${info.say} · ≈${hr}${pz}`;
      return `<span class="zp zc${info.n}">${esc(info.short)}<small>${esc(detail)}</small></span>`;
    }
    // Textos del plan: {Zn} es una pastilla de zona; «Z2» suelto se escribe con su nombre.
    const zText = txt => esc(txt).replace(/\bZ([1-6])\b/g, (_, n) => ZONES[`Z${n}`].short);
    const fmt = txt => esc(txt).replace(/\{(Z[1-6])\}|\bZ([1-6])\b/g, (_, z, n) => (z ? zonePill(z) : ZONES[`Z${n}`].short));
    // Zonas objetivo de una sesión: las del bloque principal.
    function targetZones(s) {
      if (!s || !s.steps) return [];
      const main = s.steps.filter(x => x[2]);
      const src = (main.length ? main : s.steps).map(x => String(x[1])).join(' ');
      return [...new Set(src.match(/Z[1-6]/g) || [])].sort();
    }

    function goalLabel(p = D.profile) {
      if (p.module === 'road') return `Asfalto · ${ROAD[p.roadDist].name}`;
      if (p.module === 'opos') return `Oposición · ${OPOS[p.oposType].short}`;
      return `${CATS[p.category].name} · ${p.dist} km`;
    }

    /* ================= Sesiones ================= */
    const hm = min => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ' ' + pad(min % 60) + '′' : ''}` : `${min}′`);
    function ctxFor(p, f = 1, w = 1, reload = false, cap = null, x = {}) {
      const lv = levelKey(computeLevelIndex(p));
      const cat = CATS[p.category];
      const bmi = p.weight / Math.pow(p.height / 100, 2);
      const ratio = p.elev / p.dist;
      return {
        p, lv, f, w, q: f * w, reload, cat, ratio, cap,
        longDplus: clamp(Math.round((p.elev * 0.35) / 50) * 50, 200, 2500),
        vertical: ratio >= 50 ? 'Carrera muy vertical: entrena marcha potente con bastones en las subidas largas.'
          : ratio >= 30 ? 'Desnivel medio-alto: en pendientes de más del 12–15 % alterna carrera y marcha potente.'
          : 'Perfil corredor: intenta mantener la carrera en los repechos cortos.',
        impact: (bmi >= 27 || p.weight >= 85) ? 'Ajuste por peso: prioriza superficie blanda y baja con control.'
          : 'Controla el impacto y mantén una cadencia estable.',
        pace: pace10k(p), v: x.v || 0, blk: x.blk || '', deload: Boolean(x.deload),
        cyc: x.cyc || 0, sv: x.sv == null ? (x.v || 0) : x.sv, bump: x.bump ? 1 : 0, clash: Boolean(x.clash)
      };
    }
    const lvPick = (c, alto, inter, base) => ({ alto, intermedio: inter, base }[c.lv]);
    const paceHint = (c, factor) => (c.pace ? ` (≈${fmtPace(c.pace * factor)}/km)` : '');

    /* ================= Fuerza de cuerpo entero (rotación A/B/C por módulo) ================= */
    // Patrones (Dicharry; Uphill Athlete en trail): rodilla/unilateral, cadera/posterior, pie, empuje, tirón, tronco e integrado.
    const STR = {
      trail: { knee: ['Sentadilla búlgara', 'Step-up alto', 'Zancada atrás'], hip: ['Peso muerto rumano', 'Puente de glúteo a una pierna', 'Peso muerto a una pierna'],
        foot: ['Gemelo excéntrico', 'Sóleo con rodilla flexionada', 'Tibial anterior'], push: ['Flexiones', 'Press de hombros con mancuernas', 'Flexiones con pausa abajo'],
        pull: ['Remo con mancuerna', 'Remo invertido', 'Remo con goma'], core: ['Plancha lateral + antirrotación', 'Pallof press', 'Dead bug'],
        whole: ['Descenso controlado en cajón', 'Paseo del granjero', 'Subida al cajón con mochila'] },
      road: { knee: ['Sentadilla goblet', 'Zancada atrás', 'Step-up alto'], hip: ['Peso muerto rumano', 'Puente de glúteo a una pierna', 'Hip thrust'],
        foot: ['Saltos de comba (pogo)', 'Gemelo excéntrico', 'Sóleo con rodilla flexionada'], push: ['Flexiones', 'Press de hombros con mancuernas', 'Flexiones con pausa abajo'],
        pull: ['Remo invertido', 'Remo con mancuerna', 'Remo con goma'], core: ['Dead bug', 'Plancha lateral + antirrotación', 'Pallof press'],
        whole: ['Skipping y talones', 'Paseo del granjero', 'Saltos al cajón'] },
      opos: { knee: ['Sentadilla goblet', 'Zancada atrás', 'Sentadilla búlgara'], hip: ['Peso muerto rumano', 'Hip thrust', 'Puente de glúteo a una pierna'],
        foot: ['Gemelo excéntrico', 'Saltos de comba (pogo)', 'Sóleo con rodilla flexionada'], push: ['Flexiones', 'Fondos en banco', 'Press de hombros con mancuernas'],
        pull: ['Remo invertido', 'Remo con mancuerna', 'Dominadas negativas'], core: ['Plancha', 'Pallof press', 'Dead bug'],
        whole: ['Paseo del granjero', 'Burpees controlados', 'Saltos al cajón'] }
    };
    const STR_STAGE = ['técnica y control', 'más carga', 'control excéntrico (bajadas en 3″)', 'densidad (superseries)'];
    const ECC = /excéntric|descenso|zancada|búlgara|peso muerto|pogo|saltos|burpees|step-up|subida al cajón/i;
    function strDose(name, st, sets, light) {
      const s = light ? Math.max(2, sets - 1) : st >= 2 ? sets + 1 : sets;
      const tail = light ? ', ligero y sin llegar al fallo' : [', controladas', ', con más carga', ', bajada en 3″', ', en superserie'][st];
      if (/paseo del granjero/i.test(name)) return `${s}×${[30, 40, 40, 50][st]} m`;
      if (/pogo|comba/i.test(name)) return `${s}×${[20, 25, 30, 30][st]} contactos suaves`;
      if (/skipping/i.test(name)) return '4×20 m';
      if (/saltos al cajón/i.test(name)) return `${s}×5, aterrizaje silencioso`;
      if (/burpees/i.test(name)) return `${s}×${[6, 8, 10, 10][st]} controlados`;
      if (/dominadas negativas/i.test(name)) return `${s}×${[4, 5, 5, 6][st]}, bajada en 4″`;
      if (/plancha/i.test(name)) return `${s}×${[30, 35, 40, 45][st]}″`;
      if (/dead bug|pallof/i.test(name)) return `${s}×${[8, 10, 12, 12][st]} / lado`;
      if (/gemelo|sóleo|tibial/i.test(name)) return `${s}×${[12, 15, 15, 12][st]}${st >= 2 && !light ? ', bajada lenta' : ''}`;
      if (/flexiones|press|fondos|remo/i.test(name)) return `${s}×${[10, 12, 8, 8][st]}${light ? '' : tail}`;
      if (/búlgara|zancada|step-up|una pierna|subida al cajón|descenso/i.test(name)) return `${s}×${[10, 8, 6, 6][st]} / pierna${tail}`;
      return `${s}×${[10, 8, 6, 6][st]}${tail}`;
    }
    // Si al día siguiente hay calidad, tirada larga o carrera, nada de daño muscular excéntrico de pierna.
    function strengthClash(k, p) {
      const n = addDays(k, 1), t = layoutFor(p)[weekdayIdx(n)];
      return raceList().some(r => r.date === n) || QUALITY.has(t) || t === 'long';
    }
    // Paquete de fuerza: variante A/B/C determinista por (semana + bloque), progresión por bloques y descarga en afinado/transición.
    function strengthPack(type, c) {
      const p = c.p, mod = STR[p.module] || STR.trail, vi = ((c.sv || 0) % 3 + 3) % 3, v = 'ABC'[vi];
      const focus = c.reload || c.blk === 'afinamiento' || c.blk === 'transicion' ? 'maint' : c.clash ? 'upper' : 'full';
      const st = focus === 'maint' ? 0 : Math.min(3, (c.cyc || 0) + (c.bump || 0)), sets = c.reload ? 2 : 3, light = focus === 'maint' || c.deload;
      const pick = k => mod[k][vi], safeFoot = mod.foot.find((x, i) => i >= vi && !ECC.test(x)) || mod.foot.find(x => !ECC.test(x));
      const mob = 'Movilidad de tobillo y cadera';
      let names;
      if (type === 'ostrength') names = focus === 'full' ? [pick('knee'), pick('core'), pick('whole')] : [pick('push'), pick('core'), mob];
      else if (focus === 'maint') names = [pick('core'), pick('pull'), safeFoot, mob];
      else if (focus === 'upper') names = [pick('push'), pick('pull'), pick('core'), safeFoot, mob];
      else if (type === 'strength2') names = p.module === 'trail' ? [['Descenso controlado en cajón', 'Zancada atrás', 'Peso muerto a una pierna'][vi], ['Gemelo excéntrico', 'Tibial anterior', 'Sóleo con rodilla flexionada'][vi], pick('core'), pick('pull'), mob]
        : p.module === 'road' ? [pick('foot'), pick('hip'), pick('core'), pick('push'), mob] : [pick('push'), pick('pull'), pick('core'), pick('foot'), mob];
      else names = ['knee', 'hip', 'foot', 'push', 'pull', 'core', 'whole'].map(pick);
      const items = names.map(n => [n, n === mob ? '10′' : strDose(n, st, sets, light)]);
      const what = type === 'strength2' ? (p.module === 'trail' ? 'excéntrica y pies' : p.module === 'road' ? 'reactividad y tendón' : 'tren superior y core') : 'cuerpo entero';
      const title = focus === 'maint' ? 'Fuerza de mantenimiento y movilidad' : focus === 'upper' ? `Fuerza ${v} · tren superior y estabilidad` : type === 'strength2' ? `Fuerza suave ${v} · ${what}` : `Fuerza ${v} · ${what}`;
      const why = p.module === 'trail' ? 'Unilateral y excéntrica para las bajadas, tobillo, cadera y core estables.'
        : p.module === 'road' ? 'Economía de carrera y tendón reactivo, sin daño muscular: 2 repeticiones en reserva y nada al fallo antes de series.'
        : 'Fuerza relativa de cuerpo entero, empuje y tirón con transferencia a las pruebas; llega fresco a las series.';
      const note = focus === 'maint' ? `Afinamiento, transición o reenganche: se mantiene la fuerza sin fatigar.${cite('friel')}`
        : focus === 'upper' ? `Mañana toca calidad o tirada larga: hoy sin excéntricos de pierna; tren superior, estabilidad y movilidad.${cite('dicharry')}`
        : `${why} Variante ${v} (rotan A/B/C); bloque ${(c.cyc || 0) + 1}: ${STR_STAGE[st]}.${c.deload ? ' Semana de descarga: una serie menos.' : ''}${cite('dicharry')}`;
      return { items, title, note, pack: { v, stage: st, focus, clash: Boolean(c.clash) } };
    }

    function makeSession(type, c) {
      const q = c.q, p = c.p, sets = c.reload ? 2 : 3;
      switch (type) {
        case 'hills': {
          const n = clamp(Math.round(lvPick(c, 12, 10, 8) * q), 5, 16);
          // Daniels/Uphill Athlete: el estímulo rota (cuesta media, larga y corta) para no repetir lo mismo cada semana.
          if (c.v === 1) { const k = clamp(Math.round(n / 2), 3, 8);
            return { type, kind: 'hard', load: 'high', icon: 'bolt', label: 'Calidad', title: `${k}×3′ cuestas largas`, durMin: 25 + k * 6,
              steps: [['Calentamiento', "15′ en {Z2}"], ['Bloque principal', `${k}×3′ subiendo en {Z4}–{Z5}, cadencia corta y tronco alto`, true], ['Recuperación', "3′ bajando al trote en {Z1}, con técnica de bajada"], ['Vuelta a la calma', "10′ en {Z1}"]],
              note: c.impact }; }
          if (c.v === 2) { const k = clamp(Math.round(n * 1.2), 6, 16);
            return { type, kind: 'hard', load: 'high', icon: 'bolt', label: 'Calidad', title: `${k}×30″ cuestas cortas`, durMin: 25 + k * 2,
              steps: [['Calentamiento', "15′ en {Z2}"], ['Bloque principal', `${k}×30″ muy rápidas en {Z6} con buena técnica`, true], ['Recuperación', "1′30″ bajando andando en {Z1}"], ['Vuelta a la calma', "10′ en {Z1}"]],
              note: 'Potencia y economía: cada repetición explosiva pero relajada; si pierdes técnica, termina.' }; }
          return { type, kind: 'hard', load: 'high', icon: 'bolt', label: 'Calidad', title: `${n}×1′ cuestas`, durMin: 25 + n * 3,
            steps: [['Calentamiento', "15′ en {Z2}"], ['Bloque principal', `${n}×1′ subida progresiva en {Z5}–{Z6}`, true], ['Recuperación', "2′ bajando al trote en {Z1}"], ['Vuelta a la calma', "10′ en {Z1}"]],
            note: c.impact };
        }
        case 'threshold': {
          const n = clamp(Math.round(lvPick(c, 6, 5, 4) * q), 3, 8);
          if (c.v === 1) { const k = clamp(Math.round(n / 2), 2, 4);
            return { type, kind: 'hard', load: 'high', icon: 'bolt', label: 'Calidad', title: `${k}×8′ umbral`, durMin: 25 + k * 10,
              steps: [['Calentamiento', "15′ en {Z2}"], ['Bloque principal', `${k}×8′ en {Z4}`, true], ['Recuperación', "2′ entre bloques en {Z1}"], ['Vuelta a la calma', "10′ en {Z1}"]],
              note: 'Bloques de umbral «cómodamente duros»: el último igual que el primero.' + cite('daniels') }; }
          if (c.v === 2) { const k = clamp(round5(n * 4 * 0.75), 12, 30);
            return { type, kind: 'hard', load: 'high', icon: 'bolt', label: 'Calidad', title: `${k}′ continuos de umbral`, durMin: 25 + k,
              steps: [['Calentamiento', "15′ en {Z2}"], ['Bloque principal', `${k}′ continuos en {Z3}–{Z4}, sin pasar del inicio de R. anaeróbica`, true], ['Vuelta a la calma', "10′ en {Z1}"]],
              note: 'Tempo continuo: ritmo sostenido, respiración controlada.' + cite('daniels') }; }
          return { type, kind: 'hard', load: 'high', icon: 'bolt', label: 'Calidad', title: `${n}×4′ umbral`, durMin: 25 + n * 6,
            steps: [['Calentamiento', "15′ en {Z2}"], ['Bloque principal', `${n}×4′ en {Z4}`, true], ['Recuperación', "2′ entre series en {Z1}"], ['Vuelta a la calma', "10′ en {Z1}"]],
            note: 'Controla el último minuto de cada bloque para no fundirte.' };
        }
        case 'intervals': {
          const short = p.roadDist === '5k' || p.roadDist === '10k';
          const n = clamp(Math.round(lvPick(c, 7, 6, 5) * q), 4, 10);
          const rep = c.v === 1 ? (short ? '400 m' : '1200 m') : c.v === 2 ? (short ? '600 m' : '2000 m') : short ? '800 m' : '1000 m';
          const nn = c.v === 1 ? (short ? clamp(Math.round(n * 1.6), 6, 14) : clamp(Math.round(n * 0.8), 3, 8)) : c.v === 2 ? (short ? clamp(Math.round(n * 1.2), 5, 12) : clamp(Math.round(n / 2), 2, 5)) : n;
          return { type, kind: 'hard', load: 'high', icon: 'bolt', label: 'Calidad', title: `${nn}×${rep}`, durMin: 25 + Math.round(nn * (rep === '400 m' ? 3.5 : rep === '2000 m' ? 11 : rep === '1200 m' ? 7 : rep === '600 m' ? 4.5 : 6)),
            steps: [['Calentamiento', "15′ en {Z2} + 4 rectas progresivas"], ['Bloque principal', `${nn}×${rep} en ${rep === '400 m' ? '{Z5}' : rep === '2000 m' ? '{Z3}–{Z4}' : short ? '{Z4}–{Z5}' : '{Z4}'}${paceHint(c, rep === '400 m' ? 0.92 : rep === '2000 m' ? 1.03 : short ? 0.96 : 1.0)}`, true],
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
            note: 'Si no puedes hablar en frases completas, baja a Recuperación.' };
        }
        case 'long': {
          if (p.module === 'road') {
            let min = clamp(round5(ROAD[p.roadDist].longMin * q), 45, 170);
            const capped = c.cap && min > c.cap.longMin;
            if (capped) min = Math.max(45, c.cap.longMin);
            const finish = !c.reload && (p.roadDist === '21k' || p.roadDist === '42k') && c.w >= 1 ? clamp(round5(min * 0.2), 10, 30) : 0;
            return { type, kind: 'long', load: 'high', icon: 'run', label: 'Tirada larga', title: 'Tirada larga', durMin: min,
              steps: [['Calentamiento', "10′ en {Z1}"], ['Bloque principal', `${hm(min - 10 - finish)} en {Z2}`, true],
                ...(finish ? [['Final', `${finish}′ en {Z3} a ritmo objetivo`]] : []), ['Avituallamiento', 'Agua cada 20–25′; gel a partir de 75′']],
              note: 'Llano o con poco desnivel; zapatilla de carrera.' + (capped ? ' ' + capNote(c.cap) : ''), capped: Boolean(capped) };
          }
          if (p.module === 'opos') return makeSession('fondo', c);
          let min = clamp(round5(c.cat.longMin * q), 60, 390);
          // Uphill Athlete: en trail largo la descarga recorta tiempo pero conserva casi todo el D+ específico.
          const keepD = c.deload && (p.dist >= 42 || p.elev >= 2000) ? 0.92 / 0.82 : 1;
          let dplus = clamp(Math.round((c.longDplus * q * keepD * (c.reload ? 1 : 1 + 0.03 * Math.min(c.cyc, 5))) / 50) * 50, 150, 2800);
          let capped = false;
          if (c.cap && min > c.cap.longMin) { min = Math.max(60, c.cap.longMin); capped = true; }
          if (c.cap && dplus > c.cap.dplus) { dplus = Math.max(150, c.cap.dplus); capped = true; }
          return { type, kind: 'long', load: 'high', icon: 'mountain', label: 'Tirada larga', title: 'Tirada larga de montaña', durMin: min,
            steps: [['Calentamiento', "15′ en {Z1}"], ['Bloque principal', c.reload ? `${hm(min - 15)} solo en {Z1}–{Z2}` : `${hm(min - 15)} en {Z2} con repechos en {Z3}`, true],
              ['Desnivel objetivo', `≈ ${dplus} m D+`],
              ...(!c.reload && (c.blk === 'especifico' || c.blk === 'desarrollo') ? [['Bajadas', 'Baja con pasos cortos y cadencia alta, sin frenar con el talón: son carga excéntrica, controla las largas']] : []),
              ...(!c.reload && c.blk === 'especifico' && min >= 120 ? [['Durabilidad', 'Si vas entero, la última subida en {Z3}: así se entrena llegar fuerte con fatiga']] : []),
              ['Avituallamiento', "Cada 35–45′: líquidos e hidratos"]],
            note: (c.reload ? 'Mes de reenganche: tiempo en pie, sin apretar en las subidas.' : c.vertical) + (capped ? ' ' + capNote(c.cap) : ''), dplus, capped };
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
          const rep = c.v === 1 ? '600 m' : c.v === 2 ? '200 m' : c.lv === 'base' ? '300 m' : '400 m';
          const ns = rep === '600 m' ? clamp(Math.round(n / 2), 3, 5) : rep === '200 m' ? clamp(n + 4, 8, 14) : n;
          return { type, kind: 'hard', load: 'high', icon: 'bolt', label: 'Calidad', title: `${ns}×${rep} (prueba de 1000 m)`, durMin: 25 + ns * 3,
            steps: [['Calentamiento', "15′ en {Z2} + movilidad y 3 rectas"], ['Bloque principal', `${ns}×${rep} en ${rep === '600 m' ? '{Z5}' : '{Z6}'} a ritmo de tu objetivo de 1000 m${rep === '600 m' ? ' o 1–2″/200 m más lento' : ''}`, true],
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
          const s = c.reload ? 3 : 5, pk = strengthPack(type, c);
          const items = p.oposType === 'bomberos'
            ? [['Press banca (técnica, peso de la prueba)', `${s}×5`], ['Dominadas', `${s} series al 70 % de tu máximo`], ['Trepa o remo con toalla', `${sets + 1}×6`], ['Peso muerto rumano', `${sets}×6`]]
            : p.oposType === 'local'
              ? [['Dominadas o flexiones (según bases)', `${s} series al 70 % de tu máximo`], ['Sentadilla con salto', `${sets}×8`], ['Abdominales', `${sets}×20`], ['Plancha', `${sets}×40″`]]
              : [['Dominadas (o suspensión en barra)', `${s} series al 70 % de tu máximo`], ['Remo invertido', `${sets}×10`], ['Saltos al cajón', `${sets}×6`], ['Plancha lateral', `${sets}×30″`]];
          // Los ejercicios de la prueba se mantienen; los complementos rotan A/B/C y progresan por bloques.
          if (pk.stage) items[0] = [items[0][0], items[0][1].replace('70 %', `${70 + 5 * Math.min(pk.stage, 2)} %`)];
          items.splice(2, 2, ...pk.items.slice(0, 3));
          return { type, kind: 'strength', load: 'mid', icon: 'dumbbell', label: 'Fuerza', title: `Fuerza de la oposición ${pk.pack.v}`, durMin: 50, items, strengthPack: pk.pack, note: pk.note };
        }
        case 'strength': case 'strength2': {
          const pk = strengthPack(type, c);
          return { type, kind: 'strength', load: type === 'strength' && pk.pack.focus === 'full' ? 'mid' : 'low', icon: 'dumbbell', label: 'Fuerza', title: pk.title, durMin: pk.pack.focus === 'maint' ? 40 : type === 'strength' ? 50 : 45,
            items: pk.items, strengthPack: pk.pack, note: pk.note };
        }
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
              ['Anota', 'La FC del final de cada bloque y en cuál dejas de poder decir frases: ese es tu Umbral'], ['Vuelta a la calma', "10′ en {Z1}"]],
            note: 'No es un 5 km a tope: para si notas que no controlas el esfuerzo.' };
        case 'race':
          return { type, kind: 'race', load: 'high', icon: 'flag', label: 'Carrera', title: p.raceName ? `Día de carrera: ${p.raceName}` : p.module === 'opos' ? 'Día del examen' : 'Día de carrera', durMin: 0,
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
        return [
          `≈1 h antes (≈${clamp(Math.round(kg), 50, 80)} g de hidratos): tostada grande de pan blanco con miel o mermelada + medio plátano + 400 ml de agua. Ensaya aquí tu desayuno de carrera.`,
          duringFuel(s, c)
        ];
      }
      if (QUALITY.has(s.type) || s.type === 'steptest') return [
        `≈1 h antes (≈${clamp(Math.round(kg * 0.5), 30, 45)} g de hidratos): 1 plátano maduro, o 2 biscotes con mermelada, o un yogur con miel. Poca grasa y poca fibra, y 300 ml de agua. ${duringFuel(s, c)}`
      ];
      return null;
    }
    // Avituallamiento escalonado por duración e intensidad.
    function duringFuel(s, c) {
      const min = s.durMin || 0, hard = QUALITY.has(s.type), trailHard = c.p.module === 'trail' && (s.dplus || 0) >= 800;
      if (min < 60 && !trailHard) return 'Durante: agua (y sales si hace calor); con menos de 60′ no hacen falta geles.';
      if (min <= 90 && !trailHard) return `Durante: agua con electrolitos a sorbos; un gel solo si es calidad dura${hard ? ' (hoy sí puede venir bien)' : ''} o vas justo de energía.`;
      const g = c.p.module === 'trail' && c.p.dist >= 42 ? '60–90 g' : '30–60 g';
      return `Durante: ${g} de hidratos por hora repartidos cada 30–45′ (1 gel, dátiles o membrillo cada toma) y 300–600 mg de sodio por hora; bebe a sorbos, más con calor.`;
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
      const list = raceList();
      if (list.some(r => r.date === dateKey)) return 'race';
      // Recuperación tras la carrera anterior (más días cuanto más larga).
      const prev = list.filter(r => r.date < dateKey).pop();
      if (prev) { const after = diffDays(prev.date, dateKey); if (after <= recoveryDays(prev, p)) return after === 1 || type === 'rest' ? 'rest' : 'recovery'; }
      // Semana de la siguiente carrera: menos volumen y sin series.
      const next = list.find(r => r.date > dateKey);
      if (next && diffDays(dateKey, next.date) <= 6) { if (type === 'long' || type === 'fondo') type = 'easy'; else if (QUALITY.has(type)) type = 'activation'; }
      if (type === 'rest') return type;
      // Vuelta de una lesión o enfermedad corta: unos días sin intensidad ni tirada larga.
      if (D.run && D.run.easeUntil && dateKey <= D.run.easeUntil && (QUALITY.has(type) || type === 'long')) return 'easy';
      if (phase === 'reload' && QUALITY.has(type)) return hardIdx % 2 === 0 ? 'fartlek' : 'technique';
      return type;
    }

    // Plan completo: del inicio del tramo a la carrera, semana a semana.
    //  · Base (≈40 %), Desarrollo (≈35 %), Específico (el resto) y Afinamiento (1–2 semanas).
    //  · La carga sube como mucho un 5 % por semana, con una semana de descarga cada 4.
    const mondayOf = k => addDays(k, -weekdayIdx(k));
    function legOf(k) {
      const list = raceList(), next = list.find(r => r.date >= k);
      if (!next) return null;
      const prev = list.filter(r => r.date < k).pop();
      let from = (D.run && D.run.startedAt) || k;
      if (prev && prev.date >= from) from = addDays(prev.date, 1);
      if (from > k) from = k;
      return { race: next, from };
    }
    // Sin carrera por delante: transición tras la última y bloques continuos de 4 semanas.
    function continuousWeek(k, p) {
      const list = raceList(), prev = list.filter(r => r.date < k).pop(), start = (D.run && D.run.startedAt) || k;
      const from = prev && prev.date >= start ? addDays(prev.date, 1) : start > k ? k : start;
      const j = Math.max(0, Math.round(diffDays(mondayOf(from), mondayOf(k)) / 7));
      const lv = startStep(p), lo = stepFactor(lv) * 0.85, hi = stepFactor(Math.min(6, lv + 3));
      const tw = prev && prev.date >= start ? (isLongRace(prev, p) ? 2 : 1) : 0;
      if (j < tw) return { race: null, j, n: 0, phase: 'transicion', load: Math.min(hi, lo * 1.1) * 0.85, deload: false, cyc: 0 };
      const c = j - tw, cyc = Math.floor(c / 4), wk = c % 4;
      const base = Math.min(hi, (tw ? Math.min(hi, lo * 1.1) : lo) * (1 + 0.03 * cyc));
      return { race: null, j, n: 0, phase: 'continuo', load: base * [1, 1.04, 1.08, 1][wk], deload: wk === 3, cyc, wk };
    }
    function macroWeek(k, p) {
      const leg = legOf(k);
      if (!leg) return D.run && D.run.status === 'active' ? continuousWeek(k, p) : null;
      const w0 = mondayOf(leg.from), n = Math.round(diffDays(w0, mondayOf(leg.race.date)) / 7) + 1, j = Math.round(diffDays(w0, mondayOf(k)) / 7);
      // Afinamiento de dos semanas salvo en 5K/10K, oposiciones o planes muy cortos.
      const km = leg.race.dist || (p.module === 'road' ? ROAD[p.roadDist].km : p.dist);
      const R = n - (n >= 8 && p.module !== 'opos' && !(p.module === 'road' && km < 15) ? 2 : 1);
      let phase = 'especifico';
      if (j >= R) phase = 'afinamiento';
      else if (R >= 4) { const nb = Math.round(R * 0.4), nd = Math.round(R * 0.35); phase = j < nb ? 'base' : j < nb + nd ? 'desarrollo' : 'especifico'; }
      const lv = startStep(p), lo = stepFactor(lv) * 0.85;
      const hi = Math.min(stepFactor(Math.min(6, lv + 3)), lo * Math.pow(1.05, Math.max(0, R - 1)));
      const x = R > 1 ? Math.min(j, R - 1) / (R - 1) : 1;
      // Afinamiento: la penúltima semana baja (en carreras largas ya lo hace taperMult) y la de carrera la deja fresca.
      const load = phase !== 'afinamiento' ? lo + (hi - lo) * x : j < n - 1 && !isLongRace(leg.race, p) ? hi * 0.8 : hi * 0.9;
      const deload = phase !== 'afinamiento' && j >= 2 && R >= 5 && (R - 1 - j) % 4 === 3;
      return { race: leg.race, j, n, phase, load, deload };
    }
    // En la fase de base, las series se cambian por calidad más suave.
    function macroType(type, mw, p) {
      if (mw.phase === 'transicion') return QUALITY.has(type) ? (p.module === 'opos' ? 'aerobic' : 'fartlek') : type === 'long' ? 'easy' : type;
      if (mw.phase !== 'base' || p.module === 'opos') return type;
      if (type === 'intervals' || type === 'threshold') return 'fartlek';
      return type;
    }
    // Las semanas futuras suponen que vas cumpliendo: el tope sube ≈8 % por semana (tiempo) y ≈10 % (D+).
    // Al cerrar cada mes se recalcula con lo que hayas hecho de verdad.
    function projectCap(cap, k, T) {
      if (!cap) return null;
      const wk = Math.max(0, Math.floor(diffDays(T, k) / 7));
      if (!wk) return cap;
      const [gt, gd] = cap.strict ? [1.05, 1.06] : [1.08, 1.1];
      return { ...cap, longMin: round5(cap.longMin * Math.pow(gt, wk)), dplus: Math.round(cap.dplus * Math.pow(gd, wk) / 50) * 50, projected: true };
    }
    const adjFactor = adj => 1 + 0.06 * clamp(adj || 0, -3, 0);

    function generateSessions(mk, p, phase, step, fromKey, adj = 0, bump = 0) {
      const reload = phase === 'reload';
      const f = stepFactor(step) * (reload ? 0.75 : 1);
      const firstWd = weekdayIdx(`${mk}-01`);
      const out = [];
      let hardIdx = 0;
      const weeks = Math.ceil((firstWd + daysInMonth(mk)) / 7);
      const T = todayKey(), cap0 = safetyCap(p), tWeeks = D.run && D.run.status === 'active' ? testWeeks(p) : new Set(), tDone = new Set();
      const brakes = new Map(), brakeOf = r => { if (!brakes.has(r.id)) brakes.set(r.id, antiBlowout(r, T)); return brakes.get(r.id); };
      for (let d = 1; d <= daysInMonth(mk); d++) {
        const k = `${mk}-${pad(d)}`;
        if (fromKey && k < fromKey) continue;
        const wi = Math.floor((firstWd + d - 1) / 7);
        const pk = profileFor(k, p); // objetivo: la siguiente carrera registrada
        const mw = macroWeek(k, pk);
        let type = planTypeFor(k, pk, phase, firstWd, mk, hardIdx);
        if (QUALITY.has(layoutFor(p)[weekdayIdx(k)])) hardIdx++;
        if (type === 'rest') continue;
        const vac = vacationOn(k);
        if (vac && vac.mode === 'off' && type !== 'race') continue;
        if (mw) type = macroType(type, mw, pk);
        const rp = type === 'race' ? null : returnRampFor(k);
        // Vacaciones flexibles y vuelta de vacaciones: sin calidad; en flex, todo suave y opcional.
        if (vac && type !== 'race') type = QUALITY.has(type) || type === 'long' || type === 'fondo' ? (p.module === 'opos' ? 'aerobic' : 'easy') : /strength/.test(type) ? 'technique' : type;
        else if (rp && rp.noQ && QUALITY.has(type)) type = p.module === 'opos' ? 'aerobic' : 'fartlek';
        // Simulacro de oposición en la 3.ª semana de los meses normales.
        if (p.module === 'opos' && type === 'speed' && wi === 2 && weeks >= 4 && ['build', 'consolidate', 'plan'].includes(phase)) type = 'mock';
        const cap = projectCap(cap0, k, T);
        const cyc = mw ? (mw.cyc != null ? mw.cyc : Math.floor(mw.j / 4)) : step;
        const vx = { v: (mw ? mw.j : wi) % 3, blk: mw ? mw.phase : '', deload: Boolean(mw ? mw.deload : weekMult(wi, phase) < 0.9),
          cyc, sv: ((mw ? mw.j : wi) + cyc) % 3, bump, clash: strengthClash(k, pk) };
        // Progresión continua (sin estancarse): cada bloque de 4 semanas la calidad gana densidad aunque el volumen llegue a su techo.
        const dens = QUALITY.has(type) && !reload && !(mw && (mw.deload || mw.phase === 'afinamiento' || mw.phase === 'transicion')) ? (1 + 0.03 * Math.min(cyc, 6)) * (bump ? 1.05 : 1) : 1;
        // Edición anterior: solo en las sesiones clave del bloque específico (nunca en descarga, afinamiento, vacaciones, vuelta ni test).
        const bk = mw && mw.race && hasPrev(mw.race) && mw.phase === 'especifico' && !mw.deload && !vac && !rp && type !== 'race' && (QUALITY.has(type) || type === 'long') ? brakeOf(mw.race) : null;
        // Nunca calidad más dura y tirada larga más larga en la misma semana: se alternan por semanas.
        const bkOn = bk ? (bk.push < 1 || (type === 'long') === (mw.j % 2 === 0)) : false;
        const rf = (vac ? 0.6 : 1) * (rp ? (type === 'long' ? rp.longF : rp.f) : 1) * (bkOn ? bk.push : 1);
        const c = mw ? ctxFor(pk, mw.load * adjFactor(adj) * (reload ? 0.75 : 1) * taperMult(k, pk) * dens * rf, mw.deload ? 0.82 : 1, reload, cap, vx)
          : ctxFor(pk, f * taperMult(k, pk) * dens * rf, weekMult(wi, phase), reload, cap, vx);
        // El test ocupa un día de calidad (también el que la base pasa a fartlek).
        const tk = (QUALITY.has(type) || (type === 'fartlek' && QUALITY.has(layoutFor(p)[weekdayIdx(k)]))) && !vac && !rp && mw && tWeeks.has(mondayOf(k)) && !tDone.has(mondayOf(k)) ? testKindFor(pk, mw) : null;
        if (tk) tDone.add(mondayOf(k));
        let s = tk ? makeTestSession(tk, c) : makeSession(type, c);
        if (vac) { s.note = (s.note ? s.note + ' ' : '') + 'Vacaciones flexibles: opcional, suave y sin reloj.'; s.opt = true; s.why = 'vacaciones'; }
        else if (rp) { s.note = (s.note ? s.note + ' ' : '') + `Vuelta de vacaciones (${rp.label}): carga al ${Math.round(rp.f * 100)} %${rp.noQ ? ', aún sin series' : ''}.`; s.why = 'vuelta'; }
        if (vx.deload && s.kind !== 'strength' && s.type !== 'race') s.note = (s.note ? s.note + ' ' : '') + deloadNote(s, pk);
        s.dur = s.type === 'race' ? '' : s.kind === 'strength' ? `${s.durMin}′` : `≈ ${hm(s.durMin)}`;
        s.fuel = fuelFor(s, c);
        if (bk && !tk) {
          s.note = (s.note ? s.note + ' ' : '') + brakeNote(bk, type === 'long', bkOn);
          s.prevRef = bk.prev; s.brake = bk.status;
        }
        if (injuryActive() && k >= todayKey() && k <= addDays(todayKey(), 10) && (!D.injury.since || k >= D.injury.since)) s = buildInjuryAlternative({ date: k, ...s }, D.injury, cap);
        if (s.kind === 'cross' || s.alt) { delete s.prevRef; delete s.brake; }
        out.push({ id: newId(), date: k, orig: k, week: wi, ...s, pw: mw ? mw.j + 1 : 0, pwN: mw ? mw.n : 0, blk: mw ? mw.phase : '',
          done: false, doneAt: null, late: false, feel: null, feelAt: null, feelLate: false, mt: Date.now() });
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
      const adj = clamp(prog.adj || 0, -3, 0);
      const sessions = generateSessions(mk, p, prog.phase, prog.step, fromKey, adj, prog.bump ? 1 : 0);
      addStepTest(sessions, prog);
      D.months[mk] = {
        key: mk, createdAt: Date.now(), from: fromKey || `${mk}-01`, phase: prog.phase, step: prog.step,
        factor: +(stepFactor(prog.step) * (prog.phase === 'reload' ? 0.75 : 1)).toFixed(2),
        module: p.module, goal: goalLabel(p), days: p.days, sessions,
        closed: false, closedAt: null, evaluation: null, basedOn: prog.basedOn || null, redoneAt: null, planName: runName(),
        forecast: Boolean(prog.forecast), adj, gen: 2, bump: prog.bump ? 1 : 0
      };
      if (!prog.forecast) logEvent('month_new', { month: mk, phase: prog.phase, sessions: sessions.length });
      return D.months[mk];
    }

    // Rehace solo lo pendiente desde mañana, con la misma fase y nivel.
    // Si una tirada se pasó a llano y se rehace el plan, la nueva del mismo día sigue en llano.
    function keepFlat(oldList, fresh) {
      const flats = new Set(oldList.filter(s => s.flat).map(s => s.date));
      fresh.forEach(s => { if (flats.has(s.date) && s.kind === 'long') s.flat = true; });
    }
    function redoFromTomorrow(mk) {
      const m = D.months[mk];
      if (!m) return 0;
      // Rehace el mes desde mañana y los meses previstos; lo hecho, con actividad, con sensación o fijado no se toca.
      const n = reconcileFutureSessions(D, { reason: 'rehacer' });
      m.redoneAt = Date.now();
      logEvent('plan_redo', { month: mk });
      return n;
    }

    /* ================= Reajuste de lo futuro (sin congelación rígida) ================= */
    // Lo que el corredor ya ha tocado nunca se cambia: hecha, con actividad del reloj, con sensación, fijada o entreno extra.
    // Tampoco revive nada que esté en «deleted» (120 días).
    function protectedWhy(s, plan = D) {
      if (s.act || s.activityId) return 'con actividad';
      if (s.done) return 'hecha';
      if (s.pinned) return 'fijada';
      if (s.feel) return 'con sensación';
      if (s.extra) return 'entreno extra';
      if (plan.deleted && plan.deleted[s.id]) return 'borrada';
      return '';
    }
    const sameSession = (a, b) => a.type === b.type && a.title === b.title && a.durMin === b.durMin && (a.note || '') === (b.note || '') && (a.dplus || 0) === (b.dplus || 0) && Boolean(a.impact) === Boolean(b.impact);
    // Recalcula las sesiones futuras (date > hoy) de los meses abiertos con el perfil, las vacaciones y la lesión actuales.
    //  ctx: { from, months: [claves], reason }. Devuelve cuántas sesiones cambian y guarda plan.lastReconcileLog.
    function reconcileFutureSessions(plan = D, ctx = {}) {
      const T = todayKey(), from = ctx.from && ctx.from > T ? ctx.from : addDays(T, 1);
      const base = lastFixed();
      const log = { at: Date.now(), reason: String(ctx.reason || 'perfil').slice(0, 40), from, changed: [], added: [], removed: [], kept: [] };
      const L = 80, push = (arr, x) => { if (arr.length < L) arr.push(x); };
      let n = 0;
      Object.keys(plan.months).sort().forEach(k => {
        const m = plan.months[k];
        if (!m || m.closed || lastDayKey(k) < from || (ctx.months && !ctx.months.includes(k))) return;
        const start = from > `${k}-01` ? from : `${k}-01`;
        const prog = m.forecast ? { phase: 'plan', step: base ? base.step : m.step, adj: base ? base.adj : m.adj, bump: 0 }
          : { phase: m.phase, step: m.step, adj: m.adj, bump: m.bump };
        const fresh = generateSessions(k, plan.profile, prog.phase, prog.step, start, prog.adj, prog.bump);
        const future = m.sessions.filter(s => s.date >= start);
        const keep = future.filter(s => protectedWhy(s, plan));
        keep.forEach(s => push(log.kept, { id: s.id, date: s.date, title: s.title, why: protectedWhy(s, plan) }));
        const takenDays = new Set(keep.filter(s => !s.extra).map(s => s.date));
        const oldByDate = new Map(future.filter(s => !keep.includes(s) && !s.extra).map(s => [s.date, s]));
        keepFlat([...oldByDate.values()], fresh);
        const next = [];
        fresh.forEach(s => {
          if (takenDays.has(s.date)) return;
          const o = oldByDate.get(s.date);
          if (o) {
            oldByDate.delete(s.date);
            if (sameSession(o, s)) { next.push(o); return; }
            if (!plan.deleted[o.id]) s.id = o.id; // mismo día: conserva el id (no se acumulan borrados)
            push(log.changed, { date: s.date, from: o.title, to: s.title, why: s.why || '' });
          } else push(log.added, { date: s.date, to: s.title, why: s.why || '' });
          if (plan.deleted[s.id]) s.id = newId();
          n++; next.push(s);
        });
        oldByDate.forEach(o => { plan.deleted[o.id] = Date.now(); push(log.removed, { date: o.date, from: o.title }); n++; });
        m.sessions = [...m.sessions.filter(s => s.date < start), ...keep, ...next].sort((a, b) => a.date.localeCompare(b.date));
        m.module = plan.profile.module; m.goal = goalLabel(plan.profile); m.days = plan.profile.days; m.gen = 2;
        if (!m.forecast) m.redoneAt = Date.now();
        else Object.assign(m, { phase: 'plan', step: prog.step, adj: prog.adj, factor: +stepFactor(prog.step).toFixed(2), planName: runName() });
      });
      log.n = n;
      plan.lastReconcileLog = log;
      return n;
    }

    /* ================= Lesión: alternativas sin impacto ================= */
    // injury: { active, area, painLevel 0–10, last24hOk, since, mt }. Sustituye el impacto según el dolor y las últimas 24 h.
    // Las alternativas no son carrera (kind «cross», impact «none» o «low»): no cuentan para el tope de seguridad.
    const CROSS = {
      bike: { name: 'Bici suave', icon: 'activity', impact: 'none', k: 1.15 },
      swim: { name: 'Natación', icon: 'activity', impact: 'none', k: 0.8 },
      aquajog: { name: 'Aquajogging', icon: 'activity', impact: 'none', k: 1 },
      elliptical: { name: 'Elíptica', icon: 'activity', impact: 'low', k: 1 },
      row: { name: 'Remo', icon: 'activity', impact: 'low', k: 0.8 },
      gym: { name: 'Fuerza adaptada', icon: 'dumbbell', impact: 'none', k: 1 },
      mobility: { name: 'Movilidad o descanso', icon: 'leaf', impact: 'none', k: 1 }
    };
    const injuryActive = (inj = D.injury) => Boolean(inj && inj.active && (Number(inj.painLevel) > 0 || inj.last24hOk === false));
    function buildInjuryAlternative(session, injury, cap = null) {
      const s = session;
      if (!s || !injury || s.type === 'race' || s.extra) return s;
      const pain = clamp(Math.round(Number(injury.painLevel) || 0), 0, 10), ok24 = injury.last24hOk !== false;
      if (pain === 0 && ok24) return s;
      const hard = s.kind === 'hard', long = s.kind === 'long', str = s.kind === 'strength';
      const odd = parseKey(s.date).getDate() % 2 === 1;
      let t;
      if (pain >= 7 || (pain >= 5 && !ok24)) t = 'mobility';
      else if (str) t = 'gym';
      else if (pain >= 4 || !ok24) t = hard ? 'aquajog' : long ? 'bike' : odd ? 'swim' : 'bike';
      else t = hard || long ? 'bike' : odd ? 'elliptical' : 'row';
      const X = CROSS[t];
      let dur = Math.round((s.durMin || 45) * X.k / 5) * 5, steps = null, items = null, title, note, load = 'low', kind = 'cross';
      // Impacto bajo (elíptica): no más largo que el tope de carrera; sin impacto, sin tope (no es carrera).
      if (X.impact === 'low' && cap && cap.longMin) dur = Math.min(dur, cap.longMin);
      dur = clamp(dur, t === 'mobility' ? 15 : 20, long ? 180 : 90);
      if (t === 'mobility') {
        dur = 20; title = 'Movilidad suave o descanso';
        steps = [['Movilidad', '10′ de movilidad sin dolor (cadera, tobillo, columna)', true], ['Respiración', '5′ tumbado, respiración lenta'], ['Final', '5′ de paseo si no duele']];
        note = `Dolor ${pain}/10${ok24 ? '' : ' y peor en las últimas 24 h'}: hoy nada de carga. Si el dolor no baja en 48–72 h, consulta con un fisio o médico.`;
      } else if (t === 'gym') {
        kind = 'strength'; title = 'Fuerza adaptada sin impacto';
        items = [['Remo con banda o mancuerna', '3×10–12'], ['Flexiones (inclinadas si hace falta)', '3×8–12'], ['Press de hombros', '3×10'],
          ['Pallof press', '3×10 por lado'], ['Dead bug', '3×8 por lado'], [pain <= 3 ? 'Isometría de la zona (sin dolor)' : 'Puente de glúteo', pain <= 3 ? '5×30–45″' : '3×12']];
        note = 'Lesión: sin saltos ni excéntricos de la zona afectada; todo sin dolor (máximo 2–3/10 durante y nada al día siguiente).';
      } else {
        load = hard ? 'mid' : 'low';
        title = hard ? `${X.name} · intervalos` : long ? `${X.name} larga` : X.name;
        steps = hard ? [['Calentamiento', `10′ ${X.name.toLowerCase()} en {Z1}–{Z2}`], ['Bloque principal', `6×3′ en {Z3}–{Z4} con 2′ suaves`, true], ['Vuelta a la calma', `10′ en {Z1}`]]
          : [['Calentamiento', `10′ en {Z1}`], ['Bloque principal', `${Math.max(10, dur - 15)}′ en {Z2} continuo`, true], ['Final', `5′ en {Z1}`]];
        note = `Sustituye a «${s.title}» por la lesión (dolor ${pain}/10${ok24 ? '' : ', peor en 24 h'}): mantiene el motor aeróbico ${X.impact === 'none' ? 'sin impacto' : 'con poco impacto'}. Si duele, para.${cite('dicharry')}`;
      }
      return { ...s, type: t, kind, load, icon: X.icon, label: 'Alternativa', title, durMin: dur, dur: kind === 'strength' ? `${dur}′` : `≈ ${hm(dur)}`,
        steps, items, note, fuel: null, dplus: 0, capped: false, flat: false, strengthPack: null, impact: X.impact, alt: s.alt || s.type, why: 'lesión' };
    }

    /* ================= Vacaciones y vuelta progresiva ================= */
    // vacations: [{ id, startDate, endDate, mode: 'off' | 'flex', mt }]. «off»: sin entrenos; «flex»: rodajes suaves opcionales.
    function normalizeVacation(v) {
      if (!v || typeof v !== 'object' || !isDateKey(v.startDate) || !isDateKey(v.endDate) || v.endDate < v.startDate) return null;
      return { id: String(v.id || newId()).slice(0, 40), startDate: v.startDate, endDate: v.endDate, mode: v.mode === 'flex' ? 'flex' : 'off', mt: Number(v.mt) || 0 };
    }
    const vacationsOf = (plan = D) => (Array.isArray(plan.vacations) ? plan.vacations : []).filter(v => !(plan.deleted && plan.deleted[v.id]));
    const vacationOn = k => vacationsOf().find(v => k >= v.startDate && k <= v.endDate) || null;
    // Escalones de la vuelta según lo largo del parón (en «flex» cuenta la mitad):
    //  2–3 días · ~1 semana · ~15 días · ~1 mes. f = volumen de partida, que sube lineal hasta 1 al final de la rampa.
    const RAMPS = [
      { min: 21, days: 21, f: 0.65, longF: 0.6, noQ: 10, label: 'un mes' },
      { min: 10, days: 10, f: 0.75, longF: 0.7, noQ: 7, label: '15 días' },
      { min: 4, days: 5, f: 0.85, longF: 0.8, noQ: 3, label: 'una semana' },
      { min: 2, days: 2, f: 0.9, longF: 0.9, noQ: 1, label: '2–3 días' }
    ];
    function rampOf(v) {
      const len = diffDays(v.startDate, v.endDate) + 1, eff = v.mode === 'flex' ? Math.floor(len / 2) : len;
      const r = RAMPS.find(x => eff >= x.min);
      return r ? { ...r, len, from: addDays(v.endDate, 1), to: addDays(v.endDate, r.days) } : null;
    }
    // Ajuste del día k si cae en la vuelta de unas vacaciones (la más reciente manda).
    function returnRampFor(k) {
      let best = null;
      vacationsOf().forEach(v => {
        const r = rampOf(v);
        if (r && k >= r.from && k <= r.to && (!best || r.from > best.from)) best = r;
      });
      if (!best) return null;
      const i = diffDays(best.from, k), x = best.days > 1 ? i / (best.days - 1) : 1;
      return { f: best.f + (1 - best.f) * x, longF: best.longF + (1 - best.longF) * x, noQ: i < best.noQ, label: best.label };
    }
    // Aplica unas vacaciones nuevas o editadas: rehace lo futuro (respeta lo hecho y lo fijado) y devuelve la rampa de vuelta.
    function applyReturnRamp(vac, plan = D) {
      const v = normalizeVacation(vac);
      if (!v) return null;
      v.mt = Date.now();
      plan.vacations = [...vacationsOf(plan).filter(x => x.id !== v.id), v].sort((a, b) => a.startDate.localeCompare(b.startDate)).slice(-40);
      const n = reconcileFutureSessions(plan, { reason: 'vacaciones', from: v.startDate });
      return { vacation: v, ramp: rampOf(v), changed: n };
    }


    /* ================= Tests de calibración contextuales ================= */
    // El entrenador programa un test (isTest) solo en huecos desahogados: semana 2 de la base o la semana siguiente
    // a una descarga cada 8 semanas del plan continuo. Nunca entre carreras encadenadas, con lesión ni en la vuelta de vacaciones.
    const TESTS = {
      '5k': { name: 'Test de 5 km', who: 'daniels' },
      lt20: { name: 'Test de umbral de 30′', who: 'friel' },
      hill_test: { name: 'Test en subida de 20′', who: 'uphill' },
      fartlek_15_20: { name: 'Control de eficiencia (fartlek 15–20′)', who: 'seiler' },
      '1k_op': { name: 'Test de 1000 m', who: 'physio' },
      custom: { name: 'Test libre', who: 'physio' }
    };
    function testKindFor(p, mw) {
      if (p.module === 'opos') return '1k_op';
      if (levelKey(computeLevelIndex(p)) === 'base') return 'fartlek_15_20';
      if (p.module === 'road') return ['5k', '10k'].includes(p.roadDist) ? '5k' : 'lt20';
      const mountain = p.elev >= 1000 || p.dist >= 42;
      return mw.phase === 'base' ? (mountain ? 'hill_test' : 'lt20') : ((mw.cyc || 0) % 4 === 1 ? 'lt20' : mountain ? 'hill_test' : 'lt20');
    }
    // Semanas de test del año: 1 o 2 tests al año (perfil), en las semanas más tranquilas que el entrenador encuentra.
    //  · Tranquila: sin carrera en las 6 semanas anteriores ni en las 4 siguientes, sin descarga, sin afinamiento ni
    //    bloque específico, sin lesión, sin vacaciones ni su vuelta. Mejor la base y la semana tras una descarga.
    //  · Separación: con 2 al año, entre 26 y 32 semanas; con 1 al año, entre 52 y 65. Así nunca hay más de los elegidos en 12 meses.
    function testWeekScore(m, p) {
      const k = addDays(m, 1), pk = profileFor(k, p), mw = macroWeek(k, pk);
      if (!mw || mw.deload || ['afinamiento', 'especifico', 'transicion'].includes(mw.phase)) return 0;
      const list = raceList(), end = addDays(m, 6);
      if (list.some(r => r.date >= addDays(m, -42) && r.date <= addDays(end, 28))) return 0;
      if (injuryActive() && m <= addDays(todayKey(), 28)) return 0;
      if (D.run && D.run.easeUntil && m <= addDays(D.run.easeUntil, 7)) return 0;
      if (vacationsOf().some(v => v.startDate <= end && addDays(v.endDate, 14) >= m) || returnRampFor(k)) return 0;
      if (!layoutFor(pk).some(t => QUALITY.has(t))) return 0;
      if (mw.phase === 'base') return mw.j >= 1 && mw.j <= 3 ? 4 : 3;
      if (mw.phase === 'continuo') return mw.wk === 0 ? 3 : 2;
      return 1; // desarrollo
    }
    function testWeeks(p = D.profile) {
      const n = p.testsPerYear === 1 ? 1 : 2, P = n === 2 ? 26 : 52;
      const T = todayKey(), start = mondayOf((D.run && D.run.startedAt) || T), now = mondayOf(T), H = planHorizon() || addDays(T, 365);
      const done = Object.values(D.months).flatMap(m => m.sessions).filter(s => s.isTest && s.done).map(s => mondayOf(s.date)).sort();
      const out = [];
      let last = done.length ? done[done.length - 1] : null, guard = 0;
      while (guard++ < 12) {
        // Primer test: en los primeros 3 (2 al año) o 6 meses (1 al año). Después, a la distancia que toca del anterior.
        let from = last ? addDays(last, P * 7) : addDays(start, 7);
        let to = last ? addDays(last, Math.round(P * 1.25) * 7) : addDays(start, Math.round(P / 2) * 7);
        if (from < now) from = now;
        if (to < from) to = addDays(from, Math.round(P * 0.46) * 7);
        if (from > H) break;
        // Gana la semana más tranquila; a igualdad, la más cercana a los 6 (o 12) meses del anterior.
        const target = from;
        let best = null;
        for (let m = from; m <= to && m <= H; m = addDays(m, 7)) {
          const sc = testWeekScore(m, p), dist = Math.abs(diffDays(target, m));
          if (sc && (!best || sc > best.sc || (sc === best.sc && dist < best.dist))) best = { m, sc, dist };
        }
        if (!best) { last = to; continue; } // ventana sin hueco tranquilo: se busca en la siguiente
        out.push(best.m); last = best.m;
      }
      return new Set(out);
    }
    function makeTestSession(test, c) {
      const T = TESTS[test] || TESTS.custom, why = `El entrenador lo ha puesto en una semana tranquila (sin carreras cerca ni descarga); ${D.profile.testsPerYear === 1 ? 'haces 1 test al año' : 'haces 2 tests al año'}.`, file = ' ' + why + ' Al terminar, sube el archivo del reloj (.fit, .gpx o .tcx): con él se propone tu FC y ritmo de umbral y las zonas Z1–Z6.' + cite(T.who);
      const base = { type: 'test', isTest: true, test, kind: 'hard', load: 'high', icon: 'target', label: 'Test', title: T.name };
      switch (test) {
        case '5k': return { ...base, durMin: 50, steps: [['Calentamiento', "15′ en {Z1}–{Z2} + 4 rectas"], ['Test', '5 km en llano lo más rápido que puedas sostener, a ritmo uniforme', true], ['Vuelta a la calma', "10′ en {Z1}"]],
          note: 'Descansado y en llano (pista o asfalto).' + file };
        case 'lt20': return { ...base, durMin: 55, steps: [['Calentamiento', "15′ en {Z1}–{Z2}"], ['Test', '30′ solo, al máximo esfuerzo que puedas mantener; pulsa vuelta a los 10′', true], ['Vuelta a la calma', "10′ en {Z1}"]],
          note: 'La FC media de los últimos 20′ es tu FC de umbral (Friel).' + file };
        case 'hill_test': return { ...base, durMin: 55, steps: [['Calentamiento', "15′ en {Z1}–{Z2}"], ['Test', '20′ de subida continua (6–12 %) al máximo esfuerzo estable, sin bastones', true], ['Vuelta a la calma', "Bajada suave + 10′ en {Z1}"]],
          note: 'Mide la FC de umbral en subida y tu velocidad vertical (m/h).' + file };
        case 'fartlek_15_20': return { ...base, load: 'mid', durMin: 50, steps: [['Calentamiento', "10′ en {Z1}"], ['Control', "20′ en {Z2} a FC estable, en llano", true], ['Fartlek', "15′: 1′ en {Z4} / 1′ en {Z2}"], ['Vuelta a la calma', "5′ en {Z1}"]],
          note: 'Test suave: compara metros por latido y desacople con las semanas anteriores; no cambia las zonas.' + file };
        case '1k_op': return { ...base, durMin: 40, steps: [['Calentamiento', "20′ en {Z1}–{Z2} + 4 progresivos"], ['Test', '1000 m a tope en pista, como en la prueba', true], ['Vuelta a la calma', "10′ en {Z1}"]],
          note: 'Se registra como marca de 1 km y ajusta los ritmos de las series.' + file };
        default: return { ...base, test: 'custom', durMin: 45, steps: [['Calentamiento', "15′ en {Z1}–{Z2}"], ['Test', '20′ o más al máximo esfuerzo estable', true], ['Vuelta a la calma', "10′ en {Z1}"]], note: 'Test libre.' + file };
      }
    }
    // Propuesta de FC y ritmo de umbral y zonas a partir del test y de su actividad (sin archivo: pendiente, no se toca nada a ciegas).
    function testProposalFor(s, a, p = D.profile) {
      const cur = { lthr: lthrOf(p), ltPace: ltPaceOf(p), hrZ: hrBounds(p), paceZ: paceBounds(p) };
      const out = { id: `test-${s.id}`, sessionId: s.id, test: s.test || 'custom', date: s.date, actId: a ? a.id : null, cur, mt: Date.now(), notes: [] };
      if (!a) return { ...out, status: 'pending_file', notes: ['Pendiente de archivo: sube el .fit, .gpx o .tcx del test para calcular tus zonas. Mientras tanto no se cambia nada.'] };
      const b = a.best || {}, e = a.eff || null, hilly = a.distM > 0 && a.ascM / (a.distM / 1000) >= 15;
      out.metrics = { sec: a.durSec, km: Math.round(a.distM / 100) / 10, hr: a.avgHr, pace: e ? e.p : null, dec: e ? e.dec : null, ef: e ? e.ef : null };
      let lthr = null, ltPace = null, mark = null, approx = false;
      const paceOf = w => (w && w.d > 0 ? Math.round(w.sec / (w.d / 1000)) : null);
      switch (out.test) {
        case '5k': if (b.k5) { ltPace = Math.round(b.k5.sec / 5 * 1.065); lthr = b.k5.hr ? Math.round(b.k5.hr / 1.03) : null; mark = { key: 'k5', sec: b.k5.sec }; } break;
        case 'lt20': if (b.l20) { lthr = b.l20.hr || null; ltPace = hilly ? null : paceOf(b.l20); } break;
        case 'hill_test': if (b.c20 && b.c20.hr) { lthr = Math.round(b.c20.hr * 0.98); approx = true; out.metrics.vam = Math.round(b.c20.up * 3600 / b.c20.sec); out.notes.push(`Velocidad vertical: ${out.metrics.vam} m/h.`); } break;
        case '1k_op': if (b.k1) { ltPace = Math.round(b.k1.sec * 1.2); approx = true; mark = { key: 'k1', sec: b.k1.sec }; } break;
        case 'fartlek_15_20': break;
        default: if (b.w20 && b.w20.hr) { lthr = Math.round(b.w20.hr * 0.97); ltPace = hilly ? null : Math.round(paceOf(b.w20) * 1.03); approx = true; }
      }
      // FC imposible (¿banda mal puesta?): el tramo entero no es fiable.
      if (lthr != null && !(lthr >= 110 && lthr <= Math.min(215, hrMax(p) + 5))) { lthr = null; ltPace = null; mark = null; out.notes.push('La FC del tramo no es creíble (¿banda o sensor mal colocados?).'); }
      if (ltPace != null && !(ltPace >= 150 && ltPace <= 600)) ltPace = null;
      if (out.test === 'fartlek_15_20') return { ...out, status: 'check', notes: [`Control: ${e ? `${dec1(e.ef)} m/latido${e.dec != null ? ` · desacople ${dec1(e.dec)} %` : ''}` : 'sin pulso o distancia suficientes'}. Las zonas no cambian.`] };
      if (lthr == null && ltPace == null) return { ...out, status: 'no_data', notes: ['El archivo no tiene el tramo del test con pulso y distancia suficientes: no se cambian las zonas.'] };
      const q = { ...p, lthr: lthr || cur.lthr, ltPace: ltPace || cur.ltPace };
      const proposed = { lthr: lthr || null, ltPace: ltPace || null, hrZ: lthr ? hrBoundsStd(q) : null, paceZ: ltPace ? paceBoundsStd(q) : null };
      if (lthr && cur.lthr && Math.abs(lthr / cur.lthr - 1) > 0.06) out.notes.push('La FC de umbral cambia más de un 6 %: revísala o edítala antes de aplicar.');
      if (ltPace && cur.ltPace && Math.abs(ltPace / cur.ltPace - 1) > 0.08) out.notes.push('El ritmo umbral cambia más de un 8 %: revísalo o edítalo antes de aplicar.');
      if (approx) out.notes.push('Estimación aproximada para este tipo de test: valídala con cómo te sientes en las próximas series.');
      return { ...out, status: 'ready', proposed, mark, approx };
    }
    function normalizeTest(t) {
      if (!t || typeof t !== 'object' || typeof t.sessionId !== 'string' || !['pending_file', 'ready', 'check', 'no_data', 'applied', 'kept'].includes(t.status)) return null;
      return { ...t, id: String(t.id || `test-${t.sessionId}`).slice(0, 50), test: TESTS[t.test] ? t.test : 'custom', notes: Array.isArray(t.notes) ? t.notes.slice(0, 6).map(String) : [], mt: Number(t.mt) || 0 };
    }
    // Crea o completa las propuestas de los tests hechos (últimos 60 días). Devuelve true si cambia algo.
    function syncTestProposals() {
      if (!Array.isArray(D.tests)) D.tests = [];
      const from = addDays(todayKey(), -60);
      let changed = false;
      Object.values(D.months).forEach(m => m.sessions.forEach(s => {
        if (!s.isTest || s.date < from) return;
        const i = D.tests.findIndex(t => t.sessionId === s.id), t = D.tests[i];
        const a = s.act && typeof findActivity === 'function' ? findActivity(s.act) : null;
        if (!s.done) { if (t && ['pending_file', 'ready', 'check', 'no_data'].includes(t.status)) { D.tests.splice(i, 1); changed = true; } return; }
        if (!t) { D.tests.push(testProposalFor(s, a)); changed = true; }
        else if (a && (t.status === 'pending_file' || (t.actId !== a.id && !['applied', 'kept'].includes(t.status)))) { D.tests[i] = testProposalFor(s, a); changed = true; }
      }));
      if (D.tests.length > 30) D.tests = D.tests.slice(-30);
      return changed;
    }
    const pendingTest = () => (D.tests || []).filter(t => t.status === 'ready' || t.status === 'pending_file').pop() || null;
    // Aplica la propuesta (opcionalmente editada) y rehace lo futuro respetando lo hecho y lo fijado.
    function applyTestProposal(id, edits = {}) {
      const t = (D.tests || []).find(x => x.id === id);
      if (!t || t.status !== 'ready') return null;
      const p = D.profile, v = { ...t.proposed };
      if (edits.lthr != null) v.lthr = Number(edits.lthr) >= 100 && Number(edits.lthr) <= 220 ? Math.round(Number(edits.lthr)) : v.lthr;
      if (edits.ltPace != null) v.ltPace = Number(edits.ltPace) >= 150 && Number(edits.ltPace) <= 600 ? Math.round(Number(edits.ltPace)) : v.ltPace;
      if (edits.lthr != null && !edits.hrZ && v.lthr) v.hrZ = hrBoundsStd({ ...p, lthr: v.lthr });
      if (edits.ltPace != null && !edits.paceZ && v.ltPace) v.paceZ = paceBoundsStd({ ...p, ltPace: v.ltPace });
      if (edits.hrZ) v.hrZ = validHrZ(edits.hrZ) || v.hrZ;
      if (edits.paceZ) v.paceZ = validPaceZ(edits.paceZ) || v.paceZ;
      if (v.lthr) { p.lthr = v.lthr; p.hrZ = validHrZ(v.hrZ) || null; }
      if (v.ltPace) { p.ltPace = v.ltPace; p.paceZ = validPaceZ(v.paceZ) || null; }
      p.updatedAt = Date.now();
      if (t.mark && MARKS[t.mark.key] && t.mark.sec > 0) {
        const time = t.mark.sec >= 3600 ? `${Math.floor(t.mark.sec / 3600)}:${pad(Math.floor(t.mark.sec % 3600 / 60))}:${pad(t.mark.sec % 60)}` : `${Math.floor(t.mark.sec / 60)}:${pad(t.mark.sec % 60)}`;
        D.marks.push({ id: newId(), key: t.mark.key, date: t.date, time, sec: t.mark.sec });
        const old = parseTimeToSec(p.prs[t.mark.key]);
        if (!old || t.mark.sec < old) p.prs[t.mark.key] = time;
      }
      Object.assign(t, { status: 'applied', applied: v, appliedAt: Date.now(), mt: Date.now() });
      return reconcileFutureSessions(D, { reason: 'test' });
    }
    function keepTestProposal(id) {
      const t = (D.tests || []).find(x => x.id === id);
      if (!t) return false;
      Object.assign(t, { status: 'kept', mt: Date.now() });
      return true;
    }

    /* ================= Evaluación del mes ================= */
    // Vencidas: las anteriores a upTo; la del propio día solo cuenta si ya está hecha.
    function monthStats(m, upTo = todayKey()) {
      const plan = m.sessions.filter(s => !s.extra && !(s.opt && !s.done));
      const due = plan.filter(s => s.date < upTo || (s.date === upTo && s.done));
      const done = plan.filter(s => s.done);
      const feels = [...plan].filter(s => s.feel).sort((a, b) => a.date.localeCompare(b.date));
      let streak = 0, maxStreak = 0;
      feels.forEach(s => { streak = s.feel <= 2 ? streak + 1 : 0; maxStreak = Math.max(maxStreak, streak); });
      const neg = feels.filter(s => s.feel <= 2).length;
      return {
        total: plan.length, extra: m.sessions.length - plan.length, due: due.length, done: done.length,
        doneOnTime: done.filter(s => !s.late).length, late: done.filter(s => s.late).length,
        compliance: due.length ? Math.min(1, done.length / due.length) : null,
        feels: feels.length, avgFeel: feels.length ? feels.reduce((a, s) => a + s.feel, 0) / feels.length : null,
        neg, negShare: feels.length ? neg / feels.length : 0, negStreak: maxStreak,
        missed: due.filter(s => !s.done && s.date < upTo).length,
        keyDue: due.filter(s => s.kind === 'hard' || s.kind === 'long').length,
        keyMissed: due.filter(s => (s.kind === 'hard' || s.kind === 'long') && !s.done && s.date < upTo).length,
        longMissed: due.filter(s => s.kind === 'long' && !s.done && s.date < upTo).length,
        tailNeg: (() => { let n = 0; for (let i = feels.length - 1; i >= 0 && feels[i].feel <= 2; i--) n++; return n; })()
      };
    }
    // Nota de las semanas de descarga según el módulo (Friel; frescura neuromuscular en las pruebas cortas).
    function deloadNote(s, p) {
      if (p.module === 'opos' || (p.module === 'road' && ['5k', '10k'].includes(p.roadDist)))
        return s.kind === 'hard' ? 'Semana de descarga: menos repeticiones a la misma calidad, para llegar fresco de piernas.' : 'Semana de descarga: menos volumen, mantén la chispa.';
      if (p.module === 'trail' && (p.dist >= 42 || p.elev >= 2000) && s.kind === 'long') return 'Semana de descarga: menos tiempo pero casi el mismo desnivel, para no perder lo específico de montaña.';
      return 'Semana de descarga: asimila lo entrenado.';
    }
    const feelWord = v => (v == null ? '—' : FEEL[clamp(Math.round(v), 1, 5)]);
    const dec1 = v => v.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

    // Detector de «demasiado cómodo» (últimas 4 semanas): cumple mucho, sensaciones fáciles y sin mejora ni fatiga.
    // Nunca con tope estricto (parón >14 días), pausa o vuelta de lesión.
    function comfortCheck(upTo = todayKey()) {
      const from = addDays(upTo, -28);
      const list = Object.values(D.months).flatMap(m => m.sessions).filter(s => !s.extra && s.date >= from && s.date < upTo && s.type !== 'race' && s.impact !== 'none' && s.kind !== 'cross');
      const done = list.filter(s => s.done), feels = list.filter(s => s.feel);
      const out = { ok: false, compliance: list.length ? done.length / list.length : null, easy: feels.length ? feels.filter(s => s.feel >= 4).length / feels.length : null };
      if (list.length < 6 || feels.length < 3) return out;
      const cap = safetyCap(D.profile, upTo), ef = typeof effSummary === 'function' ? (() => { try { return effSummary(upTo).k; } catch (e) { return null; } })() : null;
      const recentPr = D.marks.some(m => m.date >= addDays(upTo, -56) && D.marks.some(o => o.key === m.key && o.date < m.date && m.sec < o.sec));
      const blocked = (cap && cap.strict) || D.run.status !== 'active' || (D.run.easeUntil && D.run.easeUntil >= addDays(upTo, -14)) || feels.some(s => s.feel <= 2 && s.date >= addDays(upTo, -10));
      out.ok = !blocked && out.compliance >= 0.88 && out.easy >= 0.7 && ef !== 'fatigue' && ef !== 'up' && !recentPr;
      return out;
    }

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
        r.push('Nunca se compensa lo perdido: mes de reenganche con un 25 % menos de volumen, sesiones más cortas, más base en Recuperación y Resistencia aeróbica y técnica en lugar de series.');
        return { decision: 'reload', reasons: r };
      }
      // Subir un escalón exige también haber hecho las sesiones clave y no llegar con fatiga acumulada.
      const keyOk = !st.keyDue || ((st.longMissed || 0) <= 1 && (st.keyMissed || 0) / st.keyDue <= 0.25);
      const ef = typeof effSummary === 'function' && st.upTo ? (() => { try { return effSummary(st.upTo).k; } catch (e) { return null; } })() : null;
      const tired = (st.tailNeg || 0) >= 2 || (st.avgFeel != null && st.avgFeel < 2.8) || ef === 'fatigue';
      if (c >= 0.78 && st.negShare <= 0.25 && keyOk && !tired) {
        r.push('Buen cumplimiento, sesiones clave hechas y sin fatiga acumulada: subimos un escalón (≈ +6 % de volumen), sin saltos bruscos.' + cite('friel'));
        const cf = st.upTo && D && D.run ? comfortCheck(st.upTo) : null;
        if (cf && cf.ok) {
          r.push('Además vas muy cómodo (casi todo hecho, sensaciones Bien o Muy bien) y la eficiencia no mejora: subimos un punto el estímulo, con calidad algo más densa y un escalón más de fuerza, siempre dentro de los topes de seguridad.' + cite('daniels'));
          return { decision: 'build', reasons: r, bump: 1 };
        }
        return { decision: 'build', reasons: r };
      }
      if (c >= 0.78 && st.negShare <= 0.25) {
        r.push(!keyOk
          ? `Has cumplido, pero faltaron sesiones clave (${st.keyMissed} de ${st.keyDue} entre calidad y tiradas largas): repetimos el mismo nivel antes de subir.`
          : 'Has cumplido, pero llegas con fatiga acumulada (malas sensaciones al final del mes o eficiencia a la baja): repetimos el nivel para asimilar.');
        return { decision: 'consolidate', reasons: r };
      }
      r.push(c >= 0.78
        ? 'Has cumplido, pero con demasiadas malas sensaciones: repetimos el mismo nivel sin añadir carga.'
        : 'Cumplimiento medio: consolidamos el mismo nivel del mes, sin añadir carga extra.');
      return { decision: 'consolidate', reasons: r };
    }

    function closeMonth(m, upTo) {
      const st = { ...monthStats(m, upTo), upTo };
      const { decision, reasons, bump } = decide(st);
      m.closed = true; m.closedAt = new Date().toISOString();
      m.evaluation = { ...st, decision, reasons, upTo, bump: bump ? 1 : 0 };
      logEvent('month_close', { month: m.key, compliance: st.compliance == null ? null : Math.round(st.compliance * 100), decision });
    }
    function nextProg(m, gap) {
      const ev = m.evaluation;
      const stats = { compliance: ev.compliance, done: ev.done, due: ev.due, avgFeel: ev.avgFeel, late: ev.late };
      if (D.run.fresh) return { phase: 'start', step: startStep(D.profile), adj: 0, basedOn: { key: m.key, decision: 'start', title: `Inicio de «${runName()}»`, reasons: [`Empieza el plan «${runName()}»: fase de inicio según tu nivel por marcas y tus días disponibles.`], stats: null } };
      if (m.phase === 'start' && D.run.startedAt && diffDays(D.run.startedAt, ev.upTo) < 10 && ev.decision !== 'reload')
        return { phase: 'start', step: m.step, adj: m.adj || 0, basedOn: { key: m.key, decision: 'start', reasons: ['El plan empezó hace pocos días: se mantiene la fase de inicio un mes más antes de evaluar.'], stats } };
      let phase = ev.decision, step = m.step, adj = m.adj || 0;
      const reasons = [...ev.reasons];
      if (gap > 0) {
        phase = 'reload';
        reasons.push(`Además, ${gap === 1 ? 'hubo un mes' : `hubo ${gap} meses`} sin plan activo: volvemos con calma.`);
      }
      if (phase === 'build') step = Math.min(6, step + 1);
      if (phase === 'reload') step = Math.max(0, step - 1);
      // En el plan completo, la progresión ya está prevista semana a semana:
      // consolidar o reenganchar baja un escalón sobre lo previsto; un buen mes recupera uno.
      adj = clamp(adj + (phase === 'build' ? 1 : phase === 'consolidate' || phase === 'reload' ? -1 : 0), -3, 0);
      if (m.module !== D.profile.module) { step = startStep(D.profile); adj = 0; reasons.push(`Cambio a ${MODULES[D.profile.module]}: se parte de tu nivel inicial en este módulo.`); }
      const toRace = nextRaceAhead() ? 'hasta la carrera' : 'de los próximos meses';
      if (planHorizon()) reasons.push(adj < 0
        ? `El resto del plan ${toRace} se rehace un ${Math.round(-adj * 6)} % por debajo de lo previsto, con la misma estructura de semanas.`
        : `El resto del plan ${toRace} sigue la progresión prevista.`);
      return { phase, step, adj, bump: phase === 'build' && ev.bump ? 1 : 0, basedOn: { key: m.key, decision: phase, reasons, stats } };
    }

    // Se llama al abrir la app: congela el mes en curso, cierra el que vence y
    // mantiene el plan previsto hasta la última carrera registrada.
    function ensureMonths() {
      if (!D.profile.onboarded || D.run.status !== 'active') return false;
      const T = todayKey(), K = monthOf(T);
      if (D.run.startedAt && monthOf(D.run.startedAt) > K) return false; // el plan empieza el mes que viene
      let changed = false, summary = null;
      const cur0 = D.months[K];
      if (!cur0 || cur0.forecast) {
        // Meses previstos que pasaron sin abrir la app (nunca se confirmaron): cuentan como meses sin plan.
        Object.keys(D.months).filter(k => k < K && D.months[k].forecast && !D.months[k].sessions.some(s => s.done || s.feel || s.extra)).forEach(k => {
          D.months[k].sessions.forEach(s => { D.deleted[s.id] = Date.now(); });
          D.deleted[`month:${k}`] = Date.now(); delete D.months[k];
        });
        // Lo previsto para los días ya pasados de este mes no se llegó a ver: el mes empieza hoy.
        if (cur0) {
          cur0.sessions = cur0.sessions.filter(s => { const drop = s.date < T && !s.done && !s.feel && !s.extra; if (drop) D.deleted[s.id] = Date.now(); return !drop; });
          if (cur0.from < T && (!D.run.startedAt || D.run.startedAt < T)) cur0.from = T;
        }
        const past = Object.keys(D.months).filter(k => k < K).sort();
        let prog = { phase: 'start', step: startStep(D.profile), adj: 0 };
        if (past.length) {
          past.forEach(k => { const m = D.months[k]; m.forecast = false; if (!m.closed) closeMonth(m, addDays(lastDayKey(k), 1)); });
          const lm = D.months[past[past.length - 1]];
          let gap = 0;
          for (let mk = nextMonth(lm.key); mk < K; mk = nextMonth(mk)) gap++;
          prog = nextProg(lm, gap); summary = K;
        }
        if (cur0) regenMonth(cur0, prog, T); else createMonth(K, prog, T);
        changed = true;
      }
      // 2–3 días antes de fin de mes se evalúa y se fija el siguiente.
      const cur = D.months[K], nk = nextMonth(K), n = D.months[nk];
      if (cur && !cur.closed && T >= addDays(lastDayKey(K), -2) && (!n || n.forecast)) {
        closeMonth(cur, T);
        const prog = nextProg(cur, 0);
        if (n) regenMonth(n, prog, `${nk}-01`); else createMonth(nk, prog, null);
        summary = nk; changed = true;
      }
      if (summary) { D.seen.pendingSummary = summary; refreshForecast(); }
      if (closeLegs()) changed = true;
      if (syncPlan()) changed = true;
      if (syncTestProposals()) changed = true;
      return changed;
    }

    /* ================= Plan completo hasta la carrera ================= */
    // Última fecha del plan previsto: siempre 12 meses por delante y, si hay una carrera
    // más lejana, hasta ella (como mucho 18 meses).
    function planHorizon() {
      if (!D || !D.run || D.run.status !== 'active') return null;
      const T = todayKey(), list = raceList().filter(r => r.date >= T);
      // Se cuenta desde el último mes ya fijado (el siguiente se fija 2–3 días antes de empezar).
      const lf = lastFixed();
      let mk = lf && lf.key > monthOf(T) ? lf.key : monthOf(T);
      for (let i = 0; i < PLAN_MONTHS; i++) mk = nextMonth(mk);
      const min = lastDayKey(mk), max = addDays(T, 548);
      const last = list.length ? list[list.length - 1].date : '';
      return last > min ? (last < max ? last : max) : min;
    }
    const nextRaceAhead = () => raceList().find(r => r.date >= todayKey()) || null;
    const lastFixed = () => { const ks = Object.keys(D.months).filter(k => !D.months[k].forecast).sort(); return ks.length ? D.months[ks[ks.length - 1]] : null; };
    // Crea los meses previstos que faltan, quita los que sobran y pasa el mes en curso al plan completo.
    function syncPlan() {
      const T = todayKey(), K = monthOf(T), H = planHorizon();
      let changed = false;
      const cur = D.months[K];
      if (!cur) return false;
      // Meses generados antes del plan completo: se rehacen desde mañana (lo hecho no cambia).
      if (H && (cur.gen || 1) < 2 && !cur.closed) {
        regenMonth(cur, { phase: cur.phase, step: cur.step, adj: cur.adj, noTest: true }, addDays(T, 1), false, true);
        changed = true;
      }
      Object.keys(D.months).forEach(k => {
        const m = D.months[k];
        if (k > K && m.forecast && (!H || k > monthOf(H)) && !m.sessions.some(s => s.done || s.feel || s.extra)) {
          m.sessions.forEach(s => { D.deleted[s.id] = Date.now(); });
          D.deleted[`month:${k}`] = Date.now(); delete D.months[k]; changed = true;
        }
      });
      if (!H) return changed;
      const base = lastFixed() || cur;
      for (let mk = nextMonth(K); mk <= monthOf(H); mk = nextMonth(mk)) {
        if (D.months[mk]) continue;
        createMonth(mk, { phase: 'plan', step: base.step, adj: base.adj, forecast: true }, null);
        changed = true;
      }
      return changed;
    }
    // Rehace los meses previstos (aún no empezados) con el ajuste del último mes fijado.
    function refreshForecast() {
      const base = lastFixed();
      let n = 0;
      Object.keys(D.months).sort().forEach(k => {
        const m = D.months[k];
        if (!m.forecast) return;
        n += regenMonth(m, { phase: 'plan', step: base ? base.step : m.step, adj: base ? base.adj : m.adj, forecast: true, noTest: true }, `${k}-01`, false, true);
      });
      return n;
    }
    // Semanas del plan hasta la siguiente carrera, para la vista de conjunto.
    function planWeeks() {
      const T = todayKey(), all = Object.values(D.months).flatMap(m => m.sessions).filter(s => s.pw);
      const race = raceList().find(r => r.date >= T);
      // Sin carrera: las próximas 12 semanas del plan continuo.
      const w0 = mondayOf(T), w1 = addDays(w0, 12 * 7 - 1);
      const list = (race ? all.filter(s => s.date <= race.date && legOf(s.date) && legOf(s.date).race.id === race.id)
        : all.filter(s => s.date >= w0 && s.date <= w1)).sort((a, b) => a.date.localeCompare(b.date));
      const weeks = new Map();
      list.forEach(s => { if (!weeks.has(s.pw)) weeks.set(s.pw, []); weeks.get(s.pw).push(s); });
      return { race, weeks: [...weeks.entries()].map(([pw, ss]) => {
        const long = ss.filter(s => s.kind === 'long').sort((a, b) => b.durMin - a.durMin)[0] || null;
        const mon = mondayOf(ss[0].date);
        return { pw, n: ss[0].pwN || 0, blk: ss[0].blk, from: mon, to: addDays(mon, 6), sessions: ss, min: ss.reduce((a, s) => a + (s.type === 'race' ? 0 : s.durMin), 0),
          long, dplus: ss.reduce((a, s) => a + sessionDplus(s), 0), done: ss.filter(s => s.done).length, quality: ss.filter(s => s.kind === 'hard').length,
          race: ss.some(s => s.type === 'race'), easy: easyShare(ss), forecast: ss.some(s => D.months[monthOf(s.date)] && D.months[monthOf(s.date)].forecast) };
      }) };
    }

    // Reparto 80/20 (Seiler): minutos en Recuperación y Resistencia aeróbica frente al total de carrera.
    function sessionHighMin(s) {
      if (s.kind === 'strength' || s.type === 'race' || !s.durMin) return 0;
      if (QUALITY.has(s.type) || s.isTest) return Math.round(s.durMin * (s.type === 'hills' || s.type === 'speed' ? 0.25 : s.test === 'fartlek_15_20' ? 0.2 : 0.4));
      if (s.type === 'fartlek' || s.type === 'activation') return Math.round(s.durMin * 0.15);
      if (s.kind === 'long' && targetZones(s).includes('Z3')) return Math.round(s.durMin * 0.1);
      return 0;
    }
    function easyShare(ss) {
      const run = ss.filter(s => s.kind !== 'strength' && s.type !== 'race');
      const tot = run.reduce((a, s) => a + (s.durMin || 0), 0);
      return tot ? 1 - run.reduce((a, s) => a + sessionHighMin(s), 0) / tot : null;
    }
    const statsUpTo = mk => (mk < monthOf(todayKey()) ? addDays(lastDayKey(mk), 1) : todayKey());
    // Si se marca algo del mes ya evaluado antes de que empiece el siguiente,
    // se repite la evaluación y se rehace el mes siguiente (aún no ha empezado).
    function reevaluateIfPending(mk) {
      const m = D.months[mk], nk = nextMonth(mk), n = D.months[nk];
      if (!m || !m.closed || !n || n.forecast || todayKey() >= `${nk}-01` || n.sessions.some(s => s.done || s.feel)) return null;
      const before = n.phase;
      m.closed = false;
      closeMonth(m, todayKey());
      regenMonth(n, nextProg(m, 0), `${nk}-01`);
      refreshForecast();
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
        const keep = m.sessions.filter(s => s.date < from || s.done || s.feel || s.pinned || s.act);
        m.sessions.forEach(s => { if (!keep.includes(s)) { D.deleted[s.id] = Date.now(); removed++; } });
        m.sessions = keep;
        if (k > monthOf(from) && !keep.length) { D.deleted[`month:${k}`] = Date.now(); delete D.months[k]; }
      });
      return removed;
    }
    // Rehace el mes desde «from» con otra fase o nivel; lo anterior y lo hecho no se tocan.
    function regenMonth(m, prog, from, keepEval = false, keepSeen = false) {
      const ev = keepEval ? { closed: m.closed, closedAt: m.closedAt, evaluation: m.evaluation } : null;
      const adj = clamp(prog.adj == null ? m.adj || 0 : prog.adj, -3, 0);
      const fresh = generateSessions(m.key, D.profile, prog.phase, prog.step, from, adj, prog.bump ? 1 : 0);
      addStepTest(fresh, prog);
      const keep = m.sessions.filter(s => s.date < from || s.done || s.feel || s.extra || s.pinned || s.act);
      keepFlat(m.sessions.filter(s => !keep.includes(s)), fresh);
      // En los meses previstos, la sesión nueva del mismo día conserva el id (no se acumulan borrados).
      const old = new Map(prog.forecast ? m.sessions.filter(s => !keep.includes(s)).map(s => [s.date, s.id]) : []);
      fresh.forEach(s => { if (old.has(s.date)) { s.id = old.get(s.date); old.delete(s.date); } });
      const reused = new Set(fresh.map(s => s.id));
      m.sessions.forEach(s => { if (!keep.includes(s) && !reused.has(s.id)) D.deleted[s.id] = Date.now(); });
      const taken = new Set(keep.filter(s => !s.extra).map(s => s.date));
      m.sessions = [...keep, ...fresh.filter(s => !taken.has(s.date))].sort((a, b) => a.date.localeCompare(b.date));
      Object.assign(m, {
        phase: prog.phase, step: prog.step, factor: +(stepFactor(prog.step) * (prog.phase === 'reload' ? 0.75 : 1)).toFixed(2),
        module: D.profile.module, goal: goalLabel(), days: D.profile.days, closed: false, closedAt: null, evaluation: null,
        redoneAt: Date.now(), planName: runName(), forecast: Boolean(prog.forecast), adj, gen: 2, bump: prog.bump ? 1 : 0
      });
      if (prog.basedOn) m.basedOn = prog.basedOn;
      if (ev) Object.assign(m, ev);
      if (!keepSeen) delete D.seen[`ok:${m.key}`]; // los reajustes por carreras avisan aparte, sin volver a abrir el resumen
      return fresh.length;
    }
    // Sesiones del plan en curso (o de uno ya terminado) hasta «upTo».
    function runStats(run, upTo = todayKey()) {
      const from = run.startedAt || '0000-00-00', to = run.finishedAt || '9999-12-31';
      const list = Object.values(D.months).flatMap(m => m.sessions).filter(s => s.date >= from && s.date <= to && !s.extra);
      const due = list.filter(s => s.date < upTo || (s.date === upTo && s.done));
      const done = list.filter(s => s.done).length;
      const pausedDays = run.pauses.reduce((a, p) => a + diffDays(p.from, p.to) + 1, 0) + (run.status === 'paused' && run.pausedAt ? diffDays(run.pausedAt, upTo) : 0);
      return { total: list.length, due: due.length, done, compliance: due.length ? Math.min(1, done / due.length) : null, pausedDays };
    }
    // Copia el objetivo y la semana tipo de una planificación al perfil.
    function applyGoal(pl) {
      Object.assign(D.profile, {
        module: pl.module, category: pl.category, dist: pl.dist, elev: pl.elev, roadDist: pl.roadDist, oposType: pl.oposType,
        days: pl.days, layout: validLayout(pl.layout, pl.module), raceName: pl.free ? '' : pl.race, raceDate: pl.free ? '' : pl.date, updatedAt: Date.now(),
        ...(GUIDES[pl.guide] ? { guide: pl.guide } : {})
      });
    }
    function finishRun(reason = 'finished') {
      const T = todayKey(), r = D.run;
      if (!runOpen()) return null;
      if (r.status === 'paused' && r.pausedAt && r.pausedAt < T) r.pauses.push({ from: r.pausedAt, to: addDays(T, -1), reason: r.pauseReason || 'other' });
      r.pauseReason = null;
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
      if (isDateKey(D.profile.raceDate) && D.profile.raceDate >= startKey) D.run.races = [normalizeRace({ ...raceFromProfile(D.profile) })];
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
    function pauseRun(reason = 'other') {
      const T = todayKey();
      if (D.run.status !== 'active') return 0;
      const n = clearPendingFrom(T);
      Object.assign(D.run, { status: 'paused', pausedAt: T, pauseReason: PAUSE_REASONS[reason] ? reason : 'other', updatedAt: Date.now() });
      logEvent('plan_pause', { name: runName(), reason: D.run.pauseReason });
      return n;
    }
    // Al retomar se cruza la pausa (días y motivo) con lo hecho antes de parar:
    //  · lesión o enfermedad desde 5 días, cualquier pausa desde 14, o venir de un mal mes → reenganche;
    //  · lesión o enfermedad corta → unos días sin intensidad ni tirada larga.
    function resumeRun() {
      const T = todayKey(), r = D.run;
      if (r.status !== 'paused') return null;
      const from = r.pausedAt || T, len = Math.max(0, diffDays(from, T));
      const reason = r.pauseReason || 'other', sick = SICK.has(reason);
      const pre = legStats(addDays(from, -28), from);
      const weak = (pre.compliance != null && pre.compliance < 0.45) || (pre.avgFeel != null && pre.avgFeel <= 2.2);
      const reload = len >= 14 || (sick && len >= 5) || (len >= 5 && weak);
      const drop = reload ? ((sick && len >= 21) || len >= 35 ? 2 : 1) : 0;
      if (len > 0) r.pauses.push({ from, to: addDays(T, -1), reason });
      Object.assign(r, { status: 'active', pausedAt: null, pauseReason: null, easeUntil: !reload && sick && len >= 2 ? addDays(T, Math.min(len, 7) - 1) : null, updatedAt: Date.now() });
      const what = { injury: 'la lesión', illness: 'la enfermedad', break: 'el parón', other: 'la pausa' }[reason];
      const why = [`Vuelves tras ${len} ${len === 1 ? 'día' : 'días'} de ${PAUSE_REASONS[reason].toLowerCase().replace(/ \(.*\)/, '')}.`];
      if (weak && reload) why.push(`Antes de parar ya llevabas un ${pre.compliance == null ? 'mes flojo' : `${pct(pre.compliance)} de cumplimiento`}${pre.avgFeel != null && pre.avgFeel <= 2.2 ? ' con malas sensaciones' : ''}.`);
      if (reload) why.push(`Reenganche${drop > 1 ? ' con dos escalones menos' : ''}: menos volumen y desnivel, más base en Recuperación y Resistencia aeróbica y técnica en lugar de series. La tirada larga empieza por lo prudente y sube poco a poco.`);
      else if (r.easeUntil) why.push(`Hasta el ${fmtDate(r.easeUntil)}, sin series ni tirada larga: rodajes suaves para comprobar que ${what} está superada.`);
      const K = monthOf(T), keys = Object.keys(D.months).filter(k => k <= K).sort(), last = keys[keys.length - 1];
      if (r.startedAt && r.startedAt > T) { /* aún no había empezado */ }
      else if (!last) createMonth(K, { phase: reload ? 'reload' : 'start', step: startStep(D.profile) }, T);
      else if (last < K) {
        const lm = D.months[last];
        if (!lm.closed) closeMonth(lm, minKey(addDays(lastDayKey(last), 1), from));
        let gap = 0;
        for (let mk = nextMonth(last); mk < K; mk = nextMonth(mk)) gap++;
        const prog = nextProg(lm, gap);
        if (reload) { prog.phase = 'reload'; prog.step = Math.max(0, lm.step - drop); prog.adj = clamp((lm.adj || 0) - drop, -3, 0); }
        if (reload || r.easeUntil) prog.basedOn.reasons.push(...why);
        createMonth(K, prog, T);
      } else {
        const m = D.months[K];
        regenMonth(m, reload ? { phase: 'reload', step: Math.max(0, m.step - drop), adj: clamp((m.adj || 0) - drop, -3, 0), basedOn: { key: prevMonth(K), decision: 'reload', title: 'Vuelta de la pausa', reasons: why, stats: null } }
          : { phase: m.phase, step: m.step, noTest: true }, T);
      }
      ensureMonths();
      refreshForecast();
      if (reload || r.easeUntil) D.seen.notice = { id: newId(), kind: 'resume', at: T, title: 'Plan readaptado a tu vuelta', text: why.join(' ') };
      logEvent('plan_resume', { name: runName(), days: len, reason, reload, drop });
      return { days: len, reload, reason, drop, ease: r.easeUntil };
    }

    /* ================= Carreras de la temporada (encadenadas) =================
       El plan apunta siempre a la siguiente carrera registrada. Al pasar una,
       se cierra su tramo y se recalcula el siguiente según lo hecho de verdad. */
    const raceList = () => (D && D.run && D.run.races && D.run.races.length ? D.run.races
      : D && isDateKey(D.profile.raceDate) ? [{ id: 'perfil', ...raceFromProfile(D.profile) }] : []);
    function raceFromProfile(p) {
      return { name: p.raceName || '', date: p.raceDate, dist: p.module === 'trail' ? p.dist : p.module === 'road' ? ROAD[p.roadDist].km : null, elev: p.module === 'trail' ? p.elev : null };
    }
    const nearestRoad = km => Object.keys(ROAD).reduce((a, k) => (Math.abs(ROAD[k].km - km) < Math.abs(ROAD[a].km - km) ? k : a), '10k');
    // Lo que cambia del perfil para preparar esa carrera.
    function raceGoal(r, p) {
      const o = { raceName: r.name || '', raceDate: r.date };
      if (p.module === 'trail' && r.dist) {
        o.dist = clamp(Math.round(r.dist / 5) * 5, 10, 170); o.category = categoryForDist(o.dist);
        if (r.elev != null) o.elev = clamp(Math.round(r.elev / 100) * 100, 300, 11000);
      }
      if (p.module === 'road' && r.dist) o.roadDist = nearestRoad(r.dist);
      return o;
    }
    const isLongRace = (r, p) => (p.module === 'trail' ? (r.dist || p.dist) >= 42 || (r.elev || 0) >= 2500 : p.module === 'road' ? (r.dist || 0) >= 30 : false);
    function recoveryDays(r, p) {
      if (p.module === 'opos') return 1;
      const km = r.dist || (p.module === 'trail' ? p.dist : ROAD[p.roadDist].km);
      return p.module === 'trail' ? (km >= 60 ? 6 : km >= 30 ? 4 : 3) : (km >= 30 ? 6 : km >= 15 ? 4 : 2);
    }
    // Descarga previa: en carreras largas, la penúltima semana ya baja un 20 %.
    function taperMult(k, p) {
      const next = raceList().find(r => r.date > k);
      if (!next) return 1;
      const until = diffDays(k, next.date);
      return until <= 6 ? 0.85 : until <= 13 && isLongRace(next, p) ? 0.8 : 1;
    }
    function profileFor(k, p = D.profile) {
      const list = raceList();
      if (!D.run || !D.run.races || !D.run.races.length) return p;
      const target = list.find(r => r.date >= k) || list[list.length - 1];
      return { ...p, ...raceGoal(target, p) };
    }
    // El perfil refleja siempre el objetivo de la siguiente carrera.
    function syncGoal() {
      const races = D.run.races || [];
      if (!races.length) return;
      const next = races.find(r => r.date >= todayKey());
      if (next) Object.assign(D.profile, raceGoal(next, D.profile)); else Object.assign(D.profile, { raceName: '', raceDate: '' });
    }

    // Tope de seguridad de la tirada larga: como mucho un 20 % (tiempo) y un 25 % (D+)
    // por encima de lo más largo hecho en las últimas 6 semanas (ticks y actividades del reloj).
    function sessionDplus(s) {
      if (s.flat && s.kind === 'long') return 0;
      if (s.dplus) return s.dplus;
      const st = (s.steps || []).find(x => x[0] === 'Desnivel objetivo');
      const m = st && String(st[1]).match(/([\d.]+)\s*m/);
      return m ? Number(m[1].replace(/\./g, '')) || 0 : 0;
    }
    function sickDays(from, to) {
      const r = D.run, list = [...(r.pauses || [])];
      if (r.status === 'paused' && r.pausedAt) list.push({ from: r.pausedAt, to: addDays(todayKey(), -1), reason: r.pauseReason || 'other' });
      return list.filter(x => SICK.has(x.reason)).reduce((a, x) => {
        const f = x.from > from ? x.from : from, t = x.to < addDays(to, -1) ? x.to : addDays(to, -1);
        return a + (t >= f ? diffDays(f, t) + 1 : 0);
      }, 0);
    }
    // Sesión con impacto de carrera (cuenta para el tope de seguridad y el parón).
    const isImpact = s => s.impact !== 'none' && s.kind !== 'cross' && ['run', 'long', 'hard', 'race'].includes(s.kind);
    function safetyCap(p, ref = todayKey()) {
      if (p.module === 'opos') return null;
      const from = addDays(ref, -42);
      let longMin = 0, dplus = 0;
      Object.values(D.months).forEach(m => m.sessions.forEach(s => {
        if (s.done && s.kind === 'long' && isImpact(s) && s.date >= from && s.date < ref) { longMin = Math.max(longMin, s.durMin); dplus = Math.max(dplus, sessionDplus(s)); }
      }));
      (D.activities || []).forEach(a => {
        if (a.date >= from && a.date < ref && RUN_SPORTS.has(a.sport)) { longMin = Math.max(longMin, Math.round(a.durSec / 60)); dplus = Math.max(dplus, a.ascM || 0); }
      });
      const lv = levelKey(computeLevelIndex(p));
      // Tras más de 14 días parado (pausa, lesión o meses sin plan) el tope manda siempre sobre el % del plan.
      const strict = stoppedDays(ref) > 14;
      // Tras una lesión o enfermedad reciente, el punto de partida también baja.
      const k = sickDays(addDays(ref, -28), ref) >= 3 ? 0.75 : 1;
      const floorMin = (p.module === 'road' ? { base: 60, intermedio: 75, alto: 90 } : { base: 90, intermedio: 120, alto: 150 })[lv] * k;
      const floorD = { base: 500, intermedio: 800, alto: 1100 }[lv] * k;
      return { longMin: Math.max(round5(floorMin), round5(longMin * 1.2)), dplus: Math.max(Math.round(floorD / 50) * 50, Math.round(dplus * 1.25 / 50) * 50), baseMin: longMin, baseD: dplus, strict };
    }
    // Días seguidos sin entrenar antes de ref dentro de las últimas 6 semanas (pausas o nada hecho).
    function stoppedDays(ref = todayKey()) {
      const from = addDays(ref, -42);
      const offs = vacationsOf().filter(v => v.mode === 'off').map(v => ({ from: v.startDate, to: v.endDate }));
      const paused = [...(D.run.pauses || []), ...offs].filter(x => x.to >= from && x.from < ref).reduce((a, x) => Math.max(a, diffDays(x.from > from ? x.from : from, x.to < ref ? x.to : addDays(ref, -1)) + 1), 0);
      let last = null;
      // Solo cuenta lo que tiene impacto de carrera: la bici, la natación, el gimnasio o la movilidad no cortan el parón.
      Object.values(D.months).forEach(m => m.sessions.forEach(s => { if (s.done && isImpact(s) && s.date < ref && (!last || s.date > last)) last = s.date; }));
      (D.activities || []).forEach(a => { if (a.date < ref && RUN_SPORTS.has(a.sport) && (!last || a.date > last)) last = a.date; });
      const started = D.run.startedAt && D.run.startedAt < from;
      const idle = last ? diffDays(last, ref) - 1 : started ? 42 : 0;
      return Math.max(paused, D.run.status === 'paused' && D.run.pausedAt ? diffDays(D.run.pausedAt, ref) : 0, idle);
    }
    const capNote = cap => (cap.baseMin
      ? `Tope de seguridad: tu salida más larga de las últimas 6 semanas fue de ${hm(cap.baseMin)}${cap.baseD ? ` y +${cap.baseD} m` : ''}; no se sube más de un 20 % de golpe (con un mínimo prudente según tu nivel).`
      : 'Tope de seguridad: aún no hay tiradas largas hechas en las últimas 6 semanas, así que se empieza por una distancia prudente.')
      + (cap.strict ? ' Vienes de más de 14 días sin entrenar: este tope manda sobre el % del plan.' : '') + cite('dicharry');

    // Balance de un tramo [from, to): ticks, sensaciones y días de lesión o enfermedad.
    function legStats(from, to) {
      const list = Object.values(D.months).flatMap(m => m.sessions).filter(s => s.date >= from && s.date < to && s.kind !== 'race' && !s.extra);
      const done = list.filter(s => s.done).length, feels = list.filter(s => s.feel);
      return {
        due: list.length, done, compliance: list.length ? Math.min(1, done / list.length) : null,
        avgFeel: feels.length ? feels.reduce((a, s) => a + s.feel, 0) / feels.length : null, feels: feels.length, sick: sickDays(from, to)
      };
    }
    function legDecision(st, next) {
      const c = st.compliance, f = st.avgFeel, reasons = [];
      reasons.push(c == null ? 'No había entrenos que evaluar en el tramo anterior.' : `Tramo anterior: ${st.done} de ${st.due} sesiones (${pct(c)})${f == null ? '' : `, sensación media ${feelWord(f)}`}.`);
      if (st.sick) reasons.push(`${st.sick} ${st.sick === 1 ? 'día' : 'días'} de lesión o enfermedad.`);
      let phase = 'consolidate', drop = 0;
      if (st.sick >= 7 || (c != null && c < 0.45) || (f != null && f <= 2.2)) {
        phase = 'reload'; drop = st.sick >= 14 || (c != null && c < 0.3) ? 2 : 1;
        reasons.push('Volvemos con un reenganche: menos volumen y desnivel, y técnica en lugar de series.');
      } else if (st.sick >= 3 || (c != null && c < 0.7) || (f != null && f < 3)) {
        drop = 1; reasons.push('Bajamos un escalón de carga para asentar la base antes de volver a subir.');
      } else reasons.push('Buen tramo: se mantiene el nivel y se sube poco a poco, sin saltos tras la carrera.');
      if (next) reasons.push(`La tirada larga no subirá más de un 20 % sobre lo que ya has hecho, aunque «${next.name || 'la siguiente carrera'}» sea más exigente.`);
      return { phase, drop, reasons };
    }
    // Se llama al abrir la app: cierra los tramos de las carreras ya pasadas.
    function closeLegs() {
      const r = D.run, T = todayKey();
      if (r.status !== 'active' || !r.races.length) return null;
      const passed = r.races.filter(x => !x.legDone && x.date < T && (!r.startedAt || x.date >= r.startedAt));
      if (!passed.length) return null;
      let dec = null, last = null;
      passed.forEach(race => {
        const prevLeg = r.legs[r.legs.length - 1];
        const from = prevLeg && prevLeg.to > (r.startedAt || '') ? addDays(prevLeg.to, 1) : r.startedAt || addDays(race.date, -56);
        const st = legStats(from, race.date);
        const next = r.races.find(x => x.date > race.date);
        dec = legDecision(st, next);
        race.legDone = true;
        r.legs.push({ raceId: race.id, name: race.name, from, to: race.date, done: st.done, due: st.due, compliance: st.compliance, avgFeel: st.avgFeel, sick: st.sick, phase: dec.phase, drop: dec.drop });
        last = { race, next, st, dec };
        logEvent('plan_leg', { race: race.name, compliance: st.compliance == null ? null : Math.round(st.compliance * 100), phase: dec.phase, drop: dec.drop });
      });
      r.updatedAt = Date.now();
      syncGoal();
      const cur = D.months[monthOf(T)];
      const step = Math.max(0, (cur ? cur.step : startStep(D.profile)) - dec.drop);
      const adj = clamp((cur ? cur.adj || 0 : 0) - dec.drop, -3, 0);
      const from = addDays(last.race.date, 1) > T ? addDays(last.race.date, 1) : T;
      refreshFrom(from, { phase: dec.phase, step, adj, noTest: true });
      D.seen.notice = {
        id: newId(), kind: 'leg', at: T,
        title: last.next ? `Nuevo tramo hacia «${last.next.name || 'tu siguiente carrera'}»` : 'Temporada sin más carreras',
        text: [...dec.reasons, ...(last.next ? [] : ['No hay más carreras registradas: tras unos días de transición, el plan sigue con bloques de base y progresión continua (siempre 12 meses previstos). Añade la próxima carrera cuando la tengas.'])].join(' ')
      };
      return last;
    }
    // Rehace lo pendiente desde «from» en los meses ya generados (sin tocar lo hecho).
    function refreshFrom(from, prog = null) {
      if (D.run.status !== 'active') return 0;
      let n = 0;
      // Los meses fijados toman el ajuste nuevo; los previstos se rehacen enteros con él.
      Object.keys(D.months).sort().forEach(k => {
        if (k < monthOf(from)) return;
        const m = D.months[k], start = from > `${k}-01` ? from : `${k}-01`;
        if (m.forecast) return;
        n += regenMonth(m, prog || { phase: m.phase, step: m.step, adj: m.adj, noTest: true }, start, m.closed, true);
      });
      syncPlan();
      return n + refreshForecast();
    }
    // Alta, cambio o baja de una carrera: reajusta lo pendiente desde mañana (o hoy si es hoy).
    function saveRace(x) {
      const r = D.run, race = normalizeRace(x);
      if (!race) return 0;
      const old = r.races.find(y => y.id === race.id);
      // Solo cambia la edición anterior: se reajusta lo futuro sin tocar lo hecho, fijado o con actividad.
      const prevOnly = old && ['date', 'dist', 'elev'].every(f => old[f] === race[f]) && JSON.stringify(old.prof) === JSON.stringify(race.prof);
      r.races = r.races.filter(y => y.id !== race.id).concat(race).sort((a, b) => a.date.localeCompare(b.date));
      r.updatedAt = Date.now();
      syncGoal();
      logEvent('race_save', { date: race.date, dist: race.dist, new: !old });
      if (prevOnly) return r.status === 'active' ? reconcileFutureSessions(D, { reason: 'edición anterior' }) : 0;
      const T = todayKey(), first = [race.date, old && old.date].filter(Boolean).sort()[0];
      return refreshFrom(first === T ? T : addDays(T, 1));
    }
    function deleteRace(id) {
      const r = D.run, race = r.races.find(y => y.id === id);
      if (!race) return 0;
      r.races = r.races.filter(y => y.id !== id);
      r.updatedAt = Date.now();
      if (!r.races.length) Object.assign(D.profile, { raceName: '', raceDate: '' });
      syncGoal();
      logEvent('race_delete', { date: race.date });
      const T = todayKey();
      return refreshFrom(race.date === T ? T : addDays(T, 1));
    }

    /* ================= Edición anterior y freno anti-reventón ================= */
    // La marca del año anterior orienta los bloques específicos, pero nunca salta el tope de seguridad (+20 % tiempo, +25 % D+),
    // respeta la descarga (×0,82) y el afinamiento, y manda menos que el reloj: tests con archivo, deriva/desacople, fatiga a 24 h o lesión.
    const PREV_FOCUS = { beat: 'Mejorar marca', match: 'Acercarse / revalidar', ref: 'Solo referencia' };
    const BRAKE_LABEL = { green: 'Verde', weeks: 'Ajustado por semanas', fatigue: 'Frenado por fatiga o lesión' };
    const hasPrev = r => Boolean(r && r.prevEditionTimeSec > 0);
    function brakeSignals(T = todayKey()) {
      const out = [];
      if (injuryActive()) out.push(`molestia activa (dolor ${D.injury.painLevel}/10${D.injury.last24hOk === false ? ', peor en 24 h' : ''}), el objetivo se aplaza hasta el alta`);
      const y = Object.values(D.months).flatMap(m => m.sessions).filter(s => s.done && s.feel && s.date >= addDays(T, -2) && s.date <= T && s.kind !== 'strength');
      if (y.some(s => s.feel <= 1) || (y.length && y.reduce((a, s) => a + s.feel, 0) / y.length <= 2)) out.push('fatiga en las últimas 24–48 h (mala sensación en lo último que has hecho)');
      const e = effSummary(T);
      if (e.k === 'fatigue') out.push(`la eficiencia ritmo/FC baja con señales de fatiga${e.now.dec != null ? ` (desacople ${dec1(e.now.dec)} %)` : ''}`);
      else if (e.now.dec != null && e.now.decN >= 2 && e.now.dec > 8) out.push(`deriva alta en las tiradas largas (desacople medio ${dec1(e.now.dec)} %)`);
      // Test con archivo del reloj de los últimos 60 días.
      const t = (D.tests || []).filter(x => x.actId && x.date >= addDays(T, -60) && ['ready', 'applied', 'kept', 'check'].includes(x.status)).sort((a, b) => a.date.localeCompare(b.date)).pop();
      if (t) {
        const pr = t.proposed || {}, c = t.cur || {}, m = t.metrics || {};
        if ((pr.ltPace && c.ltPace && pr.ltPace > c.ltPace * 1.03) || (pr.lthr && c.lthr && pr.lthr < c.lthr * 0.97)) out.push(`el test del reloj del ${fmtDate(t.date)} sale peor que tus zonas actuales`);
        else if (m.dec != null && m.dec > 10) out.push(`el test del reloj del ${fmtDate(t.date)} muestra mucha deriva (${dec1(m.dec)} %)`);
      }
      return out;
    }
    // { prev, year, focus, est, weeks, target, status: green | weeks | fatigue, push, antiBlowoutReason }
    function antiBlowout(r, T = todayKey()) {
      if (!hasPrev(r)) return null;
      const focus = PREV_FOCUS[r.prevEditionFocus] ? r.prevEditionFocus : 'match', prev = r.prevEditionTimeSec;
      const est = raceEstimate(r), p = profileFor(r.date), weeks = Math.max(0, Math.floor(diffDays(T, r.date) / 7));
      const out = { prev, year: r.prevEditionYear || null, focus, est: est.t || null, weeks, target: null, status: 'green', push: 1, antiBlowoutReason: '' };
      const desired = focus === 'beat' ? prev * 0.98 : focus === 'match' ? prev : null;
      const sig = brakeSignals(T);
      if (sig.length) {
        out.status = 'fatigue'; out.push = 0.92;
        out.target = est.t ? Math.max(est.t, desired || 0) : desired;
        out.antiBlowoutReason = `Frenado: ${sig.join('; ')}. Las sesiones clave bajan un 8 % y el objetivo no baja de tu estimación de hoy hasta que las señales mejoren.`;
        return out;
      }
      if (!est.t) {
        out.status = 'weeks'; out.target = desired;
        out.antiBlowoutReason = 'Sin marcas ni datos del reloj no se puede comprobar si la edición anterior es realista: los bloques no se endurecen.';
        return out;
      }
      if (focus === 'ref') { out.target = est.t; return out; }
      // Mejora creíble: ≈0,4 % por semana con techo por módulo; la mitad si tu tirada larga reciente se queda corta para la carrera.
      const cap0 = safetyCap(p, T), short = Boolean(cap0 && cap0.baseMin < est.t / 60 * 0.5);
      const maxGain = Math.min({ road: 0.05, trail: 0.07, opos: 0.03 }[p.module] || 0.05, 0.004 * weeks) / (short ? 2 : 1);
      const floor = est.t * (1 - maxGain);
      if (desired >= est.t) { out.target = desired; return out; }
      if (desired < floor) {
        out.status = 'weeks'; out.target = floor;
        out.antiBlowoutReason = `${focus === 'beat' ? 'Mejorar' : 'Igualar'} ${fmtSec(prev)} pide un ${pct((est.t - desired) / est.t)} sobre tu estimación de hoy; con ${weeks} ${weeks === 1 ? 'semana' : 'semanas'} lo seguro es ≈${pct(maxGain)}${short ? ' (la mitad, porque tu tirada larga reciente se queda corta para esta carrera)' : ''}.`;
      } else out.target = desired;
      out.push = 1 + Math.min(0.04, (est.t - out.target) / est.t * 0.8);
      return out;
    }
    function brakeNote(bk, long, on) {
      const ref = `Edición anterior ${fmtSec(bk.prev)}`;
      if (bk.status === 'fatigue') return `${ref}: freno activo, esta sesión baja un 8 % por fatiga o lesión.`;
      if (bk.push <= 1.001) return `${ref} como referencia: no cambia la carga.`;
      return `${ref}: ${on ? (long ? 'esta semana toca la tirada larga más exigente y la calidad no se endurece' : 'esta semana se endurece la calidad y la tirada larga no sube') : (long ? 'semana de calidad: la tirada larga no sube' : 'semana de tirada larga: la calidad no se endurece')}; siempre dentro del tope de seguridad.`;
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
        // Lo que el corredor tocó (hecha, con actividad, con sensación o fijada) gana a una sesión regenerada en otro dispositivo, y conserva su id.
        const touched = s => (s.done || s.act || s.feel || s.pinned ? 1 : 0);
        base.sessions = base.sessions.map(s => {
          const o = byId.get(s.id) || (!s.extra && other.sessions.find(x => !x.extra && x.orig === s.orig && x.type === s.type));
          if (!o) return s;
          if (touched(o) !== touched(s)) return touched(o) > touched(s) ? clone(o) : s;
          return o.mt > s.mt ? { ...clone(o), id: s.id } : s;
        });
        other.sessions.forEach(s => { if (!base.sessions.some(x => x.id === s.id || (!s.extra && !x.extra && x.orig === s.orig && x.type === s.type))) base.sessions.push(clone(s)); });
        // Un día, una sesión: si quedan dos, gana la modificada más tarde.
        // Los entreno extra (varios por día) no compiten: se mezclan por id.
        const byDate = new Map();
        base.sessions.filter(s => !s.extra).forEach(s => { const x = byDate.get(s.date); if (!x || touched(s) > touched(x) || (touched(s) === touched(x) && s.mt > x.mt)) byDate.set(s.date, s); });
        const extras = new Map();
        base.sessions.filter(s => s.extra).forEach(s => { const x = extras.get(s.id); if (!x || s.mt > x.mt) extras.set(s.id, s); });
        base.sessions = [...byDate.values(), ...extras.values()].sort((x, y) => x.date.localeCompare(y.date));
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
      // Vacaciones y propuestas de test: por id, gana la modificada más tarde; los borrados mandan.
      const byIdMt = (r, l) => { const m = new Map((r || []).map(x => [x.id, x])); (l || []).forEach(x => { const o = m.get(x.id); if (!o || (x.mt || 0) > (o.mt || 0)) m.set(x.id, x); }); return [...m.values()].filter(x => !out.deleted[x.id]); };
      out.vacations = byIdMt(remote.vacations, local.vacations);
      out.tests = byIdMt(remote.tests, local.tests);
      if (local.injury && (!remote.injury || (local.injury.mt || 0) > (remote.injury.mt || 0))) out.injury = clone(local.injury);
      if (local.lastReconcileLog && (!remote.lastReconcileLog || (local.lastReconcileLog.at || 0) > (remote.lastReconcileLog.at || 0))) out.lastReconcileLog = clone(local.lastReconcileLog);
      out.seen = { ...remote.seen, ...local.seen };
      if (remote.seen.pendingSummary === undefined && local.seen.pendingSummary === undefined) delete out.seen.pendingSummary;
      out.updatedAt = Math.max(local.updatedAt || 0, remote.updatedAt || 0);
      return normalizeData(out);
    }

    // Resumen que ve el administrador (sin datos personales de salud más allá de lo necesario).
    function buildSummary() {
      if (!D) return {};
      const T = todayKey();
      const keys = Object.keys(D.months).filter(k => k <= monthOf(T)).sort().slice(-12);
      const months = keys.map(k => {
        const m = D.months[k], st = monthStats(m, statsUpTo(k));
        return { key: k, phase: m.phase, done: st.done, due: st.due, compliance: st.compliance, avgFeel: st.avgFeel, late: st.late };
      });
      const cur = months.find(m => m.key === monthOf(T)) || null;
      return { module: D.profile.module, guide: guideOf(), goal: goalLabel(), onboarded: D.profile.onboarded, days: D.profile.days, current: cur, months, marks: D.marks.length,
        run: { status: D.run.status, name: runName(), startedAt: D.run.startedAt, pausedAt: D.run.pausedAt } };
    }
