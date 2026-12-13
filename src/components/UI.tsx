import type { ReactNode } from 'react'
import type { Lang } from '../lib/types'

export const cx = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(' ')

export const tx = (lang: Lang, ru: string, en: string) => (lang === 'ru' ? ru : en)

const CYRILLIC = /[а-яёА-ЯЁ]/

/**
 * The official name in the *other* language, printed under a heading so players
 * recognise an item by the name guides and the Steam community use.
 *
 * English stays visible in RU mode, but Russian never appears in EN mode: the
 * point of switching is an English interface, and a stray Cyrillic subtitle
 * reads as an untranslated bug rather than a deliberate reference.
 */
export function otherName(lang: Lang, ru: string, en: string): string {
  const other = lang === 'ru' ? en : ru
  return lang === 'en' && CYRILLIC.test(other) ? '' : other
}

export function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-5 z-[80] flex justify-center px-4">
      <button
        onClick={onClose}
        className="fade-in panel flex max-w-md items-center gap-3 border-[#2b4a66] px-4 py-3 text-left text-sm text-slate-100 shadow-2xl shadow-black/60"
      >
        <span className="h-2 w-2 shrink-0 rounded-full bg-neon shadow-[0_0_10px_#00d4ff]" />
        <span>{message}</span>
      </button>
    </div>
  )
}

export function SectionTitle({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-2">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
        {children}
      </h3>
      {hint && <span className="text-[10px] text-slate-500">{hint}</span>}
    </div>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  hint?: string
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 rounded-none border border-line bg-panel-2/60 px-3 py-2 text-left"
      aria-pressed={checked}
    >
      <span className="min-w-0">
        <span className="block text-xs font-medium text-slate-200">{label}</span>
        {hint && <span className="block text-[10px] leading-tight text-slate-500">{hint}</span>}
      </span>
      <span
        className={cx(
          'relative h-5 w-9 shrink-0 rounded-full border transition-colors',
          checked ? 'border-neon/60 bg-neon/25' : 'border-line bg-slate-800',
        )}
      >
        <span
          className={cx(
            'absolute top-0.5 h-3.5 w-3.5 rounded-full transition-all',
            checked ? 'left-[18px] bg-neon shadow-[0_0_8px_#00d4ff]' : 'left-0.5 bg-slate-500',
          )}
        />
      </span>
    </button>
  )
}

export function Select({
  value,
  onChange,
  children,
  ariaLabel,
}: {
  value: string
  onChange: (v: string) => void
  children: ReactNode
  ariaLabel?: string
}) {
  return (
    <div className="relative">
      <select
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full appearance-none rounded-none border border-line bg-panel-2 px-3 py-2 pr-8 text-xs text-slate-100 outline-none transition focus:border-neon/60 focus:ring-1 focus:ring-neon/30"
      >
        {children}
      </select>
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-500">
        ▼
      </span>
    </div>
  )
}

export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  label,
  valueLabel,
}: {
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  label: string
  valueLabel: string
}) {
  return (
    <label className="block">
      <span className="mb-1 flex items-baseline justify-between">
        <span className="text-[11px] uppercase tracking-wider text-slate-400">{label}</span>
        <span className="font-mono text-xs text-neon">{valueLabel}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-700 accent-[#00d4ff]"
        style={{ accentColor: '#00d4ff' }}
      />
    </label>
  )
}

export function CopyIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h9" />
    </svg>
  )
}

export function HeartIcon({ className = 'h-4 w-4', filled = false }: { className?: string; filled?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      aria-hidden
    >
      <path d="M12 20s-7-4.5-7-9.5A4 4 0 0 1 12 7a4 4 0 0 1 7 3.5C19 15.5 12 20 12 20Z" />
    </svg>
  )
}

export function EyeIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden>
      <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z" />
      <circle cx="12" cy="12" r="2.6" />
    </svg>
  )
}

export function SearchIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </svg>
  )
}

export function CloseIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden>
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  )
}

export function LinkIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden>
      <path d="M10 13a4 4 0 0 0 5.7 0l2.3-2.3a4 4 0 1 0-5.7-5.7L11 6.3" />
      <path d="M14 11a4 4 0 0 0-5.7 0L6 13.3a4 4 0 1 0 5.7 5.7l1.3-1.3" />
    </svg>
  )
}
