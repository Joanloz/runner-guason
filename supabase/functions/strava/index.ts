// Edge Function «strava»: puente entre la app y Strava. Guarda las claves de
// cada usuario en app_private.strava_links (vía las funciones strava_srv_*,
// solo para service_role) y devuelve a la app resúmenes de actividad.
// Cada usuario conecta su propia cuenta: la sesión de la app identifica al usuario.
//   Secretos: STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET (Supabase → Edge Functions → Secrets)
// Escrito sin tipos para poder probarlo también con Node (tests/server.mjs).
const STRAVA = 'https://www.strava.com';
const SCHEMAS = ['public', 'pruebas'];
const ORIGINS = [/^https:\/\/joanloz\.github\.io$/, /^http:\/\/localhost(:\d+)?$/];
const SPORT = {
  Run: 'run', VirtualRun: 'run', TrailRun: 'trail', Walk: 'walk', Hike: 'hike', Ride: 'bike', VirtualRide: 'bike', MountainBikeRide: 'bike',
  GravelRide: 'bike', EBikeRide: 'bike', EMountainBikeRide: 'bike', Swim: 'swim', WeightTraining: 'gym', Workout: 'gym', Crossfit: 'gym',
  Yoga: 'gym', Pilates: 'gym', HighIntensityIntervalTraining: 'gym', StairStepper: 'gym', Elliptical: 'gym'
};

class Fail extends Error { constructor(code, status = 400) { super(code); this.status = status; } }

