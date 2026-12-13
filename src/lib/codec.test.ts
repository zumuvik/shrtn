import { describe, expect, it } from 'vitest'
import { buildShareUrl, decodeBuild, encodeBuild, encodeLegacy } from './codec'
import { ALL_SKILL_IDS } from './build'
import { EMPTY_BUILD, type BuildState } from './types'

const codeBytes = (code: string): number[] => {
  const normalized = code.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
  return Array.from(atob(padded), (c) => c.charCodeAt(0))
}

/** A realistic endgame build: spread points, aces, infamy, a modded rifle. */
const FULL: BuildState = {
  ...EMPTY_BUILD,
  // decodeBuild omits zero-valued skills, so the fixture must not list them.
  skills: Object.fromEntries(ALL_SKILL_IDS.slice(0, 44).map((id, i) => [id, i % 3 === 0 ? 2 : 1])),
  perk: 'hitman',
  perkCards: 7,
  armor: 'ctv',
  equipment: 'doctor-bag',
  equipment2: 'ammo-bag',
  throwable: 'dynamite',
  meleeId: 'kabar',
  primaryId: 'ak74',
  secondaryId: 'p226',
  detection: 12,
  hpPercent: 80,
  infamy: true,
}

describe('codec v4 run-length packing', () => {
  it('round-trips a dense build', () => {
    expect(decodeBuild(encodeBuild(FULL))).toEqual(FULL)
  })

  it('round-trips the empty build', () => {
    expect(decodeBuild(encodeBuild(EMPTY_BUILD))).toEqual(EMPTY_BUILD)
  })

  it('is deterministic', () => {
    expect(encodeBuild(FULL)).toBe(encodeBuild({ ...FULL }))
  })

  it('shrinks sparse skill grids', () => {
    const before = codeBytes(encodeLegacy(EMPTY_BUILD, 3)).length
    const after = codeBytes(encodeBuild(EMPTY_BUILD)).length
    // 90 skills pack into 23 mostly-zero bytes; those runs collapse to a pair.
    expect(after).toBeLessThan(before)
    expect(before - after).toBeGreaterThanOrEqual(20)
    expect(codeBytes(encodeBuild(EMPTY_BUILD))[0]).toBe(4)
  })

  // A dense grid has no zero runs to win and one literal 0xFF (no second
  // equipment) to escape, so the encoder must fall back to the plain v3 stream
  // rather than hand out a longer link.
  it('never emits a link longer than the plain v3 form', () => {
    const dense: BuildState = {
      ...EMPTY_BUILD,
      skills: Object.fromEntries(ALL_SKILL_IDS.map((id) => [id, 2 as const])),
    }
    const plain = codeBytes(encodeLegacy(dense, 3)).length
    const chosen = codeBytes(encodeBuild(dense)).length
    expect(chosen).toBeLessThanOrEqual(plain)
    expect(codeBytes(encodeBuild(dense))[0]).toBe(3)
    expect(decodeBuild(encodeBuild(dense))).toEqual(dense)
  })

  it('survives payloads that contain the 0xFF escape byte', () => {
    // equipment2 uses 255 as its "no second slot" sentinel, so the escape value
    // really does appear in the stream.
    const bare = { ...EMPTY_BUILD, equipment2: '' }
    expect(codeBytes(encodeLegacy(bare, 3))).toContain(255)
    expect(decodeBuild(encodeBuild(bare))).toEqual(bare)
  })

  it('rejects a truncated v4 code instead of guessing a build', () => {
    const code = encodeBuild(FULL)
    expect(decodeBuild(code.slice(0, 6))).toBeNull()
  })

  it('rejects an unknown version byte', () => {
    const bytes = codeBytes(encodeBuild(FULL))
    bytes[0] = 9
    const tampered = btoa(String.fromCharCode(...bytes))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
    expect(decodeBuild(tampered)).toBeNull()
  })
})

describe('codec backwards compatibility', () => {
  for (const version of [1, 2, 3] as const) {
    it(`still decodes a frozen v${version} link`, () => {
      const legacy = encodeLegacy(FULL, version)
      const decoded = decodeBuild(legacy)
      expect(decoded).not.toBeNull()
      // Skills and the settings tail are shared by every version.
      expect(decoded?.skills).toEqual(FULL.skills)
      expect(decoded?.perk).toBe(FULL.perk)
      expect(decoded?.armor).toBe(FULL.armor)
      expect(decoded?.perkCards).toBe(FULL.perkCards)
      expect(decoded?.infamy).toBe(FULL.infamy)
      if (version === 1) {
        expect(decoded?.primaryId).toBe(EMPTY_BUILD.primaryId)
        expect(decoded?.meleeId).toBe(EMPTY_BUILD.meleeId)
      } else {
        expect(decoded?.primaryId).toBe(FULL.primaryId)
        expect(decoded?.meleeId).toBe(FULL.meleeId)
      }
    })
  }

  it('re-encodes an old link into the shorter v4 form without losing state', () => {
    const v3 = encodeLegacy(FULL, 3)
    const migrated = encodeBuild(decodeBuild(v3)!)
    expect(codeBytes(migrated).length).toBeLessThan(codeBytes(v3).length)
    expect(decodeBuild(migrated)).toEqual(decodeBuild(v3))
  })

  it('ignores trailing bytes past the parsed sections', () => {
    const bytes = codeBytes(encodeLegacy(FULL, 3))
    bytes.push(7, 7, 7)
    const extra = btoa(String.fromCharCode(...bytes))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
    expect(decodeBuild(extra)).toEqual(decodeBuild(encodeLegacy(FULL, 3)))
  })
})

describe('buildShareUrl', () => {
  it('points at the hash-encoded build on the public origin', () => {
    // The suite runs in the node environment, so provide the minimum the helper reads.
    const g = globalThis as { window?: unknown }
    const previous = g.window
    g.window = { location: { href: 'http://127.0.0.1:8081/?x=1' } }
    try {
      const url = new URL(buildShareUrl(EMPTY_BUILD))
      expect(url.origin).toBe('https://shrtn.xyz')
      expect(url.searchParams.has('x')).toBe(true)
      const code = url.hash.slice(3)
      expect(url.hash.startsWith('#b=')).toBe(true)
      expect(decodeBuild(code)).toEqual(EMPTY_BUILD)
    } finally {
      g.window = previous
    }
  })
})
