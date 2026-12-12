import { describe, expect, it } from 'vitest'
import { ALL_SKILLS, TREES, tierThreshold } from '../data/skills'
import { ARMOR_BY_ID, ARMORS, PERKS, PERK_BY_ID, PERK_GADGET, THROWABLES } from '../data/perks'
import { perkStatsAt } from '../data/perkCardStats'
import {
  canDowngrade,
  canSetInfamy,
  sanitizeBuild,
  setSkillLevel,
  subtreeFillPercent,
  validateBuild,
} from './build'
import { decodeBuild, encodeBuild } from './codec'
import { armorBreakdown, computeStats } from './stats'
import { EMPTY_BUILD, type BuildState, type SkillLevel } from './types'

function buy(state: BuildState, id: string, level: SkillLevel): BuildState {
  const result = setSkillLevel(state, id, level)
  if (!result.ok) throw new Error(`cannot set ${id} to ${level}: ${result.reason}`)
  return result.state
}

/** 16 points below tier 4 with infamy: resilience ace + die hard ace + two tier-3 basics. */
function tierFourBuild(): BuildState {
  let state: BuildState = { ...EMPTY_BUILD, infamy: true }
  state = buy(state, 'resilience', 2) // tier 1 ace: 4 pts
  state = buy(state, 'die-hard', 2) // tier 2 ace: 6 pts
  state = buy(state, 'shock-and-awe', 1) // tier 3 basic: 3 pts
  state = buy(state, 'bullseye', 1) // tier 3 basic: 3 pts
  state = buy(state, 'iron-man', 1) // tier 4 basic: 4 pts
  return state
}

describe('subtree downgrade validator', () => {
  it('blocks removing tier 1 while tier 2 is bought', () => {
    let state = buy(EMPTY_BUILD, 'combat-medic', 1)
    state = buy(state, 'quick-fix', 1)
    expect(canDowngrade(state, 'combat-medic')).toBe(false)
    expect(setSkillLevel(state, 'combat-medic', 0)).toEqual({ ok: false, reason: 'dependency' })
  })

  it('blocks removing tier 2 while tier 3 is bought', () => {
    let state = buy(EMPTY_BUILD, 'combat-medic', 1)
    state = buy(state, 'painkillers', 1) // below tier 3 is exactly 3
    state = buy(state, 'uppers', 1)
    expect(canDowngrade(state, 'painkillers')).toBe(false)
    expect(setSkillLevel(state, 'painkillers', 0)).toEqual({ ok: false, reason: 'dependency' })
  })

  it('blocks removing tier 3 while tier 4 is bought', () => {
    const state = tierFourBuild()
    expect(canDowngrade(state, 'shock-and-awe')).toBe(false)
    expect(setSkillLevel(state, 'shock-and-awe', 0)).toEqual({ ok: false, reason: 'dependency' })
  })

  it('allows removing a skill that holds no higher tier open', () => {
    const state = buy(EMPTY_BUILD, 'combat-medic', 1)
    expect(canDowngrade(state, 'combat-medic')).toBe(true)
    expect(setSkillLevel(state, 'combat-medic', 0).ok).toBe(true)
  })

  it('refuses to disable Infamy II+ at exactly 16 points below tier 4', () => {
    const state = tierFourBuild()
    expect(canSetInfamy(state, false)).toBe(false)
    expect(validateBuild({ ...state, infamy: false }).some((issue) => issue.kind === 'tier')).toBe(
      true,
    )
    expect(canSetInfamy(state, true)).toBe(true)
  })

  it('allows disabling Infamy when no tier-4 skill depends on the discount', () => {
    let state: BuildState = { ...EMPTY_BUILD, infamy: true }
    state = buy(state, 'resilience', 2) // 4
    state = buy(state, 'die-hard', 2) // 6
    state = buy(state, 'shock-and-awe', 1) // 3
    state = buy(state, 'bullseye', 1) // 3
    expect(canSetInfamy(state, false)).toBe(true)
  })
})

