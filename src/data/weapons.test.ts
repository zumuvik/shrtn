import { describe, expect, it } from 'vitest'
import { WEAPON_BY_ID, WEAPON_CATEGORIES, WEAPONS, WEAPONS_BY_SLOT } from './weapons'
import {
  DEFAULT_PRIMARY_ID,
  DEFAULT_SECONDARY_ID,
  PRIMARY_WEAPON_IDS,
  SECONDARY_WEAPON_IDS,
  WEAPON_CONCEALMENT,
} from './weaponIndex'
import { normalizeLoadout, sanitizeBuild } from '../lib/build'
import { decodeBuild, encodeBuild } from '../lib/codec'
import { sanitizeWeaponMods } from '../lib/weaponConcealment'
import { WEAPON_MOD_CANDIDATES, WEAPON_MOD_IDS } from './weaponModIndex'
import { detectionRisk, totalConcealment, weaponPairConcealment } from '../lib/stats'
import { EMPTY_BUILD } from '../lib/types'

const iconFiles = new Set(
  Object.keys(import.meta.glob('../../public/assets/weapons/*.png', { eager: true })).map(
    (path) => path.split('/').pop(),
  ),
)

/** Rebuild an older share code: `bytesToDrop` tail bytes gone, version 1. */
function legacyCode(code: string, bytesToDrop: number): string {
  return withVersion(dropTail(code, bytesToDrop), 1)
}

function codeBytes(code: string): number[] {
  const normalized = code.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
  const binary = atob(padded)
  const bytes: number[] = []
  for (let i = 0; i < binary.length; i += 1) bytes.push(binary.charCodeAt(i))
  return bytes
}

function bytesToCode(bytes: number[]): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function dropTail(code: string, bytesToDrop: number): string {
  const bytes = codeBytes(code)
  for (let i = 0; i < bytesToDrop; i += 1) bytes.pop()
  return bytesToCode(bytes)
}

function withVersion(code: string, version: number): string {
  const bytes = codeBytes(code)
  bytes[0] = version
  return bytesToCode(bytes)
}

describe('weapon dataset', () => {
  it('matches the AK Rifle (ak74) reference values', () => {
    const ak74 = WEAPON_BY_ID.ak74
    expect(ak74).toBeDefined()
    expect(ak74.slot).toBe('primary')
    expect(ak74.category).toBe('assault_rifle')
    expect(ak74.name).toEqual({ en: 'AK Rifle', ru: 'Винтовка AK' })
    expect(ak74.stats).toMatchObject({
      magazine: 30,
      totalAmmo: 150,
      rof: 652,
      damage: 63,
      concealment: 16,
      reload: 3.87,
    })
    expect(ak74.free).toBe(true)
  })

  it('mirrors the frozen codec indices', () => {
    expect(PRIMARY_WEAPON_IDS).toHaveLength(WEAPONS_BY_SLOT.primary.length)
    expect(SECONDARY_WEAPON_IDS).toHaveLength(WEAPONS_BY_SLOT.secondary.length)
    expect(PRIMARY_WEAPON_IDS).toContain(DEFAULT_PRIMARY_ID)
    expect(SECONDARY_WEAPON_IDS).toContain(DEFAULT_SECONDARY_ID)
    expect(WEAPON_CONCEALMENT[DEFAULT_PRIMARY_ID]).toBe(21)
    expect(WEAPON_CONCEALMENT[DEFAULT_SECONDARY_ID]).toBe(30)
  })

  it('has names, finite stats and real icons for every weapon', () => {
    expect(WEAPONS_BY_SLOT.primary).toHaveLength(139)
    expect(WEAPONS_BY_SLOT.secondary).toHaveLength(84)
    expect(WEAPONS).toHaveLength(223)

    const categoryKeys = new Set(
      WEAPON_CATEGORIES.map((entry) => `${entry.slot}:${entry.key}`),
    )
    for (const weapon of WEAPONS) {
      expect(weapon.name.ru.trim(), `${weapon.id} ru`).not.toBe('')
      expect(weapon.name.en.trim(), `${weapon.id} en`).not.toBe('')
      expect(categoryKeys.has(`${weapon.slot}:${weapon.category}`), `${weapon.id} category`).toBe(
        true,
      )
      for (const value of Object.values(weapon.stats)) {
        if (value !== null) expect(Number.isFinite(value), `${weapon.id} finite`).toBe(true)
      }
      expect(iconFiles.has(`${weapon.id}.png`), `${weapon.id} icon`).toBe(true)
    }
  })

  it('covers the official weapon category tabs for both slots', () => {    const primary = WEAPON_CATEGORIES.filter((entry) => entry.slot === 'primary')
    const secondary = WEAPON_CATEGORIES.filter((entry) => entry.slot === 'secondary')
    expect(primary.map((entry) => entry.key)).toEqual([
      'assault_rifle',
      'shotgun',
      'lmg',
      'snp',
      'akimbo_pistol',
      'akimbo_smg',
      'akimbo_shotgun',
      'wpn_special',
    ])
    expect(secondary.map((entry) => entry.key)).toEqual(['pistol', 'smg', 'wpn_special', 'shotgun', 'snp'])
    for (const entry of WEAPON_CATEGORIES) {
      expect(entry.name.en.trim()).not.toBe('')
      expect(entry.name.ru.trim()).not.toBe('')
    }
  })
})

