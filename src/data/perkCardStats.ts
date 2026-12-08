import type { PerkDef } from './perks'

export interface PerkCardBonus {
  /** Max-health multiplier gained on this card (0.2 = +20%). */
  hpPct?: number
  /** Armor multiplier gained on this card, applies to every armor. */
  armorPct?: number
  /** Armor multiplier gained on this card, ballistic vests only (Crook). */
  vestArmorPct?: number
  /** Dodge gained on this card, applies to every armor. */
  dodge?: number
  /** Dodge gained on this card, suit only. */
  suitDodge?: number
  /** Dodge gained on this card, ballistic vests only. */
  vestDodge?: number
  /** Replaces the health→armor conversion factor once unlocked (Anarchist). */
  hpToArmor?: number
  /** Health is halved and converted to armor (Anarchist). */
  halveHp?: boolean
  /** Armor is converted into health (Stoic). */
  armorToHp?: boolean
}

export interface StagedPerkStats {
  hpPct: number
  armorPct: number
  vestArmorPct: number
  dodge: number
  suitDodge: number
  vestDodge: number
  hpToArmor: number
  halveHp: boolean
  armorToHp: boolean
}

/**
 * Per-card stat staging for every deck, indexed 0..8 = cards 1..9.
 * Sums are cumulative: card N unlocks only the bonuses listed on that card.
 * Values follow the PAYDAY 2 wiki (Perk_Decks); the 9/9 totals match the
 * aggregates declared on each PerkDef.
 */
const CARD_BONUSES: Record<string, PerkCardBonus[]> = {
  'crew-chief': [{}, {}, {}, {}, { hpPct: 0.2 }, {}, { armorPct: 0.1 }],
  muscle: [
    { hpPct: 0.1 },
    {},
    { hpPct: 0.1 },
    {},
    { hpPct: 0.2 },
    {},
    {},
    {},
    { hpPct: 0.6 },
  ],
  armorer: [
    { armorPct: 0.1 },
    {},
    { armorPct: 0.1 },
    {},
    { armorPct: 0.1 },
    {},
    {},
    {},
    { armorPct: 0.05 },
  ],
  rogue: [{ dodge: 15 }, {}, {}, {}, { dodge: 15 }, {}, { dodge: 15 }],
  crook: [
    { dodge: 15 },
    {},
    { vestDodge: 5, vestArmorPct: 0.2 },
    {},
    { vestDodge: 10, vestArmorPct: 0.2 },
    {},
    { vestDodge: 10, vestArmorPct: 0.25 },
  ],
  burglar: [{ dodge: 20 }, {}, {}, {}, { dodge: 5 }, {}, { dodge: 5 }],
  sociopath: [{}, {}, { armorPct: 0.1 }, {}, {}, {}, { armorPct: 0.1 }],
  gambler: [{}, {}, { hpPct: 0.2 }, {}, { hpPct: 0.2 }],
  grinder: [{}, {}, { hpPct: 0.2 }, {}, { hpPct: 0.2 }],
  'ex-president': [
    {},
    {},
    { hpPct: 0.1 },
    {},
    { hpPct: 0.1, dodge: 15 },
    {},
    { hpPct: 0.2 },
  ],
  anarchist: [
    {},
    {},
    { halveHp: true, hpToArmor: 1.0 },
    {},
    { hpToArmor: 1.1 },
    {},
    { hpToArmor: 1.2 },
  ],
  kingpin: [
    {},
    {},
    { hpPct: 0.1 },
    {},
    { hpPct: 0.1 },
    {},
    { hpPct: 0.2 },
    {},
    { hpPct: 0.4 },
  ],
  sicario: [{}, {}, {}, {}, { dodge: 15 }],
  stoic: [{}, {}, { armorToHp: true }],
  'tag-team': [{}, {}, { hpPct: 0.2 }, {}, {}, {}, { hpPct: 0.2 }],
  hacker: [
    {},
    {},
    { hpPct: 0.2 },
    {},
    { dodge: 15 },
    {},
    {},
    {},
    { dodge: 15 },
  ],
  leech: [
    {},
    {},
    { hpPct: 0.2 },
    {},
    {},
    {},
    { hpPct: 0.2 },
    {},
    { hpPct: 0.4 },
  ],
  // Copycat grants one 4-way choice on every odd card; the site models a
  // single +20% health pick, so it is applied on card 1.
  copycat: [{ hpPct: 0.2 }],
}

/** Cumulative stat bonuses for `cards` (1..9) unlocked cards of a deck. */
export function perkStatsAt(perk: PerkDef, cards: number): StagedPerkStats {
  const unlocked = Math.min(9, Math.max(1, Math.round(cards)))
  const list = CARD_BONUSES[perk.id]
  if (!list) {
    return {
      hpPct: perk.hpPct ?? 0,
      armorPct: perk.armorPct ?? 0,
      vestArmorPct: perk.vestArmorPct ?? 0,
      dodge: perk.dodge ?? 0,
      suitDodge: perk.suitDodge ?? 0,
      vestDodge: 0,
      hpToArmor: perk.hpToArmor ?? 0,
      halveHp: Boolean(perk.halveHp),
      armorToHp: Boolean(perk.armorToHp),
    }
  }

  const out: StagedPerkStats = {
    hpPct: 0,
    armorPct: 0,
    vestArmorPct: 0,
    dodge: 0,
    suitDodge: 0,
    vestDodge: 0,
    hpToArmor: 0,
    halveHp: false,
    armorToHp: false,
  }

  for (let i = 0; i < unlocked; i += 1) {
    const b = list[i]
    if (!b) continue
    out.hpPct += b.hpPct ?? 0
    out.armorPct += b.armorPct ?? 0
    out.vestArmorPct += b.vestArmorPct ?? 0
    out.dodge += b.dodge ?? 0
    out.suitDodge += b.suitDodge ?? 0
    out.vestDodge += b.vestDodge ?? 0
    if (b.hpToArmor !== undefined) out.hpToArmor = b.hpToArmor
    if (b.halveHp) out.halveHp = true
    if (b.armorToHp) out.armorToHp = true
  }

  return out
}
