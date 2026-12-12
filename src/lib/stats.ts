import { ARMOR_BY_ID, PERK_BY_ID, type ArmorDef, type PerkDef } from '../data/perks'
import { perkStatsAt } from '../data/perkCardStats'
import { DEFAULT_MELEE_ID, MELEE_BY_ID, type MeleeWeapon } from '../data/melee'
import {
  DEFAULT_PRIMARY_ID,
  DEFAULT_SECONDARY_ID,
  WEAPON_CONCEALMENT,
} from '../data/weaponIndex'
import { getLevel } from './build'
import { weaponConcealment, weaponSilencer } from './weaponConcealment'
import { clamp, type BuildState } from './types'

export const BASE_HP = 230

export interface YakuzaBonuses {
  active: boolean
  /** Health threshold where the scaling starts (always 50%). */
  threshold: number
  /** Current movement-speed bonus in percent. */
  speedPct: number
  /** Current armor-recovery bonus in percent. */
  armorRecoveryPct: number
}

export interface Stats {
  points: number
  hp: number
  armor: number
  critChance: number
  dodge: number
  /** Detection risk derived from armor concealment and skills/perks. */
  detection: number
  /** Effective movement speed after armor, skills and Yakuza scaling. */
  speed: number
  /** Yakuza movement-speed bonus in percent (0 when the deck is inactive). */
  speedBonusPct: number
  /** Total armor-recovery bonus in percent from Yakuza and relevant skills. */
  armorRecoveryBonus: number
  yakuza: YakuzaBonuses
  berserkerRanged: number
  berserkerMelee: number
  perk: PerkDef
  armorDef: ArmorDef
  breakdown: {
    hpBase: number
    hpMult: number
    hpConverted: number
    hpFromArmor: number
    armorBase: number
    dieHardArmor: number
    armorMult: number
    deckArmor: number
    anarchistArmor: number
    dodgeArmor: number
    dodgePerk: number
    dodgeSkill: number
    critFromLowBlow: number
    lowBlowAced: boolean
    ironManAced: boolean
    ironManBasic: boolean
    partnersInCrimeAced: boolean
  }
  warnings: string[]
}

/**
 * Concealment of the equipped primary + secondary pair, matching
 * `blackmarketmanager:_get_concealment`. Includes installed mods and the
 * Optical Illusions Ace silencer bonus.
 */
export function weaponPairConcealment(state: BuildState): number {
  const primaryId =
    WEAPON_CONCEALMENT[state.primaryId] !== undefined
      ? state.primaryId
      : DEFAULT_PRIMARY_ID
  const secondaryId =
    WEAPON_CONCEALMENT[state.secondaryId] !== undefined
      ? state.secondaryId
      : DEFAULT_SECONDARY_ID
  const primaryMods = state.weaponMods?.primary
  const secondaryMods = state.weaponMods?.secondary
  let total =
    weaponConcealment(primaryId, primaryMods) +
    weaponConcealment(secondaryId, secondaryMods)
  if (getLevel(state, 'optical-illusions') === 2) {
    total += weaponSilencer(primaryId, primaryMods).bonus
    total += weaponSilencer(secondaryId, secondaryMods).bonus
  }
  return total
}

/** `#tweak_data.weapon.stats.concealment`: the game clamps total concealment here. */
const MAX_CONCEALMENT = 119

/**
 * `tweak_data.weapon.stats.concealment` — the 30-entry visibility multiplier
 * table (`weapontweakdata.lua`). Detection risk is a step function of the
 * concealment *index*, not a linear map of the concealment points: the game
 * computes `index = clamp(Σconcealment - 90, 1, 30)` and looks the tier up
 * here, so risk only changes at the table's non-uniform breakpoints.
 */
const CONCEALMENT_TIERS = [
  0.3, 0.4, 0.5, 0.6, 0.65, 0.7, 0.75, 0.8, 0.825, 0.85, 1, 1.05, 1.1, 1.15,
  1.2, 1.225, 1.25, 1.275, 1.3, 1.325, 1.35, 1.375, 1.4, 1.425, 1.45, 1.475,
  1.5, 1.525, 1.55, 1.6,
]

