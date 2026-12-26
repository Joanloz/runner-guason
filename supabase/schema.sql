-- =====================================================================
--  DE TRAIL GUASÓN · Backend en Supabase
--  Pegar entero en Supabase → SQL Editor → Run. Se puede volver a
--  ejecutar: no borra datos (solo crea lo que falta y actualiza funciones).
--
--  Diseño:
--   · Las tablas viven en el esquema privado app_private, que la API
--     pública no expone. Nadie puede leerlas ni escribirlas directamente.
--   · La app solo puede llamar a las funciones public.* de este archivo
--     (SECURITY DEFINER). Cada una comprueba el token de sesión y el rol.
--   · Contraseñas con bcrypt (pgcrypto). Los tokens de sesión y los
--     códigos de invitación se guardan solo como hash SHA-256.
-- =====================================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists app_private;
revoke all on schema app_private from public;

-- ---------------------------------------------------------------- tablas
create table if not exists app_private.users (
  id            uuid primary key default gen_random_uuid(),
  username      text not null unique check (username ~ '^[a-z0-9._-]{3,30}$'),
  display_name  text not null check (char_length(display_name) between 1 and 40),
  pass_hash     text not null,
  role          text not null default 'runner' check (role in ('admin', 'runner')),
  active        boolean not null default true,
  failed_count  int not null default 0,
  locked_until  timestamptz,
  invite_id     uuid,
  invited_by    uuid,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  last_login_at timestamptz,
  last_seen_at  timestamptz
);

create table if not exists app_private.sessions (
  token_hash   bytea primary key,
  user_id      uuid not null references app_private.users(id) on delete cascade,
  remember     boolean not null default false,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null,
  last_seen_at timestamptz not null default now(),
  user_agent   text,
  ip           text
);
create index if not exists sessions_user_idx on app_private.sessions(user_id);

