-- Study Buddy — table privileges for signed-in users.
-- This project does not grant table privileges to API roles automatically, so the
-- tables from 0001 are unreachable even for logged-in users. Grant them to
-- `authenticated` only (anonymous visitors get nothing). Row Level Security from
-- 0001 still limits every user to their own rows.

grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.subjects,
  public.tasks,
  public.study_sessions,
  public.devices,
  public.reminders,
  public.reminder_deliveries
to authenticated;