/**
 * `BlackMarketManager:_calculate_suspicion_offset` with the GUI's
 * `SUSPICION_OFFSET_LERP = 0.75`: `round(75 · (1 − (tier − min) / (max − min)))`,
 * precomputed per index so the ring is an exact 1:1 lookup, never interpolated.
 */
function tierToRisk(tier: number): number {
  const min = CONCEALMENT_TIERS[0]
  const max = CONCEALMENT_TIERS[CONCEALMENT_TIERS.length - 1]
  const susp = clamp(1 - (tier - min) / (max - min), 0, 1)
  return Math.round(75 * susp)
}

/** Index 0 unused; slots 1..29 mirror the reachable game tiers. Index 30
 * (risk 0) is unreachable: visibility clamps to ≥1, so total concealment
 * tops out at index 29 → risk 3 (the in-game "MINIMUM DETECTION" state). */
const DETECTION_RISK_BY_INDEX = [0, ...CONCEALMENT_TIERS.map(tierToRisk)]

/** Maps a total-concealment point sum to the game's detection risk (3–75). */
export function riskFromConcealment(concealment: number): number {
  const index = clamp(concealment - 90, 1, CONCEALMENT_TIERS.length - 1)
  return DETECTION_RISK_BY_INDEX[index]
}

/** Selected melee weapon, falling back to the default for stale builds. */
export function meleeWeapon(state: BuildState): MeleeWeapon {
  return MELEE_BY_ID[state.meleeId] ?? MELEE_BY_ID[DEFAULT_MELEE_ID]
}

/** Melee concealment plus Inner Pockets basic (+2), as in `_get_melee_weapon_stats`. */
export function meleeConcealment(state: BuildState): number {
  const pockets = getLevel(state, 'inner-pockets') >= 1 ? 2 : 0
  return meleeWeapon(state).concealment + pockets
}

/** Total concealment: weapon set + melee + armor + Inner Pockets / Blending In. */
export function totalConcealment(state: BuildState): number {
  const armor = ARMOR_BY_ID[state.armor] ?? ARMOR_BY_ID.suit
  const innerPocketsAced = getLevel(state, 'inner-pockets') === 2
  const concealBonus =
    (state.perkCards >= 4 ? 1 : 0) + (armor.id !== 'suit' && innerPocketsAced ? 4 : 0)
  return clamp(
    weaponPairConcealment(state) + meleeConcealment(state) + armor.concealment + concealBonus,
    1,
    MAX_CONCEALMENT,
  )
}

/** Exact step lookup of the game's concealment table; range 3 (suit) – 75 (loud gear). */
export function detectionRisk(state: BuildState): number {
  return riskFromConcealment(totalConcealment(state))
}

/** Low Blow: 3% crit per 3 (basic) or 1 (aced) detection risk under 35, capped at 30%. */
export function lowBlowCrit(state: BuildState): { chance: number; aced: boolean } {
  const level = getLevel(state, 'low-blow')
  if (level === 0) return { chance: 0, aced: false }
  const delta = Math.max(0, 35 - detectionRisk(state))
  const raw = level === 2 ? delta * 3 : Math.floor(delta / 3) * 3
  return { chance: Math.min(30, raw), aced: level === 2 }
}

export function sneakyBastardDodge(state: BuildState): number {
  const level = getLevel(state, 'sneaky-bastard')
  if (level === 0) return 0
  const delta = Math.max(0, 35 - detectionRisk(state))
  const raw = level === 2 ? delta : Math.floor(delta / 3)
  return Math.min(10, raw)
}

/**
 * Yakuza only scales below 50% health: `(50 - hp) / 50`, clamped to [0, 1].
 * Cards 1/5/7 add 20% armor recovery each, card 3 adds 20% movement speed.
 */
export function yakuzaBonuses(state: BuildState): YakuzaBonuses {
  const threshold = 50
  if (state.perk !== 'yakuza') {
    return { active: false, threshold, speedPct: 0, armorRecoveryPct: 0 }
  }
  const cards = clamp(Math.round(state.perkCards ?? 9), 1, 9)
  const missing = clamp(Math.max(0, threshold - state.hpPercent) / threshold, 0, 1)
  const speedMax = cards >= 3 ? 20 : 0
  const armorMax = (cards >= 1 ? 20 : 0) + (cards >= 5 ? 20 : 0) + (cards >= 7 ? 20 : 0)

  return {
    active: true,
    threshold,
    speedPct: Math.round(speedMax * missing),
    armorRecoveryPct: Math.round(armorMax * missing),
  }
}