describe('wiki data', () => {
  it('contains 90 skills across 15 subtrees and 5 trees', () => {
    expect(TREES).toHaveLength(5)
    expect(TREES.flatMap((tree) => tree.subtrees)).toHaveLength(15)
    expect(ALL_SKILLS).toHaveLength(90)
  })

  it('uses the wiki tier thresholds', () => {
    expect([1, 2, 3, 4].map((tier) => tierThreshold(tier as 1, false))).toEqual([0, 1, 3, 18])
    expect([1, 2, 3, 4].map((tier) => tierThreshold(tier as 1, true))).toEqual([0, 1, 3, 16])
  })

  it('maps subtree points to tier-aligned fill heights', () => {
    const withoutInfamy: Array<[number, number]> = [
      [0, 0],
      [1, 25],
      [2, 37.5],
      [3, 50],
      [6, 55],
      [14, 68.33333333333333],
      [18, 75],
      [22, 83.33333333333333],
      [30, 100],
    ]
    for (const [points, percent] of withoutInfamy) {
      expect(subtreeFillPercent(points, false)).toBeCloseTo(percent, 10)
    }

    const withInfamy: Array<[number, number]> = [
      [0, 0],
      [1, 25],
      [2, 37.5],
      [3, 50],
      [6, 55.76923076923077],
      [14, 71.15384615384616],
      [16, 75],
      [22, 87.5],
      [30, 100],
    ]
    for (const [points, percent] of withInfamy) {
      expect(subtreeFillPercent(points, true)).toBeCloseTo(percent, 10)
    }

    // The last quarter is the 12-point tier-4 skill and must not overflow.
    expect(subtreeFillPercent(100, false)).toBe(100)
    expect(subtreeFillPercent(-5, true)).toBe(0)
  })

  it('contains 23 perk decks, 7 armors and perk gadget throwables', () => {
    expect(PERKS).toHaveLength(23)
    expect(PERKS.every((perk) => perk.cards.length === 9)).toBe(true)
    expect(ARMORS.map((armor) => armor.id)).toEqual([
      'suit',
      'lbv',
      'ballistic-vest',
      'hbv',
      'flak-jacket',
      'ctv',
      'ictv',
    ])
    expect(THROWABLES.some((throwable) => throwable.id === 'snowball')).toBe(true)
    expect(Object.keys(PERK_GADGET)).toHaveLength(6)
  })
})

describe('perk card staging', () => {
  it('unlocks deck bonuses card by card', () => {
    const rogue = PERK_BY_ID.rogue
    expect(perkStatsAt(rogue, 1).dodge).toBe(15)
    expect(perkStatsAt(rogue, 2).dodge).toBe(15)
    expect(perkStatsAt(rogue, 4).dodge).toBe(15)
    expect(perkStatsAt(rogue, 5).dodge).toBe(30)
    expect(perkStatsAt(rogue, 9).dodge).toBe(45)

    const muscle = PERK_BY_ID.muscle
    expect(perkStatsAt(muscle, 1).hpPct).toBeCloseTo(0.1)
    expect(perkStatsAt(muscle, 5).hpPct).toBeCloseTo(0.4)
    expect(perkStatsAt(muscle, 9).hpPct).toBeCloseTo(1.0)

    // Wolf Pack is card 5 (+20% HP), Testudo is card 7 (+10% armor).
    const crew = PERK_BY_ID['crew-chief']
    expect(perkStatsAt(crew, 3).hpPct).toBe(0)
    expect(perkStatsAt(crew, 5).hpPct).toBeCloseTo(0.2)
    expect(perkStatsAt(crew, 6).armorPct).toBe(0)
    expect(perkStatsAt(crew, 7).armorPct).toBeCloseTo(0.1)
  })

  it('stages Stoic armor conversion and Anarchist conversion factor', () => {
    const stoic = PERK_BY_ID.stoic
    expect(perkStatsAt(stoic, 2).armorToHp).toBe(false)
    expect(perkStatsAt(stoic, 3).armorToHp).toBe(true)

    const anarchist = PERK_BY_ID.anarchist
    expect(perkStatsAt(anarchist, 2).halveHp).toBe(false)
    expect(perkStatsAt(anarchist, 2).hpToArmor).toBe(0)
    expect(perkStatsAt(anarchist, 3).halveHp).toBe(true)
    expect(perkStatsAt(anarchist, 3).hpToArmor).toBe(1.0)
    expect(perkStatsAt(anarchist, 5).hpToArmor).toBe(1.1)
    expect(perkStatsAt(anarchist, 7).hpToArmor).toBe(1.2)
  })

  it('recomputes live HP, armor and dodge from unlocked cards', () => {
    const muscle = computeStats({ ...EMPTY_BUILD, perk: 'muscle', perkCards: 1 }, 0)
    expect(muscle.hp).toBe(253)
    const muscleMax = computeStats({ ...EMPTY_BUILD, perk: 'muscle', perkCards: 9 }, 0)
    expect(muscleMax.hp).toBe(460)

    const stoicEarly = computeStats({ ...EMPTY_BUILD, perk: 'stoic', perkCards: 1 }, 0)
    expect(stoicEarly.armor).toBe(20)
    expect(stoicEarly.hp).toBe(230)
    const stoicFull = computeStats({ ...EMPTY_BUILD, perk: 'stoic', perkCards: 9 }, 0)
    expect(stoicFull.armor).toBe(0)
    expect(stoicFull.hp).toBe(250)

    const anarchistEarly = computeStats({ ...EMPTY_BUILD, perk: 'anarchist', perkCards: 1 }, 0)
    expect(anarchistEarly.hp).toBe(230)
    expect(anarchistEarly.armor).toBe(20)
    const anarchistFull = computeStats({ ...EMPTY_BUILD, perk: 'anarchist', perkCards: 9 }, 0)
    expect(anarchistFull.hp).toBe(115)
    expect(anarchistFull.armor).toBe(158)

    const rogueEarly = computeStats({ ...EMPTY_BUILD, perk: 'rogue', perkCards: 1 }, 0)
    expect(rogueEarly.dodge).toBe(20)
    const rogueFull = computeStats({ ...EMPTY_BUILD, perk: 'rogue', perkCards: 9 }, 0)
    expect(rogueFull.dodge).toBe(50)
  })
})

