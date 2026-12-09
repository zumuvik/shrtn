import { describe, expect, it } from 'vitest'
import { ARMOR_BY_ID } from '../data/perks'
import {
  armorBreakdown,
  computeStats,
  detectionRisk,
  lowBlowCrit,
  sneakyBastardDodge,
  totalConcealment,
  yakuzaBonuses,
} from './stats'
import { EMPTY_BUILD, type BuildState } from './types'

const yakuza = (hpPercent: number, perkCards = 9, skills: Record<string, 1 | 2> = {}): BuildState => ({
  ...EMPTY_BUILD,
  perk: 'yakuza',
  hpPercent,
  perkCards,
  skills,
})

describe('Yakuza health scaling', () => {
  it('starts scaling only below 50% health', () => {
    expect(yakuzaBonuses(yakuza(100))).toMatchObject({ speedPct: 0, armorRecoveryPct: 0 })
    expect(yakuzaBonuses(yakuza(51))).toMatchObject({ speedPct: 0, armorRecoveryPct: 0 })
    expect(yakuzaBonuses(yakuza(50))).toMatchObject({ speedPct: 0, armorRecoveryPct: 0 })
  })

  it('scales linearly below the threshold', () => {
    expect(yakuzaBonuses(yakuza(30))).toMatchObject({ speedPct: 8, armorRecoveryPct: 24 })
    expect(yakuzaBonuses(yakuza(25))).toMatchObject({ speedPct: 10, armorRecoveryPct: 30 })
    expect(yakuzaBonuses(yakuza(1))).toMatchObject({ speedPct: 20, armorRecoveryPct: 59 })
  })

  it('only counts unlocked cards', () => {
    expect(yakuzaBonuses(yakuza(1, 1))).toMatchObject({ speedPct: 0, armorRecoveryPct: 20 })
    expect(yakuzaBonuses(yakuza(1, 3))).toMatchObject({ speedPct: 20, armorRecoveryPct: 20 })
    expect(yakuzaBonuses(yakuza(1, 5))).toMatchObject({ speedPct: 20, armorRecoveryPct: 39 })
  })

  it('keeps the 50% threshold with Oni (card 9)', () => {
    expect(yakuzaBonuses(yakuza(100, 9))).toMatchObject({
      threshold: 50,
      speedPct: 0,
      armorRecoveryPct: 0,
    })
    expect(yakuzaBonuses(yakuza(50, 9))).toMatchObject({ speedPct: 0, armorRecoveryPct: 0 })
    expect(yakuzaBonuses(yakuza(25, 9))).toMatchObject({ speedPct: 10, armorRecoveryPct: 30 })
  })

  it('exposes the speed and armor recovery bonuses in live stats', () => {
    const full = computeStats(yakuza(1), 0)
    expect(full.speedBonusPct).toBe(20)
    expect(full.speed).toBeCloseTo(ARMOR_BY_ID.suit.speed * 1.2, 5)
    expect(full.armorRecoveryBonus).toBe(59)

    const withSkills = computeStats(yakuza(100, 9, { tank: 1, 'shock-and-awe': 1 }), 0)
    expect(withSkills.armorRecoveryBonus).toBe(40)
  })

  it('adds the Yakuza speed bonus to the armor breakdown speed row', () => {
    const breakdown = armorBreakdown(yakuza(1), ARMOR_BY_ID.suit)
    const speed = breakdown.rows.find((row) => row.key === 'speed')
    expect(speed?.total).toBeCloseTo(ARMOR_BY_ID.suit.speed * 1.2, 5)
    expect(speed?.bonus).toBeGreaterThan(0)
  })

  it('leaves other perk decks unaffected', () => {
    const state = { ...yakuza(1), perk: 'rogue' }
    expect(yakuzaBonuses(state)).toMatchObject({ active: false, speedPct: 0, armorRecoveryPct: 0 })
    expect(computeStats(state, 0).armorRecoveryBonus).toBe(0)
  })
})

describe('derived detection risk', () => {
  const withArmor = (armor: string, extra: Partial<BuildState> = {}): BuildState => ({
    ...EMPTY_BUILD,
    armor,
    ...extra,
  })

  it('keeps suits and light vests at the lowest risk', () => {
    expect(detectionRisk(withArmor('suit'))).toBe(3)
    expect(detectionRisk(withArmor('lbv'))).toBeLessThanOrEqual(4)
    expect(detectionRisk(withArmor('lbv'))).toBeGreaterThanOrEqual(3)
  })

  it('raises the risk as the armor gets heavier', () => {
    const risks = ['suit', 'lbv', 'ballistic-vest', 'hbv', 'flak-jacket', 'ctv', 'ictv'].map(
      (armor) => detectionRisk(withArmor(armor)),
    )
    for (let i = 1; i < risks.length; i += 1) {
      expect(risks[i]).toBeGreaterThanOrEqual(risks[i - 1])
    }
    expect(risks[risks.length - 1]).toBeGreaterThan(40)
  })

  it('adds Inner Pockets melee and vest concealment', () => {
    const base = totalConcealment(withArmor('ctv', { perkCards: 3 }))
    const basic = totalConcealment(
      withArmor('ctv', { perkCards: 3, skills: { 'inner-pockets': 1 } }),
    )
    expect(basic - base).toBe(2)

    const vestBase = totalConcealment(withArmor('hbv', { perkCards: 3 }))
    const vestAced = totalConcealment(
      withArmor('hbv', { perkCards: 3, skills: { 'inner-pockets': 2 } }),
    )
    // Aced keeps the +2 melee from basic and adds +4 vest concealment.
    expect(vestAced - vestBase).toBe(6)
    // Total concealment is clamped to the in-game maximum (119).
    expect(totalConcealment(withArmor('suit', { perkCards: 9 }))).toBe(119)
  })

  it('ignores the legacy stored detection value', () => {
    const state = withArmor('flak-jacket', { detection: 3 })
    expect(detectionRisk(state)).toBe(detectionRisk({ ...state, detection: 75 }))
    expect(computeStats(state, 0).detection).toBe(detectionRisk(state))
  })

  it('feeds Low Blow and Sneaky Bastard from the derived risk', () => {
    const state = withArmor('suit', {
      detection: 75,
      skills: { 'low-blow': 2, 'sneaky-bastard': 2 },
    })
    expect(lowBlowCrit(state).chance).toBe(30)
    expect(sneakyBastardDodge(state)).toBe(10)
    const heavy = { ...state, armor: 'ictv' }
    expect(lowBlowCrit(heavy).chance).toBeLessThan(30)
    expect(sneakyBastardDodge(heavy)).toBeLessThan(10)
  })
})
