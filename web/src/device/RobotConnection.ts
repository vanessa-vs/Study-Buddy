/**
 * Integration seam for the Study Buddy robot (ESP32).
 *
 * NOTHING here talks to hardware yet: the protocol (HTTP, WebSocket, MQTT, BLE…)
 * and the robot's features are still undecided. The app emits domain events
 * through `robot.send(...)`; when the protocol is chosen, write a class that
 * implements RobotConnection and swap it in `robot` below. Screens don't change.
 */

export type RobotStatus = 'disconnected' | 'connecting' | 'connected'

/** Events the web app may want the robot to react to (LEDs, sounds, screen…). */
export type AppToRobotEvent =
  | { type: 'session.started'; plannedMinutes: number; taskTitle?: string }
  | { type: 'session.paused' }
  | { type: 'session.resumed' }
  | { type: 'session.finished'; focusedSeconds: number; completed: boolean }
  | { type: 'task.completed'; taskTitle: string }
  /** The core of the reminder flow: show `message` on the screen and, if `sound`, ring the buzzer. */
  | { type: 'reminder.due'; reminderId: string; deliveryId?: string; message: string; sound: boolean; scheduledFor: string }

/** Events the robot may send back (button presses, sensors…). */
export type RobotToAppEvent =
  | { type: 'button.pressed'; button: 'primary' | 'secondary' }
  | { type: 'distraction.detected' }
  /** The user acknowledged a reminder on the robot (e.g. pressed its button). */
  | { type: 'reminder.seen'; deliveryId: string }

export interface RobotConnection {
  readonly status: RobotStatus
  connect(): Promise<void>
  disconnect(): Promise<void>
  send(event: AppToRobotEvent): void
  onEvent(listener: (event: RobotToAppEvent) => void): () => void
  onStatusChange(listener: (status: RobotStatus) => void): () => void
}

/** Default no-op implementation used until the hardware integration exists. */
class OfflineRobot implements RobotConnection {
  readonly status: RobotStatus = 'disconnected'
  async connect() {
    /* not implemented yet */
  }
  async disconnect() {}
  send(event: AppToRobotEvent) {
    if (import.meta.env.DEV) console.debug('[robot:offline]', event)
  }
  onEvent() {
    return () => {}
  }
  onStatusChange() {
    return () => {}
  }
}

export const robot: RobotConnection = new OfflineRobot()
