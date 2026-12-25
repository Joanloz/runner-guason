# Pruebas

Postgres en memoria (PGlite) con `supabase/schema.sql`, un servidor que imita la API de Supabase y Chrome sin interfaz.
Las contraseñas de aquí son inventadas: solo existen en la base de datos de prueba.

    npm install
    node sqltest.mjs ../supabase/schema.sql   # base de datos (43 comprobaciones)
    node run.mjs e2e1.mjs                      # acceso, plan, ticks, admin, invitaciones
    node run.mjs e2e2.mjs                      # meses, evaluación, sincronización, módulos
    node run.mjs e2e3.mjs                      # planes: actualización desde producción, diseñar, biblioteca, pausar/retomar/finalizar

Necesita Google Chrome instalado (ruta en cdp2.mjs).
