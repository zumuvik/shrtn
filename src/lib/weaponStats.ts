import {
  WEAPON_MOD_CONFIG,
  WEAPON_MOD_MOUNTS,
  WEAPON_MOD_PARTS,
  WEAPON_STAT_TABLES,
  WEAPON_MOD_META,
  type WeaponModConfig,
  type WeaponModMeta,
  type WeaponModPart,
  type WeaponModStats,
} from '../data/weaponMods'
import {
  sanitizeWeaponMods,
  weaponConcealment,
  weaponSilencer,
} from './weaponConcealment'

/**
 * Full weapon stat math for the lazy weapons screen. Mirrors the Lua
 * `WeaponFactoryManager` / `WeaponDescription` pipeline:
 *
 *   default blueprint -> installed parts -> forbidden/depends_on -> stats
 *
 * Only the lazy chunk imports this module.
 */

export interface WeaponStats {
  magazine: number | null
  totalAmmo: number | null
  rof: number | null
  damage: number | null
  accuracy: number | null
  stability: number | null
  concealment: number
  threat: number | null
  /** Reload time in seconds. */
  reload: number | null
  silenced: boolean
  oiBonus: number
  fireModeAuto: boolean
  fireModeSingle: boolean
  gadget: boolean
  /** Final blueprint part ids, in assembly order. */
  blueprint: string[]
  /** Parts removed by `forbids` / `depends_on`. */
  forbidden: string[]
}

export interface WeaponModView extends WeaponModMeta {
  id: string
  slots: string[]
}

interface ResolvedPart extends WeaponModPart {
  id: string
}

/** An override entry; `dependsOn: null` clears the base part's dependency. */
type PartOverride = Partial<Omit<WeaponModPart, 'dependsOn'>> & {
  dependsOn?: string | null
}

function overrideFor(
  weapon: WeaponModConfig,
  partId: string,
  blueprintOverride?: Record<string, PartOverride>,
): PartOverride | undefined {
  const own = weapon.overrides?.[partId]
  const extra = blueprintOverride?.[partId]
  if (!own && !extra) return undefined
  return { ...(own ?? {}), ...(extra ?? {}) }
}

function resolvePart(
  partId: string,
  weapon: WeaponModConfig,
  blueprintOverride?: Record<string, PartOverride>,
): ResolvedPart | null {
  const base = WEAPON_MOD_PARTS[partId]
  if (!base) return null
  const override = overrideFor(weapon, partId, blueprintOverride)
  if (!override) return { ...base, id: partId }
  const merged: ResolvedPart = { ...base, ...override, id: partId } as ResolvedPart
  if (override.dependsOn === null) delete merged.dependsOn
  return merged
}

/**
 * `WeaponFactoryManager:_get_override_parts`. Mount parts replace fields on
 * their target; later blueprint parts win for the same field.
 */
function blueprintOverrides(
  blueprint: string[],
): Record<string, PartOverride> {
  const out: Record<string, PartOverride> = {}
  for (const partId of blueprint) {
    const mounts = WEAPON_MOD_MOUNTS[partId]
    if (!mounts) continue
    for (const [target, override] of Object.entries(mounts)) {
      out[target] = { ...(out[target] ?? {}), ...override }
    }
  }
  return out
}

interface ForbiddenResult {
  forbidden: Record<string, string>
}

/** `WeaponFactoryManager:_get_forbidden_parts`, including recursive `adds`. */
function forbiddenParts(
  weapon: WeaponModConfig,
  blueprint: string[],
  override: Record<string, PartOverride>,
): ForbiddenResult {
  const forbidden: Record<string, string> = {}
  const seen = new Set<string>()

  const scanAdds = (adds: readonly string[]) => {
    for (const addId of adds) {
      if (seen.has(addId)) continue
      seen.add(addId)
      const part = resolvePart(addId, weapon, override)
      if (!part) {
        forbidden[addId] = addId
        continue
      }
      if (part.dependsOn) {
        const satisfied = adds.some((other) => {
          const otherPart = resolvePart(other, weapon, override)
          return otherPart?.type === part.dependsOn
        })
        if (!satisfied) forbidden[addId] = part.dependsOn
      }
      for (const target of part.forbids ?? []) forbidden[target] = addId
      if (part.adds?.length) scanAdds(part.adds)
    }
  }

  for (const partId of blueprint) {
    const part = resolvePart(partId, weapon, override)
    if (!part) {
      forbidden[partId] = partId
      continue
    }
    if (part.dependsOn) {
      const satisfied = blueprint.some((other) => {
        const otherPart = resolvePart(other, weapon, override)
        return otherPart?.type === part.dependsOn
      })
      if (!satisfied) forbidden[partId] = part.dependsOn
    }
    for (const target of part.forbids ?? []) forbidden[target] = partId
    if (part.adds?.length) scanAdds(part.adds)
  }
  return { forbidden }
}

