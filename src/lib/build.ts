import {
  ALL_SKILLS,
  SKILL_BY_ID,
  SUBTREE_BY_SKILL,
  TREE_BY_SKILL,
  TREES,
  TIER_COST,
  tierThreshold,
  type SkillDef,
  type Tier,
} from '../data/skills'
import { ARMOR_BY_ID, EQUIPMENT_BY_ID, PERK_GADGET, THROWABLE_BY_ID } from '../data/perks'
import { DEFAULT_MELEE_ID, MELEE_BY_ID } from '../data/melee'
import {
  DEFAULT_PRIMARY_ID,
  DEFAULT_SECONDARY_ID,
  PRIMARY_WEAPON_IDS,
  SECONDARY_WEAPON_IDS,
} from '../data/weaponIndex'
import { clamp, EMPTY_BUILD, MAX_POINTS, type BuildState, type SkillLevel, type WeaponSlotKey } from './types'
import { sanitizeWeaponMods } from './weaponConcealment'

const PRIMARY_WEAPON_SET = new Set(PRIMARY_WEAPON_IDS)
const SECONDARY_WEAPON_SET = new Set(SECONDARY_WEAPON_IDS)

export const getLevel = (state: BuildState, id: string): SkillLevel => state.skills[id] ?? 0

export function skillPoints(def: SkillDef, level: SkillLevel): number {
  if (level === 0) return 0
  const [basic, ace] = TIER_COST[def.tier]
  return level === 1 ? basic : basic + ace
}

/** Points required to raise a skill to the given level. */
export function upgradeCost(def: SkillDef, from: SkillLevel, to: SkillLevel): number {
  return skillPoints(def, to) - skillPoints(def, from)
}

export function totalPoints(state: BuildState): number {
  return ALL_SKILLS.reduce((sum, def) => sum + skillPoints(def, getLevel(state, def.id)), 0)
}

export function subtreePoints(state: BuildState, subtreeId: string): number {
  return ALL_SKILLS.reduce((sum, def) => {
    if (SUBTREE_BY_SKILL[def.id] !== subtreeId) return sum
    return sum + skillPoints(def, getLevel(state, def.id))
  }, 0)
}

/**
 * Vertical fill of a subtree column as a percentage of its four-tier area.
 *
 * The scale is piecewise-linear between the unlock thresholds so every tier
 * boundary sits at 25% of the column: 0 / 1 / 3 / t4 points map to
 * 0 / 25 / 50 / 75%. Points above the tier-4 threshold fill the last quarter,
 * which is exactly the cost of a tier-4 skill (4 + 8 = 12 points).
 */
export function subtreeFillPercent(points: number, infamy: boolean): number {
  const tier4 = tierThreshold(4, infamy)
  if (points <= 0) return 0
  if (points <= 1) return (points / 1) * 25
  if (points <= 3) return 25 + ((points - 1) / 2) * 25
  if (points <= tier4) return 50 + ((points - 3) / (tier4 - 3)) * 25
  return 75 + Math.min((points - tier4) / 12, 1) * 25
}

export function treePoints(state: BuildState, treeId: string): number {
  return ALL_SKILLS.reduce((sum, def) => {
    if (TREE_BY_SKILL[def.id] !== treeId) return sum
    return sum + skillPoints(def, getLevel(state, def.id))
  }, 0)
}

export interface UnlockInfo {
  tier: Tier
  required: number
  invested: number
  unlocked: boolean
}

export function subtreeUnlocks(state: BuildState, subtreeId: string): UnlockInfo[] {
  const invested = subtreePoints(state, subtreeId)
  return ([1, 2, 3, 4] as Tier[]).map((tier) => {
    const required = tierThreshold(tier, state.infamy)
    return { tier, required, invested, unlocked: invested >= required }
  })
}

