import { describe, expect, it } from 'vitest'
import {
  WEAPON_MOD_BOOST_POSITIONS,
  WEAPON_MOD_CANDIDATES,
  WEAPON_MOD_IDS,
  WEAPON_MOD_WEAPON_BOOSTS,
} from '../data/weaponModIndex'
import { WEAPON_MOD_CONFIG } from '../data/weaponMods'
import { sanitizeWeaponMods } from './weaponConcealment'
import {
  OPTIMIZER_PRESETS,
  optimizeForWeapon,
  type OptimizerPreset,
} from './weaponOptimizer'
import { computeWeaponStats } from './weaponStats'

const BOOST_IDS = new Set(WEAPON_MOD_BOOST_POSITIONS.map((position) => WEAPON_MOD_IDS[position]))

const allowedIds = (weaponId: string): Set<string> =>
  new Set((WEAPON_MOD_CANDIDATES[weaponId] ?? []).map((position) => WEAPON_MOD_IDS[position]))

// The mod-heaviest weapons (CAR-4 and AK Rifle) plus a varied sample.
const SAMPLE = ['new_m4', 'ak74', 'judge', 'glock_17', 'desertfox'] as const

describe('optimizeWeaponMods validity invariants', () => {
  for (const weaponId of SAMPLE) {
    for (const preset of OPTIMIZER_PRESETS) {
      it(`${weaponId}/${preset}: result is valid, stable and consistent`, () => {
        const result = optimizeForWeapon(weaponId, preset, { includeBoost: true })
        expect(result).not.toBeNull()
        const { mods, stats } = result!
        // Sanitize must be a no-op on the optimizer output (no forbids violations).
        const resanitized = sanitizeWeaponMods(weaponId, mods)
        expect([...resanitized].sort()).toEqual([...mods].sort())
        // Only parts this weapon can actually mount, plus its skin-granted boosts.
        const allowed = allowedIds(weaponId)
        const legalBoosts = new Set(
          (WEAPON_MOD_WEAPON_BOOSTS[weaponId] ?? []).map((position) => WEAPON_MOD_IDS[position]),
        )
        for (const id of mods) {
          expect(
            allowed.has(id) || legalBoosts.has(id),
            `${weaponId}/${preset}: ${id} is neither a candidate nor a legal boost`,
          ).toBe(true)
        }
        // Reported stats must equal an independent recomputation.
        const recomputed = computeWeaponStats(weaponId, mods)!
        for (const key of ['damage', 'accuracy', 'stability', 'concealment'] as const) {
          expect(recomputed[key]).toBe(stats[key])
        }
      })
    }
  }
})

