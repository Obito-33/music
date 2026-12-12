-- TysonMusic Phase 2: invite-only authentication and profile bootstrap.
-- Run after database/schema.sql in the Supabase SQL Editor.
-- Before running this migration, create the first owner account in Supabase
-- Dashboard > Authentication > Users > Add user. Existing auth users are
-- backfilled below; promote that first account to admin in the final step.

create or replace function public.tysonmusic_validate_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite_row public.invitations%rowtype;
  invite_code_input text;
  username_input text;
begin
  invite_code_input := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));
  username_input := lower(trim(coalesce(new.raw_user_meta_data ->> 'username', '')));

  if invite_code_input = '' then
    raise exception 'An invitation code is required to create a TysonMusic account.';
  end if;

  if username_input !~ '^[a-z0-9_]{3,24}$' then
    raise exception 'Username must be 3–24 characters using letters, numbers, or underscore.';
  end if;

  select * into invite_row
  from public.invitations
  where code = invite_code_input
  for update;

  if not found
     or invite_row.revoked_at is not null
     or (invite_row.expires_at is not null and invite_row.expires_at <= now())
     or invite_row.uses >= invite_row.max_uses then
    raise exception 'This invitation code is invalid, expired, revoked, or already used.';
  end if;

  if exists (select 1 from public.profiles where username = username_input) then
    raise exception 'That username is already taken.';
  end if;

  update public.invitations
  set uses = uses + 1
  where id = invite_row.id;

  return new;
end;
$$;

create or replace function public.tysonmusic_create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  username_input text;
  display_name_input text;
begin
  username_input := lower(trim(coalesce(new.raw_user_meta_data ->> 'username', 'listener_' || left(replace(new.id::text, '-', ''), 12))));
  display_name_input := trim(coalesce(new.raw_user_meta_data ->> 'display_name', username_input));

  insert into public.profiles (id, username, display_name, is_admin)
  values (new.id, username_input, display_name_input, false)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists tysonmusic_validate_signup on auth.users;
create trigger tysonmusic_validate_signup
before insert on auth.users
for each row execute function public.tysonmusic_validate_signup();

drop trigger if exists tysonmusic_create_profile on auth.users;
create trigger tysonmusic_create_profile
after insert on auth.users
for each row execute function public.tysonmusic_create_profile();

-- Backfill profiles for accounts that existed before this migration.
insert into public.profiles (id, username, display_name, is_admin)
select
  u.id,
  'listener_' || left(replace(u.id::text, '-', ''), 12),
  coalesce(nullif(u.raw_user_meta_data ->> 'display_name', ''), 'Listener'),
  false
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null
on conflict (id) do nothing;

-- Profiles are created only by the trusted auth trigger, never by clients.
drop policy if exists "users insert own profile" on public.profiles;

-- Prevent users from changing their own role or identity key.
create or replace function public.tysonmusic_protect_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id or new.is_admin is distinct from old.is_admin then
    raise exception 'Profile identity and administrator role cannot be changed by the client.';
  end if;
  return new;
end;
$$;

drop trigger if exists tysonmusic_protect_profile_role on public.profiles;
create trigger tysonmusic_protect_profile_role
before update on public.profiles
for each row execute function public.tysonmusic_protect_profile_role();

-- Invitation codes can only be created by administrators through this RPC.
create or replace function public.tysonmusic_create_invitation(
  p_max_uses integer default 1,
  p_expires_at timestamptz default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  generated_code text;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles where id = auth.uid() and is_admin = true
  ) then
    raise exception 'Only TysonMusic administrators can create invitations.';
  end if;
  if p_max_uses < 1 or p_max_uses > 50 then
    raise exception 'Invitation use limit must be between 1 and 50.';
  end if;

  generated_code := upper(left(replace(gen_random_uuid()::text, '-', ''), 12));
  insert into public.invitations (code, created_by, max_uses, expires_at)
  values (generated_code, auth.uid(), p_max_uses, p_expires_at);
  return generated_code;
end;
$$;

revoke all on function public.tysonmusic_create_invitation(integer, timestamptz) from public;
grant execute on function public.tysonmusic_create_invitation(integer, timestamptz) to authenticated;

-- Admin bootstrap: after this migration, run this once with the email you
-- created in the Supabase Dashboard. Replace the value before executing.
-- update public.profiles p
-- set is_admin = true
-- from auth.users u
-- where p.id = u.id and u.email = 'YOUR_OWNER_EMAIL';

-- Invitations stay private; no client SELECT/INSERT/UPDATE policies are added.
alter table public.invitations enable row level security;
