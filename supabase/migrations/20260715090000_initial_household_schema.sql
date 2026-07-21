begin;

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create type public.household_role as enum ('owner', 'member');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 30),
  created_at timestamptz not null default now()
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  timezone text not null default 'Asia/Shanghai' check (timezone = 'Asia/Shanghai'),
  created_at timestamptz not null default now()
);

create table public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  role public.household_role not null,
  slot smallint not null check (slot in (1, 2)),
  joined_at timestamptz not null default now(),
  unique (household_id, slot),
  unique (id, household_id),
  check ((role = 'owner' and slot = 1) or (role = 'member' and slot = 2))
);

create table public.chores (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  category text not null check (char_length(btrim(category)) between 1 and 30),
  icon text not null default 'tidy' check (icon in ('kitchen', 'clean', 'laundry', 'trash', 'tidy', 'water')),
  points numeric(5, 2) not null check (points between 0.5 and 99 and points * 2 = trunc(points * 2)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, household_id)
);

create table public.chore_records (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  chore_id uuid,
  chore_name_snapshot text not null,
  chore_category_snapshot text not null,
  total_points_snapshot numeric(5, 2) not null check (total_points_snapshot between 0.5 and 99),
  completed_at timestamptz not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, household_id),
  foreign key (chore_id, household_id) references public.chores(id, household_id) on delete set null (chore_id)
);

create table public.chore_record_members (
  record_id uuid not null,
  household_id uuid not null,
  household_member_id uuid not null,
  points_snapshot numeric(5, 2) not null check (points_snapshot > 0),
  primary key (record_id, household_member_id),
  foreign key (record_id, household_id) references public.chore_records(id, household_id) on delete cascade,
  foreign key (household_member_id, household_id) references public.household_members(id, household_id)
);

create table public.household_invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  code_hash text not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  revoked_at timestamptz,
  check (expires_at > created_at)
);

create table public.household_join_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  attempted_at timestamptz not null default now(),
  succeeded boolean not null
);

create index household_members_household_idx on public.household_members(household_id);
create index chores_household_idx on public.chores(household_id, updated_at desc);
create index chore_records_household_completed_idx on public.chore_records(household_id, completed_at desc, id desc);
create index chore_record_members_member_idx on public.chore_record_members(household_member_id, record_id);
create index household_invites_active_idx on public.household_invites(household_id, expires_at desc) where used_at is null and revoked_at is null;
create index household_join_attempts_rate_idx on public.household_join_attempts(user_id, attempted_at desc) where succeeded = false;

alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.chores enable row level security;
alter table public.chore_records enable row level security;
alter table public.chore_record_members enable row level security;
alter table public.household_invites enable row level security;
alter table public.household_join_attempts enable row level security;

create or replace function private.current_household_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select household_id from public.household_members where user_id = (select auth.uid()) limit 1
$$;

create or replace function private.is_household_member(target_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.household_members
    where household_id = target_household_id and user_id = (select auth.uid())
  )
$$;

create or replace function private.is_household_owner(target_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.household_members
    where household_id = target_household_id and user_id = (select auth.uid()) and role = 'owner'
  )
$$;

revoke all on function private.current_household_id() from public;
revoke all on function private.is_household_member(uuid) from public;
revoke all on function private.is_household_owner(uuid) from public;
grant execute on function private.current_household_id() to authenticated;
grant execute on function private.is_household_member(uuid) to authenticated;
grant execute on function private.is_household_owner(uuid) to authenticated;

create policy profiles_select_household on public.profiles
for select to authenticated
using (
  id = (select auth.uid()) or exists (
    select 1
    from public.household_members mine
    join public.household_members theirs on theirs.household_id = mine.household_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = profiles.id
  )
);

create policy profiles_insert_self on public.profiles
for insert to authenticated with check (id = (select auth.uid()));

create policy households_select_member on public.households
for select to authenticated using ((select private.is_household_member(id)));

create policy household_members_select_member on public.household_members
for select to authenticated using ((select private.is_household_member(household_id)));

create policy chores_select_member on public.chores
for select to authenticated using ((select private.is_household_member(household_id)));
create policy chores_insert_member on public.chores
for insert to authenticated with check ((select private.is_household_member(household_id)));
create policy chores_update_member on public.chores
for update to authenticated using ((select private.is_household_member(household_id))) with check ((select private.is_household_member(household_id)));
create policy chores_delete_member on public.chores
for delete to authenticated using ((select private.is_household_member(household_id)));

