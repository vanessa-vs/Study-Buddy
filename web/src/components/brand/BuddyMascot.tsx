import clsx from 'clsx'

export type BuddyMood = 'happy' | 'wink' | 'focus' | 'sleep'

interface BuddyMascotProps {
  size?: number
  mood?: BuddyMood
  sparkles?: boolean
  className?: string
  title?: string
}

/**
 * Study Buddy mascot drawn as SVG so it scales, themes and can change mood.
 * The mood prop is the hook a future robot state (ESP32) can drive.
 * To use a raster asset instead, swap the <svg> body for an <img>.
 */
export function BuddyMascot({ size = 96, mood = 'happy', sparkles = false, className, title }: BuddyMascotProps) {
  return (
    <svg
      width={size}
      height={size * (100 / 128)}
      viewBox="0 0 128 100"
      className={clsx('shrink-0 overflow-visible', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      {/* headphones */}
      <circle cx="21" cy="60" r="17" fill="var(--color-ink)" />
      <circle cx="19" cy="60" r="11" fill="var(--color-lilac-300)" />
      <circle cx="101" cy="60" r="17" fill="var(--color-ink)" />
      <circle cx="103" cy="60" r="11" fill="var(--color-lilac-300)" />
      {/* helmet */}
      <rect x="22" y="10" width="78" height="80" rx="38" fill="var(--color-ink)" />
      <path d="M40 24c8-8 22-10 32-7" stroke="#8f78e0" strokeWidth="6" strokeLinecap="round" fill="none" />
      {/* visor */}
      <rect x="35" y="40" width="58" height="40" rx="17" fill="#fff" />
      <Face mood={mood} />
      {sparkles && (
        <g stroke="var(--color-sun)" strokeWidth="5" strokeLinecap="round" className="origin-[100px_10px] animate-wiggle">
          <path d="M98 6l3 8" />
          <path d="M110 4l-5 9" />
          <path d="M117 16l-9 3" />
        </g>
      )}
    </svg>
  )
}

function Face({ mood }: { mood: BuddyMood }) {
  const ink = 'var(--color-ink)'
  if (mood === 'sleep') {
    return (
      <g stroke={ink} strokeWidth="3.5" strokeLinecap="round" fill="none">
        <path d="M50 58q4 3 8 0" />
        <path d="M70 58q4 3 8 0" />
        <path d="M60 69h8" />
      </g>
    )
  }
  return (
    <g fill={ink}>
      {mood === 'wink' ? (
        <path d="M49 57q4-4 8 0" stroke={ink} strokeWidth="3.5" strokeLinecap="round" fill="none" />
      ) : (
        <rect x="50" y="49" width="7" height={mood === 'focus' ? 9 : 13} rx="3.5" />
      )}
      <rect x="71" y="49" width="7" height={mood === 'focus' ? 9 : 13} rx="3.5" />
      <path d="M59 67q5 5 10 0" stroke={ink} strokeWidth="3.5" strokeLinecap="round" fill="none" />
    </g>
  )
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <BuddyMascot size={compact ? 46 : 56} />
      <div className="font-brand leading-[0.85] font-bold tracking-tight">
        <div className={clsx('text-ink', compact ? 'text-[19px]' : 'text-[23px]')}>STUDY</div>
        <div className={clsx('text-sun', compact ? 'text-[19px]' : 'text-[23px]')}>BUDDY</div>
      </div>
    </div>
  )
}
