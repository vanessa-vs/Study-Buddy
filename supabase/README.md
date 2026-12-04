# Supabase

Proyecto: `otzqhfcpywzvppsbwerj` (`https://otzqhfcpywzvppsbwerj.supabase.co`).

## Aplicar el esquema (una sola vez)

1. Abre el [SQL Editor](https://supabase.com/dashboard/project/otzqhfcpywzvppsbwerj/sql/new).
2. Ejecuta, en orden, cada archivo de [`migrations/`](migrations/) (pegar → **Run**):
   - `0001_init.sql` — tablas, RLS y trigger de registro.
   - `0002_grants.sql` — permisos de las tablas para usuarios con sesión.
   - `0003_service_role_grants.sql` — permisos para la función del robot (`device-api`).
   - `0004_focus_live.sql` — estado del modo enfoque para que el robot lo muestre.

Crea las tablas `profiles`, `subjects`, `tasks`, `study_sessions`, `devices`, `reminders` y `reminder_deliveries`,
con Row Level Security (cada usuario solo ve sus filas). Al registrarse alguien, un trigger le crea el perfil
y cinco materias iniciales.

## Autenticación

La web usa correo + contraseña. Por defecto Supabase pide **confirmar el correo** antes de ingresar
(Authentication → Sign In / Providers → Email → *Confirm email*). Para pruebas puedes desactivarlo.

## Edge Function `device-api` (API del robot)

Código: [`functions/device-api/index.ts`](functions/device-api/index.ts).

**Desplegar desde el panel** (no hace falta instalar nada):

1. Ve a [Edge Functions](https://supabase.com/dashboard/project/otzqhfcpywzvppsbwerj/functions) → **Deploy a new function** → **Via Editor**.
2. Nombre: `device-api` (exactamente así).
3. Borra el código de ejemplo, pega el contenido de `index.ts` y pulsa **Deploy function**.
4. En la función → **Details** (o Settings), **desactiva "Verify JWT"** y guarda.
   El robot no inicia sesión como usuario: la función comprueba su clave de dispositivo.

**Endpoints** (cabecera `Authorization: Bearer <DEVICE_TOKEN>`):

| Método | Ruta | Respuesta |
|---|---|---|
| `GET` | `/functions/v1/device-api/reminders` | `{ now, tz_offset_min, poll_after_s, items: [{ id, at, message, sound }], focus }` — avisos de las próximas 48 h, `at` en epoch UTC; `focus` es `null` o `{ status, phase, ends_at, remaining_s, total_s, title }` |
| `POST` | `/functions/v1/device-api/ack` | cuerpo `{ reminder_id, at, status: "delivered" \| "seen" }` → `{ ok: true }` |

La clave (`DEVICE_TOKEN = <id>.<secreto>`) se genera en la web (Perfil → Mi robot). En la base solo se guarda el SHA-256 del secreto.
