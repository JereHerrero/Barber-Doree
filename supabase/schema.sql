-- =====================================================================
-- Barber — esquema multi-local (pegar entero en Supabase → SQL Editor)
-- Toda tabla de negocio lleva shop_id. Las FKs compuestas (shop_id, id)
-- impiden que un turno/log apunte a un barbero/cliente de OTRO local.
-- =====================================================================

-- Extensiones -----------------------------------------------------------
create extension if not exists btree_gist with schema extensions; -- exclusión con "=" sobre uuid
create extension if not exists pgcrypto   with schema extensions; -- hash del PIN (bcrypt)

-- Tipos -----------------------------------------------------------------
do $$ begin
  create type appointment_status as enum ('confirmed', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type loyalty_action as enum ('stamp', 'redeem');
exception when duplicate_object then null; end $$;

-- =====================================================================
-- Tablas
-- =====================================================================

create table if not exists shops (
  id                  uuid primary key default gen_random_uuid(),
  slug                text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name                text not null,
  address             text,
  phone               text,
  timezone            text not null default 'America/Argentina/Buenos_Aires',
  pin_hash            text not null,                -- bcrypt; nunca exponer al cliente
  loyalty_goal_visits int  not null default 6 check (loyalty_goal_visits > 0),
  loyalty_reward_text text not null default 'Corte gratis',
  opening_hours       text,                         -- solo informativo; la disponibilidad sale de barbers.work_days
  cancellation_notice_hours int check (cancellation_notice_hours >= 0),
  created_at          timestamptz not null default now()
);

-- Migración para bases creadas antes de opening_hours / cancellation_notice_hours:
alter table shops add column if not exists opening_hours text;
alter table shops add column if not exists cancellation_notice_hours int check (cancellation_notice_hours >= 0);

-- work_days: horario por día de la semana. Día ausente o null = no trabaja.
-- Ej: {"mon":{"start":"09:00","end":"18:00"}, "sat":{"start":"09:00","end":"13:00"}}
create table if not exists barbers (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references shops(id) on delete cascade,
  name       text not null,
  photo_url  text,
  is_active  boolean not null default true,
  work_days  jsonb not null default '{}'::jsonb check (jsonb_typeof(work_days) = 'object'),
  created_at timestamptz not null default now(),
  unique (shop_id, id)
);

create table if not exists services (
  id               uuid primary key default gen_random_uuid(),
  shop_id          uuid not null references shops(id) on delete cascade,
  name             text not null,
  price            numeric(10,2) not null default 0 check (price >= 0),
  duration_minutes int not null check (duration_minutes > 0 and duration_minutes <= 600),
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  unique (shop_id, id)
);

-- Qué barbero hace qué servicio (barbero "habilitado").
create table if not exists barber_services (
  shop_id    uuid not null,
  barber_id  uuid not null,
  service_id uuid not null,
  primary key (barber_id, service_id),
  foreign key (shop_id, barber_id)  references barbers(shop_id, id)  on delete cascade,
  foreign key (shop_id, service_id) references services(shop_id, id) on delete cascade
);

create table if not exists customers (
  id           uuid primary key default gen_random_uuid(),
  shop_id      uuid not null references shops(id) on delete cascade,
  name         text not null,
  whatsapp     text not null check (whatsapp ~ '^\+?[0-9]{8,15}$'), -- normalizado en el server
  qr_token     text not null unique default replace(gen_random_uuid()::text, '-', ''),
  stamps_count int  not null default 0 check (stamps_count >= 0),
  created_at   timestamptz not null default now(),
  unique (shop_id, whatsapp),
  unique (shop_id, id)
);

create table if not exists appointments (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null,
  barber_id   uuid not null,
  service_id  uuid not null,
  customer_id uuid not null,
  start_time  timestamptz not null,
  end_time    timestamptz not null,   -- lo calcula el trigger: start + duración del servicio
  status      appointment_status not null default 'confirmed',
  created_at  timestamptz not null default now(),
  check (end_time > start_time),
  foreign key (shop_id, barber_id)   references barbers(shop_id, id)   on delete cascade,
  foreign key (shop_id, service_id)  references services(shop_id, id)  on delete restrict,
  foreign key (shop_id, customer_id) references customers(shop_id, id) on delete cascade,
  -- Prohibido superponer turnos activos del mismo barbero: [inicio, fin)
  constraint appointments_no_overlap exclude using gist (
    barber_id with =,
    tstzrange(start_time, end_time, '[)') with &&
  ) where (status <> 'cancelled')
);

create table if not exists loyalty_logs (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null,
  customer_id uuid not null,
  action      loyalty_action not null,
  notes       text,
  created_at  timestamptz not null default now(),
  foreign key (shop_id, customer_id) references customers(shop_id, id) on delete cascade
);

-- =====================================================================
-- Índices (las FKs no crean índices solas)
-- =====================================================================
create index if not exists barbers_shop_idx          on barbers (shop_id) where is_active;
create index if not exists services_shop_idx         on services (shop_id) where is_active;
create index if not exists barber_services_svc_idx   on barber_services (shop_id, service_id);
create index if not exists customers_shop_name_idx   on customers (shop_id, lower(name));
create index if not exists appointments_barber_idx   on appointments (shop_id, barber_id, start_time);
create index if not exists appointments_customer_idx on appointments (shop_id, customer_id, start_time desc);
create index if not exists appointments_service_idx  on appointments (shop_id, service_id);
create index if not exists loyalty_logs_customer_idx on loyalty_logs (shop_id, customer_id, created_at desc);

-- =====================================================================
-- Trigger de turnos: calcula end_time y valida que el barbero
-- esté activo y habilitado para el servicio.
-- =====================================================================
create or replace function appointments_before_write()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_duration int;
begin
  select duration_minutes into v_duration
  from services
  where id = new.service_id and shop_id = new.shop_id and is_active;

  if v_duration is null then
    raise exception 'Servicio inexistente o inactivo' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from barbers b
    join barber_services bs on bs.barber_id = b.id and bs.service_id = new.service_id
    where b.id = new.barber_id and b.shop_id = new.shop_id and b.is_active
  ) then
    raise exception 'El barbero no está habilitado para este servicio' using errcode = 'P0001';
  end if;

  new.end_time := new.start_time + make_interval(mins => v_duration);
  return new;
