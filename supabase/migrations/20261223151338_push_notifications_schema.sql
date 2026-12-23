-- Reliable iPhone Web Push Notification Schema for Cadence
-- Privacy-first: stores ONLY minimal delivery metadata (endpoint, VAPID keys, timezone, active reminder schedules).
-- Personal health records (water, sleep, workouts, habits, history) stay strictly in local IndexedDB.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- 1. Updated-at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

-- 2. Push subscriptions (one active Web Push subscription per installed device)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null unique,
  device_token_hash text not null check (char_length(device_token_hash) = 64),
  endpoint text not null unique check (endpoint ~ '^https://'),
  p256dh text not null check (char_length(p256dh) between 20 and 256),
  auth text not null check (char_length(auth) between 12 and 128),
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 80),
  platform text not null default 'web' check (platform in ('ios_pwa', 'web')),
  is_active boolean not null default true,
  consecutive_failures smallint not null default 0 check (consecutive_failures >= 0),
  last_error text,
  last_success_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_active_device
  on public.push_subscriptions (device_id)
  where is_active = true;

drop trigger if exists trg_push_subscriptions_updated_at on public.push_subscriptions;
create trigger trg_push_subscriptions_updated_at
  before update on public.push_subscriptions
  for each row execute function public.set_updated_at();

alter table public.push_subscriptions enable row level security;
alter table public.push_subscriptions force row level security;
revoke all on table public.push_subscriptions from public, anon, authenticated;
grant all on table public.push_subscriptions to service_role;

-- 3. Scheduled reminders (minimal delivery schedule synced from device)
create table if not exists public.scheduled_reminders (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  client_reminder_id text not null check (char_length(client_reminder_id) between 1 and 120),
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 240),
  category text not null check (
    category in ('wakeup', 'water', 'walking', 'meditation', 'exercise', 'study', 'work', 'habit', 'sleep', 'custom')
  ),
  frequency text not null default 'daily' check (frequency in ('daily', 'weekly')),
  time_hhmm text not null check (time_hhmm ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  days_of_week smallint[] not null check (
    cardinality(days_of_week) >= 1
    and days_of_week <@ array[0::smallint, 1::smallint, 2::smallint, 3::smallint, 4::smallint, 5::smallint, 6::smallint]
  ),
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 80),
  target_path text not null default '/' check (target_path ~ '^/'),
  target_entity_type text check (
    target_entity_type is null
    or target_entity_type in ('routine', 'habit', 'water', 'activity', 'meditation', 'sleep', 'task', 'reminder')
  ),
  target_entity_id text,
  enabled boolean not null default true,
  next_fire_at timestamptz,
  last_scheduled_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (subscription_id, client_reminder_id)
);

create index if not exists idx_scheduled_reminders_subscription_id
  on public.scheduled_reminders (subscription_id);

create index if not exists idx_scheduled_reminders_due
  on public.scheduled_reminders (next_fire_at)
  where enabled = true and next_fire_at is not null;

drop trigger if exists trg_scheduled_reminders_updated_at on public.scheduled_reminders;
create trigger trg_scheduled_reminders_updated_at
  before update on public.scheduled_reminders
  for each row execute function public.set_updated_at();

alter table public.scheduled_reminders enable row level security;
alter table public.scheduled_reminders force row level security;
revoke all on table public.scheduled_reminders from public, anon, authenticated;
grant all on table public.scheduled_reminders to service_role;

-- 4. Notification delivery queue & deduplication log
create table if not exists public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  reminder_id uuid references public.scheduled_reminders(id) on delete set null,
  subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  occurrence_key text not null check (char_length(occurrence_key) between 1 and 180),
  title text not null,
  body text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (
    status in ('pending', 'processing', 'sent', 'retry_scheduled', 'failed', 'expired_subscription')
  ),
  attempt_count smallint not null default 0 check (attempt_count >= 0),
  max_attempts smallint not null default 3 check (max_attempts between 1 and 10),
  next_attempt_at timestamptz not null default now(),
  http_status integer,
  error_message text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (subscription_id, occurrence_key)
);

