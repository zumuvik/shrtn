import {
  WEAPON_MOD_CONFIG,
  WEAPON_MOD_PARTS,
  WEAPON_STAT_TABLES,
  type WeaponModConfig,
  type WeaponModPart,
  type WeaponModStats,
} from '../data/weaponMods'
import { WEAPON_CONCEALMENT } from '../data/weaponIndex'
import { sanitizeWeaponMods, weaponSilencer } from './weaponConcealment'
import { computeWeaponStats, type WeaponStats } from './weaponStats'

/**
 * Weapon mod optimiser — exact branch & bound over the lexicographic preset
 * objective (one part per slot, `forbids`/`depends_on` respected, every result
 * validated through the same sanitizer and stat pipeline the UI uses).
 *
 * Bounds:
 *   - component 0 of the preset: a cheap box bound (per-component best still
 *     reachable, from suffix tables);
 *   - deeper components (reached only while all earlier ones tie the
 *     incumbent): a scan over the suffix Pareto frontier of reachable
 *     (damage, spread, recoil, concealment) index sums, filtered by the tied
 *     prefix. The frontier captures stat trade-offs the box bound pretends
 *     away (e.g. one build maxing accuracy AND stability).
 *
 * `requireSilencer` is handled by decomposition: each silencer part is fixed
 * in turn and the (tight, silencer-free) search runs with it pre-selected —
 * exact, because every silenced loadout contains at least one silencer part,
 * and far better-pruning than a relaxed "some silencer somewhere" suffix.
 *
 * Leaves are pre-scored with the additive index model — exact whenever the
 * branch has no forbid/removal interaction — so the expensive
 * sanitize+compute validation only runs for candidates that can win, and
 * repeated leaf evaluations are memoised.
 */

export type OptimizerPreset =
  | 'max-damage'
  | 'max-concealment'
  | 'max-stability'
  | 'max-accuracy'
  | 'balanced-100'

export interface OptimizerOptions {
  /** Only accept loadouts that end up suppressed. */
  requireSilencer?: boolean
  /** Offer the synthetic `bonus` slot (weapon skin boosts). */
  includeBoost?: boolean
  /** Apply the Optical Illusions Ace silencer concealment bonus. */
  opticalIllusions?: boolean
}

export interface OptimizerResult {
  mods: string[]
  stats: WeaponStats
  score: number[]
}

export interface ModsData {
  config: Record<string, WeaponModConfig>
  parts: Record<string, WeaponModPart>
}

interface Vec {
  damage: number
  spread: number
  recoil: number
  concealment: number
}

const ZERO: Vec = { damage: 0, spread: 0, recoil: 0, concealment: 0 }

function addVec(a: Vec, b: Vec): Vec {
  return {
    damage: a.damage + b.damage,
    spread: a.spread + b.spread,
    recoil: a.recoil + b.recoil,
    concealment: a.concealment + b.concealment,
  }
}

function addVecInto(a: Vec, b: Vec): void {
  a.damage += b.damage
  a.spread += b.spread
  a.recoil += b.recoil
  a.concealment += b.concealment
}

function subVecInto(a: Vec, b: Vec): void {
  a.damage -= b.damage
  a.spread -= b.spread
  a.recoil -= b.recoil
  a.concealment -= b.concealment
}

function statsVec(stats: WeaponModStats | undefined): Vec {
  return {
    damage: stats?.damage ?? 0,
    spread: stats?.spread ?? 0,
    recoil: stats?.recoil ?? 0,
    concealment: stats?.concealment ?? 0,
  }
}

/** Lexicographic objective components per preset (task spec order). */
type Comp = 'damage' | 'accuracy' | 'stability' | 'concealment' | 'acc+stab' | 'min-acc-stab'
const COMPONENTS: Record<OptimizerPreset, Comp[]> = {
  // Магазин не входит в индексную модель и остаётся за рамками целей.
  'max-damage': ['damage', 'acc+stab', 'concealment'],
  'max-concealment': ['concealment', 'damage', 'acc+stab'],
  'max-stability': ['stability', 'accuracy', 'damage', 'concealment'],
  'max-accuracy': ['accuracy', 'stability', 'damage', 'concealment'],
  // Баланс: сначала поднимаем худший из двух (максимин 100/100), затем сумму,
  // затем урон и скрытность. cap(x)=min(x,100) уже встроен в accValue/stabValue.
  'balanced-100': ['min-acc-stab', 'acc+stab', 'damage', 'concealment'],
}

interface Option {
  id: string
  type: string
  vec: Vec
  /** Component-wise upper contribution bound (exact unless risky). */
  hiVec: Vec
  forbids: Set<string>
  requires: string | null
  silencer: boolean
  projectile: string | null
  signature: string
  /** Types of baseline parts that forbid this option ('' = untyped part). */
  forbiderTypes: string[]
  /** Types of baseline parts this option forbids ('' = untyped part). */
  forbidsTypes: string[]
}

