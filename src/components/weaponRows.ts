import type { Weapon } from '../data/weapons'
import { type OptimizerPreset } from '../lib/weaponOptimizer'
import type { Lang } from '../lib/types'

export interface StatRow {
  key: keyof Weapon['stats']
  ru: string
  en: string
  /** Fraction digits in the UI; null means "keep the natural precision". */
  digits: number | null
  suffix?: string
}

// Game order from `WeaponDescription._stats_shown` / `bm_menu_<name>`.
export const STAT_ROWS: StatRow[] = [
  { key: 'magazine', ru: 'Магазин', en: 'Magazine', digits: 0 },
  { key: 'totalAmmo', ru: 'Патроны', en: 'Total Ammo', digits: 0 },
  { key: 'rof', ru: 'Ск. стрельбы', en: 'Rate of fire', digits: 0 },
  { key: 'damage', ru: 'Урон', en: 'Damage', digits: null },
  { key: 'accuracy', ru: 'Точность', en: 'Accuracy', digits: 0 },
  { key: 'stability', ru: 'Стабильность', en: 'Stability', digits: 0 },
  { key: 'concealment', ru: 'Скрытность', en: 'Concealment', digits: 0 },
  { key: 'threat', ru: 'Подавление', en: 'Threat', digits: 0 },
  { key: 'reload', ru: 'Перезарядка', en: 'Reload Time', digits: 2, suffix: ' s' },
]

/** Concealment is the only stat where a higher number is always better. */
export const LOWER_IS_BETTER = new Set<keyof Weapon['stats']>(['reload'])

const trimZero = (value: string): string => value.replace(/\.?0+$/, '')

export function formatStat(value: number | null, row: StatRow, lang: Lang): string {
  if (value === null || !Number.isFinite(value)) return '—'
  const text = row.digits === null ? trimZero(value.toFixed(2)) : value.toFixed(row.digits)
  const suffix = row.key === 'reload' ? (lang === 'ru' ? ' с' : ' s') : row.suffix ?? ''
  return `${text}${suffix}`
}

export function formatDelta(value: number, row: StatRow, lang: Lang): string {
  const text = formatStat(Math.abs(value), row, lang)
  return `${value > 0 ? '+' : '−'}${text}`
}

export const PRESET_LABELS: Record<OptimizerPreset, { ru: string; en: string }> = {
  'max-damage': { ru: 'Макс. урон', en: 'Max damage' },
  'max-concealment': { ru: 'Макс. скрытность', en: 'Max concealment' },
  'max-stability': { ru: 'Макс. стабильность', en: 'Max stability' },
  'max-accuracy': { ru: 'Макс. точность', en: 'Max accuracy' },
  'balanced-100': { ru: '100/100', en: '100/100' },
}
