
    /* ================= Avisos y confirmaciones ================= */
    let toastTimer = null;
    function showToast(msg, actionLabel, action, warn = false) {
      const t = $('toast'), btn = $('toast-action');
      $('toast-txt').textContent = msg;
      t.classList.toggle('warn', warn);
      btn.hidden = !actionLabel;
      btn.textContent = actionLabel || '';
      btn.onclick = () => { t.hidden = true; if (action) action(); };
      t.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { t.hidden = true; }, actionLabel || warn ? 7000 : 2800);
    }
    function confirmDialog(title, text, yesLabel, danger = true) {
      const d = $('confirm-dialog');
      $('cf-title').textContent = title;
      $('cf-text').textContent = text;
      $('cf-yes').textContent = yesLabel;
      $('cf-yes').className = `btn ${danger ? 'danger' : 'primary'}`;
      d.returnValue = '';
      d.showModal();
      return new Promise(res => d.addEventListener('close', () => res(d.returnValue === 'yes'), { once: true }));
    }
    function setError(input, errId, msg) {
      if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
      if (errId && $(errId)) $(errId).textContent = msg || '';
      return !msg;
    }
    function readNumber(id, min, max) {
      const el = $(id), v = Number(String(el.value).replace(',', '.'));
      return el.value !== '' && Number.isFinite(v) && v >= min && v <= max ? { ok: true, v } : { ok: false };
    }
    const radio = name => document.querySelector(`input[name="${name}"]:checked`)?.value;
    const setRadio = (name, v) => document.querySelectorAll(`input[name="${name}"]`).forEach(r => { r.checked = r.value === String(v); });

    /* ================= Perfil y objetivo ================= */
    const PR_INPUTS = ['pr-1k', 'pr-5k', 'pr-10k', 'pr-21k', 'pr-42k'];
    function showModuleFields() {
      const mod = radio('module') || 'trail';
      document.querySelectorAll('[data-mod]').forEach(f => { f.hidden = f.dataset.mod !== mod; });
    }
    function fillProfile() {
      const p = D.profile;
      $('age-input').value = p.age; $('height-input').value = p.height; $('weight-input').value = p.weight;
      $('hrmax-input').value = p.hrMax || '';
      PR_INPUTS.forEach(id => { $(id).value = p.prs[$(id).dataset.pr] || ''; });
      setRadio('days', p.days); setRadio('zoneMethod', p.zoneMethod); setRadio('module', p.module);
      setRadio('category', p.category); setRadio('roadDist', p.roadDist); setRadio('oposType', p.oposType);
      $('trail-dist').value = p.dist; $('trail-elev').value = p.elev;
      $('race-name').value = p.raceName; $('race-date').value = p.raceDate;
      showModuleFields();
      document.querySelectorAll('#profile-form [aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
      document.querySelectorAll('#profile-form .err').forEach(el => { el.textContent = ''; });
      $('form-error').hidden = true;
      $('profile-close').hidden = !p.onboarded;
      $('profile-h').textContent = p.onboarded ? 'Tu perfil y objetivo' : 'Diagnóstico inicial';
      $('profile-submit').textContent = p.onboarded ? 'Guardar' : 'Generar mi plan del mes';
      $('lthr-input').value = p.lthr || ''; $('ltpace-input').value = p.ltPace ? fmtPace(p.ltPace) : '';
      ['lthr-input', 'ltpace-input'].forEach(id => setError($(id), `err-${id.replace('-input', '')}`, ''));
      setRadio('guide', guideOf(p)); setRadio('testsPerYear', p.testsPerYear === 1 ? 1 : 2);
      heatStatus();
      $('hrz-on').checked = Boolean(p.hrZ || p.paceZ);
      $('err-hrz').textContent = '';
      buildZed(p.hrZ || hrBoundsStd(p), p.paceZ || paceBoundsStd(p));
      showHrzFields();
    }
    /* ---------- Editor de las 6 zonas (FC y ritmo) ----------
       Se guardan 5 cortes por escala; cada casilla muestra un corte (±1) y las vecinas se ajustan solas. */
    let zedH = null, zedQ = null;
    // [escala, corte, desfase, prefijo] por zona: lo y hi de FC; rápido y lento de ritmo.
    const ZED_HR = [[null, [0, 0, '<']], [[0, 0], [1, -1]], [[1, 0], [2, -1]], [[2, 0], [3, -1]], [[3, 0], [4, -1]], [[4, -1, '>'], null]];
    const ZED_PACE = [[null, [0, 0, '>']], [[1, 1], [0, 0]], [[2, 1], [1, 0]], [[3, 1], [2, 0]], [[4, 1], [3, 0]], [[4, 1, '<'], null]];
    function zedInputHtml(kind, spec, i, side) {
      if (!spec) return '<span class="zed-gap"></span>';
      const [cut, off, pre] = spec;
      const lbl = `${ZONES[ZKEYS[i]].name}: ${kind === 'h' ? 'FC' : 'ritmo'} ${pre === '<' ? 'menor que' : pre === '>' ? 'mayor que' : side}`;
      return `${pre ? `<span class="zed-pre">${pre}</span>` : ''}<input ${kind === 'h' ? 'type="number" inputmode="numeric" min="60" max="230"' : 'type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="5"'}
        data-z="${kind}" data-cut="${cut}" data-off="${off}" aria-label="${esc(lbl)}" />`;
    }
    function buildZed(h, q) {
      zedH = h ? h.slice() : null; zedQ = q ? q.slice() : null;
      $('zed').innerHTML = `<div class="zed-hd"><span></span><span>FC (ppm)</span><span>Ritmo (min/km)</span></div>` + ZKEYS.map((k, i) => `<div class="zed-r zc${i + 1}">
        <span class="zed-n"><i></i>${esc(ZONES[k].name)}</span>
        <span class="zed-f">${zedInputHtml('h', ZED_HR[i][0], i, 'desde')}${ZED_HR[i][0] && ZED_HR[i][1] ? '–' : ''}${zedInputHtml('h', ZED_HR[i][1], i, 'hasta')}</span>
        <span class="zed-f">${zedInputHtml('q', ZED_PACE[i][0], i, 'más rápido')}${ZED_PACE[i][0] && ZED_PACE[i][1] ? '–' : ''}${zedInputHtml('q', ZED_PACE[i][1], i, 'más lento')}</span></div>`).join('');
      zedFill();
    }
    function zedFill(except = null) {
      $('zed').querySelectorAll('input[data-z]').forEach(el => {
        if (el === except) return;
        const arr = el.dataset.z === 'h' ? zedH : zedQ, v = arr ? arr[Number(el.dataset.cut)] + Number(el.dataset.off) : null;
        el.value = v == null || !Number.isFinite(v) ? '' : el.dataset.z === 'h' ? v : fmtPace(v);
        el.removeAttribute('aria-invalid');
      });
    }
    function zedFromStd() {
      const p = { ...D.profile, hrMax: Number($('hrmax-input').value) || D.profile.hrMax, lthr: Number($('lthr-input').value) || null, ltPace: parsePz($('ltpace-input').value) };
      PR_INPUTS.forEach(id => { p.prs = { ...p.prs, [$(id).dataset.pr]: $(id).value.trim() }; });
      zedH = hrBoundsStd(p); zedQ = paceBoundsStd(p);
      zedFill();
    }
    function zedInput(e) {
      const el = e.target.closest('input[data-z]');
      if (!el) return;
      $('err-hrz').textContent = '';
      const kind = el.dataset.z, raw = el.value.trim();
      const v = kind === 'h' ? (raw !== '' && Number.isInteger(Number(raw)) ? Number(raw) : null) : parsePz(raw);
      if (v == null) { el.setAttribute('aria-invalid', 'true'); return; }
      el.removeAttribute('aria-invalid');
      if (kind === 'q' && !zedQ) zedQ = paceBoundsStd({ ...D.profile, ltPace: v }) || [v, v, v, v, v];
      (kind === 'h' ? zedH : zedQ)[Number(el.dataset.cut)] = v - Number(el.dataset.off);
      zedFill(el);
    }
    // Con «Habla + RPE» las zonas siguen como referencia; el editor solo se abre al marcarlo.
    function showHrzFields() {
      const on = $('hrz-on').checked;
      $('hrz-box').hidden = !on;
      if (!on) zedFromStd();
    }
    function openProfile() { fillProfile(); $('profile-dialog').showModal(); $('profile-dialog').querySelector('.sheet-body').scrollTop = 0; }

    function checkPr(el) {
      return setError(el, `err-${el.id}`, timeError(el.value));
    }
    function submitProfile(e) {
      e.preventDefault();
      let ok = true;
      const age = readNumber('age-input', 14, 85), height = readNumber('height-input', 140, 215), weight = readNumber('weight-input', 40, 140);
      const bodyErr = [];
      [[age, 'age-input', 'Edad 14–85'], [height, 'height-input', 'Estatura 140–215 cm'], [weight, 'weight-input', 'Peso 40–140 kg']].forEach(([r, id, msg]) => {
        setError($(id), null, r.ok ? '' : 'x');
        if (!r.ok) { ok = false; bodyErr.push(msg); }
      });
      $('err-body').textContent = bodyErr.join(' · ');
      let hr = null;
      if ($('hrmax-input').value !== '') {
        const r = readNumber('hrmax-input', 120, 230);
        if (!setError($('hrmax-input'), 'err-hrmax', r.ok ? '' : 'Entre 120 y 230 lpm')) ok = false; else hr = Math.round(r.v);
      } else setError($('hrmax-input'), 'err-hrmax', '');
      PR_INPUTS.forEach(id => { if (!checkPr($(id))) ok = false; });
      let hrZ = null, paceZ = null, lthr = null, ltPace = null;
      if ($('lthr-input').value !== '') {
        const r = readNumber('lthr-input', 100, 220);
        if (!setError($('lthr-input'), 'err-lthr', r.ok ? '' : 'Entre 100 y 220 ppm')) ok = false; else lthr = Math.round(r.v);
      } else setError($('lthr-input'), 'err-lthr', '');
      if ($('ltpace-input').value.trim() !== '') {
        ltPace = parsePz($('ltpace-input').value);
        if (!setError($('ltpace-input'), 'err-ltpace', ltPace ? '' : 'Formato 4:39 (entre 2:00 y 15:00)')) ok = false;
      } else setError($('ltpace-input'), 'err-ltpace', '');
      if ($('hrz-on').checked) {
        const bad = $('zed').querySelector('[aria-invalid="true"]');
        hrZ = validHrZ(zedH);
        const qEmpty = [...$('zed').querySelectorAll('input[data-z="q"]')].every(el => el.value.trim() === '');
        paceZ = qEmpty ? null : validPaceZ(zedQ);
        const msg = bad || !hrZ ? 'FC: cada zona entre 60 y 230 ppm y por encima de la anterior.' : !qEmpty && !paceZ ? 'Ritmo: cada zona más rápida que la anterior (entre 2:00 y 15:00 min/km).' : '';
        if (msg) { $('err-hrz').textContent = msg; ok = false; if (bad) bad.focus(); }
      }
      const module = radio('module') || 'trail';
      let dist = D.profile.dist, elev = D.profile.elev;
      if (module === 'trail') {
        const d = readNumber('trail-dist', 10, 170), el = readNumber('trail-elev', 300, 11000);
        if (!setError($('trail-dist'), 'err-trail-dist', d.ok ? '' : 'Entre 10 y 170 km')) ok = false; else dist = Math.round(d.v / 5) * 5;
        if (!setError($('trail-elev'), 'err-trail-elev', el.ok ? '' : 'Entre 300 y 11.000 m')) ok = false; else elev = Math.round(el.v / 100) * 100;
      }
      const raceDate = $('race-date').value;
      if (!setError($('race-date'), 'err-race-date', !raceDate || isDateKey(raceDate) ? (raceDate && raceDate < todayKey() && raceDate !== D.profile.raceDate ? 'La fecha ya ha pasado' : '') : 'Fecha no válida')) ok = false;
      $('form-error').hidden = ok;
      if (!ok) { const f = document.querySelector('#profile-form [aria-invalid="true"]'); if (f) f.focus(); return; }

      const p = D.profile, first = !p.onboarded;
      const newDays = Number(radio('days')) || p.days;
      // Cambiar el módulo o los días vuelve a la semana tipo recomendada.
      if (module !== p.module || newDays !== p.days) p.layout = null;
      // Las marcas nuevas o cambiadas pasan al historial de evolución.
      PR_INPUTS.forEach(id => {
        const k = $(id).dataset.pr, v = $(id).value.trim();
        if (v && v !== p.prs[k]) {
          D.marks.push({ id: newId(), key: k, date: todayKey(), time: v, sec: parseTimeToSec(v) });
          logEvent('mark_add', { key: k, time: v });
        }
        p.prs[k] = v;
      });
      Object.assign(p, {
        age: Math.round(age.v), height: Math.round(height.v), weight: Math.round(weight.v * 2) / 2, hrMax: hr,
        testsPerYear: radio('testsPerYear') === '1' ? 1 : 2,
        days: newDays, zoneMethod: radio('zoneMethod') || p.zoneMethod, module, lthr, ltPace, hrZ, paceZ,
        guide: GUIDES[radio('guide')] ? (radio('guide') === (module === 'road' ? 'mixed' : 'hr') && !p.guide ? null : radio('guide')) : p.guide,
        category: module === 'trail' ? categoryForDist(dist) : p.category, dist, elev,
        roadDist: radio('roadDist') || p.roadDist, oposType: radio('oposType') || p.oposType,
        raceName: $('race-name').value.trim().slice(0, 60), raceDate,
        onboarded: true, updatedAt: Date.now()
      });
      logEvent('profile_save', { module: p.module, days: p.days, first });
      let redone = 0, raced = 0;
      if (first) {
        D.run = { ...defaultRun(), id: newId(), name: '', status: 'active', startedAt: todayKey(), updatedAt: Date.now() };
        if (raceDate && raceDate >= todayKey()) D.run.races = [normalizeRace(raceFromProfile(p))];
        ensureMonths();
      } else if (runOpen()) {
        // Los campos de carrera del perfil son la próxima carrera de la temporada.
        const next = D.run.races.find(x => x.date >= todayKey());
        if (raceDate && raceDate >= todayKey()) raced = saveRace({ id: next ? next.id : newId(), ...raceFromProfile(p), legDone: false });
        else if (!raceDate && next) raced = deleteRace(next.id);
      }
      if (first) {
      } else if (D.run.status === 'active' && !raced) redone = reconcileFutureSessions(D, { reason: 'perfil' }); // sin congelación: lo futuro sigue al perfil (lo hecho y lo fijado no cambia)
      save();
      $('profile-dialog').close();
      rerender();
      route();
      if (first) showToast(nextRaceAhead() ? 'Plan completo generado hasta la carrera (y 12 meses por delante)' : `Plan generado: ${fmtMonth(monthOf(todayKey()))} y 12 meses previstos`);
      else showToast(redone ? `Perfil guardado · ${redone} ${redone === 1 ? 'entreno ajustado' : 'entrenos ajustados'} desde mañana (lo hecho y lo fijado no cambia)` : raced ? 'Perfil guardado · entrenos ajustados a la carrera desde mañana' : 'Perfil guardado · el plan ya estaba al día');
    }

    /* ================= Marcas ================= */
    function openMark() {
      $('mk-dist').value = 'k5'; $('mk-date').value = todayKey(); $('mk-time').value = '';
      ['mk-time', 'mk-date'].forEach(id => setError($(id), `err-${id}`, ''));
      $('mark-dialog').showModal();
    }
    function submitMark(e) {
      e.preventDefault();
      const t = $('mk-time').value.trim(), d = $('mk-date').value;
      const okT = setError($('mk-time'), 'err-mk-time', !t ? 'Escribe el tiempo' : timeError(t));
      const okD = setError($('mk-date'), 'err-mk-date', isDateKey(d) && d <= todayKey() ? '' : 'Fecha no válida o futura');
      if (!okT || !okD) return;
      const key = $('mk-dist').value;
      D.marks.push({ id: newId(), key, date: d, time: t, sec: parseTimeToSec(t) });
      // Si es la más reciente de esa distancia, pasa a ser la marca del perfil.
      const latest = D.marks.filter(m => m.key === key).sort((a, b) => b.date.localeCompare(a.date))[0];
      if (latest.date === d) { D.profile.prs[key] = t; D.profile.updatedAt = Date.now(); }
      logEvent('mark_add', { key, time: t });
      save(); $('mark-dialog').close(); rerender();
      showToast('Marca guardada');
    }
    function deleteMark(id) {
      const i = D.marks.findIndex(m => m.id === id);
      if (i < 0) return;
      const [m] = D.marks.splice(i, 1);
      D.deleted[id] = Date.now();
      save(); rerender();
      showToast('Marca borrada', 'Deshacer', () => { D.marks.splice(i, 0, m); delete D.deleted[id]; save(); rerender(); });
    }

    /* ================= Biblioteca de planes (CRUD) ================= */
    function sanitizePlan(o) {
      if (!o || typeof o !== 'object') return null;
      const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
      const name = str(o.name, 60);
      const module = MODULES[o.module] ? o.module : 'trail';
      const dist = Math.round(Number(o.dist ?? 20) / 5) * 5;
      const elev = Math.round(Number(o.elev ?? 1100) / 100) * 100;
      const layout = validLayout(o.layout, module);
      const days = layout ? layoutDays(layout) : Number(o.days);
      if (!name || !LAYOUTS.trail[days]) return null;
      if (module === 'trail' && (!(dist >= 10 && dist <= 170) || !(elev >= 300 && elev <= 11000))) return null;
      const now = Date.now();
      return {
        id: typeof o.id === 'string' && o.id ? o.id.slice(0, 40) : newId(),
        name, race: str(o.race, 60), date: isDateKey(o.date) ? o.date : '', module,
        dist: clamp(dist, 10, 170), elev: clamp(elev, 300, 11000), category: categoryForDist(clamp(dist, 10, 170)),
        roadDist: ROAD[o.roadDist] ? o.roadDist : '10k', oposType: OPOS[o.oposType] ? o.oposType : 'cnp',
        days, layout, archived: Boolean(o.archived), notes: str(o.notes, 500), free: Boolean(o.free), guide: GUIDES[o.guide] ? o.guide : null,
        createdAt: Number(o.createdAt) || now, updatedAt: Number(o.updatedAt) || now
      };
    }
    const planGoal = pl => ({ ...D.profile, module: pl.module, category: pl.category, dist: pl.dist, elev: pl.elev, roadDist: pl.roadDist, oposType: pl.oposType, days: pl.days, layout: pl.layout || null, raceName: pl.race, raceDate: pl.date });
    const planLabel = pl => goalLabel(planGoal(pl));
    const findPlan = id => D.library.find(p => p.id === id);
    const inUse = pl => Boolean(pl && runOpen() && D.run.planId === pl.id);
    function daysUntil(date) { return date ? diffDays(todayKey(), date) : null; }
    function countdown(date) {
      const n = daysUntil(date);
      if (n === null) return null;
      if (n < 0) return { big: '✓', small: 'Pasada', past: true };
      if (n === 0) return { big: '¡Hoy!', small: 'Carrera' };
      if (n < 21) return { big: n, small: n === 1 ? 'día' : 'días' };
      return { big: Math.floor(n / 7), small: 'semanas' };
    }
    let libSort = 'date', libQuery = '', libShow = 'active';
    function sortedPlans(list) {
      const arr = [...list];
      if (libSort === 'name') return arr.sort((a, b) => a.name.localeCompare(b.name, 'es'));
      if (libSort === 'updated') return arr.sort((a, b) => b.updatedAt - a.updatedAt);
      const rank = p => { const n = daysUntil(p.date); return n === null ? 1 : n < 0 ? 2 : 0; };
      return arr.sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? a.date.localeCompare(b.date) : rank(a) === 2 ? b.date.localeCompare(a.date) : b.updatedAt - a.updatedAt));
    }
    function runBadge(pl) {
      if (!inUse(pl)) return '';
      return D.run.status === 'paused' ? '<span class="badge warn">En pausa</span>' : '<span class="badge brand">En curso</span>';
    }
    function renderLibrary() {
      const q = normText(libQuery.trim());
      const shelf = D.library.filter(p => (libShow === 'archived') === p.archived);
      const items = sortedPlans(shelf.filter(p => !q || normText(`${p.name} ${p.race} ${p.notes} ${planLabel(p)}`).includes(q)));
      const nArch = D.library.filter(p => p.archived).length;
      $('lib-arch-n').textContent = nArch ? `(${nArch})` : '';
      $('lib-count').textContent = !D.library.length ? 'Tus planes guardados para usarlos cuando quieras'
        : `${shelf.length} ${shelf.length === 1 ? 'plan' : 'planes'} ${libShow === 'archived' ? 'archivado' + (shelf.length === 1 ? '' : 's') : 'activo' + (shelf.length === 1 ? '' : 's')}${q ? ` · ${items.length} con «${libQuery.trim()}»` : ''}`;
      document.querySelectorAll('.sort .chip[data-sort]').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.sort === libSort)));
      document.querySelectorAll('.sort .chip[data-show]').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.show === libShow)));
      $('lib-list').innerHTML = items.map(p => {
        const cd = countdown(p.date);
        const sub = [p.race, p.date ? fmtDate(p.date) : ''].filter(Boolean).map(esc).join(' · ') || 'Sin carrera ni fecha';
        const meta = p.module === 'trail' ? `<span class="badge num">${p.dist} km</span><span class="badge num">${p.elev.toLocaleString('es-ES')} m+</span>`
          : `<span class="badge">${esc(p.module === 'road' ? ROAD[p.roadDist].name : OPOS[p.oposType].short)}</span>`;
        return `<button type="button" class="lib-card${inUse(p) ? ' is-active' : ''}" data-id="${esc(p.id)}">
            <div class="lc-top"><div style="min-width:0"><div class="lc-name">${esc(p.name)}</div><div class="lc-race">${sub}</div></div>
              ${cd ? `<div class="countdown${cd.past ? ' past' : ''}"><b class="num">${cd.big}</b><span>${cd.small}</span></div>` : ''}</div>
            <div class="lc-meta">${runBadge(p)}${p.archived ? '<span class="badge">Archivado</span>' : ''}
              <span class="badge">${esc(MODULES[p.module])}</span>${meta}<span class="badge num">${p.days} días</span>${p.layout ? '<span class="badge">Semana a medida</span>' : ''}</div>
          </button>`;
      }).join('');
      const empty = $('lib-empty');
      empty.hidden = items.length > 0;
      empty.innerHTML = q ? `${icon('search')}<h3>Sin resultados</h3><p>Ningún plan coincide con la búsqueda.</p>`
        : libShow === 'archived' ? `${icon('archive')}<h3>No hay planes archivados</h3><p>Archiva los planes que ya no uses para tener la lista limpia sin borrarlos.</p>`
        : `${icon('book')}<h3>Aún no hay planes</h3><p>Diseña uno para cada carrera u oposición y empiézalo cuando quieras.</p><button type="button" class="btn primary" data-empty-new>${icon('plus')} Diseñar el primero</button>`;
    }
    // Semana tipo de un objetivo, con duraciones según tu nivel.
    function weekHtml(goal) {
      const c = ctxFor(goal);
      return layoutFor(goal).map((t, i) => {
        if (t === 'rest') return `<div class="day"><div class="rest-row"><span class="day-ico">${icon('bed')}</span><span class="day-main"><span class="day-label">${DAYS[i]}</span><span class="day-title" style="display:block">Descanso</span></span></div></div>`;
        const s = makeSession(t, c);
        return `<details class="day"><summary><span class="day-ico k-${s.kind}">${icon(s.icon)}</span><span class="day-main"><span class="day-label">${DAYS[i]}</span><span class="day-title" style="display:block">${esc(s.title)}</span></span><span class="day-dur num">${s.durMin ? (s.kind === 'strength' ? `${s.durMin}′` : '≈ ' + hm(s.durMin)) : ''}</span>${icon('chev', 'chev')}</summary><div class="day-body">${sessionBody(s)}</div></details>`;
      }).join('');
    }
    function weekCounts(goal) {
      const c = ctxFor(goal), n = { run: 0, strength: 0, rest: 0 };
      layoutFor(goal).forEach(t => { const k = t === 'rest' ? 'rest' : makeSession(t, c).kind; n[k === 'rest' ? 'rest' : k === 'strength' ? 'strength' : 'run']++; });
      return `${n.run} carrera · ${n.strength} fuerza/técnica · ${n.rest} descanso`;
    }
    let openPlanId = null;
    function openPlan(id) {
      const pl = findPlan(id);
      if (!pl) return;
      openPlanId = id;
      $('pd-name').textContent = pl.name;
      $('pd-race').textContent = [pl.race, pl.date ? fmtDate(pl.date) : ''].filter(Boolean).join(' · ') || 'Sin carrera ni fecha';
      const cd = countdown(pl.date), g = planGoal(pl), c = ctxFor(g);
      $('pd-stats').innerHTML = [
        [cd ? `${cd.big}` : '—', cd ? (cd.past ? 'Carrera pasada' : `${cd.small} para la fecha`) : 'Sin fecha'],
        [MODULES[pl.module], planLabel(pl)],
        pl.module === 'trail' ? [`${pl.elev.toLocaleString('es-ES')} m`, `D+ · ${Math.round(c.ratio)} m/km`] : [LEVEL_LABEL[c.lv], 'según tus marcas'],
        [`${pl.days} días`, pl.layout ? 'semana a medida' : 'por semana']
      ].map(([b, s]) => `<div class="stat"><b class="num">${esc(b)}</b><span>${esc(s)}</span></div>`).join('');
      $('pd-notes').hidden = !pl.notes; $('pd-notes').textContent = pl.notes;
      $('pd-summary').textContent = weekCounts(g);
      $('pd-week').innerHTML = weekHtml(g);
      const busy = inUse(pl);
      $('pd-apply').disabled = busy;
      $('pd-apply').innerHTML = busy ? `${icon('check')} ${D.run.status === 'paused' ? 'En pausa ahora' : 'En curso ahora'}` : `${icon('play')} Empezar este plan`;
      $('pd-arch').innerHTML = pl.archived ? `${icon('archive')} Desarchivar` : `${icon('archive')} Archivar`;
      if (!$('plan-dialog').open) $('plan-dialog').showModal();
      $('plan-dialog').querySelector('.sheet-body').scrollTop = 0;
    }
    function duplicatePlan(id) {
      const pl = findPlan(id);
      if (!pl) return;
      const copy = sanitizePlan({ ...clone(pl), id: newId(), name: `${pl.name.slice(0, 52)} (copia)`, archived: false, createdAt: Date.now(), updatedAt: Date.now() });
      D.library.splice(D.library.indexOf(pl) + 1, 0, copy);
      logEvent('plan_save', { name: copy.name, copy: true });
      save();
      if ($('plan-dialog').open) $('plan-dialog').close();
      location.hash = `#disenar/${copy.id}`;
      showToast('Plan duplicado: cámbialo y guarda');
    }
    function toggleArchive(id) {
      const pl = findPlan(id);
      if (!pl) return;
      if (!pl.archived && inUse(pl)) { showToast('Es el plan en curso: finalízalo antes de archivarlo', null, null, true); return; }
      pl.archived = !pl.archived; pl.updatedAt = Date.now();
      logEvent('plan_save', { name: pl.name, archived: pl.archived });
      save();
      $('plan-dialog').close();
      renderLibrary();
      showToast(pl.archived ? 'Plan archivado' : 'Plan recuperado', 'Deshacer', () => { pl.archived = !pl.archived; pl.updatedAt = Date.now(); save(); renderLibrary(); });
    }
    async function deletePlan(id) {
      const pl = findPlan(id);
      if (!pl) return;
      if (inUse(pl)) { showToast('Es el plan en curso: finalízalo antes de borrarlo', null, null, true); return; }
      if (!await confirmDialog('¿Borrar el plan?', `Se borrará «${pl.name}» de la biblioteca. Lo que ya entrenaste con él sigue en el calendario. Si solo quieres quitarlo de la lista, archívalo.`, 'Borrar')) return;
      const i = D.library.indexOf(pl);
      D.library.splice(i, 1);
      D.deleted[id] = Date.now();
      logEvent('plan_delete', { name: pl.name });
      save();
      $('plan-dialog').close();
      renderLibrary();
      showToast('Plan borrado', 'Deshacer', () => {
        pl.updatedAt = Date.now();
        D.library.splice(Math.min(i, D.library.length), 0, pl);
        delete D.deleted[id];
        save(); renderLibrary();
      });
    }

    /* ================= Diseñador de planes ================= */
    let dz = null; // { id, layout, dirty }
    const dzGoal = () => {
      const module = radio('dz-module') || 'trail';
      const dist = Number($('dz-dist').value) || D.profile.dist;
      return { ...D.profile, module, dist: clamp(Math.round(dist / 5) * 5, 10, 170), category: categoryForDist(clamp(dist, 10, 170)),
        elev: clamp(Math.round((Number($('dz-elev').value) || D.profile.elev) / 100) * 100, 300, 11000),
        roadDist: radio('dz-road') || '10k', oposType: radio('dz-opos') || 'cnp',
        days: layoutDays(dz.layout), layout: dz.layout, raceName: $('dz-race').value.trim(), raceDate: isDateKey($('dz-date').value) ? $('dz-date').value : '' };
    };
    function openDesigner(id) {
      const pl = id ? findPlan(id) : null;
      if (dz && dz.id === (pl ? pl.id : null) && dz.dirty) { renderDesigner(); return; } // se vuelve a la misma edición
      const p = D.profile;
      const src = pl || { name: '', module: p.module, dist: p.dist, elev: p.elev, roadDist: p.roadDist, oposType: p.oposType, days: p.days, layout: null, race: '', date: '', notes: '' };
      dz = { id: pl ? pl.id : null, layout: (validLayout(src.layout, src.module) || LAYOUTS[src.module][src.days]).slice(), dirty: false };
      $('dz-h').textContent = pl ? 'Editar plan' : 'Diseñar plan';
      $('dz-sub').textContent = pl ? `Cambia «${pl.name}» y guarda.${inUse(pl) ? ' Es el plan en curso: podrás aplicar los cambios a lo pendiente.' : ''}` : 'Objetivo, semana tipo y vista previa. Se guarda en la biblioteca.';
      $('dz-name').value = src.name; $('dz-race').value = src.race || ''; $('dz-date').value = src.date || '';
      $('dz-free').checked = Boolean(src.free); setRadio('dz-guide', src.guide || guideOf()); dzFree();
      $('dz-dist').value = src.dist; $('dz-elev').value = src.elev; $('dz-notes').value = src.notes || '';
      setRadio('dz-module', src.module); setRadio('dz-road', src.roadDist); setRadio('dz-opos', src.oposType);
      document.querySelectorAll('#dz-form [aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
      document.querySelectorAll('#dz-form .err').forEach(el => { el.textContent = ''; });
      $('dz-error').hidden = true;
      $('dz-save').innerHTML = `${icon('book')} ${pl ? 'Guardar cambios' : 'Guardar'}`;
      $('dz-start').hidden = inUse(pl);
      $('dz-cancel').hidden = !pl;
      renderDesigner();
    }
    // Avisos de la semana tipo: solo consejos, no impiden guardar.
    function weekWarnings(layout, goal) {
      const c = ctxFor(goal), load = t => (t === 'rest' ? 'low' : makeSession(t, c).load), w = [];
      for (let i = 0; i < 7; i++) {
        const a = layout[i], b = layout[(i + 1) % 7];
        if (a !== 'rest' && b !== 'rest' && load(a) === 'high' && load(b) === 'high')
          w.push(`${DAYS[i]} y ${DAYS[(i + 1) % 7].toLowerCase()} son de carga alta seguidos: deja un día suave o de descanso entre medias.`);
      }
      const q = layout.filter(t => QUALITY.has(t)).length;
      if (q > 2) w.push(`${q} sesiones de calidad por semana son demasiadas para la mayoría: con 2 basta.`);
      if (goal.module !== 'opos' && !layout.includes('long')) w.push('Sin tirada larga: para tu objetivo conviene una por semana.');
      if (!layout.includes('rest')) w.push('Sin ningún día de descanso: añade al menos uno para asimilar el entreno.');
      return w;
    }
    function renderDesigner() {
      const module = radio('dz-module') || 'trail';
      document.querySelectorAll('[data-dzmod]').forEach(f => { f.hidden = f.dataset.dzmod !== module; });
      if (!validLayoutLoose(dz.layout, module)) dz.layout = LAYOUTS[module][clamp(layoutDays(dz.layout), 3, 7)].slice();
      const n = layoutDays(dz.layout);
      setRadio('dz-days', n);
      const goal = dzGoal(), c = ctxFor(goal);
      $('dz-count').textContent = `${n} ${n === 1 ? 'día' : 'días'} de entreno`;
      $('dz-week').innerHTML = dz.layout.map((t, i) => {
        const ld = t === 'rest' ? '' : makeSession(t, c).load;
        return `<div class="dz-row"><label for="dz-wd${i}">${DAYS[i]}</label>
          <select id="dz-wd${i}" data-wd="${i}">${MODULE_TYPES[module].map(x => `<option value="${x}"${x === t ? ' selected' : ''}>${esc(TYPE_NAMES[x])}</option>`).join('')}</select>
          <span class="dz-load ${ld}">${ld ? { high: 'Alta', mid: 'Media', low: 'Suave' }[ld] : ''}</span></div>`;
      }).join('');
      const bad = n < 3;
      setError($('dz-wd0'), 'err-dz-week', bad ? 'Pon al menos 3 días de entreno.' : '');
      $('dz-warn').innerHTML = weekWarnings(dz.layout, goal).map(x => `<li>${icon('alert')}<span>${esc(x)}</span></li>`).join('');
      $('dz-summary').textContent = weekCounts(goal);
      $('dz-preview').innerHTML = weekHtml(goal);
      $('dz-name-count').textContent = `${$('dz-name').value.length}/60`;
      $('dz-notes-count').textContent = `${$('dz-notes').value.length}/500`;
    }
    const validLayoutLoose = (l, module) => Array.isArray(l) && l.length === 7 && l.every(t => MODULE_TYPES[module].includes(t));
    function dzRead() {
      let ok = true;
      const name = $('dz-name').value.trim();
      if (!setError($('dz-name'), 'err-dz-name', name ? '' : 'Ponle un nombre')) ok = false;
      const module = radio('dz-module') || 'trail';
      const dist = readNumber('dz-dist', 10, 170), elev = readNumber('dz-elev', 300, 11000);
      if (module === 'trail') {
        if (!setError($('dz-dist'), 'err-dz-dist', dist.ok ? '' : 'Entre 10 y 170 km')) ok = false;
        if (!setError($('dz-elev'), 'err-dz-elev', elev.ok ? '' : 'Entre 300 y 11.000 m')) ok = false;
      }
      const date = $('dz-date').value;
      if (!setError($('dz-date'), 'err-dz-date', !date || isDateKey(date) ? '' : 'Fecha no válida')) ok = false;
      if (layoutDays(dz.layout) < 3) ok = false;
      $('dz-error').hidden = ok;
      if (!ok) { const f = document.querySelector('#dz-form [aria-invalid="true"]'); if (f) f.focus(); return null; }
      const prev = dz.id ? findPlan(dz.id) : null;
      // Si la semana es la recomendada, se guarda sin semana a medida.
      const std = LAYOUTS[module][layoutDays(dz.layout)];
      const custom = dz.layout.some((t, i) => t !== std[i]);
      return sanitizePlan({
        id: prev ? prev.id : newId(), name, race: $('dz-race').value, date, module,
        dist: dist.ok ? dist.v : D.profile.dist, elev: elev.ok ? elev.v : D.profile.elev,
        roadDist: radio('dz-road'), oposType: radio('dz-opos'), days: layoutDays(dz.layout), layout: custom ? dz.layout : null,
        archived: prev ? prev.archived : false, notes: $('dz-notes').value, free: $('dz-free').checked, guide: radio('dz-guide') || null, createdAt: prev ? prev.createdAt : Date.now(), updatedAt: Date.now()
      });
    }
    async function saveDesigner(andStart) {
      const plan = dzRead();
      if (!plan) return;
      const prev = findPlan(plan.id);
      if (prev) D.library[D.library.indexOf(prev)] = plan; else D.library.push(plan);
      logEvent('plan_save', { name: plan.name, edit: Boolean(prev) });
      dz.dirty = false;
      save();
      if (inUse(plan)) {
        D.run.name = plan.name; D.run.updatedAt = Date.now();
        if (await confirmDialog('¿Aplicar al plan en curso?', 'Se rehacen los entrenos pendientes desde mañana con el objetivo y la semana nueva. Lo ya hecho no cambia.', 'Aplicar', false)) {
          applyGoal(plan);
          const n = D.run.status === 'active' ? redoFromTomorrow(monthOf(todayKey())) : 0;
          save();
          showToast(D.run.status === 'active' ? `Cambios aplicados · ${n} entrenos rehechos desde mañana` : 'Cambios aplicados: se usarán al retomar');
        } else { save(); showToast('Plan guardado. El plan en curso sigue igual'); }
        location.hash = '#plan';
        return;
      }
      if (andStart) { openStart(plan.id); return; }
      showToast(prev ? 'Cambios guardados' : 'Plan guardado en la biblioteca');
      location.hash = '#biblioteca';
    }

    /* ================= Empezar un plan ================= */
    let startingId = null;
    function openStart(id) {
      const pl = findPlan(id);
      if (!pl) return;
      startingId = id;
      const T = todayKey();
      $('st-h').textContent = `Empezar «${pl.name}»`;
      $('st-sub').textContent = planLabel(pl);
      $('st-date').value = T; $('st-date').min = T; $('st-date').max = addDays(T, 60);
      setError($('st-date'), 'err-st-date', '');
      const r = D.run;
      $('st-replace').hidden = !runOpen();
      if (runOpen()) $('st-replace').innerHTML = `${icon('alert')}<span>Se finalizará «${esc(runName())}»${r.startedAt ? `, en curso desde el ${esc(fmtDate(r.startedAt))}` : ''}. Lo ya hecho queda en el calendario y en el historial.</span>`;
      $('st-info').textContent = 'Los entrenos se programan desde la fecha de inicio, con una fase de inicio según tu nivel. Cada mes se ajusta según lo que hagas y cómo te sientas.';
      if ($('plan-dialog').open) $('plan-dialog').close();
      $('start-dialog').showModal();
    }
    function submitStart(e) {
      e.preventDefault();
      const pl = findPlan(startingId), T = todayKey(), d = $('st-date').value;
      if (!pl) return;
      if (!setError($('st-date'), 'err-st-date', isDateKey(d) && d >= T && d <= addDays(T, 60) ? '' : 'Entre hoy y dentro de 60 días')) return;
      if (pl.archived) { pl.archived = false; pl.updatedAt = Date.now(); }
      startRun(pl, d);
      save();
      $('start-dialog').close();
      location.hash = '#plan';
      rerender();
      showToast(d === T ? `«${pl.name}» empieza hoy` : `«${pl.name}» empieza el ${fmtDate(d)}`);
    }

    /* ================= Plan en curso: pausar, retomar, finalizar ================= */
    function doPause() {
      setRadio('pauseReason', 'injury');
      $('pause-dialog').showModal();
    }
    function submitPause(e) {
      e.preventDefault();
      const reason = radio('pauseReason') || 'other';
      pauseRun(reason); save(); rerender();
      $('pause-dialog').close();
      showToast(`Plan en pausa · ${PAUSE_REASONS[reason].replace(/ \(.*\)/, '').toLowerCase()}`);
    }
    function doResume() {
      const r = resumeRun();
      if (!r) return;
      save(); rerender();
      showToast(r.reload ? `Plan retomado tras ${r.days} días · empiezas con reenganche` : r.ease ? 'Plan retomado · unos días sin series ni tirada larga' : 'Plan retomado: entrenos programados desde hoy');
    }

    /* ================= Carreras de la temporada ================= */
    let raceEdit = null;
    function openRace(id) {
      const x = id ? D.run.races.find(y => y.id === id) : null;
      const p = D.profile, opos = p.module === 'opos';
      raceEdit = x ? x.id : null;
      $('rc-h').textContent = x ? (opos ? 'Editar examen' : 'Editar carrera') : (opos ? 'Añadir examen' : 'Añadir carrera');
      $('rc-name').value = x ? x.name : '';
      $('rc-date').value = x ? x.date : '';
      $('rc-dist').value = x && x.dist ? x.dist : '';
      $('rc-elev').value = x && x.elev != null ? x.elev : '';
      $('rc-sizes').hidden = opos;
      $('rc-elev-f').hidden = p.module !== 'trail';
      $('rc-del').hidden = !x;
      $('rc-warn').hidden = true;
      raceProf = x ? x.prof || null : null;
      const yr = Number(todayKey().slice(0, 4)), py = x && x.prevEditionYear;
      $('rc-prev-year').innerHTML = Array.from({ length: 11 }, (_, i) => yr - i).map(y => `<option value="${y}"${(py || yr - 1) === y ? ' selected' : ''}>${y}</option>`).join('');
      $('rc-prev-time').value = x && x.prevEditionTimeSec ? fmtSec(x.prevEditionTimeSec) : '';
      document.querySelectorAll('input[name=rcFocus]').forEach(r => { r.checked = r.value === ((x && x.prevEditionFocus) || 'match'); });
      $('rc-prev').open = Boolean(x && x.prevEditionTimeSec);
      $('rc-prev').hidden = false;
      setError($('rc-prev-time'), 'err-rc-prev-time', '');
      $('rc-gpx').value = ''; $('rc-gpx-f').hidden = opos; rcProfInfo();
      $('rc-brief').hidden = !x || x.date < todayKey();
      $('rc-brief').open = true;
      $('rc-brief-body').innerHTML = x && x.date >= todayKey() ? briefHtml(x, true) : '';
      ['rc-date', 'rc-dist', 'rc-elev'].forEach(f => setError($(f), `err-${f}`, ''));
      $('race-dialog').showModal();
    }
    let raceProf = null;
    function rcProfInfo(msg) {
      const dv = Number($('rc-dist').value.replace(',', '.')), off = raceProf && dv > 0 && Math.abs(dv - raceProf.km) / dv > 0.15;
      $('rc-gpx-info').textContent = msg || (raceProf ? `Perfil cargado: ${raceProf.km.toLocaleString('es-ES')} km, +${raceProf.up.toLocaleString('es-ES')} / −${raceProf.dn.toLocaleString('es-ES')} m, ${raceProf.cl.length} tramos.${off ? ` Ojo: la carrera dice ${dv.toLocaleString('es-ES')} km; revisa que sea el GPX correcto.` : ''}` : 'Opcional: con el GPX del recorrido, el briefing se hace por subidas, bajadas y llanos.');
      $('rc-gpx-clear').hidden = !raceProf;
    }
    async function readRaceGpx(file) {
      if (!file) return;
      try {
        if (file.size > 15e6) throw new Error('big');
        raceProf = routeFromGpx(await file.text(), file.name.replace(/\.gpx$/i, ''));
        if (!raceProf) throw new Error('bad');
        if ($('rc-dist').value === '') $('rc-dist').value = String(Math.round(raceProf.km * 10) / 10);
        if (D.profile.module === 'trail' && $('rc-elev').value === '') $('rc-elev').value = String(Math.round(raceProf.up / 10) * 10);
        logEvent('race_gpx', { km: Math.round(raceProf.km), up: raceProf.up });
        rcProfInfo();
      } catch (e) {
        raceProf = null;
        rcProfInfo(e.message === 'noele' ? 'Ese GPX no trae altitud: no se puede sacar el perfil.' : e.message === 'big' ? 'Archivo demasiado grande.' : 'No se ha podido leer el GPX del recorrido.');
      }
    }
    function dzFree() {
      const on = $('dz-free').checked;
      ['dz-race', 'dz-date'].forEach(id => { $(id).disabled = on; });
      if (on) { $('dz-race').value = ''; $('dz-date').value = ''; }
    }
    function raceWarn() {
      const d = $('rc-date').value, w = $('rc-warn');
      if (!isDateKey(d)) { w.hidden = true; return; }
      const near = D.run.races.filter(y => y.id !== raceEdit && Math.abs(diffDays(y.date, d)) < 21 && y.date !== d);
      w.hidden = !near.length;
      if (near.length) w.innerHTML = `${icon('alert')}<span>Muy cerca de «${esc(near[0].name || 'otra carrera')}» (${Math.abs(diffDays(near[0].date, d))} días): entre medias solo habrá recuperación y descarga, sin progresión.</span>`;
    }
    function submitRace(e) {
      e.preventDefault();
      const T = todayKey(), p = D.profile, d = $('rc-date').value;
      let ok = setError($('rc-date'), 'err-rc-date', !isDateKey(d) ? 'Elige la fecha' : d < T ? 'La fecha ya ha pasado' : D.run.races.some(y => y.id !== raceEdit && y.date === d) ? 'Ya hay una carrera ese día' : '');
      let dist = null, elev = null;
      if (p.module !== 'opos') {
        const dv = $('rc-dist').value.replace(',', '.');
        if (dv !== '') { dist = Number(dv); if (!setError($('rc-dist'), 'err-rc-dist', dist >= 1 && dist <= 250 ? '' : 'Entre 1 y 250 km')) ok = false; }
        else setError($('rc-dist'), 'err-rc-dist', '');
        if (p.module === 'trail' && $('rc-elev').value !== '') { elev = Number($('rc-elev').value); if (!setError($('rc-elev'), 'err-rc-elev', elev >= 0 && elev <= 11000 ? '' : 'Entre 0 y 11.000 m')) ok = false; }
      }
      const pt = $('rc-prev-time').value.trim();
      if (!setError($('rc-prev-time'), 'err-rc-prev-time', timeError(pt))) { ok = false; $('rc-prev').open = true; }
      if (!ok) return;
      const pf = document.querySelector('input[name=rcFocus]:checked');
      const prevEd = pt ? { prevEditionYear: Number($('rc-prev-year').value), prevEditionTimeSec: parseTimeToSec(pt), prevEditionFocus: pf ? pf.value : 'match' } : { prevEditionTimeSec: null };
      const prev = raceEdit ? D.run.races.find(y => y.id === raceEdit) : null;
      if (raceProf && dist == null) dist = Math.round(raceProf.km * 10) / 10;
      if (raceProf && elev == null && p.module === 'trail') elev = Math.round(raceProf.up / 10) * 10;
      const n = saveRace({ id: raceEdit || newId(), name: $('rc-name').value.trim(), date: d, dist, elev, legDone: false, prof: raceProf, ...prevEd });
      save(); rerender();
      $('race-dialog').close();
      showToast(`${prev ? 'Carrera guardada' : 'Carrera añadida'}${n ? ' · entrenos ajustados desde mañana' : ''}`);
    }
    async function removeRace() {
      const x = D.run.races.find(y => y.id === raceEdit);
      if (!x) return;
      $('race-dialog').close();
      if (!await confirmDialog('¿Quitar la carrera?', `«${x.name || 'Carrera'}» del ${fmtDate(x.date)} deja de contar en el plan. Lo pendiente se reajusta desde mañana.`, 'Quitar')) return;
      deleteRace(x.id); save(); rerender();
      showToast('Carrera quitada');
    }
    async function doFinish() {
      if (!await confirmDialog('¿Finalizar el plan?', `«${runName()}» pasa al historial. Se quitan los entrenos pendientes desde hoy; lo ya hecho se conserva en el calendario y en el progreso.`, 'Finalizar')) return;
      const e = finishRun();
      save(); rerender();
      showToast(e ? `Plan finalizado · ${e.done} de ${e.due} sesiones hechas` : 'Plan finalizado');
    }

    /* ================= Copia de seguridad ================= */
    function exportBackup() {
      const data = { app: 'de-trail-guason', kind: 'backup', version: 3, user: AUTH.user.username, exportedAt: new Date().toISOString(), data: D };
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = `guason-${AUTH.user.username}-${todayKey()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      logEvent('backup_export', {});
    }
    async function importBackup(file) {
      let data;
      try { data = JSON.parse(await file.text()); } catch (e) { showToast('El archivo no es una copia válida'); return; }
      if (data && data.kind === 'backup' && data.data && typeof data.data === 'object') {
        const when = data.exportedAt ? fmtDate(dkey(new Date(data.exportedAt))) : 'fecha desconocida';
        if (!await confirmDialog('¿Restaurar la copia?', `Tus datos actuales se reemplazarán por la copia del ${when}${data.user && data.user !== AUTH.user.username ? ` (del usuario ${data.user})` : ''}.`, 'Restaurar')) return;
        D = normalizeData(data.data);
        D.profile.updatedAt = Date.now();
        logEvent('backup_import', { from: data.exportedAt || null });
        save(); ensureMonths(); rerender(); route();
        $('backup-dialog').close();
        showToast('Copia restaurada');
        return;
      }
      const list = Array.isArray(data) ? data : data && data.plans;
      if (!Array.isArray(list)) { showToast('El archivo no es una copia válida'); return; }
      const ids = new Set(D.library.map(p => p.id));
      let added = 0, skipped = 0;
      list.forEach(raw => {
        const p = sanitizePlan(raw);
        if (!p) { skipped++; return; }
        if (ids.has(p.id)) p.id = newId();
        ids.add(p.id); D.library.push(p); added++;
      });
      logEvent('backup_import', { plans: added });
      save(); renderLibrary();
      showToast(`${added} planificación${added === 1 ? '' : 'es'} importada${added === 1 ? '' : 's'}${skipped ? ` · ${skipped} no válida${skipped === 1 ? '' : 's'}` : ''}`);
    }

    /* ================= Contraseña ================= */
    async function submitPassword(e) {
      e.preventDefault();
      const err = msg => { $('pw-error').hidden = !msg; $('pw-error').querySelector('span').textContent = msg || ''; };
      const o = $('pw-old').value, n = $('pw-new').value, n2 = $('pw-new2').value;
      if (!o || !n) return err('Rellena las contraseñas.');
      if (n.length < 8) return err('La nueva contraseña debe tener al menos 8 caracteres.');
      if (n !== n2) return err('Las dos contraseñas nuevas no coinciden.');
      $('pw-submit').disabled = true;
      try {
        const r = await rpc('auth_change_password', { p_token: AUTH.token, p_old: o, p_new: n });
        if (!r.ok) return err('La contraseña actual no es correcta.');
        $('password-dialog').close();
        showToast('Contraseña cambiada');
      } catch (ex) {
        err(ex.offline ? 'Sin conexión. Inténtalo cuando tengas red.' : 'No se pudo cambiar la contraseña.');
      } finally { $('pw-submit').disabled = false; }
    }
