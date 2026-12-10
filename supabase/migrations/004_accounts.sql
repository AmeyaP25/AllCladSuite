-- Login accounts, section access by role, and a single administrator.
-- The sample employee roster is removed so the plant enters its own people.

delete from employees;

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('admin', 'manager', 'worker')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists role_access (
  role text not null check (role in ('manager', 'worker')),
  section text not null,
  primary key (role, section)
);

insert into role_access (role, section) values
  ('manager', 'training.dashboard'),
  ('manager', 'training.curriculum'),
  ('manager', 'training.roster'),
  ('manager', 'training.matrix'),
  ('manager', 'training.compliance'),
  ('manager', 'training.guide'),
  ('manager', 'cutsheets.overview'),
  ('manager', 'cutsheets.inventory'),
  ('manager', 'cutsheets.match'),
  ('manager', 'cutsheets.locations'),
  ('manager', 'cutsheets.history'),
  ('manager', 'cutsheets.reports'),
  ('worker', 'training.dashboard'),
  ('worker', 'training.curriculum'),
  ('worker', 'training.matrix'),
  ('worker', 'cutsheets.overview'),
  ('worker', 'cutsheets.inventory'),
  ('worker', 'cutsheets.match'),
  ('worker', 'cutsheets.locations')
on conflict do nothing;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and active
  );
$$;

create or replace function public.admin_create_account(p_email text, p_password text, p_name text, p_role text)
returns uuid
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  uid uuid := gen_random_uuid();
  new_email text := lower(trim(p_email));
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can create accounts';
  end if;
  if p_role not in ('manager', 'worker') then
    raise exception 'Role must be manager or worker';
  end if;
  if coalesce(trim(p_name), '') = '' then
    raise exception 'Enter the person''s name';
  end if;
  if new_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address';
  end if;
  if length(p_password) < 8 then
    raise exception 'Password must be at least 8 characters';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000',
    uid, 'authenticated', 'authenticated', new_email,
    crypt(p_password, gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', trim(p_name)),
    now(), now(),
    '', '', '', ''
  );

  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), uid,
    jsonb_build_object('sub', uid::text, 'email', new_email, 'email_verified', true),
    'email', uid::text, now(), now(), now()
  );

  insert into public.profiles (id, full_name, role) values (uid, trim(p_name), p_role);
  return uid;
exception when unique_violation then
  raise exception 'An account with that email already exists';
end $$;

create or replace function public.admin_update_account(p_id uuid, p_name text, p_role text, p_active boolean)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  current_role text;
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can change accounts';
  end if;
  select role into current_role from public.profiles where id = p_id;
  if current_role is null then
    raise exception 'Account not found';
  end if;
  if current_role = 'admin' then
    raise exception 'The administrator account is not changed here';
  end if;
  if p_role not in ('manager', 'worker') then
    raise exception 'Role must be manager or worker';
  end if;
  if coalesce(trim(p_name), '') = '' then
    raise exception 'Enter the person''s name';
  end if;
  update public.profiles set full_name = trim(p_name), role = p_role, active = p_active where id = p_id;
  update auth.users
    set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('full_name', trim(p_name)),
        updated_at = now()
  where id = p_id;
end $$;

create or replace function public.admin_set_password(p_id uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  current_role text;
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can reset passwords';
  end if;
  if length(p_password) < 8 then
    raise exception 'Password must be at least 8 characters';
  end if;
  select role into current_role from public.profiles where id = p_id;
  if current_role is null then
    raise exception 'Account not found';
  end if;
  if current_role = 'admin' then
    raise exception 'Change your own password from the account menu';
  end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where id = p_id;
end $$;

create or replace function public.admin_list_accounts()
returns table (id uuid, full_name text, role text, active boolean, email text, last_sign_in_at timestamptz, created_at timestamptz)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can view accounts';
  end if;
  return query
    select p.id, p.full_name, p.role, p.active, u.email::text, u.last_sign_in_at, p.created_at
    from public.profiles p
    join auth.users u on u.id = p.id
    order by case p.role when 'admin' then 0 when 'manager' then 1 else 2 end, p.full_name;
end $$;

create or replace function public.admin_set_access(p_role text, p_sections text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an administrator can change section access';
  end if;
  if p_role not in ('manager', 'worker') then
    raise exception 'Role must be manager or worker';
  end if;
  delete from public.role_access where role = p_role;
  insert into public.role_access (role, section)
  select p_role, s
  from unnest(coalesce(p_sections, array[]::text[])) s
  where s in (
    'training.dashboard', 'training.curriculum', 'training.roster', 'training.matrix', 'training.compliance', 'training.guide',
    'cutsheets.overview', 'cutsheets.inventory', 'cutsheets.match', 'cutsheets.locations', 'cutsheets.history', 'cutsheets.reports'
  );
end $$;

alter table profiles enable row level security;
alter table role_access enable row level security;

drop policy if exists profiles_read on profiles;
create policy profiles_read on profiles for select to authenticated using (id = auth.uid());

drop policy if exists role_access_read on role_access;
create policy role_access_read on role_access for select to anon, authenticated using (true);

grant select on profiles to authenticated;
grant select on role_access to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.admin_create_account(text, text, text, text) to authenticated;
grant execute on function public.admin_update_account(uuid, text, text, boolean) to authenticated;
grant execute on function public.admin_set_password(uuid, text) to authenticated;
grant execute on function public.admin_list_accounts() to authenticated;
grant execute on function public.admin_set_access(text, text[]) to authenticated;

revoke execute on function public.admin_create_account(text, text, text, text) from anon, public;
revoke execute on function public.admin_update_account(uuid, text, text, boolean) from anon, public;
revoke execute on function public.admin_set_password(uuid, text) from anon, public;
revoke execute on function public.admin_list_accounts() from anon, public;
revoke execute on function public.admin_set_access(text, text[]) from anon, public;

-- Seed the one administrator. Confirmed so they can sign in without an email link.
do $$
declare
  uid uuid := gen_random_uuid();
  admin_email text := 'administrator@allclad.com';
begin
  if exists (select 1 from auth.users u where lower(u.email) = admin_email) then
    return;
  end if;
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000',
    uid, 'authenticated', 'authenticated', admin_email,
    extensions.crypt('AllClad#1971', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Plant Administrator"}'::jsonb,
    now(), now(),
    '', '', '', ''
  );
  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), uid,
    jsonb_build_object('sub', uid::text, 'email', admin_email, 'email_verified', true),
    'email', uid::text, now(), now(), now()
  );
  insert into public.profiles (id, full_name, role) values (uid, 'Plant Administrator', 'admin');
end $$;