/** Armor movement speed with Blending In, Parkour and Yakuza applied. */
function armorSpeed(state: BuildState, armor: ArmorDef): number {
  const isVest = armor.id !== 'suit'
  const blendingIn = state.perkCards >= 4
  const parkourBasic = getLevel(state, 'parkour') >= 1
  const armorPenalty = ARMOR_BY_ID.suit.speed - armor.speed
  const blendingRelief = isVest && blendingIn ? armorPenalty * 0.15 : 0

  let total = armor.speed + blendingRelief
  if (parkourBasic) total *= 1.1
  total *= 1 + yakuzaBonuses(state).speedPct / 100
  return total
}

export function computeStats(state: BuildState, points: number): Stats {
  const perk = PERK_BY_ID[state.perk] ?? PERK_BY_ID.rogue
  const armorDef = ARMOR_BY_ID[state.armor] ?? ARMOR_BY_ID.suit

  const partnersInCrimeAced = getLevel(state, 'partners-in-crime') === 2
  const ironManBasic = getLevel(state, 'iron-man') >= 1
  const ironManAced = getLevel(state, 'iron-man') === 2
  const dieHardAced = getLevel(state, 'die-hard') === 2
  const duckAndCoverAced = getLevel(state, 'duck-and-cover') === 2

  const deck = perkStatsAt(perk, state.perkCards)

  const hpMult = 1 + deck.hpPct + (partnersInCrimeAced ? 0.3 : 0)
  const hpBeforeConversion = BASE_HP * hpMult
  const hpConverted = deck.halveHp ? hpBeforeConversion * 0.5 : 0

  const isVest = armorDef.id !== 'suit'
  // Die Hard aced adds +20 armor to ballistic vests only, not to the suit.
  const dieHardArmor = dieHardAced && isVest ? 20 : 0
  const armorBase = armorDef.armor + dieHardArmor
  const deckArmor = deck.armorPct + (isVest ? deck.vestArmorPct : 0) + (ironManBasic ? 0.3 : 0)
  const armorMult = 1 + deckArmor
  const anarchistArmor = deck.hpToArmor ? hpConverted * deck.hpToArmor : 0
  // Stoic converts the whole armor pool into health.
  const armorToHp = deck.armorToHp ? Math.round(armorBase * armorMult) : 0
  const armor = armorToHp ? 0 : Math.round(armorBase * armorMult + anarchistArmor)
  const hp = Math.round(hpBeforeConversion * (deck.halveHp ? 0.5 : 1)) + armorToHp

  const dodgePerk = deck.dodge + (isVest ? deck.vestDodge : deck.suitDodge)
  const dodgeArmor = armorDef.dodge
  const dodgeSkill = (duckAndCoverAced ? 10 : 0) + sneakyBastardDodge(state)
  const dodge = Math.round(clamp(dodgePerk + dodgeArmor + dodgeSkill, 0, 100))

  const lowBlow = lowBlowCrit(state)
  const critChance = Math.round(lowBlow.chance)

  const yakuza = yakuzaBonuses(state)
  const speed = armorSpeed(state, armorDef)
  const skillArmorRecovery =
    (getLevel(state, 'tank') >= 1 ? 15 : 0) +
    (getLevel(state, 'shock-and-awe') >= 1 ? 25 : 0)
  const armorRecoveryBonus = yakuza.armorRecoveryPct + skillArmorRecovery

  const berserkerLevel = getLevel(state, 'berserker')
  const missing = Math.max(0, 50 - state.hpPercent)
  const scale = missing / 50
  const berserkerMelee = berserkerLevel >= 1 ? Math.round(scale * 250) : 0
  const berserkerRanged = berserkerLevel === 2 ? Math.round(scale * 100) : 0

  const warnings: string[] = []
  if (armorDef.requiresIronManAce && !ironManAced) warnings.push('ictv-locked')
  if (armorDef.id === 'suit' && deck.dodge + deck.suitDodge === 0 && getLevel(state, 'sneaky-bastard') > 0) {
    warnings.push('low-dodge-suit')
  }

  return {
    points,
    hp,
    armor,
    critChance,
    dodge,
    detection: detectionRisk(state),
    speed,
    speedBonusPct: yakuza.speedPct,
    armorRecoveryBonus,
    yakuza,
    berserkerRanged,
    berserkerMelee,
    perk,
    armorDef,
    breakdown: {
      hpBase: BASE_HP,
      hpMult,
      hpConverted: Math.round(hpConverted),
      hpFromArmor: armorToHp,
      armorBase: armorDef.armor,
      dieHardArmor,
      armorMult,
      deckArmor,
      anarchistArmor: Math.round(anarchistArmor),
      dodgeArmor,
      dodgePerk,
      dodgeSkill,
      critFromLowBlow: lowBlow.chance,
      lowBlowAced: lowBlow.aced,
      ironManAced,
      ironManBasic,
      partnersInCrimeAced,
    },
    warnings,
  }
}