/** Points invested in one exact tier of a subtree. */
export function subtreeTierPoints(state: BuildState, subtreeId: string, tier: Tier): number {
  return ALL_SKILLS.reduce((sum, def) => {
    if (SUBTREE_BY_SKILL[def.id] !== subtreeId || def.tier !== tier) return sum
    return sum + skillPoints(def, getLevel(state, def.id))
  }, 0)
}

/** Points invested strictly below the given tier of a subtree. */
export function subtreePointsBelow(state: BuildState, subtreeId: string, tier: Tier): number {
  return ALL_SKILLS.reduce((sum, def) => {
    if (SUBTREE_BY_SKILL[def.id] !== subtreeId || def.tier >= tier) return sum
    return sum + skillPoints(def, getLevel(state, def.id))
  }, 0)
}

export function tierUnlocked(state: BuildState, skillId: string): boolean {
  const def = SKILL_BY_ID[skillId]
  if (!def) return false
  const subtreeId = SUBTREE_BY_SKILL[skillId]
  return subtreePointsBelow(state, subtreeId, def.tier) >= tierThreshold(def.tier, state.infamy)
}

export interface TierViolation {
  subtreeId: string
  tier: Tier
  investedBelow: number
  required: number
}

/** Every occupied tier 2..4 must still have enough points strictly below it. */
export function validateSubtrees(state: BuildState): TierViolation[] {
  const violations: TierViolation[] = []
  for (const tree of TREES) {
    for (const subtree of tree.subtrees) {
      for (const tier of [2, 3, 4] as Tier[]) {
        if (subtreeTierPoints(state, subtree.id, tier) === 0) continue
        const investedBelow = subtreePointsBelow(state, subtree.id, tier)
        const required = tierThreshold(tier, state.infamy)
        if (investedBelow < required) {
          violations.push({ subtreeId: subtree.id, tier, investedBelow, required })
        }
      }
    }
  }
  return violations
}

/** Simulate one level down and report whether the subtree stays legal. */
export function canDowngrade(state: BuildState, skillId: string): boolean {
  const def = SKILL_BY_ID[skillId]
  if (!def) return false
  const level = getLevel(state, skillId)
  if (level === 0) return false
  const next: BuildState = { ...state, skills: { ...state.skills } }
  if (level === 1) delete next.skills[skillId]
  else next.skills[skillId] = 1
  return validateSubtrees(next).length === 0
}

/** Tier-4 threshold depends on Infamy II+; switching it must never orphan a tier. */
export function canSetInfamy(state: BuildState, infamy: boolean): boolean {
  if (state.infamy === infamy) return true
  const next: BuildState = { ...state, infamy }
  if (infamy) return validateSubtrees(next).length === 0
  return validateSubtrees(next).length === 0
}

export interface BuildIssue {
  kind: 'tier' | 'points' | 'armor' | 'loadout'
  skillId?: string
  subtreeId?: string
  tier?: Tier
  message: string
}

export function validateBuild(state: BuildState): BuildIssue[] {
  const issues: BuildIssue[] = []
  const points = totalPoints(state)
  if (points > MAX_POINTS) {
    issues.push({ kind: 'points', message: `Build uses ${points} points, limit is ${MAX_POINTS}` })
  }
  for (const v of validateSubtrees(state)) {
    issues.push({
      kind: 'tier',
      subtreeId: v.subtreeId,
      tier: v.tier,
      message: `Tier ${v.tier} of ${v.subtreeId} needs ${v.required} points below, has ${v.investedBelow}`,
    })
  }
  const armor = ARMOR_BY_ID[state.armor]
  if (armor?.requiresIronManAce && getLevel(state, 'iron-man') !== 2) {
    issues.push({ kind: 'armor', message: 'ICTV requires Iron Man Aced' })
  }
  if (
    EQUIPMENT_BY_ID[state.equipment]?.requiresEngineeringBasic &&
    getLevel(state, 'engineering') < 1
  ) {
    issues.push({ kind: 'loadout', message: 'Suppressed sentry requires Engineering basic' })
  }
  if (
    EQUIPMENT_BY_ID[state.equipment2]?.requiresEngineeringBasic &&
    getLevel(state, 'engineering') < 1
  ) {
    issues.push({ kind: 'loadout', message: 'Secondary suppressed sentry requires Engineering basic' })
  }
  const gadget = PERK_GADGET[state.perk]
  if (gadget && state.throwable !== gadget) {
    issues.push({ kind: 'loadout', message: `Perk ${state.perk} locks the throwable to ${gadget}` })
  }
  if (!gadget && THROWABLE_BY_ID[state.throwable]?.perk) {
    issues.push({ kind: 'loadout', message: `Throwable ${state.throwable} is a perk gadget` })
  }
  return issues
}

