import clsx from 'clsx'
import { Volume2, VolumeX } from 'lucide-react'
import { BuddyMascot } from '@/components/brand/BuddyMascot'

/**
 * Approximate preview of the robot's display: a 2.4" colour TFT, 320×240 in landscape
 * (ILI9341-class, SPI, resistive touch). The firmware should mirror this layout:
 * top bar (brand · sound · time), mascot, the message, and a touch target to acknowledge.
 */
export const ROBOT_SCREEN = { width: 320, height: 240 } as const

export function RobotScreen({ message, time, sound, ringing = false, className }: { message: string; time: string; sound: boolean; ringing?: boolean; className?: string }) {
  return (
    <div className={clsx('mx-auto w-full max-w-[320px] rounded-[20px] bg-[#1b1240] p-2 shadow-card', ringing && 'animate-wiggle', className)}>
      <div
        className="relative flex aspect-[4/3] flex-col overflow-hidden rounded-xl bg-gradient-to-b from-[#2a1867] to-[#1b0f4a] text-white"
        role="img"
        aria-label={`Pantalla del robot: ${message}`}
      >
        <div className="flex items-center justify-between bg-black/20 px-3 py-1.5 text-[11px] font-bold tracking-wider text-white/70">
          <span>STUDY BUDDY</span>
          <span className="flex items-center gap-1.5 tabular-nums">
            {sound ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
            {time}
          </span>
        </div>
        <div className="flex flex-1 items-center gap-2 px-3">
          <div className="grid size-[76px] shrink-0 place-items-center rounded-full bg-white">
            <BuddyMascot size={62} sparkles={ringing} />
          </div>
          <p className="line-clamp-3 text-[19px] leading-tight font-extrabold text-balance break-words text-sun">{message || '…'}</p>
        </div>
        <div className="px-3 pb-2.5">
          <div className="rounded-lg bg-white/15 py-1.5 text-center text-[12px] font-bold tracking-wide text-white/85">Toca para confirmar</div>
        </div>
      </div>
    </div>
  )
}
