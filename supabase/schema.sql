-- Study Buddy — draft schema for reminders and devices (Supabase / Postgres).
-- NOT applied anywhere yet. It mirrors src/domain/types.ts in the web app,
-- so the local repositories can later be swapped for Supabase ones.

-- ---------- Devices (the ESP32 robot) ----------
create table public.devices (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  name          text not null default 'Study Buddy',
  -- Hash of the per-device secret the ESP32 uses to call the API (never the user's password).
  secret_hash   text not null,
  timezone      text not null default 'America/Mexico_City', -- adjust to the user's zone
  last_seen_at  timestamptz,
  created_at    timestamptz not null default now()
);

-- ---------- Reminders ----------
create type reminder_kind as enum ('study', 'task', 'custom');

create table public.reminders (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  kind          reminder_kind not null,
  title         text not null,
  message       text not null check (char_length(message) <= 60), -- fits the robot screen
  subject_id    text,
  task_id       uuid,
  offset_minutes smallint,                          -- task reminders: minutes before due time
  time_of_day   time not null,                      -- local time, e.g. 16:00
  -- Exactly one of these defines the schedule:
  once_on       date,                               -- one-off reminder
  weekdays      smallint[],                         -- ISO weekdays 1 (lun) … 7 (dom)
  sound         boolean not null default true,
  enabled       boolean not null default true,
  created_at    timestamptz not null default now(),
  constraint schedule_defined check (
    (once_on is not null and weekdays is null) or
    (once_on is null and weekdays is not null and cardinality(weekdays) > 0)
  )
);
create index reminders_user_enabled on public.reminders (user_id) where enabled;

-- ---------- Deliveries (one row per firing, acknowledged by the robot) ----------
create type delivery_status as enum ('pending', 'delivered', 'seen', 'missed');

create table public.reminder_deliveries (
  id             uuid primary key default gen_random_uuid(),
  reminder_id    uuid not null references public.reminders (id) on delete cascade,
  device_id      uuid references public.devices (id) on delete set null,
  scheduled_for  timestamptz not null,
  status         delivery_status not null default 'pending',
  delivered_at   timestamptz,
  seen_at        timestamptz,
  unique (reminder_id, scheduled_for)               -- a firing is recorded once
);

-- ---------- Row Level Security: each user only sees their own rows ----------
alter table public.devices enable row level security;
alter table public.reminders enable row level security;
alter table public.reminder_deliveries enable row level security;

create policy "own devices" on public.devices
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own reminders" on public.reminders
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own deliveries" on public.reminder_deliveries
  for select using (
    exists (select 1 from public.reminders r where r.id = reminder_id and r.user_id = auth.uid())
  );

-- The ESP32 does not log in as the user: it will call an Edge Function with its
-- device secret, and that function (service role) reads reminders and writes deliveries.
