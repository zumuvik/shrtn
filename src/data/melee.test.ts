import { describe, expect, it } from 'vitest'
import { DEFAULT_MELEE_ID, MELEE_BY_ID, MELEE_WEAPONS } from './melee'
import { normalizeLoadout, sanitizeBuild } from '../lib/build'
import { decodeBuild, encodeBuild, encodeLegacy } from '../lib/codec'
import { detectionRisk, meleeBreakdown, totalConcealment } from '../lib/stats'
import { EMPTY_BUILD } from '../lib/types'

const iconFiles = new Set(
  Object.keys(import.meta.glob('../../public/assets/melee/*.webp', { eager: true })).map(
    (path) => path.split('/').pop(),
  ),
)

/** Share links issued before the melee slot existed carried version 1 and stopped early. */

describe('melee dataset', () => {
  it('matches the Kunai (cqc) reference values', () => {
    const kunai = MELEE_BY_ID.cqc
    expect(kunai).toBeDefined()
    expect(kunai.name.ru).toBe('Кунай')
    expect(kunai.name.en).toBe('Kunai Knife')
    expect(kunai.damage).toEqual({ min: 30, max: 80 })
    expect(kunai.knockdown).toEqual({ min: 30, max: 80 })
    expect(kunai.chargeTime).toBe(2)
    expect(kunai.range).toBe(150)
    expect(kunai.concealment).toBe(30)
    expect(kunai.effect).toBe('poison')

    const rows = meleeBreakdown(EMPTY_BUILD, kunai).rows
    const byKey = Object.fromEntries(rows.map((row) => [row.key, row]))
    expect(byKey.damage.total).toEqual({ min: 30, max: 80 })
    expect(byKey.knockdown.total).toEqual({ min: 30, max: 80 })
    expect(byKey.charge.total).toEqual({ min: 2, max: 2 })
    expect(byKey.range.total).toEqual({ min: 150, max: 150 })
    expect(byKey.concealment.total).toEqual({ min: 30, max: 30 })
  })

  it('marks the golden spoon as fire, not poison', () => {
    const spoon = MELEE_BY_ID.spoon_gold
    expect(spoon).toBeDefined()
    expect(spoon.effect).toBe('fire')
    expect(spoon.damage).toEqual({ min: 70, max: 450 })
    expect(spoon.knockdown).toEqual({ min: 70, max: 450 })
  })

  it('has names, finite numbers and real icons for every weapon', () => {
    expect(MELEE_WEAPONS).toHaveLength(100)
    for (const weapon of MELEE_WEAPONS) {
      expect(weapon.name.ru.trim(), `${weapon.id} ru`).not.toBe('')
      expect(weapon.name.en.trim(), `${weapon.id} en`).not.toBe('')
      for (const value of [
        weapon.damage.min,
        weapon.damage.max,
        weapon.knockdown.min,
        weapon.knockdown.max,
        weapon.chargeTime,
        weapon.range,
        weapon.concealment,
      ]) {
        expect(Number.isFinite(value), `${weapon.id} finite`).toBe(true)
      }
      expect(iconFiles.has(`${weapon.id}.webp`), `${weapon.id} icon`).toBe(true)
    }
  })

  it('lowers build concealment and raises detection risk with a low-concealment weapon', () => {
    const heavy = { ...EMPTY_BUILD, armor: 'ctv', meleeId: 'weapon' }
    const light = { ...EMPTY_BUILD, armor: 'ctv', meleeId: 'cs' }
    expect(MELEE_BY_ID.cs.concealment).toBeLessThan(MELEE_BY_ID.weapon.concealment)
    expect(totalConcealment(light)).toBeLessThan(totalConcealment(heavy))
    expect(detectionRisk(light)).toBeGreaterThan(detectionRisk(heavy))
  })
})

describe('melee backwards compatibility', () => {
  it('defaults stale builds to the default melee weapon', () => {
    expect(sanitizeBuild({}).meleeId).toBe(DEFAULT_MELEE_ID)
    expect(normalizeLoadout({ ...EMPTY_BUILD, meleeId: 'not-a-weapon' }).meleeId).toBe(
      DEFAULT_MELEE_ID,
    )
  })

  it('decodes share codes without the melee byte to the default weapon', () => {
    const state = { ...EMPTY_BUILD, meleeId: 'cqc' }
    expect(decodeBuild(encodeBuild(state))?.meleeId).toBe('cqc')

    // v1 predates the melee field, so it must fall back to the default weapon.
    const decoded = decodeBuild(encodeLegacy(state, 1))
    expect(decoded).not.toBeNull()
    expect(decoded?.meleeId).toBe(DEFAULT_MELEE_ID)
  })
})