create table if not exists app_private.invites (
  id          uuid primary key default gen_random_uuid(),
  code_hash   bytea not null unique,
  code_hint   text not null,
  note        text not null default '',
  role        text not null default 'runner' check (role in ('admin', 'runner')),
  max_uses    int not null default 1 check (max_uses between 1 and 50),
  uses        int not null default 0,
  expires_at  timestamptz not null,
  revoked     boolean not null default false,
  created_by  uuid references app_private.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists app_private.events (
  id         bigserial primary key,
  user_id    uuid references app_private.users(id) on delete set null,
  username   text,
  type       text not null,
  detail     jsonb not null default '{}'::jsonb,
  user_agent text,
  ip         text,
  created_at timestamptz not null default now()
);
create index if not exists events_created_idx on app_private.events(created_at desc);
create index if not exists events_user_idx on app_private.events(user_id, created_at desc);

create table if not exists app_private.user_state (
  user_id    uuid primary key references app_private.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  summary    jsonb not null default '{}'::jsonb,
  version    int not null default 0,
  updated_at timestamptz not null default now()
);


-- Conexión con Strava. Solo la lee y escribe la Edge Function «strava»
-- (rol service_role): la app nunca ve las claves de Strava.
create table if not exists app_private.strava_links (
  user_id       uuid primary key references app_private.users(id) on delete cascade,
  athlete_id    bigint not null,
  athlete_name  text not null default '',
  access_token  text not null,
  refresh_token text not null,
  expires_at    bigint not null,
  scope         text not null default '',
  linked_at     timestamptz not null default now(),
  last_sync     timestamptz
);

-- ------------------------------------------------------- utilidades privadas
create or replace function app_private.norm_username(p text)
returns text language sql immutable as $$
  select lower(translate(trim(coalesce(p, '')),
    'ÁÀÄÂáàäâÉÈËÊéèëêÍÌÏÎíìïîÓÒÖÔóòöôÚÙÜÛúùüûÑñÇç ',
    'AAAAaaaaEEEEeeeeIIIIiiiiOOOOooooUUUUuuuuNnCc'));
$$;

create or replace function app_private.sha(p text)
returns bytea language sql immutable as $$
  select extensions.digest(p, 'sha256');
$$;

create or replace function app_private.req_ip()
returns text language plpgsql stable as $$
declare h json;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    return null;
  end;
  if h is null then return null; end if;
  return left(split_part(coalesce(h->>'cf-connecting-ip', h->>'x-real-ip', h->>'x-forwarded-for', ''), ',', 1), 60);
end $$;

create or replace function app_private.log(p_user uuid, p_username text, p_type text, p_detail jsonb, p_ua text)
returns void language sql as $$
  insert into app_private.events(user_id, username, type, detail, user_agent, ip)
  values (p_user, p_username, p_type, coalesce(p_detail, '{}'::jsonb), left(p_ua, 300), app_private.req_ip());
$$;

create or replace function app_private.user_json(u app_private.users)
returns json language sql stable as $$
  select json_build_object('id', u.id, 'username', u.username, 'name', u.display_name, 'role', u.role);
$$;

-- Crea la sesión y devuelve el token en claro (solo esta vez).
create or replace function app_private.new_session(p_user uuid, p_remember boolean, p_ua text)
returns json language plpgsql as $$
declare
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
  v_exp timestamptz := now() + case when p_remember then interval '30 days' else interval '12 hours' end;
begin
  insert into app_private.sessions(token_hash, user_id, remember, expires_at, user_agent, ip)
  values (app_private.sha(v_token), p_user, coalesce(p_remember, false), v_exp, left(p_ua, 300), app_private.req_ip());
  -- Limpieza de sesiones caducadas.
  delete from app_private.sessions where expires_at < now() - interval '1 day';
  return json_build_object('token', v_token, 'expires_at', v_exp);
end $$;

-- Usuario de un token válido; si no lo es, error «unauthorized».
create or replace function app_private.auth(p_token text)
returns app_private.users language plpgsql as $$
declare
  s app_private.sessions;
  u app_private.users;
begin
  select * into s from app_private.sessions
   where token_hash = app_private.sha(coalesce(p_token, '')) and expires_at > now();
  if not found then raise exception 'unauthorized'; end if;
  select * into u from app_private.users where id = s.user_id;
  if not found or not u.active then raise exception 'unauthorized'; end if;
  -- Como mucho una escritura por minuto para «visto por última vez».
  if s.last_seen_at < now() - interval '1 minute' then
    update app_private.sessions
       set last_seen_at = now(),
           expires_at = case when remember then greatest(expires_at, now() + interval '30 days') else expires_at end
     where token_hash = s.token_hash;
    update app_private.users set last_seen_at = now() where id = u.id;
  end if;
  return u;
end $$;

create or replace function app_private.auth_admin(p_token text)
returns app_private.users language plpgsql as $$
declare u app_private.users;
begin
  u := app_private.auth(p_token);
  if u.role <> 'admin' then raise exception 'forbidden'; end if;
  return u;
end $$;

create or replace function app_private.check_password(p text)
returns void language plpgsql immutable as $$
begin
  if p is null or char_length(p) < 8 then raise exception 'weak_password'; end if;
  if char_length(p) > 72 then raise exception 'long_password'; end if;
end $$;

create or replace function app_private.admins_left(p_except uuid)
returns int language sql stable as $$
  select count(*)::int from app_private.users where role = 'admin' and active and id <> p_except;
$$;

-- ------------------------------------------------------------- acceso
-- Devuelve {ok:true, token, user} o {ok:false, error}. No lanza error a
-- propósito: así el contador de fallos y el registro de accesos se guardan.
create or replace function public.auth_login(p_username text, p_password text, p_remember boolean default true, p_ua text default null)
returns json language plpgsql security definer set search_path = '' as $$
declare
  v_name text := app_private.norm_username(p_username);
  u app_private.users;
  v_ok boolean;
  v_sess json;
begin
  select * into u from app_private.users where username = v_name;
  if not found then
    perform extensions.crypt(coalesce(p_password, ''), extensions.gen_salt('bf', 10)); -- mismo tiempo de respuesta
    perform app_private.log(null, left(v_name, 40), 'login_fail', json_build_object('reason', 'unknown_user')::jsonb, p_ua);
    return json_build_object('ok', false, 'error', 'invalid');
  end if;
  if u.locked_until is not null and u.locked_until > now() then
    perform app_private.log(u.id, u.username, 'login_fail', json_build_object('reason', 'locked')::jsonb, p_ua);
    return json_build_object('ok', false, 'error', 'locked', 'retry_in', ceil(extract(epoch from u.locked_until - now())));
  end if;
  v_ok := u.pass_hash = extensions.crypt(coalesce(p_password, ''), u.pass_hash);
  if not v_ok then
    update app_private.users
       set failed_count = failed_count + 1,
           locked_until = case when failed_count + 1 >= 5 then now() + interval '5 minutes' else locked_until end
     where id = u.id
     returning * into u;
    if u.failed_count >= 5 then update app_private.users set failed_count = 0 where id = u.id; end if;
    perform app_private.log(u.id, u.username, 'login_fail', json_build_object('reason', 'password')::jsonb, p_ua);
    return json_build_object('ok', false, 'error', 'invalid');
  end if;
  if not u.active then
    perform app_private.log(u.id, u.username, 'login_fail', json_build_object('reason', 'disabled')::jsonb, p_ua);
    return json_build_object('ok', false, 'error', 'disabled');
  end if;
  update app_private.users set failed_count = 0, locked_until = null, last_login_at = now(), last_seen_at = now() where id = u.id;
  v_sess := app_private.new_session(u.id, p_remember, p_ua);
  perform app_private.log(u.id, u.username, 'login', json_build_object('remember', coalesce(p_remember, false))::jsonb, p_ua);
  return json_build_object('ok', true, 'token', v_sess->>'token', 'expires_at', v_sess->>'expires_at', 'user', app_private.user_json(u));
end $$;

create or replace function public.auth_logout(p_token text)
returns json language plpgsql security definer set search_path = '' as $$
declare s app_private.sessions; v_name text;
begin
  delete from app_private.sessions where token_hash = app_private.sha(coalesce(p_token, '')) returning * into s;
  if found then
    select username into v_name from app_private.users where id = s.user_id;
    perform app_private.log(s.user_id, v_name, 'logout', '{}'::jsonb, s.user_agent);
  end if;
  return json_build_object('ok', true);
end $$;

create or replace function public.auth_me(p_token text)
returns json language plpgsql security definer set search_path = '' as $$
declare u app_private.users;
begin
  u := app_private.auth(p_token);
  return json_build_object('ok', true, 'user', app_private.user_json(u));
end $$;

create or replace function public.auth_change_password(p_token text, p_old text, p_new text)
returns json language plpgsql security definer set search_path = '' as $$
declare u app_private.users;
begin
  u := app_private.auth(p_token);
  if u.pass_hash <> extensions.crypt(coalesce(p_old, ''), u.pass_hash) then
    return json_build_object('ok', false, 'error', 'invalid');
  end if;
  perform app_private.check_password(p_new);
  update app_private.users set pass_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)), updated_at = now() where id = u.id;
  -- Cierra las demás sesiones del usuario.
  delete from app_private.sessions where user_id = u.id and token_hash <> app_private.sha(p_token);
  perform app_private.log(u.id, u.username, 'password_change', '{}'::jsonb, null);
  return json_build_object('ok', true);
