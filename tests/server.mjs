// Servidor de pruebas: sirve RunnerGuason y emula la API RPC de Supabase (PostgREST) sobre PGlite.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.argv[2]);
const PORT = Number(process.argv[3] || 8790);
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec('create role anon nologin; create role authenticated nologin;');
await db.exec(fs.readFileSync(path.join(ROOT, 'supabase/schema.sql'), 'utf8'));
await db.query(`select app_private.seed_user('jose', 'Jose', 'PruebaJose1!', 'admin')`);
await db.query(`select app_private.seed_user('alejandro', 'Alejandro', 'PruebaAlejandro1!', 'runner')`);

let queue = Promise.resolve();
const serial = fn => (queue = queue.then(fn, fn));
let offline = false;

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname === '/__offline') { offline = url.searchParams.get('v') === '1'; res.end('ok'); return; }
  if (url.pathname === '/__sql') {
    let body = ''; for await (const c of req) body += c;
    const r = await serial(() => db.query(body));
    res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(r.rows)); return;
  }
  const m = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);
  if (m) {
    if (offline) { req.socket.destroy(); return; }
    if (req.headers.apikey !== 'test-key') { res.writeHead(401); res.end('{"message":"No API key"}'); return; }
    let body = ''; for await (const c of req) body += c;
    const args = JSON.parse(body || '{}');
    const keys = Object.keys(args);
    const sql = `select public.${m[1]}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`;
    const vals = keys.map(k => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
    const out = await serial(async () => {
      await db.exec('set role anon');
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