describe('optimizeWeaponMods preset semantics', () => {
  it('requireSilencer really installs a silencer', () => {
    for (const weaponId of ['ak74', 'new_m4'] as const) {
      const result = optimizeForWeapon(weaponId, 'max-damage', { requireSilencer: true })
      expect(result).not.toBeNull()
      expect(result!.stats.silenced).toBe(true)
    }
  })

  it('max-concealment never goes below the stock concealment', () => {
    for (const weaponId of SAMPLE) {
      const stock = computeWeaponStats(weaponId, [])!
      const result = optimizeForWeapon(weaponId, 'max-concealment', { includeBoost: true })!
      expect(result.stats.concealment).toBeGreaterThanOrEqual(stock.concealment)
    }
  })

  it('max-damage never goes below the stock damage', () => {
    for (const weaponId of SAMPLE) {
      const stock = computeWeaponStats(weaponId, [])!
      if (stock.damage === null) continue
      const result = optimizeForWeapon(weaponId, 'max-damage', { includeBoost: true })!
      expect(result.stats.damage ?? 0).toBeGreaterThanOrEqual(stock.damage)
    }
  })

  it('includeBoost=false leaves boost parts untouched', () => {
    for (const weaponId of SAMPLE) {
      for (const preset of OPTIMIZER_PRESETS) {
        const result = optimizeForWeapon(weaponId, preset, { includeBoost: false })
        if (!result) continue
        for (const id of result.mods) {
          expect(BOOST_IDS.has(id), `${weaponId}/${preset}: ${id}`).toBe(false)
        }
      }
    }
  })

  it('balanced-100 is never beaten by random valid loadouts (ak74)', () => {
    const result = optimizeForWeapon('ak74', 'balanced-100', { includeBoost: true })!
    const target = Math.min(result.stats.accuracy ?? 0, result.stats.stability ?? 0)
    const pool = [...allowedIds('ak74')]
    for (let i = 0; i < 60; i += 1) {
      const random = pool.filter(() => Math.random() < 0.25)
      const stats = computeWeaponStats('ak74', sanitizeWeaponMods('ak74', random))!
      const score = Math.min(stats.accuracy ?? 0, stats.stability ?? 0)
      expect(score, random.join(',')).toBeLessThanOrEqual(target + 1e-9)
    }
  })

  it('balanced-100 maximizes min(acc,stab) then the sum on Gecko 7.62 (galil)', () => {
    const result = optimizeForWeapon('galil', 'balanced-100', { includeBoost: true })!
    const minOf = (s: { accuracy: number | null; stability: number | null }) =>
      Math.min(s.accuracy ?? 0, s.stability ?? 0)
    const sumOf = (s: { accuracy: number | null; stability: number | null }) =>
      (s.accuracy ?? 0) + (s.stability ?? 0)
    const targetMin = minOf(result.stats)
    const targetSum = sumOf(result.stats)
    const pool = [...allowedIds('galil')]
    for (let i = 0; i < 80; i += 1) {
      const random = pool.filter(() => Math.random() < 0.25)
      const stats = computeWeaponStats('galil', sanitizeWeaponMods('galil', random))!
      const score = minOf(stats)
      // Maximin first; only when the minimum ties may the sum exceed ours.
      expect(
        score > targetMin + 1e-9 || (Math.abs(score - targetMin) <= 1e-9 && sumOf(stats) > targetSum + 1e-9),
        `galil random ${random.join(',')}: min ${score} sum ${sumOf(stats)} vs ${targetMin}/${targetSum}`,
      ).toBe(false)
    }
  })
})

describe('per-weapon boost legality (create_bonuses whitelist, not global 12)', () => {
  // Regression: previously every weapon offered the full synthetic boost list,
  // so the optimizer could install tiers a gun never gets in-game. Boosts must
  // follow the `create_bonuses` upgrade-definition whitelist.
  it('a plain rifle gets only its whitelisted bonuses, never all tiers', () => {
    const ak = WEAPON_MOD_WEAPON_BOOSTS['ak74'] ?? []
    expect(ak.length).toBeGreaterThan(0)
    expect(ak.length).toBeLessThan(WEAPON_MOD_BOOST_POSITIONS.length)
    const akIds = new Set(ak.map((p) => WEAPON_MOD_IDS[p]))
    // Concealment has three tiers game-wide; ak74 must not get every one.
    const conc = [...akIds].filter((id) => /concealment/.test(id))
    expect(conc.length).toBeLessThan(3)
  })

  it('shotgun judge only exposes its legal spread/concealment boosts', () => {
    const judge = new Set((WEAPON_MOD_WEAPON_BOOSTS['judge'] ?? []).map((p) => WEAPON_MOD_IDS[p]))
    expect(judge.has('wpn_fps_upg_bonus_damage_p1')).toBe(false)
    expect(judge.has('wpn_fps_upg_bonus_total_ammo_p1')).toBe(false)
  })

  it('config bonus slot equals the per-weapon boost list for every weapon', () => {
    for (const [weaponId, model] of Object.entries(WEAPON_MOD_CONFIG)) {
      const slot = model.slots.find((s) => s.type === 'bonus')
      const expected = (WEAPON_MOD_WEAPON_BOOSTS[weaponId] ?? []).map(
        (position) => WEAPON_MOD_IDS[position],
      )
      expect(slot ? [...slot.mods].sort() : [], weaponId).toEqual([...expected].sort())
    }
  })

  it('optimizer never installs a boost the weapon does not legally have', () => {
    for (const weaponId of ['new_m4', 'ak74', 'judge']) {
      const legalBoosts = new Set(
        (WEAPON_MOD_WEAPON_BOOSTS[weaponId] ?? []).map((position) => WEAPON_MOD_IDS[position]),
      )
      for (const preset of OPTIMIZER_PRESETS) {
        const result = optimizeForWeapon(weaponId, preset, { includeBoost: true })!
        for (const id of result.mods) {
          if (BOOST_IDS.has(id)) {
            expect(legalBoosts.has(id), `${weaponId}/${preset}: illegal boost ${id}`).toBe(true)
          }
        }
      }
    }
  })
})

