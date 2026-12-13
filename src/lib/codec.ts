import { ALL_SKILL_IDS } from './build'
import { ARMORS, PERKS, THROWABLES } from '../data/perks'
import { DEFAULT_MELEE_ID, MELEE_WEAPONS } from '../data/melee'
import {
  DEFAULT_PRIMARY_ID,
  DEFAULT_SECONDARY_ID,
  PRIMARY_WEAPON_IDS,
  SECONDARY_WEAPON_IDS,
} from '../data/weaponIndex'
import { WEAPON_MOD_IDS } from '../data/weaponModIndex'
import { modPosition, sanitizeWeaponMods } from './weaponConcealment'
import { clamp, EMPTY_BUILD, type BuildState, type SkillLevel } from './types'

// v3 appended installed weapon mods as positions in the frozen WEAPON_MOD_IDS
// list; the section is omitted entirely for default blueprints. v2 appended the
// primary/secondary weapon indices. v1 codes (no weapons) are still decoded and
// fall back to the default loadout. v4 keeps the v3 byte layout but stores it
// zero-run-length-encoded, which is much shorter for sparse skill grids.
// Frozen: never reorder an index list or change the v1-v3 payloads, or links
// people already shared stop opening.
const VERSION = 4
const SUPPORTED_VERSIONS = new Set([1, 2, 3, 4])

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
// Frozen codec order: never reorder, or previously shared links break.
const PRIMARY_INDEX = PRIMARY_WEAPON_IDS
const SECONDARY_INDEX = SECONDARY_WEAPON_IDS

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

/**
 * Zero-run-length codec for the v4 payload.
 *
 * `0xFF, n` (n < 0xFF) means "n + 1 zero bytes"; `0xFF, 0xFF` is a literal 0xFF.
 * Every other byte, including a lone 0x00, is copied through, so a payload with
 * no runs of four or more zeros never grows. Sparse skill grids are the common
 * case and shrink a lot.
 */
const RLE_ESC = 0xff
// A run of 255 encodes as 0xFF,0xFE; 0xFF,0xFF is reserved for a literal 0xFF.
const RLE_MAX_RUN = 255
const RLE_MIN_RUN = 4

function rleEncode(bytes: number[]): number[] {
  const out: number[] = []
  let i = 0
  while (i < bytes.length) {
    if (bytes[i] === 0) {
      let run = 0
      while (i + run < bytes.length && bytes[i + run] === 0 && run < RLE_MAX_RUN) run += 1
      if (run >= RLE_MIN_RUN) {
        out.push(RLE_ESC, run - 1)
        i += run
        continue
      }
      for (let k = 0; k < run; k += 1) out.push(0)
      i += run
      continue
    }
    if (bytes[i] === RLE_ESC) out.push(RLE_ESC, RLE_ESC)
    else out.push(bytes[i])
    i += 1
  }
  return out
}

function rleDecode(bytes: number[]): number[] | null {
  const out: number[] = []
  let i = 0
  while (i < bytes.length) {
    const b = bytes[i]
    i += 1
    if (b !== RLE_ESC) {
      out.push(b)
      continue
    }
    const n = bytes[i]
    if (n === undefined) return null
    i += 1
    if (n === RLE_ESC) out.push(RLE_ESC)
    else for (let k = 0; k <= n; k += 1) out.push(0)
  }
  return out
}

/** Compact, deterministic build code: 2 bits per skill + a small settings tail. */
export function encodeBuild(state: BuildState): string {
  const bytes = encodeV3Bytes(state)
  const packed = toBase64Url([VERSION, ...rleEncode(bytes.slice(1))])
  // A payload of scattered non-zero bytes costs one extra char per literal 0xFF,
  // so keep the plain v3 stream whenever packing would not actually help. Both
  // shapes decode forever, and links already in the wild are untouched.
  const plain = toBase64Url(bytes)
  return packed.length < plain.length ? packed : plain
}

/**
 * Frozen legacy encoders, exported so the compatibility tests can mint
 * byte-accurate old links instead of guessing at a layout. A v1 code stops after
 * the second equipment byte (no melee, no weapon slots), v2 adds the melee and
 * weapon slots but no mod section, v3 is the full stream. v4 — what encodeBuild
 * ships — is that same v3 stream run through the zero-run codec, so every older
 * shape must keep decoding unchanged forever.
 */
