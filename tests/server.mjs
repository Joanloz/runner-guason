// Servidor de pruebas: sirve RunnerGuason y emula la API RPC de Supabase (PostgREST) sobre PGlite.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.argv[2]);
const PORT = Number(process.argv[3] || 8790);
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec('create role anon nologin; create role authenticated nologin; create role service_role nologin;');
await db.exec(fs.readFileSync(path.join(ROOT, 'supabase/schema.sql'), 'utf8'));
await db.query(`select app_private.seed_user('jose', 'Jose', 'PruebaJose1!', 'admin')`);
await db.query(`select app_private.seed_user('alejandro', 'Alejandro', 'PruebaAlejandro1!', 'runner')`);

// Strava simulado para la Edge Function «strava» (la de verdad, supabase/functions/strava).
const { handle: stravaFn } = await import(new URL('file:///' + path.join(ROOT, 'supabase/functions/strava/index.ts').replace(/\\/g, '/')).href);
const SV = { activities: [], streams: {}, codes: { good: 1 }, revoked: false, deauth: 0, calls: [] };
async function fakeStrava(url, opts = {}) {
  const u = new URL(url), j = (b, st = 200) => new Response(JSON.stringify(b), { status: st, headers: { 'Content-Type': 'application/json' } });
  if (u.hostname !== 'www.strava.com') return fetch(url, opts);
  SV.calls.push(u.pathname);
  if (u.pathname === '/oauth/token') {
    const f = new URLSearchParams(opts.body);
    if (f.get('client_secret') !== 'secreto-test') return j({ message: 'Bad Request' }, 400);
    if (f.get('grant_type') === 'authorization_code' && SV.codes[f.get('code')])
      return j({ access_token: 'acc-' + Date.now(), refresh_token: 'ref-1', expires_at: Math.floor(Date.now() / 1000) + (SV.shortToken ? 10 : 21600), athlete: { id: 777, firstname: 'Jose', lastname: 'Trail' } });
    if (f.get('grant_type') === 'refresh_token' && !SV.revoked) { SV.refreshed = (SV.refreshed || 0) + 1; return j({ access_token: 'acc-r', refresh_token: 'ref-2', expires_at: Math.floor(Date.now() / 1000) + 21600 }); }
    return j({ message: 'Bad Request' }, 400);
  }
  if (u.pathname === '/oauth/deauthorize') { SV.deauth++; return j({}); }
  if (SV.revoked) return j({ message: 'Authorization Error' }, 401);
  if (u.pathname === '/api/v3/athlete/activities') {
    const after = Number(u.searchParams.get('after')), per = Number(u.searchParams.get('per_page'));
    return j(SV.activities.filter(a => Date.parse(a.start_date) / 1000 > after).slice(0, per));
  }
  const m = u.pathname.match(/^\/api\/v3\/activities\/(\d+)\/streams$/);
  if (m) return SV.streams[m[1]] ? j(SV.streams[m[1]]) : j({ message: 'Not Found' }, 404);
  return j({ message: 'Not Found' }, 404);
}
const FN_ENV = { SUPABASE_URL: `http://localhost:${PORT}`, SERVICE_KEY: 'test-service-key', STRAVA_CLIENT_ID: '4242', STRAVA_CLIENT_SECRET: 'secreto-test' };

let queue = Promise.resolve();
const serial = fn => (queue = queue.then(fn, fn));
let offline = false;

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
// Una petición cortada a medias (el navegador recarga durante un guardado) no tumba el servidor.
process.on('unhandledRejection', e => { if (!(e && (e.code === 'ECONNRESET' || e.message === 'aborted'))) console.error(e); });
http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname === '/__offline') { offline = url.searchParams.get('v') === '1'; res.end('ok'); return; }
  if (url.pathname === '/__sql') {
    let body = ''; for await (const c of req) body += c;
    const r = await serial(() => db.query(body));
    res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(r.rows)); return;
  }
  if (url.pathname === '/__strava') {
    let body = ''; for await (const c of req) body += c;
    if (body) Object.assign(SV, JSON.parse(body));
    res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(SV)); return;
  }
  if (url.pathname === '/functions/v1/strava') {
    let body = ''; for await (const c of req) body += c;
    const r = await stravaFn(new Request(url.href, { method: req.method, headers: req.headers, body: req.method === 'POST' ? body : undefined }), FN_ENV, fakeStrava);
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(await r.text()); return;
  }
  const m = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);
  if (m) {
    if (offline) { req.socket.destroy(); return; }
    const role = req.headers.apikey === 'test-key' ? 'anon' : req.headers.apikey === 'test-service-key' ? 'service_role' : null;
    if (!role) { res.writeHead(401); res.end('{"message":"No API key"}'); return; }
    let body = ''; for await (const c of req) body += c;
    const args = JSON.parse(body || '{}');
    const keys = Object.keys(args);
    const sql = `select public.${m[1]}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`;
    const vals = keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
    const out = await serial(async () => {
      await db.exec('set role ' + role);
      try { const r = await db.query(sql, vals); return [200, r.rows[0].r]; }
      catch (e) { return [400, { message: e.message, code: 'P0001' }]; }
      finally { await db.exec('reset role'); }
    });
    res.writeHead(out[0], { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(out[1]));
    return;
  }
  // /old/ sirve la versión publicada en producción (para probar la actualización).
  const OLD = path.resolve(process.argv[4] || path.join(ROOT, 'tests/.old'));
  const isOld = url.pathname.startsWith('/old/');
  const base = isOld ? OLD : ROOT;
  const rel = isOld ? url.pathname.slice(4) : url.pathname;
  let file = path.join(base, decodeURIComponent(rel === '/' ? '/index.html' : rel));
  if (!file.startsWith(base) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  let data = fs.readFileSync(file);
  if (file.endsWith('index.html')) {
    const tag = (url.searchParams.get('cfgtag') || '').replace(/[^a-z]/g, '');
    let html = data.toString('utf8')
      .replace("url: 'https://obyvvrgilyxduldhcvob.supabase.co'", `url: 'http://localhost:${PORT}'`)
      .replace("key: 'sb_publishable_u9Ao1KmgGAwZ0LFILCWEmA_4lbcfjbM'", "key: 'test-key'")
      .replace('<head>', `<head><script>window.__GUASON_CONFIG__={url:'http://localhost:${PORT}',key:'test-key',schema:'public',tag:'${tag}'};</script>`);
    const now = url.searchParams.get('now');
    if (now) html = html.replace('<head>', `<head><script>window.__GUASON_NOW__='${now.replace(/[^0-9T:.-]/g, '')}';</script>`);
    data = html;
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(data);
}).listen(PORT, () => console.log('listo en', PORT));