end $$;

-- ------------------------------------------------------------ invitaciones
create or replace function public.invite_check(p_code text)
returns json language plpgsql security definer set search_path = '' as $$
declare i app_private.invites;
begin
  select * into i from app_private.invites where code_hash = app_private.sha(upper(trim(coalesce(p_code, ''))));
  if not found or i.revoked then return json_build_object('valid', false, 'error', 'not_found'); end if;
  if i.expires_at < now() then return json_build_object('valid', false, 'error', 'expired'); end if;
  if i.uses >= i.max_uses then return json_build_object('valid', false, 'error', 'used'); end if;
  return json_build_object('valid', true, 'note', i.note, 'expires_at', i.expires_at);
end $$;

create or replace function public.auth_register(p_code text, p_username text, p_name text, p_password text, p_ua text default null)
returns json language plpgsql security definer set search_path = '' as $$
declare
  i app_private.invites;
  u app_private.users;
  v_name text := app_private.norm_username(p_username);
  v_display text := left(trim(coalesce(p_name, '')), 40);
  v_sess json;
begin
  select * into i from app_private.invites
   where code_hash = app_private.sha(upper(trim(coalesce(p_code, ''))))
   for update;
  if not found or i.revoked or i.expires_at < now() or i.uses >= i.max_uses then
    perform app_private.log(null, left(v_name, 40), 'register_fail', json_build_object('reason', 'invite')::jsonb, p_ua);
    return json_build_object('ok', false, 'error', 'invite');
  end if;
  if v_name !~ '^[a-z0-9._-]{3,30}$' then return json_build_object('ok', false, 'error', 'username'); end if;
  if v_display = '' then return json_build_object('ok', false, 'error', 'name'); end if;
  if p_password is null or char_length(p_password) < 8 or char_length(p_password) > 72 then
    return json_build_object('ok', false, 'error', 'weak_password');
  end if;
  if exists (select 1 from app_private.users where username = v_name) then
    return json_build_object('ok', false, 'error', 'taken');
  end if;
  insert into app_private.users(username, display_name, pass_hash, role, invite_id, invited_by, last_login_at, last_seen_at)
  values (v_name, v_display, extensions.crypt(p_password, extensions.gen_salt('bf', 10)), i.role, i.id, i.created_by, now(), now())
  returning * into u;
  update app_private.invites set uses = uses + 1 where id = i.id;
  v_sess := app_private.new_session(u.id, true, p_ua);
  perform app_private.log(u.id, u.username, 'register', json_build_object('invite', i.code_hint)::jsonb, p_ua);
  return json_build_object('ok', true, 'token', v_sess->>'token', 'expires_at', v_sess->>'expires_at', 'user', app_private.user_json(u));
