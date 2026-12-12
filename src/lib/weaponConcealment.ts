import { WEAPON_CONCEALMENT } from '../data/weaponIndex'
import {
  WEAPON_BASELINE_SLOTS,
  WEAPON_DEFAULT_SILENCER_BONUS,
  WEAPON_DEFAULT_SILENCER_TYPE,
  WEAPON_MOD_CANDIDATES,
  WEAPON_MOD_CONCEALMENT,
  WEAPON_MOD_CONCEALMENT_OVERRIDE,
  WEAPON_MOD_DEPENDS_ON,
  WEAPON_MOD_FORBIDS,
  WEAPON_MOD_IDS,
  WEAPON_MOD_SILENCER_BONUS,
  WEAPON_MOD_TYPES,
  WEAPON_MOD_WEAPON_BOOSTS,
} from '../data/weaponModIndex'

/**
 * Concealment / silencer math that must run in the main bundle.
 *
 * This module deliberately reads only the compact `weaponModIndex` data so
 * detection risk is correct even when a shared link opens straight on the
 * skills screen (the full mod dataset is a lazy chunk).
 */

const POSITION_BY_ID = new Map<string, number>(
  WEAPON_MOD_IDS.map((id, index) => [id, index]),
)

/** Position of a part id in the frozen `WEAPON_MOD_IDS` list. */
export function modPosition(id: string): number | undefined {
  return POSITION_BY_ID.get(id)
}

/** Slot type of a part id (`barrel`, `sight`, `bonus`, ...). */
export function weaponModType(id: string): string | undefined {
  const position = POSITION_BY_ID.get(id)
  return position === undefined ? undefined : WEAPON_MOD_TYPES[position]
}

interface BaselineRow {
  type: string
  forbids: number[]
}

const BASELINE: Record<string, BaselineRow[]> = Object.fromEntries(
  Object.entries(WEAPON_BASELINE_SLOTS).map(([weaponId, rows]) => [
    weaponId,
    rows.map(([type, forbids]) => ({ type, forbids })),
  ]),
)

function baselineRows(weaponId: string): BaselineRow[] {
  return BASELINE[weaponId] ?? []
}

function allowedPositions(weaponId: string): Set<number> {
  const allowed = new Set(WEAPON_MOD_CANDIDATES[weaponId] ?? [])
  // Boosts are only legal on the weapons whose black-market skins grant them
  // (`weapon_skins[].bonus`), not the global set — matches `create_bonuses`.
  for (const position of WEAPON_MOD_WEAPON_BOOSTS[weaponId] ?? []) allowed.add(position)
  return allowed
}

function dependsOn(position: number): string | undefined {
  return WEAPON_MOD_DEPENDS_ON[position]
}

function forbidsOf(position: number): readonly number[] {
  return WEAPON_MOD_FORBIDS[position] ?? []
}

/**
 * Resolve a stored mod selection into the parts that actually stay in the
 * blueprint. Mirrors the game closely enough for concealment and codec use:
 *
 * 1. unknown / unavailable parts are dropped;
 * 2. one part per slot type survives (the last one clicked wins);
 * 3. parts forbidden by the kept parts (own `forbids` plus recursive `adds`)
 *    or by a still-installed default part are removed, repeatedly.
 */
export function sanitizeWeaponMods(
  weaponId: string,
  ids: readonly string[] | undefined,
): string[] {
  if (!ids || ids.length === 0) return []
  const allowed = allowedPositions(weaponId)
  const byType = new Map<string, number>()
  for (const id of ids) {
    if (typeof id !== 'string') continue
    const position = POSITION_BY_ID.get(id)
    if (position === undefined || !allowed.has(position)) continue
    const type = WEAPON_MOD_TYPES[position]
    if (type === undefined) continue
    // Last occurrence wins, like clicking the part in the in-game menu.
    byType.delete(type)
    byType.set(type, position)
  }

  const base = baselineRows(weaponId)
  let positions = [...byType.values()]
  for (;;) {
    const selectedTypes = new Set(
      positions.map((position) => WEAPON_MOD_TYPES[position]).filter(Boolean),
    )
    const presentTypes = new Set(base.map((row) => row.type))
    for (const type of selectedTypes) presentTypes.add(type)

    const forbidden = new Set<number>()
    for (const row of base) {
      if (!selectedTypes.has(row.type)) {
        for (const target of row.forbids) forbidden.add(target)
      }
    }
    for (const position of positions) {
      for (const target of forbidsOf(position)) forbidden.add(target)
    }

    const kept = positions.filter((position) => {
      if (forbidden.has(position)) return false
      const dependency = dependsOn(position)
      if (dependency !== undefined && !presentTypes.has(dependency)) return false
      return true
    })
    if (kept.length === positions.length) break
    positions = kept
  }
  return positions.map((position) => WEAPON_MOD_IDS[position])
}

/**
 * Concealment delta of one installed part. Weapon-level `override` entries
 * replace the part's own stats, exactly like `WeaponFactoryManager:_part_data`.
 */
export function weaponModConcealment(weaponId: string, id: string): number {
  const override = WEAPON_MOD_CONCEALMENT_OVERRIDE[weaponId]?.[id]
  if (override !== undefined) return override
  const position = POSITION_BY_ID.get(id)
  return position === undefined ? 0 : (WEAPON_MOD_CONCEALMENT[position] ?? 0)
}

/** Weapon concealment with mods installed, including weapon-level overrides. */
export function weaponConcealment(
  weaponId: string,
  ids: readonly string[] | undefined,
): number {
  const base = WEAPON_CONCEALMENT[weaponId] ?? 0
  let total = base
  for (const id of sanitizeWeaponMods(weaponId, ids)) {
    total += weaponModConcealment(weaponId, id)
  }
  return total
}

export interface WeaponSilencer {
  silenced: boolean
  /** Optical Illusions Ace concealment bonus for this weapon. */
  bonus: number
}

/**
 * Whether the weapon currently has a silencer and how much Optical Illusions
 * Ace adds for it (`BlackMarketManager:get_silencer_concealment_modifiers`).
 *
 * A built-in silencer lives on a default blueprint part. Replacing a part of
 * the same type removes it, so the bonus disappears with it.
 */
export function weaponSilencer(
  weaponId: string,
  ids: readonly string[] | undefined,
): WeaponSilencer {
  const clean = sanitizeWeaponMods(weaponId, ids)
  for (const id of clean) {
    const position = POSITION_BY_ID.get(id)
    if (position === undefined) continue
    const bonus = WEAPON_MOD_SILENCER_BONUS[position]
    if (bonus !== undefined) return { silenced: true, bonus }
  }
  const defaultBonus = WEAPON_DEFAULT_SILENCER_BONUS[weaponId]
  if (defaultBonus !== undefined) {
    const defaultType = WEAPON_DEFAULT_SILENCER_TYPE[weaponId]
    const replaced =
      defaultType !== undefined &&
      clean.some((id) => weaponModType(id) === defaultType)
    if (!replaced) return { silenced: true, bonus: defaultBonus }
  }
  return { silenced: false, bonus: 0 }
}