interface Slot {
  type: string
  options: Option[]
}

/** A reachable suffix stat-sum point (clamped at table saturation). */
interface P4 {
  d: number
  s: number
  r: number
  c: number
}

interface Structural {
  slots: Slot[]
  defaults: Map<string, string>
  baselineHi: Vec
  baselineExact: Vec
  concModelExact: boolean
  defaultSilenced: boolean
  defaultSilencerBonus: number
  suffixBest: Vec[]
  pareto: P4[][]
  silencerOptions: Array<{ index: number; option: Option }>
}

// Per-dataset structural cache: suffix tables and frontiers depend only on the
// weapon and the boost-slot flag.
const structuralCache = new WeakMap<object, Map<string, Structural>>()

const PARETO_CAP = 128

export function optimizeWeaponMods(
  weaponId: string,
  modsData: ModsData,
  preset: OptimizerPreset,
  options: OptimizerOptions = {},
): OptimizerResult | null {
  const { config, parts } = modsData
  const weapon = config[weaponId]
  if (!weapon) return null
  const components = COMPONENTS[preset]

  const partStats = (partId: string): WeaponModStats | undefined =>
    weapon.overrides?.[partId]?.stats ?? parts[partId]?.stats
  const partCustom = (partId: string) =>
    weapon.overrides?.[partId]?.customStats ?? parts[partId]?.customStats
  const partPerks = (partId: string): string[] => parts[partId]?.perks ?? []

  const staticForbids = (partId: string, seen = new Set<string>()): Set<string> => {
    const out = new Set<string>()
    const part = parts[partId]
    if (!part) return out
    for (const target of part.forbids ?? []) out.add(target)
    for (const addId of part.adds ?? []) {
      if (seen.has(addId)) continue
      seen.add(addId)
      for (const target of staticForbids(addId, seen)) out.add(target)
    }
    return out
  }

  // ------------------------------------------------------------------
  // Stat math (mirrors computeWeaponStats / the tweakdata index tables).
  // Every scored table rewards a higher index sum: damage ascends; spread
  // and recoil descend and percentFromIndex inverts them.
  // ------------------------------------------------------------------
  const baseDamage = weapon.base.damage ?? 1
  const baseSpread = weapon.base.spread ?? 1
  const baseRecoil = weapon.base.recoil ?? 1
  const damageMod = weapon.base.damageMod || 1
  const baseConcealment = WEAPON_CONCEALMENT[weaponId] ?? 0

  const clampIndex = (index: number, length: number) =>
    Math.max(1, Math.min(Math.round(index), length))

  // Index→value functions are pure and called in the hot frontier scan; the
  // index is an integer after rounding, so a small memo collapses most calls.
  const pctCache = new Map<number, number>()
  const percentFromIndex = (name: 'spread' | 'recoil', rawIndex: number) => {
    const table = WEAPON_STAT_TABLES[name]
    const index = clampIndex(rawIndex, table.length)
    const ck = (name === 'spread' ? 0 : 4096) + index
    const hit = pctCache.get(ck)
    if (hit !== undefined) return hit
    const value = table[index - 1]
    const low = Math.min(table[0], table[table.length - 1]) * 10
    const high = Math.max(table[0], table[table.length - 1]) * 10
    const out =
      high === low
        ? 0
        : Math.max(0, Math.min(100, ((high - value * 10) / (high - low)) * 100))
    pctCache.set(ck, out)
    return out
  }

  const dmgCache = new Map<number, number>()
  const dmgValue = (sumDamage: number) => {
    const index = clampIndex(baseDamage + sumDamage, WEAPON_STAT_TABLES.damage.length)
    const hit = dmgCache.get(index)
    if (hit !== undefined) return hit
    const out = (WEAPON_STAT_TABLES.damage[index - 1] ?? 0) * 10 * damageMod
    dmgCache.set(index, out)
    return out
  }
  const accValue = (sumSpread: number) => percentFromIndex('spread', baseSpread + sumSpread)
  const stabValue = (sumRecoil: number) => percentFromIndex('recoil', baseRecoil + sumRecoil)
  const concValue = (sumConcealment: number) => baseConcealment + sumConcealment

  // Saturation clamps: sums beyond the table end map to the same value.
  const dCap = WEAPON_STAT_TABLES.damage.length + 1 - baseDamage
  const sCap = WEAPON_STAT_TABLES.spread.length + 1 - baseSpread
  const rCap = WEAPON_STAT_TABLES.recoil.length + 1 - baseRecoil

  const clampPoint = (p: P4): P4 => ({
    d: Math.min(p.d, dCap),
    s: Math.min(p.s, sCap),
    r: Math.min(p.r, rCap),
    c: p.c,
  })

  const pareto4 = (points: P4[]): P4[] => {
    if (points.length === 0) return points
    let working = points
    if (working.length > PARETO_CAP) {
      // Halve by merging neighbours (component-wise max dominates both, so
      // the bound stays admissible) until under the cap.
      while (working.length > PARETO_CAP) {
        const merged: P4[] = []
        for (let j = 0; j < working.length; j += 2) {
          const a = working[j]
          const b = working[j + 1]
          merged.push(
            b
              ? {
                  d: Math.max(a.d, b.d),
                  s: Math.max(a.s, b.s),
                  r: Math.max(a.r, b.r),
                  c: Math.max(a.c, b.c),
                }
              : a,
          )
        }
        working = merged
      }
    }
    const kept: P4[] = []
    outer: for (const p of working) {
      for (const q of kept) {
        if (q.d >= p.d && q.s >= p.s && q.r >= p.r && q.c >= p.c) continue outer
      }
      kept.push(p)
    }
    return kept
  }

  // ------------------------------------------------------------------
  // Structural setup (cached).
  // ------------------------------------------------------------------
  const defaultSilencerInfo = weaponSilencer(weaponId, [])

  const cacheKey = `${weaponId}|${options.includeBoost ? 1 : 0}`
  let byKey = structuralCache.get(modsData)
  if (!byKey) {
    byKey = new Map()
    structuralCache.set(modsData, byKey)
  }
  let S = byKey.get(cacheKey)

  if (!S) {
    const signature = (partId: string): string => {
      const custom = partCustom(partId) ?? null
      const projectile =
        custom && typeof custom.launcher_grenade === 'string'
          ? custom.launcher_grenade
          : null
      return JSON.stringify({
        perks: [...partPerks(partId)].sort(),
        custom,
        projectile,
      })
    }

    // Baseline parts contribute their exact stats. A baseline part that some
    // candidate can forbid may vanish (risky baseline); a candidate that a
    // baseline part can forbid may be dropped by the sanitizer (risky
    // option). Risky contributions become component-wise intervals
    // [min(0,v), max(0,v)]; everything else stays exact.
    const defaults = new Map<string, string>()
    const baselineVecs = new Map<string, Vec>()
    let baselineExact = ZERO
    for (const partId of weapon.baseline) {
      const part = parts[partId]
      if (!part) continue
      const vec = statsVec(partStats(partId))
      baselineVecs.set(partId, vec)
      baselineExact = addVec(baselineExact, vec)
      const type = part.type
      if (type && !defaults.has(type)) defaults.set(type, partId)
    }

    const allCandidateIds = new Set<string>()
    for (const slot of weapon.slots) {
      for (const partId of slot.mods) allCandidateIds.add(partId)
    }
    const riskyBaseline = new Set<string>()
    for (const partId of allCandidateIds) {
      for (const target of staticForbids(partId)) {
        if (baselineVecs.has(target)) riskyBaseline.add(target)
      }
    }
    const riskyTypesByOption = new Map<string, Set<string>>()
    const baselineTypeOf = new Map<string, string>()
    for (const partId of weapon.baseline) {
      const bType = parts[partId]?.type
      baselineTypeOf.set(partId, typeof bType === 'string' ? bType : '')
      for (const target of staticForbids(partId)) {
        if (!allCandidateIds.has(target)) continue
        let set = riskyTypesByOption.get(target)
        if (!set) {
          set = new Set()
          riskyTypesByOption.set(target, set)
        }
        set.add(typeof bType === 'string' ? bType : '')
      }
    }
    let baselineHi = ZERO
    for (const [partId, vec] of baselineVecs) {
      baselineHi = riskyBaseline.has(partId)
        ? addVec(baselineHi, {
            damage: Math.max(0, vec.damage),
            spread: Math.max(0, vec.spread),
            recoil: Math.max(0, vec.recoil),
            concealment: Math.max(0, vec.concealment),
          })
        : addVec(baselineHi, vec)
    }
    // The fast leaf path predicts concealment as base + Σ chosen deltas,
    // which matches `weaponConcealment` only while every baseline part
    // contributes 0 concealment.
    let concModelExact = true
    for (const vec of baselineVecs.values()) {
      if (vec.concealment !== 0) concModelExact = false
    }

    const slots: Slot[] = []
    for (const slot of weapon.slots) {
      if (slot.type === 'bonus' && !options.includeBoost) continue
      const defaultVec = defaults.has(slot.type)
        ? statsVec(partStats(defaults.get(slot.type)!))
        : ZERO
      const slotOptions: Option[] = []
      for (const partId of slot.mods) {
        const part = parts[partId]
        if (!part) continue
        const vec = statsVec(partStats(partId))
        vec.damage -= defaultVec.damage
        vec.spread -= defaultVec.spread
        vec.recoil -= defaultVec.recoil
        vec.concealment -= defaultVec.concealment
        const custom = partCustom(partId)
        const projectile =
          custom && typeof custom.launcher_grenade === 'string'
            ? custom.launcher_grenade
            : null
        const risky = riskyTypesByOption.has(partId)
        const forbids = staticForbids(partId)
        const forbidsTypes: string[] = []
        for (const target of forbids) {
          const bType = baselineTypeOf.get(target)
          if (bType !== undefined) forbidsTypes.push(bType)
        }
        slotOptions.push({
          id: partId,
          type: slot.type,
          vec,
          hiVec: risky
            ? {
                damage: Math.max(0, vec.damage),
                spread: Math.max(0, vec.spread),
                recoil: Math.max(0, vec.recoil),
                concealment: Math.max(0, vec.concealment),
              }
            : vec,
          forbids,
          requires: part.dependsOn ?? null,
          silencer: partPerks(partId).includes('silencer'),
          projectile,
          signature: signature(partId),
          forbiderTypes: [...(riskyTypesByOption.get(partId) ?? [])],
          forbidsTypes,
        })
      }
      if (slotOptions.length) slots.push({ type: slot.type, options: slotOptions })
    }

    // Drop dominated parts inside each slot.
    for (const slot of slots) {
      const kept = slot.options.filter((candidate) => {
        return !slot.options.some((other) => {
          if (other.id === candidate.id) return false
          if (other.signature !== candidate.signature) return false
          if (other.requires !== candidate.requires) return false
          if (other.silencer !== candidate.silencer) return false
          if (other.projectile !== candidate.projectile) return false
          for (const target of candidate.forbids) {
            if (!other.forbids.has(target)) return false
          }
          for (const key of ['damage', 'spread', 'recoil', 'concealment'] as const) {
            if (other.vec[key] < candidate.vec[key]) return false
          }
          return true
        })
      })
      if (kept.length) slot.options = kept
    }

    // Collapse score-equivalent options; keep the least restrictive one.
    // The signature (perks/custom stats) is part of the key: parts that only
    // differ by fire mode or gadget behaviour must not replace each other.
    for (const slot of slots) {
      const byScoreKey = new Map<string, Option>()
      for (const option of slot.options) {
        const key = [
          option.vec.damage,
          option.vec.spread,
          option.vec.recoil,
          option.vec.concealment,
          option.silencer ? 1 : 0,
          option.projectile ?? '',
          option.requires ?? '',
          option.signature,
        ].join('|')
        const existing = byScoreKey.get(key)
        if (!existing || option.forbids.size < existing.forbids.size) {
          byScoreKey.set(key, option)
        }
      }
      slot.options = [...byScoreKey.values()]
    }

    slots.sort((a, b) => a.options.length - b.options.length)

    const n = slots.length
    const suffixBest: Vec[] = new Array(n + 1)
    suffixBest[n] = ZERO
    for (let i = n - 1; i >= 0; i -= 1) {
      let bestFree: Vec = { ...ZERO }
      for (const option of slots[i].options) {
        bestFree.damage = Math.max(bestFree.damage, option.hiVec.damage)
        bestFree.spread = Math.max(bestFree.spread, option.hiVec.spread)
        bestFree.recoil = Math.max(bestFree.recoil, option.hiVec.recoil)
        bestFree.concealment = Math.max(bestFree.concealment, option.hiVec.concealment)
      }
      suffixBest[i] = addVec(bestFree, suffixBest[i + 1])
    }

    const pareto: P4[][] = new Array(n + 1)
    pareto[n] = [{ d: 0, s: 0, r: 0, c: 0 }]
    for (let i = n - 1; i >= 0; i -= 1) {
      const raw: P4[] = []
      const choices: P4[] = [{ d: 0, s: 0, r: 0, c: 0 }]
      for (const option of slots[i].options) {
        choices.push(
          clampPoint({
            d: option.hiVec.damage,
            s: option.hiVec.spread,
            r: option.hiVec.recoil,
            c: option.hiVec.concealment,
          }),
        )
      }
      for (const choice of choices) {
        for (const point of pareto[i + 1]) {
          raw.push(
            clampPoint({
              d: choice.d + point.d,
              s: choice.s + point.s,
              r: choice.r + point.r,
              c: choice.c + point.c,
            }),
          )
        }
      }
      pareto[i] = pareto4(raw)
    }

    const silencerOptions: Array<{ index: number; option: Option }> = []
    for (let i = 0; i < n; i += 1) {
      for (const option of slots[i].options) {
        if (option.silencer) silencerOptions.push({ index: i, option })
      }
    }

    S = {
      slots,
      defaults,
      baselineHi,
      baselineExact,
      concModelExact,
      defaultSilenced: defaultSilencerInfo.silenced,
      defaultSilencerBonus: defaultSilencerInfo.bonus,
      suffixBest,
      pareto,
      silencerOptions,
    }
    byKey.set(cacheKey, S)
  }

  const { slots, defaults, baselineHi, baselineExact, concModelExact } = S
  const defaultSilenced = S.defaultSilenced
  const n = slots.length

  // ------------------------------------------------------------------
  // Per-call bounds data.
  // ------------------------------------------------------------------
  let projectileBound: number | null = null
  let opticalBound = 0
  for (const slot of slots) {
    for (const option of slot.options) {
      if (option.projectile !== null) {
        const damage = weapon.projectiles?.[option.projectile]
        if (typeof damage === 'number' && (projectileBound === null || damage > projectileBound)) {
          projectileBound = damage
        }
      }
      if (option.silencer && options.opticalIllusions) {
        const penalty = Math.abs(partStats(option.id)?.concealment ?? 0)
        opticalBound = Math.max(opticalBound, 1 + Math.min(2, Math.floor(penalty)))
      }
    }
  }
  if (options.opticalIllusions && defaultSilenced) {
    opticalBound = Math.max(opticalBound, S.defaultSilencerBonus)
  }
  const oiAdd = options.opticalIllusions ? opticalBound : 0

  const pointValue = (comp: Comp, hiAcc: Vec, p: P4): number => {
    switch (comp) {
      case 'damage': {
        let value = dmgValue(hiAcc.damage + p.d)
        if (projectileBound !== null) value = Math.max(value, projectileBound)
        return value
      }
      case 'accuracy':
        return accValue(hiAcc.spread + p.s)
      case 'stability':
        return stabValue(hiAcc.recoil + p.r)
      case 'concealment':
        return concValue(hiAcc.concealment + p.c) + oiAdd
      case 'acc+stab':
        return accValue(hiAcc.spread + p.s) + stabValue(hiAcc.recoil + p.r)
      case 'min-acc-stab':
        return Math.min(accValue(hiAcc.spread + p.s), stabValue(hiAcc.recoil + p.r))
    }
  }

  const boxBound = (comp: Comp, hiAcc: Vec, index: number): number => {
    const suffix = activeSuffix[index]
    switch (comp) {
      case 'damage': {
        let value = dmgValue(hiAcc.damage + suffix.damage)
        if (projectileBound !== null) value = Math.max(value, projectileBound)
        return value
      }
      case 'accuracy':
        return accValue(hiAcc.spread + suffix.spread)
      case 'stability':
        return stabValue(hiAcc.recoil + suffix.recoil)
      case 'concealment':
        return concValue(hiAcc.concealment + suffix.concealment) + oiAdd
      case 'acc+stab':
        return accValue(hiAcc.spread + suffix.spread) + stabValue(hiAcc.recoil + suffix.recoil)
      case 'min-acc-stab':
        return Math.min(accValue(hiAcc.spread + suffix.spread), stabValue(hiAcc.recoil + suffix.recoil))
    }
  }

  // Frontier scan for cascade position `pos`: checks whether some frontier
  // point that can still tie-or-beat the incumbent on every earlier component
  // also (1) strictly beats it on component `pos`, (0) at least ties, or (-1)
  // cannot tie. Returns early on the first strict beat.
  let bestScore: number[] | null = null
  let scanMemo = new Map<string, number>()

  const scanCompare = (pos: number, hiAcc: Vec, index: number): number => {
    const score = bestScore!
    // Index-sum accumulators are integers (verified across the dataset), so
    // memoised comparisons repeat heavily across sibling branches. The memo is
    // cleared whenever the incumbent changes (the filters depend on it).
    const key = `${pos}|${index}|${hiAcc.damage}|${hiAcc.spread}|${hiAcc.recoil}|${hiAcc.concealment}`
    const hit = scanMemo.get(key)
    if (hit !== undefined) return hit
    const target = score[pos]
    const frontier = activePareto[index]
    const comp = components[pos]
    let sawTie = false
    let result = -1
    for (const p of frontier) {
      let ok = true
      for (let j = 0; j < pos; j += 1) {
        if (pointValue(components[j], hiAcc, p) < score[j] - EPS) {
          ok = false
          break
        }
      }
      if (!ok) continue
      const value = pointValue(comp, hiAcc, p)
      if (value > target + EPS) {
        result = 1
        break
      }
      if (value >= target - EPS) sawTie = true
    }
    if (result !== 1) result = sawTie ? 0 : -1
    scanMemo.set(key, result)
    return result
  }

  // ------------------------------------------------------------------
  // Incumbent (shared across all decomposition runs).
  // ------------------------------------------------------------------
  // Rounded stat values differ by at least 0.01, so 0.009 treats rounding
  // noise as a tie without ever swallowing a real improvement.
  const EPS = 0.009

  const scoreOf = (stats: WeaponStats): number[] => {
    const sv = {
      damage: stats.damage ?? 0,
      accuracy: stats.accuracy ?? 0,
      stability: stats.stability ?? 0,
      concealment: stats.concealment + (options.opticalIllusions ? stats.oiBonus : 0),
    }
    return components.map((comp) => {
      switch (comp) {
        case 'damage':
          return sv.damage
        case 'accuracy':
          return sv.accuracy
        case 'stability':
          return sv.stability
        case 'concealment':
          return sv.concealment
        case 'acc+stab':
          return sv.accuracy + sv.stability
        case 'min-acc-stab':
          return Math.min(sv.accuracy, sv.stability)
      }
    })
  }

  let best: OptimizerResult | null = null
  let bestCount = Number.POSITIVE_INFINITY
  let bestKey = ''

  const consider = (mods: string[], stats: WeaponStats) => {
    if (options.requireSilencer && !stats.silenced) return
    const score = scoreOf(stats)
    const key = mods.join('|')
    let cmp = 0
    if (bestScore) {
      for (let i = 0; i < score.length; i += 1) {
        if (score[i] > bestScore[i] + 1e-9) {
          cmp = 1
          break
        }
        if (score[i] < bestScore[i] - 1e-9) {
          cmp = -1
          break
        }
      }
    } else {
      cmp = 1
    }
    if (
      cmp > 0 ||
      (cmp === 0 && (mods.length < bestCount || (mods.length === bestCount && key < bestKey)))
    ) {
      best = { mods, stats, score }
      bestScore = score
      bestCount = mods.length
      bestKey = key
      scanMemo = new Map()
    }
  }

  // An option keeps the additive model exact when it cannot be dropped by a
  // baseline part's forbids and does not itself remove a baseline part —
  // a baseline type already replaced by a chosen part no longer interferes.
  const keepsExact = (option: Option, types: Set<string>): boolean => {
    if (option.projectile !== null) return false
    for (const t of option.forbiderTypes) {
      if (t === '' || (t !== option.type && !types.has(t))) return false
    }
    for (const t of option.forbidsTypes) {
      if (t === '' || (t !== option.type && !types.has(t))) return false
    }
    return true
  }

  const statsMemo = new Map<string, { mods: string[]; stats: WeaponStats } | null>()
  const leafEval = (selected: Option[]): { mods: string[]; stats: WeaponStats } | null => {
    const mods = sanitizeWeaponMods(
      weaponId,
      selected.map((option) => option.id),
    )
    const key = mods.join('|')
    let entry = statsMemo.get(key)
    if (entry === undefined) {
      const stats = computeWeaponStats(weaponId, mods)
      entry = stats ? { mods, stats } : null
      statsMemo.set(key, entry)
    }
    return entry
  }

  const round2 = (value: number) => Math.round(value * 100) / 100

  // ------------------------------------------------------------------
  // Suffix tables with one slot excluded (used by the silencer
  // decomposition runs, where the forced slot's choice is already folded
  // into the accumulators and must not be counted twice in the bounds).
  // ------------------------------------------------------------------
  const tablesCache = new Map<number, { suffixBest: Vec[]; pareto: P4[][] }>()
  const tablesExcluding = (skip: number) => {
    const cached = tablesCache.get(skip)
    if (cached) return cached
    const suffixBest: Vec[] = new Array(n + 1)
    suffixBest[n] = ZERO
    const pareto: P4[][] = new Array(n + 1)
    pareto[n] = [{ d: 0, s: 0, r: 0, c: 0 }]
    for (let i = n - 1; i >= 0; i -= 1) {
      const bestFree: Vec = { ...ZERO }
      const choices: P4[] = [{ d: 0, s: 0, r: 0, c: 0 }]
      if (i !== skip) {
        for (const option of slots[i].options) {
          bestFree.damage = Math.max(bestFree.damage, option.hiVec.damage)
          bestFree.spread = Math.max(bestFree.spread, option.hiVec.spread)
          bestFree.recoil = Math.max(bestFree.recoil, option.hiVec.recoil)
          bestFree.concealment = Math.max(bestFree.concealment, option.hiVec.concealment)
          choices.push(
            clampPoint({
              d: option.hiVec.damage,
              s: option.hiVec.spread,
              r: option.hiVec.recoil,
              c: option.hiVec.concealment,
            }),
          )
        }
      }
      suffixBest[i] = addVec(bestFree, suffixBest[i + 1])
      const raw: P4[] = []
      for (const choice of choices) {
        for (const point of pareto[i + 1]) {
          raw.push(
            clampPoint({
              d: choice.d + point.d,
              s: choice.s + point.s,
              r: choice.r + point.r,
              c: choice.c + point.c,
            }),
          )
        }
      }
      pareto[i] = pareto4(raw)
    }
    const tables = { suffixBest, pareto }
    tablesCache.set(skip, tables)
    return tables
  }

  // Active tables for the current run (base tables or slot-excluded variant).
  let activeSuffix: Vec[] = S.suffixBest
  let activePareto: P4[][] = S.pareto

  // ------------------------------------------------------------------
  // One branch & bound run; `forced` (a pre-selected silencer part) also
  // marks the slot that the run must skip.
  // ------------------------------------------------------------------
  const runSearch = (
    forced: { index: number; option: Option } | null,
    tables?: { suffixBest: Vec[]; pareto: P4[][] },
  ) => {
    if (tables) {
      activeSuffix = tables.suffixBest
      activePareto = tables.pareto
    } else {
      activeSuffix = S.suffixBest
      activePareto = S.pareto
    }
    // The scan memo keys implicitly reference the active frontier tables.
    scanMemo = new Map()
    const startHi = { ...baselineHi }
    const startExact = { ...baselineExact }
    const selected: Option[] = []
    const selectedIds = new Set<string>()
    const types = new Set<string>()
    const forbidden = new Set<string>()
    let branchExact = true
    let selectedSilencer = false

    if (forced) {
      const { option } = forced
      branchExact = keepsExact(option, types)
      addVecInto(startHi, option.hiVec)
      addVecInto(startExact, option.vec)
      selected.push(option)
      selectedIds.add(option.id)
      types.add(option.type)
      for (const target of option.forbids) forbidden.add(target)
      selectedSilencer = option.silencer
    }

    const visit = (
      index: number,
      hiAcc: Vec,
      exactAcc: Vec,
      exact: boolean,
      silencer: boolean,
    ) => {
      // Lexicographic bound prune (also runs at leaves, where the suffix
      // tables degenerate to the single zero point). The frontier comparison
      // is used for every component: its per-component maxima match the box
      // bound for single stats but stay tight for the coupled acc+stab.
      if (bestScore) {
        let pruned = true
        for (let i = 0; i < components.length; i += 1) {
          const cmp = scanCompare(i, hiAcc, index)
          if (cmp > 0) {
            pruned = false
            break
          }
          if (cmp < 0) break
        }
        if (pruned) return
      }

      if (index === n) {
        // Fast path: on a branch without any forbid/removal interaction the
        // additive model equals computeWeaponStats exactly, so hopeless
        // leaves are rejected with plain arithmetic.
        if (
          exact &&
          concModelExact &&
          !options.opticalIllusions &&
          (!options.requireSilencer || silencer || !defaultSilenced)
        ) {
          const pred: Record<string, number> = {
            damage: round2(dmgValue(exactAcc.damage)),
            accuracy: round2(accValue(exactAcc.spread)),
            stability: round2(stabValue(exactAcc.recoil)),
            concealment: concValue(exactAcc.concealment),
          }
          pred['acc+stab'] = pred.accuracy + pred.stability
          pred['min-acc-stab'] = Math.min(pred.accuracy, pred.stability)
          if (bestScore) {
            let cmp = 0
            for (let i = 0; i < components.length; i += 1) {
              const value = pred[components[i]]
              const target = bestScore[i]
              if (value > target + 1e-9) {
                cmp = 1
                break
              }
              if (value < target - 1e-9) {
                cmp = -1
                break
              }
            }
            if (cmp < 0 || (cmp === 0 && selected.length >= bestCount)) return
          }
        }
        const entry = leafEval(selected)
        if (entry) consider(entry.mods, entry.stats)
        return
      }
      if (forced && index === forced.index) {
        // The silencer part of this run is already selected.
        visit(index + 1, hiAcc, exactAcc, exact, silencer)
        return
      }

      const slot = slots[index]
      for (const option of slot.options) {
        if (forbidden.has(option.id)) continue
        if (option.requires && !types.has(option.requires) && !defaults.has(option.requires)) continue
        if (selected.some((picked) => picked.forbids.has(option.id))) continue
        let conflict = false
        for (const target of option.forbids) {
          if (selectedIds.has(target)) {
            conflict = true
            break
          }
        }
        if (conflict) continue

        addVecInto(hiAcc, option.hiVec)
        addVecInto(exactAcc, option.vec)
        selected.push(option)
        selectedIds.add(option.id)
        const childExact = exact && keepsExact(option, types)
        types.add(option.type)
        let addedForbids: string[] | null = null
        if (option.forbids.size > 0) {
          addedForbids = []
          for (const target of option.forbids) {
            if (!forbidden.has(target)) addedForbids.push(target)
            forbidden.add(target)
          }
        }
        visit(
          index + 1,
          hiAcc,
          exactAcc,
          childExact,
          silencer || option.silencer,
        )
        if (addedForbids) {
          for (const target of addedForbids) forbidden.delete(target)
        }
        types.delete(option.type)
        selectedIds.delete(option.id)
        selected.pop()
        subVecInto(hiAcc, option.hiVec)
        subVecInto(exactAcc, option.vec)
      }

      // Leave this slot at its default part.
      visit(index + 1, hiAcc, exactAcc, exact, silencer)
    }

    visit(0, startHi, startExact, branchExact, selectedSilencer)
  }

  // Greedy seed: a valid incumbent before the descent so bound pruning is
  // active from the root of every run.
  {
    const firstComp = components[0]
    const rank = (option: Option): number => {
      switch (firstComp) {
        case 'damage':
          return option.vec.damage
        case 'concealment':
          return option.vec.concealment
        case 'stability':
          return option.vec.recoil
        case 'accuracy':
          return option.vec.spread
        case 'acc+stab':
          return (option.vec.spread + option.vec.recoil) / 2
        case 'min-acc-stab':
          return Math.min(option.vec.spread, option.vec.recoil)
      }
    }
    for (const slot of slots) slot.options.sort((a, b) => rank(b) - rank(a))

    const seedConflict = (option: Option, picks: Option[], pickedIds: Set<string>) =>
      pickedIds.has(option.id) ||
      picks.some((picked) => picked.type === option.type) ||
      picks.some((picked) => picked.forbids.has(option.id)) ||
      [...option.forbids].some((target) => pickedIds.has(target)) ||
      (option.requires !== null &&
        !defaults.has(option.requires) &&
        !picks.some((picked) => picked.type === option.requires))

    const buildSeed = (mandatory: Option | null): void => {
      const picks: Option[] = []
      const pickedIds = new Set<string>()
      const take = (option: Option) => {
        picks.push(option)
        pickedIds.add(option.id)
      }
      if (mandatory) take(mandatory)
      for (const slot of slots) {
        const option = slot.options.find(
          (candidate) => !seedConflict(candidate, picks, pickedIds),
        )
        if (option) take(option)
      }
      if (!picks.length) return
      const mods = sanitizeWeaponMods(
        weaponId,
        picks.map((option) => option.id),
      )
      const stats = computeWeaponStats(weaponId, mods)
      if (stats) consider(mods, stats)
    }

    if (options.requireSilencer && !defaultSilenced) {
      // Seed each decomposition run with its forced silencer.
      for (const { option } of S.silencerOptions) buildSeed(option)
    } else {
      buildSeed(null)
    }
  }

  // ------------------------------------------------------------------
  // Run the search (single free run, or one run per silencer part ordered
  // by their optimistic root bound so the strongest run sets the incumbent
  // first and the rest prune early).
  // ------------------------------------------------------------------
  if (options.requireSilencer && !defaultSilenced) {
    if (S.silencerOptions.length === 0) return best // impossible; best stays null
    const runs = S.silencerOptions.map((entry) => {
      const tables = tablesExcluding(entry.index)
      const hi = addVec(baselineHi, entry.option.hiVec)
      const prevS = activeSuffix
      const prevP = activePareto
      activeSuffix = tables.suffixBest
      activePareto = tables.pareto
      const bound0 = boxBound(components[0], hi, 0)
      activeSuffix = prevS
      activePareto = prevP
      return { entry, tables, bound0 }
    })
    runs.sort((a, b) => b.bound0 - a.bound0)
    for (const run of runs) runSearch(run.entry, run.tables)
  } else {
    runSearch(null)
  }

  return best
}

/** Convenience wrapper over the bundled dataset used by the UI. */
const BUNDLED_DATA: ModsData = { config: WEAPON_MOD_CONFIG, parts: WEAPON_MOD_PARTS }

export function optimizeForWeapon(
  weaponId: string,
  preset: OptimizerPreset,
  options: OptimizerOptions = {},
): OptimizerResult | null {
  return optimizeWeaponMods(weaponId, BUNDLED_DATA, preset, options)
}

export const OPTIMIZER_PRESETS: OptimizerPreset[] = [
  'max-damage',
  'max-concealment',
  'max-stability',
  'max-accuracy',
  'balanced-100',
]
