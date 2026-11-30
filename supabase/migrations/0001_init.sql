-- Study Buddy — initial schema (Supabase / Postgres).
-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
-- Mirrors web/src/domain/types.ts. Every table is protected by Row Level Security:
-- each user only reads and writes their own rows.

-- ============================================================
-- Profiles (one per auth user, created automatically on sign-up)
-- ============================================================
create table public.profiles (
  id                   uuid primary key references auth.users (id) on delete cascade,
  name                 text not null default 'Estudiante',
  initials             text not null default 'ES',
  weekly_goal_minutes  int  not null default 300 check (weekly_goal_minutes between 30 and 2400),
  focus_minutes        int  not null default 25  check (focus_minutes between 5 and 90),
  break_minutes        int  not null default 5   check (break_minutes between 1 and 30),
  timezone             text not null default 'America/Lima',
  created_at           timestamptz not null default now()
);

-- ============================================================
-- Subjects
-- ============================================================
create table public.subjects (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null,
  created_at  timestamptz not null default now()
);
create index subjects_user on public.subjects (user_id);

-- ============================================================
-- Tasks
-- ============================================================
create table public.tasks (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title              text not null check (char_length(title) between 1 and 200),
  subject_id         uuid references public.subjects (id) on delete set null,
  priority           text not null default 'media' check (priority in ('alta', 'media', 'baja')),
  due_at             timestamptz not null,
  estimated_minutes  int  not null default 25 check (estimated_minutes between 1 and 1440),
  completed          boolean not null default false,
  completed_at       timestamptz,
  created_at         timestamptz not null default now()
);
create index tasks_user_due on public.tasks (user_id, due_at);

-- ============================================================
-- Study sessions (focus timer history)
-- ============================================================
create table public.study_sessions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id          uuid references public.tasks (id) on delete set null,
  started_at       timestamptz not null,
  ended_at         timestamptz not null,
  planned_minutes  int not null,
  focused_seconds  int not null check (focused_seconds >= 0),
  status           text not null check (status in ('completed', 'interrupted')),
  distractions     int not null default 0
);
create index study_sessions_user_started on public.study_sessions (user_id, started_at);

-- ============================================================
-- Devices (the ESP32 robot)
-- ============================================================
create table public.devices (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null default 'Study Buddy',
  -- Hash of the per-device secret the ESP32 uses to call the API (never the user's password).
  secret_hash   text not null,
  last_seen_at  timestamptz,
  created_at    timestamptz not null default now()
);

-- ============================================================
-- Reminders
-- ============================================================
create table public.reminders (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind            text not null check (kind in ('study', 'task', 'custom')),
  title           text not null,
  message         text not null check (char_length(message) between 1 and 60), -- fits the robot screen
  subject_id      uuid references public.subjects (id) on delete set null,
  task_id         uuid references public.tasks (id) on delete cascade,
  offset_minutes  int,                    -- task reminders: minutes before due time
  time_of_day     time not null,          -- local time, e.g. 16:00
  -- Exactly one of these defines the schedule:
  once_on         date,                   -- one-off reminder
  weekdays        smallint[],             -- ISO weekdays 1 (lun) … 7 (dom)
  sound           boolean not null default true,
  enabled         boolean not null default true,
  created_at      timestamptz not null default now(),
  constraint schedule_defined check (
    (once_on is not null and weekdays is null) or
    (once_on is null and weekdays is not null and cardinality(weekdays) > 0
      and weekdays <@ array[1,2,3,4,5,6,7]::smallint[])
  )
);
create index reminders_user on public.reminders (user_id) where enabled;

-- ============================================================
-- Deliveries (one row per firing; the robot will mark them delivered/seen)
-- ============================================================
create table public.reminder_deliveries (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reminder_id    uuid not null references public.reminders (id) on delete cascade,
  device_id      uuid references public.devices (id) on delete set null,
  scheduled_for  timestamptz not null,
  status         text not null default 'pending' check (status in ('pending', 'delivered', 'seen', 'missed')),
  channel        text not null default 'robot' check (channel in ('robot', 'web')),
  delivered_at   timestamptz,
  seen_at        timestamptz,
  unique (reminder_id, scheduled_for)     -- a firing is recorded only once
);
create index reminder_deliveries_user on public.reminder_deliveries (user_id, scheduled_for desc);

-- ============================================================
-- Row Level Security
-- ============================================================
alter table public.profiles            enable row level security;
alter table public.subjects            enable row level security;
alter table public.tasks               enable row level security;
alter table public.study_sessions      enable row level security;
alter table public.devices             enable row level security;
alter table public.reminders           enable row level security;
alter table public.reminder_deliveries enable row level security;

create policy "own profile"    on public.profiles
  for all to authenticated using ((select auth.uid()) = id)      with check ((select auth.uid()) = id);
create policy "own subjects"   on public.subjects
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own tasks"      on public.tasks
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own sessions"   on public.study_sessions
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own devices"    on public.devices
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own reminders"  on public.reminders
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own deliveries" on public.reminder_deliveries
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ============================================================
-- New user → profile + starter subjects
-- ============================================================
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  display_name text := coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1));
begin
  insert into public.profiles (id, name, initials)
  values (new.id, display_name, upper(left(display_name, 2)));

  insert into public.subjects (user_id, name)
  select new.id, s from unnest(array['Matemáticas', 'Lengua', 'Historia', 'Física', 'Inglés']) as s;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- The ESP32 does not log in as the user: a later Edge Function will authenticate it
-- with its device secret and read reminders / write deliveries on its behalf.
