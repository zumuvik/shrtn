import { describe, expect, it } from 'vitest'
import { THROWABLES } from '../data/perks'

const gadgetCooldowns: Record<string, number> = {
  'pocket-ecm': 100,
  'hip-flask': 10,
  'leech-ampule': 40,
  injector: 30,
  'smoke-bomb': 60,
  'gas-dispenser': 60,
}

describe('throwable cooldowns', () => {
  it('does not fake a charge cooldown on regular throwables', () => {
    const regular = THROWABLES.filter((t) => t.kind === 'throwable' && t.id !== 'snowball')
    expect(regular.length).toBeGreaterThan(0)
    for (const throwable of regular) {
      expect(throwable.cooldown, throwable.id).toBeUndefined()
    }
  })

  it('keeps the Lua base_cooldown of the Snowball', () => {
    expect(THROWABLES.find((t) => t.id === 'snowball')?.cooldown).toBe(2)
  })

  it('distinguishes auto-regeneration from manual pickup', () => {
    const snowball = THROWABLES.find((t) => t.id === 'snowball')
    expect(snowball?.recovery).toBe('regen')

    for (const id of ['shuriken', 'javelin', 'throwing-knife', 'throwing-axe', 'ace-of-spades']) {
      expect(THROWABLES.find((t) => t.id === id)?.recovery, id).toBe('pickup')
    }

    const plain = THROWABLES.filter(
      (t) =>
        t.kind === 'throwable' &&
        t.id !== 'snowball' &&
        !['shuriken', 'javelin', 'throwing-knife', 'throwing-axe', 'ace-of-spades'].includes(t.id),
    )
    for (const throwable of plain) {
      expect(throwable.recovery, throwable.id).toBeUndefined()
    }
    for (const gadget of THROWABLES.filter((t) => t.kind === 'gadget')) {
      expect(gadget.recovery, gadget.id).toBeUndefined()
    }
  })

  it('uses exact Lua base_cooldown values for perk gadgets', () => {
    for (const [id, cooldown] of Object.entries(gadgetCooldowns)) {
      const gadget = THROWABLES.find((t) => t.id === id)
      expect(gadget, id).toBeDefined()
      expect(gadget?.cooldown, id).toBe(cooldown)
    }
  })
})
