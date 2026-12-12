-- TysonMusic Phase 3: tighten friendship update permissions.
-- Run after database/schema.sql and database/phase-2-auth.sql.
-- Only the request recipient may accept or block a pending request.
-- Neither participant may rewrite the requester/addressee IDs.

create or replace function public.tysonmusic_guard_friendship_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null or auth.uid() <> old.addressee_id then
    raise exception 'Only the recipient can respond to a friend request.';
  end if;

  if new.requester_id is distinct from old.requester_id
     or new.addressee_id is distinct from old.addressee_id then
    raise exception 'Friendship participants cannot be changed.';
  end if;

  if old.status <> 'pending' or new.status not in ('accepted', 'blocked') then
    raise exception 'Only pending requests can be accepted or blocked.';
  end if;

  return new;
end;
$$;

drop trigger if exists tysonmusic_guard_friendship_update on public.friendships;
create trigger tysonmusic_guard_friendship_update
before update on public.friendships
for each row execute function public.tysonmusic_guard_friendship_update();

drop policy if exists "participants update friendship" on public.friendships;
drop policy if exists "addressee responds to friend request" on public.friendships;
create policy "addressee responds to friend request"
on public.friendships
for update
to authenticated
using (auth.uid() = addressee_id and status = 'pending')
with check (auth.uid() = addressee_id and status in ('accepted', 'blocked'));