end $$;

-- --------------------------------------------------- datos del corredor
create or replace function public.state_get(p_token text)
returns json language plpgsql security definer set search_path = '' as $$
declare u app_private.users; s app_private.user_state;
begin
  u := app_private.auth(p_token);
  select * into s from app_private.user_state where user_id = u.id;
  if not found then return json_build_object('data', null, 'version', 0, 'updated_at', null); end if;
  return json_build_object('data', s.data, 'version', s.version, 'updated_at', s.updated_at);
end $$;

-- Guarda si p_base coincide con la versión actual; si no, devuelve conflicto
-- con los datos del servidor para que la app los mezcle y reintente.
create or replace function public.state_put(p_token text, p_data jsonb, p_summary jsonb, p_base int)
returns json language plpgsql security definer set search_path = '' as $$
declare u app_private.users; s app_private.user_state;
begin
  u := app_private.auth(p_token);
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'bad_data'; end if;
  if octet_length(p_data::text) > 2000000 then raise exception 'too_big'; end if;
  insert into app_private.user_state(user_id) values (u.id) on conflict (user_id) do nothing;
  select * into s from app_private.user_state where user_id = u.id for update;
  if s.version <> coalesce(p_base, -1) then
    return json_build_object('ok', false, 'conflict', true, 'data', s.data, 'version', s.version);
  end if;
  -- Una versión antigua de la app no puede pisar datos guardados con un
  -- formato más nuevo (perdería los campos que no conoce).
  if (case when jsonb_typeof(s.data->'v') = 'number' then (s.data->>'v')::numeric else 0 end)
   > (case when jsonb_typeof(p_data->'v') = 'number' then (p_data->>'v')::numeric else 0 end) then
    return json_build_object('ok', false, 'outdated', true, 'version', s.version);
  end if;
  update app_private.user_state
     set data = p_data,
         summary = case when jsonb_typeof(p_summary) = 'object' and octet_length(p_summary::text) < 20000 then p_summary else summary end,
         version = version + 1, updated_at = now()
   where user_id = u.id
   returning * into s;
  return json_build_object('ok', true, 'version', s.version, 'updated_at', s.updated_at);
end $$;

