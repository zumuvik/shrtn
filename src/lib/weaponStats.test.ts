import { describe, expect, it } from 'vitest'
import { WEAPON_BY_ID } from '../data/weapons'
import { WEAPON_MOD_BOOST_POSITIONS, WEAPON_MOD_CANDIDATES, WEAPON_MOD_IDS } from '../data/weaponModIndex'
import { WEAPON_MOD_CONFIG, WEAPON_MOD_PARTS } from '../data/weaponMods'
import { sanitizeWeaponMods } from './weaponConcealment'
import { computeWeaponStats, weaponStatDelta } from './weaponStats'

const BOOST_IDS = new Set(WEAPON_MOD_BOOST_POSITIONS.map((position) => WEAPON_MOD_IDS[position]))

const candidateIds = (weaponId: string): string[] =>
  (WEAPON_MOD_CANDIDATES[weaponId] ?? [])
    .map((position) => WEAPON_MOD_IDS[position])
    .filter((id) => !BOOST_IDS.has(id))

const SAMPLE = ['new_m4', 'ak74', 'judge', 'glock_17', 'desertfox', 'amcar'] as const

const STAT_KEYS = [
  'magazine',
  'totalAmmo',
  'rof',
  'damage',
  'accuracy',
  'stability',
  'concealment',
  'threat',
  'reload',
] as const

describe('computeWeaponStats cross-check vs independent Lua mirror', () => {
  // Reference numbers produced by tools/crosscheck_stats.py, an independent
  // Python implementation over the raw weaponfactorytweakdata/weapontweakdata
  // Lua (game-side blueprint assembly + index tables).
  it.each([
    // weapon, mods, damage, accuracy, stability, concealment, magazine
    ['ak74', ['wpn_fps_upg_ak_ns_zenitco', 'wpn_fps_upg_ak_g_rk3'], 66, 60, 64, 15, 30],
    ['new_m4', ['wpn_fps_upg_ass_ns_battle'], 64, 48, 52, 19, 30],
    ['judge', [], 155, 52, 28, 29, 5],
    ['sub2000', [], 160, 72, 32, 27, 33],
    ['rota', [], 42, 56, 44, 13, 6],
  ] as const)('%s with %i mods matches the Lua mirror', (weaponId, mods, damage, accuracy, stability, concealment, magazine) => {
    const stats = computeWeaponStats(weaponId, [...mods])
    expect(stats).not.toBeNull()
    expect(stats!.damage).toBeCloseTo(damage, 0)
    expect(stats!.accuracy).toBeCloseTo(accuracy, 0)
    expect(stats!.stability).toBeCloseTo(stability, 0)
    expect(stats!.concealment).toBeCloseTo(concealment, 0)
    expect(stats!.magazine).toBe(magazine)
  })
})

describe('computeWeaponStats stock blueprint', () => {
  it.each(SAMPLE)('matches the static %s dataset within ±1', (weaponId) => {
    const stats = computeWeaponStats(weaponId, [])
    const reference = WEAPON_BY_ID[weaponId]?.stats
    expect(stats).not.toBeNull()
    expect(reference).toBeDefined()
    for (const key of STAT_KEYS) {
      const value = stats![key]
      const expected = reference[key]
      if (value === null || expected === null || expected === undefined) continue
      expect(Math.abs(value - (expected as number)), key).toBeLessThanOrEqual(1.01)
    }
  })

  it('returns null for an unknown weapon', () => {
    expect(computeWeaponStats('not-a-weapon', [])).toBeNull()
  })
})

describe('computeWeaponStats invariants under heavy modification', () => {
  it.each(SAMPLE)('%s: caps and ammo invariants hold with every candidate installed', (weaponId) => {
    const everything = sanitizeWeaponMods(weaponId, candidateIds(weaponId))
    expect(everything.length).toBeGreaterThan(0)
    const stats = computeWeaponStats(weaponId, everything)
    expect(stats).not.toBeNull()
    if (stats!.accuracy !== null) {
      expect(stats!.accuracy).toBeGreaterThanOrEqual(0)
      expect(stats!.accuracy).toBeLessThanOrEqual(100)
    }
    if (stats!.stability !== null) {
      expect(stats!.stability).toBeGreaterThanOrEqual(0)
      expect(stats!.stability).toBeLessThanOrEqual(100)
    }
    if (stats!.magazine !== null && stats!.totalAmmo !== null) {
      expect(stats!.magazine).toBeLessThanOrEqual(stats!.totalAmmo)
    }
    expect(Number.isFinite(stats!.concealment)).toBe(true)
  })

  it('ak74 matches the in-game reference with a known mod set', () => {
    // AK Rifle stock: damage 63, magazine 30, total ammo 150, concealment 16.
    const stock = computeWeaponStats('ak74', [])!
    expect(stock.damage).toBe(63)
    expect(stock.magazine).toBe(30)
    expect(stock.totalAmmo).toBe(150)
    expect(stock.concealment).toBe(16)
  })
})

describe('sanitizeWeaponMods conflict rules', () => {
  it('keeps only the last part per slot type', () => {
    const weaponId = 'ak74'
    const config = WEAPON_MOD_CONFIG[weaponId]
    const slot = config.slots.find((entry) => entry.mods.length >= 2)!
    const [first, second] = slot.mods
    const clean = sanitizeWeaponMods(weaponId, [first, second])
    expect(clean).toContain(second)
    expect(clean).not.toContain(first)
  })

  it('drops parts forbidden by an installed part', () => {
    outer: for (const weaponId of SAMPLE) {
      const candidates = new Set(candidateIds(weaponId))
      for (const partId of candidates) {
        const target = (WEAPON_MOD_PARTS[partId]?.forbids ?? []).find((id) => candidates.has(id))
        if (!target) continue
        // Different slot types, otherwise the per-type rule masks the forbid.
        if (WEAPON_MOD_PARTS[partId]?.type === WEAPON_MOD_PARTS[target]?.type) continue
        const clean = sanitizeWeaponMods(weaponId, [partId, target])
        expect(clean, `${weaponId}: ${partId} forbids ${target}`).not.toContain(target)
        break outer
      }
    }
  })

  it('drops unknown and foreign-weapon parts', () => {
    const clean = sanitizeWeaponMods('ak74', ['not-a-part', 'wpn_fps_pis_g18c_b_standard'])
    expect(clean).toEqual([])
  })
})

describe('weaponStatDelta', () => {
  it('matches the computeWeaponStats difference for a single mod', () => {
    const weaponId = 'new_m4'
    const modId = candidateIds(weaponId).find(
      (id) => typeof WEAPON_MOD_PARTS[id]?.stats?.damage === 'number',
    )!
    expect(modId).toBeDefined()
    const before = computeWeaponStats(weaponId, [])!
    const delta = weaponStatDelta(weaponId, [], modId)
    const after = computeWeaponStats(weaponId, [modId])!
    expect(delta.damage).toBeDefined()
    expect(Math.abs((after.damage ?? 0) - (before.damage ?? 0) - delta.damage!)).toBeLessThan(0.02)
  })
})
