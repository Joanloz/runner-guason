
    /* ================= Varios entrenos en el mismo día ================= */
    // Los entrenos extra se guardan en sessions[] del mes (extra: true) con su propio id, franja, tick, sensación, log y mt:
    // se mezclan por id entre dispositivos y se borran con «deleted», como el resto. No cuentan para el cumplimiento del plan.
    const XTYPES = {
      trail: ['easy', 'long', 'hills', 'threshold', 'recovery', 'strength', 'strength2', 'technique', 'xrace', 'custom'],
      road: ['easy', 'long', 'intervals', 'tempo', 'recovery', 'strength', 'strength2', 'technique', 'xrace', 'custom'],
      opos: ['aerobic', 'fondo', 'series', 'speed', 'mock', 'ostrength', 'circuit', 'technique', 'xrace', 'custom']
    };
    // Catálogo completo para «Añadir entreno», sin ocultar por módulo.
    const XGROUPS = [['Carrera y trail', ['easy', 'long', 'recovery', 'fartlek', 'xrace']], ['Calidad', ['hills', 'threshold', 'intervals', 'tempo']],
      ['Fuerza y movilidad', ['strength', 'strength2', 'technique', 'mobility']], ['Sin impacto', ['bike', 'swim', 'aquajog', 'elliptical', 'row']],
      ['Oposición y pruebas físicas', ['aerobic', 'fondo', 'series', 'speed', 'mock', 'ostrength', 'circuit']], ['Otros', ['custom']]];
    const XALL = XGROUPS.flatMap(g => g[1]);
    const isCross = t => Boolean(CROSS[t]) && t !== 'gym';
    const XNAMES = { ...TYPE_NAMES, mock: 'Simulacro / prueba física', xrace: 'Carrera o prueba', custom: 'Personalizado (título, duración, km, D+ y zona)' };
    function dayList(k) {
      const m = D.months[monthOf(k)];
      if (!m) return [];
      return m.sessions.filter(s => s.date === k).sort((a, b) => (a.extra - b.extra) || (SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot]) || (a.mt - b.mt));
    }
    const demanding = s => s && (s.load === 'high' || s.kind === 'hard' || s.kind === 'long' || s.type === 'race');
    // Aviso antilesión discreto: dos sesiones exigentes el mismo día.
    function dayRisk(k, list = dayList(k)) {
      return list.filter(demanding).length >= 2 ? 'Dos sesiones exigentes el mismo día: sepáralas al menos 6 h y haz la segunda suave, o pasa una a otro día.' + cite('dicharry') : '';
    }
    const weekOfMonth = k => Math.floor((weekdayIdx(`${monthOf(k)}-01`) + parseKey(k).getDate() - 1) / 7);
    function buildExtra(o) {
      const p = D.profile, k = o.date;
      const wk = Math.floor(diffDays('2024-01-01', mondayOf(k)) / 7);
      const sv = ['A', 'B', 'C'].indexOf(o.variant);
      const c = ctxFor(p, 1, 1, false, p.module === 'opos' ? null : safetyCap(p), { v: wk % 3, sv: sv >= 0 ? sv : wk % 3, clash: dayList(addDays(k, 1)).some(demanding) });
      let s;
      if (isCross(o.type)) {
        const X = CROSS[o.type], z = ZONES[o.zone] ? o.zone : o.type === 'mobility' ? 'Z1' : 'Z2', dur = clamp(Math.round(Number(o.dur) || 45), 5, 600), km = Number(o.km) > 0 ? Math.round(Number(o.km) * 10) / 10 : 0;
        s = { type: o.type, kind: 'cross', load: ZONES[z].n >= 4 ? 'mid' : 'low', icon: X.icon, label: 'Sin impacto', impact: X.impact, title: String(o.title || '').trim().slice(0, 60) || X.name, durMin: dur, km,
          steps: o.type === 'mobility' ? [['Movilidad', `${dur}′ de movilidad suave (cadera, tobillo, columna)`, true]] : [['Bloque principal', `${hm(dur)}${km ? ` · ${String(km).replace('.', ',')} km` : ''} en {${z}}`, true]],
          note: X.impact === 'none' ? 'Sin impacto: suma al motor aeróbico sin cargar tendones; no cuenta para el tope de la tirada larga.' : 'Poco impacto.' };
      } else if (o.type === 'custom' || o.type === 'xrace') {
        const race = o.type === 'xrace', z = ZONES[o.zone] ? o.zone : race ? 'Z4' : 'Z2', n = ZONES[z].n;
        const dur = clamp(Math.round(Number(o.dur) || 45), 5, 600), km = Number(o.km) > 0 ? Math.round(Number(o.km) * 10) / 10 : 0, up = Number(o.up) > 0 ? Math.round(Number(o.up)) : 0;
        const bits = [hm(dur), km ? `${String(km).replace('.', ',')} km` : '', up ? `+${up} m` : ''].filter(Boolean).join(' · ');
        s = { type: o.type, kind: race || n >= 4 ? 'hard' : 'run', load: race || n >= 4 ? 'high' : n === 3 ? 'mid' : 'low', icon: race ? 'flag' : 'run',
          label: race ? 'Carrera' : 'Libre', title: String(o.title || '').trim().slice(0, 60) || (race ? 'Carrera o prueba' : 'Entreno libre'), durMin: dur,
          steps: [['Bloque principal', `${bits} en {${z}}`, true]], dplus: up, km,
          note: race ? 'Fuera del plan: los 2 días siguientes, suaves.' : n >= 4 ? 'Intensidad alta fuera del plan: cuenta como sesión dura.' : '' };
      } else s = makeSession(o.type, c);
      if (o.type === 'technique') s.note = 'Técnica y movilidad extra: sin cronómetro, calidad de movimiento.';
      s.dur = s.kind === 'strength' ? `${s.durMin}′` : `≈ ${hm(s.durMin)}`;
      s.fuel = fuelFor(s, c);
      return { id: o.id || newId(), date: k, orig: k, week: weekOfMonth(k), ...s, pw: 0, pwN: 0, blk: '', extra: true, slot: SLOTS[o.slot] ? o.slot : '',
        done: false, doneAt: null, late: false, feel: null, feelAt: null, feelLate: false, log: null, flat: false, mt: Date.now() };
    }
    // Guarda (o reemplaza) un entreno extra; conserva tick, sensación y datos si se edita.
    function putExtra(x) {
      const m = D.months[monthOf(x.date)];
      if (!m) return false;
      const f = findSession(x.id);
      if (f) {
        ['done', 'doneAt', 'late', 'feel', 'feelAt', 'feelLate', 'log', 'act', 'doneBy'].forEach(k => { if (f.s[k] != null) x[k] = f.s[k]; });
        f.m.sessions = f.m.sessions.filter(s => s.id !== x.id);
      }
      m.sessions.push(normalizeSession(x));
      m.sessions.sort((a, b) => a.date.localeCompare(b.date));
      logEvent(f ? 'extra_edit' : 'extra_add', { date: x.date, type: x.type, slot: x.slot });
      save(); rerender();
      return true;
    }
    function deleteExtra(id) {
      const f = findSession(id);
      if (!f || !f.s.extra) return;
      const { m, s } = f, i = m.sessions.indexOf(s);
      m.sessions.splice(i, 1);
      D.deleted[id] = Date.now();
      logEvent('extra_del', { date: s.date, type: s.type });
      save(); rerender();
      showToast('Entreno extra borrado', 'Deshacer', () => { delete D.deleted[id]; const mm = D.months[m.key] || m; mm.sessions.splice(i, 0, s); save(); rerender(); });
    }

    /* Diálogo «Añadir entreno» */
    let xEdit = null;
    function openExtra(date, id = null) {
      const f = id ? findSession(id) : null, s = f ? f.s : null;
      xEdit = s ? s.id : null;
      const mod = D.profile.module;
      $('xt-h').textContent = s ? 'Editar entreno extra' : 'Añadir entreno';
      $('xt-type').innerHTML = XGROUPS.map(([g, ts]) => `<optgroup label="${esc(g)}">${ts.map(t => `<option value="${t}">${esc(XNAMES[t] || t)}</option>`).join('')}</optgroup>`).join('');
      $('xt-zone').innerHTML = Object.keys(ZONES).map(z => `<option value="${z}">${esc(ZONES[z].short)} · ${esc(ZONES[z].name)}</option>`).join('');
      $('xt-date').value = s ? s.date : date || todayKey();
      $('xt-slot').value = s ? s.slot : '';
      $('xt-type').value = s && XALL.includes(s.type) ? s.type : mod === 'opos' ? 'ostrength' : 'strength';
      $('xt-var').value = s && s.strengthPack ? s.strengthPack.v : '';
      $('xt-title').value = s && (s.type === 'custom' || s.type === 'xrace' || isCross(s.type)) ? s.title : '';
      $('xt-dur').value = s && (s.type === 'custom' || s.type === 'xrace' || isCross(s.type)) ? s.durMin : 45;
      $('xt-km').value = s && s.km ? s.km : '';
      $('xt-up').value = s && s.dplus && (s.type === 'custom' || s.type === 'xrace') ? s.dplus : '';
      const z = s && s.steps ? (String(s.steps[0][1]).match(/Z[1-6]/) || ['Z2'])[0] : 'Z2';
      $('xt-zone').value = z;
      $('xt-del').hidden = !s;
      $('xt-submit').textContent = s ? 'Guardar' : 'Añadir';
      setError($('xt-date'), 'err-xt-date', '');
      xtPreview();
      $('extra-dialog').showModal();
    }
    function xtRead() {
      return { id: xEdit, date: $('xt-date').value, slot: $('xt-slot').value, type: $('xt-type').value, title: $('xt-title').value,
        dur: $('xt-dur').value, km: $('xt-km').value, up: $('xt-up').value, zone: $('xt-zone').value, variant: $('xt-var').value };
    }
    const xtDateErr = d => (!isDateKey(d) ? 'Elige la fecha' : !D.months[monthOf(d)] ? `Solo en meses con plan (están previstos los próximos ${PLAN_MONTHS})` : '');
    function xtPreview() {
      const o = xtRead(), custom = o.type === 'custom' || o.type === 'xrace' || isCross(o.type);
      $('xt-custom').hidden = !custom;
      $('xt-up-f').hidden = D.profile.module !== 'trail' || isCross(o.type);
      $('xt-var-f').hidden = !['strength', 'strength2'].includes(o.type);
      const err = xtDateErr(o.date), warn = $('xt-warn');
      if (err) { $('xt-preview').innerHTML = ''; warn.hidden = true; return null; }
      const x = buildExtra(o);
      const others = dayList(o.date).filter(s => s.id !== x.id);
      $('xt-preview').innerHTML = `<p class="small" style="margin:12px 0 4px"><b>${esc(x.title)}</b> · ${esc(x.dur)}${x.slot ? ` · ${esc(SLOTS[x.slot])}` : ''}</p>
        ${x.items ? `<ul class="exercises">${x.items.map(([n, r]) => `<li><b>${esc(n)}</b><span>${esc(r)}</span></li>`).join('')}</ul>` : ''}
        <p class="tiny muted" style="margin:4px 0 0">${others.length ? `Ese día ya tienes: ${others.map(s => `«${esc(s.title)}»`).join(', ')}.` : 'Ese día no tienes otro entreno.'} No cambia el plan del mes.</p>`;
      const risk = dayRisk(o.date, [...others, x]);
      warn.hidden = !risk;
      if (risk) warn.innerHTML = `${icon('alert')}<span>${zText(risk)}</span>`;
      return x;
    }
    $('extra-form').addEventListener('input', xtPreview);
    $('extra-form').addEventListener('change', xtPreview);
    $('extra-form').addEventListener('submit', e => {
      e.preventDefault();
      const o = xtRead(), err = xtDateErr(o.date);
      if (!setError($('xt-date'), 'err-xt-date', err)) return;
      const x = buildExtra(o), risk = dayRisk(o.date, [...dayList(o.date).filter(s => s.id !== x.id), x]), edit = Boolean(xEdit);
      if (!putExtra(x)) return;
      $('extra-dialog').close();
      if (risk) showToast(risk.replace(/<[^>]+>/g, ''), null, null, true);
      else showToast(edit ? 'Entreno extra guardado' : `Añadido el ${fmtDayShort(x.date)}: ${x.title}`);
    });
    $('xt-del').addEventListener('click', () => { const id = xEdit; $('extra-dialog').close(); if (id) deleteExtra(id); });

    /* Hoy y calendario */
    function extraTag(s) { return s.extra ? `<span class="tag xtag">Extra${s.slot ? ` · ${esc(SLOTS[s.slot])}` : ''}</span>` : ''; }
    const addBtn = (k, label = 'Añadir entreno') => `<button type="button" class="btn xadd" data-xadd="${esc(k)}">${icon('plus')} ${label}</button>`;
    function dayExtrasHtml(k, { open = false } = {}) {
      const all = dayList(k), ex = all.filter(s => s.extra), risk = dayRisk(k), plan = all.some(s => !s.extra);
      return (ex.length ? `<p class="section-t" style="margin:14px 0 6px">${plan ? `Además, ${ex.length === 1 ? 'otro entreno' : `${ex.length} entrenos más`}` : ex.length === 1 ? 'Entreno extra' : 'Entrenos extra'}</p>${ex.map(s => sessionCard(s, { open })).join('')}` : '')
        + (risk ? `<p class="note warn day-risk">${icon('alert')}<span>${zText(risk)}</span></p>` : '');
    }
    function renderTodayExtra() {
      const T = todayKey(), box = $('today-extra');
      if (!box) return;
      box.innerHTML = dayExtrasHtml(T) + (D.months[monthOf(T)] ? `<div class="btn-row" style="margin-top:10px">${addBtn(T)}</div>` : '');
      renderMoreDays();
    }

    /* Propuesta de +1 día por semana (opcional; nunca automática) */
    function moreDaysOffer() {
      const p = D.profile, T = todayKey(), sn = D.seen.moreDays;
      if (!D.run || D.run.status !== 'active' || p.days >= 7) return null;
      if (sn && sn.at && diffDays(sn.at, T) < (sn.ans === 'yes' ? 28 : 42)) return null;
      const cf = comfortCheck(T);
      return cf.ok ? cf : null;
    }
    function renderMoreDays() {
      const box = $('more-days'), cf = moreDaysOffer(), n = D.profile.days;
      box.hidden = !cf;
      box.innerHTML = cf ? `<div class="note more-days">${icon('chart')}<div><b>Vas muy cómodo: ¿un día más?</b>
        <span>Últimas 4 semanas: ${pct(cf.compliance)} hecho y ${pct(cf.easy)} de las sensaciones Bien o Muy bien, sin fatiga ni mejora clara de eficiencia. Para seguir mejorando sin cargar más los días que ya tienes, puedes pasar de ${n} a ${n + 1} días por semana (los entrenos se rehacen desde mañana). Es opcional.</span>
        <div class="btn-row" style="margin-top:8px"><button type="button" class="btn primary" data-moredays="yes">Sí, ${n + 1} días</button><button type="button" class="btn" data-moredays="no">Ahora no</button></div></div></div>` : '';
    }
    function answerMoreDays(yes) {
      const T = todayKey(), p = D.profile;
      D.seen.moreDays = { at: T, ans: yes ? 'yes' : 'no' };
      if (!yes) { logEvent('moredays', { ans: 'no' }); save(); rerender(); showToast('De acuerdo: seguimos con los mismos días'); return; }
      p.days = Math.min(7, p.days + 1); p.layout = null; p.updatedAt = Date.now();
      const n = curMonth() ? redoFromTomorrow(monthOf(T)) : refreshForecast();
      logEvent('moredays', { ans: 'yes', days: p.days });
      save(); rerender();
      showToast(`Ahora entrenas ${p.days} días por semana · ${n} entrenos rehechos desde mañana`);
    }

    document.addEventListener('click', e => {
      const a = e.target.closest('[data-xadd]');
      if (a) { e.preventDefault(); openExtra(a.dataset.xadd); return; }
      const x = e.target.closest('[data-x]');
      if (x) {
        e.preventDefault();
        const h = x.closest('[data-sid]');
        if (!h) return;
        if (x.dataset.x === 'edit') openExtra(null, h.dataset.sid);
        else if (x.dataset.x === 'del') deleteExtra(h.dataset.sid);
        return;
      }
      const md = e.target.closest('[data-moredays]');
      if (md) { e.preventDefault(); answerMoreDays(md.dataset.moredays === 'yes'); }
    });