-- Registro de uso desde la app (solo tipos conocidos).
create or replace function public.log_events(p_token text, p_events jsonb, p_ua text default null)
returns json language plpgsql security definer set search_path = '' as $$
declare u app_private.users; e jsonb; n int := 0;
begin
  u := app_private.auth(p_token);
  if jsonb_typeof(p_events) <> 'array' then return json_build_object('ok', true, 'n', 0); end if;
  for e in select value from jsonb_array_elements(p_events) limit 100 loop
    if (e->>'type') in ('open', 'session_done', 'session_undone', 'session_feel', 'session_move', 'session_swap',
                        'month_new', 'month_close', 'profile_save', 'mark_add', 'backup_export', 'backup_import',
                        'plan_save', 'plan_delete', 'plan_apply', 'plan_redo', 'plan_start', 'plan_pause', 'plan_resume',
                        'plan_finish', 'activity_import', 'activity_delete', 'strava_sync', 'plan_leg', 'race_save', 'race_delete') then
      insert into app_private.events(user_id, username, type, detail, user_agent, ip, created_at)
      values (u.id, u.username, e->>'type',
              case when jsonb_typeof(e->'detail') = 'object' and octet_length((e->'detail')::text) < 2000 then e->'detail' else '{}'::jsonb end,
              left(p_ua, 300), app_private.req_ip(),
              least(now(), greatest(now() - interval '60 days', coalesce((e->>'at')::timestamptz, now()))));
      n := n + 1;
    end if;
  end loop;
  return json_build_object('ok', true, 'n', n);
end $$;

-- ----------------------------------------------------------- administración
create or replace function public.admin_users(p_token text)
returns json language plpgsql security definer set search_path = '' as $$
declare a app_private.users;
begin
  a := app_private.auth_admin(p_token);
  return coalesce((
    select json_agg(row_to_json(x) order by x.role, x.name)
    from (
      select u.id, u.username, u.display_name as name, u.role, u.active, u.created_at, u.last_login_at, u.last_seen_at,
             (u.locked_until is not null and u.locked_until > now()) as locked,
             (select display_name from app_private.users b where b.id = u.invited_by) as invited_by,
             (select count(*) from app_private.events e where e.user_id = u.id and e.type = 'login' and e.created_at > now() - interval '30 days') as logins_30d,
             (select count(*) from app_private.events e where e.user_id = u.id and e.type = 'login_fail' and e.created_at > now() - interval '30 days') as fails_30d,
             (select count(*) from app_private.sessions s where s.user_id = u.id and s.expires_at > now()) as sessions,
             st.summary, st.updated_at as data_updated_at
      from app_private.users u
      left join app_private.user_state st on st.user_id = u.id
    ) x), '[]'::json);
end $$;

-- Crear (p_id nulo) o editar un usuario. p_password vacío = no cambiar.
create or replace function public.admin_user_save(p_token text, p_id uuid, p_username text, p_name text, p_role text, p_active boolean, p_password text default null)
returns json language plpgsql security definer set search_path = '' as $$
declare
  a app_private.users; u app_private.users;
  v_name text := app_private.norm_username(p_username);
  v_display text := left(trim(coalesce(p_name, '')), 40);
begin
  a := app_private.auth_admin(p_token);
  if v_name !~ '^[a-z0-9._-]{3,30}$' then return json_build_object('ok', false, 'error', 'username'); end if;
  if v_display = '' then return json_build_object('ok', false, 'error', 'name'); end if;
  if p_role not in ('admin', 'runner') then return json_build_object('ok', false, 'error', 'role'); end if;
  if exists (select 1 from app_private.users where username = v_name and id is distinct from p_id) then
    return json_build_object('ok', false, 'error', 'taken');
  end if;
  if coalesce(p_password, '') <> '' and (char_length(p_password) < 8 or char_length(p_password) > 72) then
    return json_build_object('ok', false, 'error', 'weak_password');
  end if;

  if p_id is null then
    if coalesce(p_password, '') = '' then return json_build_object('ok', false, 'error', 'weak_password'); end if;
    insert into app_private.users(username, display_name, pass_hash, role, active, invited_by)
    values (v_name, v_display, extensions.crypt(p_password, extensions.gen_salt('bf', 10)), p_role, coalesce(p_active, true), a.id)
    returning * into u;
    perform app_private.log(a.id, a.username, 'admin_user_create', json_build_object('target', u.username, 'role', u.role)::jsonb, null);
  else
    select * into u from app_private.users where id = p_id for update;
    if not found then return json_build_object('ok', false, 'error', 'not_found'); end if;
    if (p_role <> 'admin' or not coalesce(p_active, true)) and u.role = 'admin' and app_private.admins_left(u.id) = 0 then
      return json_build_object('ok', false, 'error', 'last_admin');
    end if;
    update app_private.users
       set username = v_name, display_name = v_display, role = p_role, active = coalesce(p_active, true),
           pass_hash = case when coalesce(p_password, '') <> '' then extensions.crypt(p_password, extensions.gen_salt('bf', 10)) else pass_hash end,
           failed_count = case when coalesce(p_password, '') <> '' then 0 else failed_count end,
           locked_until = case when coalesce(p_password, '') <> '' then null else locked_until end,
           updated_at = now()
     where id = p_id
     returning * into u;
    -- Desactivar o cambiar la contraseña cierra sus sesiones.
    if not u.active or coalesce(p_password, '') <> '' then
      delete from app_private.sessions where user_id = u.id and user_id <> a.id;
    end if;
    perform app_private.log(a.id, a.username, 'admin_user_update', json_build_object(
      'target', u.username, 'role', u.role, 'active', u.active, 'password', coalesce(p_password, '') <> '')::jsonb, null);
  end if;
  return json_build_object('ok', true, 'id', u.id);