create policy chore_records_select_member on public.chore_records
for select to authenticated using ((select private.is_household_member(household_id)));

create policy chore_record_members_select_member on public.chore_record_members
for select to authenticated using (
  exists (
    select 1 from public.chore_records record
    where record.id = chore_record_members.record_id
      and (select private.is_household_member(record.household_id))
  )
);

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger chores_touch_updated_at before update on public.chores
for each row execute function private.touch_updated_at();
create trigger chore_records_touch_updated_at before update on public.chore_records
for each row execute function private.touch_updated_at();

create or replace function private.enforce_record_member_count()
returns trigger
language plpgsql
set search_path = ''
as $$
declare target_record_id uuid := coalesce(new.record_id, old.record_id);
declare participant_count integer;
begin
  if not exists (select 1 from public.chore_records where id = target_record_id) then return null; end if;
  select count(*) into participant_count from public.chore_record_members where record_id = target_record_id;
  if participant_count not between 1 and 2 then raise exception 'invalid_record_member_count'; end if;
  return null;
end;
$$;

create constraint trigger chore_record_members_count
after insert or update or delete on public.chore_record_members
deferrable initially deferred
for each row execute function private.enforce_record_member_count();

create or replace function private.broadcast_household_changed(target_household_id uuid, entity text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform realtime.send(
    jsonb_build_object('entity', entity, 'changed_at', now()),
    'household_changed',
    'household:' || target_household_id::text,
    true
  );
end;
$$;

create or replace function private.broadcast_chore_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.broadcast_household_changed(coalesce(new.household_id, old.household_id), 'chores');
  return coalesce(new, old);
end;
$$;

create trigger chores_broadcast after insert or update or delete on public.chores
for each row execute function private.broadcast_chore_change();

create or replace function public.create_household(household_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  new_household_id uuid;
begin
  if caller is null then raise exception 'authentication_required'; end if;
  if not exists (select 1 from public.profiles where id = caller) then raise exception 'profile_required'; end if;
  if exists (select 1 from public.household_members where user_id = caller) then raise exception 'already_in_household'; end if;
  if char_length(btrim(household_name)) not between 1 and 40 then raise exception 'invalid_household_name'; end if;

  insert into public.households(name) values (btrim(household_name)) returning id into new_household_id;
  insert into public.household_members(household_id, user_id, role, slot)
  values (new_household_id, caller, 'owner', 1);
  insert into public.chores(household_id, name, category, icon, points) values
    (new_household_id, '洗碗', '厨房', 'kitchen', 3),
    (new_household_id, '拖地', '清洁', 'clean', 5),
    (new_household_id, '洗衣服', '衣物', 'laundry', 4),
    (new_household_id, '倒垃圾', '日常', 'trash', 2),
    (new_household_id, '整理客厅', '整理', 'tidy', 3),
    (new_household_id, '清洁卫生间', '清洁', 'water', 6);
  return new_household_id;
end;
$$;

create or replace function public.create_household_invite()
returns table(code text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  target_household_id uuid;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  generated_code text := '';
  generated_expiry timestamptz := now() + interval '24 hours';
  i integer;
begin
  select household_id into target_household_id from public.household_members
  where user_id = caller and role = 'owner';
  if target_household_id is null then raise exception 'owner_required'; end if;
  if exists (select 1 from public.household_members where household_id = target_household_id and slot = 2) then
    raise exception 'household_unavailable';
  end if;
  update public.household_invites set revoked_at = now()
  where household_id = target_household_id and used_at is null and revoked_at is null;
  for i in 1..6 loop
    generated_code := generated_code || substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1);
  end loop;
  insert into public.household_invites(household_id, code_hash, created_by, expires_at)
  values (target_household_id, extensions.crypt(generated_code, extensions.gen_salt('bf', 10)), caller, generated_expiry);
  return query select generated_code, generated_expiry;
end;
$$;

create or replace function public.revoke_household_invite()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare target_household_id uuid;
begin
  select household_id into target_household_id from public.household_members
  where user_id = auth.uid() and role = 'owner';
  if target_household_id is null then raise exception 'owner_required'; end if;
  update public.household_invites set revoked_at = now()
  where household_id = target_household_id and used_at is null and revoked_at is null;
end;
$$;

create or replace function public.join_household(invite_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  normalized_code text := upper(btrim(invite_code));
  matched_invite public.household_invites%rowtype;
  target_household public.households%rowtype;
begin
  if caller is null then raise exception 'authentication_required'; end if;
  if not exists (select 1 from public.profiles where id = caller) then raise exception 'profile_required'; end if;
  if exists (select 1 from public.household_members where user_id = caller) then raise exception 'already_in_household'; end if;
  if (select count(*) from public.household_join_attempts where user_id = caller and not succeeded and attempted_at > now() - interval '15 minutes') >= 5 then
    raise exception 'too_many_attempts';
  end if;

  select * into matched_invite
  from public.household_invites invitation
  where invitation.used_at is null
    and invitation.revoked_at is null
    and invitation.expires_at > now()
    and extensions.crypt(normalized_code, invitation.code_hash) = invitation.code_hash
  order by invitation.created_at desc limit 1;

  if matched_invite.id is null then
    insert into public.household_join_attempts(user_id, succeeded) values (caller, false);
    return null;
  end if;

  select * into target_household from public.households where id = matched_invite.household_id for update;
  if exists (select 1 from public.household_members where household_id = matched_invite.household_id and slot = 2) then
    insert into public.household_join_attempts(user_id, succeeded) values (caller, false);
    return null;
  end if;

  insert into public.household_members(household_id, user_id, role, slot)
  values (matched_invite.household_id, caller, 'member', 2);
  update public.household_invites set used_at = now() where id = matched_invite.id and used_at is null;
  if not found then raise exception 'invalid_invite'; end if;
  insert into public.household_join_attempts(user_id, succeeded) values (caller, true);
  perform private.broadcast_household_changed(matched_invite.household_id, 'members');
  return matched_invite.household_id;
exception
  when unique_violation then
    raise exception 'invalid_invite';
end;
$$;

create or replace function private.validate_record_members(target_household_id uuid, member_ids uuid[])
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare normalized uuid[];
begin
  select array_agg(distinct member_id order by member_id) into normalized from unnest(member_ids) member_id;
  if coalesce(array_length(normalized, 1), 0) not between 1 and 2 then raise exception 'invalid_members'; end if;
  if (select count(*) from public.household_members where household_id = target_household_id and id = any(normalized)) <> array_length(normalized, 1) then
    raise exception 'invalid_members';
  end if;
  return normalized;
end;
$$;

create or replace function public.create_chore_record(chore_id uuid, member_ids uuid[], completed_at timestamptz default now())
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  selected_chore public.chores%rowtype;
  normalized_members uuid[];
  new_record_id uuid;
begin
  select chore.* into selected_chore from public.chores chore
  join public.household_members member on member.household_id = chore.household_id
  where chore.id = create_chore_record.chore_id and member.user_id = caller;
  if selected_chore.id is null then raise exception 'chore_not_found'; end if;
  if completed_at > now() + interval '5 minutes' then raise exception 'future_completion'; end if;
  normalized_members := private.validate_record_members(selected_chore.household_id, member_ids);
  insert into public.chore_records(household_id, chore_id, chore_name_snapshot, chore_category_snapshot, total_points_snapshot, completed_at, created_by)
  values (selected_chore.household_id, selected_chore.id, selected_chore.name, selected_chore.category, selected_chore.points, completed_at, caller)
  returning id into new_record_id;
  insert into public.chore_record_members(record_id, household_id, household_member_id, points_snapshot)
  select new_record_id, selected_chore.household_id, member_id, selected_chore.points / array_length(normalized_members, 1) from unnest(normalized_members) member_id;
  perform private.broadcast_household_changed(selected_chore.household_id, 'records');
  return new_record_id;
end;
$$;

create or replace function public.update_chore_record(record_id uuid, chore_id uuid, member_ids uuid[], completed_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  existing_record public.chore_records%rowtype;
  selected_chore public.chores%rowtype;
  normalized_members uuid[];
begin
  select record.* into existing_record from public.chore_records record
  join public.household_members member on member.household_id = record.household_id
  where record.id = update_chore_record.record_id and member.user_id = auth.uid() for update of record;
  if existing_record.id is null then raise exception 'record_not_found'; end if;
  select * into selected_chore from public.chores
  where id = update_chore_record.chore_id and household_id = existing_record.household_id;
  if selected_chore.id is null then raise exception 'chore_not_found'; end if;
  if completed_at > now() + interval '5 minutes' then raise exception 'future_completion'; end if;
  normalized_members := private.validate_record_members(existing_record.household_id, member_ids);
  update public.chore_records set
    chore_id = selected_chore.id,
    chore_name_snapshot = selected_chore.name,
    chore_category_snapshot = selected_chore.category,
    total_points_snapshot = selected_chore.points,
    completed_at = update_chore_record.completed_at
  where id = existing_record.id;
  delete from public.chore_record_members where chore_record_members.record_id = existing_record.id;
  insert into public.chore_record_members(record_id, household_id, household_member_id, points_snapshot)
  select existing_record.id, existing_record.household_id, member_id, selected_chore.points / array_length(normalized_members, 1) from unnest(normalized_members) member_id;
  perform private.broadcast_household_changed(existing_record.household_id, 'records');
end;
$$;

create or replace function public.delete_chore_record(record_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare target_household_id uuid;
begin
  select record.household_id into target_household_id from public.chore_records record
  join public.household_members member on member.household_id = record.household_id
  where record.id = delete_chore_record.record_id and member.user_id = auth.uid() for update of record;
  if target_household_id is null then raise exception 'record_not_found'; end if;
  delete from public.chore_records where id = delete_chore_record.record_id;
  perform private.broadcast_household_changed(target_household_id, 'records');
end;
$$;

create or replace function public.get_score_report(start_at timestamptz, end_at timestamptz, member_id uuid default null)
returns table(household_member_id uuid, display_name text, slot smallint, score numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select member.id, profile.display_name, member.slot, coalesce(sum(record_member.points_snapshot), 0)::numeric
  from public.household_members member
  join public.profiles profile on profile.id = member.user_id
  left join public.chore_record_members record_member on record_member.household_member_id = member.id
  left join public.chore_records record on record.id = record_member.record_id
    and record.completed_at >= start_at and record.completed_at < end_at
  where member.household_id = private.current_household_id()
    and (member_id is null or member.id = member_id)
  group by member.id, profile.display_name, member.slot
  order by member.slot
$$;

revoke all on function public.create_household(text) from public, anon;
revoke all on function public.create_household_invite() from public, anon;
revoke all on function public.revoke_household_invite() from public, anon;
revoke all on function public.join_household(text) from public, anon;
revoke all on function public.create_chore_record(uuid, uuid[], timestamptz) from public, anon;
revoke all on function public.update_chore_record(uuid, uuid, uuid[], timestamptz) from public, anon;
revoke all on function public.delete_chore_record(uuid) from public, anon;
revoke all on function public.get_score_report(timestamptz, timestamptz, uuid) from public, anon;
grant execute on function public.create_household(text) to authenticated;
grant execute on function public.create_household_invite() to authenticated;
grant execute on function public.revoke_household_invite() to authenticated;
grant execute on function public.join_household(text) to authenticated;
grant execute on function public.create_chore_record(uuid, uuid[], timestamptz) to authenticated;
grant execute on function public.update_chore_record(uuid, uuid, uuid[], timestamptz) to authenticated;
grant execute on function public.delete_chore_record(uuid) to authenticated;
grant execute on function public.get_score_report(timestamptz, timestamptz, uuid) to authenticated;

revoke insert, update, delete on public.households from anon, authenticated;
revoke insert, update, delete on public.household_members from anon, authenticated;
revoke insert, update, delete on public.chore_records from anon, authenticated;
revoke insert, update, delete on public.chore_record_members from anon, authenticated;
revoke all on public.household_invites from anon, authenticated;
revoke all on public.household_join_attempts from anon, authenticated;
grant select on public.profiles, public.households, public.household_members, public.chores, public.chore_records, public.chore_record_members to authenticated;
grant insert on public.profiles to authenticated;
grant insert, update, delete on public.chores to authenticated;

create policy household_broadcast_read on realtime.messages
for select to authenticated
using (
  extension = 'broadcast'
  and realtime.topic() like 'household:%'
  and exists (
    select 1 from public.household_members
    where user_id = (select auth.uid())
      and 'household:' || household_id::text = realtime.topic()
  )
);

commit;
