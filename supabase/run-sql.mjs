// Ejecuta un archivo SQL en el proyecto de Supabase con la API de gestión.
//   SUPABASE_TOKEN=sbp_... node run-sql.mjs <archivo.sql> [ref]
// El token es personal: no se guarda en ningún sitio.
import fs from 'node:fs';
const TOKEN = process.env.SUPABASE_TOKEN;
const REF = process.argv[3] || 'obyvvrgilyxduldhcvob';
if (!TOKEN) { console.error('Falta SUPABASE_TOKEN'); process.exit(1); }
const query = fs.readFileSync(process.argv[2], 'utf8');
const r = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, {
  method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query })
});
const txt = await r.text();
console.log(r.status, txt.slice(0, 1500));
process.exit(r.ok ? 0 : 1);
