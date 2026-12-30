
    /* ================= Consultas ================= */
    const curMonth = () => D.months[monthOf(todayKey())] || null;
    function findSession(id) {
      for (const m of Object.values(D.months)) {
        const s = m.sessions.find(x => x.id === id);
        if (s) return { m, s };
      }
      return null;
    }
    function sessionOn(dateKey) {
      const m = D.months[monthOf(dateKey)];
      return m ? m.sessions.find(s => s.date === dateKey && !s.extra) || null : null;
    }
    function status(s, T = todayKey()) {
      if (s.done) return s.late ? 'late' : 'done';
      if (s.date < T) return 'missed';
      return s.date === T ? 'today' : 'pending';
    }
    const ST_LABEL = { done: 'Hecha', late: 'Hecha · tarde', missed: 'No realizada', today: 'Hoy', pending: 'Pendiente' };
    function stChip(s) {
      const st = status(s);
      const cls = st === 'today' ? 'pending' : st;
      const ic = st === 'done' || st === 'late' ? icon('check') : st === 'missed' ? icon('x') : '';
      return `<span class="st ${cls}">${ic}${ST_LABEL[st]}</span>`;
    }

    // Ajuste temporal de HOY por mal descanso (no toca el plan congelado).
    function displaySession(s0) {
      const s = flatView(s0);
      if (!s || s.date !== todayKey() || D.sleep.date !== todayKey() || !D.sleep.bad || s.done) return s;
      const a = { ...s, adapted: true }, tired = D.sleep.why === 'tired';
      if (QUALITY.has(s.type) || s.isTest || s.type === 'race') {
        if (s.type === 'race') return s;
        return { ...a, title: tired ? 'Regenerativo (cansancio)' : 'Regenerativo (mal descanso)', dur: '≈ 45′', items: null,
          steps: [['Movilidad', "5′ suave"], ['Bloque principal', "35′ en {Z1}", true], ['Final', "5′ de estiramientos suaves"]],
          note: s.isTest ? `Hoy tocaba «${s.title}». Con mal descanso el test daría zonas falsas: muévelo a otro día de esta semana o la siguiente.`
            : `Hoy tocaba «${s.title}». Si quieres hacerla, muévela a otro día con buen descanso (nunca la víspera de la tirada larga).` };
      }
      if (s.kind === 'long') return { ...a, title: 'Tirada larga recortada', dur: '60–75 % de lo previsto',
        steps: [['Calentamiento', "15′ en {Z1}"], ['Bloque principal', `60–75 % de ${s.dur.replace('≈ ', '')}, solo en {Z1}–{Z2}`, true], ['Avituallamiento', "Cada 35–45′: líquidos e hidratos"]],
        note: 'Hoy sin cambios de ritmo: prioriza tiempo en pie y recuperar.' };
      if (s.kind === 'run') return { ...a, dur: '30–40′', steps: [['Bloque principal', "30′–40′ en {Z1}", true]], note: tired ? 'Rodaje rebajado a Recuperación por cansancio.' : 'Rodaje rebajado a Recuperación por falta de sueño.' };
      if (s.kind === 'strength') return { ...a, note: `${tired ? 'Cansancio' : 'Mal descanso'}: quita una serie por ejercicio y evita cargas máximas.` };
      return s;
    }

    /* ================= Tarjeta de sesión ================= */
    function sessionBody(s) {
      const body = s.items
        ? `<ul class="exercises">${s.items.map(([n, r]) => `<li><b>${esc(n)}</b><span>${esc(r)}</span>${techBtn(n, r)}</li>`).join('')}</ul>`
        : `<ol class="steps">${(s.steps || []).map(([k, v, main]) => `<li class="${main ? 'main' : ''}"><div class="step-k">${esc(k)}</div><div class="step-v">${fmt(v)}${s.type === 'technique' && main ? ' ' + techBtn(D.profile.module === 'trail' ? 'bajada' : 'skipping', '') : ''}</div></li>`).join('')}</ol>`;
      const note = s.note ? `<p class="note${s.adapted ? ' warn' : ''}">${icon(s.adapted ? 'alert' : 'info')}<span>${zText(s.note)}</span></p>` : '';
      const fuel = s.fuel && s.fuel.length
        ? `<div class="fuel">${icon('fuel')}<div><b>${s.type === 'race' ? 'Nutrición del día de carrera' : 'Come ≈1 h antes'}</b><ul>${s.fuel.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div></div>` : '';
      const a = s.act && D.activities ? findActivity(s.act) : null;
      const act = a ? `<div class="act-box">${icon('activity')}<div><b>Registrado en el reloj · ${esc(SPORTS[a.sport])} a las ${esc(fmtTime(a.start))}</b>
        <span class="num">${esc(actSummary(a))}</span>${a.zones ? `<div class="zps">${zoneLine(a)}</div>` : ''}</div></div>` : '';
      const race = raceOfSession(s);
      const brief = race ? `<details class="brief-box" open><summary>${icon('flag')} Briefing: tramos, tiempo estimado y avituallamiento</summary>${briefHtml(race, true)}</details>` : '';
      const top = s.type === 'rest' || s.kind === 'strength' ? '' : `<div class="sess-tools">${guideBadge()}</div>`;
      return top + heatNote(s) + act + sessionEffLine(s) + body + note + howToHtml(s) + brief + fuel;
    }
    // Datos opcionales del entreno (para la eficiencia ritmo/FC): tiempo, km, FC media, D+ y calor.
    function logForm(s) {
      if (s.kind === 'strength' || s.kind === 'race' || s.type === 'rest') return '';
      const l = s.log || {}, a = s.act && D.activities ? findActivity(s.act) : null, trail = D.profile.module === 'trail';
      const v = x => (x == null ? '' : esc(String(x)));
      return `<details class="logbox"${s.log ? ' open' : ''}><summary>${icon('edit')} Datos del entreno <small>· opcional</small></summary>
        <p class="tiny muted" style="margin:0 0 8px">${a ? 'Los datos del reloj ya cuentan; aquí puedes marcar si hizo calor.' : 'Con tiempo, km y FC media se calcula tu eficiencia ritmo/FC.'}</p>
        ${a ? '' : `<div class="grid${trail ? 4 : 3} log-grid">
          <div class="field"><label>Tiempo</label><input type="text" data-log="sec" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="8" placeholder="45:00" value="${l.sec ? esc(fmtSec(l.sec)) : ''}" /></div>
          <div class="field"><label>Km</label><input type="text" data-log="km" inputmode="decimal" autocomplete="off" maxlength="6" placeholder="10,5" value="${l.km == null ? '' : esc(String(l.km).replace('.', ','))}" /></div>
          <div class="field"><label>FC media</label><input type="number" data-log="hr" inputmode="numeric" min="60" max="230" step="1" value="${v(l.hr)}" /></div>
          ${trail ? `<div class="field"><label>D+ (m)</label><input type="number" data-log="up" inputmode="numeric" min="0" max="11000" step="10" value="${v(l.up)}" /></div>` : ''}
        </div>`}
        <label class="check-row" style="margin:6px 0 8px"><input type="checkbox" data-log="hot"${l.hot || (!s.log && (heatOn(s.date) || 0) >= 27) ? ' checked' : ''} /> Hacía calor</label>
        <p class="ctl-note log-err" hidden></p>
        <button type="button" class="btn" data-act="log-save">${icon('check')} Guardar datos</button>
      </details>`;
    }
    function saveLog(id, holder) {
      const f = findSession(id);
      if (!f || f.s.date > todayKey()) return;
      const box = holder.querySelector('.logbox'), get = k => box.querySelector(`[data-log="${k}"]`);
      const err = box.querySelector('.log-err');
      const t = get('sec') ? get('sec').value.trim() : '', km = get('km') ? get('km').value.replace(',', '.') : '', hr = get('hr') ? get('hr').value : '', up = get('up') ? get('up').value : '';
      const bad = [];
      const sec = t ? parseTimeToSec(t) : null;
      if (t && (timeError(t) || !(sec >= 60))) bad.push('tiempo en mm:ss o hh:mm:ss');
      if (km && !(/^\d{1,3}(\.\d{1,2})?$/.test(km) && Number(km) >= 0.1 && Number(km) <= 300)) bad.push('km entre 0,1 y 300 (por ejemplo 10,5)');
      if (hr && !(Number(hr) >= 60 && Number(hr) <= 230)) bad.push('FC entre 60 y 230');
      if (bad.length) { err.textContent = `Revisa: ${bad.join(', ')}.`; err.hidden = false; return; }
      f.s.log = normalizeLog({ sec, km, hr, up, hot: get('hot').checked });
      if (f.s.log && !f.s.done && f.s.log.sec) Object.assign(f.s, { done: true, doneAt: new Date().toISOString(), late: diffDays(f.s.date, todayKey()) > 1 });
      f.s.mt = Date.now();
      logEvent('session_log', { date: f.s.date, type: f.s.type, hr: Boolean(f.s.log && f.s.log.hr), hot: Boolean(f.s.log && f.s.log.hot) });
      reevaluateIfPending(f.m.key);
      save(); rerender();
      showToast(f.s.log && f.s.log.sec && f.s.log.km && f.s.log.hr ? 'Datos guardados · cuentan para tu eficiencia ritmo/FC' : 'Datos guardados');
    }
    function controls(s) {
      const T = todayKey(), future = s.date > T;
      const feelBtns = [1, 2, 3, 4, 5].map(n =>
        `<button type="button" class="fc${n}" data-act="feel" data-v="${n}" aria-pressed="${s.feel === n}"${future ? ' disabled' : ''}><i></i>${FEEL[n]}</button>`).join('');
      let hint = '';
      if (future) hint = 'Podrás marcarla a partir del día del entreno.';
      else if (diffDays(s.date, T) > 1 && !s.done) hint = 'Puedes marcarla aunque ya haya pasado: quedará registrada como marcado tardío.';
      else if (s.late) hint = `Marcada tarde (${s.doneAt ? fmtDate(dkey(new Date(s.doneAt))) : ''}).`;
      return `
        <div class="controls">
          <div class="ctl-row">
            <button type="button" class="done-btn" data-act="done" aria-pressed="${s.done}"${future ? ' disabled' : ''}>${icon('check')} ${s.done ? 'Realizada' : 'Marcar como realizada'}</button>
            ${s.extra ? `<span class="x-ctl"><button type="button" class="btn" data-x="edit">${icon('edit')} Editar</button><button type="button" class="btn danger" data-x="del" aria-label="Borrar entreno extra">${icon('trash')}</button></span>`
              : `<button type="button" class="btn" data-act="move" aria-label="Mover o intercambiar día">${icon('swap')} Mover</button>`}
          </div>
          ${!s.extra && !s.done && s.date >= T ? `<button type="button" class="btn pin-btn" data-act="pin" aria-pressed="${s.pinned}">${icon('lock')} ${s.pinned ? 'Fijada · desfijar' : 'Fijar (que no cambie)'}</button>` : ''}
          ${canFlat(s) && !s.done ? `<button type="button" class="btn flat-btn" data-act="flat" aria-pressed="${s.flat}">${icon(s.flat ? 'mountain' : 'run')} ${s.flat ? 'Volver a montaña (con D+)' : 'Hoy en llano / asfalto sin D+'}</button>` : ''}
          <div>
            <div class="feel-q">¿Cómo te has sentido?<small>Piernas, cabeza y fatiga general. No mide el rendimiento ni los ritmos.</small></div>
            <div class="feel-opts" role="group" aria-label="Sensación">${feelBtns}</div>
          </div>
          ${hint ? `<p class="ctl-note">${esc(hint)}</p>` : ''}
          ${future ? '' : logForm(s)}
        </div>`;
    }
    function sessionCard(raw, { open = false } = {}) {
      const s = displaySession(raw);
      const st = status(raw);
      const moved = raw.date !== raw.orig && !raw.extra ? `<span class="st pending">${icon('swap')}Movida</span>` : '';
      const adapt = s.adapted ? '<span class="tag warn">Ajustada</span>' : '';
      const tz = targetZones(s), tzTag = tz.length ? `<span class="ztag zc${ZONES[tz[tz.length - 1]].n}" title="Zona objetivo">${esc(tz.map(z => ZONES[z].short).join(' → '))}</span>` : '';
      return `
        <details class="day st-${st}${st === 'today' ? ' is-today' : ''}" data-sid="${esc(raw.id)}"${open ? ' open' : ''}>
          <summary>
            <span class="day-ico k-${raw.kind === 'race' ? 'hard' : raw.kind}">${icon(s.icon)}</span>
            <span class="day-main">
              <span class="day-label">${esc(fmtDayShort(raw.date))} ${stChip(raw)}${moved}${adapt}${extraTag(raw)}${pinTag(raw)}</span>
              <span class="day-title" style="display:block">${esc(s.title)}</span>${refTag(raw)}
              <span class="day-dur num">${esc(s.dur)}${raw.feel ? ` · ${FEEL[raw.feel]}` : ''}${tzTag}</span>
            </span>
            <button type="button" class="quick-tick" data-act="done" aria-pressed="${raw.done}" aria-label="${raw.done ? 'Desmarcar realizada' : 'Marcar como realizada'}"${raw.date > todayKey() ? ' disabled' : ''}>${icon('check')}</button>
          </summary>
          <div class="day-body">${sessionBody(s)}${controls(raw)}</div>
        </details>`;
    }

    /* ================= Plan en curso ================= */
    function pausedOn(k) {
      const r = D.run;
      return r.pauses.some(p => k >= p.from && k <= p.to) || (r.status === 'paused' && r.pausedAt && k >= r.pausedAt);
    }
    function renderRun() {
      const r = D.run, T = todayKey(), open = runOpen();
      const card = $('run-card'), none = $('no-run');
      card.hidden = !open; none.hidden = open;
      ['today-card', 'sleep-card', 'month-card', 'weeks', 'full-plan'].forEach(id => { $(id).hidden = !open; });
      $('sleep-card').hidden = !open || r.status === 'paused';
      $('today-card').hidden = !open || r.status === 'paused';
      if (!open) {
        $('test-banner').hidden = true; $('next-banner').hidden = true;
        const last = D.runs[D.runs.length - 1];
        const hist = D.runs.slice(-5).reverse();
        none.innerHTML = `
          <div class="empty" style="padding:8px 0 4px">${icon('flag')}<h3>No hay ningún plan en curso</h3>
            <p>${last ? `El último, «${esc(last.name)}», terminó el ${esc(fmtDate(last.to))}.` : 'Diseña un plan o elige uno de la biblioteca para empezar.'}</p></div>
          <div class="btn-row"><a class="btn primary" href="#disenar">${icon('edit')} Diseñar</a><a class="btn" href="#biblioteca">${icon('book')} Biblioteca</a></div>
          ${hist.length ? `<p class="section-t" style="margin-top:16px">Planes anteriores</p><ul class="run-hist">${hist.map(h => `<li><b>${esc(h.name)}</b>
            <span>${esc(fmtDate(h.from))} – ${esc(fmtDate(h.to))} · ${h.done}/${h.due} sesiones${h.compliance == null ? '' : ` (${pct(h.compliance)})`}${h.reason === 'replaced' ? ' · sustituido' : ''}</span></li>`).join('')}</ul>` : ''}`;
        return false;
      }
      const st = runStats(r, T), pl = r.planId ? findPlan(r.planId) : null, paused = r.status === 'paused';
      const future = r.startedAt && r.startedAt > T;
      const cd = countdown(D.profile.raceDate);
      const dayN = r.startedAt && !future ? diffDays(r.startedAt, T) + 1 : 0;
      const opos = D.profile.module === 'opos', nextRace = r.races.find(x => x.date >= T);
      const n = D.seen.notice;
      const notice = n ? `<div class="note plan-notice">${icon('info')}<span><b>${esc(n.title)}</b> ${esc(n.text)}</span>
        <button type="button" class="icon-btn" data-run="notice-ok" aria-label="Entendido">${icon('x')}</button></div>` : '';
      const raceLine = x => [x.dist ? `${x.dist.toLocaleString('es-ES')} km` : '', x.elev && !opos && D.profile.module === 'trail' ? `+${x.elev.toLocaleString('es-ES')} m` : ''].filter(Boolean).join(' · ');
      const upcoming = r.races.filter(x => x.date >= T);
      const seq = upcoming.length > 1 ? `<div class="race-seq" aria-label="Secuencia de carreras">${upcoming.map((x, i) => `${i ? '<span class="rs-arr" aria-hidden="true">→</span>' : ''}<button type="button" class="chip${nextRace && x.id === nextRace.id ? ' on' : ''}" data-race="${esc(x.id)}">${esc(x.name || `${opos ? 'Examen' : 'Carrera'} ${i + 1}`)}</button>`).join('')}</div>` : '';
      const races = `<div class="races">
        <div class="races-h"><span class="section-t">${opos ? 'Exámenes' : 'Carreras de la temporada'}</span>
          <button type="button" class="link-btn" data-run="race-add">${icon('plus')} Añadir</button></div>
        ${seq}
        ${r.races.length ? `<ul class="race-list">${r.races.map(x => {
          const past = x.date < T, leg = r.legs.find(l => l.raceId === x.id), isNext = nextRace && x.id === nextRace.id, days = diffDays(T, x.date);
          const right = isNext ? (days === 0 ? 'hoy' : `en ${days} ${days === 1 ? 'día' : 'días'}`) : past ? (leg && leg.compliance != null ? `tramo ${pct(leg.compliance)}` : 'hecha') : '';
          return `<li class="${past ? 'past' : ''}${isNext ? ' next' : ''}"><button type="button" data-race="${esc(x.id)}"${past ? ' disabled' : ''}>
            ${icon(past ? 'check' : 'flag')}<span class="rl-main"><b>${esc(x.name || (opos ? 'Examen' : 'Carrera'))}</b><span>${esc(cap(fmtDayShort(x.date)))}${raceLine(x) ? ` · ${esc(raceLine(x))}` : ''}</span></span>
            ${right ? `<span class="rl-right">${esc(right)}</span>` : ''}</button></li>`;
        }).join('')}</ul>` : `<p class="hint" style="margin:4px 0 0">${opos ? 'Añade la fecha del examen para afinar la última semana.' : 'Añade una o varias carreras: el plan se enfoca en la más próxima y, al pasarla, encadena con la siguiente.'}</p>`}
      </div>`;
      card.innerHTML = `
        <div class="run-head">
          <div style="min-width:0">
            <div class="today-eyebrow">${paused ? 'Plan en pausa' : future ? 'Plan programado' : 'Plan en curso'}</div>
            <h2 id="run-name">${esc(runName())}</h2>
            <p class="small muted" style="margin:2px 0 0">${runName() === goalLabel() ? MODULES[D.profile.module] : esc(goalLabel())}${r.startedAt ? ` · ${future ? 'empieza' : 'desde'} el ${esc(fmtDate(r.startedAt))}` : ''}${dayN ? ` · día ${dayN}` : ''}</p>
          </div>
          ${cd && !cd.past ? `<div class="countdown"><b class="num">${cd.big}</b><span>${cd.small}</span></div>` : ''}
        </div>
        ${notice}
        ${paused ? `<p class="note warn">${icon('pause')}<span>${r.pauseReason && r.pauseReason !== 'other' ? `${esc(PAUSE_REASONS[r.pauseReason].replace(/ \(.*\)/, ''))} · en pausa` : 'En pausa'} ${r.pausedAt === T ? 'desde hoy' : `desde el ${esc(fmtDate(r.pausedAt))} (${diffDays(r.pausedAt, T)} ${diffDays(r.pausedAt, T) === 1 ? 'día' : 'días'})`}. No se programan entrenos y no cuentan como no realizados. Al retomar, el plan se readapta según los días parados y cómo ibas antes.</span></p>` : ''}
        ${future ? `<p class="note">${icon('info')}<span>Hasta el ${esc(fmtDate(r.startedAt))} no hay entrenos programados.</span></p>` : ''}
        <div class="kpis">
          <div class="kpi"><b>${st.done}/${st.due}</b><span>sesiones hechas</span></div>
          <div class="kpi"><b>${st.compliance == null ? '—' : pct(st.compliance)}</b><span>cumplimiento</span></div>
          <div class="kpi"><b>${st.pausedDays}</b><span>días en pausa</span></div>
        </div>
        ${lifeNotes()}
        ${races}
        <div class="btn-row" style="margin-top:12px"><button type="button" class="btn" data-run="vac"${future || paused ? ' disabled' : ''}>${icon('calendar')} Viaje / vacaciones</button><button type="button" class="btn" data-run="injury"${future || paused ? ' disabled' : ''}>${icon('alert')} Dolor / molestia</button></div>
        <div class="btn-row" style="margin-top:8px">
          ${paused ? `<button type="button" class="btn primary" data-run="resume">${icon('play')} Retomar</button>` : `<button type="button" class="btn" data-run="pause"${future ? ' disabled' : ''}>${icon('pause')} Lesión / parón</button>`}
          <button type="button" class="btn danger" data-run="finish">${icon('stop')} Finalizar</button>
          ${pl ? `<button type="button" class="btn" data-run="edit">${icon('edit')} Editar</button>` : ''}
        </div>`;
      return true;
    }

    /* ================= Vista: plan del mes ================= */
    function renderPlan() {
      const p = D.profile, T = todayKey(), m = curMonth();
      if (!renderRun()) { $('reconcile-card').hidden = true; $('testp-card').hidden = true; return; }
      renderReconcile(); renderTestCard();
      const idx = computeLevelIndex();
      $('badge-level').textContent = LEVEL_LABEL[levelKey(idx)];
      $('badge-goal').textContent = goalLabel();
      $('level-short').textContent = idx.toFixed(2);
      $('level-ring').style.setProperty('--lv', ((idx - 0.7) / 0.65).toFixed(3));
      $('level-ring').title = 'Índice de nivel según tus marcas (1,00 = intermedio)';
      const method = { hr: 'FC', talk: 'Habla/RPE', test: 'Test escalonado' }[p.zoneMethod];
      $('antro-summary').textContent = `${p.age} años · ${p.height} cm · ${p.weight} kg · ${p.days} días · ${method}`;

      // Hoy
      const todayS = sessionOn(T);
      const shown = displaySession(todayS);
      $('today-eyebrow').textContent = `Hoy · ${parseKey(T).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' })}`;
      const pausedToday = !todayS && pausedOn(T), notYet = !todayS && D.run.startedAt && T < D.run.startedAt;
      $('today-title').textContent = shown ? shown.title : pausedToday ? 'Plan en pausa' : notYet ? 'Aún no ha empezado' : 'Descanso';
      $('today-sub').textContent = shown ? `${shown.label}${shown.dur ? ' · ' + shown.dur : ''}`
        : pausedToday ? 'Cuando quieras volver, pulsa «Retomar».' : notYet ? `Tu plan empieza el ${fmtDate(D.run.startedAt)}.` : 'Día libre. Recupera, hidrátate y duerme bien.';
      const zones = targetZones(shown);
      $('today-meta').innerHTML = zones.map(zonePill).join('') + (shown && shown.adapted ? `<span class="badge warn">Ajustada por ${D.sleep.why === 'tired' ? 'cansancio' : 'descanso'}</span>` : '') + (shown && shown.kind !== 'strength' ? guideBadge() : '');
      $('today-heat').innerHTML = shown ? heatNote(shown) : '';
      $('today-actions').innerHTML = (todayS ? `
        <div class="ctl-row" style="margin-top:14px" data-sid="${esc(todayS.id)}">
          <button type="button" class="done-btn" data-act="done" aria-pressed="${todayS.done}">${icon('check')} ${todayS.done ? 'Realizada' : 'Marcar como realizada'}</button>
          <button type="button" class="btn" data-act="open">Ver sesión</button>
        </div>` : '') + `<button type="button" class="link-btn copy-today" data-coach="copy">${icon('edit')} Copiar resumen de hoy</button>`;
      renderTodayExtra();

      // Descanso
      const sleepToday = D.sleep.date === T ? D.sleep.bad : null;
      $('btn-sleep-ok').setAttribute('aria-pressed', String(sleepToday === false));
      $('btn-sleep-bad').setAttribute('aria-pressed', String(sleepToday === true));
      $('sleep-msg').textContent = sleepToday === null ? 'Márcalo y ajustamos la sesión de hoy si hace falta (el plan del mes no cambia).'
        : sleepToday === false ? 'Descanso correcto: se mantiene la sesión planificada.'
        : !todayS ? 'Mal descanso, pero hoy ya toca descanso. Aprovecha para recuperar sueño.'
        : todayS.done ? 'Sesión de hoy ya hecha. Esta noche, prioriza dormir.'
        : D.sleep.why === 'tired' ? 'Cansancio: hemos rebajado solo la sesión de hoy (lo pediste al asistente).' : 'Mal descanso: hemos rebajado solo la sesión de hoy.';

      $('test-banner').hidden = p.zoneMethod !== 'test';
      if (p.zoneMethod === 'test') {
        const hasPr = Object.values(p.prs).some(v => parseTimeToSec(v) > 0);
        $('test-recommendation').textContent = hasPr
          ? 'Con marcas previas puedes estimar zonas, pero confírmalas con el test escalonado del primer mes y ajusta la FC máx. en tu perfil.'
          : 'Sin marcas previas: NO hagas un 5 km a tope de entrada. El primer entreno del plan es un test escalonado; con él ajustamos tus zonas.';
      }

      $('month-card').hidden = !m;
      if (!m) { $('weeks').innerHTML = ''; $('next-banner').hidden = true; return; }
      // Cabecera del mes
      const st = monthStats(m);
      $('month-title').textContent = cap(fmtMonth(m.key));
      const ws = m.sessions.find(s => s.pw && s.date >= T) || m.sessions.find(s => s.pw);
      $('month-sub').textContent = ws ? `${m.goal} · ${m.days} días/semana · semana ${ws.pw}${ws.pwN ? ` de ${ws.pwN}` : ''} (${MACRO[ws.blk].name.toLowerCase()})`
        : `${m.goal} · ${m.days} días/semana · escalón ${m.step + 1} de 7`;
      $('month-card').querySelector('.month-head .badge').hidden = D.run.status === 'paused';
      const ph = PHASES[m.phase];
      $('month-badges').innerHTML = `<span class="badge phase ${m.phase}">${icon(ph.icon)} ${ph.name}</span>
        <span class="badge num">Volumen ×${m.factor.toLocaleString('es-ES')}</span>
        <span class="badge num">${st.total} sesiones</span>${m.closed ? '<span class="badge ok">Evaluado</span>' : ''}`;
      $('month-meter').style.width = `${Math.round((st.compliance || 0) * 100)}%`;
      $('month-kpis').innerHTML = [
        [`${st.done}/${st.due}`, 'hechas hasta hoy'],
        [st.compliance == null ? '—' : pct(st.compliance), 'cumplimiento'],
        [st.avgFeel == null ? '—' : dec1(st.avgFeel), `sensación${st.avgFeel ? ' · ' + feelWord(st.avgFeel) : ''}`]
      ].map(([b, s]) => `<div class="kpi"><b>${b}</b><span>${s}</span></div>`).join('');
      $('month-why').hidden = !m.basedOn;

      const nm = D.months[nextMonth(m.key)];
      $('next-banner').hidden = !nm || nm.forecast;
      if (nm) $('next-banner').innerHTML = `${icon('calendar')}<div><b>${esc(fmtMonth(nm.key))} ya está listo · ${PHASES[nm.phase].name}</b><span>Toca para ver por qué se ha ajustado así</span></div>`;

      // Semanas
      const weeks = new Map();
      m.sessions.forEach(s => { if (!weeks.has(s.week)) weeks.set(s.week, []); weeks.get(s.week).push(s); });
      const curWeek = Math.floor((weekdayIdx(`${m.key}-01`) + parseKey(T).getDate() - 1) / 7);
      let firstOpen = null;
      [...weeks.keys()].forEach(w => { if (firstOpen === null && (w >= curWeek || monthOf(T) !== m.key)) firstOpen = w; });
      $('weeks').innerHTML = [...weeks.entries()].map(([w, list], i) => {
        const a = list[0].date, b = list[list.length - 1].date;
        const done = list.filter(s => s.done).length;
        const range = `${parseKey(a).getDate()}–${parseKey(b).getDate()} ${fmtMonthShort(m.key)}`;
        const pw = list.find(s => s.pw);
        return `<details class="week"${w === firstOpen ? ' open' : ''}>
          <summary>${pw ? `Semana ${pw.pw}${pw.pwN ? ` de ${pw.pwN}` : ''} · ${MACRO[pw.blk].name}` : `Semana ${i + 1}`} <span>${range} · ${done}/${list.length} hechas ${icon('chev', 'chev')}</span></summary>
          <div class="week-body">${list.map(s => sessionCard(s, { open: s.date === T })).join('')}</div>
        </details>`;
      }).join('') || `<div class="empty"><h3>Sin sesiones</h3><p>${D.run.status === 'paused' ? 'Plan en pausa: los entrenos se vuelven a programar al retomar.' : 'Este mes no tiene entrenos programados.'}</p></div>`;
      renderFullPlan();
    }

    // Vista de conjunto: todas las semanas hasta la siguiente carrera.
    function renderFullPlan() {
      const box = $('full-plan'), T = todayKey();
      const pw = D.run.status === 'active' ? planWeeks() : null;
      box.hidden = !pw || !pw.weeks.length;
      if (box.hidden) { box.innerHTML = ''; return; }
      const opos = D.profile.module === 'opos', race = pw.race;
      const max = Math.max(...pw.weeks.map(w => w.min), 1);
      const left = race ? diffDays(T, race.date) : 0;
      const phases = [...new Set(pw.weeks.map(w => w.blk))].map(b => {
        const ws = pw.weeks.filter(w => w.blk === b);
        return `<li><b>${esc(MACRO[b].name)}</b> · semanas ${ws[0].pw}${ws.length > 1 ? `–${ws[ws.length - 1].pw}` : ''}<span>${esc(MACRO[b].tip)}</span></li>`;
      }).join('');
      box.innerHTML = `
        ${race ? `<h2 class="card-title" id="fp-title"><span>${icon('flag')} Plan hasta «${esc(race.name || (opos ? 'el examen' : 'la carrera'))}»</span>
          <span class="badge num">${pw.weeks[0].n} semanas</span></h2>
        <p class="hint" style="margin-top:0">${esc(cap(fmtDay(race.date)))} · ${left === 0 ? 'hoy' : `faltan ${left} ${left === 1 ? 'día' : 'días'}`}. El plan se reajusta desde mañana cuando cambias algo (perfil, carreras, vacaciones, molestias o zonas); al cerrar cada mes se ajusta además a tus ticks, sensaciones y pausas. Lo hecho y lo fijado no cambia.</p>`
        : `<h2 class="card-title" id="fp-title"><span>${icon('flag')} Plan continuo · próximas semanas</span><span class="badge num">${PLAN_MONTHS} meses previstos</span></h2>
        <p class="hint" style="margin-top:0">Sin carrera registrada: el plan sigue con bloques de 4 semanas (3 de carga + 1 de descarga) y en el calendario tienes los próximos ${PLAN_MONTHS} meses. Se ajusta al cerrar cada mes según tus ticks y sensaciones. Añade una carrera y el plan se enfocará en ella.</p>`}
        <ul class="fp-phases">${phases}</ul>
        ${(() => { const e = pw.weeks.map(w => w.easy).filter(x => x != null), avg = e.length ? e.reduce((a, b) => a + b, 0) / e.length : null;
          return avg == null ? '' : `<p class="hint fp-8020">${icon('chart')} Reparto medio: <b>${Math.round(avg * 100)} % del tiempo en Recuperación y Resistencia aeróbica</b>${avg >= 0.75 ? ', en línea con el 80/20' : '; es una fase de más calidad, compénsalo con rodajes suaves de verdad'}${cite('seiler')}.</p>`; })()}
        <details class="method"><summary>${icon('book')} En qué se basa el plan</summary><ul>${Object.values(METHOD).map(m => `<li><b>${esc(m.title)}</b> · <span class="muted">${esc(m.who)}</span><br>${esc(m.what)}</li>`).join('')}</ul></details>
        <ol class="fp-weeks">${pw.weeks.map(w => {
          const cur = T >= w.from && T <= w.to, past = w.to < T;
          const bits = [w.min ? hm(w.min) : '', w.long ? `larga ${hm(w.long.durMin)}` : '', w.dplus && D.profile.module === 'trail' ? `+${w.dplus.toLocaleString('es-ES')} m` : '',
            w.quality ? `${w.quality} de calidad` : '', w.easy != null ? `${Math.round(w.easy * 100)} % suave` : ''].filter(Boolean).join(' · ');
          return `<li class="fp-w b-${w.blk}${cur ? ' cur' : ''}${past ? ' past' : ''}${w.forecast ? ' fc' : ''}">
            <button type="button" data-goweek="${esc(w.sessions[0].date)}" aria-label="Ver la semana ${w.pw} en el calendario">
              <span class="fp-n num">S${w.pw}</span>
              <span class="fp-main"><b>${esc(fmtDayShort(w.from).replace(/^\S+\s/, ''))} – ${esc(fmtDayShort(w.to).replace(/^\S+\s/, ''))} · ${esc(MACRO[w.blk].name)}${w.race ? ` · ${opos ? 'examen' : 'carrera'}` : ''}${cur ? ' · esta semana' : ''}</b>
                <span class="num">${esc(bits)}</span></span>
              <span class="fp-bar" aria-hidden="true"><i style="width:${Math.max(6, Math.round(w.min / max * 100))}%"></i></span>
              <span class="fp-st num">${past || cur ? `${w.done}/${w.sessions.length}` : w.forecast ? 'previsto' : ''}</span>
            </button></li>`;
        }).join('')}</ol>`;
    }

    /* ================= Vista: calendario ================= */
    let calView = null, calSel = null;
    function renderCalendar() {
      const T = todayKey();
      calView = calView || monthOf(T);
      calSel = calSel && monthOf(calSel) === calView ? calSel : (monthOf(T) === calView ? T : null);
      const m = D.months[calView];
      $('cal-title').textContent = cap(fmtMonth(calView));
      const years = Object.keys(D.months).map(k => Number(k.slice(0, 4)));
      const y0 = Math.min(parseKey(T).getFullYear(), ...years), y1 = Math.max(parseKey(T).getFullYear() + 1, ...years);
      const cy = Number(calView.slice(0, 4));
      $('cal-years').innerHTML = Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i)
        .map(y => `<button type="button" class="chip" data-year="${y}" aria-pressed="${y === cy}">${y}</button>`).join('');
      $('cal-prev').disabled = calView <= `${y0}-01`;
      $('cal-next').disabled = calView >= `${y1}-12`;

      const firstWd = weekdayIdx(`${calView}-01`);
      let html = DAY_ABBR.map(d => `<div class="cal-dow">${d}</div>`).join('');
      html += '<div class="cal-day empty"></div>'.repeat(firstWd);
      for (let d = 1; d <= daysInMonth(calView); d++) {
        const k = `${calView}-${pad(d)}`;
        const all = m ? dayList(k) : [], s = all[0] || null;
        const cls = ['cal-day'];
        let mk = '', label = `${d} de ${fmtMonth(calView)}`;
        if (s) {
          const st = status(s, T);
          cls.push('has', `k-${s.kind}`);
          if (st === 'done' || st === 'late') { cls.push('s-done'); mk = icon('check', 'mk'); }
          if (st === 'missed') { cls.push('s-missed'); mk = icon('x', 'mk'); }
          label += `: ${s.title}, ${ST_LABEL[st].toLowerCase()}${s.feel ? `, sensación ${FEEL[s.feel]}` : ''}`;
          if (all.length > 1) label += `; ${all.length} entrenos ese día`;
        }
        if (!s && pausedOn(k)) { cls.push('paused'); label += ': plan en pausa'; }
        if (s && m.forecast) cls.push('fc');
        if (k === T) cls.push('is-today');
        if (k === calSel) cls.push('sel');
        const tz = s ? targetZones(s) : [];
        if (tz.length) label += `, zona objetivo ${tz.map(z => ZONES[z].name).join(' a ')}`;
        html += `<button type="button" class="${cls.join(' ')}" data-day="${k}" aria-label="${esc(label)}" aria-pressed="${k === calSel}">
          ${mk}<span>${d}</span>${s ? '<i class="dot"></i>' : '<i></i>'}${all.length > 1 ? `<b class="cnt num" aria-hidden="true">${all.length}</b>` : ''}${s && s.feel ? `<span class="fb fc${s.feel}"></span>` : ''}${tz.length ? `<b class="cz zc${ZONES[tz[tz.length - 1]].n}"></b>` : ''}</button>`;
      }
      $('cal-grid').innerHTML = html;

      // Resumen del mes
      const box = $('cal-month-summary');
      if (m) {
        const st = monthStats(m, statsUpTo(calView));
        const ph = PHASES[m.phase];
        const ev = m.evaluation;
        const blks = [...new Set(m.sessions.filter(s => s.blk).map(s => MACRO[s.blk].name))];
        if (m.forecast) {
          const mins = m.sessions.reduce((a, s) => a + (s.type === 'race' ? 0 : s.durMin), 0);
          box.innerHTML = `
          <h2 class="card-title"><span>${icon('calendar')} ${esc(cap(fmtMonth(calView)))} · previsto</span><span class="badge phase plan">${ph.name}</span></h2>
          <div class="kpis">
            <div class="kpi"><b>${m.sessions.length}</b><span>sesiones</span></div>
            <div class="kpi"><b>${hm(mins)}</b><span>de entreno</span></div>
            <div class="kpi"><b>${m.sessions.filter(s => s.kind === 'long').length}</b><span>tiradas largas</span></div>
          </div>
          <p class="hint">${blks.length ? `Fase: ${esc(blks.join(' → '))}. ` : ''}Se confirma 2–3 días antes de que empiece, según cómo te vaya el mes anterior: si cumples, se mantiene; si no, baja la carga sin cambiar la estructura.</p>`;
        } else
        box.innerHTML = `
          <h2 class="card-title"><span>${icon('chart')} Resumen de ${esc(fmtMonth(calView))}</span><span class="badge phase ${m.phase}">${ph.name}</span></h2>
          ${blks.length ? `<p class="hint" style="margin-top:0">Fase del plan: ${esc(blks.join(' → '))}.</p>` : ''}
          <div class="kpis">
            <div class="kpi"><b>${st.done}/${st.due}</b><span>hechas</span></div>
            <div class="kpi"><b>${st.compliance == null ? '—' : pct(st.compliance)}</b><span>cumplimiento</span></div>
            <div class="kpi"><b>${st.avgFeel == null ? '—' : dec1(st.avgFeel)}</b><span>sensación</span></div>
          </div>
          <p class="hint">${st.doneOnTime} registradas al día · ${st.late} marcadas tarde · ${st.missed} no realizadas${st.due < st.total ? ` · ${st.total - st.due} pendientes` : ''}.</p>
          ${ev ? `<p class="hint">Evaluado ${ev.upTo > lastDayKey(calView) ? 'al terminar el mes' : `el ${esc(fmtDate(ev.upTo))}`}: <b>${esc(PHASES[ev.decision].name)}</b> para el mes siguiente.</p>
            <button type="button" class="btn block" data-summary="${esc(nextMonth(calView))}" style="margin-top:10px"${D.months[nextMonth(calView)] && !D.months[nextMonth(calView)].forecast ? '' : ' hidden'}>${icon('info')} Ver evaluación</button>` : ''}`;
      } else {
        box.innerHTML = calView < monthOf(T)
          ? `<h2 class="card-title"><span>${icon('calendar')} ${esc(fmtMonth(calView))}</span></h2><p class="hint" style="margin:0">Sin plan este mes.</p>`
          : `<h2 class="card-title"><span>${icon('lock')} ${esc(fmtMonth(calView))}</span></h2><p class="hint" style="margin:0">${runOpen() ? `Más allá de los ${PLAN_MONTHS} meses previstos: se irá generando solo, mes a mes, según cómo te vaya.` : 'Sin plan en curso.'}</p>`;
      }

      // Día elegido
      const day = $('cal-day');
      if (!calSel) { day.innerHTML = ''; return; }
      const list = m ? dayList(calSel) : [], s = list.find(x => !x.extra) || null;
      const loose = D.activities.filter(a => a.date === calSel && !list.some(x => x.act === a.id));
      const looseHtml = loose.map(a => `<div class="card act-card"><div class="act-box">${icon('activity')}<div><b>Actividad del reloj · ${esc(SPORTS[a.sport])} a las ${esc(fmtTime(a.start))}</b>
        <span class="num">${esc(actSummary(a))}</span>${a.zones ? `<div class="zps">${zoneLine(a)}</div>` : ''}<span class="tiny muted">Sin sesión del plan vinculada</span></div></div></div>`).join('');
      day.innerHTML = (s ? sessionCard(s, { open: true })
        : `<div class="card"><h3>${esc(cap(fmtDay(calSel)))}</h3><p class="hint" style="margin:6px 0 0">${loose.length || list.length ? 'Sin sesión del plan.' : pausedOn(calSel) ? 'Plan en pausa.' : !m ? 'Sin plan.' : calSel < m.from ? 'Antes del inicio del plan.' : !runOpen() && calSel >= (D.run.finishedAt || '9999') ? 'Sin plan en curso.' : 'Descanso.'}</p></div>`)
        + dayExtrasHtml(calSel, { open: !s }) + (m ? `<div class="btn-row" style="margin-top:10px">${addBtn(calSel, list.length ? 'Añadir otro entreno' : 'Añadir entreno')}</div>` : '') + looseHtml;
    }

    /* ================= Vista: progreso ================= */
    function renderProgress() {
      const T = todayKey();
      const keys = Object.keys(D.months).filter(k => k <= monthOf(T)).sort().slice(-12);
      const rows = keys.map(k => {
        const m = D.months[k];
        return { key: k, m, st: monthStats(m, statsUpTo(k)), cur: k === monthOf(T), future: k > monthOf(T) };
      }).filter(r => !r.future);
      renderCompChart(rows);
      $('tbl-months').innerHTML = rows.length ? `
        <thead><tr><th>Mes</th><th class="r">Hechas</th><th class="r">Cumpl.</th><th class="r">Sens.</th><th class="r">Tarde</th></tr></thead>
        <tbody>${rows.slice().reverse().map(r => `<tr>
          <td><span style="white-space:nowrap">${esc(fmtMonthYear(r.key))}</span><div class="tiny muted">${esc(PHASES[r.m.phase].name)}${r.cur ? ' · en curso' : ''}</div></td>
          <td class="r">${r.st.done}/${r.st.due}</td>
          <td class="r">${r.st.compliance == null ? '—' : pct(r.st.compliance)}</td>
          <td class="r">${r.st.avgFeel == null ? '—' : dec1(r.st.avgFeel)}</td>
          <td class="r">${r.st.late}</td></tr>`).join('')}</tbody>` : '<tbody><tr><td class="muted">Aún no hay meses.</td></tr></tbody>';

      // Actividades del reloj
      const acts = D.activities.slice().sort((a, b) => b.start.localeCompare(a.start)).slice(0, 15);
      $('act-list').innerHTML = acts.map(a => {
        const f = a.sessionId && findSession(a.sessionId);
        return `<li><div style="min-width:0"><b>${esc(cap(fmtDayShort(a.date)))} · ${esc(SPORTS[a.sport])}</b><span class="num">${esc(actSummary(a))}</span>
          <span class="tiny ${f ? 'ok-t' : 'muted'}">${f ? `${icon('check')} ${esc(f.s.title)}` : 'Sin sesión vinculada'}</span>
          ${a.ext ? `<a class="strava-link tiny" href="https://www.strava.com/activities/${esc(a.ext)}" target="_blank" rel="noopener">Ver en Strava</a>` : ''}</div>
          <button type="button" class="link-btn" data-act-del="${esc(a.id)}" aria-label="Quitar actividad">${icon('trash')}</button></li>`;
      }).join('') || '<li class="muted small">Aún no has importado ninguna actividad.</li>';

      // Marcas
      const byKey = {};
      D.marks.forEach(mk => { (byKey[mk.key] = byKey[mk.key] || []).push(mk); });
      const markRows = Object.keys(MARKS).filter(k => byKey[k]).map(k => {
        const list = byKey[k].sort((a, b) => a.date.localeCompare(b.date));
        const first = list[0], last = list[list.length - 1], best = list.reduce((a, b) => (b.sec < a.sec ? b : a));
        const delta = last.sec - first.sec;
        const trend = list.length < 2 || delta === 0 ? '—' : delta < 0
          ? `<span class="trend-up">−${fmtSec(-delta)}</span>` : `<span class="trend-down">+${fmtSec(delta)}</span>`;
        return `<tr><td><b>${MARKS[k].name}</b><div class="tiny muted">${list.length} registro${list.length === 1 ? '' : 's'}</div></td>
          <td class="r">${esc(last.time)}<div class="tiny muted">${esc(fmtDate(last.date))}</div></td>
          <td class="r">${esc(best.time)}</td><td class="r">${trend}</td></tr>`;
      });
      const history = D.marks.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
      $('tbl-marks').innerHTML = markRows.length ? `
        <thead><tr><th>Distancia</th><th class="r">Última</th><th class="r">Mejor</th><th class="r">Evolución</th></tr></thead>
        <tbody>${markRows.join('')}</tbody>
        <tbody><tr><td colspan="4" class="tiny muted" style="padding-top:16px">Historial</td></tr>
        ${history.map(h => `<tr><td>${MARKS[h.key].name}</td><td class="r">${esc(h.time)}</td><td class="r tiny muted">${esc(fmtDate(h.date))}</td>
          <td class="r"><button type="button" class="link-btn" data-mark-del="${esc(h.id)}" aria-label="Borrar marca">${icon('trash')}</button></td></tr>`).join('')}</tbody>`
        : '<tbody><tr><td class="muted">Aún no hay marcas. Añádelas en tu perfil o con el botón «Marca».</td></tr></tbody>';

      // Eficiencia, zonas y briefing
      const p = D.profile;
      renderEff();
      renderZones();
      renderBrief();

      // Guía de carrera
      const kg = p.weight;
      $('race-guide').innerHTML = [
        ['La semana antes', 'Baja el volumen un 40–50 % y mantén alguna activación corta. Duerme más de lo habitual: el sueño de dos noches antes es el que más cuenta.'],
        ['La cena anterior', 'Rica en hidratos que conozcas (arroz, pasta, patata), poca fibra y poca grasa. Nada de probar platos nuevos.'],
        ['Desayuno (2,5–3 h antes)', `≈${Math.round(kg * 1.5)} g de hidratos: pan blanco con miel o mermelada, plátano y café si lo tomas siempre. Exactamente lo que ensayaste en las tiradas largas.`],
        ['≈1 h antes', 'Un plátano o una barrita que toleres + 300 ml de agua. Si la salida es muy temprano, adelanta el desayuno y reduce la cantidad.'],
        ['Durante', p.module === 'trail' && p.dist >= 42 ? '60–90 g de hidratos por hora desde el principio (geles, barritas, comida real en avituallamientos) y 400–800 ml/h de líquido con sales.' : 'Si dura más de 60′: 30–60 g de hidratos por hora y agua a sorbos en cada avituallamiento.'],
        ['Ritmo', 'Empieza más lento de lo que te pide el cuerpo. En subida, controla por FC o RPE; en bajada, por técnica.'],
        ['Material', 'Nada nuevo: zapatillas, ropa, geles y mochila probados en entrenos largos.'],
        ['Después', 'En las 2 h siguientes: hidratos + proteína (bocadillo, batido, arroz con huevo) y mucho líquido. Tres días suaves antes de volver a apretar.']
      ].map(([t, d]) => `<div><b>${t}</b><p>${esc(d)}</p></div>`).join('');
    }

    // Columnas de cumplimiento mensual (una serie, sin leyenda; tooltip y tabla).
    function renderCompChart(rows) {
      const box = $('chart-comp');
      if (!rows.length) { box.innerHTML = '<p class="hint" style="margin:0">El gráfico aparecerá cuando tengas tu primer mes.</p>'; return; }
      const W = Math.max(280, box.clientWidth || 320), H = 190, L = 34, R = 8, Tp = 18, B = 26;
      const band = (W - L - R) / Math.max(rows.length, 3);
      const bw = Math.min(24, band * 0.6);
      const y = v => Tp + (H - Tp - B) * (1 - v);
      let svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Cumplimiento mensual de los últimos meses">
        <g class="grid">${[0, 0.5, 1].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/>`).join('')}</g>
        <g class="axis">${[0, 0.5, 1].map(v => `<text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v * 100}%</text>`).join('')}</g>`;
      rows.forEach((r, i) => {
        const v = r.st.compliance || 0;
        const cx = L + band * i + band / 2, x = cx - bw / 2, top = y(v), h = Math.max(0, y(0) - top);
        const rad = Math.min(4, h);
        const path = h > 0 ? `M${x},${y(0)} V${top + rad} Q${x},${top} ${x + rad},${top} H${x + bw - rad} Q${x + bw},${top} ${x + bw},${top + rad} V${y(0)} Z` : '';
        const tip = `${cap(fmtMonth(r.key))}${r.cur ? ' (en curso)' : ''}|${r.st.compliance == null ? 'Sin sesiones vencidas' : `${pct(r.st.compliance)} · ${r.st.done} de ${r.st.due}`}|Sensación ${r.st.avgFeel == null ? '—' : `${dec1(r.st.avgFeel)} (${feelWord(r.st.avgFeel)})`} · ${PHASES[r.m.phase].name}`;
        svg += `<rect class="hit" x="${cx - band / 2}" y="${Tp - 10}" width="${band}" height="${H - Tp - B + 10}" tabindex="0" data-tip="${esc(tip)}" data-x="${cx}" data-y="${top}"/>`;
        svg += path ? `<path class="bar${r.cur ? ' cur' : ''}" d="${path}"/>` : '';
        svg += `<text class="axis" x="${cx}" y="${H - 8}" text-anchor="middle" style="fill:var(--dim);font-size:11px;text-transform:capitalize">${esc(fmtMonthShort(r.key))}</text>`;
        if (i === rows.length - 1 && r.st.compliance != null) svg += `<text class="lbl" x="${cx}" y="${top - 6}" text-anchor="middle">${Math.round(v * 100)}%</text>`;
      });
      box.innerHTML = svg + '</svg><div class="tip" hidden></div>';
    }
    function chartTip(e) {
      const hit = e.target.closest && e.target.closest('.hit');
      const box = $('chart-comp'), tip = box.querySelector('.tip');
      if (!tip) return;
      if (!hit) { tip.hidden = true; return; }
      const [a, b, c] = hit.dataset.tip.split('|');
      tip.innerHTML = `<b>${esc(a)}</b>${esc(b)}<br>${esc(c)}`;
      const svg = box.querySelector('svg'), scale = svg.getBoundingClientRect().width / Number(svg.getAttribute('width'));
      tip.style.left = `${clamp(Number(hit.dataset.x) * scale, 80, box.clientWidth - 80)}px`;
      tip.style.top = `${Number(hit.dataset.y) * scale - 8}px`;
      tip.hidden = false;
    }

    /* ================= Resumen de cierre ================= */
    function openSummary(mk) {
      const m = D.months[mk];
      if (!m) return;
      const b = m.basedOn;
      const ph = PHASES[m.phase];
      $('sum-h').textContent = `${cap(fmtMonth(mk))} · ${ph.name}`;
      $('sum-sub').textContent = b ? (b.title || `Ajustado según ${fmtMonth(b.key)}`) : 'Primer mes de tu plan';
      const st = b ? b.stats : null;
      const prev = b ? D.months[b.key] : null;
      const change = prev ? Math.round((m.factor / prev.factor - 1) * 100) : 0;
      $('sum-body').innerHTML = `
        ${st ? `<div class="mini-stats">
          <div class="stat"><b class="num">${st.compliance == null ? '—' : pct(st.compliance)}</b><span>cumplimiento de ${esc(fmtMonthShort(b.key))}</span></div>
          <div class="stat"><b class="num">${st.done}/${st.due}</b><span>sesiones hechas${st.late ? ` · ${st.late} tarde` : ''}</span></div>
          <div class="stat"><b class="num">${st.avgFeel == null ? '—' : dec1(st.avgFeel)}</b><span>sensación media</span></div>
          <div class="stat"><b class="num">${change > 0 ? '+' : ''}${change} %</b><span>volumen frente al mes anterior</span></div>
        </div>` : ''}
        <p class="section-t">Por qué</p>
        <ul class="reasons">${(b ? b.reasons : ['Empezamos según tu nivel por marcas y tus días disponibles.']).map(r => `<li>${esc(r)}</li>`).join('')}</ul>
        <p class="section-t">Qué cambia</p>
        <ul class="reasons">
          <li>${m.sessions.length} sesiones · ${m.days} días por semana · ${esc(m.goal)}.</li>
          <li>${m.phase === 'reload' ? 'Series sustituidas por fartlek suave y técnica; tiradas más cortas y solo en Recuperación y Resistencia aeróbica.'
            : m.phase === 'build' ? 'Mismo esquema con un poco más de volumen; la semana 4 sigue siendo de descarga.'
            : m.phase === 'consolidate' ? 'Mismo volumen e intensidad que el mes anterior.' : 'Semana 4 de descarga para asimilar.'}</li>
          <li>Si cambias el perfil, añades vacaciones o una molestia, el plan se reajusta desde mañana y te enseña «Qué cambia»; lo hecho y lo fijado se respeta.</li>
          ${planHorizon() ? `<li>Los meses siguientes${nextRaceAhead() ? ', hasta la carrera y después,' : ''} siguen en el calendario como previstos (siempre ${PLAN_MONTHS} meses) y se ajustan igual al cerrar cada mes.</li>` : ''}
        </ul>`;
      D.seen[`ok:${mk}`] = true;
      save();
      $('summary-dialog').showModal();
    }

    /* ================= Mover / intercambiar ================= */
    let movingId = null;
    function openMove(id) {
      const f = findSession(id);
      if (!f) return;
      movingId = id;
      const { m, s } = f, T = todayKey();
      $('move-sub').textContent = `${s.title} · ${fmtDayShort(s.date)}`;
      const firstWd = weekdayIdx(`${m.key}-01`);
      let html = DAY_ABBR.map(d => `<div class="cal-dow">${d}</div>`).join('') + '<div class="cal-day empty"></div>'.repeat(firstWd);
      for (let d = 1; d <= daysInMonth(m.key); d++) {
        const k = `${m.key}-${pad(d)}`;
        const o = m.sessions.find(x => x.date === k && !x.extra);
        const blocked = k === s.date || (s.done && k > T) || (o && o.done && s.date > T);
        const cls = ['cal-day'];
        if (o) cls.push('has', `k-${o.kind}`);
        if (k === s.date) cls.push('sel');
        if (k === T) cls.push('is-today');
        if (blocked) cls.push('out');
        html += `<button type="button" class="${cls.join(' ')}" data-move-to="${k}"${blocked ? ' disabled' : ''}
          aria-label="${esc(`${d}: ${o ? (k === s.date ? 'día actual' : `intercambiar con ${o.title}`) : 'mover aquí'}`)}"><span>${d}</span>${o ? '<i class="dot"></i>' : '<i></i>'}</button>`;
      }
      $('move-grid').innerHTML = html;
      $('move-dialog').showModal();
    }
    function moveSession(id, target) {
      const f = findSession(id);
      if (!f || monthOf(target) !== f.m.key) return;
      const { m, s } = f;
      if (target === s.date) return;
      const other = s.extra ? null : m.sessions.find(x => x.date === target && !x.extra);
      const from = s.date;
      if (other) { other.date = from; other.mt = Date.now(); }
      s.date = target; s.mt = Date.now();
      m.sessions.sort((a, b) => a.date.localeCompare(b.date));
      logEvent(other ? 'session_swap' : 'session_move', { from, to: target, type: s.type, with: other ? other.type : null });
      save();
      $('move-dialog').close();
      rerender();
      const risk = riskAfterMove([s, other].filter(Boolean));
      if (risk) showToast(risk, null, null, true);
      else showToast(other ? `Intercambiada con «${other.title}»` : `Movida al ${fmtDayShort(target)}`);
    }
    // Aviso antilesión: solo si quedan dos días seguidos de carga alta. Una vez por pareja.
    function riskAfterMove(list) {
      for (const s of list) {
        if (s.load !== 'high') continue;
        for (const d of [-1, 1]) {
          const n = sessionOn(addDays(s.date, d));
          if (!n || n.load !== 'high' || n.done && s.done) continue;
          const pair = [s.date, n.date].sort().join('|');
          if (D.warned[`adj:${pair}`]) return null;
          D.warned[`adj:${pair}`] = Date.now(); save();
          const types = new Set([s.kind, n.kind]);
          return types.has('long') && types.has('hard')
            ? 'Ojo: series y tirada larga en días seguidos. Si puedes, deja un día suave entre medias.'
            : 'Ojo: dos días seguidos de carga alta. Valora dejar un día suave entre medias.';
        }
      }
      return null;
    }
    function riskAfterFeel(s) {
      if (!s.feel || s.feel > 2) return null;
      const all = Object.values(D.months).flatMap(m => m.sessions).filter(x => x.feel && x.date <= todayKey()).sort((a, b) => a.date.localeCompare(b.date));
      const i = all.findIndex(x => x.id === s.id);
      if (i < 0) return null;
      let j = i, k = i;
      while (j > 0 && all[j - 1].feel <= 2) j--;
      while (k < all.length - 1 && all[k + 1].feel <= 2) k++;
      if (k - j + 1 < 2) return null;
      const key = `feel:${all[j].date}`;
      if (D.warned[key]) return null;
      D.warned[key] = Date.now();
      return 'Varias sesiones seguidas con malas sensaciones: prioriza descanso o rodaje suave en Recuperación. Si hay dolor localizado, para.';
    }

    /* ================= Tick y sensación ================= */
    function toggleDone(id) {
      const f = findSession(id);
      if (!f) return;
      const s = f.s, T = todayKey();
      if (s.date > T) return;
      s.done = !s.done;
      s.doneAt = s.done ? new Date().toISOString() : null;
      s.late = s.done && diffDays(s.date, T) > 1;
      s.mt = Date.now();
      if (s.isTest) syncTestProposals();
      logEvent(s.done ? 'session_done' : 'session_undone', { date: s.date, type: s.type, late: s.late });
      const changed = reevaluateIfPending(f.m.key);
      save(); rerender();
      if (changed) showToast(`Evaluación actualizada: ${fmtMonth(nextMonth(f.m.key))} será de ${PHASES[changed].name.toLowerCase()}`, 'Ver', () => openSummary(nextMonth(f.m.key)));
      else if (s.done) showToast(s.late ? 'Marcada como realizada (registro tardío)' : '¡Sesión realizada!');
    }
    function setFeel(id, n) {
      const f = findSession(id);
      if (!f || f.s.date > todayKey()) return;
      const s = f.s;
      s.feel = s.feel === n ? null : n;
      s.feelAt = s.feel ? new Date().toISOString() : null;
      s.feelLate = Boolean(s.feel) && diffDays(s.date, todayKey()) > 1;
      s.mt = Date.now();
      logEvent('session_feel', { date: s.date, feel: s.feel, late: s.feelLate });
      const risk = riskAfterFeel(s);
      reevaluateIfPending(f.m.key);
      save(); rerender();
      if (risk) showToast(risk, null, null, true);
      else if (s.feel && !s.done) showToast('Sensación guardada. Marca el tick si la hiciste.');
    }

    /* ================= Paso 4: qué cambia, fijar, vacaciones, lesión y diagnóstico del test ================= */
    const REC_REASON = { perfil: 'Has cambiado el perfil', rehacer: 'Plan rehecho', 'lesión': 'Dolor o molestia', alta: 'Alta de la molestia', vacaciones: 'Viaje o vacaciones', test: 'Zonas nuevas del test', carrera: 'Cambio de carreras', 'edición anterior': 'Edición anterior de la carrera' };
    function renderReconcile() {
      const box = $('reconcile-card'), L = D.lastReconcileLog;
      const show = Boolean(L && L.at && D.seen.reconcileSeen !== L.at && (L.n > 0 || (L.kept || []).length) && Date.now() - L.at < 14 * 864e5);
      box.hidden = !show;
      if (!show) { box.innerHTML = ''; return; }
      const ch = [...(L.changed || []).map(c => ({ d: c.date, t: `${c.from} → ${c.to}`, why: c.why })), ...(L.added || []).map(c => ({ d: c.date, t: `Nuevo: ${c.to}`, why: c.why })),
        ...(L.removed || []).map(c => ({ d: c.date, t: `Quitado: ${c.from}` }))].sort((a, b) => a.d.localeCompare(b.d));
      const kept = (L.kept || []).filter(k => k.date >= todayKey());
      const row = x => `<li><span class="rc-d">${esc(cap(fmtDayShort(x.d)))}</span><span>${esc(x.t)}${x.why ? ` <small class="muted">(${esc(x.why)})</small>` : ''}</span></li>`;
      box.innerHTML = `<h2 class="card-title"><span>${icon('refresh')} Qué cambia</span><button type="button" class="icon-btn" data-rc="ok" aria-label="Entendido">${icon('x')}</button></h2>
        <p class="small muted" style="margin:0 0 8px">${esc(REC_REASON[L.reason] || cap(L.reason))} · desde el ${esc(fmtDate(L.from))} · ${L.n} ${L.n === 1 ? 'cambio' : 'cambios'}</p>
        ${ch.length ? `<ul class="rc-list">${ch.slice(0, 8).map(row).join('')}</ul>${ch.length > 8 ? `<p class="tiny muted">…y ${ch.length - 8} más.</p>` : ''}` : '<p class="small">Ninguna sesión cambia.</p>'}
        ${kept.length ? `<p class="section-t" style="margin-top:10px">Respetadas</p><ul class="rc-list kept">${kept.slice(0, 6).map(k => `<li><span class="rc-d">${esc(cap(fmtDayShort(k.date)))}</span><span>${esc(k.title)} <small class="muted">(${esc(k.why)})</small></span></li>`).join('')}</ul>` : ''}
        <p class="tiny muted" style="margin:8px 0 0">Lo hecho, lo vinculado al reloj, lo que tiene sensación y lo fijado nunca cambia. Usa «Fijar» en una sesión si no quieres que el entrenador la mueva.</p>`;
    }
    function togglePin(id) {
      const f = findSession(id);
      if (!f || f.s.done) return;
      f.s.pinned = !f.s.pinned; f.s.mt = Date.now();
      save(); rerender();
      showToast(f.s.pinned ? 'Sesión fijada: el entrenador no la cambiará' : 'Sesión desfijada: se ajustará con el plan');
    }
    // Sesión clave del bloque específico orientada por la edición anterior (nunca rodajes suaves, lesión ni vacaciones).
    const refTag = s => (s.prevRef && !s.alt && s.kind !== 'cross' && !s.extra ? `<span class="ref-line">${icon('target')}Ref. ${esc(fmtSec(s.prevRef))} · freno activo</span>` : '');
    const pinTag = s => (s.pinned ? `<span class="tag pin">${icon('lock')}Fijada</span>` : '');

    // Estado de lesión y vacaciones en la ficha del plan.
    function lifeNotes() {
      const T = todayKey(), out = [], inj = D.injury;
      if (injuryActive()) out.push(`<p class="note warn">${icon('alert')}<span><b>${inj.area ? `Molestia en ${esc(inj.area)}` : 'Molestia'} · dolor ${inj.painLevel}/10${inj.last24hOk ? '' : ', peor en 24 h'}.</b> Los próximos 10 días se entrena sin impacto (bici, natación, elíptica, fuerza adaptada o movilidad). <button type="button" class="link-btn" data-run="injury">Actualizar</button></span></p>`);
      vacationsOf().filter(v => v.endDate >= T && v.startDate <= addDays(T, 45)).forEach(v => {
        const r = rampOf(v);
        out.push(`<p class="note">${icon('calendar')}<span><b>${v.mode === 'off' ? 'Vacaciones sin entrenar' : 'Vacaciones flexibles'}</b> del ${esc(fmtDate(v.startDate))} al ${esc(fmtDate(v.endDate))}${r ? `; vuelta progresiva de ${r.days} ${r.days === 1 ? 'día' : 'días'}` : ''}. <button type="button" class="link-btn" data-run="vac">Cambiar</button></span></p>`);
      });
      return out.join('');
    }

    /* Viaje / vacaciones */
    const VAC_LEN = { finde: 2, d7: 7, d15: 15, d30: 30 };
    let vacEdit = null;
    function openVac(id = null) {
      const v = id ? vacationsOf().find(x => x.id === id) : null, T = todayKey();
      vacEdit = v ? v.id : null;
      const sat = addDays(T, ((5 - weekdayIdx(T)) + 7) % 7 || 7);
      $('vac-start').value = v ? v.startDate : addDays(T, 1);
      $('vac-end').value = v ? v.endDate : addDays(T, 7);
      document.querySelectorAll('input[name=vacLen]').forEach(r => { r.checked = r.value === (v ? 'free' : 'd7'); });
      document.querySelectorAll('input[name=vacMode]').forEach(r => { r.checked = r.value === (v ? v.mode : 'off'); });
      $('vac-start').dataset.sat = sat;
      vacSync();
      $('vac-dialog').showModal();
    }
    function vacRead() {
      const len = (document.querySelector('input[name=vacLen]:checked') || {}).value || 'free';
      return { id: vacEdit || newId(), startDate: $('vac-start').value, endDate: $('vac-end').value, mode: (document.querySelector('input[name=vacMode]:checked') || {}).value === 'flex' ? 'flex' : 'off', len };
    }
    function vacSync(ev) {
      const o = vacRead();
      if (ev && ev.target && ev.target.name === 'vacLen' && o.len === 'finde') $('vac-start').value = $('vac-start').dataset.sat;
      if (VAC_LEN[o.len]) { $('vac-end').value = addDays($('vac-start').value || todayKey(), VAC_LEN[o.len] - 1); }
      $('vac-end').disabled = Boolean(VAC_LEN[o.len]);
      const v = vacRead(), err = !isDateKey(v.startDate) || !isDateKey(v.endDate) ? 'Elige las fechas' : v.endDate < v.startDate ? 'La vuelta no puede ser antes de la salida'
        : diffDays(v.startDate, v.endDate) > 59 ? 'Como mucho 60 días' : v.endDate < todayKey() ? 'Esas fechas ya han pasado' : '';
      setError($('vac-end'), 'err-vac-end', err);
      $('vac-submit').disabled = Boolean(err);
      const r = !err && rampOf(normalizeVacation(v)), len = !err ? diffDays(v.startDate, v.endDate) + 1 : 0;
      const n = !err ? Object.values(D.months).flatMap(m => m.sessions).filter(s => !s.extra && s.date >= v.startDate && s.date <= v.endDate && s.date > todayKey()).length : 0;
      $('vac-preview').innerHTML = err ? '' : `<p class="small" style="margin:10px 0 4px"><b>${len} ${len === 1 ? 'día' : 'días'}</b> · ${v.mode === 'off' ? `${n} ${n === 1 ? 'entreno se quita' : 'entrenos se quitan'}` : `${n} ${n === 1 ? 'entreno pasa' : 'entrenos pasan'} a suaves y opcionales (si no los haces, no cuentan)`}.</p>
        <p class="tiny muted" style="margin:0">${r ? `Vuelta progresiva (${esc(r.label)}): ${r.days} ${r.days === 1 ? 'día' : 'días'} empezando al ${Math.round(r.f * 100)} % de carga hasta el 100 %, sin series los primeros ${r.noQ} ${r.noQ === 1 ? 'día' : 'días'}.` : 'Tan corto que no hace falta vuelta progresiva.'}${v.mode === 'off' && len > 14 ? ' Más de 14 días sin entrenar: la tirada larga vuelve con el tope de seguridad estricto.' : ''} Lo hecho y lo fijado no se toca.</p>`;
      const list = vacationsOf().filter(x => x.endDate >= todayKey());
      $('vac-list').innerHTML = list.length ? `<p class="section-t" style="margin-top:14px">Guardadas</p><ul class="rc-list">${list.map(x => `<li><span>${esc(fmtDate(x.startDate))} – ${esc(fmtDate(x.endDate))} · ${x.mode === 'off' ? 'sin entrenar' : 'flexibles'}</span>
        <span class="x-ctl"><button type="button" class="btn" data-vedit="${esc(x.id)}">${icon('edit')}</button><button type="button" class="btn danger" data-vdel="${esc(x.id)}" aria-label="Quitar vacaciones">${icon('trash')}</button></span></li>`).join('')}</ul>` : '';
    }
    function deleteVac(id) {
      D.deleted[id] = Date.now();
      D.vacations = vacationsOf().filter(x => x.id !== id);
      const n = reconcileFutureSessions(D, { reason: 'vacaciones' });
      save(); rerender(); if ($('vac-dialog').open) vacSync();
      showToast(`Vacaciones quitadas · ${n} ${n === 1 ? 'entreno vuelve' : 'entrenos vuelven'} al plan`);
    }
    $('vac-form').addEventListener('input', vacSync);
    $('vac-form').addEventListener('change', vacSync);
    $('vac-list').addEventListener('click', e => {
      const d = e.target.closest('[data-vdel]'), ed = e.target.closest('[data-vedit]');
      if (d) { e.preventDefault(); deleteVac(d.dataset.vdel); }
      else if (ed) { e.preventDefault(); openVac(ed.dataset.vedit); }
    });
    $('vac-form').addEventListener('submit', e => {
      e.preventDefault();
      const v = vacRead();
      if ($('vac-submit').disabled) return;
      const r = applyReturnRamp({ id: v.id, startDate: v.startDate, endDate: v.endDate, mode: v.mode });
      if (!r) return;
      save(); $('vac-dialog').close(); rerender();
      showToast(`Vacaciones guardadas · ${r.changed} ${r.changed === 1 ? 'entreno ajustado' : 'entrenos ajustados'}`);
    });

    /* Dolor o molestia (seguir entrenando sin impacto) */
    // Sesión original de una que ya es alternativa por molestia (para la vista previa).
    const origOf = s => (s.alt ? { ...s, type: s.alt, kind: QUALITY.has(s.alt) ? 'hard' : ['long', 'fondo'].includes(s.alt) ? 'long' : /strength/.test(s.alt) ? 'strength' : 'run' } : s);
    function openInjury() {
      const i = D.injury || {};
      $('inj-area').value = i.area || '';
      $('inj-pain').value = String(injuryActive() ? i.painLevel : 3);
      document.querySelectorAll('input[name=inj24]').forEach(r => { r.checked = r.value === (i.last24hOk === false && injuryActive() ? 'worse' : 'ok'); });
      $('inj-clear').hidden = !injuryActive();
      injPreview();
      $('inj-dialog').showModal();
    }
    function injRead() {
      const pain = clamp(Number($('inj-pain').value) || 0, 0, 10), ok24 = (document.querySelector('input[name=inj24]:checked') || {}).value !== 'worse';
      return { active: pain > 0 || !ok24, area: $('inj-area').value.trim().slice(0, 40), painLevel: pain, last24hOk: ok24 };
    }
    function injPreview() {
      const o = injRead(), T = todayKey();
      const next = Object.values(D.months).flatMap(m => m.sessions).filter(s => !s.extra && s.date > T && s.date <= addDays(T, 10) && !protectedWhy(s)).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
      const cap0 = safetyCap(D.profile);
      $('inj-preview').innerHTML = !o.active ? '<p class="small">Sin dolor y bien en las últimas 24 h: sigues con el plan normal.</p>'
        : `<p class="section-t" style="margin-top:12px">Próximos entrenos</p><ul class="rc-list">${next.map(s => { const a = buildInjuryAlternative(origOf(s), o, cap0); return `<li><span class="rc-d">${esc(cap(fmtDayShort(s.date)))}</span><span>${a === s || a.type === s.type ? esc(s.title) : `${esc(s.alt ? TYPE_NAMES[s.alt] || s.alt : s.title)} → <b>${esc(a.title)}</b>`}</span></li>`; }).join('')}</ul>
          <p class="tiny muted" style="margin:6px 0 0">${o.painLevel >= 7 || (o.painLevel >= 5 && !o.last24hOk) ? 'Dolor fuerte: movilidad suave o descanso. Si no mejora en 48–72 h, consulta con un fisio o médico.' : 'Las alternativas mantienen el motor aeróbico sin impacto y no cuentan para el tope de la tirada larga.'}</p>`;
    }
    $('inj-form').addEventListener('input', injPreview);
    $('inj-form').addEventListener('change', injPreview);
    $('inj-form').addEventListener('submit', e => {
      e.preventDefault();
      const o = injRead(), was = injuryActive();
      D.injury = { ...o, since: was && D.injury.since ? D.injury.since : todayKey(), mt: Date.now() };
      const n = reconcileFutureSessions(D, { reason: o.active ? 'lesión' : 'alta' });
      save(); $('inj-dialog').close(); rerender();
      showToast(o.active ? `Molestia guardada · ${n} ${n === 1 ? 'entreno pasa' : 'entrenos pasan'} a alternativas sin impacto` : 'Sin molestias: vuelve el plan normal');
    });
    $('inj-clear').addEventListener('click', () => {
      D.injury = { ...(D.injury || {}), active: false, painLevel: 0, last24hOk: true, mt: Date.now() };
      const n = reconcileFutureSessions(D, { reason: 'alta' });
      save(); $('inj-dialog').close(); rerender();
      showToast(`¡Alta! ${n} ${n === 1 ? 'entreno vuelve' : 'entrenos vuelven'} a ser de carrera`);
    });
    $('run-card').addEventListener('click', e => {
      const b = e.target.closest('[data-run]');
      if (!b) return;
      if (b.dataset.run === 'vac') openVac();
      else if (b.dataset.run === 'injury') openInjury();
    });

    /* Diagnóstico del test */
    function renderTestCard() {
      const box = $('testp-card'), t = (D.tests || []).filter(x => ['pending_file', 'ready', 'check', 'no_data'].includes(x.status)).pop();
      box.hidden = !t;
      if (!t) { box.innerHTML = ''; return; }
      const name = (TESTS[t.test] || TESTS.custom).name, m = t.metrics || {};
      const head = `<h2 class="card-title"><span>${icon('target')} ${esc(name)}</span><span class="tiny muted">${esc(fmtDate(t.date))}</span></h2>`;
      const notes = (t.notes || []).length ? `<ul class="reasons">${t.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '';
      if (t.status === 'pending_file') {
        box.innerHTML = `${head}<p class="small">Test hecho: <b>falta el archivo del reloj</b>. Con él se calculan tu FC y ritmo de umbral y se propone el cambio de zonas; sin él no se cambia nada a ciegas.</p>
          <div class="btn-row"><button type="button" class="btn primary" data-tp="file">${icon('upload')} Subir archivo (.fit, .gpx o .tcx)</button><button type="button" class="btn" data-tp="keep" data-id="${esc(t.id)}">Mantener zonas</button></div>`;
        return;
      }
      const kpis = `<div class="kpis">${m.pace ? `<div class="kpi"><b>${esc(fmtPz(m.pace))}</b><span>ritmo medio /km</span></div>` : ''}${m.hr ? `<div class="kpi"><b>${m.hr}</b><span>FC media</span></div>` : ''}${m.ef ? `<div class="kpi"><b>${esc(dec1(m.ef))}</b><span>m/latido</span></div>` : ''}${m.dec != null ? `<div class="kpi"><b>${esc(dec1(m.dec))} %</b><span>desacople</span></div>` : ''}${m.vam ? `<div class="kpi"><b>${m.vam}</b><span>m/h en subida</span></div>` : ''}</div>`;
      if (t.status !== 'ready') {
        box.innerHTML = `${head}${kpis}${notes}<div class="btn-row"><button type="button" class="btn" data-tp="keep" data-id="${esc(t.id)}">Entendido</button></div>`;
        return;
      }
      const P = D.profile, pr = t.proposed, np = { ...P, lthr: pr.lthr || P.lthr, ltPace: pr.ltPace || P.ltPace, hrZ: pr.hrZ || P.hrZ, paceZ: pr.paceZ || P.paceZ };
      const hz0 = hrZones(P), hz1 = hrZones(np), pz0 = zonePaces(P), pz1 = zonePaces(np);
      const zr = ZKEYS.map(z => `<tr><th><span class="zdot zc${ZONES[z].n}"></span>${esc(ZONES[z].short)}</th><td>${esc(hz0[z])}${pr.hrZ ? ` → <b>${esc(hz1[z])}</b>` : ''}</td><td>${pz0 ? esc(pz0[z]) : '—'}${pr.paceZ && pz1 ? ` → <b>${esc(pz1[z])}</b>` : ''}</td></tr>`).join('');
      box.innerHTML = `${head}${kpis}
        <table class="tp-table"><thead><tr><th></th><th>FC (ppm)</th><th>Ritmo (/km)</th></tr></thead><tbody>
          <tr class="tp-lt"><th>Umbral</th><td>${t.cur.lthr || '—'}${pr.lthr ? ` → <b>${pr.lthr}</b>` : ''}</td><td>${t.cur.ltPace ? esc(fmtPz(t.cur.ltPace)) : '—'}${pr.ltPace ? ` → <b>${esc(fmtPz(pr.ltPace))}</b>` : ''}</td></tr>${zr}</tbody></table>
        ${notes}
        <div class="tp-edit" id="tp-edit" hidden><div class="grid2">
          <div class="field"><label for="tp-lthr">FC de umbral</label><input type="number" id="tp-lthr" inputmode="numeric" min="100" max="220" value="${pr.lthr || t.cur.lthr || ''}" /></div>
          <div class="field"><label for="tp-pace">Ritmo umbral (min:s/km)</label><input type="text" id="tp-pace" inputmode="decimal" value="${pr.ltPace || t.cur.ltPace ? esc(fmtPz(pr.ltPace || t.cur.ltPace)) : ''}" /></div></div>
          <p class="tiny muted" style="margin:6px 0 0">Las zonas se recalculan con estos valores.</p></div>
        <div class="btn-row" style="margin-top:10px"><button type="button" class="btn primary" data-tp="apply" data-id="${esc(t.id)}">${icon('check')} Aplicar</button>
          <button type="button" class="btn" data-tp="edit" data-id="${esc(t.id)}">${icon('edit')} Editar y aplicar</button>
          <button type="button" class="btn" data-tp="keep" data-id="${esc(t.id)}">Mantener</button></div>`;
    }
    $('testp-card').addEventListener('click', e => {
      const b = e.target.closest('[data-tp]');
      if (!b) return;
      e.preventDefault();
      const a = b.dataset.tp, id = b.dataset.id;
      if (a === 'file') { $('act-file').click(); return; }
      if (a === 'keep') { keepTestProposal(id); save(); rerender(); showToast('Zonas sin cambios'); return; }
      if (a === 'edit') {
        const ed = $('tp-edit');
        if (ed.hidden) { ed.hidden = false; b.innerHTML = `${icon('check')} Aplicar con estos valores`; $('tp-lthr').focus(); return; }
        const lthr = Number($('tp-lthr').value), pace = parsePz($('tp-pace').value);
        const n = applyTestProposal(id, { lthr: lthr || null, ltPace: pace || null });
        if (n == null) return;
        save(); rerender(); showToast(`Zonas actualizadas con tus valores · ${n} ${n === 1 ? 'entreno ajustado' : 'entrenos ajustados'} desde mañana`);
        return;
      }
      if (a === 'apply') {
        const n = applyTestProposal(id);
        if (n == null) return;
        save(); rerender(); showToast(`Zonas actualizadas · ${n} ${n === 1 ? 'entreno ajustado' : 'entrenos ajustados'} desde mañana`);
      }
    });
    $('reconcile-card').addEventListener('click', e => { if (e.target.closest('[data-rc=ok]')) { D.seen.reconcileSeen = D.lastReconcileLog && D.lastReconcileLog.at; save(); rerender(); } });