/**
 * Build the final blueprint from the default one and the installed parts,
 * following `WeaponFactoryManager:change_part_blueprint_only`: a part of the
 * same type is removed first and the new part is appended.
 */
function buildBlueprint(weapon: WeaponModConfig, selected: readonly string[]): string[] {
  const blueprint = [...weapon.baseline]
  for (const partId of selected) {
    const part = WEAPON_MOD_PARTS[partId]
    if (!part) continue
    const type = part.type
    if (type) {
      const index = blueprint.findIndex(
        (other) => WEAPON_MOD_PARTS[other]?.type === type,
      )
      if (index >= 0) blueprint.splice(index, 1)
    }
    blueprint.push(partId)
  }
  return blueprint
}

function statValue(record: WeaponModStats | undefined, key: keyof WeaponModStats): number | null {
  const value = record?.[key]
  return typeof value === 'number' ? value : null
}

interface StatSums {
  [key: string]: number
}

function sumStats(
  weapon: WeaponModConfig,
  blueprint: string[],
  forbidden: Record<string, string>,
  override: Record<string, PartOverride>,
): { sums: StatSums; customStats: Array<Record<string, number | string | boolean>> } {
  const sums: StatSums = {}
  const customStats: Array<Record<string, number | string | boolean>> = []
  for (const partId of blueprint) {
    if (forbidden[partId]) continue
    const part = resolvePart(partId, weapon, override)
    if (!part) continue
    for (const [key, value] of Object.entries(part.stats ?? {})) {
      if (typeof value === 'number') sums[key] = (sums[key] ?? 0) + value
    }
    if (part.customStats) customStats.push(part.customStats)
  }
  return { sums, customStats }
}

function clampIndex(index: number, length: number): number {
  return Math.max(1, Math.min(Math.round(index), length))
}

function tableValue(name: keyof typeof WEAPON_STAT_TABLES, index: number): number | null {
  const table = WEAPON_STAT_TABLES[name] as readonly number[]
  if (!table?.length) return null
  return table[index - 1] ?? null
}

function percentFromIndex(
  name: 'spread' | 'recoil',
  rawIndex: number,
): number | null {
  const table = WEAPON_STAT_TABLES[name] as readonly number[]
  if (!table.length) return null
  const index = clampIndex(rawIndex, table.length)
  const value = table[index - 1]
  const first = table[0]
  const last = table[table.length - 1]
  const low = Math.min(first, last) * 10
  const high = Math.max(first, last) * 10
  if (high === low) return null
  const adjusted = high - value * 10
  return Math.max(0, Math.min(100, (adjusted / (high - low)) * 100))
}

function hasStat(part: WeaponModPart | undefined, key: keyof WeaponModStats): boolean {
  return typeof part?.stats?.[key] === 'number'
}

/**
 * Compute the exact in-game stats for a weapon with a set of installed mods.
 * `selected` is sanitized first, so conflicting or foreign parts are dropped.
 */
