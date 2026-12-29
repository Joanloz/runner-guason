// Prueba de extremo a extremo: servidor limpio (Postgres en memoria) + Chrome sin interfaz.
//   node run.mjs e2e1.mjs        (también e2e2.mjs, e2e3.mjs)
// e2e3 prueba la actualización desde la última versión con datos en formato 3 (la de producción hasta el 2026-12-29):
// la extrae del commit b43551d a .old/. Los datos reales de producción siguen en formato 3 hasta que cada usuario abre la app.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OLD = path.join(HERE, '.old');
const OLD_REF = process.env.OLD_REF || 'b43551d';
fs.mkdirSync(OLD, { recursive: true });
for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', 'icon.svg']) {
  try { fs.writeFileSync(path.join(OLD, f), execFileSync('git', ['show', `${OLD_REF}:${f}`], { cwd: ROOT })); } catch { /* sin git */ }
}
const srv = spawn('node', ['server.mjs', ROOT, '8790', OLD], { cwd: HERE });
srv.stderr.on('data', d => process.stderr.write('[srv] ' + d));
srv.on('exit', c => console.log('[srv] exit', c));
await new Promise(r => srv.stdout.on('data', d => { if (String(d).includes('listo')) r(); }));
const prof = path.join(os.tmpdir(), 'guason-prof-' + Date.now());
const t = spawn('node', [path.join(HERE, 'cdp2.mjs'), path.resolve(HERE, process.argv[2]), prof], { stdio: 'inherit' });
await new Promise(r => t.on('exit', r));
srv.kill();
try { fs.rmSync(prof, { recursive: true, force: true }); } catch {}