end $$;

create or replace function public.admin_user_delete(p_token text, p_id uuid)
returns json language plpgsql security definer set search_path = '' as $$
declare a app_private.users; u app_private.users;
begin
  a := app_private.auth_admin(p_token);
  if p_id = a.id then return json_build_object('ok', false, 'error', 'self'); end if;
  select * into u from app_private.users where id = p_id;
  if not found then return json_build_object('ok', false, 'error', 'not_found'); end if;
  if u.role = 'admin' and app_private.admins_left(u.id) = 0 then return json_build_object('ok', false, 'error', 'last_admin'); end if;
  delete from app_private.users where id = p_id;
  perform app_private.log(a.id, a.username, 'admin_user_delete', json_build_object('target', u.username)::jsonb, null);
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_user_logout(p_token text, p_id uuid)
returns json language plpgsql security definer set search_path = '' as $$
declare a app_private.users; n int; v_target text;
begin
  a := app_private.auth_admin(p_token);
  delete from app_private.sessions where user_id = p_id and token_hash <> app_private.sha(p_token);
  get diagnostics n = row_count;
  select username into v_target from app_private.users where id = p_id;
  perform app_private.log(a.id, a.username, 'admin_user_logout', json_build_object('target', v_target, 'n', n)::jsonb, null);
  return json_build_object('ok', true, 'n', n);
end $$;

create or replace function public.admin_user_state(p_token text, p_id uuid)
returns json language plpgsql security definer set search_path = '' as $$
declare a app_private.users; s app_private.user_state;
begin
  a := app_private.auth_admin(p_token);
  select * into s from app_private.user_state where user_id = p_id;
  return json_build_object('data', s.data, 'summary', s.summary, 'updated_at', s.updated_at);
end $$;

create or replace function public.admin_events(p_token text, p_user uuid default null, p_kind text default null, p_before bigint default null, p_limit int default 100)
returns json language plpgsql security definer set search_path = '' as $$
declare a app_private.users;
begin
  a := app_private.auth_admin(p_token);
  return coalesce((
    select json_agg(row_to_json(x) order by x.id desc)
    from (
      select e.id, e.user_id, coalesce(u.display_name, e.username) as name, e.username, e.type, e.detail, e.user_agent, e.ip, e.created_at
      from app_private.events e
      left join app_private.users u on u.id = e.user_id
      where (p_user is null or e.user_id = p_user)
        and (p_before is null or e.id < p_before)
        and (p_kind is null
             or (p_kind = 'access' and e.type in ('login', 'logout', 'register'))
             or (p_kind = 'fail' and e.type in ('login_fail', 'register_fail'))
             or (p_kind = 'usage' and e.type not in ('login', 'logout', 'register', 'login_fail', 'register_fail') and e.type not like 'admin\_%')
             or (p_kind = 'admin' and e.type like 'admin\_%'))
      order by e.id desc
      limit least(greatest(coalesce(p_limit, 100), 1), 300)
    ) x), '[]'::json);
end $$;

