import clsx from 'clsx'
import { BellRing, Volume2, VolumeX } from 'lucide-react'

/**
 * Approximation of what the ESP32 screen will show. The exact display
 * (OLED, TFT, LCD…) is not decided yet, so this is a generic small panel.
 */
export function RobotScreen({ message, time, sound, ringing = false, className }: { message: string; time: string; sound: boolean; ringing?: boolean; className?: string }) {
  return (
    <div className={clsx('rounded-[22px] bg-ink p-2.5 shadow-card', ringing && 'animate-wiggle', className)}>
      <div className="relative overflow-hidden rounded-2xl bg-[#0f0a26] px-4 py-3 font-mono text-[#c9f6ff]">
        <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent_0_2px,rgb(255_255_255/0.03)_2px_3px)]" aria-hidden />
        <div className="flex items-center justify-between text-[11px] text-[#c9f6ff]/60">
          <span className="flex items-center gap-1">
            <BellRing className={clsx('size-3', ringing && 'text-sun')} /> STUDY BUDDY
          </span>
          <span className="flex items-center gap-1.5">
            {sound ? <Volume2 className="size-3" /> : <VolumeX className="size-3" />}
            {time}
          </span>
        </div>
        <p className="mt-2 min-h-[2.6em] text-[15px] leading-snug font-semibold break-words">{message || '…'}</p>
      </div>
    </div>
  )
}
