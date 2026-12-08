import { describe, expect, it } from 'vitest'
import { EQUIPMENT, EQUIPMENT_BY_ID, THROWABLES } from '../data/perks'
import { normalizeLoadout, sanitizeBuild } from './build'
import { decodeBuild, encodeBuild } from './codec'
import { deployableStats, equipmentLocked, hasSecondSlot } from './equipment'
import { EMPTY_BUILD, type BuildState } from './types'

const withSkills = (skills: Record<string, 1 | 2>, extra: Partial<BuildState> = {}): BuildState => ({
  ...EMPTY_BUILD,
  ...extra,
  skills,
})

describe('equipment list', () => {
  it('matches the in-game deployable order and count', () => {
    expect(EQUIPMENT.map((item) => item.id)).toEqual([
      'ammo-bag',
      'armor-bag',
      'body-bag',
      'doctor-bag',
      'ecm',
      'fak',
      'ordnance-bag',
      'sentry',
      'sentry-silent',
      'spy-camera',
      'trip-mine',
    ])
  })

  it('has 16 throwables and 6 perk gadgets without duplicates or fakes', () => {
    const normal = THROWABLES.filter((item) => item.kind === 'throwable')
    const gadgets = THROWABLES.filter((item) => item.kind === 'gadget')
    expect(normal).toHaveLength(16)
    expect(gadgets).toHaveLength(6)
    expect(new Set(THROWABLES.map((item) => item.id)).size).toBe(THROWABLES.length)
    expect(THROWABLES.some((item) => item.id === 'laser-chronometer')).toBe(false)
    expect(THROWABLES.some((item) => item.id === 'flashbang')).toBe(false)
    expect(THROWABLES.some((item) => item.id === 'shock')).toBe(false)
    expect(gadgets.map((item) => item.perk)).toEqual([
      'hacker',
      'stoic',
      'leech',
      'kingpin',
      'sicario',
      'tag-team',
    ])
  })
})

describe('deployable amounts', () => {
  it('applies First Aid Kit and Doctor Bag skill counts', () => {
    expect(deployableStats(withSkills({}), 'fak').count).toBe(4)
    expect(deployableStats(withSkills({ uppers: 1 }), 'fak').count).toBe(11)
    expect(deployableStats(withSkills({ uppers: 2 }), 'fak').count).toBe(14)

    expect(deployableStats(withSkills({ 'combat-doctor': 1 }), 'doctor-bag')).toMatchObject({
      count: 2,
      uses: 2,
    })
    expect(deployableStats(withSkills({ 'combat-doctor': 2 }), 'doctor-bag')).toMatchObject({
      count: 2,
      uses: 4,
    })
  })

  it('applies trip mine and sentry counts', () => {
    expect(deployableStats(withSkills({}), 'trip-mine')).toMatchObject({
      count: 3,
      uses: 3,
      altCount: 3,
    })
    expect(deployableStats(withSkills({ 'more-firepower': 1 }), 'trip-mine')).toMatchObject({
      count: 7,
      uses: 4,
      altCount: 4,
    })
    expect(deployableStats(withSkills({ 'more-firepower': 2 }), 'trip-mine')).toMatchObject({
      count: 14,
      uses: 6,
      altCount: 6,
    })
    expect(deployableStats(withSkills({}), 'sentry').count).toBe(1)
    expect(deployableStats(withSkills({ 'tower-defense': 1 }), 'sentry').count).toBe(2)
    expect(deployableStats(withSkills({ 'tower-defense': 2 }), 'sentry').count).toBe(3)
    expect(deployableStats(withSkills({ 'tower-defense': 2 }), 'sentry-silent').count).toBe(3)
  })

  it('supports the ordnance bag and spy camera', () => {
    expect(deployableStats(withSkills({}), 'ordnance-bag')).toMatchObject({
      count: 1,
      uses: 4,
    })
    expect(deployableStats(withSkills({}), 'spy-camera')).toMatchObject({
      count: 2,
      uses: null,
    })
    expect(deployableStats(withSkills({}), 'spy-camera', true).count).toBe(1)
  })

  it('locks the suppressed sentry behind Engineering basic', () => {
    const suppressed = EQUIPMENT_BY_ID['sentry-silent']
    expect(equipmentLocked(withSkills({}), suppressed)).toBe(true)
    expect(equipmentLocked(withSkills({ engineering: 1 }), suppressed)).toBe(false)

    expect(normalizeLoadout({ ...EMPTY_BUILD, equipment: 'sentry-silent' }).equipment).toBe('sentry')
    expect(
      normalizeLoadout(withSkills({ engineering: 1 }, { equipment: 'sentry-silent' })).equipment,
    ).toBe('sentry-silent')
  })

  it('drops the suppressed sentry from the secondary slot when Engineering is lost', () => {
    const withEngineering = withSkills(
      { engineering: 1, 'jack-of-all-trades': 2 },
      { equipment: 'ammo-bag', equipment2: 'sentry-silent' },
    )
    expect(normalizeLoadout(withEngineering).equipment2).toBe('sentry-silent')

    const withoutEngineering = withSkills(
      { 'jack-of-all-trades': 2 },
      { equipment: 'ammo-bag', equipment2: 'sentry-silent' },
    )
    expect(normalizeLoadout(withoutEngineering).equipment2).toBe('')
  })

  it('halves a secondary deployable', () => {
    expect(deployableStats(withSkills({ uppers: 2 }), 'fak', true).count).toBe(7)
    expect(deployableStats(withSkills({ 'extra-lead': 1 }), 'ammo-bag', true).count).toBe(1)
  })
})