create index if not exists idx_notification_deliveries_subscription_id
  on public.notification_deliveries (subscription_id);

create index if not exists idx_notification_deliveries_reminder_id
  on public.notification_deliveries (reminder_id)
  where reminder_id is not null;

create index if not exists idx_notification_deliveries_queue
  on public.notification_deliveries (next_attempt_at)
  where status in ('pending', 'retry_scheduled');

drop trigger if exists trg_notification_deliveries_updated_at on public.notification_deliveries;
create trigger trg_notification_deliveries_updated_at
  before update on public.notification_deliveries
  for each row execute function public.set_updated_at();

alter table public.notification_deliveries enable row level security;
alter table public.notification_deliveries force row level security;
revoke all on table public.notification_deliveries from public, anon, authenticated;
grant all on table public.notification_deliveries to service_role;

-- 5. Timezone-aware next occurrence calculator (DST-safe via IANA AT TIME ZONE)
create or replace function public.compute_next_fire_at(
  p_time_hhmm text,
  p_days smallint[],
  p_timezone text,
  p_after timestamptz default now()
)
returns timestamptz
language plpgsql
stable
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_tz text := 'UTC';
  v_local_now timestamp;
  v_local_date date;
  v_offset integer;
  v_candidate_date date;
  v_dow smallint;
  v_candidate_utc timestamptz;
begin
  if p_days is null or cardinality(p_days) = 0 then
    return null;
  end if;

  if p_timezone is not null and exists (
    select 1 from pg_timezone_names where name = p_timezone
  ) then
    v_tz := p_timezone;
  end if;

  v_local_now := p_after at time zone v_tz;
  v_local_date := v_local_now::date;

  for v_offset in 0..8 loop
    v_candidate_date := v_local_date + v_offset;
    v_dow := extract(dow from v_candidate_date)::smallint;
    if v_dow = any(p_days) then
      v_candidate_utc := ((v_candidate_date::text || ' ' || p_time_hhmm || ':00')::timestamp) at time zone v_tz;
      if v_candidate_utc > p_after then
        return v_candidate_utc;
      end if;
    end if;
  end loop;

  return null;
end;
$$;

revoke all on function public.compute_next_fire_at(text, smallint[], text, timestamptz) from public, anon, authenticated;
grant execute on function public.compute_next_fire_at(text, smallint[], text, timestamptz) to service_role;

-- 6. Atomic due-reminder enqueuer with duplicate prevention and stale-window guard
create or replace function public.enqueue_due_reminders(p_now timestamptz default now())
returns integer
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_row record;
  v_enqueued integer := 0;
  v_local_key text;
  v_occ_key text;
  v_next_fire timestamptz;
  v_inserted_id uuid;
begin
  for v_row in
    select
      r.id,
      r.subscription_id,
      r.client_reminder_id,
      r.title,
      r.body,
      r.category,
      r.time_hhmm,
      r.days_of_week,
      r.timezone,
      r.target_path,
      r.target_entity_type,
      r.target_entity_id,
      r.next_fire_at
    from public.scheduled_reminders r
    join public.push_subscriptions s on s.id = r.subscription_id
    where r.enabled = true
      and r.next_fire_at is not null
      and r.next_fire_at <= p_now
      and s.is_active = true
    order by r.next_fire_at asc
    for update of r skip locked
  loop
    v_local_key := to_char(v_row.next_fire_at at time zone v_row.timezone, 'YYYY-MM-DD"T"HH24:MI');
    v_occ_key := v_row.id::text || '__' || v_local_key;

    -- Deliver only if within a 15-minute grace window; skip firing hours-old missed occurrences
    if v_row.next_fire_at >= p_now - interval '15 minutes' then
      v_inserted_id := null;
      insert into public.notification_deliveries (
        reminder_id,
        subscription_id,
        occurrence_key,
        title,
        body,
        payload,
        status,
        next_attempt_at
      )
      values (
        v_row.id,
        v_row.subscription_id,
        v_occ_key,
        v_row.title,
        v_row.body,
        jsonb_build_object(
          'title', v_row.title,
          'body', v_row.body,
          'url', v_row.target_path,
          'tag', 'cadence-' || v_row.client_reminder_id || '-' || v_local_key,
          'category', v_row.category,
          'reminderId', v_row.client_reminder_id,
          'entityType', v_row.target_entity_type,
          'entityId', v_row.target_entity_id
        ),
        'pending',
        p_now
      )
      on conflict (subscription_id, occurrence_key) do nothing
      returning id into v_inserted_id;

      if v_inserted_id is not null then
        v_enqueued := v_enqueued + 1;
      end if;
    end if;

    -- Advance to next future recurring occurrence in user's local timezone
    v_next_fire := public.compute_next_fire_at(
      v_row.time_hhmm,
      v_row.days_of_week,
      v_row.timezone,
      greatest(p_now, v_row.next_fire_at)
    );

    update public.scheduled_reminders
    set
      next_fire_at = v_next_fire,
      last_scheduled_key = v_local_key
    where id = v_row.id;
  end loop;

  return v_enqueued;
