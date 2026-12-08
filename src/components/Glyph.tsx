import { cx } from './UI'

export type GlyphName =
  | 'fist'
  | 'bolt'
  | 'flask'
  | 'drop'
  | 'shield'
  | 'mask'
  | 'wing'
  | 'copy'
  | 'crown'
  | 'crosshair'
  | 'key'
  | 'keyhole'
  | 'bag'
  | 'armor'
  | 'jammer'
  | 'turret'
  | 'mine'
  | 'charge'
  | 'grenade'
  | 'flash'
  | 'molotov'
  | 'knife'
  | 'shuriken'
  | 'spade'
  | 'lock'
  | 'firstaid'
  | 'bodybag'
  | 'armorbag'

const strokeProps = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

export function Glyph({
  name,
  className,
  solid = false,
}: {
  name: GlyphName
  className?: string
  solid?: boolean
}) {
  const common = solid ? { fill: 'currentColor' } : strokeProps
  let body: React.ReactNode

  switch (name) {
    case 'fist':
      body = <path {...common} d="M8 11V7.5a1.5 1.5 0 0 1 3 0V11m0-.5V6a1.5 1.5 0 0 1 3 0v5m0-.5V7a1.5 1.5 0 0 1 3 0v6.5c0 3.6-2.2 5.5-5.2 5.5S6.5 17 6.5 14.5V12a1.5 1.5 0 0 1 3 0V13" />
      break
    case 'bolt':
      body = <path {...common} d="M13 2 5 14h5l-1 8 8-12h-5l1-8Z" />
      break
    case 'flask':
      body = <path {...common} d="M9 3h6m-5 0v6.5L5.4 18a2 2 0 0 0 1.8 3h9.6a2 2 0 0 0 1.8-3L14 9.5V3M7.2 15h9.6" />
      break
    case 'drop':
      body = <path {...common} d="M12 3s6 6.2 6 10a6 6 0 0 1-12 0c0-3.8 6-10 6-10Z" />
      break
    case 'shield':
      body = <path {...common} d="M12 3 20 6v6c0 4.6-3.2 7.7-8 9-4.8-1.3-8-4.4-8-9V6l8-3Z" />
      break
    case 'mask':
      body = (
        <>
          <path {...common} d="M4 7c2.5-2 5.2-3 8-3s5.5 1 8 3c.4 4.8-.8 8.6-3.2 11.2C15 20 13.6 21 12 21s-3-1-4.8-2.8C4.8 15.6 3.6 11.8 4 7Z" />
          <path {...common} d="M8 11.5c1.2-1 2.4-1 3.6 0M12.4 11.5c1.2-1 2.4-1 3.6 0M9 16.5c2 1.2 4 1.2 6 0" />
        </>
      )
      break
    case 'wing':
      body = <path {...common} d="M3 17c5-1 7-4 9-9 2 5 4 8 9 9-4 .8-7-.5-9-3-2 2.5-5 3.8-9 3Z" />
      break
    case 'copy':
      body = (
        <>
          <rect {...common} x="8" y="8" width="12" height="12" rx="2" />
          <path {...common} d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
        </>
      )
      break
    case 'crown':
      body = <path {...common} d="m3 8 4 3 5-7 5 7 4-3-2 10H5L3 8Z" />
      break
    case 'crosshair':
      body = (
        <>
          <circle {...common} cx="12" cy="12" r="7" />
          <path {...common} d="M12 2v4m0 12v4M2 12h4m12 0h4" />
        </>
      )
      break
    case 'key':
      body = (
        <>
          <circle {...common} cx="8" cy="8" r="4" />
          <path {...common} d="m11 11 8 8m-3-3 2-2m-5 0 2-2" />
        </>
      )
      break
    case 'keyhole':
      body = (
        <>
          <circle {...common} cx="12" cy="12" r="9" />
          <path {...common} d="M12 8a2 2 0 0 0-1 3.7V17h2v-5.3A2 2 0 0 0 12 8Z" />
        </>
      )
      break
    case 'bag':
      body = (
        <>
          <path {...common} d="M4 8h16l-1.5 12h-13L4 8Z" />
          <path {...common} d="M8 8V6a4 4 0 0 1 8 0v2" />
        </>
      )
      break
    case 'armor':
      body = (
        <>
          <path {...common} d="M5 4h14l1 6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10l1-6Z" />
          <path {...common} d="M9 4v8m6-8v8" />
        </>
      )
      break
    case 'jammer':
      body = (
        <>
          <rect {...common} x="7" y="3" width="10" height="18" rx="2" />
          <path {...common} d="M5 7c-2 3-2 7 0 10m14-10c2 3 2 7 0 10" />
        </>
      )
      break
    case 'turret':
      body = (
        <>
          <path {...common} d="M5 20h14M7 20v-4h10v4M12 16V9" />
          <path {...common} d="M6 9V5h12v4H6Zm6 0v4" />
        </>
      )
      break
    case 'mine':
      body = (
        <>
          <circle {...common} cx="12" cy="12" r="5" />
          <path {...common} d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2" />
        </>
      )
      break
    case 'charge':
      body = (
        <>
          <rect {...common} x="4" y="7" width="16" height="12" rx="2" />
          <path {...common} d="M9 7V5m6 2V5M8 12h3m2 0h3m-5 3h2" />
        </>
      )
      break
    case 'grenade':
      body = (
        <>
          <circle {...common} cx="11" cy="14" r="6" />
          <path {...common} d="M11 8V5h3m-1-2 3 3" />
        </>
      )
      break
    case 'flash':
      body = (
        <>
          <path {...common} d="M12 3v4m0 10v4M3 12h4m10 0h4M5.6 5.6l2.8 2.8m7.2 7.2 2.8 2.8m0-12.8-2.8 2.8M8.4 15.6l-2.8 2.8" />
        </>
      )
      break
    case 'molotov':
      body = (
        <>
          <path {...common} d="M10 3h4v4l4 7a5 5 0 0 1-4.5 7h-3A5 5 0 0 1 6 14l4-7V3Z" />
          <path {...common} d="M9 15c1.4 1 3.6 1 5 0" />
        </>
      )
      break
    case 'knife':
      body = <path {...common} d="m4 20 7-7m0 0 6-9 3 3-9 6m0 0 3 3-2 2-4-1-1-4Z" />
      break
    case 'shuriken':
      body = <path {...common} d="M12 2 14 9l7 3-7 3-2 7-2-7-7-3 7-3 2-7Z" />
      break
    case 'spade':
      body = (
        <path
          fill="currentColor"
          d="M12 2C9 6 4 8.6 4 12.6 4 15.5 6 18 8.8 18c1.2 0 2.4-.4 3.2-1.2-.2 2.4-1 4-2.5 5.2h5c-1.5-1.2-2.3-2.8-2.5-5.2.8.8 2 1.2 3.2 1.2 2.8 0 4.8-2.5 4.8-5.4C20 8.6 15 6 12 2Z"
        />
      )
      break
    case 'lock':
      body = (
        <>
          <path
            fill="currentColor"
            d="M7 10V7a5 5 0 0 1 10 0v3h1.2c.7 0 1.3.6 1.3 1.3v8.4c0 .7-.6 1.3-1.3 1.3H5.8c-.7 0-1.3-.6-1.3-1.3v-8.4c0-.7.6-1.3 1.3-1.3H7Zm2.2 0h5.6V7a2.8 2.8 0 0 0-5.6 0v3Z"
          />
        </>
      )
      break
    case 'firstaid':
      body = (
        <>
          <rect {...common} x="3" y="7" width="18" height="13" rx="2" />
          <path {...common} d="M9 7V5h6v2M12 10v7m-3.5-3.5h7" />
        </>
      )
      break
    case 'bodybag':
      body = (
        <>
          <path {...common} d="M6 5h12l1 14H5L6 5Z" />
          <path {...common} d="M9 5v14m6-14v14M6 10h12" />
        </>
      )
      break
    case 'armorbag':
      body = (
        <>
          <path {...common} d="M4 9h16l-2 11H6L4 9Z" />
          <path {...common} d="M9 9V6h6v3M9 14h6" />
        </>
      )
      break
    default:
      body = null
  }

  return (
    <svg viewBox="0 0 24 24" className={cx('shrink-0', className)} aria-hidden>
      {body}
    </svg>
  )
}

