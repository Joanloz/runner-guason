import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'node:fs';

const schema = fs.readFileSync(process.argv[2], 'utf8');
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`create role anon nologin; create role authenticated nologin;`);
await db.exec(schema);
await db.exec(schema); // idempotente
await db.query(`select app_private.seed_user('Jose', 'Jose', 'PruebaJose1!', 'admin')`);
await db.query(`select app_private.seed_user('alejandro', 'Alejandro', 'PruebaAlejandro1!', 'runner')`);

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
// Llama como el rol anon, igual que hace PostgREST.
async function rpc(fn, args) {
  const keys = Object.keys(args);
  const sql = `select public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`;
  await db.exec('set role anon');
  try {
    const r = await db.query(sql, keys.map(k => args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
    return r.rows[0].r;
  } catch (e) { return { thrown: e.message }; }
  finally { await db.exec('reset role'); }
}

// anon no puede tocar tablas
await db.exec('set role anon');
try { await db.query('select * from app_private.users'); ok(false, 'anon lee users'); } catch { ok(true); }
try { await db.query(`select app_private.seed_user('x','x','12345678','admin')`); ok(false, 'anon seed'); } catch { ok(true); }
await db.exec('reset role');

let r = await rpc('auth_login', { p_username: ' JOSÉ ', p_password: 'PruebaJose1!', p_remember: true, p_ua: 'test' });
ok(r.ok && r.user.role === 'admin' && r.token.length === 64, 'login jose ' + JSON.stringify(r));
const tJose = r.token;
r = await rpc('auth_login', { p_username: 'alejandro', p_password: 'mal', p_remember: false, p_ua: 'test' });
ok(r.ok === false && r.error === 'invalid', 'pass mala');
r = await rpc('auth_login', { p_username: 'nadie', p_password: 'mal', p_remember: false, p_ua: 'test' });
ok(r.ok === false && r.error === 'invalid', 'usuario inexistente');
for (let i = 0; i < 4; i++) await rpc('auth_login', { p_username: 'alejandro', p_password: 'mal', p_remember: false, p_ua: 't' });
r = await rpc('auth_login', { p_username: 'alejandro', p_password: 'PruebaAlejandro1!', p_remember: false, p_ua: 't' });
ok(r.ok === false && r.error === 'locked', 'bloqueo tras 5 fallos ' + JSON.stringify(r));
await db.exec(`update app_private.users set locked_until = null where username = 'alejandro'`);
r = await rpc('auth_login', { p_username: 'alejandro', p_password: 'PruebaAlejandro1!', p_remember: false, p_ua: 't' });
ok(r.ok && r.user.role === 'runner', 'login alejandro');
const tAle = r.token;

r = await rpc('auth_me', { p_token: tAle });
ok(r.ok && r.user.name === 'Alejandro', 'me');
r = await rpc('auth_me', { p_token: 'x' });
ok(/unauthorized/.test(r.thrown), 'token malo');
r = await rpc('admin_users', { p_token: tAle });
ok(/forbidden/.test(r.thrown), 'runner no es admin');

// estado
r = await rpc('state_get', { p_token: tAle });
ok(r.version === 0 && r.data === null, 'estado vacío');
r = await rpc('state_put', { p_token: tAle, p_data: { a: 1 }, p_summary: { c: 50 }, p_base: 0 });
ok(r.ok && r.version === 1, 'put v1');
r = await rpc('state_put', { p_token: tAle, p_data: { a: 2 }, p_summary: {}, p_base: 0 });
ok(r.conflict && r.version === 1 && r.data.a === 1, 'conflicto');
r = await rpc('state_put', { p_token: tAle, p_data: { a: 2 }, p_summary: {}, p_base: 1 });
ok(r.ok && r.version === 2, 'put v2');
r = await rpc('log_events', { p_token: tAle, p_events: [{ type: 'open' }, { type: 'session_done', detail: { d: '2026-12-01' }, at: new Date().toISOString() }, { type: 'hack' }], p_ua: 'ua' });
ok(r.n === 2, 'log_events filtra tipos');

// admin
r = await rpc('admin_users', { p_token: tJose });
ok(Array.isArray(r) && r.length === 2 && r.find(u => u.username === 'alejandro').fails_30d >= 5, 'admin_users');
r = await rpc('admin_user_save', { p_token: tJose, p_id: null, p_username: 'ma', p_name: 'Marta', p_role: 'runner', p_active: true, p_password: 'corta' });
ok(r.ok === false && r.error === 'username', 'usuario demasiado corto ' + JSON.stringify(r));
r = await rpc('admin_user_save', { p_token: tJose, p_id: null, p_username: 'marta', p_name: 'Marta', p_role: 'runner', p_active: true, p_password: 'corta' });
ok(r.ok === false && r.error === 'weak_password', 'pass corta');
r = await rpc('admin_user_save', { p_token: tJose, p_id: null, p_username: 'marta', p_name: 'Marta', p_role: 'runner', p_active: true, p_password: 'MartaPass1' });
ok(r.ok, 'crear marta');
const idMarta = r.id;
r = await rpc('admin_user_save', { p_token: tJose, p_id: null, p_username: 'marta', p_name: 'Otra', p_role: 'runner', p_active: true, p_password: 'MartaPass1' });
ok(r.error === 'taken', 'duplicado');
r = await rpc('auth_login', { p_username: 'marta', p_password: 'MartaPass1', p_remember: true, p_ua: 't' });
ok(r.ok, 'login marta');
const tMarta = r.token;
r = await rpc('admin_user_save', { p_token: tJose, p_id: idMarta, p_username: 'marta', p_name: 'Marta R.', p_role: 'runner', p_active: false, p_password: '' });
ok(r.ok, 'desactivar');
r = await rpc('auth_me', { p_token: tMarta });
ok(/unauthorized/.test(r.thrown), 'desactivada sin sesión');
r = await rpc('auth_login', { p_username: 'marta', p_password: 'MartaPass1', p_remember: true, p_ua: 't' });
ok(r.error === 'disabled', 'login desactivada');
const users = await rpc('admin_users', { p_token: tJose });
const idJose = users.find(u => u.username === 'jose').id;
r = await rpc('admin_user_save', { p_token: tJose, p_id: idJose, p_username: 'jose', p_name: 'Jose', p_role: 'runner', p_active: true, p_password: '' });
ok(r.error === 'last_admin', 'no quitar el último admin');
r = await rpc('admin_user_delete', { p_token: tJose, p_id: idJose });
ok(r.error === 'self', 'no borrarse a sí mismo');
r = await rpc('admin_user_delete', { p_token: tJose, p_id: idMarta });
ok(r.ok, 'borrar marta');

// invitaciones
r = await rpc('admin_invite_create', { p_token: tJose, p_note: 'Para Laura', p_role: 'runner', p_max_uses: 1, p_days: 7 });
ok(r.ok && /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(r.code), 'código ' + r.code);
const code = r.code;
r = await rpc('invite_check', { p_code: code.toLowerCase() });
ok(r.valid && r.note === 'Para Laura', 'invite_check');
r = await rpc('invite_check', { p_code: 'AAAA-BBBB-CCCC' });
ok(r.valid === false, 'código falso');
r = await rpc('auth_register', { p_code: code, p_username: 'jose', p_name: 'Laura', p_password: 'LauraPass1', p_ua: 't' });
ok(r.error === 'taken', 'registro con usuario ocupado');
r = await rpc('auth_register', { p_code: code, p_username: 'laura', p_name: 'Laura', p_password: 'LauraPass1', p_ua: 't' });
ok(r.ok && r.user.role === 'runner', 'registro laura');
r = await rpc('auth_register', { p_code: code, p_username: 'laura2', p_name: 'L2', p_password: 'LauraPass1', p_ua: 't' });
ok(r.error === 'invite', 'código agotado');
r = await rpc('admin_invites', { p_token: tJose });
ok(r.length === 1 && r[0].uses === 1 && r[0].used_by[0] === 'Laura', 'lista de invitaciones');
const r2 = await rpc('admin_invite_create', { p_token: tJose, p_note: '', p_role: 'runner', p_max_uses: 3, p_days: 1 });
await rpc('admin_invite_revoke', { p_token: tJose, p_id: (await rpc('admin_invites', { p_token: tJose })).find(i => i.code_hint === r2.code.slice(-4)).id });
r = await rpc('invite_check', { p_code: r2.code });
ok(r.valid === false, 'revocada');

// eventos
r = await rpc('admin_events', { p_token: tJose, p_user: null, p_kind: 'fail', p_before: null, p_limit: 50 });
ok(r.length >= 7 && r.every(e => e.type.endsWith('_fail')), 'eventos fallos ' + r.length);
r = await rpc('admin_events', { p_token: tJose, p_user: null, p_kind: 'usage', p_before: null, p_limit: 50 });
ok(r.length === 2, 'eventos uso ' + r.length);
r = await rpc('admin_events', { p_token: tJose, p_user: null, p_kind: 'admin', p_before: null, p_limit: 50 });
ok(r.length >= 5, 'eventos admin');
const all = await rpc('admin_events', { p_token: tJose, p_user: null, p_kind: null, p_before: null, p_limit: 5 });
r = await rpc('admin_events', { p_token: tJose, p_user: null, p_kind: null, p_before: all[4].id, p_limit: 5 });
ok(r.length === 5 && r[0].id < all[4].id, 'paginación');

r = await rpc('auth_change_password', { p_token: tAle, p_old: 'mala', p_new: 'NuevaPass12' });
ok(r.error === 'invalid', 'cambio pass con antigua mala');
r = await rpc('auth_change_password', { p_token: tAle, p_old: 'PruebaAlejandro1!', p_new: 'NuevaPass12' });
ok(r.ok, 'cambio pass');
r = await rpc('auth_logout', { p_token: tAle });
r = await rpc('auth_me', { p_token: tAle });
ok(/unauthorized/.test(r.thrown), 'logout');
r = await rpc('admin_user_state', { p_token: tJose, p_id: users.find(u => u.username === 'alejandro').id });
ok(r.data.a === 2, 'admin ve estado');

console.log(`${pass} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
