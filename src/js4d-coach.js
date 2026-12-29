    /* ================= Cómo ejecutarlo ================= */
    // Pautas de ejecución por tipo de sesión, con la fuente de cada criterio.
    const HOWTO = {
      easy: ['Empieza más lento de lo que te pide el cuerpo: los 10 primeros minutos también son calentamiento.', 'Tienes que poder hablar en frases completas; si no, baja.', 'Es el grueso del plan: sumar aquí sin cansarte es lo que te hace mejorar' + cite('seiler') + '.'],
      aerobic: ['Suave de verdad: conversación cómoda.', 'La técnica del final, relajada y sin fatiga.', 'Recuperas para las sesiones fuertes' + cite('seiler') + '.'],
      fondo: ['Ritmo constante en Resistencia aeróbica, sin acelerar al final.', 'Si te cuesta hablar, baja el ritmo: no es una serie.', 'Base aeróbica para la prueba de resistencia' + cite('physio') + '.'],
      recovery: ['Más lento que un rodaje: ni se nota el esfuerzo.', 'Si estás cansado, mejor descanso total.', 'Ayuda a recuperar sin sumar carga' + cite('physio') + '.'],
      long: ['Sal muy suave y mantén la zona aunque te sientas bien.', 'Come y bebe desde el principio: ensaya lo del día de carrera.', 'Lo que importa es el tiempo en pie; la deriva de la FC al final te dice cómo va tu base' + cite('uphill') + '.'],
      hills: ['Subida con zancada corta, cadencia alta y tronco alto; empuja con el pie entero.', 'Bajada al trote, relajado: también es técnica.', 'Si la última repetición sale peor que la primera, para ahí' + cite('uphill') + '.'],
      threshold: ['«Cómodamente duro»: frases de 1–2 palabras.', 'Los bloques, todos iguales; el primero no lo hagas más rápido.', 'Mejora el umbral sin acumular la fatiga de las series' + cite('daniels') + '.'],
      intervals: ['Las series, todas al mismo ritmo: la última igual que la primera.', 'Recupera al trote el tiempo indicado, sin pararte.', 'Calidad corta y precisa: más rápido no es mejor' + cite('daniels') + '.'],
      tempo: ['Ritmo sostenido que podrías aguantar 1 h en competición.', 'Respiración rítmica y hombros sueltos.', 'Entrena el ritmo de carrera y la economía' + cite('daniels') + '.'],
      fartlek: ['Cambios por sensaciones, sin cronómetro estricto.', 'Los tramos suaves, suaves de verdad.', 'Activa sin acumular fatiga' + cite('seiler') + '.'],
      series: ['Calienta bien y haz las rectas: la prueba es rápida.', 'Apunta el tiempo de cada serie: deben salir parejas.', 'Recuperación completa: calidad antes que cantidad' + cite('daniels') + '.'],
      speed: ['Al 95 %, nunca al 100 % en los entrenos.', 'Recuperación completa entre series.', 'Si fallas la técnica, para y descansa' + cite('dicharry') + '.'],
      mock: ['Como el día del examen: mismo calentamiento, orden y pausas.', 'Anota cada resultado.', 'Te dice qué prueba priorizar el mes que viene.'],
      technique: ['Sin cronómetro: busca hacerlo bien, no rápido.', 'Pasos cortos y mirada adelantada en las bajadas.', 'Mejora la economía y reduce el impacto' + cite('dicharry') + '.'],
      activation: ['Corto y vivo: las progresiones, sueltas.', 'Termina con ganas de más.', 'Mantener la chispa antes de la carrera' + cite('friel') + '.'],
      steptest: ['Sube un punto de esfuerzo cada 3 minutos.', 'Anota la FC al final de cada bloque y cuándo dejas de poder decir frases.', 'Ese punto marca tu Umbral.'],
      strength: ['Técnica antes que carga: 2 repeticiones en reserva al acabar cada serie.', 'Movimiento controlado, sobre todo al bajar.', 'Protege tendones y articulaciones y mejora la economía' + cite('dicharry') + '.'],
      race: ['Nada nuevo: ni zapatillas, ni geles, ni desayuno.', 'Sal más lento de lo que te pide el cuerpo.', 'Sigue el briefing: zona y tope de cada tramo.']
    };
    function howTo(s) {
      if (!s || s.type === 'rest') return [];
      const base = HOWTO[s.type] || HOWTO[s.kind === 'strength' ? 'strength' : s.kind === 'long' ? 'long' : 'easy'];
      const out = base.slice();
      if (s.kind !== 'strength' && s.type !== 'race' && D.profile.zoneMethod !== 'talk') {
        const g = guideOf();
        out.push(g === 'pace'
          ? `Guía por ritmo: sigue el ritmo de la zona; la FC es solo una referencia${D.profile.module === 'trail' ? ' y en subida mandan las sensaciones (RPE)' : ''}. Si sube mucho al mismo ritmo, es deriva (calor o fatiga). No hace falta la FC para marcarla.`
          : g === 'mixed' ? 'Guía mixta: el ritmo es el objetivo y la FC el tope; si la FC pasa del tope de la zona, manda la FC.'
          : 'Guía por FC: deja que el ritmo salga solo; en subida o con calor irá más lento y es correcto.');
      }
      if (s.flat) out.push('Hoy en llano: mismo tiempo y zona; no compenses la falta de desnivel corriendo más rápido.');
      return out;
    }
    const howToHtml = s => { const l = howTo(s); return l.length ? `<div class="howto"><b>${icon('info')} Cómo ejecutarlo</b><ul>${l.map(x => `<li>${zText(x)}</li>`).join('')}</ul></div>` : ''; };

    /* ================= Guía (FC / Ritmo / Mixto) y tirada en llano ================= */
    const guideBadge = () => (D.profile.zoneMethod === 'talk' ? '' : `<button type="button" class="gbadge" data-coach="guide" aria-label="Cambiar la guía de las sesiones (ahora ${GUIDES[guideOf()]})">${icon('heart')} Guía: <b>${GUIDES[guideOf()]}</b></button>`);
    function setGuide(g, quiet = false) {
      if (!GUIDES[g]) return;
      D.profile.guide = g; D.profile.updatedAt = Date.now();
      logEvent('guide_set', { guide: g });
      save(); rerender();
      if (!quiet) showToast(g === 'pace' && !zonePaces() ? 'Guía por ritmo · añade una marca o tu ritmo umbral en el perfil para ver los ritmos' : `Guía de las sesiones: ${GUIDES[g]}${g === 'pace' ? ' · la FC no hace falta para marcar el tick' : ''}`);
    }
    const nextGuide = () => ({ hr: 'pace', pace: 'mixed', mixed: 'hr' }[guideOf()]);
    // Tirada larga de montaña en llano (solo esa sesión, el plan no cambia).
    const canFlat = s => s && s.kind === 'long' && D.profile.module === 'trail' && s.type !== 'race';
    function flatView(s) {
      if (!s || !s.flat || !canFlat(s)) return s;
      return { ...s, title: 'Tirada larga en llano', icon: 'run',
        steps: (s.steps || []).filter(x => x[0] !== 'Desnivel objetivo' && x[0] !== 'Bajadas' && x[0] !== 'Durabilidad')
          .map(x => (x[0] === 'Bloque principal' ? [x[0], String(x[1]).replace(' con repechos en {Z3}', ' en llano o asfalto, con 3–4 cambios de 5′ en {Z3}'), x[2]] : x)),
        note: 'Hoy en llano / asfalto sin D+: mismo tiempo en {Z2}. No compenses el desnivel corriendo más rápido; el resto del plan sigue igual.' };
    }
    function toggleFlat(id) {
      const f = findSession(id);
      if (!f || !canFlat(f.s) || f.s.done) return;
      f.s.flat = !f.s.flat; f.s.mt = Date.now();
      logEvent('session_flat', { date: f.s.date, flat: f.s.flat });
      save(); rerender();
      showToast(f.s.flat ? 'Tirada pasada a llano · el plan no cambia' : 'Tirada de nuevo con desnivel');
    }

    /* ================= Resumen de hoy en texto ================= */
    const plain = txt => String(txt || '').replace(/\{(Z[1-6])\}/g, (_, z) => {
      const p = D.profile, g = guideOf(), zp = zonePaces();
      const d = p.zoneMethod === 'talk' ? `${ZONES[z].say}` : g === 'pace' && zp ? `${zp[z]}/km` : g === 'mixed' && zp ? `${hrZones()[z]} ppm · ${zp[z]}/km` : `${hrZones()[z]} ppm`;
      return `${ZONES[z].short} (${d})`;
    }).replace(/\bZ([1-6])\b/g, (_, n) => ZONES[`Z${n}`].short);
    function todayText(T = todayKey()) {
      const raw = sessionOn(T), s = displaySession(raw);
      const day = parseKey(T).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
      const ex = dayList(T).filter(x => x.extra).map(x => `+ ${x.slot ? SLOTS[x.slot] + ': ' : ''}${x.title}${x.dur ? ` · ${x.dur}` : ''}${x.done ? ' · hecha' : ''}`);
      if (!s) return [`Guasón · ${cap(day)}`, ex.length ? 'Sin sesión del plan; entreno extra:' : 'Descanso. Recupera, hidrátate y duerme bien.', ...ex].join('\n');
      const out = [`Guasón · ${cap(day)}`, `${s.title}${s.dur ? ` · ${s.dur}` : ''}${raw.done ? ' · hecha' : ''}`];
      if (s.items) s.items.forEach(([n, r]) => out.push(`- ${n}: ${r}`));
      else (s.steps || []).forEach(([k, v]) => out.push(`- ${k}: ${plain(v)}`));
      const h = howTo(s);
      if (h.length) out.push(`Cómo: ${plain(h[0])}`);
      const t = heatOn(T);
      if (t != null && t >= 27) out.push(`Calor previsto: ${t} °C. Sal temprano, guíate por FC/sensaciones y bebe con sales.`);
      if (s.fuel && s.fuel.length) out.push(`Comida: ${s.fuel[0]}`);
      if (ex.length) out.push('Además:', ...ex);
      return out.join('\n');
    }
    async function copyText(txt) {
      try { await navigator.clipboard.writeText(txt); return true; } catch (e) { /* sin permiso: método antiguo */ }
      const ta = document.createElement('textarea');
      ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      return ok;
    }
    async function copyToday() {
      const txt = todayText();
      window.lastCopied = txt;
      const ok = await copyText(txt);
      logEvent('today_copy', {});
      showToast(ok ? 'Resumen de hoy copiado · pégalo en tus notas o en un widget' : 'No se pudo copiar: mantén pulsado el texto para copiarlo', null, null, !ok);
    }

    /* ================= Técnica de fuerza (figuras sin conexión) ================= */
    // Figura esquemática: h cabeza, n cuello, p cadera, ka/fa rodilla y pie de la pierna delantera, kb/fb la de atrás,
    // ea/ha codo y mano del brazo delantero, eb/hb del de atrás; x = accesorios (rect, line, circle, arrow).
    const POSES = {
      bulgarian: { h: [60, 36], n: [60, 46], p: [62, 76], ka: [44, 80], fa: [42, 106], kb: [72, 98], fb: [94, 80], ea: [58, 62], ha: [57, 76], eb: [62, 62], hb: [63, 76], x: [['rect', 84, 80, 26, 6], ['line', 88, 86, 88, 108], ['line', 106, 86, 106, 108], ['arrow', 30, 60, 30, 84]] },
      rdl: { h: [30, 56], n: [40, 62], p: [70, 70], ka: [58, 88], fa: [56, 107], kb: [60, 88], fb: [58, 107], ea: [44, 78], ha: [46, 92], eb: [46, 78], hb: [48, 92], x: [['line', 30, 92, 64, 92], ['circle', 30, 92, 7], ['circle', 64, 92, 7], ['arrow', 92, 76, 92, 54]] },
      stepup: { h: [64, 16], n: [64, 26], p: [66, 56], ka: [56, 68], fa: [60, 84], kb: [72, 82], fb: [76, 106], ea: [58, 40], ha: [54, 52], eb: [70, 40], hb: [74, 52], x: [['rect', 44, 84, 40, 24], ['arrow', 30, 80, 30, 50]] },
      sideplank: { h: [22, 70], n: [30, 78], p: [66, 90], ka: [84, 96], fa: [102, 103], kb: [86, 98], fb: [104, 105], ea: [30, 103], ha: [44, 104], eb: [30, 64], hb: [30, 50], x: [] },
      plank: { h: [18, 79], n: [28, 84], p: [66, 88], ka: [86, 94], fa: [104, 103], kb: [86, 95], fb: [104, 104], ea: [28, 104], ha: [44, 104], eb: [30, 104], hb: [46, 104], x: [] },
      boxdown: { h: [56, 14], n: [56, 24], p: [52, 52], ka: [64, 66], fa: [56, 80], kb: [42, 68], fb: [34, 92], ea: [44, 34], ha: [34, 38], eb: [46, 36], hb: [36, 40], x: [['rect', 46, 80, 34, 28], ['arrow', 22, 70, 22, 96]] },
      calf: { h: [58, 12], n: [58, 22], p: [58, 52], ka: [58, 74], fa: [56, 92], kb: [60, 74], fb: [58, 92], ea: [72, 34], ha: [86, 40], eb: [70, 36], hb: [86, 44], x: [['rect', 40, 92, 30, 16], ['line', 88, 10, 88, 108], ['arrow', 30, 96, 30, 76]] },
      tibialis: { h: [30, 16], n: [30, 26], p: [32, 58], ka: [40, 82], fa: [54, 102], kb: [42, 84], fb: [56, 104], ea: [30, 42], ha: [36, 56], eb: [32, 44], hb: [38, 58], x: [['line', 24, 6, 24, 108], ['arrow', 70, 104, 70, 88]] },
      mobility: { h: [70, 40], n: [70, 50], p: [62, 82], ka: [92, 86], fa: [82, 107], kb: [48, 107], fb: [28, 106], ea: [84, 54], ha: [98, 58], eb: [84, 58], hb: [98, 62], x: [['line', 102, 10, 102, 108], ['arrow', 74, 98, 92, 92]] },
      bench: { h: [28, 66], n: [38, 70], p: [74, 72], ka: [92, 78], fa: [96, 107], kb: [90, 80], fb: [94, 107], ea: [36, 58], ha: [40, 44], eb: [40, 58], hb: [44, 44], x: [['rect', 22, 76, 74, 7], ['line', 30, 83, 30, 108], ['line', 88, 83, 88, 108], ['circle', 42, 44, 7], ['arrow', 60, 54, 60, 34]] },
      pullup: { h: [60, 22], n: [60, 32], p: [60, 68], ka: [56, 86], fa: [62, 102], kb: [64, 86], fb: [68, 100], ea: [40, 30], ha: [44, 12], eb: [80, 30], hb: [76, 12], x: [['line', 20, 12, 100, 12], ['arrow', 96, 70, 96, 44]] },
      row: { h: [22, 64], n: [32, 70], p: [68, 86], ka: [86, 96], fa: [104, 106], kb: [86, 97], fb: [104, 107], ea: [40, 60], ha: [28, 48], eb: [42, 62], hb: [30, 50], x: [['line', 14, 48, 50, 48], ['line', 16, 48, 16, 108], ['arrow', 56, 70, 50, 56]] },
      jumpsquat: { h: [57, 22], n: [57, 32], p: [57, 62], ka: [46, 78], fa: [50, 94], kb: [68, 78], fb: [64, 94], ea: [48, 22], ha: [44, 8], eb: [66, 22], hb: [70, 8], x: [['arrow', 92, 96, 92, 64]] },
      crunch: { h: [36, 82], n: [44, 88], p: [66, 102], ka: [80, 82], fa: [96, 106], kb: [82, 84], fb: [98, 107], ea: [48, 76], ha: [38, 78], eb: [50, 78], hb: [40, 80], x: [['arrow', 24, 100, 34, 76]] },
      boxjump: { h: [50, 54], n: [44, 62], p: [30, 82], ka: [46, 92], fa: [36, 107], kb: [48, 94], fb: [38, 107], ea: [28, 70], ha: [18, 78], eb: [30, 72], hb: [20, 80], x: [['rect', 72, 76, 32, 32], ['arrow', 50, 40, 82, 62]] },
      skipping: { h: [58, 22], n: [58, 32], p: [58, 64], ka: [74, 64], fa: [70, 86], kb: [58, 86], fb: [56, 107], ea: [66, 46], ha: [70, 36], eb: [50, 46], hb: [46, 58], x: [['arrow', 92, 92, 92, 66]] },
      broadjump: { h: [74, 34], n: [68, 42], p: [52, 62], ka: [70, 66], fa: [80, 84], kb: [68, 70], fb: [78, 88], ea: [82, 44], ha: [94, 40], eb: [80, 48], hb: [92, 46], x: [['arrow', 14, 98, 46, 98]] },
      pushup: { h: [20, 62], n: [30, 68], p: [66, 80], ka: [86, 92], fa: [104, 104], kb: [86, 93], fb: [104, 105], ea: [30, 86], ha: [30, 106], eb: [32, 86], hb: [32, 106], x: [['arrow', 50, 98, 50, 74]] },
      overhead: { h: [60, 22], n: [60, 32], p: [60, 66], ka: [56, 86], fa: [56, 107], kb: [64, 86], fb: [64, 107], ea: [46, 30], ha: [46, 10], eb: [74, 30], hb: [74, 10], x: [['circle', 46, 10, 5], ['circle', 74, 10, 5], ['arrow', 98, 40, 98, 16]] },
      squat: { h: [58, 40], n: [58, 50], p: [52, 76], ka: [72, 80], fa: [66, 107], kb: [74, 82], fb: [68, 107], ea: [66, 58], ha: [64, 50], eb: [66, 60], hb: [64, 52], x: [['circle', 66, 52, 6], ['arrow', 98, 60, 98, 86]] },
      bridge: { h: [16, 100], n: [26, 100], p: [62, 80], ka: [82, 76], fa: [90, 107], kb: [84, 70], fb: [104, 56], ea: [34, 106], ha: [46, 106], eb: [36, 106], hb: [48, 106], x: [['arrow', 62, 102, 62, 82]] },
      lunge: { h: [58, 30], n: [58, 40], p: [58, 72], ka: [44, 82], fa: [42, 107], kb: [74, 96], fb: [90, 107], ea: [58, 56], ha: [56, 70], eb: [60, 56], hb: [60, 70], x: [['arrow', 26, 60, 26, 86]] },
      pallof: { h: [60, 22], n: [60, 32], p: [60, 66], ka: [56, 86], fa: [54, 107], kb: [64, 86], fb: [66, 107], ea: [70, 44], ha: [86, 46], eb: [72, 46], hb: [88, 48], x: [['line', 88, 47, 112, 40], ['rect', 112, 20, 4, 88], ['arrow', 70, 60, 94, 60]] },
      deadbug: { h: [16, 96], n: [24, 96], p: [58, 98], ka: [66, 78], fa: [84, 80], kb: [78, 98], fb: [100, 100], ea: [30, 82], ha: [30, 66], eb: [16, 92], hb: [6, 92], x: [['arrow', 100, 70, 100, 92]] },
      carry: { h: [60, 18], n: [60, 28], p: [60, 62], ka: [52, 84], fa: [50, 107], kb: [68, 84], fb: [72, 107], ea: [48, 44], ha: [46, 62], eb: [72, 44], hb: [74, 62], x: [['rect', 40, 62, 12, 10], ['rect', 68, 62, 12, 10], ['arrow', 88, 98, 112, 98]] },
      pogo: { h: [58, 16], n: [58, 26], p: [58, 58], ka: [57, 80], fa: [56, 100], kb: [61, 80], fb: [62, 100], ea: [50, 40], ha: [48, 56], eb: [66, 40], hb: [68, 56], x: [['arrow', 90, 104, 90, 84]] },
      dips: { h: [40, 40], n: [40, 50], p: [46, 80], ka: [76, 80], fa: [96, 107], kb: [76, 82], fb: [96, 106], ea: [30, 64], ha: [26, 80], eb: [32, 64], hb: [28, 80], x: [['rect', 10, 80, 30, 6], ['line', 14, 86, 14, 108], ['arrow', 60, 94, 60, 72]] },
      downhill: { h: [52, 30], n: [52, 40], p: [50, 68], ka: [62, 80], fa: [64, 94], kb: [42, 84], fb: [38, 90], ea: [40, 50], ha: [32, 60], eb: [62, 50], hb: [70, 58], x: [['line', 6, 72, 114, 108], ['arrow', 86, 84, 104, 96]] }
    };
    function poseSvg(name) {
      const q = POSES[name];
      if (!q) return '';
      const L = (a, b, cls) => `<line class="${cls}" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`;
      const props = q.x.map(([t, ...v]) => t === 'rect' ? `<rect class="tp" x="${v[0]}" y="${v[1]}" width="${v[2]}" height="${v[3]}" rx="2"/>`
        : t === 'circle' ? `<circle class="tp" cx="${v[0]}" cy="${v[1]}" r="${v[2]}"/>`
        : t === 'arrow' ? `<line class="ta" x1="${v[0]}" y1="${v[1]}" x2="${v[2]}" y2="${v[3]}" marker-end="url(#tarr)"/>`
        : `<line class="tp" x1="${v[0]}" y1="${v[1]}" x2="${v[2]}" y2="${v[3]}"/>`).join('');
      return `<svg class="tech-fig" viewBox="0 0 120 112" role="img" aria-label="Figura de la técnica">
        <defs><marker id="tarr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="tah"/></marker></defs>
        <line class="tg" x1="4" y1="108" x2="116" y2="108"/>${props}
        ${L(q.p, q.kb, 'tb')}${L(q.kb, q.fb, 'tb')}${L(q.n, q.eb, 'tb')}${L(q.eb, q.hb, 'tb')}
        ${L(q.n, q.p, 'tl')}${L(q.p, q.ka, 'tl')}${L(q.ka, q.fa, 'tl')}${L(q.n, q.ea, 'tl')}${L(q.ea, q.ha, 'tl')}
        <circle class="th" cx="${q.h[0]}" cy="${q.h[1]}" r="7"/></svg>`;
    }
    const TECH = [
      { re: /búlgara/i, pose: 'bulgarian', name: 'Sentadilla búlgara', steps: ['Pie de atrás sobre un banco a la altura de la rodilla; el de delante, a un paso largo.', 'Baja recto hasta que la rodilla de atrás casi toque el suelo, tronco ligeramente adelantado.', 'Sube empujando con el talón de la pierna delantera.'], errors: ['La rodilla de delante se va hacia dentro.', 'Pie delantero demasiado cerca del banco: el talón se levanta.'], warn: 'Si duele la rodilla, reduce el recorrido; nunca dolor articular.' },
      { re: /peso muerto/i, pose: 'rdl', name: 'Peso muerto rumano', steps: ['De pie, rodillas un poco flexionadas y la barra o las mancuernas pegadas a los muslos.', 'Lleva la cadera atrás con la espalda recta hasta notar estiramiento en los isquios.', 'Vuelve arriba apretando glúteos, sin echar el tronco atrás.'], errors: ['Redondear la espalda.', 'Convertirlo en sentadilla doblando mucho las rodillas.'], warn: 'Espalda neutra siempre; si notas la zona lumbar, baja el peso.' },
      { re: /step-up|subida al cajón/i, pose: 'stepup', name: 'Step-up alto', steps: ['Pie entero sobre un cajón alto (rodilla a 90° o algo más).', 'Sube empujando con la pierna de arriba, sin impulsarte con la de abajo.', 'Baja despacio, controlando 2–3 segundos.'], errors: ['Empujar con el pie del suelo.', 'Rodilla hacia dentro al subir.'], warn: 'Empieza con un cajón más bajo si pierdes el control al bajar.' },
      { re: /plancha lateral|antirrotación/i, pose: 'sideplank', name: 'Plancha lateral', steps: ['Codo bajo el hombro y pies juntos (o rodillas, para empezar).', 'Sube la cadera hasta que el cuerpo quede en línea recta.', 'Respira normal y aguanta el tiempo indicado.'], errors: ['Cadera caída o adelantada.', 'Hombro hundido sobre el codo.'], warn: 'Si molesta el hombro, apóyate con la mano o haz la versión con rodillas.' },
      { re: /^plancha|plancha$/i, pose: 'plank', name: 'Plancha', steps: ['Antebrazos en el suelo, codos bajo los hombros.', 'Cuerpo recto de cabeza a talones, abdomen y glúteos activos.', 'Respira y aguanta sin perder la línea.'], errors: ['Cadera alta o lumbar hundida.', 'Aguantar la respiración.'], warn: 'Mejor menos tiempo bien hecho que más con la lumbar hundida.' },
      { re: /descenso controlado/i, pose: 'boxdown', name: 'Descenso controlado en cajón', steps: ['De pie sobre un cajón bajo, apoyado en una pierna.', 'Baja el otro talón hacia el suelo en 3 segundos, flexionando la rodilla de apoyo.', 'Toca suave y vuelve a subir.'], errors: ['Dejarse caer al final.', 'Rodilla de apoyo hacia dentro.'], warn: 'Fortalece las bajadas (excéntrico); empieza con poca altura.' },
      { re: /gemelo|sóleo/i, pose: 'calf', name: 'Gemelo excéntrico', steps: ['Puntas de los pies en el borde de un escalón, con la mano en la pared.', 'Sube con las dos piernas.', 'Baja con una sola, despacio (3 segundos), hasta que el talón quede por debajo del escalón.'], errors: ['Bajar de golpe.', 'Rodilla bloqueada con tensión.'], warn: 'Muy útil para el tendón de Aquiles; molestia leve vale, dolor no.' },
      { re: /tibial/i, pose: 'tibialis', name: 'Tibial anterior', steps: ['Espalda apoyada en la pared, pies un paso por delante.', 'Levanta las puntas de los pies hacia la espinilla sin despegar los talones.', 'Baja despacio.'], errors: ['Hacerlo a tirones.', 'Separar la espalda de la pared.'], warn: 'Previene la periostitis; si arde mucho, para y sacude las piernas.' },
      { re: /movilidad/i, pose: 'mobility', name: 'Movilidad de tobillo y cadera', steps: ['Rodilla al suelo y pie delantero a un palmo de la pared.', 'Lleva la rodilla delantera hacia la pared sin levantar el talón.', 'Después adelanta la cadera para estirar el flexor de la pierna de atrás.'], errors: ['Levantar el talón.', 'Arquear la zona lumbar.'], warn: 'Suave y sin rebotes.' },
      { re: /press banca/i, pose: 'bench', name: 'Press banca', steps: ['Tumbado, pies en el suelo y escápulas juntas.', 'Baja la barra al pecho controlando.', 'Empuja hacia arriba sin despegar la cadera.'], errors: ['Rebotar la barra en el pecho.', 'Codos muy abiertos.'], warn: 'Siempre con alguien que te ayude cuando pruebes cargas altas.' },
      { re: /dominadas|suspensión/i, pose: 'pullup', name: 'Dominadas', steps: ['Agarre algo más abierto que los hombros, brazos estirados.', 'Tira llevando el pecho a la barra hasta pasar la barbilla.', 'Baja controlado hasta estirar.'], errors: ['Balancearse.', 'Medio recorrido.'], warn: 'Si no salen, haz negativas (solo bajar) o con goma.' },
      { re: /remo|trepa/i, pose: 'row', name: 'Remo invertido', steps: ['Bajo una barra baja o anillas, cuerpo recto y talones apoyados.', 'Tira llevando el pecho a la barra, juntando escápulas.', 'Baja controlado.'], errors: ['Cadera caída.', 'Tirar solo con los brazos.'], warn: 'Más vertical = más fácil.' },
      { re: /sentadilla con salto/i, pose: 'jumpsquat', name: 'Sentadilla con salto', steps: ['Media sentadilla con los brazos atrás.', 'Salta lo más alto posible extendiendo cadera, rodillas y tobillos.', 'Aterriza suave, amortiguando, y repite.'], errors: ['Aterrizar con las piernas rígidas.', 'Rodillas hacia dentro al caer.'], warn: 'Pocas repeticiones y de calidad; no con fatiga.' },
      { re: /abdominales/i, pose: 'crunch', name: 'Abdominales', steps: ['Tumbado, rodillas dobladas y manos junto a la cabeza.', 'Despega los hombros enrollando el tronco.', 'Baja despacio.'], errors: ['Tirar del cuello con las manos.', 'Hacerlo con impulso.'], warn: 'Respira al subir; la zona lumbar, pegada al suelo.' },
      { re: /saltos al cajón/i, pose: 'boxjump', name: 'Saltos al cajón', steps: ['Frente a un cajón estable, media sentadilla y brazos atrás.', 'Salta y aterriza en el cajón suave, con las rodillas flexionadas.', 'Baja andando, sin saltar hacia atrás.'], errors: ['Cajón demasiado alto.', 'Caer con las rodillas hacia dentro.'], warn: 'La altura es lo de menos: busca un aterrizaje silencioso.' },
      { re: /skipping|talones|rectas/i, pose: 'skipping', name: 'Skipping y técnica de carrera', steps: ['Rodilla alta y apoyo bajo la cadera, con el metatarso.', 'Brazos a 90° acompañando, hombros relajados.', 'Contactos cortos y rápidos.'], errors: ['Echar el tronco atrás.', 'Apoyar de talón por delante del cuerpo.'], warn: 'Mejor pocos metros bien hechos.' },
      { re: /salto horizontal|multisaltos/i, pose: 'broadjump', name: 'Salto horizontal', steps: ['Pies a la anchura de la cadera, brazos atrás.', 'Impulso de brazos y extensión completa hacia delante.', 'Aterriza con los dos pies a la vez, amortiguando.'], errors: ['Caer con las piernas rígidas.', 'Mirar al suelo.'], warn: 'Superficie que no resbale; para si molestan las rodillas.' },
      { re: /zancada/i, pose: 'lunge', name: 'Zancada atrás', steps: ['De pie, da un paso largo hacia atrás.', 'Baja hasta que la rodilla de atrás casi toque el suelo, tronco recto.', 'Vuelve empujando con el talón de la pierna de delante.'], errors: ['Rodilla de delante hacia dentro.', 'Paso tan corto que el talón de delante se levanta.'], warn: 'Si molesta la rodilla, menos recorrido; dolor articular, nunca.' },
      { re: /puente de glúteo|hip thrust/i, pose: 'bridge', name: 'Puente de glúteo / hip thrust', steps: ['Tumbado boca arriba (o con la espalda en un banco), pies apoyados.', 'Sube la cadera apretando glúteos hasta alinear rodilla, cadera y hombro.', 'Aguanta 1″ arriba y baja controlado.'], errors: ['Arquear la zona lumbar en lugar de usar el glúteo.', 'Empujar con la punta en vez de con el talón.'], warn: 'A una pierna es mucho más exigente: empieza con las dos.' },
      { re: /flexiones/i, pose: 'pushup', name: 'Flexiones', steps: ['Manos algo más abiertas que los hombros, cuerpo recto de cabeza a talones.', 'Baja el pecho hacia el suelo con los codos a unos 45°.', 'Empuja hasta estirar los brazos sin perder la línea.'], errors: ['Cadera hundida.', 'Codos totalmente abiertos en cruz.'], warn: 'Con las rodillas apoyadas o en un banco si aún no salen bien.' },
      { re: /press de hombros/i, pose: 'overhead', name: 'Press de hombros', steps: ['De pie, mancuernas a la altura de los hombros y abdomen activo.', 'Empuja hacia arriba hasta estirar los brazos junto a las orejas.', 'Baja controlado a los hombros.'], errors: ['Arquear la espalda para subir.', 'Bajar de golpe.'], warn: 'Si molesta el hombro, menos peso y menos recorrido.' },
      { re: /fondos/i, pose: 'dips', name: 'Fondos en banco', steps: ['Manos en el borde de un banco, dedos hacia delante y piernas estiradas o flexionadas.', 'Baja doblando los codos hasta unos 90°.', 'Empuja hasta estirar los brazos.'], errors: ['Bajar demasiado: tensa el hombro.', 'Codos abiertos hacia fuera.'], warn: 'Con las rodillas dobladas es más fácil.' },
      { re: /goblet/i, pose: 'squat', name: 'Sentadilla goblet', steps: ['Pesa al pecho sujeta con las dos manos, pies a la anchura de los hombros.', 'Baja llevando la cadera atrás y abajo, rodillas en la línea de los pies.', 'Sube empujando el suelo, pecho alto.'], errors: ['Talones que se levantan.', 'Rodillas hacia dentro.'], warn: 'Baja solo hasta donde mantengas la espalda recta.' },
      { re: /pallof/i, pose: 'pallof', name: 'Pallof press (antirrotación)', steps: ['De lado a una goma o polea anclada a la altura del pecho.', 'Lleva las manos al pecho y empuja al frente sin dejar que el tronco gire.', 'Aguanta 2″ y vuelve.'], errors: ['Girar el tronco hacia el anclaje.', 'Encoger los hombros.'], warn: 'Más lejos del anclaje = más difícil.' },
      { re: /dead bug/i, pose: 'deadbug', name: 'Dead bug', steps: ['Boca arriba, brazos al techo y rodillas a 90°.', 'Estira a la vez un brazo atrás y la pierna contraria, sin despegar la lumbar del suelo.', 'Vuelve y cambia de lado.'], errors: ['Arquear la lumbar.', 'Ir rápido.'], warn: 'Lento y respirando: es control, no fuerza.' },
      { re: /granjero/i, pose: 'carry', name: 'Paseo del granjero', steps: ['Una pesa en cada mano (o solo en una, para más antirrotación).', 'Camina erguido, hombros abajo y pasos cortos.', 'Deja las pesas con la espalda recta.'], errors: ['Inclinarse hacia un lado.', 'Encoger los hombros.'], warn: 'Trabajo integrado: agarre, tronco y pies a la vez.' },
      { re: /comba|pogo/i, pose: 'pogo', name: 'Saltos de comba (pogo)', steps: ['Saltos pequeños y rápidos sobre las puntas, rodillas casi estiradas.', 'Contacto corto y elástico, como un muelle.', 'Brazos relajados.'], errors: ['Caer de talón.', 'Saltos altos y lentos.'], warn: 'Reactividad suave del tendón: pocos contactos y nunca con molestias de Aquiles.' },
      { re: /burpees/i, pose: 'jumpsquat', name: 'Burpees controlados', steps: ['De pie, baja y apoya las manos.', 'Lleva los pies atrás a plancha (sin dejar caer la cadera).', 'Recoge los pies y sube con un salto suave.'], errors: ['Lumbar hundida en la plancha.', 'Ir tan rápido que se pierde la técnica.'], warn: 'Calidad antes que cantidad.' },
      { re: /bajada|giros|cambios de dirección|valla|voltereta|circuito/i, pose: 'downhill', name: 'Técnica de bajada y agilidad', steps: ['Tronco un poco adelantado y mirada 3–4 m por delante.', 'Pasos cortos y rápidos, sin frenar con el talón.', 'Brazos abiertos para equilibrarte.'], errors: ['Echarse atrás frenando.', 'Zancadas largas.'], warn: 'Las bajadas son carga excéntrica: súbelas poco a poco.' }
    ];
    const techFor = name => TECH.find(t => t.re.test(name)) || null;
    function openTech(name, dose) {
      const t = techFor(name);
      if (!t) return;
      $('tech-h').textContent = t.name;
      $('tech-sub').textContent = dose ? `Hoy: ${dose}` : 'Referencia visual';
      const q = encodeURIComponent(`${t.name} técnica correcta`);
      $('tech-body').innerHTML = `${poseSvg(t.pose)}
        <p class="section-t">Pasos</p><ol class="tech-steps">${t.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
        <p class="section-t">Errores típicos</p><ul class="tech-err">${t.errors.map(x => `<li>${icon('x')}<span>${esc(x)}</span></li>`).join('')}</ul>
        <p class="note warn">${icon('alert')}<span>${esc(t.warn)}</span></p>
        ${dose ? `<p class="small"><b>Dosis:</b> ${esc(dose)} · 2 repeticiones en reserva al acabar cada serie.</p>` : ''}
        <a class="btn" href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener noreferrer">${icon('activity')} Ver un vídeo <small>(requiere conexión)</small></a>`;
      logEvent('tech_open', { ex: t.pose });
      $('tech-dialog').showModal();
    }
    const techBtn = (name, dose) => (techFor(name) ? `<button type="button" class="link-btn tech-btn" data-act="tech" data-ex="${esc(name)}" data-dose="${esc(dose || '')}">Ver técnica</button>` : '');

    /* ================= Aviso de calor (opcional, previsión externa) ================= */
    const heatKey = () => `${LS('heat')}:${AUTH && AUTH.user ? AUTH.user.id : 'x'}`;
    // Se puede sustituir en las pruebas.
    let heatFetch = url => fetch(url, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('http'); return r.json(); });
    function heatCfg() { try { return JSON.parse(localStorage.getItem(heatKey())) || { on: false }; } catch (e) { return { on: false }; } }
    function heatSave(c) { try { localStorage.setItem(heatKey(), JSON.stringify(c)); } catch (e) { /* lleno */ } }
    let heatBusy = false;
    async function heatRefresh(force = false) {
      const c = heatCfg();
      if (!c.on || c.lat == null || heatBusy || !navigator.onLine) return;
      if (!force && c.at && Date.now() - c.at < 6 * 3600e3) return;
      heatBusy = true;
      try {
        const j = await heatFetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&daily=temperature_2m_max,apparent_temperature_max&timezone=auto&forecast_days=16`);
        const days = {}, d = j && j.daily;
        (d && d.time || []).forEach((k, i) => {
          const v = [d.temperature_2m_max && d.temperature_2m_max[i], d.apparent_temperature_max && d.apparent_temperature_max[i]].filter(Number.isFinite);
          if (isDateKey(k) && v.length) days[k] = Math.round(Math.max(...v));
        });
        heatSave({ ...heatCfg(), at: Date.now(), days, err: null });
      } catch (e) { heatSave({ ...heatCfg(), at: Date.now(), err: 'No se pudo consultar la previsión.' }); }
      heatBusy = false;
      rerender(); heatStatus();
    }
    function heatOn(k) { const c = heatCfg(); return c.on && c.days && c.days[k] != null ? c.days[k] : null; }
    function heatNote(s) {
      const t = s ? heatOn(s.date) : null;
      if (t == null || t < 27 || s.kind === 'strength') return '';
      const hard = QUALITY.has(s.type) || s.kind === 'long' || s.type === 'race';
      return `<p class="note warn heat">${icon('sun')}<span><b>Calor previsto: ${t} °C.</b> Sal temprano o al atardecer, guíate por FC y sensaciones (el ritmo bajará y es normal) y bebe con sales${hard ? '; en las partes de calidad, una zona menos' : ''}${t >= 32 ? '. Con más de 32 °C, valora cambiar el día o acortar' : ''}.</span></p>`;
    }
    function heatStatus() {
      const el = $('heat-status');
      if (!el) return;
      const c = heatCfg();
      $('heat-on').checked = Boolean(c.on);
      el.textContent = !c.on ? 'Apagado. Si lo activas, se envía tu ubicación aproximada (redondeada a ≈10 km) a Open-Meteo para leer la previsión; no se guarda en el servidor.'
        : c.err ? c.err : c.at ? `Previsión de ${Object.keys(c.days || {}).length} días · actualizada ${new Date(c.at).toLocaleString('es-ES', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}.` : 'Consultando la previsión…';
    }
    function heatEnable(on, coords = null) {
      if (!on) { heatSave({ on: false }); heatStatus(); rerender(); return; }
      const go = (lat, lon) => { heatSave({ on: true, lat: Math.round(lat * 10) / 10, lon: Math.round(lon * 10) / 10 }); logEvent('heat_on', {}); heatStatus(); heatRefresh(true); };
      if (coords) { go(coords.lat, coords.lon); return; }
      if (!navigator.geolocation) { heatSave({ on: false }); heatStatus(); showToast('Este navegador no da la ubicación: no se puede leer la previsión', null, null, true); return; }
      $('heat-status').textContent = 'Pidiendo la ubicación…';
      navigator.geolocation.getCurrentPosition(p => go(p.coords.latitude, p.coords.longitude),
        () => { heatSave({ on: false }); heatStatus(); showToast('Sin permiso de ubicación: el aviso de calor queda apagado', null, null, true); },
        { enableHighAccuracy: false, timeout: 15000, maximumAge: 6 * 3600e3 });
    }

    /* ================= Asistente (sin conexión, con confirmación) ================= */
    const CHAT_CHIPS = ['Estoy cansado hoy', 'Hazlo en llano', 'Pásalo a ritmo', 'Explícame este entreno', 'Muévelo a mañana', 'Añade fuerza mañana', 'Me voy una semana de vacaciones', 'Me duele la rodilla', 'Fija el entreno de mañana', '¿Qué ha cambiado?', 'Exportar la semana a COROS'];
    let chatPending = null;
    const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    function chatIntent(text) {
      const t = norm(text);
      if (/coros|\.fit\b|export|al reloj/.test(t)) return 'coros';
      if (/que (ha )?cambiad|por que (ha )?cambi|que cambia|que se ha movido/.test(t)) return 'changes';
      if (/vacacion|de viaje|\bviaje\b|me voy (de|a|el|una|unos|\d)|fuera (el|una|unos)|puente|\d+ (dias|semanas) (desde|a partir|fuera|sin)/.test(t)) return 'vac';
      if (/ya no me duele|estoy bien|me han dado el alta|\balta\b|recuperad[oa] de/.test(t)) return 'heal';
      if (/me duele|dolor|molestia|lesion|tendin|esguince|sobrecarga|fascitis|periostitis|cintilla/.test(t)) return 'injury';
      if (/desfij|desbloque|que se ajuste/.test(t)) return 'unpin';
      if (/\bfij|bloque|no (lo |la )?(cambies|muevas|toques)/.test(t)) return 'pin';
      if (/\b(anad|agreg|apil|mete|meter|meteme|suma|sumar)\w*|\bponme\b|\bpon (un|una)\b|doble sesion|otra sesion|otro entreno/.test(t)) return 'add';
      if (/cansad|agotad|fatig|reventad|sin fuerza|mal dormid|dormido mal|no he dormido|piernas cargadas|muy cargad/.test(t)) return 'tired';
      if (/llano|asfalto|sin desnivel|sin d\+|plano|sin cuestas|sin subidas/.test(t)) return 'flat';
      if (/explic|que (hago|toca)|como (lo )?(hago|ejecuto)|en que consiste|de que va|que significa/.test(t)) return 'explain';
      if (/mixt|ambos|las dos|ritmo y (fc|pulso)/.test(t)) return 'g-mixed';
      if (/\britmo\b|min\/km|\bpace\b/.test(t)) return 'g-pace';
      if (/pulso|pulsaciones|\bfc\b|frecuencia|ppm|cardiac/.test(t)) return 'g-hr';
      if (/muev|mueve|manana|cambia(r)? de dia|otro dia|aplaz|retras/.test(t)) return 'move';
      return 'unknown';
    }
    // Sesión a la que se refiere: la de hoy; si no hay, la siguiente pendiente (para «llano», la próxima tirada de montaña en 7 días).
    function chatTarget(intent) {
      const T = todayKey();
      const pend = [0, 1, 2, 3, 4, 5, 6, 7].map(d => sessionOn(addDays(T, d))).filter(s => s && !s.done);
      if (intent === 'flat') return pend.find(canFlat) || null;
      const today = sessionOn(T);
      if (today) return today;
      return intent === 'move' ? null : pend[0] || null;
    }
    function riskPreview(s, target) {
      const other = sessionOn(target), from = s.date;
      const at = k => (k === target ? s : k === from ? other : sessionOn(k));
      const high = x => x && x.load === 'high';
      if (high(s) && (high(at(addDays(target, -1))) || high(at(addDays(target, 1))))) return 'Ojo: quedarían dos días seguidos de carga alta. Valora dejar un día suave entre medias.';
      if (high(other) && (high(at(addDays(from, -1))) || high(at(addDays(from, 1))))) return 'Ojo: quedarían dos días seguidos de carga alta. Valora dejar un día suave entre medias.';
      return '';
    }
    const brief = s => `«${esc(s.title)}»${s.dur ? ` · ${esc(s.dur)}` : ''}`;
    // «Añade fuerza mañana», «mete un rodaje el jueves por la tarde»…
    function chatAddParse(text) {
      const T = todayKey(), mod = D.profile.module;
      let t = norm(text);
      const slot = /por la manana|de manana temprano|temprano/.test(t) ? 'am' : /tarde/.test(t) ? 'pm' : /noche/.test(t) ? 'night' : '';
      t = t.replace(/por la manana|de manana temprano/g, ' ');
      const type = /fuerza|gimnasio|gym|pesas/.test(t) ? (mod === 'opos' ? 'ostrength' : 'strength')
        : /movilidad|estiramient|yoga|tecnica/.test(t) ? 'technique'
        : /tirada|larga/.test(t) ? (mod === 'opos' ? 'fondo' : 'long')
        : /regenerativ|recuperacion/.test(t) ? (mod === 'opos' ? 'aerobic' : 'recovery')
        : /simulacro|prueba fisica/.test(t) && mod === 'opos' ? 'mock'
        : /series|calidad|cuestas|umbral|intervalos/.test(t) ? { trail: 'hills', road: 'intervals', opos: 'series' }[mod]
        : /rodaje|correr|trote|suave|carrera continua/.test(t) ? (mod === 'opos' ? 'aerobic' : 'easy') : null;
      const days = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
      let date = T;
      if (/pasado manana/.test(t)) date = addDays(T, 2);
      else if (/manana/.test(t)) date = addDays(T, 1);
      else if (!/\bhoy\b/.test(t)) { const i = days.findIndex(d => t.includes(d)); if (i >= 0) { let k = addDays(T, 1); while (weekdayIdx(k) !== i) k = addDays(k, 1); date = k; } }
      return { type, date, slot };
    }
    const MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    // «del 18 al 24», «del 3 de agosto al 10», «una semana desde el lunes», «15 días», «este finde», «correré algo» (flexible).
    function chatVacParse(text) {
      const T = todayKey(), t = norm(text);
      const dayAt = (d, mon) => {
        const y = Number(T.slice(0, 4));
        let mi = mon != null ? mon : Number(T.slice(5, 7)) - 1, k = `${y}-${pad(mi + 1)}-${pad(d)}`;
        if (!isDateKey(k)) return null;
        if (k <= T) { if (mon == null) { mi += 1; k = mi > 11 ? `${y + 1}-01-${pad(d)}` : `${y}-${pad(mi + 1)}-${pad(d)}`; } else k = `${y + 1}-${pad(mi + 1)}-${pad(d)}`; }
        return isDateKey(k) ? k : null;
      };
      const mo = s => { const i = MONTHS_ES.findIndex(m => s && s.startsWith(m.slice(0, 3))); return i >= 0 ? i : null; };
      const flex = /correre|algo suave|flexib|opcional|si puedo|algun rodaje|trotar/.test(t);
      let a = null, b = null, m;
      if ((m = t.match(/del?\s+(\d{1,2})(?:\s+de\s+([a-z]+))?\s+al?\s+(\d{1,2})(?:\s+de\s+([a-z]+))?/))) {
        a = dayAt(Number(m[1]), mo(m[2]) != null ? mo(m[2]) : mo(m[4]));
        b = a && dayAt(Number(m[3]), mo(m[4]) != null ? mo(m[4]) : Number(a.slice(5, 7)) - 1);
        if (a && b && b < a) b = addDays(b, 0) < a ? null : b;
      } else {
        const len = /finde|fin de semana/.test(t) ? 2 : (m = t.match(/(\d+)\s*dias/)) ? Number(m[1]) : (m = t.match(/(\d+)\s*semanas/)) ? Number(m[1]) * 7 : /dos semanas|quincena/.test(t) ? 15 : /una semana|7 dias/.test(t) ? 7 : /un mes|mes entero/.test(t) ? 30 : /puente/.test(t) ? 4 : null;
        if (!len) return null;
        if (/finde|fin de semana/.test(t)) a = addDays(T, ((5 - weekdayIdx(T)) + 7) % 7 || 7);
        else if ((m = t.match(/(?:desde|a partir)\s+(?:el\s+)?(\d{1,2})(?:\s+de\s+([a-z]+))?/))) a = dayAt(Number(m[1]), mo(m[2]));
        else if (/(desde|a partir|el) (lunes|martes|miercoles|jueves|viernes|sabado|domingo)|manana/.test(t)) a = chatAddParse(text).date;
        else a = addDays(T, 1);
        b = a && addDays(a, Math.min(len, 60) - 1);
      }
      if (!a || !b || b < a || diffDays(a, b) > 59) return null;
      return { startDate: a, endDate: b, mode: flex ? 'flex' : 'off' };
    }
    const BODY = ['rodilla', 'tobillo', 'gemelo', 'soleo', 'aquiles', 'tendon de aquiles', 'cadera', 'isquio', 'isquiotibial', 'cuadriceps', 'espalda', 'lumbar', 'pie', 'planta', 'fascia', 'tibia', 'cintilla', 'pubis', 'ingle', 'hombro', 'gluteo', 'pierna'];
    function chatInjParse(text) {
      const t = norm(text), m = t.match(/(\d{1,2})\s*(?:\/\s*10|de 10|sobre 10)/) || t.match(/dolor (?:de |del? )?(\d{1,2})\b/);
      const area = BODY.find(b => t.includes(b)) || '';
      const pain = m ? clamp(Number(m[1]), 1, 10) : /mucho|fuerte|no puedo/.test(t) ? 7 : /poco|leve|algo/.test(t) ? 3 : 4;
      return { area: area ? area.replace('tendon de aquiles', 'Aquiles').replace('soleo', 'sóleo').replace('cuadriceps', 'cuádriceps').replace('gluteo', 'glúteo') : '', painLevel: pain, last24hOk: !/peor|empeor|mas que ayer/.test(t), guess: !m && !/mucho|fuerte|no puedo|poco|leve|algo/.test(t) };
    }
    function chatPropose(intent, text = '') {
      const T = todayKey(), s = chatTarget(intent), frozen = '<span class="tiny muted">Solo cambia esta sesión; el resto del plan sigue igual.</span>';
      const none = { text: 'Hoy no tienes entreno: toca descanso. Si quieres, pregúntame por el de mañana desde su ficha.' };
      switch (intent) {
        case 'tired': {
          if (!s || s.date !== T) return none;
          if (s.done) return { text: `La sesión de hoy (${brief(s)}) ya está hecha. Esta noche, prioriza dormir y mañana valora cómo te levantas.` };
          if (s.type === 'race') return { text: 'Hoy es día de carrera: sal aún más controlado, usa el tiempo seguro del briefing y no persigas a nadie. No cambio la sesión.' };
          const prev = D.sleep;
          D.sleep = { date: T, bad: true, why: 'tired' };
          const v = displaySession(s);
          D.sleep = prev;
          return { text: `Te propongo rebajar solo la de hoy: ${brief(s)} → «${esc(v.title)}»${v.dur ? ` · ${esc(v.dur)}` : ''}.${QUALITY.has(s.type) ? ' Si prefieres hacerla otro día con buenas piernas, dime «muévelo a mañana».' : ''}<br>${frozen}`,
            apply: () => { D.sleep = { date: T, bad: true, why: 'tired' }; logEvent('chat_apply', { intent }); save(); rerender(); return 'Hecho: sesión de hoy rebajada.'; } };
        }
        case 'flat': {
          if (D.profile.module !== 'trail') return { text: 'Eso es para las tiradas largas de montaña; en tu plan ya se corren en llano.' };
          if (!s) return { text: 'No tienes ninguna tirada larga de montaña pendiente en los próximos 7 días.' };
          const v = flatView({ ...s, flat: !s.flat });
          return { text: s.flat ? `La tirada del ${esc(fmtDayShort(s.date))} ya está en llano. ¿La devuelvo a montaña (${esc(String(sessionDplus({ ...s, flat: false })))} m D+)?`
              : `La tirada del ${esc(fmtDayShort(s.date))} (${brief(s)}) pasaría a «${esc(v.title)}»: mismo tiempo en Resistencia aeróbica, sin desnivel. No compenses corriendo más rápido.<br>${frozen}`,
            apply: () => { toggleFlat(s.id); return s.flat ? 'Hecho: tirada en llano.' : 'Hecho: tirada de nuevo con desnivel.'; } };
        }
        case 'g-pace': case 'g-hr': case 'g-mixed': {
          const g = intent.slice(2);
          if (D.profile.zoneMethod === 'talk') return { text: 'Entrenas por sensaciones (habla + RPE). Para guiarte por FC o ritmo, cambia el método de zonas en tu perfil.' };
          if (guideOf() === g) return { text: `Ya te guías por ${GUIDES[g]}.` };
          const old = D.profile.guide, before = zonePill('Z2');
          D.profile.guide = g; const after = zonePill('Z2'); D.profile.guide = old;
          return { text: `Cambio la guía de las sesiones de ${GUIDES[guideOf()]} a ${GUIDES[g]}. Ejemplo en Resistencia aeróbica: ${before} → ${after}.${g === 'pace' ? ' Sin pulsómetro también puedes marcar el tick; la FC queda como referencia de deriva.' : ''}${g === 'pace' && !zonePaces() ? ' <b>Añade una marca o tu ritmo umbral en el perfil para ver los ritmos.</b>' : ''}<br><span class="tiny muted">No cambia la carga del plan, solo cómo se muestran las zonas.</span>`,
            apply: () => { setGuide(g, true); return `Hecho: guía por ${GUIDES[g]}.`; } };
        }
        case 'move': {
          if (!s || s.date !== T) return none;
          if (s.done) return { text: 'La sesión de hoy ya está hecha.' };
          const to = addDays(T, 1);
          if (monthOf(to) !== monthOf(T)) return { text: 'Mañana ya es otro mes y su plan es distinto: mejor hazla hoy más suave («estoy cansado hoy») o descansa.' };
          const other = sessionOn(to), risk = riskPreview(s, to), vo = vacationOn(to);
          if (other && (other.done || other.pinned || other.act)) return { text: `Mañana tienes «${esc(other.title)}» ${other.done || other.act ? 'ya hecha' : 'fijada'}: no la toco. Si quieres, rebaja la de hoy («estoy cansado hoy»)${other.pinned && !other.done ? ' o desfija la de mañana' : ''}.` };
          if (vo && vo.mode === 'off') return { text: 'Mañana empiezan tus vacaciones sin entrenar: mejor hazla hoy más suave («estoy cansado hoy») o descansa.' };
          return { text: `${brief(s)} pasa a mañana${other ? ` y «${esc(other.title)}» viene a hoy` : ''}.${s.pinned ? ' Está fijada: sigue fijada en su nuevo día.' : ''}${risk ? `<br><b>${esc(risk)}</b>` : ''}<br>${frozen}`,
            apply: () => { moveSession(s.id, to); return 'Hecho: sesión movida.'; } };
        }
        case 'explain': {
          if (!s) return none;
          const v = displaySession(flatView(s));
          const steps = v.items ? v.items.map(([n, r]) => `${esc(n)}: ${esc(r)}`) : (v.steps || []).map(([k, x]) => `${esc(k)}: ${fmt(x)}`);
          return { text: `<b>${esc(v.title)}</b>${v.dur ? ` · ${esc(v.dur)}` : ''}<ul class="chat-ul">${steps.map(x => `<li>${x}</li>`).join('')}</ul><b>Cómo ejecutarlo</b><ul class="chat-ul">${howTo(v).map(x => `<li>${zText(x)}</li>`).join('')}</ul>` };
        }
        case 'add': {
          const o = chatAddParse(text);
          if (!o.type) return { text: '¿Qué entreno añado? Por ejemplo: «añade fuerza mañana», «mete un rodaje el jueves por la tarde» o «añade movilidad hoy». También puedes usar «Añadir entreno» en Hoy o en el calendario.' };
          if (!D.months[monthOf(o.date)]) return { text: `Ese día está fuera del plan previsto (${PLAN_MONTHS} meses): no puedo añadirlo todavía.` };
          const x = buildExtra(o), others = dayList(o.date), risk = dayRisk(o.date, [...others, x]);
          return { text: `Añado ${brief(x)} el ${esc(fmtDayShort(o.date))}${x.slot ? ` (${esc(SLOTS[x.slot].toLowerCase())})` : ''}${others.length ? `, además de ${others.map(s => `«${esc(s.title)}»`).join(' y ')}` : ''}.${x.items ? `<ul class="chat-ul">${x.items.map(([n, r]) => `<li>${esc(n)}: ${esc(r)}</li>`).join('')}</ul>` : ''}${risk ? `<br><b>${zText(risk)}</b>` : ''}<br><span class="tiny muted">No toca el plan del mes: se apila como entreno extra y lo puedes editar o borrar.</span>`,
            apply: () => { putExtra(x); return `Hecho: ${x.title} añadido el ${fmtDayShort(o.date)}.`; } };
        }
        case 'coros': {
          const w = corosWeek(todayKey());
          return { text: `Esta semana hay ${w.inc.length} ${w.inc.length === 1 ? 'entreno de carrera' : 'entrenos de carrera'} para el reloj${w.out.length ? `; ${w.out.length} no se exportan (bici, movilidad, fuerza, hechos…)` : ''}. Te abro la ventana de exportación.`,
            apply: () => { $('chat-dialog').close(); openCoros(todayKey()); return 'Abierto.'; } };
        }
        case 'changes': {
          const L = D.lastReconcileLog;
          if (!L || !L.at) return { text: 'El plan no ha cambiado desde que se generó: solo se reajusta cuando cambias el perfil, las carreras, las vacaciones, una molestia o las zonas.' };
          const ch = [...(L.changed || []).map(c => `${fmtDayShort(c.date)}: ${c.from} → ${c.to}`), ...(L.added || []).map(c => `${fmtDayShort(c.date)}: nuevo ${c.to}`), ...(L.removed || []).map(c => `${fmtDayShort(c.date)}: quitado ${c.from}`)].slice(0, 6);
          const kept = (L.kept || []).filter(k => k.date >= todayKey()).slice(0, 4);
          return { text: `<b>${esc(REC_REASON[L.reason] || cap(L.reason))}</b> · ${L.n} ${L.n === 1 ? 'cambio' : 'cambios'} desde el ${esc(fmtDate(L.from))}.${ch.length ? `<ul class="chat-ul">${ch.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${kept.length ? `<b>Respetadas</b><ul class="chat-ul">${kept.map(k => `<li>${esc(fmtDayShort(k.date))}: ${esc(k.title)} (${esc(k.why)})</li>`).join('')}</ul>` : ''}` };
        }
        case 'vac': {
          const v = chatVacParse(text);
          if (!v) return { text: '¿Qué días? Por ejemplo: «me voy de vacaciones del 18 al 24», «una semana desde el lunes», «este finde de viaje» o «15 días desde el 3 de agosto, correré algo» (flexible). También tienes el botón «Viaje / vacaciones» en la ficha del plan.' };
          const nv = normalizeVacation({ id: newId(), ...v }), r = rampOf(nv), len = diffDays(v.startDate, v.endDate) + 1;
          const n = Object.values(D.months).flatMap(m => m.sessions).filter(s => !s.extra && s.date >= v.startDate && s.date <= v.endDate && s.date > todayKey()).length;
          const prot = Object.values(D.months).flatMap(m => m.sessions).filter(s => s.date >= v.startDate && s.date <= v.endDate && protectedWhy(s));
          return { text: `${v.mode === 'off' ? 'Vacaciones sin entrenar' : 'Vacaciones flexibles'} del ${esc(fmtDate(v.startDate))} al ${esc(fmtDate(v.endDate))} (${len} ${len === 1 ? 'día' : 'días'}): ${v.mode === 'off' ? `${n} ${n === 1 ? 'entreno se quita' : 'entrenos se quitan'}` : `${n} ${n === 1 ? 'entreno pasa' : 'entrenos pasan'} a suaves y opcionales`}.${r ? ` Vuelta progresiva de ${r.days} ${r.days === 1 ? 'día' : 'días'} empezando al ${Math.round(r.f * 100)} %, sin series los primeros ${r.noQ}.` : ''}${prot.length ? ` Respeto ${prot.map(s => `«${esc(s.title)}» (${esc(protectedWhy(s))})`).join(', ')}.` : ''}${v.mode === 'off' && len > 14 ? ' Al volver, la tirada larga parte del tope de seguridad estricto.' : ''}`,
            apply: () => { const res = applyReturnRamp(nv); save(); rerender(); return `Hecho: vacaciones guardadas, ${res ? res.changed : 0} entrenos ajustados.`; } };
        }
        case 'injury': {
          const o = chatInjParse(text), T = todayKey(), cap0 = safetyCap(D.profile);
          const next = Object.values(D.months).flatMap(m => m.sessions).filter(s => !s.extra && s.date >= T && s.date <= addDays(T, 10) && !protectedWhy(s)).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
          const alt = next.map(s => { const a = buildInjuryAlternative(origOf(s), { ...o, active: true }, cap0); return `${fmtDayShort(s.date)}: ${s.alt ? TYPE_NAMES[s.alt] || s.alt : s.title} → ${a.title}`; });
          return { text: `${o.area ? `Molestia en ${esc(o.area)}` : 'Molestia'}, dolor ${o.painLevel}/10${o.last24hOk ? '' : ' y peor en 24 h'}${o.guess ? ' <small class="muted">(no me has dicho el dolor de 0 a 10: pongo 4; dímelo y lo ajusto)</small>' : ''}. Los próximos 10 días pasan a alternativas sin impacto:<ul class="chat-ul">${alt.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${o.painLevel >= 7 ? '<b>Con dolor fuerte, consulta con un fisio o médico si no mejora en 48–72 h.</b><br>' : ''}<span class="tiny muted">Lo hecho y lo fijado no cambia. Cuando estés bien, dime «ya no me duele».</span>`,
            apply: () => { D.injury = { active: true, area: o.area, painLevel: o.painLevel, last24hOk: o.last24hOk, since: injuryActive() && D.injury.since ? D.injury.since : todayKey(), mt: Date.now() }; const n = reconcileFutureSessions(D, { reason: 'lesión' }); save(); rerender(); return `Hecho: ${n} entrenos pasan a sin impacto.`; } };
        }
        case 'heal': {
          if (!injuryActive()) return { text: 'No tenías ninguna molestia apuntada: el plan sigue normal.' };
          return { text: `¡Bien! Quito la molestia${D.injury.area ? ` de ${esc(D.injury.area)}` : ''} y los entrenos vuelven a ser de carrera desde mañana. Si al correr reaparece, dímelo.`,
            apply: () => { D.injury = { ...D.injury, active: false, painLevel: 0, last24hOk: true, mt: Date.now() }; const n = reconcileFutureSessions(D, { reason: 'alta' }); save(); rerender(); return `Hecho: alta, ${n} entrenos vuelven a la carrera.`; } };
        }
        case 'pin': case 'unpin': {
          const k = chatAddParse(text).date, T = todayKey();
          const s = dayList(k).find(x => !x.extra && !x.done) || (k === T ? null : null);
          if (!s) return { text: `El ${esc(fmtDayShort(k))} no hay ningún entreno pendiente que ${intent === 'pin' ? 'fijar' : 'desfijar'}.` };
          if (intent === 'pin' && s.pinned) return { text: `«${esc(s.title)}» ya está fijada.` };
          if (intent === 'unpin' && !s.pinned) return { text: `«${esc(s.title)}» no está fijada: ya se ajusta con el plan.` };
          return { text: intent === 'pin' ? `Fijo «${esc(s.title)}» del ${esc(fmtDayShort(k))}: aunque cambies el perfil, añadas vacaciones o una molestia, el entrenador no la cambiará.` : `Desfijo «${esc(s.title)}» del ${esc(fmtDayShort(k))}: se ajustará con el plan la próxima vez que cambies algo.`,
            apply: () => { togglePin(s.id); return intent === 'pin' ? 'Hecho: fijada.' : 'Hecho: desfijada.'; } };
        }
        default:
          return { text: 'Aún no entiendo eso. Prueba con: «estoy cansado hoy», «hazlo en llano», «pásalo a ritmo», «pásalo a FC», «explícame este entreno», «muévelo a mañana», «añade fuerza mañana», «me voy de vacaciones del 18 al 24», «me duele la rodilla, 4 de 10», «fija el entreno de mañana», «¿qué ha cambiado?» o «exportar a COROS».' };
      }
    }
    function chatAdd(who, html, prop = null) {
      const log = $('chat-log'), el = document.createElement('div');
      el.className = `msg ${who}`;
      el.innerHTML = who === 'me' ? esc(html) : html;
      if (prop && prop.apply) {
        el.insertAdjacentHTML('beforeend', `<div class="btn-row chat-btns"><button type="button" class="btn primary" data-chat="apply">${icon('check')} Aplicar</button><button type="button" class="btn" data-chat="discard">Descartar</button></div>`);
        chatPending = { el, apply: prop.apply };
      }
      log.appendChild(el);
      log.scrollTop = log.scrollHeight;
    }
    function chatAsk(text) {
      const t = String(text || '').trim().slice(0, 200);
      if (!t) return;
      if (chatPending) { chatPending.el.querySelector('.chat-btns')?.remove(); chatPending = null; }
      chatAdd('me', t);
      const intent = chatIntent(t), prop = chatPropose(intent, t);
      logEvent('chat_ask', { intent });
      chatAdd('bot', prop.text, prop);
    }
    function openChat() {
      if (!$('chat-log').children.length) chatAdd('bot', 'Hola. Puedo ajustar la sesión de hoy, pasar una tirada a llano, cambiar la guía (FC, ritmo o mixto), moverla a mañana, explicarte el entreno, añadir otro entreno, apuntar vacaciones o una molestia, fijar una sesión, contarte qué ha cambiado o exportar la semana a COROS. Siempre te enseño el cambio antes y tú decides si se aplica.');
      $('chat-chips').innerHTML = CHAT_CHIPS.map(c => `<button type="button" class="chip" data-chat-chip="${esc(c)}">${esc(c)}</button>`).join('');
      $('chat-dialog').showModal();
    }
    function chatResolve(ok) {
      if (!chatPending) return;
      const p = chatPending;
      chatPending = null;
      p.el.querySelector('.chat-btns')?.remove();
      chatAdd('bot', ok ? esc(p.apply() || 'Hecho.') : 'Descartado: no cambio nada.');
    }

    document.addEventListener('click', e => {
      const g = e.target.closest('[data-coach]');
      if (g) {
        e.preventDefault();
        if (g.dataset.coach === 'guide') setGuide(nextGuide());
        else if (g.dataset.coach === 'copy') copyToday();
        else if (g.dataset.coach === 'chat') openChat();
        return;
      }
      const chip = e.target.closest('[data-chat-chip]');
      if (chip) { chatAsk(chip.dataset.chatChip); return; }
      const cb = e.target.closest('[data-chat]');
      if (cb) chatResolve(cb.dataset.chat === 'apply');
    });
    $('chat-form').addEventListener('submit', e => { e.preventDefault(); chatAsk($('chat-in').value); $('chat-in').value = ''; });
    $('heat-on').addEventListener('change', e => heatEnable(e.target.checked));
    window.addEventListener('online', () => heatRefresh());
