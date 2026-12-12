-- TysonMusic initial schema. Run in Supabase SQL Editor.
-- This schema stores social/music metadata. Audio bytes belong in a private
-- music server or object store, never in Postgres rows.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (char_length(username) between 3 and 24),
  display_name text not null default 'Listener',
  avatar_url text,
  bio text not null default '',
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  created_by uuid not null references public.profiles(id) on delete cascade,
  max_uses integer not null default 1 check (max_uses > 0),
  uses integer not null default 0 check (uses >= 0),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','blocked')),
  created_at timestamptz not null default now(),
  unique(requester_id, addressee_id),
  check (requester_id <> addressee_id)
);

create table if not exists public.artists (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  image_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.albums (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid references public.artists(id) on delete set null,
  title text not null,
  artwork_url text,
  release_year integer,
  created_at timestamptz not null default now()
);

create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist_id uuid references public.artists(id) on delete set null,
  album_id uuid references public.albums(id) on delete set null,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  mime_type text,
  storage_key text not null unique,
  visibility text not null default 'private' check (visibility in ('private','circle','public_domain','licensed')),
  uploaded_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.playlists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '',
  visibility text not null default 'private' check (visibility in ('private','friends','circle')),
  collaborative boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.playlist_songs (
  playlist_id uuid not null references public.playlists(id) on delete cascade,
  song_id uuid not null references public.songs(id) on delete cascade,
  position integer not null default 0,
  added_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (playlist_id, song_id)
);

create table if not exists public.likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  song_id uuid not null references public.songs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, song_id)
);

create table if not exists public.listening_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  song_id uuid not null references public.songs(id) on delete cascade,
  played_at timestamptz not null default now()
);

create table if not exists public.listening_rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null default 'Listening room',
  host_id uuid not null references public.profiles(id) on delete cascade,
  current_song_id uuid references public.songs(id) on delete set null,
  is_playing boolean not null default false,
  position_seconds numeric(10,2) not null default 0,
  playback_started_at timestamptz,
  is_private boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.room_members (
  room_id uuid not null references public.listening_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.uploads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  original_filename text not null,
  storage_key text,
  status text not null default 'pending' check (status in ('pending','processing','approved','rejected')),
  rejection_reason text,
  created_at timestamptz not null default now()
);

create index if not exists songs_visibility_idx on public.songs(visibility, approved_at);
create index if not exists playlist_owner_idx on public.playlists(owner_id);
create index if not exists history_user_played_idx on public.listening_history(user_id, played_at desc);
create index if not exists room_code_idx on public.listening_rooms(code);

-- Enable RLS on all user-facing tables. Policies are deliberately conservative;
-- role-aware invite redemption and room host mutations will be added in backend RPCs.
alter table public.profiles enable row level security;
alter table public.invitations enable row level security;
alter table public.friendships enable row level security;
alter table public.artists enable row level security;
alter table public.albums enable row level security;
alter table public.albums enable row level security;
alter table public.songs enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_songs enable row level security;
alter table public.likes enable row level security;
alter table public.listening_history enable row level security;
alter table public.listening_rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.uploads enable row level security;

drop policy if exists "artists readable by authenticated" on public.artists;
create policy "artists readable by authenticated" on public.artists for select to authenticated using (true);
drop policy if exists "albums readable by authenticated" on public.albums;
create policy "albums readable by authenticated" on public.albums for select to authenticated using (true);

drop policy if exists "profiles visible to authenticated" on public.profiles;
create policy "profiles visible to authenticated" on public.profiles for select to authenticated using (true);
drop policy if exists "users update own profile" on public.profiles;
create policy "users update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "users insert own profile" on public.profiles;
create policy "users insert own profile" on public.profiles for insert to authenticated with check (auth.uid() = id);

drop policy if exists "friendship participants read" on public.friendships;
create policy "friendship participants read" on public.friendships for select to authenticated using (auth.uid() = requester_id or auth.uid() = addressee_id);
drop policy if exists "users send friend request" on public.friendships;
create policy "users send friend request" on public.friendships for insert to authenticated with check (auth.uid() = requester_id);
drop policy if exists "participants update friendship" on public.friendships;
create policy "participants update friendship" on public.friendships for update to authenticated using (auth.uid() = requester_id or auth.uid() = addressee_id) with check (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists "read approved circle songs" on public.songs;
create policy "read approved circle songs" on public.songs for select to authenticated using (approved_at is not null and visibility in ('circle','public_domain','licensed') or uploaded_by = auth.uid());
drop policy if exists "users read own uploads" on public.uploads;
create policy "users read own uploads" on public.uploads for select to authenticated using (user_id = auth.uid());
drop policy if exists "users create own upload requests" on public.uploads;
create policy "users create own upload requests" on public.uploads for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "users manage own playlists" on public.playlists;
create policy "users manage own playlists" on public.playlists for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "playlist owners read playlist songs" on public.playlist_songs;
create policy "playlist owners read playlist songs" on public.playlist_songs for select to authenticated using (exists (select 1 from public.playlists p where p.id = playlist_id and p.owner_id = auth.uid()));
drop policy if exists "playlist owners manage playlist songs" on public.playlist_songs;
create policy "playlist owners manage playlist songs" on public.playlist_songs for all to authenticated using (exists (select 1 from public.playlists p where p.id = playlist_id and p.owner_id = auth.uid())) with check (exists (select 1 from public.playlists p where p.id = playlist_id and p.owner_id = auth.uid()));

drop policy if exists "users manage own likes" on public.likes;
create policy "users manage own likes" on public.likes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "users manage own history" on public.listening_history;
create policy "users manage own history" on public.listening_history for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "room members read room" on public.listening_rooms;
create policy "room members read room" on public.listening_rooms for select to authenticated using (host_id = auth.uid() or exists (select 1 from public.room_members m where m.room_id = id and m.user_id = auth.uid()));
drop policy if exists "hosts create rooms" on public.listening_rooms;
create policy "hosts create rooms" on public.listening_rooms for insert to authenticated with check (host_id = auth.uid());
drop policy if exists "hosts update rooms" on public.listening_rooms;
create policy "hosts update rooms" on public.listening_rooms for update to authenticated using (host_id = auth.uid()) with check (host_id = auth.uid());
drop policy if exists "members read room membership" on public.room_members;
create policy "members read room membership" on public.room_members for select to authenticated using (user_id = auth.uid());
drop policy if exists "users join as themselves" on public.room_members;
create policy "users join as themselves" on public.room_members for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "users leave own rooms" on public.room_members;
create policy "users leave own rooms" on public.room_members for delete to authenticated using (user_id = auth.uid());

-- No public access to invitations, storage keys, or raw music files.
-- Add a signup trigger + secure invite redemption RPC before enabling public sign-up.