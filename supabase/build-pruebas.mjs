// Genera pruebas.sql: el mismo backend que schema.sql, pero aislado para la
// versión de pruebas. Tablas en app_test y funciones en el esquema «pruebas»
// (la app de pruebas lo pide con la cabecera Content-Profile).
//   node build-pruebas.mjs            → escribe pruebas.sql
// Para copiar los datos reales a pruebas, ejecutar después copiar-a-pruebas.sql.
import fs from 'node:fs';
const here = new URL('.', import.meta.url);
let sql = fs.readFileSync(new URL('schema.sql', here), 'utf8');
sql = sql
  .replace(/app_private/g, 'app_test')
  .replace(/public\.(\w+|%s)/g, 'pruebas.$1')
  .replace(/grant usage on schema public to anon, authenticated;/, 'grant usage on schema pruebas to anon, authenticated;')
  .replace(/grant usage on schema public to service_role;/, 'grant usage on schema pruebas to service_role;');
const head = `-- GENERADO por build-pruebas.mjs a partir de schema.sql. No editar a mano.
create schema if not exists pruebas;
`;
fs.writeFileSync(new URL('pruebas.sql', here), head + sql);
console.log('pruebas.sql generado');