/** Keep cross-tree loadout rules in sync (ICTV lock, perk gadget). */
export function normalizeLoadout(state: BuildState): BuildState {
  let next = state
  if (!MELEE_BY_ID[next.meleeId]) {
    next = { ...next, meleeId: DEFAULT_MELEE_ID }
  }
  if (!PRIMARY_WEAPON_SET.has(next.primaryId)) {
    next = { ...next, primaryId: DEFAULT_PRIMARY_ID }
  }
  if (!SECONDARY_WEAPON_SET.has(next.secondaryId)) {
    next = { ...next, secondaryId: DEFAULT_SECONDARY_ID }
  }
  if (next.weaponMods) {
    const mods: Partial<Record<WeaponSlotKey, string[]>> = {}
    let changed = false
    for (const slot of ['primary', 'secondary'] as const) {
      const prev = next.weaponMods[slot]
      const clean = sanitizeWeaponMods(slot === 'primary' ? next.primaryId : next.secondaryId, prev)
      if (clean.length) mods[slot] = clean
      changed =
        changed ||
        clean.length !== (prev?.length ?? 0) ||
        clean.some((id, i) => id !== prev?.[i])
    }
    if (changed) next = { ...next, weaponMods: Object.keys(mods).length ? mods : undefined }
  }
  const gadget = PERK_GADGET[next.perk]
  if (gadget && next.throwable !== gadget) next = { ...next, throwable: gadget }
  else if (!gadget && THROWABLE_BY_ID[next.throwable]?.perk) {
    next = { ...next, throwable: 'frag' }
  }
  const armor = ARMOR_BY_ID[next.armor]
  if (armor?.requiresIronManAce && getLevel(next, 'iron-man') !== 2) {
    next = { ...next, armor: 'ctv' }
  }

  // A suppressed sentry needs Engineering at least basic. Fall back to the
  // regular sentry for the primary slot and drop it from the secondary slot.
  if (getLevel(next, 'engineering') < 1) {
    if (EQUIPMENT_BY_ID[next.equipment]?.requiresEngineeringBasic) {
      next = { ...next, equipment: 'sentry' }
    }
    if (EQUIPMENT_BY_ID[next.equipment2]?.requiresEngineeringBasic) {
      next = { ...next, equipment2: '' }
    }
  }

  const secondSlot = getLevel(next, 'jack-of-all-trades') === 2
  if (!secondSlot) {
    if (next.equipment2) next = { ...next, equipment2: '' }
  } else if (!EQUIPMENT_BY_ID[next.equipment2] || next.equipment2 === next.equipment) {
    // Drop an invalid or conflicting secondary pick; the toggle re-enables it.
    if (next.equipment2) next = { ...next, equipment2: '' }
  }
  return next
}

export type SetResult =
  | { ok: true; state: BuildState }
  | { ok: false; reason: 'points' | 'locked' | 'dependency' | 'max' }

