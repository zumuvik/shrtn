import { EQUIPMENT_BY_ID, type EquipmentDef } from '../data/perks'
import { getLevel } from './build'
import type { BuildState } from './types'

export interface DeployableStats {
  def: EquipmentDef
  count: number
  uses: number | null
  /** Second counter shown as `×count/altCount` (trip mines / shaped charges). */
  altCount: number | null
  secondary: boolean
}

/**
 * Wiki-accurate deployable amounts with the relevant skill bonuses applied.
 * A secondary Jack of All Trades slot brings half of the primary amount.
 */
export function deployableStats(
  state: BuildState,
  id: string,
  secondary = false,
): DeployableStats {
  const def = EQUIPMENT_BY_ID[id] ?? EQUIPMENT_BY_ID['doctor-bag']
  let count = def.base
  let uses = def.uses ?? null

  switch (def.id) {
    case 'doctor-bag': {
      const level = getLevel(state, 'combat-doctor')
      if (level >= 1) count = 2
      if (level === 2) uses = 4
      break
    }
    case 'ammo-bag': {
      const level = getLevel(state, 'extra-lead')
      if (level >= 1) count = 2
      if (level === 2) uses = 6
      break
    }
    case 'fak': {
      const level = getLevel(state, 'uppers')
      if (level >= 1) count = 11
      if (level === 2) count = 14
      break
    }
    case 'ecm': {
      if (getLevel(state, 'ecm-specialist') >= 1) count = 2
      break
    }
    case 'body-bag': {
      const level = getLevel(state, 'cleaner')
      if (level >= 1) uses = 4
      if (level === 2) count = 2
      break
    }
    case 'trip-mine': {
      const level = getLevel(state, 'more-firepower')
      if (level === 1) {
        count = 7
        uses = 4
      } else if (level === 2) {
        count = 14
        uses = 6
      }
      break
    }
    case 'sentry':
    case 'sentry-silent': {
      const level = getLevel(state, 'tower-defense')
      if (level === 1) count = 2
      if (level === 2) count = 3
      break
    }
    default:
      break
  }

  if (secondary) count = Math.max(1, Math.ceil(count / 2))
  const altCount = def.id === 'trip-mine' ? uses : null
  return { def, count, uses, altCount, secondary }
}

/** Whether the build has unlocked the second deployable slot. */
export function hasSecondSlot(state: BuildState): boolean {
  return getLevel(state, 'jack-of-all-trades') === 2
}

/** Whether the deployable is locked until Engineering basic is taken. */
export function equipmentLocked(state: BuildState, def: EquipmentDef): boolean {
  return Boolean(def.requiresEngineeringBasic) && getLevel(state, 'engineering') < 1
}

export function deployableImage(_state: BuildState, def: EquipmentDef): string {
  return def.image
}
