import { DEFAULT_MELEE_ID } from '../data/melee'

export type Lang = 'ru' | 'en'
export type SkillLevel = 0 | 1 | 2

export interface BuildState {
  skills: Record<string, SkillLevel>
  perk: string
  armor: string
  equipment: string
  /** Secondary deployable, only usable with Jack of All Trades aced. Empty = none. */
  equipment2: string
  throwable: string
  /** Selected melee weapon id from MELEE_BY_ID. */
  meleeId: string
  /** Detection risk, 3..75. */
  detection: number
  /** Remaining health in percent, 0..100 (drives Berserker). */
  hpPercent: number
  /** Infamy II+ tier-4 discount (18 -> 16). */
  infamy: boolean
  /** How many cards of the active perk deck are unlocked, 1..9. */
  perkCards: number
}

export const MAX_POINTS = 120

export const EMPTY_BUILD: BuildState = {
  skills: {},
  perk: 'rogue',
  armor: 'suit',
  equipment: 'doctor-bag',
  equipment2: '',
  throwable: 'frag',
  meleeId: DEFAULT_MELEE_ID,
  detection: 3,
  hpPercent: 100,
  infamy: false,
  perkCards: 9,
}

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