export function setSkillLevel(state: BuildState, id: string, target: SkillLevel): SetResult {
  const def = SKILL_BY_ID[id]
  if (!def) return { ok: false, reason: 'dependency' }
  const current = getLevel(state, id)
  if (target === current) return { ok: true, state }
  if (target > 0 && !tierUnlocked(state, id)) return { ok: false, reason: 'locked' }

  if (target > current) {
    const cost = upgradeCost(def, current, target)
    if (totalPoints(state) + cost > MAX_POINTS) return { ok: false, reason: 'points' }
  } else if (!canDowngrade(state, id)) {
    return { ok: false, reason: 'dependency' }
  }

  const next: BuildState = { ...state, skills: { ...state.skills } }
  if (target === 0) delete next.skills[id]
  else next.skills[id] = target
  return { ok: true, state: normalizeLoadout(next) }
}

/** Left click: empty -> basic -> aced. Aced stays aced. */
export function cycleSkill(state: BuildState, id: string): SetResult {
  const current = getLevel(state, id)
  if (current === 2) return { ok: true, state }
  return setSkillLevel(state, id, (current + 1) as SkillLevel)
}

export function resetSkills(state: BuildState, ids: string[]): BuildState {
  const next = { ...state, skills: { ...state.skills } }
  ids.forEach((id) => delete next.skills[id])
  return next
}

export function resetSubtree(state: BuildState, subtreeId: string): BuildState {
  return resetSkills(
    state,
    ALL_SKILLS.filter((s) => SUBTREE_BY_SKILL[s.id] === subtreeId).map((s) => s.id),
  )
}

export function resetTree(state: BuildState, treeId: string): BuildState {
  return resetSkills(
    state,
    ALL_SKILLS.filter((s) => TREE_BY_SKILL[s.id] === treeId).map((s) => s.id),
  )
}

export function resetAll(): BuildState {
  return { ...EMPTY_BUILD }
}

export function sanitizeBuild(input: Partial<BuildState> | null | undefined): BuildState {
  const base: BuildState = { ...EMPTY_BUILD }
  if (!input) return base
  const skills: Record<string, SkillLevel> = {}
  for (const def of ALL_SKILLS) {
    const raw = input.skills?.[def.id]
    if (raw === 1 || raw === 2) skills[def.id] = raw
  }
  const resolved = normalizeLoadout({
    ...base,
    skills,
    perk: typeof input.perk === 'string' ? input.perk : base.perk,
    armor: typeof input.armor === 'string' ? input.armor : base.armor,
    equipment: typeof input.equipment === 'string' ? input.equipment : base.equipment,
    equipment2: typeof input.equipment2 === 'string' ? input.equipment2 : base.equipment2,
    throwable: typeof input.throwable === 'string' ? input.throwable : base.throwable,
    meleeId: typeof input.meleeId === 'string' ? input.meleeId : base.meleeId,
    primaryId: typeof input.primaryId === 'string' ? input.primaryId : base.primaryId,
    secondaryId: typeof input.secondaryId === 'string' ? input.secondaryId : base.secondaryId,
    detection: clamp(Math.round(input.detection ?? base.detection), 3, 75),
    hpPercent: clamp(Math.round(input.hpPercent ?? base.hpPercent), 0, 100),
    infamy: Boolean(input.infamy),
    perkCards: clamp(Math.round(input.perkCards ?? base.perkCards), 1, 9),
  })

  const weaponMods: Partial<Record<WeaponSlotKey, string[]>> = {}
  for (const slot of ['primary', 'secondary'] as const) {
    const parts = input.weaponMods?.[slot]
    if (!Array.isArray(parts)) continue
    const weaponId = slot === 'primary' ? resolved.primaryId : resolved.secondaryId
    const clean = sanitizeWeaponMods(weaponId, parts).slice(0, 64)
    if (clean.length) weaponMods[slot] = clean
  }
  return Object.keys(weaponMods).length ? { ...resolved, weaponMods } : resolved
}

export const ALL_SKILL_IDS = ALL_SKILLS.map((s) => s.id)

export { TREES }