export async function handle(req, env, http = fetch) {
  const origin = req.headers.get('origin') || '';
  const cors = {
    'Access-Control-Allow-Origin': ORIGINS.some(r => r.test(origin)) ? origin : 'https://joanloz.github.io',
    'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin'
  };
  const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  let body;
  try { body = await req.json(); } catch { return json({ error: 'bad_request' }, 400); }
  const schema = SCHEMAS.includes(body.schema) ? body.schema : 'public';
  const token = typeof body.token === 'string' ? body.token : '';
  const key = env.SERVICE_KEY;

  async function db(fn, args) {
    const headers = { 'Content-Type': 'application/json', apikey: key, 'Content-Profile': schema };
    if (/^eyJ/.test(key)) headers.Authorization = `Bearer ${key}`;
    const r = await http(`${env.SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify({ p_token: token, ...args }) });
    const t = await r.json().catch(() => null);
    if (!r.ok) throw new Fail(/unauthorized/.test(String(t && t.message)) ? 'unauthorized' : 'db', /unauthorized/.test(String(t && t.message)) ? 401 : 500);
    return t;
  }
  async function stravaToken(params) {
    const r = await http(`${STRAVA}/oauth/token`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: env.STRAVA_CLIENT_ID, client_secret: env.STRAVA_CLIENT_SECRET, ...params }).toString()
    });
    return r.ok ? r.json() : null;
  }
  async function api(link, path) {
    const r = await http(`${STRAVA}/api/v3${path}`, { headers: { Authorization: `Bearer ${link.access_token}` } });
    if (r.status === 401) { await db('strava_srv_delete', { p_reason: 'revoked' }); throw new Fail('revoked'); }
    if (r.status === 429) throw new Fail('rate_limit', 429);
    if (!r.ok) throw new Fail('strava', 502);
    return r.json();
  }
  async function freshLink() {
    const link = await db('strava_srv_get', {});
    if (!link) throw new Fail('not_linked');
    if (Number(link.expires_at) - 300 < Date.now() / 1000) {
      const t = await stravaToken({ grant_type: 'refresh_token', refresh_token: link.refresh_token });
      if (!t || !t.access_token) { await db('strava_srv_delete', { p_reason: 'revoked' }); throw new Fail('revoked'); }
      Object.assign(link, { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: t.expires_at });
      await db('strava_srv_save', { p_link: { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: t.expires_at } });
    }
    return link;
  }
  const summary = (a, hr) => ({
    id: `st${a.id}`, src: 'strava', ext: String(a.id), file: String(a.name || '').slice(0, 80), start: a.start_date,
    durSec: a.moving_time || a.elapsed_time || 0, distM: Math.round(a.distance || 0), ascM: Math.round(a.total_elevation_gain || 0),
    avgHr: a.average_heartrate ? Math.round(a.average_heartrate) : null, maxHr: a.max_heartrate ? Math.round(a.max_heartrate) : null,
    sport: SPORT[a.sport_type] || SPORT[a.type] || 'other', hr
  });
  // Pulso cada ≥5 s, para calcular el tiempo en zonas en la app.
  function hrSeries(s) {
    const t = s && s.time && s.time.data, h = s && s.heartrate && s.heartrate.data;
    if (!t || !h || t.length !== h.length) return null;
    const out = [];
    let last = -1e9;
    for (let i = 0; i < t.length; i++) if (t[i] - last >= 5 && h[i] > 0) { out.push([t[i], h[i]]); last = t[i]; }
    return out.slice(0, 6000);
  }

  try {
    if (!env.STRAVA_CLIENT_ID || !env.STRAVA_CLIENT_SECRET) throw new Fail('not_configured', 503);
    switch (body.action) {
      case 'config':
        return json({ client_id: env.STRAVA_CLIENT_ID });
      case 'connect': {
        if (typeof body.code !== 'string' || !body.code) throw new Fail('bad_request');
        const scope = String(body.scope || '');
        if (!/activity:read/.test(scope)) throw new Fail('scope');
        await db('strava_srv_get', {}); // comprueba la sesión antes de tocar Strava
        const t = await stravaToken({ grant_type: 'authorization_code', code: body.code });
        if (!t || !t.access_token || !t.athlete) throw new Fail('strava_denied');
        const name = [t.athlete.firstname, t.athlete.lastname].filter(Boolean).join(' ');
        await db('strava_srv_save', { p_link: { athlete_id: t.athlete.id, athlete_name: name, access_token: t.access_token, refresh_token: t.refresh_token, expires_at: t.expires_at, scope } });
        return json({ ok: true, athlete: name });
      }
      case 'sync': {
        const link = await freshLink();
        const now = Math.floor(Date.now() / 1000);
        const after = Math.max(now - 90 * 86400, Math.min(now, Math.floor(Number(body.after) || now - 30 * 86400)));
        // skip: las que la app ya tiene o borró (así no se vuelve a pedir su pulso).
        const skip = new Set((Array.isArray(body.skip) ? body.skip : []).slice(0, 2000).map(String));
        const PER = 50, MAX_NEW = 25;
        let list = [];
        for (let page = 1; page <= 4; page++) {
          const p = await api(link, `/athlete/activities?after=${after}&per_page=${PER}&page=${page}`);
          if (!Array.isArray(p)) break;
          list = list.concat(p);
          if (p.length < PER) break;
        }
        const fresh = list.filter(a => !skip.has(String(a.id)) && !(a.manual && !a.moving_time))
          .sort((x, y) => String(x.start_date).localeCompare(String(y.start_date)));
        const acts = [];
        for (const a of fresh.slice(0, MAX_NEW)) {
          let hr = null;
          if (a.has_heartrate) { try { hr = hrSeries(await api(link, `/activities/${a.id}/streams?keys=time,heartrate&key_by_type=true`)); } catch (e) { if (e.message === 'rate_limit') break; } }
          acts.push(summary(a, hr));
        }
        await db('strava_srv_save', { p_link: { last_sync: true } });
        return json({ ok: true, activities: acts, more: fresh.length > acts.length });
      }
      case 'disconnect': {
        const link = await db('strava_srv_get', {});
        if (link) {
          try { await http(`${STRAVA}/oauth/deauthorize`, { method: 'POST', headers: { Authorization: `Bearer ${link.access_token}` } }); } catch { /* da igual */ }
          await db('strava_srv_delete', { p_reason: 'user' });
        }
        return json({ ok: true });
      }
      default:
        throw new Fail('bad_request');
    }
  } catch (e) {
    if (e instanceof Fail) return json({ error: e.message }, e.status);
    return json({ error: 'internal' }, 500);
  }
}

function serviceKey() {
  try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); if (k.default) return k.default; } catch { /* sin claves nuevas */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
}
if (typeof Deno !== 'undefined') {
  Deno.serve(req => handle(req, {
    SUPABASE_URL: Deno.env.get('SUPABASE_URL'), SERVICE_KEY: serviceKey(),
    STRAVA_CLIENT_ID: Deno.env.get('STRAVA_CLIENT_ID'), STRAVA_CLIENT_SECRET: Deno.env.get('STRAVA_CLIENT_SECRET')
  }));
}