export function encodeLegacy(state: BuildState, version: 1 | 2 | 3): string {
  const bytes = encodeV3Bytes(state)
  const tail = 1 + Math.ceil((ALL_SKILL_IDS.length * 2) / 8)
  const end = version === 1 ? tail + 9 : version === 2 ? tail + 12 : bytes.length
  return toBase64Url([version, ...bytes.slice(1, end)])
}

/** The frozen v3 byte stream: version byte, packed skills, settings tail, mods. */
function encodeV3Bytes(state: BuildState): number[] {
  const bytes: number[] = [3]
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
  bytes.push(Math.max(0, PRIMARY_INDEX.indexOf(state.primaryId)))
  bytes.push(Math.max(0, SECONDARY_INDEX.indexOf(state.secondaryId)))

  const modSections: number[][] = []
  let hasMods = false
  for (const slot of ['primary', 'secondary'] as const) {
    const weaponId = slot === 'primary' ? state.primaryId : state.secondaryId
    const positions: number[] = []
    for (const id of sanitizeWeaponMods(weaponId, state.weaponMods?.[slot])) {
      const position = modPosition(id)
      if (position !== undefined && position < 65536) positions.push(position)
    }
    if (positions.length) hasMods = true
    modSections.push(positions)
  }
  if (hasMods) {
    for (const positions of modSections) {
      bytes.push(clamp(positions.length, 0, 255))
      for (const position of positions.slice(0, 255)) {
        bytes.push((position >> 8) & 0xff, position & 0xff)
      }
    }
  }
  return bytes
}

export function decodeBuild(code: string): BuildState | null {
  if (!code) return null
  let bytes = fromBase64Url(code.trim())
  if (!bytes || bytes.length < 4 || !SUPPORTED_VERSIONS.has(bytes[0])) return null
  const version = bytes[0]
  // v4 only changes how the v3 stream is packed, not what it contains: unpack it
  // and fall through to the shared v1-v3 parser.
  if (version === 4) {
    const payload = rleDecode(bytes.slice(1))
    if (!payload || payload.length < 3) return null
    bytes = [3, ...payload]
  }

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
  // v1 codes predate the weapon slots: default both to the stock loadout.
  const primaryId =
    version >= 2 && bytes.length > tail + 10
      ? (PRIMARY_INDEX[bytes[tail + 10]] ?? DEFAULT_PRIMARY_ID)
      : DEFAULT_PRIMARY_ID
  const secondaryId =
    version >= 2 && bytes.length > tail + 11
      ? (SECONDARY_INDEX[bytes[tail + 11]] ?? DEFAULT_SECONDARY_ID)
      : DEFAULT_SECONDARY_ID

  // v3 appends a mods section only when at least one slot deviates from the
  // default blueprint: [pCount][positions...][sCount][positions...], positions
  // are 2-byte big-endian indices into the frozen WEAPON_MOD_IDS list.
  const weaponMods: Partial<Record<'primary' | 'secondary', string[]>> = {}
  if (version >= 3 && bytes.length > tail + 12) {
    let offset = tail + 12
    for (const slot of ['primary', 'secondary'] as const) {
      const count = bytes[offset]
      offset += 1
      if (count === undefined) break
      const ids: string[] = []
      for (let i = 0; i < count; i += 1) {
        const hi = bytes[offset]
        const lo = bytes[offset + 1]
        if (hi === undefined || lo === undefined) break
        offset += 2
        const id = WEAPON_MOD_IDS[(hi << 8) | lo]
        if (id !== undefined) ids.push(id)
      }
      const weaponId = slot === 'primary' ? primaryId : secondaryId
      const clean = sanitizeWeaponMods(weaponId, ids)
      if (clean.length) weaponMods[slot] = clean
    }
  }

  return {
    skills,
    perk,
    armor,
    equipment,
    equipment2,
    throwable,
    meleeId,
    primaryId,
    secondaryId,
    detection,
    hpPercent,
    infamy,
    perkCards,
    ...(Object.keys(weaponMods).length ? { weaponMods } : {}),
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