describe('perk cards codec', () => {
  it('round-trips the unlocked card count', () => {
    const state: BuildState = { ...EMPTY_BUILD, perk: 'hacker', perkCards: 4 }
    const decoded = decodeBuild(encodeBuild(state))
    expect(decoded?.perk).toBe('hacker')
    expect(decoded?.perkCards).toBe(4)
  })

  it('clamps and sanitizes card counts to 1..9', () => {
    expect(sanitizeBuild({ perkCards: 0 }).perkCards).toBe(1)
    expect(sanitizeBuild({ perkCards: 99 }).perkCards).toBe(9)
    expect(sanitizeBuild({}).perkCards).toBe(9)
  })
})

describe('armor inspector breakdown', () => {
  const row = (state: BuildState, armorId: string, key: string) => {
    const b = armorBreakdown(state, ARMOR_BY_ID[armorId])
    const r = b.rows.find((x) => x.key === key)
    if (!r) throw new Error(`missing row ${key}`)
    return r
  }

  it('adds Blending In concealment only from the 4th card', () => {
    expect(row({ ...EMPTY_BUILD, perkCards: 3 }, 'suit', 'concealment').total).toBe(30)
    expect(row({ ...EMPTY_BUILD, perkCards: 4 }, 'suit', 'concealment').total).toBe(31)
  })

  it('adds +4 vest concealment from Inner Pockets aced only', () => {
    const basic: BuildState = { ...EMPTY_BUILD, skills: { 'inner-pockets': 1 }, perkCards: 4 }
    expect(row(basic, 'ballistic-vest', 'concealment').total).toBe(24) // 23 + 1
    const aced: BuildState = { ...EMPTY_BUILD, skills: { 'inner-pockets': 2 }, perkCards: 4 }
    expect(row(aced, 'ballistic-vest', 'concealment').total).toBe(28) // 23 + 4 + 1
    // Suits are unaffected by Inner Pockets.
    expect(row(aced, 'suit', 'concealment').total).toBe(31)
  })

  it('applies Parkour and Blending In to armor speed', () => {
    const state: BuildState = { ...EMPTY_BUILD, skills: { parkour: 1 }, perkCards: 4 }
    const ictv = row(state, 'ictv', 'speed')
    // 20.1 + 15% of the 16.7 penalty = 22.605, then +10% = 24.8655
    expect(ictv.total).toBeCloseTo(24.8655, 4)
    expect(ictv.base).toBe(20.1)
    expect(ictv.bonus).toBeCloseTo(4.7655, 4)
  })

  it('locks the ICTV until Iron Man is aced', () => {
    expect(armorBreakdown(EMPTY_BUILD, ARMOR_BY_ID.ictv).locked).toBe(true)
    const basic: BuildState = { ...EMPTY_BUILD, skills: { 'iron-man': 1 } }
    expect(armorBreakdown(basic, ARMOR_BY_ID.ictv).locked).toBe(true)
    const aced: BuildState = { ...EMPTY_BUILD, skills: { 'iron-man': 2 } }
    expect(armorBreakdown(aced, ARMOR_BY_ID.ictv).locked).toBe(false)
  })

  it('adds Die Hard aced armor to vests but not to the suit', () => {
    const state: BuildState = { ...EMPTY_BUILD, skills: { 'die-hard': 2 } }
    const vest = row(state, 'ballistic-vest', 'armor')
    expect(vest.base).toBe(60)
    expect(vest.total).toBe(80)
    expect(vest.bonus).toBe(20)
    const suit = row(state, 'suit', 'armor')
    expect(suit.total).toBe(20)
    expect(suit.bonus).toBe(0)
  })

  it('adds Marathon Man stamina from the 3rd Crew Chief card', () => {
    const early: BuildState = { ...EMPTY_BUILD, perk: 'crew-chief', perkCards: 2 }
    expect(row(early, 'suit', 'stamina').total).toBeCloseTo(51.3, 5)
    const card3: BuildState = { ...EMPTY_BUILD, perk: 'crew-chief', perkCards: 3 }
    const stamina = row(card3, 'suit', 'stamina')
    expect(stamina.bonus).toBeCloseTo(25.65, 5)
    expect(stamina.total).toBeCloseTo(76.95, 5)
  })
})
