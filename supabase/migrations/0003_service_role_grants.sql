-- Study Buddy — privileges for the robot API (Edge Function `device-api`).
-- The function talks to the database as `service_role`. This project does not
-- grant table privileges automatically, so without this the robot always gets
-- "unauthorized" (its device lookup fails with permission denied).

grant usage on schema public to service_role;

grant select, insert, update, delete on
  public.profiles,
  public.subjects,
  public.tasks,
  public.study_sessions,
  public.devices,
  public.reminders,
  public.reminder_deliveries
to service_role;