describe('weapon availability', () => {
  it('marks delisted collaboration packs as legacy', () => {
    const legacy = WEAPONS.filter((weapon) => weapon.legacy)
    expect(legacy.map((weapon) => weapon.id).sort()).toEqual([
      'contraband',
      'corgi',
      'desertfox',
      'g26',
      'model70',
      'packrat',
      'pl14',
      'schakal',
      'sparrow',
      'sr2',
      'tti',
      'x_packrat',
      'x_sr2',
    ])
    for (const weapon of legacy) {
      expect(weapon.dlc, weapon.id).not.toBeNull()
      expect(weapon.free, weapon.id).toBe(false)
    }
    expect(legacy).toHaveLength(13)
  })

  it('keeps the Commando 101 as a regular paid DLC, not a delisted pack', () => {
    const ray = WEAPON_BY_ID.ray
    expect(ray.dlc).toBe('friend')
    expect(ray.free).toBe(false)
    expect(ray.legacy).toBe(false)
  })

  it('keeps free community weapons out of the paid DLC badge group', () => {
    for (const id of ['judge', 'spas12', 'akm_gold', 'usp', 'g22c', 'm1928', 'b682', 'lemming']) {
      const weapon = WEAPON_BY_ID[id]
      expect(weapon, id).toBeDefined()
      expect(weapon.dlc, id).toBe('pd2_clan')
      expect(weapon.free, id).toBe(true)
      expect(weapon.legacy, id).toBe(false)
    }
    expect(WEAPONS.filter((weapon) => weapon.dlc && !weapon.free && !weapon.legacy)).toHaveLength(117)
  })

  it('keeps the Flintlock Freddy as a valid event sniper without RU text', () => {
    const bessy = WEAPON_BY_ID.bessy
    expect(bessy.slot).toBe('primary')
    expect(bessy.category).toBe('snp')
    expect(bessy.name).toEqual({ en: 'Flintlock Freddy', ru: 'Flintlock Freddy' })
    expect(bessy.dlc).toBe('pda10_bessy')
    expect(bessy.legacy).toBe(false)
    expect(bessy.stats.damage).toBe(10000)
  })
})

describe('weapon concealment', () => {
  const withPair = (primaryId: string, secondaryId: string, armor = 'suit') => ({
    ...EMPTY_BUILD,
    armor,
    primaryId,
    secondaryId,
  })

  it('sums the selected pair from the in-game concealment index', () => {
    expect(weaponPairConcealment(withPair('amcar', 'glock_17'))).toBe(51)
    expect(weaponPairConcealment(withPair('x_shrew', 'glock_17'))).toBe(60)
  })

  it('lowers concealment and raises detection risk with a loud pair', () => {
    const quiet = withPair('x_shrew', 'glock_17', 'ctv')
    const loud = withPair('mg42', 'ray', 'ctv')
    expect(totalConcealment(quiet)).toBeGreaterThan(totalConcealment(loud))
    expect(detectionRisk(quiet)).toBeLessThan(detectionRisk(loud))
  })

  it('reaches the in-game concealment cap with the quietest pair', () => {
    const quiet = { ...withPair('x_shrew', 'glock_17'), perkCards: 9 }
    expect(totalConcealment(quiet)).toBe(119)
    expect(detectionRisk(quiet)).toBe(3)
    expect(totalConcealment({ ...EMPTY_BUILD, perkCards: 9 })).toBe(112)
  })
})

