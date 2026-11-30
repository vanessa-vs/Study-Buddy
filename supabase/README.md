# Supabase

Proyecto: `otzqhfcpywzvppsbwerj` (`https://otzqhfcpywzvppsbwerj.supabase.co`).

## Aplicar el esquema (una sola vez)

1. Abre el [SQL Editor](https://supabase.com/dashboard/project/otzqhfcpywzvppsbwerj/sql/new).
2. Ejecuta, en orden, cada archivo de [`migrations/`](migrations/) (pegar → **Run**):
   - `0001_init.sql` — tablas, RLS y trigger de registro.
   - `0002_grants.sql` — permisos de las tablas para usuarios con sesión.

Crea las tablas `profiles`, `subjects`, `tasks`, `study_sessions`, `devices`, `reminders` y `reminder_deliveries`,
con Row Level Security (cada usuario solo ve sus filas). Al registrarse alguien, un trigger le crea el perfil
y cinco materias iniciales.

## Autenticación

La web usa correo + contraseña. Por defecto Supabase pide **confirmar el correo** antes de ingresar
(Authentication → Sign In / Providers → Email → *Confirm email*). Para pruebas puedes desactivarlo.

## Pendiente

- Edge Function para el ESP32 (`GET` próximos recordatorios, `POST` confirmación), autenticada con la clave del dispositivo.
