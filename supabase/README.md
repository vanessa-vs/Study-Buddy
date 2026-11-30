# Supabase

Proyecto: `otzqhfcpywzvppsbwerj` (`https://otzqhfcpywzvppsbwerj.supabase.co`).

## Aplicar el esquema (una sola vez)

1. Abre el [SQL Editor](https://supabase.com/dashboard/project/otzqhfcpywzvppsbwerj/sql/new).
2. Pega el contenido de [`migrations/0001_init.sql`](migrations/0001_init.sql) y pulsa **Run**.

Crea las tablas `profiles`, `subjects`, `tasks`, `study_sessions`, `devices`, `reminders` y `reminder_deliveries`,
con Row Level Security (cada usuario solo ve sus filas). Al registrarse alguien, un trigger le crea el perfil
y cinco materias iniciales.

## Autenticación

La web usa correo + contraseña. Por defecto Supabase pide **confirmar el correo** antes de ingresar
(Authentication → Sign In / Providers → Email → *Confirm email*). Para pruebas puedes desactivarlo.

## Pendiente

- Edge Function para el ESP32 (`GET` próximos recordatorios, `POST` confirmación), autenticada con la clave del dispositivo.
