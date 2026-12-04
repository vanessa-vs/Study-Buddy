-- Study Buddy — live focus timer, so the robot can show it.
-- The web writes it when the timer starts, pauses, resumes or ends; `device-api` reads it.
-- Existing grants and RLS on `profiles` already cover the new column.

alter table public.profiles add column if not exists focus_live jsonb;