create or replace function public.admin_invite_create(p_token text, p_note text, p_role text default 'runner', p_max_uses int default 1, p_days int default 7)
returns json language plpgsql security definer set search_path = '' as $$
declare
  a app_private.users;
  v_alpha text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- sin 0/O ni 1/I
  v_bytes bytea := extensions.gen_random_bytes(12);
  v_code text := '';
  i int;
begin
  a := app_private.auth_admin(p_token);
  if p_role not in ('admin', 'runner') then raise exception 'role'; end if;
  for i in 0..11 loop
    v_code := v_code || substr(v_alpha, (get_byte(v_bytes, i) % 32) + 1, 1);
    if i in (3, 7) then v_code := v_code || '-'; end if;
  end loop;
  insert into app_private.invites(code_hash, code_hint, note, role, max_uses, expires_at, created_by)
  values (app_private.sha(v_code), right(v_code, 4), left(trim(coalesce(p_note, '')), 80), p_role,
          least(greatest(coalesce(p_max_uses, 1), 1), 50), now() + make_interval(days => least(greatest(coalesce(p_days, 7), 1), 90)), a.id);
  perform app_private.log(a.id, a.username, 'admin_invite_create', json_build_object('hint', right(v_code, 4), 'role', p_role, 'note', left(coalesce(p_note, ''), 80))::jsonb, null);
  return json_build_object('ok', true, 'code', v_code);
end $$;

create or replace function public.admin_invites(p_token text)
returns json language plpgsql security definer set search_path = '' as $$
declare a app_private.users;
begin
  a := app_private.auth_admin(p_token);
  return coalesce((
    select json_agg(row_to_json(x) order by x.created_at desc)
    from (
      select i.id, i.code_hint, i.note, i.role, i.max_uses, i.uses, i.expires_at, i.revoked, i.created_at,
             (select display_name from app_private.users b where b.id = i.created_by) as created_by,
             coalesce((select json_agg(u.display_name order by u.created_at) from app_private.users u where u.invite_id = i.id), '[]'::json) as used_by
      from app_private.invites i
      where i.created_at > now() - interval '180 days' or (not i.revoked and i.uses < i.max_uses and i.expires_at > now())
    ) x), '[]'::json);
end $$;

create or replace function public.admin_invite_revoke(p_token text, p_id uuid)
returns json language plpgsql security definer set search_path = '' as $$
declare a app_private.users; i app_private.invites;
begin
  a := app_private.auth_admin(p_token);
  update app_private.invites set revoked = true where id = p_id returning * into i;
  if found then
    perform app_private.log(a.id, a.username, 'admin_invite_revoke', json_build_object('hint', i.code_hint)::jsonb, null);
  end if;
  return json_build_object('ok', found);
end $$;


-- ---------------------------------------------------------------- Strava
-- Estado visible para la app (sin claves).
create or replace function public.strava_status(p_token text)
returns json language plpgsql security definer set search_path = '' as $$
declare u app_private.users; l app_private.strava_links;
begin
  u := app_private.auth(p_token);
  select * into l from app_private.strava_links where user_id = u.id;
  if not found then return json_build_object('linked', false); end if;
  return json_build_object('linked', true, 'athlete', l.athlete_name, 'linked_at', l.linked_at, 'last_sync', l.last_sync);
end $$;

-- Solo para la Edge Function (service_role). Comprueban la sesión del usuario.
create or replace function public.strava_srv_get(p_token text)
returns json language plpgsql security definer set search_path = '' as $$
declare u app_private.users; l app_private.strava_links;
begin
  u := app_private.auth(p_token);
  select * into l from app_private.strava_links where user_id = u.id;
  if not found then return null; end if;
  return json_build_object('athlete_id', l.athlete_id, 'access_token', l.access_token, 'refresh_token', l.refresh_token,
                           'expires_at', l.expires_at, 'last_sync', l.last_sync);
end $$;

