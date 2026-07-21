begin;

create or replace function pg_temp.assert_true(condition boolean, message text)
returns void language plpgsql as $$
begin
  if not coalesce(condition, false) then raise exception 'assertion failed: %', message; end if;
end;
$$;

-- Run with an administrative connection. The transaction always rolls back.
insert into auth.users(id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner@example.test', '', now(), now(), now()),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'member@example.test', '', now(), now(), now()),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'outsider@example.test', '', now(), now(), now());

insert into public.profiles(id, display_name) values
  ('10000000-0000-0000-0000-000000000001', 'Owner'),
  ('10000000-0000-0000-0000-000000000002', 'Member'),
  ('10000000-0000-0000-0000-000000000003', 'Outsider');

select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select pg_temp.assert_true(public.create_household('Test household') is not null, 'owner creates household');

do $$
declare target_household uuid; target_chore uuid; owner_member uuid; member_user uuid := '10000000-0000-0000-0000-000000000002'; invite text; record_id uuid;
begin
  select household_id into target_household from public.household_members where user_id = auth.uid();
  select id into target_chore from public.chores where household_id = target_household order by created_at limit 1;
  select id into owner_member from public.household_members where user_id = auth.uid();
  select code into invite from public.create_household_invite();

  perform set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
  perform public.join_household(invite);
  perform pg_temp.assert_true((select count(*) = 2 from public.household_members where household_id = target_household), 'household has exactly two members');

  perform set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
  record_id := public.create_chore_record(target_chore, array[owner_member, (select id from public.household_members where user_id = member_user)], now());
  perform pg_temp.assert_true((select points_snapshot = 1.5 from public.chore_record_members where chore_record_members.record_id = record_id limit 1), 'three points split to 1.5');
  update public.chores set name = 'Changed', points = 9 where id = target_chore;
  perform pg_temp.assert_true((select chore_name_snapshot <> 'Changed' and total_points_snapshot = 3 from public.chore_records where id = record_id), 'record snapshot survives chore edit');
  delete from public.chores where id = target_chore;
  perform pg_temp.assert_true((select chore_id is null and total_points_snapshot = 3 from public.chore_records where id = record_id), 'record snapshot survives chore delete');
end;
$$;

rollback;