export function computeWeaponStats(
  weaponId: string,
  selected: readonly string[] | undefined,
): WeaponStats | null {
  const weapon = WEAPON_MOD_CONFIG[weaponId]
  if (!weapon) return null
  const clean = sanitizeWeaponMods(weaponId, selected)
  const blueprint = buildBlueprint(weapon, clean)
  const override = blueprintOverrides(blueprint)
  const { forbidden } = forbiddenParts(weapon, blueprint, override)
  const { sums, customStats } = sumStats(weapon, blueprint, forbidden, override)

  const base = weapon.base
  const damageMod = base.damageMod || 1

  // Damage: table index shift, or an ammo-swap projectile value.
  let damage: number | null = null
  if (base.damage !== null) {
    const index = clampIndex(base.damage + (sums.damage ?? 0), WEAPON_STAT_TABLES.damage.length)
    damage = (tableValue('damage', index) ?? 0) * 10 * damageMod
  }
  for (const partId of blueprint) {
    if (forbidden[partId]) continue
    const part = resolvePart(partId, weapon, override)
    const key = part?.customStats?.launcher_grenade
    if (typeof key !== 'string') continue
    const projectile = weapon.projectiles?.[key]
    if (typeof projectile === 'number') damage = projectile
  }

  const accuracy =
    base.spread !== null ? percentFromIndex('spread', base.spread + (sums.spread ?? 0)) : null
  const stability =
    base.recoil !== null ? percentFromIndex('recoil', base.recoil + (sums.recoil ?? 0)) : null

  let threat: number | null = null
  if (base.suppression !== null) {
    const table = WEAPON_STAT_TABLES.suppression
    const index = clampIndex(base.suppression + (sums.suppression ?? 0), table.length)
    const low = Math.min(table[0], table[table.length - 1]) * 10
    threat = (table[index - 1] ?? 0) * 10 - low
  }

  let reload: number | null = null
  if (base.reload !== null && base.reloadTime !== null) {
    const table = WEAPON_STAT_TABLES.reload
    const index = clampIndex(base.reload + (sums.reload ?? 0), table.length)
    const mult = table[index - 1] ?? 1
    reload = base.reloadTime / mult
  }

  // Magazine: `CLIP + extra_ammo[base + mod offset] + custom ammo offset`.
  let magazine: number | null = null
  if (base.clip !== null) {
    const table = WEAPON_STAT_TABLES.extra_ammo
    magazine = base.clip
    for (const partId of blueprint) {
      if (forbidden[partId]) continue
      const part = resolvePart(partId, weapon, override)
      const offset = part?.stats?.extra_ammo
      if (typeof offset === 'number') {
        const tableIndex = base.extraAmmo + offset
        const value = table[tableIndex - 1]
        if (typeof value === 'number') magazine += value
      }
      const ammoOffset = part?.customStats?.ammo_offset
      if (typeof ammoOffset === 'number') magazine += ammoOffset
    }
  }

  // Total ammo: `AMMO_MAX * (1 + total_ammo_mod[base + mod shifts])`.
  let totalAmmo: number | null = null
  if (base.ammoMax !== null) {
    const table = WEAPON_STAT_TABLES.total_ammo_mod
    const index = clampIndex(base.totalAmmoMod + (sums.total_ammo_mod ?? 0), table.length)
    totalAmmo = base.ammoMax * (1 + (table[index - 1] ?? 0))
    if (magazine !== null) magazine = Math.min(magazine, totalAmmo)
  }

  // Rate of fire: `base * (1 + sum(multiplier - 1))`.
  let rof = base.rof
  if (rof !== null) {
    let multiplier = 1
    for (const custom of customStats) {
      const value = custom.fire_rate_multiplier
      if (typeof value === 'number') multiplier += value - 1
    }
    rof = rof * multiplier
  }

  const silencer = weaponSilencer(weaponId, clean)
  const perks = new Set<string>()
  for (const partId of blueprint) {
    if (forbidden[partId]) continue
    for (const perk of resolvePart(partId, weapon, override)?.perks ?? []) perks.add(perk)
  }

  return {
    magazine: magazine === null ? null : Math.round(magazine),
    totalAmmo: totalAmmo === null ? null : Math.round(totalAmmo),
    rof: rof === null ? null : Math.round(rof),
    damage: damage === null ? null : Math.round(damage * 100) / 100,
    accuracy: accuracy === null ? null : Math.round(accuracy * 100) / 100,
    stability: stability === null ? null : Math.round(stability * 100) / 100,
    concealment: weaponConcealment(weaponId, clean),
    threat: threat === null ? null : Math.round(threat * 100) / 100,
    reload: reload === null ? null : Math.round(reload * 100) / 100,
    silenced: silencer.silenced,
    oiBonus: silencer.bonus,
    fireModeAuto: perks.has('fire_mode_auto') || perks.has('fire_mode_burst'),
    fireModeSingle: perks.has('fire_mode_single'),
    gadget: perks.has('gadget'),
    blueprint,
    forbidden: Object.keys(forbidden).filter((part) => blueprint.includes(part)),
  }
}

/** Stat differences for a hovered mod (`installed` -> `installed + mod`). */
export function weaponStatDelta(
  weaponId: string,
  installed: readonly string[],
  modId: string,
): Partial<Record<keyof WeaponStats, number>> {
  const next = sanitizeWeaponMods(weaponId, [...installed, modId])
  const before = computeWeaponStats(weaponId, installed)
  const after = computeWeaponStats(weaponId, next)
  const delta: Partial<Record<keyof WeaponStats, number>> = {}
  if (!before || !after) return delta
  const keys = [
    'damage',
    'accuracy',
    'stability',
    'concealment',
    'threat',
    'magazine',
    'totalAmmo',
    'reload',
    'rof',
    'oiBonus',
  ] as const
  for (const key of keys) {
    const a = before[key]
    const b = after[key]
    if (typeof a === 'number' && typeof b === 'number' && b !== a) {
      delta[key] = Math.round((b - a) * 100) / 100
    }
  }
  return delta
}

/** All installed mods for a weapon, grouped by slot order from the dataset. */
export function weaponSlots(weaponId: string): Array<{ type: string; mods: string[] }> {
  return WEAPON_MOD_CONFIG[weaponId]?.slots ?? []
}

/** Metadata for one part id, falling back to a minimal record. */
export function weaponModMeta(partId: string): WeaponModMeta {
  return (
    WEAPON_MOD_META[partId] ?? {
      name: { en: partId, ru: partId },
      nameId: null,
      type: WEAPON_MOD_PARTS[partId]?.type ?? null,
      dlc: null,
      free: true,
      legacy: false,
    }
  )
}

export { hasStat, statValue }
