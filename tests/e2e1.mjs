const BASE = 'http://localhost:8790/';
export default async function (api) {
  let pass = 0, fail = 0;
  const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
  const ev = e => api.eval(e);
  async function wait(expr, ms = 6000) {
    for (let t = 0; t < ms; t += 100) { const v = await ev(expr); if (v && !String(v).startsWith('EXC')) return v; await api.sleep(100); }
    return false;
  }
  const click = sel => ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'NO ' + ${JSON.stringify(sel)}; el.click(); return 'ok'; })()`);
  const type = (id, v) => ev(`(() => { const el = document.getElementById('${id}'); el.value = ${JSON.stringify(v)}; el.dispatchEvent(new Event('input', {bubbles:true})); return 'ok'; })()`);
  const sql = async q => (await fetch(BASE + '__sql', { method: 'POST', body: q })).json();

  await api.mobile(390, 844);
  await api.goto(BASE + '?now=2026-12-10T09:00:00');
  ok(await wait(`!document.getElementById('auth').hidden && !document.getElementById('login-form').hidden`), 'pantalla de login');

  // Login incorrecto
  await type('login-user', 'jose'); await type('login-pass', 'mala');
  await click('#login-submit');
  ok(await wait(`!document.getElementById('login-error').hidden && document.getElementById('login-error').textContent.includes('incorrectos')`), 'error de login');
  // Login correcto
  await type('login-pass', 'PruebaJose1!');
  await click('#login-submit');
  ok(await wait(`document.getElementById('profile-dialog').open`), 'onboarding abierto');
  ok(await ev(`AUTH.user.role === 'admin' && !document.querySelector('.tabbar [data-route=admin]').hidden`), 'pestaña admin visible');

  // Marca con formato erróneo: aviso sin borrar
  await type('pr-5k', '2130');
  await ev(`document.getElementById('pr-5k').dispatchEvent(new Event('blur'))`);
  ok(await ev(`document.getElementById('err-pr-5k').textContent.includes('«:»') && document.getElementById('pr-5k').value === '2130'`), 'aviso formato sin borrar');
  ok(await ev(`document.getElementById('pr-5k').type === 'text' && !document.getElementById('pr-5k').hasAttribute('inputmode')`), 'teclado completo');
  await click('#profile-submit');
  ok(await ev(`document.getElementById('profile-dialog').open && !document.getElementById('form-error').hidden`), 'no deja guardar con marca mala');
  await type('pr-5k', '21:30'); await type('pr-10k', '1:45:61');
  await ev(`document.getElementById('pr-10k').dispatchEvent(new Event('blur'))`);
  ok(await ev(`document.getElementById('err-pr-10k').textContent.length > 0`), 'segundos 61 inválidos');
  await type('pr-10k', '45:00');
  await ev(`document.getElementById('pr-10k').dispatchEvent(new Event('blur'))`);
  await click('#profile-submit');
  ok(await wait(`!document.getElementById('profile-dialog').open && !document.getElementById('v-plan').hidden`), 'plan visible tras onboarding');

  const m = await ev(`JSON.stringify((() => { const m = D.months['2026-12']; return { phase: m.phase, n: m.sessions.length, first: m.sessions[0].date, types: m.sessions.map(s => s.date.slice(8) + s.type) }; })())`);
  console.log('mes:', m);
  const mo = JSON.parse(m);
  ok(mo.phase === 'start' && mo.first >= '2026-12-10', 'mes desde hoy');
  ok(await ev(`D.months['2027-01'] && D.months['2027-01'].forecast === true && !D.months['2026-12'].forecast`), 'enero previsto, diciembre congelado');
  ok(await ev(`Object.keys(D.months).filter(k => D.months[k].forecast).length === 12`), 'siempre 12 meses previstos sin carrera');
  ok((await ev(`document.getElementById('month-title').textContent`)).toLowerCase().includes('diciembre'), 'título del mes');
  ok(await ev(`D.marks.length === 2`), 'marcas al historial');

  // Tick de hoy (jueves = rodaje con 4 días)
  const todayType = await ev(`sessionOn('2026-12-10') && sessionOn('2026-12-10').type`);
  ok(todayType === 'easy', 'hoy rodaje: ' + todayType);
  await click('#today-actions [data-act=done]');
  ok(await wait(`sessionOn('2026-12-10').done === true && sessionOn('2026-12-10').late === false`), 'tick al día');
  // Futuro no se puede marcar
  ok(await ev(`document.querySelector('details[data-sid="' + sessionOn('2026-12-12').id + '"] .quick-tick').disabled`), 'futuro deshabilitado');
  // Sensación
  await ev(`document.querySelector('#weeks details[data-sid="' + sessionOn('2026-12-10').id + '"]').open = true`);
  await click(`#weeks details[data-sid] [data-act=feel][data-v="4"]`);
  ok(await wait(`sessionOn('2026-12-10').feel === 4`), 'sensación Bien');
  ok(await ev(`document.querySelector('.feel-q').textContent.includes('No mide el rendimiento')`), 'texto escala');

  // Mover: tirada larga del sábado 12 al martes 15 (cuestas) → intercambio
  const longId = await ev(`sessionOn('2026-12-12').id`);
  ok(await ev(`sessionOn('2026-12-12').type`) === 'long', 'sábado tirada larga');
  await ev(`openMove('${longId}')`);
  ok(await wait(`document.getElementById('move-dialog').open`), 'diálogo mover');
  await click('[data-move-to="2026-12-15"]');
  ok(await wait(`sessionOn('2026-12-15').type === 'long' && sessionOn('2026-12-12').type === 'hills'`), 'intercambio');
  ok(await ev(`D.months['2026-12'].sessions.length`) === mo.n, 'mismo nº de sesiones');
  // Cuestas (ahora 12) al miércoles 16 → junto a la larga del 15 → aviso
  const hillsId = await ev(`sessionOn('2026-12-12').id`);
  await ev(`openMove('${hillsId}')`);
  await click('[data-move-to="2026-12-16"]');
  ok(await wait(`sessionOn('2026-12-16').type === 'hills'`), 'mover cuestas al 16');
  ok(await wait(`document.getElementById('toast').classList.contains('warn') && !document.getElementById('toast').hidden`), 'aviso antilesión');
  const warnTxt = await ev(`document.getElementById('toast-txt').textContent`);
  console.log('aviso:', warnTxt);
  ok(/series y tirada larga/.test(warnTxt), 'texto del aviso');
  // Volver a provocar el mismo riesgo no repite el aviso
  await ev(`moveSession('${hillsId}', '2026-12-17')`); await api.sleep(200);
  await ev(`moveSession('${hillsId}', '2026-12-16')`); await api.sleep(200);
  ok(!(await ev(`document.getElementById('toast').classList.contains('warn')`)), 'aviso no repetido');

  // Sincronización con el servidor
  await api.sleep(2000);
  const st = await sql(`select version, data->'profile'->>'onboarded' as onb, summary->'current'->>'done' as done from app_private.user_state s join app_private.users u on u.id = s.user_id where u.username = 'jose'`);
  console.log('servidor:', JSON.stringify(st));
  ok(st[0] && st[0].version >= 1 && st[0].onb === 'true' && st[0].done === '1', 'datos en el servidor');

  // Calendario
  await ev(`location.hash = '#calendario'`);
  ok(await wait(`!document.getElementById('v-cal').hidden && document.querySelectorAll('#cal-grid [data-day]').length === 31`), 'calendario 31 días');
  ok(await ev(`document.querySelector('[data-day="2026-12-10"]').classList.contains('s-done')`), 'día hecho en calendario');
  await click('[data-day="2026-12-15"]');
  ok(await wait(`document.querySelector('#cal-day details[data-sid]') !== null`), 'detalle del día');
  await click('#cal-prev');
  ok(await wait(`document.getElementById('cal-title').textContent.toLowerCase().includes('noviembre')`), 'mes anterior');
  ok((await ev(`document.getElementById('cal-month-summary').textContent`)).includes('Sin plan'), 'sin plan noviembre');
  await click('#cal-next'); await click('#cal-next');
  ok((await ev(`document.getElementById('cal-month-summary').textContent`)).includes('previsto'), 'enero previsto en el calendario');

  // Progreso
  await ev(`location.hash = '#progreso'`);
  ok(await wait(`document.querySelector('#chart-comp svg .hit') !== null`), 'gráfico');
  ok(await ev(`document.querySelectorAll('#zone-list .zrow').length === 6 && document.getElementById('zone-list').textContent.includes('Potencia Anaeróbica')`), 'tarjeta de 6 zonas');
  await click('[data-zv="pace"]');
  ok(await wait(`document.getElementById('zone-list').textContent.includes('/km') && /\\d'\\d\\d"/.test(document.getElementById('zone-list').textContent)`), 'ritmos por marca');
  await click('[data-zv="hr"]');
  ok((await ev(`document.getElementById('tbl-marks').textContent`)).includes('21:30'), 'marcas');

  // Admin (los eventos de uso se envían tras 2,5 s sin actividad)
  await api.sleep(3000);
  await ev(`location.hash = '#admin'`);
  ok(await wait(`document.querySelectorAll('#adm-user-list .u-card').length === 2`), 'admin usuarios');
  const evOk = await wait(`document.querySelectorAll('#adm-ev-list .ev').length > 3`);
  if (!evOk) console.log('EV:', await ev(`ADM.events.length + ' ' + document.getElementById('adm-ev-list').textContent.slice(0, 400)`));
  ok(evOk, 'admin eventos');
  const evtxt = await ev(`document.getElementById('adm-ev-list').textContent`);
  ok(/Inicio de sesión/.test(evtxt) && /Acceso fallido/.test(evtxt) && /Sesión realizada/.test(evtxt), 'tipos de eventos visibles');
  await click('[data-adm=invites]');
  await type('inv-note', 'Para Laura');
  await click('#inv-submit');
  ok(await wait(`document.getElementById('invite-dialog').open && /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(document.getElementById('ic-code').textContent)`), 'invitación creada');
  const code = await ev(`document.getElementById('ic-code').textContent`);
  const link = await ev(`document.getElementById('ic-link').textContent`);
  ok(link.includes('#invitacion=' + code), 'enlace de invitación');
  await click('#invite-dialog [data-close]');
  ok(await wait(`document.querySelectorAll('#inv-list .inv-card').length === 1`), 'lista invitaciones');

  // Crear usuario desde admin
  await click('[data-adm=users]');
  await click('#adm-user-new');
  await type('uf-name', 'Marta'); await type('uf-user', 'marta');
  await click('#uf-submit');
  ok(await wait(`document.querySelectorAll('#adm-user-list .u-card').length === 3`), 'usuario creado');
  // Editar: desactivar
  const martaId = await ev(`ADM.users.find(u => u.username === 'marta').id`);
  await ev(`openUserDetail('${martaId}')`);
  ok(await wait(`document.getElementById('udetail-dialog').open`), 'detalle usuario');
  await click('#ud-edit');
  await ev(`document.getElementById('uf-active').checked = false`);
  await click('#uf-submit');
  ok(await wait(`ADM.users.find(u => u.username === 'marta') && ADM.users.find(u => u.username === 'marta').active === false`), 'usuario desactivado');
  // Borrar
  await ev(`openUserDetail('${martaId}')`);
  await wait(`document.getElementById('udetail-dialog').open`);
  await click('#ud-del');
  await wait(`document.getElementById('confirm-dialog').open`);
  await click('#cf-yes');
  ok(await wait(`document.querySelectorAll('#adm-user-list .u-card').length === 2`), 'usuario borrado');

  // Cerrar sesión y registrarse con la invitación
  await ev(`document.getElementById('logout-btn').click()`);
  ok(await wait(`!document.getElementById('auth').hidden`), 'logout');
  ok(await ev(`!localStorage.getItem('guason-auth') && !Object.keys(localStorage).some(k => k.startsWith('guason-cache'))`), 'logout limpia datos locales');
  await api.goto(BASE + '?now=2026-12-10T09:00:00#invitacion=' + code);
  ok(await wait(`!document.getElementById('register-form').hidden && document.getElementById('reg-code').value === '${code}'`), 'registro con código');
  ok(await wait(`!document.getElementById('register-info').hidden && document.getElementById('register-info').textContent.includes('Para Laura')`), 'invitación comprobada');
  await type('reg-name', 'Laura'); await type('reg-user', 'Laura Trail'); await type('reg-pass', 'LauraPass1'); await type('reg-pass2', 'LauraPass1');
  await click('#register-submit');
  ok(await wait(`document.getElementById('profile-dialog').open && AUTH && AUTH.user.username === 'lauratrail'`), 'laura registrada y en onboarding');
  ok(await ev(`document.querySelector('.tabbar [data-route=admin]').hidden`), 'laura sin admin');
  ok(await ev(`location.hash === '#plan'`), 'hash limpiado');
  // Reutilizar el código
  const r = await (await fetch(BASE + 'rest/v1/rpc/auth_register', { method: 'POST', headers: { apikey: 'test-key', 'Content-Type': 'application/json' }, body: JSON.stringify({ p_code: code, p_username: 'otra', p_name: 'Otra', p_password: 'OtraPass11', p_ua: 'x' }) })).json();
  ok(r.error === 'invite', 'código de un uso');

  console.log('errores JS:', JSON.stringify(api.errors));
  ok(api.errors.length === 0, 'sin errores JS');
  console.log(`${pass} OK, ${fail} FAIL`);
}