create or replace function public.strava_srv_save(p_token text, p_link jsonb)
returns json language plpgsql security definer set search_path = '' as $$
declare u app_private.users; v_new boolean;
begin
  u := app_private.auth(p_token);
  if jsonb_typeof(p_link) <> 'object' then raise exception 'bad_data'; end if;
  v_new := p_link ? 'athlete_id';
  if v_new then
    insert into app_private.strava_links(user_id, athlete_id, athlete_name, access_token, refresh_token, expires_at, scope)
    values (u.id, (p_link->>'athlete_id')::bigint, left(coalesce(p_link->>'athlete_name', ''), 80), p_link->>'access_token',
            p_link->>'refresh_token', (p_link->>'expires_at')::bigint, left(coalesce(p_link->>'scope', ''), 200))
    on conflict (user_id) do update
       set athlete_id = excluded.athlete_id, athlete_name = excluded.athlete_name, access_token = excluded.access_token,
           refresh_token = excluded.refresh_token, expires_at = excluded.expires_at, scope = excluded.scope,
           linked_at = now(), last_sync = null;
    perform app_private.log(u.id, u.username, 'strava_link', json_build_object('athlete', p_link->>'athlete_id')::jsonb, null);
  else
    update app_private.strava_links
       set access_token = coalesce(p_link->>'access_token', access_token),
           refresh_token = coalesce(p_link->>'refresh_token', refresh_token),
           expires_at = coalesce((p_link->>'expires_at')::bigint, expires_at),
           last_sync = case when p_link ? 'last_sync' then now() else last_sync end
     where user_id = u.id;
  end if;
  return json_build_object('ok', true);
end $$;

create or replace function public.strava_srv_delete(p_token text, p_reason text default 'user')
returns json language plpgsql security definer set search_path = '' as $$
declare u app_private.users;
begin
  u := app_private.auth(p_token);
  delete from app_private.strava_links where user_id = u.id;
  if found then
    perform app_private.log(u.id, u.username, 'strava_unlink', json_build_object('reason', left(p_reason, 20))::jsonb, null);
  end if;
  return json_build_object('ok', found);
end $$;

-- -------------------------------------------------------------- permisos
-- Nadie toca las tablas directamente; solo estas funciones.
revoke all on all tables in schema app_private from public;
revoke all on all functions in schema app_private from public;
do $$
declare f text;
begin
  foreach f in array array[
    'auth_login(text,text,boolean,text)', 'auth_logout(text)', 'auth_me(text)', 'auth_change_password(text,text,text)',
    'invite_check(text)', 'auth_register(text,text,text,text,text)',
    'state_get(text)', 'state_put(text,jsonb,jsonb,integer)', 'log_events(text,jsonb,text)',
    'admin_users(text)', 'admin_user_save(text,uuid,text,text,text,boolean,text)', 'admin_user_delete(text,uuid)',
    'admin_user_logout(text,uuid)', 'admin_user_state(text,uuid)', 'admin_events(text,uuid,text,bigint,integer)',
    'admin_invite_create(text,text,text,integer,integer)', 'admin_invites(text)', 'admin_invite_revoke(text,uuid)',
    'strava_status(text)'
  ] loop
    execute format('revoke all on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('grant execute on function public.%s to anon, authenticated', f);
    end if;
  end loop;
end $$;
-- Las de la Edge Function: solo service_role.
do $$
declare f text;
begin
  foreach f in array array['strava_srv_get(text)', 'strava_srv_save(text,jsonb)', 'strava_srv_delete(text,text)'] loop
    execute format('revoke all on function public.%s from public', f);
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant execute on function public.%s to service_role', f);
    end if;
  end loop;
end $$;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant usage on schema public to service_role;
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    grant usage on schema public to anon, authenticated;
  end if;
end $$;

-- Para crear el primer administrador (o cualquier usuario) desde el SQL Editor:
--   select app_private.seed_user('jose', 'Jose', 'contraseña-larga', 'admin');
create or replace function app_private.seed_user(p_username text, p_name text, p_password text, p_role text default 'runner')
returns text language plpgsql as $$
declare v_name text := app_private.norm_username(p_username);
begin
  perform app_private.check_password(p_password);
  insert into app_private.users(username, display_name, pass_hash, role)
  values (v_name, p_name, extensions.crypt(p_password, extensions.gen_salt('bf', 10)), p_role)
  on conflict (username) do update
     set display_name = excluded.display_name, pass_hash = excluded.pass_hash, role = excluded.role,
         active = true, failed_count = 0, locked_until = null, updated_at = now();
  return v_name;
end $$;
revoke all on function app_private.seed_user(text, text, text, text) from public;