export type ArmorStatKey =
  | 'health'
  | 'armor'
  | 'concealment'
  | 'speed'
  | 'dodge'
  | 'steadiness'
  | 'stamina'

export interface ArmorStatRow {
  key: ArmorStatKey
  /** Base value of the armor (or the 230 player HP for health). */
  base: number
  /** Sum of skill/perk bonuses (or penalties, when negative). */
  bonus: number
  /** base + bonus. */
  total: number
  /** Decimal places used in the UI. */
  digits: number
  /** Optional suffix appended to every numeric cell, e.g. `%`. */
  suffix?: string
}

export interface ArmorBreakdown {
  armor: ArmorDef
  locked: boolean
  rows: ArmorStatRow[]
}

/**
 * Builds the armor-inspector stat breakdown for the given armor, taking the
 * current skills, perk deck and unlocked card count into account.
 */
export function armorBreakdown(state: BuildState, armor: ArmorDef): ArmorBreakdown {
  const isVest = armor.id !== 'suit'
  const preview = computeStats({ ...state, armor: armor.id }, 0)

  const innerPocketsAced = getLevel(state, 'inner-pockets') === 2
  // Every deck carries Blending In as its 4th card.
  const blendingIn = state.perkCards >= 4

  const concealBonus = (blendingIn ? 1 : 0) + (isVest && innerPocketsAced ? 4 : 0)

  const dodgeBonus = preview.breakdown.dodgePerk + preview.breakdown.dodgeSkill

  const perk = PERK_BY_ID[state.perk]
  const marathonMan = state.perkCards >= 3 && perk?.cards[2]?.name === 'Marathon Man'
  const staminaBonus = marathonMan ? armor.stamina * 0.5 : 0

  const rows: ArmorStatRow[] = [
    {
      key: 'health',
      base: BASE_HP,
      bonus: preview.hp - BASE_HP,
      total: preview.hp,
      digits: 0,
    },
    {
      key: 'armor',
      base: armor.armor,
      bonus: preview.armor - armor.armor,
      total: preview.armor,
      digits: 0,
    },
    {
      key: 'concealment',
      base: armor.concealment,
      bonus: concealBonus,
      total: armor.concealment + concealBonus,
      digits: 0,
    },
    {
      key: 'speed',
      base: armor.speed,
      bonus: preview.speed - armor.speed,
      total: preview.speed,
      digits: 1,
    },
    {
      key: 'dodge',
      base: armor.dodge,
      bonus: dodgeBonus,
      total: armor.dodge + dodgeBonus,
      digits: 0,
      suffix: '%',
    },
    {
      key: 'steadiness',
      base: armor.steadiness,
      bonus: 0,
      total: armor.steadiness,
      digits: 1,
    },
    {
      key: 'stamina',
      base: armor.stamina,
      bonus: staminaBonus,
      total: armor.stamina + staminaBonus,
      digits: 1,
    },
  ]

  return {
    armor,
    locked: Boolean(armor.requiresIronManAce) && getLevel(state, 'iron-man') !== 2,
    rows,
  }
}

export type MeleeStatKey = 'damage' | 'knockdown' | 'charge' | 'range' | 'concealment'