describe('second deployable slot', () => {
  it('requires Jack of All Trades aced', () => {
    expect(hasSecondSlot(withSkills({ 'jack-of-all-trades': 1 }))).toBe(false)
    expect(hasSecondSlot(withSkills({ 'jack-of-all-trades': 2 }))).toBe(true)

    const withoutAce = normalizeLoadout({ ...EMPTY_BUILD, equipment2: 'ammo-bag' })
    expect(withoutAce.equipment2).toBe('')

    const withAce = normalizeLoadout(
      withSkills({ 'jack-of-all-trades': 2 }, { equipment2: 'ammo-bag' }),
    )
    expect(withAce.equipment2).toBe('ammo-bag')
  })

  it('drops a secondary that matches the primary or is unknown', () => {
    const state = withSkills({ 'jack-of-all-trades': 2 }, { equipment2: 'doctor-bag' })
    expect(normalizeLoadout(state).equipment2).toBe('')
    expect(normalizeLoadout(sanitizeBuild({ ...state, equipment2: 'nope' })).equipment2).toBe('')
  })

  it('round-trips through the build code', () => {
    const state = withSkills(
      { 'jack-of-all-trades': 2 },
      { equipment: 'fak', equipment2: 'ammo-bag' },
    )
    const decoded = decodeBuild(encodeBuild(state))
    expect(decoded?.equipment).toBe('fak')
    expect(decoded?.equipment2).toBe('ammo-bag')

    const silent = withSkills(
      { engineering: 1, 'jack-of-all-trades': 2 },
      { equipment: 'sentry-silent', equipment2: 'ammo-bag' },
    )
    expect(decodeBuild(encodeBuild(silent))?.equipment).toBe('sentry-silent')

    for (const id of ['ordnance-bag', 'spy-camera']) {
      const state = withSkills(
        { 'jack-of-all-trades': 2 },
        { equipment: id, equipment2: 'ordnance-bag' },
      )
      expect(decodeBuild(encodeBuild(state))?.equipment).toBe(id)
      expect(decodeBuild(encodeBuild(state))?.equipment2).toBe('ordnance-bag')
    }
  })
})
