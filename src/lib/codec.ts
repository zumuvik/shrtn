import { ALL_SKILL_IDS } from './build'
import { ARMORS, PERKS, THROWABLES } from '../data/perks'
import { DEFAULT_MELEE_ID, MELEE_WEAPONS } from '../data/melee'
import { clamp, EMPTY_BUILD, type BuildState, type SkillLevel } from './types'

const VERSION = 1

const PERK_INDEX = PERKS.map((p) => p.id)
const ARMOR_INDEX = ARMORS.map((a) => a.id)
// Frozen codec order: never reorder, or previously shared links break.
const EQUIPMENT_INDEX = [
  'doctor-bag',
  'ammo-bag',
  'fak',
  'ecm',
  'body-bag',
  'armor-bag',
  'trip-mine',
  'sentry',
  'sentry-silent',
  'ordnance-bag',
  'spy-camera',
]
const THROWABLE_INDEX = THROWABLES.map((t) => t.id)
// Frozen codec order: never reorder, or previously shared links break.
const MELEE_INDEX = MELEE_WEAPONS.map((w) => w.id)

const toBase64Url = (bytes: number[]): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

const fromBase64Url = (value: string): number[] | null => {
  try {
    const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
    const binary = atob(padded)
    const out: number[] = []
    for (let i = 0; i < binary.length; i += 1) out.push(binary.charCodeAt(i))
    return out
  } catch {
    return null
  }
}

/** Compact, deterministic build code: 2 bits per skill + a small settings tail. */
export function encodeBuild(state: BuildState): string {
  const bytes: number[] = [VERSION]
  let acc = 0
  let bits = 0
  for (const id of ALL_SKILL_IDS) {
    const level = state.skills[id] ?? 0
    acc |= (level & 3) << bits
    bits += 2
    if (bits === 8) {
      bytes.push(acc)
      acc = 0
      bits = 0
    }
  }
  if (bits > 0) bytes.push(acc)

  const perk = Math.max(0, PERK_INDEX.indexOf(state.perk))
  const armor = Math.max(0, ARMOR_INDEX.indexOf(state.armor))
  const equipment = Math.max(0, EQUIPMENT_INDEX.indexOf(state.equipment))
  const equipment2 = state.equipment2 ? Math.max(0, EQUIPMENT_INDEX.indexOf(state.equipment2)) : 255
  const throwable = Math.max(0, THROWABLE_INDEX.indexOf(state.throwable))
  bytes.push(perk, armor, equipment, throwable, clamp(state.detection, 0, 255), clamp(state.hpPercent, 0, 100))
  bytes.push(state.infamy ? 1 : 0)
  bytes.push(clamp(Math.round(state.perkCards ?? 9), 1, 9))
  bytes.push(equipment2)
  bytes.push(Math.max(0, MELEE_INDEX.indexOf(state.meleeId)))
  return toBase64Url(bytes)
}

export function decodeBuild(code: string): BuildState | null {
  if (!code) return null
  const bytes = fromBase64Url(code.trim())
  if (!bytes || bytes.length < 25 || bytes[0] !== VERSION) return null

  const skills: Record<string, SkillLevel> = {}
  let bitPos = 0
  const readLevel = (): SkillLevel => {
    const byteIndex = 1 + (bitPos >> 3)
    const shift = bitPos & 7
    let value = (bytes[byteIndex] ?? 0) >> shift
    if (shift > 6) value |= (bytes[byteIndex + 1] ?? 0) << (8 - shift)
    bitPos += 2
    return (value & 3) as SkillLevel
  }

  for (const id of ALL_SKILL_IDS) {
    const level = readLevel()
    if (level) skills[id] = level
  }

  const tail = 1 + Math.ceil((ALL_SKILL_IDS.length * 2) / 8)
  if (bytes.length < tail + 7) return null
  const perk = PERK_INDEX[bytes[tail]] ?? EMPTY_BUILD.perk
  const armor = ARMOR_INDEX[bytes[tail + 1]] ?? EMPTY_BUILD.armor
  const equipment = EQUIPMENT_INDEX[bytes[tail + 2]] ?? EMPTY_BUILD.equipment
  const equipment2Byte = bytes[tail + 8]
  const equipment2 = equipment2Byte === undefined || equipment2Byte === 255
    ? ''
    : (EQUIPMENT_INDEX[equipment2Byte] ?? '')
  const throwable = THROWABLE_INDEX[bytes[tail + 3]] ?? EMPTY_BUILD.throwable
  const detection = clamp(bytes[tail + 4] || 3, 3, 75)
  const hpPercent = clamp(bytes[tail + 5] ?? 100, 0, 100)
  const infamy = (bytes[tail + 6] & 1) === 1
  // Older codes stop after `infamy`; default them to a full 9/9 deck.
  const perkCards = bytes.length > tail + 7 ? clamp(bytes[tail + 7] || 9, 1, 9) : 9
  // Codes from before the melee field decode to the default weapon.
  const meleeId =
    bytes.length > tail + 9 ? (MELEE_INDEX[bytes[tail + 9]] ?? DEFAULT_MELEE_ID) : DEFAULT_MELEE_ID

  return {
    skills,
    perk,
    armor,
    equipment,
    equipment2,
    throwable,
    meleeId,
    detection,
    hpPercent,
    infamy,
    perkCards,
  }
}

export function readBuildFromHash(): BuildState | null {
  if (typeof window === 'undefined') return null
  const hash = window.location.hash.replace(/^#/, '')
  const params = new URLSearchParams(hash)
  const code = params.get('b')
  return code ? decodeBuild(code) : null
}

const PUBLIC_ORIGIN = 'https://shrtn.xyz'

/** Links opened through an SSH tunnel / local preview must still be shareable. */
export function resolveShareOrigin(href: string, fallback = PUBLIC_ORIGIN): string {
  const url = new URL(href)
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === '127.0.0.1' ||
    host === '::1'
  ) {
    return fallback
  }
  return url.origin
}

export function buildShareUrl(state: BuildState): string {
  const url = new URL(window.location.href)
  return `${resolveShareOrigin(url.href)}${url.pathname}${url.search}#b=${encodeBuild(state)}`
}
