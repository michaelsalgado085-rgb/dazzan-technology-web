-- Solo para pruebas locales y CI. NUNCA se ejecuta en Supabase: alla estas
-- piezas ya existen. Imita lo minimo que usan las migraciones: los roles de la
-- API, la tabla de usuarios y auth.uid().

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  -- La llave secreta del servidor entra como service_role: pasa por encima
  -- de RLS, pero igual necesita permiso sobre cada tabla y funcion.
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end
$$;

create schema if not exists auth;
grant usage on schema auth to anon, authenticated;

create table if not exists auth.users (id uuid primary key);
-- La semilla del administrador busca al usuario por su correo.
alter table auth.users add column if not exists email text;

-- La semilla del ambiente de prueba crea su usuario con las columnas que
-- Supabase Auth lee al iniciar sesion.
alter table auth.users
  add column if not exists instance_id uuid,
  add column if not exists aud text,
  add column if not exists role text,
  add column if not exists encrypted_password text,
  add column if not exists email_confirmed_at timestamptz,
  add column if not exists raw_app_meta_data jsonb,
  add column if not exists raw_user_meta_data jsonb,
  add column if not exists created_at timestamptz,
  add column if not exists updated_at timestamptz,
  add column if not exists confirmation_token text,
  add column if not exists email_change text,
  add column if not exists email_change_token_new text,
  add column if not exists recovery_token text;

create table if not exists auth.identities (
  id uuid primary key default gen_random_uuid(),
  provider_id text not null,
  user_id uuid not null references auth.users (id),
  identity_data jsonb not null,
  provider text not null,
  last_sign_in_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  unique (provider_id, provider)
);

-- En Supabase, pgcrypto (crypt, gen_salt) vive en el esquema extensions.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- Supabase lee el usuario del token; aqui se lee de una variable de sesion.
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

-- Lo minimo de Storage: los buckets y la tabla de objetos con RLS activo.
create schema if not exists storage;
grant usage on schema storage to anon, authenticated;

create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);

create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text not null
);

alter table storage.objects enable row level security;
grant select, insert, delete on storage.objects to anon, authenticated;
