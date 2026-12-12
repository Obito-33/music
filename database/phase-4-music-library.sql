-- TysonMusic Phase 4: public/private playlist visibility and private audio storage.
-- Run after schema.sql, phase-2-auth.sql and phase-3-security.sql.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('music-files','music-files',false,52428800,array['audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/x-wav','audio/flac','audio/ogg','audio/webm'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Users upload own music files" on storage.objects;
create policy "Users upload own music files" on storage.objects for insert to authenticated
with check (bucket_id='music-files' and (storage.foldername(name))[1]=(select auth.uid()::text));
drop policy if exists "Users read own music files" on storage.objects;
create policy "Users read own music files" on storage.objects for select to authenticated
using (bucket_id='music-files' and (storage.foldername(name))[1]=(select auth.uid()::text));
drop policy if exists "Users delete own music files" on storage.objects;
create policy "Users delete own music files" on storage.objects for delete to authenticated
using (bucket_id='music-files' and (storage.foldername(name))[1]=(select auth.uid()::text));

alter table public.playlists drop constraint if exists playlists_visibility_check;
alter table public.playlists add constraint playlists_visibility_check check (visibility in ('private','public','friends','circle'));
drop policy if exists "users manage own playlists" on public.playlists;
create policy "users manage own playlists" on public.playlists for all to authenticated
using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
drop policy if exists "public playlists readable" on public.playlists;
create policy "public playlists readable" on public.playlists for select to authenticated
using (visibility='public' or owner_id=(select auth.uid()));

drop policy if exists "playlist owners read playlist songs" on public.playlist_songs;
create policy "playlist songs visible to owner or public" on public.playlist_songs for select to authenticated
using (exists(select 1 from public.playlists p where p.id=playlist_id and (p.owner_id=(select auth.uid()) or p.visibility='public')));
drop policy if exists "playlist owners manage playlist songs" on public.playlist_songs;
create policy "playlist owners manage playlist songs" on public.playlist_songs for all to authenticated
using (exists(select 1 from public.playlists p where p.id=playlist_id and p.owner_id=(select auth.uid())))
with check (exists(select 1 from public.playlists p where p.id=playlist_id and p.owner_id=(select auth.uid())));

-- Public playlists never expose private audio files; only the owner can access their uploads.
drop policy if exists "read approved circle songs" on public.songs;
create policy "read own or approved shareable songs" on public.songs for select to authenticated
using (uploaded_by=(select auth.uid()) or (approved_at is not null and visibility in ('public_domain','licensed','circle')));
drop policy if exists "users insert own songs" on public.songs;
create policy "users insert own songs" on public.songs for insert to authenticated
with check (uploaded_by=(select auth.uid()) and visibility='private');