const PERK_GLYPHS: Record<string, GlyphName> = {
  anarchist: 'fist',
  hacker: 'bolt',
  stoic: 'flask',
  leech: 'drop',
  armorer: 'armor',
  sociopath: 'mask',
  rogue: 'wing',
  copycat: 'copy',
  kingpin: 'crown',
  sicario: 'crosshair',
  crook: 'key',
  burglar: 'keyhole',
}

export function perkGlyph(id: string): GlyphName {
  return PERK_GLYPHS[id] ?? 'shield'
}

const ARMOR_GLYPHS: Record<string, GlyphName> = {
  suit: 'mask',
  'ballistic-vest': 'armor',
  lbv: 'armor',
  hbv: 'armor',
  'flak-jacket': 'armor',
  ctv: 'shield',
  ictv: 'shield',
}

export function armorGlyph(id: string): GlyphName {
  return ARMOR_GLYPHS[id] ?? 'armor'
}

const GEAR_GLYPHS: Record<string, GlyphName> = {
  'doctor-bag': 'firstaid',
  'ammo-bag': 'bag',
  fak: 'firstaid',
  ecm: 'jammer',
  'body-bag': 'bodybag',
  'armor-bag': 'armorbag',
  'trip-mine': 'mine',
  sentry: 'turret',
  'shaped-charge': 'charge',
}

export function gearGlyph(id: string): GlyphName {
  return GEAR_GLYPHS[id] ?? 'bag'
}

const THROWABLE_GLYPHS: Record<string, GlyphName> = {
  frag: 'grenade',
  flashbang: 'flash',
  molotov: 'molotov',
  javelin: 'knife',
  'throwing-axe': 'knife',
  shuriken: 'shuriken',
  'ace-of-spades': 'spade',
}

export function throwableGlyph(id: string): GlyphName {
  return THROWABLE_GLYPHS[id] ?? 'grenade'
}
