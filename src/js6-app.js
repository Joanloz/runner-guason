
    /* ================= Navegación ================= */
    const VIEWS = { plan: 'v-plan', calendario: 'v-cal', progreso: 'v-prog', disenar: 'v-design', biblioteca: 'v-lib', admin: 'v-admin' };
    const TAB_OF = { disenar: 'biblioteca' }; // el diseñador está dentro de «Planes»
    const routeArg = () => decodeURIComponent(location.hash.slice(1).split('/')[1] || '');
    function currentView() {
      const h = location.hash.slice(1).split('/')[0];
      if (h === 'admin' && !isAdmin()) return 'plan';
      return VIEWS[h] ? h : 'plan';
    }
    function withOpenState(root, fn) {
      const open = new Map([...root.querySelectorAll('details[data-sid]')].map(d => [d.dataset.sid, d.open]));
      const weeks = [...root.querySelectorAll('details.week')].map(d => d.open);
      fn();
      root.querySelectorAll('details[data-sid]').forEach(d => { if (open.has(d.dataset.sid)) d.open = open.get(d.dataset.sid); });
      const w = root.querySelectorAll('details.week');
      if (w.length === weeks.length) w.forEach((d, i) => { d.open = weeks[i]; });
    }
    function renderView(view) {
      if (view === 'plan') withOpenState($('v-plan'), renderPlan);
      else if (view === 'calendario') withOpenState($('v-cal'), renderCalendar);
      else if (view === 'progreso') renderProgress();
      else if (view === 'biblioteca') renderLibrary();
      else if (view === 'disenar') openDesigner(routeArg() || null);
    }
    function rerender() {
      $('chat-fab').hidden = !(D && D.profile.onboarded);
      if (D && D.profile.onboarded) { renderView(currentView()); heatRefresh(); }
    }
    function route() {
      const ready = D && D.profile.onboarded;
      const view = currentView();
      Object.entries(VIEWS).forEach(([k, id]) => { $(id).hidden = !ready || k !== view; });
      document.querySelectorAll('.seg [data-route]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.route === view)));
      document.querySelectorAll('[data-route]').forEach(b => {
        const on = b.closest('.seg') ? b.dataset.route === view : b.dataset.route === (TAB_OF[view] || view);
        b.classList.toggle('active', on);
        if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      });
      if (!ready) return;
      renderView(view);
      if (view === 'admin') loadAdmin();
    }
    function applyRole() {
      if (!AUTH) return;
      const admin = isAdmin();
      document.querySelectorAll('[data-admin]').forEach(el => { el.hidden = !admin; });
      document.documentElement.style.setProperty('--tabs', admin ? 5 : 4);
      $('brand-sub').textContent = `Coach Pro · ${AUTH.user.name}`;
      $('avatar-btn').textContent = AUTH.user.name.charAt(0).toUpperCase();
      $('um-name').textContent = AUTH.user.name;
      $('um-role').textContent = `@${AUTH.user.username} · ${admin ? 'Administrador' : 'Corredor'}`;
    }
    function closeUserMenu() { $('user-menu').hidden = true; $('avatar-btn').setAttribute('aria-expanded', 'false'); }

    /* ================= Acceso ================= */
    let inviteFromLink = null;
    function showAuth(mode = 'login', msg = '', info = false) {
      $('boot').hidden = true; $('shell').hidden = true; $('auth').hidden = false;
      document.querySelectorAll('dialog[open]').forEach(d => d.close());
      $('login-form').hidden = mode !== 'login';
      $('register-form').hidden = mode !== 'register';
      const box = mode === 'login' ? $('login-error') : $('register-error');
      box.classList.toggle('info', info);
      box.hidden = !msg; box.querySelector('span').textContent = msg;
      if (!configured()) {
        $('login-error').hidden = false; $('login-error').classList.add('info');
        $('login-error').querySelector('span').textContent = 'Falta conectar el servidor (Supabase): la app aún no puede iniciar sesión.';
      }
      if (mode === 'register' && inviteFromLink) { $('reg-code').value = inviteFromLink; checkInvite(); }
    }
    function authFail(form, boxId, msg) {
      const box = $(boxId);
      box.classList.remove('info'); box.hidden = false; box.querySelector('span').textContent = msg;
      form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
    }
    function busy(btn, on, label) {
      btn.disabled = on;
      btn.innerHTML = on ? `<span class="spinner"></span> ${esc(label)}` : esc(btn.dataset.label || btn.textContent);
    }
    const normUser = s => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '');
    async function submitLogin(e) {
      e.preventDefault();
      const u = $('login-user').value, p = $('login-pass').value;
      if (!u.trim() || !p) return authFail($('login-form'), 'login-error', 'Escribe tu usuario y tu contraseña.');
      const btn = $('login-submit'); btn.dataset.label = 'Entrar';
      busy(btn, true, 'Comprobando…');
      try {
        const remember = $('login-remember').checked;
        const r = await rpc('auth_login', { p_username: u, p_password: p, p_remember: remember, p_ua: UA() });
        if (!r.ok) {
          $('login-pass').value = '';
          return authFail($('login-form'), 'login-error', r.error === 'locked' ? `Demasiados intentos. Espera ${Math.ceil((r.retry_in || 300) / 60)} min y vuelve a probar.`
            : r.error === 'disabled' ? 'Tu cuenta está desactivada. Habla con el administrador.' : 'Usuario o contraseña incorrectos.');
        }
        AUTH = { token: r.token, user: r.user, exp: r.expires_at, remember };
        writeAuth(AUTH);
        $('login-pass').value = '';
        startApp();
      } catch (ex) {
        authFail($('login-form'), 'login-error', ex.code === 'not_configured' ? 'Falta conectar el servidor (Supabase).' : ex.offline ? 'Sin conexión. Revisa tu red e inténtalo de nuevo.' : 'El servidor no responde. Inténtalo en un momento.');
      } finally { busy(btn, false); }
    }
    async function checkInvite() {
      const code = $('reg-code').value.trim();
      const info = $('register-info');
      if (code.replace(/-/g, '').length < 12) { info.hidden = true; return; }
      try {
        const r = await rpc('invite_check', { p_code: code });
        info.hidden = false;
        info.classList.toggle('info', r.valid);
        info.querySelector('span').textContent = r.valid
          ? `Invitación válida${r.note ? ` · ${r.note}` : ''} · caduca ${fmtDateTime(r.expires_at)}`
          : r.error === 'expired' ? 'Esta invitación ha caducado. Pide una nueva.' : r.error === 'used' ? 'Esta invitación ya se ha usado.' : 'Código no válido.';
      } catch (e) { info.hidden = true; }
    }
    const REG_ERR = { invite: 'La invitación no es válida, ha caducado o ya se usó.', taken: 'Ese usuario ya existe: elige otro.',
      username: 'Usuario no válido: 3–30 letras, números, «.», «-» o «_».', name: 'Escribe tu nombre.', weak_password: 'La contraseña debe tener entre 8 y 72 caracteres.' };
    async function submitRegister(e) {
      e.preventDefault();
      const f = $('register-form');
      const code = $('reg-code').value.trim(), name = $('reg-name').value.trim(), user = normUser($('reg-user').value), p = $('reg-pass').value, p2 = $('reg-pass2').value;
      if (code.replace(/-/g, '').length < 12) return authFail(f, 'register-error', 'Escribe el código de invitación completo.');
      if (!name) return authFail(f, 'register-error', REG_ERR.name);
      if (!/^[a-z0-9._-]{3,30}$/.test(user)) return authFail(f, 'register-error', REG_ERR.username);
      if (p.length < 8) return authFail(f, 'register-error', REG_ERR.weak_password);
      if (p !== p2) return authFail(f, 'register-error', 'Las contraseñas no coinciden.');
      const btn = $('register-submit'); btn.dataset.label = 'Crear cuenta y entrar';
      busy(btn, true, 'Creando cuenta…');
      try {
        const r = await rpc('auth_register', { p_code: code, p_username: user, p_name: name, p_password: p, p_ua: UA() });
        if (!r.ok) return authFail(f, 'register-error', REG_ERR[r.error] || 'No se pudo crear la cuenta.');
        AUTH = { token: r.token, user: r.user, exp: r.expires_at, remember: true };
        writeAuth(AUTH);
        inviteFromLink = null;
        history.replaceState(null, '', location.pathname + '#plan');
        startApp();
      } catch (ex) {
        authFail(f, 'register-error', ex.offline ? 'Sin conexión. Revisa tu red.' : 'El servidor no responde. Inténtalo en un momento.');
      } finally { busy(btn, false); }
    }
    function handleExpired() {
      const had = Boolean(AUTH);
      AUTH = null; D = null;
      clearAuth();
      if (had) showAuth('login', 'Tu sesión ha caducado o se ha cerrado. Vuelve a entrar.', true);
    }
    async function logout() {
      closeUserMenu();
      if (SYNC.dirty && !await confirmDialog('¿Cerrar sesión?', 'Hay cambios que aún no se han subido al servidor (sin conexión). Si cierras sesión ahora, se perderán en este dispositivo.', 'Cerrar igualmente')) return;
      const a = AUTH;
      try { await flushEvents(); } catch (e) { /* da igual */ }
      rpc('auth_logout', { p_token: a.token }).catch(() => {});
      try { localStorage.removeItem(`${LS('cache')}:${a.user.id}`); localStorage.removeItem(`${LS('evq')}:${a.user.id}`); } catch (e) { /* nada */ }
      AUTH = null; D = null; Object.assign(SYNC, { version: 0, dirty: false, inflight: false, lastOk: null, offline: false });
      clearAuth();
      history.replaceState(null, '', location.pathname);
      showAuth('login');
    }

    /* ================= Arranque ================= */
    function legacyData() {
      if (CONFIG.tag) return null; // los datos antiguos del dispositivo son de producción
      const keys = [`guason-trail-v1:${AUTH.user.username}`, 'guason-trail-v1'];
      for (const k of keys) {
        try {
          const raw = JSON.parse(localStorage.getItem(k));
          if (raw && typeof raw === 'object') { localStorage.removeItem(k); return fromLegacy(raw); }
        } catch (e) { /* nada */ }
      }
      return null;
    }
    function showShell() { $('auth').hidden = true; $('boot').hidden = true; $('shell').hidden = false; }
    async function startApp() {
      $('auth').hidden = true; $('shell').hidden = true; $('boot').hidden = false;
      $('boot').innerHTML = '<span class="spinner light"></span><span>Cargando tus datos…</span>';
      applyRole();
      Object.assign(SYNC, { version: 0, dirty: false, inflight: false, lastOk: null, offline: false });
      D = null;
      const cache = readCache();
      // Caché escrita por una versión anterior de la app: le faltan campos nuevos,
      // así que siempre se mezcla con lo del servidor en lugar de subirla tal cual.
      const cacheOld = Boolean(cache && cache.data && !(Number(cache.data.v) >= DATA_V));
      if (cache && cache.data) {
        D = normalizeData(cache.data);
        Object.assign(SYNC, { version: cache.version || 0, dirty: Boolean(cache.dirty), lastOk: cache.lastOk || null });
      }
      let remote;
      try {
        const me = await rpc('auth_me', { p_token: AUTH.token });
        AUTH.user = me.user; writeAuth(AUTH); applyRole();
        remote = await rpc('state_get', { p_token: AUTH.token });
      } catch (e) {
        if (e.code === 'unauthorized' || !AUTH) return;
        SYNC.offline = e.offline;
      }
      if (remote && remote.data) {
        const rd = normalizeData(remote.data);
        if (!D || remote.version !== SYNC.version || cacheOld) D = D && SYNC.dirty ? mergeData(D, rd, cacheOld) : rd;
        SYNC.version = remote.version;
        if (!SYNC.dirty) SYNC.lastOk = new Date().toISOString();
      } else if (remote) {
        if (!D) D = legacyData() || defaultData();
        SYNC.version = 0; SYNC.dirty = true;
      }
      if (!D) {
        $('boot').innerHTML = `<span>${icon('wifi-off')}</span><span>Sin conexión. Conéctate para cargar tus datos la primera vez.</span><button type="button" class="btn" id="boot-retry">Reintentar</button>`;
        $('boot-retry').onclick = startApp;
        return;
      }
      if (ensureMonths() || SYNC.dirty) save(); else writeCache();
      showShell();
      route();
      renderSync();
      const openKey = `${LS('open')}:${AUTH.user.id}`;
      if (Date.now() - Number(localStorage.getItem(openKey) || 0) > 30 * 60e3) { localStorage.setItem(openKey, String(Date.now())); logEvent('open', {}); }
      flushEvents();
      stravaAfterStart();
      if (/^#importar/.test(location.hash)) {
        history.replaceState(null, '', location.pathname + '#progreso'); route();
        takeSharedFiles().then(f => { if (f.length) openImport(f); else showToast('No ha llegado ningún archivo'); }).catch(() => showToast('No se pudo leer el archivo compartido'));
      }
      if (!D.profile.onboarded) openProfile();
      else if (D.seen.pendingSummary && !D.seen[`ok:${D.seen.pendingSummary}`] && D.months[D.seen.pendingSummary]) openSummary(D.seen.pendingSummary);
    }

    // Al volver a la app: nuevo día, datos de otros dispositivos, cola de eventos.
    let lastDay = todayKey();
    document.addEventListener('visibilitychange', async () => {
      if (!AUTH || !D) return;
      if (document.visibilityState === 'hidden') { flushEvents(); if (SYNC.dirty) { clearTimeout(SYNC.timer); push(); } return; }
      let changed = false;
      if (todayKey() !== lastDay) { lastDay = todayKey(); if (ensureMonths()) { save(); changed = true; } }
      if (await pull()) { if (ensureMonths()) save(); changed = true; }
      rerender();
      flushEvents();
      if (D.seen.pendingSummary && !D.seen[`ok:${D.seen.pendingSummary}`] && D.months[D.seen.pendingSummary] && !document.querySelector('dialog[open]')) openSummary(D.seen.pendingSummary);
    });

    /* ================= Eventos ================= */
    document.addEventListener('click', e => {
      const act = e.target.closest('[data-act]');
      const holder = act && act.closest('[data-sid]');
      if (act && holder) {
        e.preventDefault();
        const id = holder.dataset.sid, a = act.dataset.act;
        if (a === 'done') toggleDone(id);
        else if (a === 'feel') setFeel(id, Number(act.dataset.v));
        else if (a === 'move') openMove(id);
        else if (a === 'log-save') saveLog(id, holder);
        else if (a === 'flat') toggleFlat(id);
        else if (a === 'pin') togglePin(id);
        else if (a === 'tech') openTech(act.dataset.ex, act.dataset.dose);
        else if (a === 'open') {
          const el = document.querySelector(`#weeks details[data-sid="${CSS.escape(id)}"]`);
          if (el) { el.open = true; const w = el.closest('details.week'); if (w) w.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        }
        return;
      }
      if (!e.target.closest('#user-menu') && !e.target.closest('#avatar-btn')) closeUserMenu();
      const r = e.target.closest('[data-route]');
      if (r) {
        closeUserMenu();
        if (currentView() === r.dataset.route) window.scrollTo({ top: 0, behavior: 'smooth' }); else location.hash = '#' + r.dataset.route;
        return;
      }
      const o = e.target.closest('[data-open]');
      if (o) {
        closeUserMenu();
        const what = o.dataset.open;
        if (what === 'profile') openProfile();
        else if (what === 'import') $('act-file').click();
        else if (what === 'password') { ['pw-old', 'pw-new', 'pw-new2'].forEach(id => { $(id).value = ''; }); $('pw-error').hidden = true; $('password-dialog').showModal(); }
        else if (what === 'backup') $('backup-dialog').showModal();
        return;
      }
      const sum = e.target.closest('[data-summary]');
      if (sum) { openSummary(sum.dataset.summary); return; }
      const auth = e.target.closest('[data-auth]');
      if (auth) { showAuth(auth.dataset.auth); return; }
      const eye = e.target.closest('[data-eye]');
      if (eye) {
        const inp = $(eye.dataset.eye), show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        eye.setAttribute('aria-pressed', String(show));
        eye.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
        eye.innerHTML = icon(show ? 'eye-off' : 'eye');
      }
    });

    $('avatar-btn').addEventListener('click', e => {
      e.stopPropagation();
      const open = $('user-menu').hidden;
      $('user-menu').hidden = !open;
      $('avatar-btn').setAttribute('aria-expanded', String(open));
      if (open) renderSync();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeUserMenu(); });
    $('logout-btn').addEventListener('click', logout);
    window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });

    // Diálogos: cerrar con la X, «Entendido» o tocando fuera.
    document.querySelectorAll('dialog.sheet').forEach(d => d.addEventListener('click', e => {
      if (e.target.closest('[data-close]') || e.target === d) {
        if (d.id === 'profile-dialog' && !D.profile.onboarded) return;
        d.close();
      }
    }));
    $('profile-dialog').addEventListener('cancel', e => { if (D && !D.profile.onboarded) e.preventDefault(); });

    // Acceso
    $('login-form').addEventListener('submit', submitLogin);
    $('register-form').addEventListener('submit', submitRegister);
    $('reg-code').addEventListener('input', () => { clearTimeout(checkInvite.t); checkInvite.t = setTimeout(checkInvite, 400); });

    // Perfil
    $('profile-form').addEventListener('submit', submitProfile);
    document.querySelectorAll('input[name="module"]').forEach(r => r.addEventListener('change', showModuleFields));
    document.querySelectorAll('input[name="zoneMethod"]').forEach(r => r.addEventListener('change', showHrzFields));
    $('hrz-on').addEventListener('change', showHrzFields);
    ['lthr-input', 'ltpace-input', 'hrmax-input'].forEach(id => $(id).addEventListener('input', () => { if (!$('hrz-on').checked) zedFromStd(); }));
    PR_INPUTS.forEach(id => $(id).addEventListener('change', () => { if (!$('hrz-on').checked) zedFromStd(); }));
    $('zed').addEventListener('input', zedInput);
    document.querySelectorAll('[data-zv]').forEach(b => b.addEventListener('click', () => { zoneView = b.dataset.zv; renderZones(); }));
    $('brief-races').addEventListener('click', e => { const b = e.target.closest('[data-brief]'); if (b) { briefSel = b.dataset.brief; renderBrief(); } });
    document.querySelectorAll('input[name="category"]').forEach(r => r.addEventListener('change', () => { [$('trail-dist').value, $('trail-elev').value] = CATS[r.value].def; }));
    $('trail-dist').addEventListener('input', () => { const d = Number($('trail-dist').value); if (d >= 10) setRadio('category', categoryForDist(d)); });
    // Marcas: aviso si el formato es erróneo, sin tocar lo escrito.
    [...PR_INPUTS, 'mk-time'].forEach(id => {
      $(id).addEventListener('blur', () => setError($(id), `err-${id}`, timeError($(id).value)));
      $(id).addEventListener('input', () => { if ($(id).getAttribute('aria-invalid') === 'true') setError($(id), `err-${id}`, timeError($(id).value)); });
    });

    // Plan
    $('btn-sleep-ok').addEventListener('click', () => setSleep(false));
    $('btn-sleep-bad').addEventListener('click', () => setSleep(true));
    function setSleep(bad) {
      const T = todayKey();
      D.sleep = D.sleep.date === T && D.sleep.bad === bad ? { date: null, bad: false } : { date: T, bad };
      save(); rerender();
    }
    $('month-why').addEventListener('click', () => openSummary(monthOf(todayKey())));
    $('next-banner').addEventListener('click', () => openSummary(nextMonth(monthOf(todayKey()))));

    // Calendario
    $('cal-prev').addEventListener('click', () => { calView = prevMonth(calView); calSel = null; renderCalendar(); });
    $('cal-next').addEventListener('click', () => { calView = nextMonth(calView); calSel = null; renderCalendar(); });
    $('cal-years').addEventListener('click', e => { const b = e.target.closest('[data-year]'); if (b) { calView = `${b.dataset.year}-${calView.slice(5)}`; calSel = null; renderCalendar(); } });
    $('cal-grid').addEventListener('click', e => { const b = e.target.closest('[data-day]'); if (b) { calSel = b.dataset.day; withOpenState($('v-cal'), renderCalendar); } });
    $('move-grid').addEventListener('click', e => { const b = e.target.closest('[data-move-to]'); if (b && !b.disabled) moveSession(movingId, b.dataset.moveTo); });

    // Progreso
    $('mark-add').addEventListener('click', openMark);
    $('mark-form').addEventListener('submit', submitMark);
    $('tbl-marks').addEventListener('click', e => { const b = e.target.closest('[data-mark-del]'); if (b) deleteMark(b.dataset.markDel); });
    ['pointermove', 'pointerdown', 'focusin'].forEach(t => $('chart-comp').addEventListener(t, chartTip));
    $('chart-comp').addEventListener('pointerleave', () => { const t = $('chart-comp').querySelector('.tip'); if (t) t.hidden = true; });
    let resizeT = null;
    window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { if (D && currentView() === 'progreso') renderProgress(); }, 200); });

    // Biblioteca
    const newDesign = () => { if (dz && !dz.id) dz.dirty = false; location.hash = '#disenar'; };
    $('lib-list').addEventListener('click', e => { const c = e.target.closest('.lib-card'); if (c) openPlan(c.dataset.id); });
    $('lib-empty').addEventListener('click', e => { if (e.target.closest('[data-empty-new]')) newDesign(); });
    $('lib-new').addEventListener('click', newDesign);
    $('lib-search').addEventListener('input', e => { libQuery = e.target.value; renderLibrary(); });
    document.querySelectorAll('.sort .chip[data-sort]').forEach(c => c.addEventListener('click', () => { libSort = c.dataset.sort; renderLibrary(); }));
    document.querySelectorAll('.sort .chip[data-show]').forEach(c => c.addEventListener('click', () => { libShow = c.dataset.show; renderLibrary(); }));
    $('pd-apply').addEventListener('click', () => openStart(openPlanId));
    $('pd-edit').addEventListener('click', () => { $('plan-dialog').close(); location.hash = `#disenar/${encodeURIComponent(openPlanId)}`; });
    $('pd-dup').addEventListener('click', () => duplicatePlan(openPlanId));
    $('pd-arch').addEventListener('click', () => toggleArchive(openPlanId));
    $('pd-del').addEventListener('click', () => deletePlan(openPlanId));
    $('start-form').addEventListener('submit', submitStart);

    // Diseñador
    $('dz-form').addEventListener('input', e => {
      if (!dz) return;
      dz.dirty = true;
      const t = e.target;
      if (t.name === 'dz-module') dz.layout = LAYOUTS[t.value][clamp(layoutDays(dz.layout), 3, 7)].slice();
      else if (t.name === 'dz-days') dz.layout = LAYOUTS[radio('dz-module') || 'trail'][Number(t.value)].slice();
      else if (t.dataset.wd) dz.layout[Number(t.dataset.wd)] = t.value;
      else if (t.id === 'dz-name' || t.id === 'dz-notes') { $(`${t.id}-count`).textContent = `${t.value.length}/${t.maxLength}`; return; }
      renderDesigner();
      if (t.dataset.wd) $(t.id).focus();
    });
    $('dz-form').addEventListener('submit', e => { e.preventDefault(); saveDesigner(false); });
    $('dz-start').addEventListener('click', () => saveDesigner(true));
    $('dz-cancel').addEventListener('click', () => { if (dz) dz.dirty = false; location.hash = '#biblioteca'; });

    // Plan en curso
    $('run-card').addEventListener('click', e => {
      const b = e.target.closest('[data-run]');
      if (!b) return;
      if (b.dataset.run === 'pause') doPause();
      else if (b.dataset.run === 'race-add') openRace(null);
      else if (b.dataset.run === 'notice-ok') { delete D.seen.notice; save(); rerender(); }
      else if (b.dataset.run === 'resume') doResume();
      else if (b.dataset.run === 'finish') doFinish();
      else if (b.dataset.run === 'edit') location.hash = `#disenar/${encodeURIComponent(D.run.planId)}`;
    });
    $('run-card').addEventListener('click', e => { const b = e.target.closest('[data-race]'); if (b && !b.disabled) openRace(b.dataset.race); });
    $('full-plan').addEventListener('click', e => {
      const b = e.target.closest('[data-goweek]');
      if (!b) return;
      calView = monthOf(b.dataset.goweek); calSel = b.dataset.goweek;
      location.hash = '#calendario';
    });
    $('pause-form').addEventListener('submit', submitPause);
    $('race-form').addEventListener('submit', submitRace);
    $('rc-date').addEventListener('input', raceWarn);
    $('rc-gpx').addEventListener('change', e => readRaceGpx(e.target.files[0]));
    $('rc-gpx-clear').addEventListener('click', () => { raceProf = null; $('rc-gpx').value = ''; rcProfInfo(); });
    $('dz-free').addEventListener('change', dzFree);
    $('rc-del').addEventListener('click', removeRace);

    // Actividades del reloj
    $('act-add').addEventListener('click', () => $('act-file').click());
    $('act-file').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) openImport(f); });
    $('strava-box').addEventListener('click', e => {
      const b = e.target.closest('[data-strava]');
      if (!b) return;
      ({ connect: stravaConnect, sync: () => syncStrava(true), disconnect: stravaDisconnect })[b.dataset.strava]();
    });
    $('act-list').addEventListener('click', e => { const b = e.target.closest('[data-act-del]'); if (b) deleteActivity(b.dataset.actDel); });
    $('import-form').addEventListener('submit', submitImport);

    // Copia de seguridad y contraseña
    $('bk-export').addEventListener('click', exportBackup);
    $('bk-import-btn').addEventListener('click', () => $('bk-import').click());
    $('bk-import').addEventListener('change', e => { const f = e.target.files[0]; if (f) importBackup(f); e.target.value = ''; });
    $('password-form').addEventListener('submit', submitPassword);

    // Administración
    document.querySelectorAll('[data-adm]').forEach(b => b.addEventListener('click', () => setAdmTab(b.dataset.adm)));
    $('adm-refresh').addEventListener('click', loadAdmin);
    $('adm-user-new').addEventListener('click', () => openUserForm(null));
    $('adm-user-list').addEventListener('click', e => { const c = e.target.closest('[data-uid]'); if (c) openUserDetail(c.dataset.uid); });
    $('ud-edit').addEventListener('click', () => openUserForm(ADM.users.find(u => u.id === ADM.detailId)));
    $('ud-logout').addEventListener('click', () => logoutUser(ADM.detailId));
    $('ud-del').addEventListener('click', () => deleteUser(ADM.detailId));
    $('user-form').addEventListener('submit', submitUserForm);
    $('uf-gen').addEventListener('click', () => { $('uf-pass').value = genPassword(); });
    $('adm-kinds').addEventListener('click', e => {
      const b = e.target.closest('[data-kind]');
      if (!b) return;
      ADM.evKind = b.dataset.kind;
      $('adm-kinds').querySelectorAll('[data-kind]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      loadEvents(true);
    });
    $('adm-ev-user').addEventListener('change', e => { ADM.evUser = e.target.value; loadEvents(true); });
    $('adm-ev-more').addEventListener('click', () => loadEvents(false));
    $('inv-form').addEventListener('submit', submitInvite);
    $('inv-list').addEventListener('click', e => { const b = e.target.closest('[data-inv-revoke]'); if (b) revokeInvite(b.dataset.invRevoke); });
    $('ic-copy').addEventListener('click', copyInvite);
    $('ic-share').addEventListener('click', shareInvite);

    /* ================= Inicio ================= */
    if (CONFIG.tag) {
      document.documentElement.classList.add('env-test');
      document.title = `PRUEBAS · ${document.title}`;
      const tag = document.createElement('div');
      tag.className = 'env-tag'; tag.textContent = 'Versión de pruebas';
      document.body.prepend(tag);
    }
    (function boot() {
      captureStravaReturn();
      const m = location.hash.match(/^#invitacion=([A-Za-z0-9-]+)/);
      if (m) inviteFromLink = decodeURIComponent(m[1]).toUpperCase();
      AUTH = readAuth();
      if (!AUTH) {
        clearAuth();
        showAuth(inviteFromLink ? 'register' : 'login');
        return;
      }
      if (inviteFromLink) {
        history.replaceState(null, '', location.pathname + '#plan');
        setTimeout(() => showToast('Ya tienes la sesión iniciada: cierra sesión para usar la invitación.'), 800);
        inviteFromLink = null;
      }
      startApp();
    })();

    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
    }
  </script>
</body>
</html>