describe('weapon backwards compatibility', () => {
  it('defaults stale builds to the stock primary/secondary', () => {
    expect(sanitizeBuild({}).primaryId).toBe(DEFAULT_PRIMARY_ID)
    expect(sanitizeBuild({}).secondaryId).toBe(DEFAULT_SECONDARY_ID)
    expect(normalizeLoadout({ ...EMPTY_BUILD, primaryId: 'not-a-weapon' }).primaryId).toBe(
      DEFAULT_PRIMARY_ID,
    )
    expect(normalizeLoadout({ ...EMPTY_BUILD, secondaryId: 'nope' }).secondaryId).toBe(
      DEFAULT_SECONDARY_ID,
    )
  })

  it('roundtrips weapon ids through the share code', () => {
    const state = { ...EMPTY_BUILD, primaryId: 'ak74', secondaryId: 'p226' }
    const decoded = decodeBuild(encodeBuild(state))
    expect(decoded?.primaryId).toBe('ak74')
    expect(decoded?.secondaryId).toBe('p226')
  })

  it('decodes v1 codes without weapons to the stock loadout', () => {
    const code = encodeBuild({ ...EMPTY_BUILD, primaryId: 'ak74', secondaryId: 'p226' })
    const v1 = decodeBuild(legacyCode(code, 2))
    expect(v1).not.toBeNull()
    expect(v1?.primaryId).toBe(DEFAULT_PRIMARY_ID)
    expect(v1?.secondaryId).toBe(DEFAULT_SECONDARY_ID)

    const preMelee = decodeBuild(legacyCode(code, 3))
    expect(preMelee).not.toBeNull()
    expect(preMelee?.meleeId).toBe(EMPTY_BUILD.meleeId)
    expect(preMelee?.primaryId).toBe(DEFAULT_PRIMARY_ID)
    expect(preMelee?.secondaryId).toBe(DEFAULT_SECONDARY_ID)
  })

  it('sanitizes the reserved weaponMods field', () => {
    expect(sanitizeBuild({}).weaponMods).toBeUndefined()
    const real = WEAPON_MOD_CANDIDATES[DEFAULT_PRIMARY_ID]
      .map((position) => WEAPON_MOD_IDS[position])
      .find((id) => sanitizeWeaponMods(DEFAULT_PRIMARY_ID, [id]).length === 1)
    expect(real).toBeDefined()
    const withMods = sanitizeBuild({
      ...EMPTY_BUILD,
      weaponMods: {
        primary: [real!, 'not-a-part', 42 as unknown as string],
        secondary: [],
      },
    })
    expect(withMods.weaponMods).toEqual({ primary: [real!] })
  })

  it('roundtrips weapon mods through the v3 share code', () => {
    const candidates = WEAPON_MOD_CANDIDATES.ak74.map((position) => WEAPON_MOD_IDS[position])
    const expected = sanitizeWeaponMods('ak74', candidates)
    expect(expected.length).toBeGreaterThan(1)
    const state = { ...EMPTY_BUILD, primaryId: 'ak74', weaponMods: { primary: expected } }
    const decoded = decodeBuild(encodeBuild(state))
    expect(decoded?.primaryId).toBe('ak74')
    expect(decoded?.weaponMods?.primary).toEqual(expected)
    expect(decoded?.weaponMods?.secondary).toBeUndefined()
  })

  it('emits no mods bytes for a stock blueprint and decodes v2 codes', () => {
    const state = { ...EMPTY_BUILD, primaryId: 'ak74', secondaryId: 'p226' }
    const code = encodeBuild(state)
    // A stock v3 code is byte-identical to its v2 form apart from the version.
    const v2 = decodeBuild(withVersion(code, 2))
    expect(v2).not.toBeNull()
    expect(v2?.primaryId).toBe('ak74')
    expect(v2?.secondaryId).toBe('p226')
    expect(v2?.weaponMods).toBeUndefined()
    expect(codeBytes(code).length).toBe(codeBytes(encodeBuild(state)).length)

    const mods = sanitizeWeaponMods(
      'ak74',
      WEAPON_MOD_CANDIDATES.ak74.map((position) => WEAPON_MOD_IDS[position]),
    )
    const withMods = encodeBuild({ ...state, weaponMods: { primary: mods } })
    const extra = codeBytes(withMods).length - codeBytes(code).length
    expect(extra).toBeGreaterThan(0)
    // Truncating the mods section off a v3 code yields exactly its v2 form.
    const asV2 = decodeBuild(withVersion(dropTail(withMods, extra), 2))
    expect(asV2).not.toBeNull()
    expect(asV2?.primaryId).toBe('ak74')
    expect(asV2?.weaponMods).toBeUndefined()
  })
})