describe('optimizer performance', () => {
  // Caps are contention-safe ceilings, not idle measurements: warm idle-box
  // floors are ≤35 ms (plain) and ≤126 ms (silencer decomposition). They catch
  // the historical blow-ups (the 20–78 s pre-fix engine) while tolerating SMT/
  // cache pressure when a game or the sibling vitest workers hog the cores —
  // measured at 102 ms CPU best-of-3 for new_m4/max-stability under PAYDAY 2.
  const BUDGET_MS = 130
  const SILENCER_BUDGET_MS = 320
  // The search is deterministic, so the minimum of three runs is its runtime
  // floor. Timing prefers process CPU time: wall-clock budgets go red simply
  // because unrelated apps (or a PAYDAY 2 game at 5 cores) preempt the run,
  // which measures the machine, not the algorithm.
  type CpuUsage = { user: number; system: number }
  const proc = (globalThis as unknown as { process?: { cpuUsage: (prev?: CpuUsage) => CpuUsage } })
    .process
  const cpuUsage = proc?.cpuUsage?.bind(proc)
  const timeBest = (fn: () => void): number => {
    let best = Number.POSITIVE_INFINITY
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const wall0 = performance.now()
      const cpu0 = cpuUsage?.()
      fn()
      const delta = cpu0 ? cpuUsage!(cpu0) : null
      const sample = delta ? (delta.user + delta.system) / 1000 : performance.now() - wall0
      best = Math.min(best, sample)
    }
    return best
  }

  for (const weaponId of ['new_m4', 'ak74'] as const) {
    it(`${weaponId}: every preset finishes under ${BUDGET_MS} ms`, () => {
      // Warm up JIT and the structural cache once.
      optimizeForWeapon(weaponId, 'max-damage', { includeBoost: true })
      for (const preset of OPTIMIZER_PRESETS as OptimizerPreset[]) {
        const result = optimizeForWeapon(weaponId, preset, { includeBoost: true })
        const elapsed = timeBest(() =>
          optimizeForWeapon(weaponId, preset, { includeBoost: true }),
        )
        expect(result).not.toBeNull()
        expect(elapsed, `${weaponId}/${preset} took ${elapsed.toFixed(1)} ms`).toBeLessThan(
          BUDGET_MS,
        )
      }
    })

    it(`${weaponId}: requireSilencer presets finish under ${SILENCER_BUDGET_MS} ms`, () => {
      optimizeForWeapon(weaponId, 'max-damage', {
        includeBoost: true,
        requireSilencer: true,
      })
      for (const preset of OPTIMIZER_PRESETS as OptimizerPreset[]) {
        const result = optimizeForWeapon(weaponId, preset, {
          includeBoost: true,
          requireSilencer: true,
        })
        const elapsed = timeBest(() =>
          optimizeForWeapon(weaponId, preset, {
            includeBoost: true,
            requireSilencer: true,
          }),
        )
        expect(result).not.toBeNull()
        expect(result!.stats.silenced).toBe(true)
        expect(elapsed, `${weaponId}/${preset} took ${elapsed.toFixed(1)} ms`).toBeLessThan(
          SILENCER_BUDGET_MS,
        )
      }
    })
  }
})
