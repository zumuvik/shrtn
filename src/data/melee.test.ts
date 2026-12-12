import { describe, expect, it } from 'vitest'
import { DEFAULT_MELEE_ID, MELEE_BY_ID, MELEE_WEAPONS } from './melee'
import { normalizeLoadout, sanitizeBuild } from '../lib/build'
import { decodeBuild, encodeBuild } from '../lib/codec'
import { detectionRisk, meleeBreakdown, totalConcealment } from '../lib/stats'
import { EMPTY_BUILD } from '../lib/types'

const iconFiles = new Set(
  Object.keys(import.meta.glob('../../public/assets/melee/*.png', { eager: true })).map(
    (path) => path.split('/').pop(),
  ),
)

/** Drop the melee + weapon bytes to emulate a share link from before melee. */
function withoutMeleeByte(code: string): string {
  const normalized = code.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
  const binary = atob(padded)
  const bytes: number[] = []
  for (let i = 0; i < binary.length; i += 1) bytes.push(binary.charCodeAt(i))
  bytes[0] = 1
  bytes.pop()
  bytes.pop()
  bytes.pop()
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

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
      expect(iconFiles.has(`${weapon.id}.png`), `${weapon.id} icon`).toBe(true)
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
    const code = encodeBuild({ ...EMPTY_BUILD, meleeId: 'cqc' })
    expect(decodeBuild(code)?.meleeId).toBe('cqc')

    const legacy = withoutMeleeByte(code)
    const decoded = decodeBuild(legacy)
    expect(decoded).not.toBeNull()
    expect(decoded?.meleeId).toBe(DEFAULT_MELEE_ID)
  })
})