end;
$$;

revoke all on function public.enqueue_due_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.enqueue_due_reminders(timestamptz) to service_role;

-- 7. Atomic queue claimer with SKIP LOCKED and stale processing crash-recovery
create or replace function public.claim_pending_deliveries(p_limit integer default 50)
returns table (
  delivery_id uuid,
  subscription_id uuid,
  endpoint text,
  p256dh text,
  auth text,
  title text,
  body text,
  payload jsonb,
  attempt_count smallint,
  max_attempts smallint
)
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
begin
  -- Recover any deliveries stuck in processing for > 5 minutes
  update public.notification_deliveries
  set
    status = case when notification_deliveries.attempt_count >= notification_deliveries.max_attempts then 'failed' else 'retry_scheduled' end,
    next_attempt_at = now() + interval '1 minute',
    error_message = coalesce(error_message, 'Worker timeout recovery')
  where status = 'processing'
    and updated_at < now() - interval '5 minutes';

  return query
  with claimed as (
    select d.id
    from public.notification_deliveries d
    join public.push_subscriptions s on s.id = d.subscription_id
    where d.status in ('pending', 'retry_scheduled')
      and d.next_attempt_at <= now()
      and s.is_active = true
    order by d.next_attempt_at asc
    limit greatest(1, least(p_limit, 200))
    for update of d skip locked
  ),
  updated as (
    update public.notification_deliveries d
    set
      status = 'processing',
      attempt_count = d.attempt_count + 1,
      updated_at = now()
    from claimed c
    where d.id = c.id
    returning
      d.id,
      d.subscription_id,
      d.title,
      d.body,
      d.payload,
      d.attempt_count,
      d.max_attempts
  )
  select
    u.id as delivery_id,
    u.subscription_id,
    s.endpoint,
    s.p256dh,
    s.auth,
    u.title,
    u.body,
    u.payload,
    u.attempt_count,
    u.max_attempts
  from updated u
  join public.push_subscriptions s on s.id = u.subscription_id;
end;
$$;

revoke all on function public.claim_pending_deliveries(integer) from public, anon, authenticated;
grant execute on function public.claim_pending_deliveries(integer) to service_role;

-- 8. Periodic cleanup for expired subscriptions and old delivery logs
create or replace function public.cleanup_push_history()
returns integer
language plpgsql
security invoker
set search_path = public, pg_catalog
as $$
declare
  v_deleted integer := 0;
  v_sub_deleted integer := 0;
begin
  delete from public.notification_deliveries
  where created_at < now() - interval '30 days'
    and status in ('sent', 'failed', 'expired_subscription');
  get diagnostics v_deleted = row_count;

  delete from public.push_subscriptions
  where is_active = false
    and updated_at < now() - interval '30 days';
  get diagnostics v_sub_deleted = row_count;

  return v_deleted + v_sub_deleted;
end;
$$;

revoke all on function public.cleanup_push_history() from public, anon, authenticated;
grant execute on function public.cleanup_push_history() to service_role;
