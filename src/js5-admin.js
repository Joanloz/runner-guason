
    /* ================= Administración ================= */
    const ADM = { tab: 'users', users: [], invites: [], events: [], evKind: '', evUser: '', evMore: false, detailId: null, editing: null };
    const EVENTS = {
      login: ['Inicio de sesión', 'access', 'check'], logout: ['Cierre de sesión', 'access', 'logout'], register: ['Alta con invitación', 'access', 'ticket'],
      login_fail: ['Acceso fallido', 'fail', 'alert'], register_fail: ['Registro fallido', 'fail', 'alert'],
      open: ['Abrió la app', 'usage', 'run'], session_done: ['Sesión realizada', 'usage', 'check'], session_undone: ['Desmarcó una sesión', 'usage', 'x'],
      session_feel: ['Registró sensación', 'usage', 'heart'], session_move: ['Movió una sesión', 'usage', 'swap'], session_swap: ['Intercambió sesiones', 'usage', 'swap'],
      month_new: ['Mes generado', 'usage', 'calendar'], month_close: ['Mes evaluado', 'usage', 'chart'], profile_save: ['Guardó su perfil', 'usage', 'user'],
      mark_add: ['Nueva marca', 'usage', 'timer'], backup_export: ['Descargó copia', 'usage', 'download'], backup_import: ['Restauró copia', 'usage', 'upload'],
      plan_save: ['Guardó planificación', 'usage', 'book'], plan_delete: ['Borró planificación', 'usage', 'trash'], plan_apply: ['Cambió de objetivo', 'usage', 'target'],
      plan_redo: ['Rehízo entrenos pendientes', 'usage', 'refresh'], plan_start: ['Empezó un plan', 'usage', 'play'],
      plan_pause: ['Pausó el plan', 'usage', 'pause'], plan_resume: ['Retomó el plan', 'usage', 'play'], plan_finish: ['Finalizó el plan', 'usage', 'stop'],
      activity_import: ['Importó actividades del reloj', 'usage', 'activity'], activity_delete: ['Quitó una actividad', 'usage', 'trash'], strava_sync: ['Sincronizó Strava', 'usage', 'refresh'], plan_leg: ['Cerró un tramo tras una carrera', 'usage', 'flag'], race_save: ['Guardó una carrera', 'usage', 'flag'], race_delete: ['Quitó una carrera', 'usage', 'trash'], strava_link: ['Conectó Strava', 'usage', 'activity'], strava_unlink: ['Desconectó Strava', 'usage', 'x'], password_change: ['Cambió su contraseña', 'access', 'key'],
      admin_user_create: ['Creó un usuario', 'admin', 'plus'], admin_user_update: ['Editó un usuario', 'admin', 'edit'], admin_user_delete: ['Borró un usuario', 'admin', 'trash'],
      admin_user_logout: ['Cerró sesiones de un usuario', 'admin', 'logout'], admin_invite_create: ['Creó una invitación', 'admin', 'ticket'], admin_invite_revoke: ['Anuló una invitación', 'admin', 'x']
    };
    const FAIL_REASON = { unknown_user: 'usuario inexistente', password: 'contraseña incorrecta', locked: 'cuenta bloqueada 5 min', disabled: 'cuenta desactivada', invite: 'invitación no válida' };
    function uaShort(ua) {
      if (!ua) return '';
      const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
      const br = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '';
      return [os, br].filter(Boolean).join(' · ') || 'Navegador';
    }
    function evDetail(e) {
      const d = e.detail || {};
      if (d.reason) return FAIL_REASON[d.reason] || d.reason;
      if (d.target) return `@${d.target}${d.role ? ` · ${d.role === 'admin' ? 'admin' : 'corredor'}` : ''}${d.active === false ? ' · desactivado' : ''}${d.password ? ' · nueva contraseña' : ''}`;
      if (e.type === 'session_feel' && d.feel) return `${FEEL[d.feel]}${d.late ? ' · tardío' : ''}`;
      if (e.type === 'session_done') return `${d.date ? fmtDate(d.date) : ''}${d.late ? ' · registro tardío' : ''}`;
      if (e.type === 'session_move' || e.type === 'session_swap') return d.from && d.to ? `${fmtDayShort(d.from)} → ${fmtDayShort(d.to)}` : '';
      if (e.type === 'month_close') return `${d.month ? fmtMonth(d.month) : ''} · ${d.compliance ?? '—'} % · ${PHASES[d.decision] ? PHASES[d.decision].name : ''}`;
      if (e.type === 'month_new') return `${d.month ? fmtMonth(d.month) : ''} · ${PHASES[d.phase] ? PHASES[d.phase].name : ''}`;
      if (e.type === 'mark_add') return `${MARKS[d.key] ? MARKS[d.key].name : ''} ${d.time || ''}`;
      if (d.hint) return `código ····-${d.hint}${d.note ? ` · ${d.note}` : ''}`;
      if (d.name) return d.name;
      return '';
    }
    function admError(e) {
      if (e.code === 'forbidden') { showToast('Tu usuario ya no es administrador'); AUTH.user.role = 'runner'; writeAuth(AUTH); applyRole(); location.hash = '#plan'; return; }
      showToast(e.offline ? 'Sin conexión' : 'Error del servidor');
    }

    async function loadAdmin() {
      if (!isAdmin()) return;
      $('adm-sub').textContent = 'Cargando…';
      try {
        const [users, invites] = await Promise.all([rpc('admin_users', { p_token: AUTH.token }), rpc('admin_invites', { p_token: AUTH.token })]);
        ADM.users = users || []; ADM.invites = invites || [];
        $('adm-sub').textContent = `${ADM.users.length} usuarios · ${ADM.invites.filter(invAlive).length} invitaciones activas`;
        renderAdmUsers(); renderInvites();
        $('adm-ev-user').innerHTML = '<option value="">Todos los usuarios</option>' + ADM.users.map(u => `<option value="${esc(u.id)}"${u.id === ADM.evUser ? ' selected' : ''}>${esc(u.name)} (@${esc(u.username)})</option>`).join('');
        await loadEvents(true);
      } catch (e) { $('adm-sub').textContent = 'No se pudo cargar'; admError(e); }
    }
    function setAdmTab(t) {
      ADM.tab = t;
      document.querySelectorAll('[data-adm]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.adm === t)));
      $('adm-users').hidden = t !== 'users'; $('adm-activity').hidden = t !== 'activity'; $('adm-invites').hidden = t !== 'invites';
    }

    // ---- Usuarios ----
    function renderAdmUsers() {
      $('adm-user-list').innerHTML = ADM.users.map(u => {
        const c = u.summary && u.summary.current;
        const comp = c && c.compliance != null ? Math.round(c.compliance * 100) : null;
        const badges = [u.role === 'admin' ? '<span class="badge brand">Admin</span>' : '', !u.active ? '<span class="badge danger">Desactivado</span>' : '',
          u.locked ? '<span class="badge warn">Bloqueado</span>' : '', u.fails_30d >= 3 ? `<span class="badge warn">${u.fails_30d} fallos</span>` : ''].join('');
        return `<button type="button" class="u-card${u.active ? '' : ' off'}" data-uid="${esc(u.id)}">
          <span class="avatar">${esc(u.name.charAt(0).toUpperCase())}</span>
          <span class="u-main"><b>${esc(u.name)}</b> <span class="tiny">@${esc(u.username)}</span>
            <span class="badges" style="margin:4px 0 2px">${badges}</span>
            <span class="tiny" style="display:block">Último acceso ${esc(ago(u.last_seen_at || u.last_login_at))} · ${u.logins_30d} accesos en 30 días</span></span>
          <span class="u-comp"><b>${comp == null ? '—' : comp + ' %'}</b><span>este mes</span><span class="meter" style="display:block"><b style="width:${comp || 0}%"></b></span></span>
        </button>`;
      }).join('') || '<div class="empty"><h3>Sin usuarios</h3></div>';
    }
    async function openUserDetail(id) {
      const u = ADM.users.find(x => x.id === id);
      if (!u) return;
      ADM.detailId = id;
      $('ud-name').textContent = u.name;
      $('ud-sub').textContent = `@${u.username} · ${u.role === 'admin' ? 'Administrador' : 'Corredor'}${u.active ? '' : ' · desactivado'}`;
      const s = u.summary || {};
      const months = (s.months || []).slice().reverse();
      $('ud-body').innerHTML = `
        <div class="mini-stats">
          <div class="stat"><b class="num">${esc(ago(u.last_seen_at || u.last_login_at))}</b><span>última actividad</span></div>
          <div class="stat"><b class="num">${u.logins_30d}</b><span>accesos en 30 días</span></div>
          <div class="stat"><b class="num">${u.sessions}</b><span>sesiones abiertas</span></div>
          <div class="stat"><b class="num">${u.fails_30d}</b><span>accesos fallidos (30 d)</span></div>
        </div>
        <p class="tiny muted" style="margin:0">Alta ${esc(fmtDate(dkey(new Date(u.created_at))))}${u.invited_by ? ` · invitado por ${esc(u.invited_by)}` : ''}${s.goal ? ` · ${esc(s.goal)}` : ''}${s.guide ? ` · guía por ${esc({ hr: 'FC', pace: 'ritmo', mixed: 'ritmo y FC' }[s.guide] || s.guide)}` : ''}${u.data_updated_at ? ` · datos guardados ${esc(ago(u.data_updated_at))}` : ''}</p>
        <p class="section-t">Cumplimiento por mes</p>
        ${months.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Mes</th><th>Fase</th><th class="r">Hechas</th><th class="r">Cumpl.</th><th class="r">Sens.</th></tr></thead><tbody>
          ${months.map(m => `<tr><td style="white-space:nowrap">${esc(fmtMonthYear(m.key))}</td><td>${esc(PHASES[m.phase] ? PHASES[m.phase].name : '')}</td><td class="r">${m.done}/${m.due}</td>
            <td class="r">${m.compliance == null ? '—' : pct(m.compliance)}</td><td class="r">${m.avgFeel == null ? '—' : dec1(m.avgFeel)}</td></tr>`).join('')}</tbody></table></div>`
          : '<p class="hint" style="margin:0">Todavía no ha generado ningún plan.</p>'}
        <p class="section-t">Actividad reciente</p>
        <div id="ud-events"><span class="spinner light"></span></div>`;
      $('ud-del').disabled = id === AUTH.user.id;
      if (!$('udetail-dialog').open) $('udetail-dialog').showModal();
      try {
        const evs = await rpc('admin_events', { p_token: AUTH.token, p_user: id, p_kind: null, p_before: null, p_limit: 40 });
        if (ADM.detailId === id) $('ud-events').innerHTML = eventList(evs, false) || '<p class="hint" style="margin:0">Sin actividad registrada.</p>';
      } catch (e) { $('ud-events').innerHTML = '<p class="hint">No se pudo cargar la actividad.</p>'; }
    }
    function genPassword() {
      const a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const b = new Uint32Array(12); crypto.getRandomValues(b);
      return Array.from(b, v => a[v % a.length]).join('');
    }
    function openUserForm(u) {
      ADM.editing = u ? u.id : null;
      $('uf-h').textContent = u ? `Editar a ${u.name}` : 'Nuevo usuario';
      $('uf-sub').textContent = u ? `@${u.username}` : 'Alta directa, sin invitación.';
      $('uf-name').value = u ? u.name : ''; $('uf-user').value = u ? u.username : '';
      setRadio('uf-role', u ? u.role : 'runner');
      $('uf-active').checked = u ? u.active : true;
      $('uf-pass').value = u ? '' : genPassword();
      $('uf-pass-label').textContent = u ? 'Nueva contraseña (opcional)' : 'Contraseña inicial';
      $('uf-pass').placeholder = u ? 'Déjala vacía para no cambiarla' : '';
      $('uf-pass-hint').textContent = u ? 'Si la cambias, se cerrarán sus sesiones abiertas.' : 'Apúntala y pásasela: no se vuelve a mostrar.';
      $('uf-error').hidden = true;
      $('uf-submit').textContent = u ? 'Guardar cambios' : 'Crear usuario';
      $('user-dialog').showModal();
    }
    const USER_ERR = { username: 'Usuario no válido: 3–30 letras, números, «.», «-» o «_».', name: 'Escribe un nombre.', taken: 'Ese usuario ya existe.',
      weak_password: 'La contraseña debe tener entre 8 y 72 caracteres.', last_admin: 'Tiene que quedar al menos un administrador activo.', self: 'No puedes borrarte a ti mismo.', not_found: 'El usuario ya no existe.' };
    async function submitUserForm(e) {
      e.preventDefault();
      const err = msg => { $('uf-error').hidden = !msg; $('uf-error').querySelector('span').textContent = msg || ''; };
      $('uf-submit').disabled = true;
      try {
        const r = await rpc('admin_user_save', { p_token: AUTH.token, p_id: ADM.editing, p_username: $('uf-user').value, p_name: $('uf-name').value,
          p_role: radio('uf-role') || 'runner', p_active: $('uf-active').checked, p_password: $('uf-pass').value || null });
        if (!r.ok) return err(USER_ERR[r.error] || 'No se pudo guardar.');
        const created = !ADM.editing;
        $('user-dialog').close();
        if ($('udetail-dialog').open) $('udetail-dialog').close();
        await loadAdmin();
        showToast(created ? 'Usuario creado' : 'Usuario actualizado');
      } catch (ex) { err(ex.offline ? 'Sin conexión.' : 'Error del servidor.'); admError(ex); }
      finally { $('uf-submit').disabled = false; }
    }
    async function deleteUser(id) {
      const u = ADM.users.find(x => x.id === id);
      if (!u) return;
      if (!await confirmDialog(`¿Borrar a ${u.name}?`, `Se borrarán su cuenta, sus sesiones y todos sus datos de entrenamiento. Su historial de accesos se conserva. No se puede deshacer.`, 'Borrar usuario')) return;
      try {
        const r = await rpc('admin_user_delete', { p_token: AUTH.token, p_id: id });
        if (!r.ok) { showToast(USER_ERR[r.error] || 'No se pudo borrar'); return; }
        $('udetail-dialog').close();
        await loadAdmin();
        showToast('Usuario borrado');
      } catch (e) { admError(e); }
    }
    async function logoutUser(id) {
      try {
        const r = await rpc('admin_user_logout', { p_token: AUTH.token, p_id: id });
        showToast(r.n ? `${r.n} sesión${r.n === 1 ? '' : 'es'} cerrada${r.n === 1 ? '' : 's'}` : 'No tenía sesiones abiertas');
        await loadAdmin();
        if ($('udetail-dialog').open) openUserDetail(id);
      } catch (e) { admError(e); }
    }

    // ---- Actividad ----
    function eventList(evs, showName = true) {
      let day = '', html = '';
      evs.forEach(e => {
        const k = dkey(new Date(e.created_at));
        if (k !== day) { day = k; html += `<div class="ev-day">${esc(k === todayKey() ? 'Hoy' : k === addDays(todayKey(), -1) ? 'Ayer' : fmtDay(k))}</div>`; }
        const [label, cls, ic] = EVENTS[e.type] || [e.type, 'usage', 'info'];
        const det = evDetail(e);
        const dev = [uaShort(e.user_agent), e.ip].filter(Boolean).join(' · ');
        html += `<div class="ev"><span class="ev-ico ${cls}">${icon(ic)}</span>
          <div class="ev-main">${showName ? `<b>${esc(e.name || e.username || 'Desconocido')}</b> · ` : ''}${esc(label)}
            ${det || dev ? `<div class="tiny">${esc([det, dev].filter(Boolean).join(' · '))}</div>` : ''}</div>
          <time datetime="${esc(e.created_at)}">${esc(fmtTime(e.created_at))}</time></div>`;
      });
      return html;
    }
    async function loadEvents(reset) {
      if (reset) { ADM.events = []; ADM.evMore = false; }
      const before = ADM.events.length ? ADM.events[ADM.events.length - 1].id : null;
      try {
        const evs = await rpc('admin_events', { p_token: AUTH.token, p_user: ADM.evUser || null, p_kind: ADM.evKind || null, p_before: before, p_limit: 60 });
        ADM.events = ADM.events.concat(evs || []);
        ADM.evMore = (evs || []).length === 60;
        $('adm-ev-list').innerHTML = eventList(ADM.events) || '<div class="empty"><h3>Sin eventos</h3><p>No hay actividad con este filtro.</p></div>';
        $('adm-ev-more').hidden = !ADM.evMore;
      } catch (e) { admError(e); }
    }

    // ---- Invitaciones ----
    const invAlive = i => !i.revoked && i.uses < i.max_uses && new Date(i.expires_at) > new Date();
    const inviteLink = code => `${location.origin}${location.pathname}#invitacion=${encodeURIComponent(code)}`;
    function renderInvites() {
      $('inv-list').innerHTML = ADM.invites.map(i => {
        const alive = invAlive(i);
        const state = i.revoked ? '<span class="badge danger">Anulada</span>' : i.uses >= i.max_uses ? '<span class="badge ok">Usada</span>'
          : new Date(i.expires_at) <= new Date() ? '<span class="badge">Caducada</span>' : '<span class="badge brand">Activa</span>';
        return `<div class="inv-card${alive ? '' : ' dead'}">
          <div class="inv-top"><div style="min-width:0"><div class="inv-code">····-····-${esc(i.code_hint)}</div>
            <div class="tiny muted">${esc(i.note || 'Sin nota')} · ${i.role === 'admin' ? 'administrador' : 'corredor'}</div></div>${state}</div>
          <p class="tiny muted" style="margin:8px 0 0">${i.uses}/${i.max_uses} usos · ${alive ? 'caduca' : 'caducaba'} ${esc(fmtDateTime(i.expires_at))} · creada por ${esc(i.created_by || '—')}${i.used_by && i.used_by.length ? ` · la usó: ${esc(i.used_by.join(', '))}` : ''}</p>
          ${alive ? `<button type="button" class="btn danger" data-inv-revoke="${esc(i.id)}" style="margin-top:10px;min-height:40px">${icon('x')} Anular</button>` : ''}
        </div>`;
      }).join('') || '<div class="empty"><h3>Sin invitaciones</h3><p>Crea una y compártela por WhatsApp o correo.</p></div>';
    }
    let lastInvite = null;
    async function submitInvite(e) {
      e.preventDefault();
      $('inv-submit').disabled = true;
      try {
        const note = $('inv-note').value.trim();
        const r = await rpc('admin_invite_create', { p_token: AUTH.token, p_note: note, p_role: radio('inv-role') || 'runner', p_max_uses: Number($('inv-uses').value), p_days: Number($('inv-days').value) });
        lastInvite = { code: r.code, note };
        $('ic-code').textContent = r.code;
        $('ic-link').textContent = inviteLink(r.code);
        $('ic-sub').textContent = `${note || 'Sin nota'} · ${$('inv-uses').selectedOptions[0].text} · caduca en ${$('inv-days').selectedOptions[0].text}`;
        $('ic-share').hidden = !navigator.share;
        $('inv-note').value = '';
        $('invite-dialog').showModal();
        await loadAdmin();
      } catch (ex) { admError(ex); }
      finally { $('inv-submit').disabled = false; }
    }
    async function copyInvite() {
      if (!lastInvite) return;
      const txt = inviteLink(lastInvite.code);
      try { await navigator.clipboard.writeText(txt); showToast('Enlace copiado'); }
      catch (e) {
        const r = document.createRange(); r.selectNodeContents($('ic-link'));
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
        showToast('Mantén pulsado el enlace para copiarlo');
      }
    }
    async function shareInvite() {
      if (!lastInvite || !navigator.share) return;
      try {
        await navigator.share({ title: 'De Trail Guasón', text: `Te invito a De Trail Guasón. Tu código: ${lastInvite.code}`, url: inviteLink(lastInvite.code) });
      } catch (e) { /* cancelado */ }
    }
    async function revokeInvite(id) {
      if (!await confirmDialog('¿Anular la invitación?', 'Nadie más podrá crear una cuenta con ese código.', 'Anular')) return;
      try { await rpc('admin_invite_revoke', { p_token: AUTH.token, p_id: id }); await loadAdmin(); showToast('Invitación anulada'); }
      catch (e) { admError(e); }
    }