export interface MeleeStatValue {
  min: number
  max: number
}

export interface MeleeStatRow {
  key: MeleeStatKey
  base: MeleeStatValue
  bonus: MeleeStatValue
  total: MeleeStatValue
  /** true renders as `min (max)`, false as a single value. */
  pair: boolean
  digits: number
  suffix?: string
}

export interface MeleeBonuses {
  /** Pumping Iron damage bonus as a fraction (0 or 1). */
  pumpingIron: number
  /** Berserker melee bonus as a fraction (0..2.5). */
  berserker: number
  /** Martial Arts aced knockdown multiplier bonus (0 or 0.5). */
  martialArts: number
  /** Inner Pockets basic concealment bonus. */
  innerPockets: number
  bloodthirst: boolean
}

export interface MeleeBreakdown {
  weapon: MeleeWeapon
  rows: MeleeStatRow[]
  bonuses: MeleeBonuses
}

const span = (min: number, max: number, multiplier = 1): MeleeStatValue => ({
  min: Math.round(min * multiplier),
  max: Math.round(max * multiplier),
})

const spanDiff = (total: MeleeStatValue, base: MeleeStatValue): MeleeStatValue => ({
  min: total.min - base.min,
  max: total.max - base.max,
})

/**
 * Melee inspector rows modelled on `BlackMarketGui:_get_melee_weapon_stats`.
 * Damage is multiplied by Pumping Iron (max of the non-special/special
 * multipliers, like the game) and by Berserker at the current HP. Knockdown
 * rides the same damage multipliers and Martial Arts aced (×1.5).
 */
export function meleeBreakdown(state: BuildState, weapon = meleeWeapon(state)): MeleeBreakdown {
  const pumpingIron = getLevel(state, 'pumping-iron') >= 1 ? 1 : 0
  const berserkerLevel = getLevel(state, 'berserker')
  const berserker =
    berserkerLevel >= 1 ? (Math.max(0, 50 - state.hpPercent) / 50) * 2.5 : 0
  const martialArts = getLevel(state, 'martial-arts') === 2 ? 0.5 : 0
  const innerPockets = getLevel(state, 'inner-pockets') >= 1 ? 2 : 0
  const bloodthirst = getLevel(state, 'bloodthirst') >= 1

  const damageMultiplier = (1 + pumpingIron) * (1 + berserker)
  const knockdownMultiplier = damageMultiplier * (1 + martialArts)

  const damageBase = span(weapon.damage.min, weapon.damage.max)
  const damageTotal = span(weapon.damage.min, weapon.damage.max, damageMultiplier)
  const knockdownBase = span(weapon.knockdown.min, weapon.knockdown.max)
  const knockdownTotal = span(weapon.knockdown.min, weapon.knockdown.max, knockdownMultiplier)
  const charge = weapon.chargeTime
  const concealBase = { min: weapon.concealment, max: weapon.concealment }
  const concealTotal = { min: concealBase.min + innerPockets, max: concealBase.max + innerPockets }

  const rows: MeleeStatRow[] = [
    {
      key: 'damage',
      base: damageBase,
      bonus: spanDiff(damageTotal, damageBase),
      total: damageTotal,
      pair: true,
      digits: 0,
    },
    {
      key: 'knockdown',
      base: knockdownBase,
      bonus: spanDiff(knockdownTotal, knockdownBase),
      total: knockdownTotal,
      pair: true,
      digits: 0,
    },
    {
      key: 'charge',
      base: { min: charge, max: charge },
      bonus: { min: 0, max: 0 },
      total: { min: charge, max: charge },
      pair: false,
      digits: charge % 1 === 0 ? 0 : 1,
      suffix: 's',
    },
    {
      key: 'range',
      base: { min: weapon.range, max: weapon.range },
      bonus: { min: 0, max: 0 },
      total: { min: weapon.range, max: weapon.range },
      pair: false,
      digits: 0,
    },
    {
      key: 'concealment',
      base: concealBase,
      bonus: { min: innerPockets, max: innerPockets },
      total: concealTotal,
      pair: false,
      digits: 0,
    },
  ]

  return {
    weapon,
    rows,
    bonuses: { pumpingIron, berserker, martialArts, innerPockets, bloodthirst },
  }
}

