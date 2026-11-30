import clsx from 'clsx'
import { X } from 'lucide-react'
import { useEffect, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react'

/* ---------- Button ---------- */
type ButtonVariant = 'primary' | 'soft' | 'ghost' | 'link'
type ButtonSize = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: ReactNode
  block?: boolean
}

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-white shadow-cta hover:bg-brand-strong',
  soft: 'bg-lilac-100 text-ink hover:bg-lilac-200',
  ghost: 'bg-transparent text-ink hover:bg-lilac-100',
  link: 'bg-transparent text-brand underline-offset-4 hover:underline !px-1',
}
const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-12 px-6 text-[15px]',
  lg: 'h-14 px-7 text-base',
}

export function Button({ variant = 'primary', size = 'md', icon, block, className, children, ...rest }: ButtonProps) {
  return (
    <button
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-full font-bold whitespace-nowrap',
        'transition-[background-color,transform,box-shadow] duration-150 active:scale-[0.97]',
        'disabled:pointer-events-none disabled:opacity-50',
        buttonVariants[variant],
        buttonSizes[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
}

export function IconButton({ className, children, label, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      className={clsx(
        'relative grid size-11 place-items-center rounded-full bg-lilac-100 text-ink transition-colors hover:bg-lilac-200 active:scale-95',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

/* ---------- Card ---------- */
type CardTone = 'white' | 'lilac' | 'sun' | 'brand'
const cardTones: Record<CardTone, string> = {
  white: 'bg-white shadow-card',
  lilac: 'bg-lilac-100',
  sun: 'bg-sun-soft',
  brand: 'bg-brand text-white',
}
export function Card({ tone = 'white', className, ...rest }: HTMLAttributes<HTMLDivElement> & { tone?: CardTone }) {
  return <div className={clsx('rounded-3xl', cardTones[tone], className)} {...rest} />
}

/* ---------- Eyebrow / section labels ---------- */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={clsx('text-xs font-bold tracking-[0.22em] text-ink-soft uppercase', className)}>{children}</p>
}

export function PageTitle({ eyebrow, title, action, sparkle }: { eyebrow?: string; title: string; action?: ReactNode; sparkle?: boolean }) {
  return (
    <div>
      {eyebrow && <Eyebrow className="mb-1">{eyebrow}</Eyebrow>}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3">
        <h1 className="flex items-center gap-1.5 text-[28px] leading-tight font-extrabold tracking-tight whitespace-nowrap min-[400px]:text-[32px] sm:text-4xl">
          {title}
          {sparkle && <Sparkle />}
        </h1>
        {action}
      </div>
    </div>
  )
}

export function Sparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={clsx('size-6 shrink-0 text-sun sm:size-7', className)} aria-hidden>
      <path fill="currentColor" d="M11 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM24 16l1.3 3.7L29 21l-3.7 1.3L24 26l-1.3-3.7L19 21l3.7-1.3z" />
    </svg>
  )
}

/** Three little yellow rays, used as an accent next to titles and mascots. */
export function Rays({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={clsx('size-6', className)} aria-hidden>
      <g stroke="var(--color-sun)" strokeWidth="2.6" strokeLinecap="round">
        <path d="M5 3l1.5 4.5" />
        <path d="M12 2l-2.3 5" />
        <path d="M18 8l-5 1.6" />
      </g>
    </svg>
  )
}

/* ---------- Chips / tabs ---------- */
export function SegmentedTabs<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={clsx(
              'h-11 rounded-full px-5 text-[15px] font-bold transition-colors',
              active ? 'bg-brand text-white shadow-cta' : 'bg-lilac-100 text-ink hover:bg-lilac-200',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

type BadgeTone = 'danger' | 'sun' | 'mint' | 'lilac'
const badgeTones: Record<BadgeTone, string> = {
  danger: 'bg-danger-soft text-danger-ink',
  sun: 'bg-sun-soft text-sun-ink',
  mint: 'bg-mint-soft text-mint-ink',
  lilac: 'bg-lilac-100 text-ink',
}
export function Badge({ tone = 'lilac', children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return (
    <span className={clsx('inline-flex h-7 shrink-0 items-center rounded-full px-3 text-xs font-bold whitespace-nowrap', badgeTones[tone], className)}>
      {children}
    </span>
  )
}

/* ---------- Stats ---------- */
export function StatStrip({ items }: { items: { value: ReactNode; label: string }[] }) {
  return (
    <Card tone="lilac" className="grid grid-cols-3 divide-x divide-lilac-300/70 px-2 py-4">
      {items.map((i) => (
        <div key={i.label} className="px-3 sm:px-5">
          <div className="text-[28px] leading-none font-extrabold tabular-nums">{i.value}</div>
          <div className="mt-1.5 text-[13px] text-ink-soft sm:text-sm">{i.label}</div>
        </div>
      ))}
    </Card>
  )
}

export function StatTile({ icon, value, label, iconTone = 'lilac' }: { icon: ReactNode; value: ReactNode; label: string; iconTone?: 'lilac' | 'sun' }) {
  return (
    <Card className="p-4">
      <div className={clsx('grid size-8 place-items-center rounded-lg', iconTone === 'sun' ? 'bg-sun-soft text-sun-ink' : 'bg-lilac-100 text-brand')}>
        {icon}
      </div>
      <div className="mt-3 text-[28px] leading-none font-extrabold tabular-nums">{value}</div>
      <div className="mt-1 text-sm leading-snug text-ink-soft">{label}</div>
    </Card>
  )
}

/* ---------- Checkbox ---------- */
export function CheckCircle({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={clsx(
        'grid size-7 shrink-0 place-items-center rounded-lg border-2 transition-all active:scale-90',
        checked ? 'border-brand bg-brand text-white' : 'border-ink-soft/60 bg-white hover:border-brand',
      )}
    >
      <svg viewBox="0 0 16 16" className={clsx('size-4 transition-transform', checked ? 'scale-100' : 'scale-0')} aria-hidden>
        <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  )
}

/* ---------- Modal ---------- */
export function Modal({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    ref.current?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 animate-fade-in bg-ink/35 backdrop-blur-[2px]" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="relative max-h-[90dvh] w-full max-w-md animate-pop-in overflow-y-auto rounded-[32px] bg-canvas p-6 shadow-pop outline-none sm:p-7"
      >
        <button
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute top-5 right-5 grid size-10 place-items-center rounded-full bg-lilac-100 text-ink hover:bg-lilac-200"
        >
          <X className="size-5" strokeWidth={2.5} />
        </button>
        {children}
      </div>
    </div>
  )
}

/* ---------- Form fields ---------- */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-bold text-ink-soft">{label}</span>
      {children}
    </label>
  )
}
export const inputClass =
  'h-12 w-full rounded-2xl border-2 border-lilac-200 bg-white px-4 text-[15px] text-ink placeholder:text-muted focus:border-brand focus:outline-none'

/* ---------- Switch ---------- */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={clsx('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-brand' : 'bg-lilac-300')}
    >
      <span
        className={clsx(
          'absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform duration-200 ease-out',
          checked && 'translate-x-5',
        )}
      />
    </button>
  )
}

/* ---------- Small pill toggle (day pickers, option chips) ---------- */
export function PillToggle({ active, onClick, children, className, label }: { active: boolean; onClick: () => void; children: ReactNode; className?: string; label?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      onClick={onClick}
      className={clsx(
        'flex h-11 items-center justify-center gap-2 rounded-full border-2 text-sm font-bold transition-colors',
        active ? 'border-brand bg-lilac-100 text-ink' : 'border-lilac-200 bg-white text-ink-soft hover:border-lilac-300',
        className,
      )}
    >
      {children}
    </button>
  )
}
