-- One row per thing that happened in a shop. Each account is one shop.
create table public.events (
  seq bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  event jsonb not null
    check (jsonb_typeof(event) = 'object' and event ? 'id' and event ? 'type' and event ? 'at')
    check (length(event::text) <= 20000)
);
create index events_user_seq on public.events (user_id, seq);
create unique index events_user_event_id on public.events (user_id, (event ->> 'id'));

-- Row level security: a signed-in owner reaches only their own rows.
-- There is no update rule, so a saved event can never be changed.
alter table public.events enable row level security;
revoke all on public.events from anon, authenticated;
grant select, insert, delete on public.events to authenticated;
create policy "read own events" on public.events for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "add own events" on public.events for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "clear own events" on public.events for delete to authenticated
  using ((select auth.uid()) = user_id);

-- All events in one answer, with the number of the last one.
create function public.load_events() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'last', coalesce(max(seq), 0),
    'events', coalesce(jsonb_agg(event order by seq), '[]'::jsonb))
  from public.events where user_id = (select auth.uid());
$$;

-- Adds one event, but only if the phone has already seen every earlier one.
-- Otherwise two phones could both sell the last bread.
create function public.append_event(p_last bigint, p_event jsonb) returns bigint
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_seq bigint;
begin
  if v_user is null then raise exception 'not signed in' using errcode = 'PT401'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  if (select coalesce(max(seq), 0) from public.events where user_id = v_user) <> p_last then
    raise exception 'stale' using errcode = 'PT409';
  end if;
  insert into public.events (user_id, event) values (v_user, p_event) returning seq into v_seq;
  return v_seq;
end;
$$;

-- Swaps the whole history, for restoring a backup or clearing the shop.
create function public.replace_events(p_last bigint, p_events jsonb) returns bigint
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not signed in' using errcode = 'PT401'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  if (select coalesce(max(seq), 0) from public.events where user_id = v_user) <> p_last then
    raise exception 'stale' using errcode = 'PT409';
  end if;
  delete from public.events where user_id = v_user;
  insert into public.events (user_id, event)
    select v_user, e.value from jsonb_array_elements(p_events) with ordinality as e (value, n) order by e.n;
  return (select coalesce(max(seq), 0) from public.events where user_id = v_user);
end;
$$;

revoke execute on function public.load_events(), public.append_event(bigint, jsonb), public.replace_events(bigint, jsonb) from public, anon;
grant execute on function public.load_events(), public.append_event(bigint, jsonb), public.replace_events(bigint, jsonb) to authenticated;
