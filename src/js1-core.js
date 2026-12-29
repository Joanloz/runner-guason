  <script>
    'use strict';
    /* =====================================================================
       Configuración del servidor (Supabase). La clave es la PÚBLICA
       (anon / publishable): solo permite llamar a las funciones de la app.
       ===================================================================== */
    // Producción y pruebas comparten el código; cambia el entorno según la dirección.
    // Pruebas usa su propio esquema en Supabase (datos aparte) y sus propias claves locales.
    const SUPA = { url: 'https://obyvvrgilyxduldhcvob.supabase.co', key: 'sb_publishable_u9Ao1KmgGAwZ0LFILCWEmA_4lbcfjbM' };
    const ENVS = {
      prod: { ...SUPA, schema: 'public', tag: '' },
      test: { ...SUPA, schema: 'pruebas', tag: 'test' }
    };
    const ENV = /\/runner-guason-pruebas\//.test(location.pathname) ? 'test' : 'prod';
    const CONFIG = window.__GUASON_CONFIG__ || ENVS[ENV];
    // Claves del almacenamiento local: producción conserva las de siempre.
    const LS = name => (CONFIG.tag ? `guason-${CONFIG.tag}-${name}` : `guason-${name}`);
    // Formato de los datos. Si el servidor tiene datos de un formato más nuevo, esta app está desfasada.
    const DATA_V = 11; // 4: plan en curso y semana a medida · 5: actividades del reloj · 6: carreras encadenadas y pausa con motivo · 7: plan completo hasta la carrera · 8: 6 zonas, plan continuo, eficiencia y briefing · 9: guía FC/ritmo/mixto, tirada en llano, perfil GPX de la carrera · 10: varios entrenos por día, fuerza A/B/C y progresión continua · 11: reajuste de lo futuro, lesión, vacaciones y tests de calibración

    /* ================= Utilidades ================= */
    const $ = id => document.getElementById(id);
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const clone = o => JSON.parse(JSON.stringify(o));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const normText = v => String(v).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const icon = (name, cls = '') => `<svg class="icon ${cls}"><use href="#i-${name}"/></svg>`;
    const round5 = v => Math.max(5, Math.round(v / 5) * 5);
    function newId() {
      return (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
        : Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    }

    // Fechas siempre como claves locales AAAA-MM-DD (sin husos horarios).
    const now = () => (window.__GUASON_NOW__ ? new Date(window.__GUASON_NOW__) : new Date());
    const pad = n => String(n).padStart(2, '0');
    const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d || 1, 12); };
    const todayKey = () => dkey(now());
    const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dkey(d); };
    const diffDays = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 864e5); // b − a
    const monthOf = k => k.slice(0, 7);
    const daysInMonth = mk => { const [y, m] = mk.split('-').map(Number); return new Date(y, m, 0).getDate(); };
    const nextMonth = mk => { const [y, m] = mk.split('-').map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`; };
    const prevMonth = mk => { const [y, m] = mk.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`; };
    const weekdayIdx = k => (parseKey(k).getDay() + 6) % 7; // 0 = lunes
    const isDateKey = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(parseKey(v)) && dkey(parseKey(v)) === v;
    const fmtMonth = mk => parseKey(mk + '-01').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    const fmtMonthYear = mk => cap(parseKey(mk + '-01').toLocaleDateString('es-ES', { month: 'short', year: 'numeric' }).replace('.', ''));
    const fmtMonthShort = mk => parseKey(mk + '-01').toLocaleDateString('es-ES', { month: 'short' }).replace('.', '');
    const fmtDay = k => parseKey(k).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
    const fmtDayShort = k => parseKey(k).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
    const fmtDate = k => parseKey(k).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
    const fmtDateTime = iso => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const fmtTime = iso => new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    function ago(iso) {
      if (!iso) return 'nunca';
      const s = (Date.now() - new Date(iso)) / 1000;
      if (s < 60) return 'ahora mismo';
      if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
      if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
      if (s < 86400 * 30) { const d = Math.floor(s / 86400); return `hace ${d} día${d === 1 ? '' : 's'}`; }
      return fmtDate(dkey(new Date(iso)));
    }
    const pct = v => `${Math.round(v * 100)} %`;

    /* ================= Tiempos (marcas) =================
       Teclado completo: se escribe «:» con normalidad. Se aceptan mm:ss y
       hh:mm:ss (también «.» o «'» como separador). Nunca se borra lo escrito. */
    function parseTimeToSec(str) {
      if (!str) return null;
      const parts = String(str).trim().split(/\s*[:.,'’]\s*/);
      if (parts.length < 2 || parts.length > 3) return NaN;
      if (parts.some(p => !/^\d{1,3}$/.test(p))) return NaN;
      const n = parts.map(Number);
      if (n.slice(1).some(v => v >= 60)) return NaN;
      if (n.length === 3 && n[0] > 23) return NaN;
      const sec = n.length === 2 ? n[0] * 60 + n[1] : n[0] * 3600 + n[1] * 60 + n[2];
      return sec > 0 ? sec : NaN;
    }
    function timeError(raw) {
      const v = String(raw || '').trim();
      if (!v) return '';
      if (/^\d+$/.test(v)) return 'Separa con «:», por ejemplo 21:30 o 1:41:00';
      const sec = parseTimeToSec(v);
      if (!(sec > 0)) return 'Formato mm:ss o hh:mm:ss (minutos y segundos de 00 a 59)';
      return '';
    }
    function fmtSec(sec) {
      sec = Math.round(sec);
      const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
      return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
    }
    const fmtPace = secPerKm => `${Math.floor(secPerKm / 60)}:${pad(Math.round(secPerKm % 60) % 60)}`;

    /* ================= API (Supabase RPC) ================= */
    class ApiError extends Error {
      constructor(code, status = 0) { super(code); this.code = code; this.status = status; this.offline = code === 'offline'; }
    }
    const configured = () => /^(https:\/\/|http:\/\/localhost[:/])/.test(CONFIG.url) && !/TU-PROYECTO/.test(CONFIG.url) && !/TU-CLAVE/.test(CONFIG.key);
    async function rpc(fn, args = {}, keepalive = false) {
      if (!configured()) throw new ApiError('not_configured');
      const headers = { 'Content-Type': 'application/json', apikey: CONFIG.key };
      if (/^eyJ/.test(CONFIG.key)) headers.Authorization = `Bearer ${CONFIG.key}`;
      if (CONFIG.schema && CONFIG.schema !== 'public') headers['Content-Profile'] = CONFIG.schema;
      let res;
      try {
        res = await fetch(`${CONFIG.url.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(args), cache: 'no-store', keepalive });
      } catch (e) { throw new ApiError('offline'); }
      let body = null;
      try { body = await res.json(); } catch (e) { /* sin cuerpo */ }
      if (!res.ok) {
        const msg = String((body && (body.message || body.error || body.hint)) || `http_${res.status}`);
        const code = /unauthorized/.test(msg) ? 'unauthorized' : /forbidden/.test(msg) ? 'forbidden' : msg;
        if (code === 'unauthorized' && AUTH) handleExpired();
        throw new ApiError(code, res.status);
      }
      return body;
    }
    const UA = () => navigator.userAgent.slice(0, 300);

    /* ================= Sesión ================= */
    const AUTH_KEY = LS('auth');
    let AUTH = null; // { token, user: {id, username, name, role}, exp, remember }
    function readAuth() {
      try {
        const raw = localStorage.getItem(AUTH_KEY) || sessionStorage.getItem(AUTH_KEY);
        const a = raw && JSON.parse(raw);
        if (a && a.token && a.user && a.user.id && new Date(a.exp) > new Date()) return a;
      } catch (e) { /* sin sesión */ }
      return null;
    }
    function writeAuth(a) {
      localStorage.removeItem(AUTH_KEY); sessionStorage.removeItem(AUTH_KEY);
      (a.remember ? localStorage : sessionStorage).setItem(AUTH_KEY, JSON.stringify(a));
    }
    function clearAuth() {
      localStorage.removeItem(AUTH_KEY); sessionStorage.removeItem(AUTH_KEY);
      if (!CONFIG.tag) { localStorage.removeItem('guason-session'); sessionStorage.removeItem('guason-session'); } // login antiguo
    }
    const isAdmin = () => AUTH && AUTH.user.role === 'admin';

    /* ================= Datos locales y sincronización =================
       Se guarda siempre primero en el dispositivo (funciona sin conexión) y
       se sube a Supabase poco después. Si otro dispositivo guardó antes,
       se mezclan los cambios sesión a sesión. */
    const cacheKey = () => `${LS('cache')}:${AUTH.user.id}`;
    const SYNC = { version: 0, dirty: false, inflight: false, timer: null, lastOk: null, offline: false, conflict: 0 };
    let D = null; // datos del corredor

    function writeCache() {
      try { localStorage.setItem(cacheKey(), JSON.stringify({ data: D, version: SYNC.version, dirty: SYNC.dirty, lastOk: SYNC.lastOk })); }
      catch (e) { /* almacenamiento lleno o modo privado */ }
    }
    function readCache() {
      try { return JSON.parse(localStorage.getItem(cacheKey())); } catch (e) { return null; }
    }
    function save() {
      D.updatedAt = Date.now();
      SYNC.dirty = true;
      writeCache();
      renderSync();
      clearTimeout(SYNC.timer);
      SYNC.timer = setTimeout(push, 1200);
    }
    async function push() {
      if (!AUTH || SYNC.inflight || !SYNC.dirty) return;
      SYNC.inflight = true;
      try {
        const r = await rpc('state_put', { p_token: AUTH.token, p_data: D, p_summary: buildSummary(), p_base: SYNC.version });
        SYNC.offline = false;
        if (r && r.ok) {
          SYNC.version = r.version; SYNC.dirty = false; SYNC.lastOk = new Date().toISOString(); SYNC.conflict = 0;
        } else if (r && r.outdated) {
          appOutdated();
        } else if (r && r.conflict) {
          D = mergeData(D, normalizeData(r.data));
          SYNC.version = r.version;
          if (++SYNC.conflict < 4) setTimeout(push, 50);
          rerender();
        }
      } catch (e) {
        SYNC.offline = e.offline;
      } finally {
        SYNC.inflight = false;
        writeCache(); renderSync();
      }
    }
    async function pull() {
      if (!AUTH) return false;
      try {
        const r = await rpc('state_get', { p_token: AUTH.token });
        SYNC.offline = false;
        if (r.data && Number(r.data.v) > DATA_V) { appOutdated(); return false; }
        if (r.data && r.version !== SYNC.version) {
          const remote = normalizeData(r.data);
          D = SYNC.dirty ? mergeData(D, remote) : remote;
          SYNC.version = r.version;
          if (!SYNC.dirty) SYNC.lastOk = new Date().toISOString();
          writeCache();
          if (SYNC.dirty) push();
          return true;
        }
        if (!r.data && D) { SYNC.version = r.version; SYNC.dirty = true; push(); return false; }
        if (!SYNC.dirty) SYNC.lastOk = new Date().toISOString();
        return false;
      } catch (e) {
        SYNC.offline = e.offline;
        return false;
      } finally { renderSync(); }
    }
    // Otro dispositivo ya usa una versión más nueva: recargar para no perder nada.
    let outdatedShown = false;
    function appOutdated() {
      SYNC.outdated = true;
      if (outdatedShown) return;
      outdatedShown = true;
      if (navigator.serviceWorker) navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {});
      showToast('Hay una versión nueva de la app', 'Actualizar', () => location.reload(), true);
    }
    window.addEventListener('online', () => { SYNC.offline = false; if (AUTH) { push(); flushEvents(); } });

    function renderSync() {
      const el = $('sync-line');
      if (!el) return;
      const state = SYNC.offline ? 'offline' : SYNC.dirty ? 'pending' : 'ok';
      el.className = `sync ${state === 'ok' ? '' : state}`;
      el.querySelector('span').textContent = state === 'offline' ? 'Sin conexión · se guardará al volver'
        : state === 'pending' ? 'Guardando…' : `Sincronizado ${SYNC.lastOk ? ago(SYNC.lastOk) : ''}`.trim();
      $('avatar-btn').classList.toggle('offline', state === 'offline');
    }

    /* ================= Registro de uso ================= */
    const evqKey = () => `${LS('evq')}:${AUTH.user.id}`;
    let evTimer = null;
    function logEvent(type, detail = {}) {
      if (!AUTH) return;
      let q = [];
      try { q = JSON.parse(localStorage.getItem(evqKey())) || []; } catch (e) { q = []; }
      q.push({ type, detail, at: new Date().toISOString() });
      try { localStorage.setItem(evqKey(), JSON.stringify(q.slice(-200))); } catch (e) { /* lleno */ }
      clearTimeout(evTimer);
      evTimer = setTimeout(flushEvents, 2500);
    }
    async function flushEvents() {
      if (!AUTH) return;
      let q = [];
      try { q = JSON.parse(localStorage.getItem(evqKey())) || []; } catch (e) { q = []; }
      if (!q.length) return;
      const batch = q.slice(0, 100);
      try {
        await rpc('log_events', { p_token: AUTH.token, p_events: batch, p_ua: UA() }, true);
        let rest = [];
        try { rest = JSON.parse(localStorage.getItem(evqKey())) || []; } catch (e) { rest = []; }
        localStorage.setItem(evqKey(), JSON.stringify(rest.slice(batch.length)));
        if (rest.length > batch.length) setTimeout(flushEvents, 500);
      } catch (e) { /* se reintenta más tarde */ }
    }
