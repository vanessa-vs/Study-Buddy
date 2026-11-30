# Study Buddy — Web

Vite + React + TypeScript + Tailwind CSS v4.

```bash
npm install
cp .env.example .env.local   # URL y clave publicable de Supabase
npm run dev                  # http://localhost:5173
npm run build
```

Con `.env.local` la app usa **Supabase** (login + datos en la nube). Sin esas variables funciona en **modo local**
(sin cuenta, datos de ejemplo en `localStorage`).

## Estructura

```
src/
  app/            Rutas (Bienvenida, Inicio, Tareas, Estudiar, Progreso, Perfil)
  components/
    brand/        Robot (SVG con estados de ánimo) y logo
    layout/       AppShell: header, barra inferior (móvil) y lateral (escritorio)
    ui/           Componentes reutilizables: Button, Card, Badge, Modal, StatStrip…
  domain/         Tipos del dominio (Task, StudySession, UserProfile…)
  data/           Contratos de repositorios + implementación local (localStorage) + datos de ejemplo
  store/          Estado global (AppStore), temporizador de enfoque (FocusTimer), estadísticas
  device/         RobotConnection: punto de integración del ESP32 (hoy sin conexión real)
  features/       Pantallas y piezas de cada sección
```

## Recordatorios

Flujo: la persona programa un aviso (hora + días o fecha) → se guarda → a esa hora el robot muestra el mensaje y suena el buzzer.

- Modelo: `Reminder` y `ReminderDelivery` en `src/domain/types.ts`; lógica de horarios en `src/lib/reminders.ts`.
- Pantalla: `/recordatorios` (campana del header). También desde el formulario de tareas («30 min antes»…) y desde Estudiar.
- **Simulador:** mientras no hay robot ni backend, `ReminderSimulator` revisa cada 10 s si toca un aviso, registra la entrega,
  emite `reminder.due` por `RobotConnection` y muestra en la web lo que verá el robot (con pitido). Solo funciona con la web abierta.
- Esquema de Supabase: `../supabase/migrations/0001_init.sql` (ver `../supabase/README.md`).

## Pantalla del robot

TFT a color de 2.4" (320×240 en horizontal, SPI, controlador tipo ILI9341, táctil resistivo XPT2046).
`RobotScreen` muestra una aproximación del diseño que debería replicar el firmware: barra superior
(marca · sonido · hora), mascota, mensaje en amarillo y zona táctil «Toca para confirmar» (marca el aviso como visto).
Las tildes y «¡» necesitan una fuente UTF-8 en el ESP32 (p. ej. fuentes *smooth* de TFT_eSPI).

## Puntos de extensión

- **Datos:** las pantallas solo usan `Repositories` (`src/data/repositories.ts`). Hay dos implementaciones: `localRepositories` y `supabaseRepositories`.
- **Robot ESP32:** implementa `RobotConnection` (`src/device/RobotConnection.ts`) con el protocolo que se decida. La app ya emite eventos (`session.started`, `session.paused`, `task.completed`…) y escucha `distraction.detected` y `button.pressed`.
- **Mascota:** `BuddyMascot` acepta `mood` (`happy`, `wink`, `focus`, `sleep`), que en el futuro podría reflejar el estado del robot.

Los datos de ejemplo se guardan en `localStorage`; se pueden restablecer desde Perfil.
