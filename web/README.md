# Study Buddy — Web

Vite + React + TypeScript + Tailwind CSS v4.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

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
- Borrador del esquema de Supabase: `../supabase/schema.sql` (no aplicado).

## Puntos de extensión

- **Backend (p. ej. Supabase):** implementa `Repositories` (`src/data/repositories.ts`) y pásalo a `<AppStoreProvider repos={…}>`. Las pantallas no cambian.
- **Robot ESP32:** implementa `RobotConnection` (`src/device/RobotConnection.ts`) con el protocolo que se decida. La app ya emite eventos (`session.started`, `session.paused`, `task.completed`…) y escucha `distraction.detected` y `button.pressed`.
- **Mascota:** `BuddyMascot` acepta `mood` (`happy`, `wink`, `focus`, `sleep`), que en el futuro podría reflejar el estado del robot.

Los datos de ejemplo se guardan en `localStorage`; se pueden restablecer desde Perfil.