end;
$$;

drop trigger if exists appointments_before_write on appointments;
create trigger appointments_before_write
  before insert or update of start_time, service_id, barber_id on appointments
  for each row execute function appointments_before_write();

-- =====================================================================
-- PIN del panel (se valida en la base; el server lo llama con service role)
-- =====================================================================
create or replace function verify_shop_pin(p_shop_id uuid, p_pin text)
returns boolean
language sql
stable
security definer
set search_path = public, extensions
as $$
  select exists (
    select 1 from shops
    where id = p_shop_id and pin_hash = crypt(p_pin, pin_hash)
  );
$$;

create or replace function set_shop_pin(p_shop_id uuid, p_pin text)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  update shops set pin_hash = crypt(p_pin, gen_salt('bf')) where id = p_shop_id;
$$;

revoke all on function verify_shop_pin(uuid, text) from public, anon, authenticated;
revoke all on function set_shop_pin(uuid, text)    from public, anon, authenticated;
grant execute on function verify_shop_pin(uuid, text) to service_role;
grant execute on function set_shop_pin(uuid, text)    to service_role;

-- =====================================================================
-- Fidelidad: sumar sello / canjear premio en UNA transacción (sello + log).
-- El incremento es atómico: dos escaneos simultáneos no pisan el contador.
-- Devuelven los sellos resultantes, o null si no aplica (cliente de otro
-- local / inexistente, o sellos insuficientes para canjear).
-- =====================================================================
create or replace function loyalty_add_stamp(p_shop_id uuid, p_customer_id uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stamps int;
begin
  update customers set stamps_count = stamps_count + 1
  where id = p_customer_id and shop_id = p_shop_id
  returning stamps_count into v_stamps;

  if v_stamps is null then return null; end if;

  insert into loyalty_logs (shop_id, customer_id, action)
  values (p_shop_id, p_customer_id, 'stamp');
  return v_stamps;
end;
$$;

create or replace function loyalty_redeem(p_shop_id uuid, p_customer_id uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_goal   int;
  v_stamps int;
begin
  select loyalty_goal_visits into v_goal from shops where id = p_shop_id;

  -- Descuenta la meta: si tenía de más, el resto queda para la próxima tarjeta.
  update customers set stamps_count = stamps_count - v_goal
  where id = p_customer_id and shop_id = p_shop_id and stamps_count >= v_goal
  returning stamps_count into v_stamps;

  if v_stamps is null then return null; end if;

  insert into loyalty_logs (shop_id, customer_id, action, notes)
  values (p_shop_id, p_customer_id, 'redeem', format('Canje: -%s sellos, quedan %s', v_goal, v_stamps));
  return v_stamps;
end;
$$;

revoke all on function loyalty_add_stamp(uuid, uuid) from public, anon, authenticated;
revoke all on function loyalty_redeem(uuid, uuid)    from public, anon, authenticated;
grant execute on function loyalty_add_stamp(uuid, uuid) to service_role;
grant execute on function loyalty_redeem(uuid, uuid)    to service_role;

-- =====================================================================
-- Permisos de tabla: los proyectos nuevos de Supabase no dan GRANT
-- automático a los roles de la API. El server (service role) necesita
-- acceso; anon/authenticated quedan sin permisos (además de RLS).
-- =====================================================================
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;

-- =====================================================================
-- RLS: habilitado en todo y SIN políticas → anon/authenticated no ven nada.
-- El server usa createServiceClient() (service role ignora RLS) y siempre
-- filtra por shop_id. Si más adelante querés leer catálogo con la anon key,
-- descomentá las políticas de abajo.
-- =====================================================================
alter table shops           enable row level security;
alter table barbers         enable row level security;
alter table services        enable row level security;
alter table barber_services enable row level security;
alter table customers       enable row level security;
alter table appointments    enable row level security;
alter table loyalty_logs    enable row level security;

-- create policy "public read active barbers" on barbers
--   for select to anon using (is_active);
-- create policy "public read active services" on services
--   for select to anon using (is_active);
-- create policy "public read barber_services" on barber_services
--   for select to anon using (true);
-- shops tiene pin_hash: NO crear una policy de select directa sobre la tabla.
-- Si hace falta, exponer una vista sin pin_hash:
-- create view public_shops with (security_invoker = false) as
--   select id, slug, name, address, phone, timezone, loyalty_goal_visits, loyalty_reward_text,
--          opening_hours, cancellation_notice_hours from shops;
-- grant select on public_shops to anon;

-- =====================================================================
-- Fotos (galería y barberos). Lectura pública; solo sube el servidor con
-- service role: no hace falta crear policies.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shop-photos', 'shop-photos', true, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

-- =====================================================================
-- SEED OPCIONAL (descomentar para cargar un local de ejemplo). PIN: 1234
-- =====================================================================
-- with shop as (
--   insert into shops (slug, name, address, phone, pin_hash, loyalty_goal_visits, loyalty_reward_text,
--                      opening_hours, cancellation_notice_hours)
--   values ('barberia-rodri', 'Barbe Dorée', '25 de Mayo 1452, Dock Sud', '+54 9 11 6371-7322',
--           extensions.crypt('1234', extensions.gen_salt('bf')), 6, 'Corte gratis',
--           'Lunes a sábado, 09:30 a 20:30', 2)
--   returning id
-- ),
-- new_barbers as (
--   insert into barbers (shop_id, name, work_days)
--   select shop.id, b.name, b.work_days::jsonb from shop, (values
--     ('Rodri', '{"tue":{"start":"10:00","end":"20:00"},"wed":{"start":"10:00","end":"20:00"},"thu":{"start":"10:00","end":"20:00"},"fri":{"start":"10:00","end":"20:00"},"sat":{"start":"09:00","end":"14:00"}}'),
--     ('Mati',  '{"mon":{"start":"09:00","end":"18:00"},"tue":{"start":"09:00","end":"18:00"},"wed":{"start":"09:00","end":"18:00"},"thu":{"start":"09:00","end":"18:00"},"fri":{"start":"09:00","end":"18:00"}}')
--   ) as b(name, work_days)
--   returning id, shop_id, name
-- ),
-- new_services as (
--   insert into services (shop_id, name, price, duration_minutes)
--   select shop.id, s.name, s.price, s.duration from shop, (values
--     ('Corte',           8000,  40),
--     ('Corte + Barba',   11000, 60),
--     ('Color/Claritos',  25000, 120)
--   ) as s(name, price, duration)
--   returning id, shop_id, name
-- )
-- -- Rodri hace todo; Mati no hace Color/Claritos.
-- insert into barber_services (shop_id, barber_id, service_id)
-- select b.shop_id, b.id, s.id
-- from new_barbers b cross join new_services s
-- where b.name = 'Rodri' or s.name <> 'Color/Claritos';

-- =====================================================================
-- DATOS OFICIALES DEL LOCAL (correr una vez sobre una base existente)
-- =====================================================================
-- update shops set
--   name = 'Barbe Dorée', address = '25 de Mayo 1452, Dock Sud', phone = '+54 9 11 6371-7322',
--   opening_hours = 'Lunes a sábado, 09:30 a 20:30', cancellation_notice_hours = 2
-- where slug = 'barberia-rodri';
--
-- Catálogo sin duplicados: un solo servicio activo por nombre en cada local.
-- (Se desactiva en vez de borrar: los turnos históricos lo referencian.)
-- update services s set is_active = false
-- where s.is_active and exists (
--   select 1 from services o
--   where o.shop_id = s.shop_id and o.is_active and lower(trim(o.name)) = lower(trim(s.name))
--     and o.created_at < s.created_at
-- );
