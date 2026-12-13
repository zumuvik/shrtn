import { useEffect, useMemo, useRef, useState } from 'react'
import type { Weapon } from '../data/weapons'
import { WEAPON_MOD_PARTS, WEAPON_MOD_SLOT_NAMES } from '../data/weaponMods'
import { weaponModIconUrl } from '../data/weaponModIcons'
import { getLevel } from '../lib/build'
import { playSfx } from '../lib/sfx'
import { detectionRisk, type Stats } from '../lib/stats'
import { sanitizeWeaponMods } from '../lib/weaponConcealment'
import {
  OPTIMIZER_PRESETS,
  optimizeForWeapon,
  type OptimizerPreset,
} from '../lib/weaponOptimizer'
import {
  computeWeaponStats,
  weaponModMeta,
  weaponSlots,
  weaponStatDelta,
  type WeaponStats,
} from '../lib/weaponStats'
import type { BuildState, Lang } from '../lib/types'
import {
  LOWER_IS_BETTER,
  PRESET_LABELS,
  STAT_ROWS,
  formatDelta,
  formatStat,
} from './weaponRows'
import { cx, otherName, tx } from './UI'

/** Minimal per-slot silhouette for parts without a real icon texture. */
const SLOT_SILHOUETTE: Record<string, string> = {
  barrel: 'M20 58h68v14H20zM66 40h14v18H66z',
  barrel_ext: 'M18 58h72v14H18zM70 34l14 6v24l-14 6z',
  gadget: 'M32 40h44v32H32zM40 72v10h28V72',
  sight: 'M30 62h48v10H30zM46 40h16v22H46z',
  foregrip: 'M46 30h16v34l-8 16-8-16z',
  grip: 'M44 30h20v28l-10 22-10-22z',
  magazine: 'M38 26h30v14H60v34H48V40h-10z',
  stock: 'M20 50h44v20H20zM64 44l16 10v16l-16 10z',
  lower_reciever: 'M22 52h64v16H22z',
  upper_reciever: 'M22 46h64v16H22zM52 34h16v12H52z',
  slide: 'M20 52h68v14H20zM60 40h20v12H60z',
  ammo: 'M42 30h24v50H42zM48 22h12v8H48z',
  custom: 'M30 30h48v48H30z',
  bonus: 'M52 24l8 20h20l-16 12 6 22-18-12-18 12 6-22-16-12h20z',
  bipod: 'M34 34h40v10H34zM44 44l-14 32h8l14-24 14 24h8L64 44z',
  bayonet: 'M26 62h56v10H26zM74 40l14 12-14 12z',
  stock_adapter: 'M30 52h48v12H30z',
  adapter: 'M30 52h48v12H30z',
  rail: 'M22 56h64v8H22z',
  drag_handle: 'M34 46h44l-8 18H42z',
  extra: 'M36 36h36v40H36z',
  vertical_grip: 'M46 34h16v40H46z',
  barrel_lock: 'M38 48h32v16H38z',
  sight_special: 'M28 60h52v10H28zM40 38l12 12 12-12z',
  underbarrel_ammo: 'M30 54h52v14H30z',
}

function ModIcon({ partId, type }: { partId: string | null; type: string }) {
  const url = partId ? weaponModIconUrl(partId) : null
  if (url) {
    return <img className="bm-card-icon" src={url} alt="" loading="lazy" draggable={false} />
  }
  return (
    <svg className="bm-card-icon bm-card-silhouette" viewBox="0 0 108 108" aria-hidden>
      <path d={SLOT_SILHOUETTE[type] ?? SLOT_SILHOUETTE.custom} />
    </svg>
  )
}

/**
 * Real in-game stat gain for a boost card (display units, not raw index
 * shifts): accuracy/stability/damage/concealment deltas come from the same
 * engine the inspector uses; ammo and team XP/$ come from the part data.
 * Measured against the loadout WITHOUT any boost so the label is stable
 * regardless of which tier is currently equipped.
 */
function makeBonusLabel(weaponId: string, installed: readonly string[]) {
  return (modId: string): string | null => {
    const part = WEAPON_MOD_PARTS[modId]
    if (!part) return null
    const custom = (part as { customStats?: Record<string, number | boolean | string> })
      .customStats
    const expMul = typeof custom?.exp_multiplier === 'number' ? custom.exp_multiplier : null
    const moneyMul = typeof custom?.money_multiplier === 'number' ? custom.money_multiplier : null
    if (expMul !== null || moneyMul !== null) {
      const pct = Math.round(((expMul ?? moneyMul ?? 1) - 1) * 100)
      return pct > 0 ? `+${pct}% XP/$` : null
    }
    const stats = part.stats ?? {}
    const signed = (value: number | undefined): string | null => {
      if (typeof value !== 'number' || value === 0) return null
      const text = Number.isInteger(value) ? String(Math.abs(value)) : Math.abs(value).toFixed(1)
      return `${value > 0 ? '+' : '−'}${text}`
    }
    const without = installed.filter((id) => WEAPON_MOD_PARTS[id]?.type !== 'bonus')
    const delta = weaponStatDelta(weaponId, without, modId)
    if (stats.concealment) return signed(delta.concealment)
    if (stats.spread) return signed(delta.accuracy)
    if (stats.recoil) return signed(delta.stability)
    if (stats.damage) return signed(delta.damage)
    if (typeof stats.total_ammo_mod === 'number' && stats.total_ammo_mod !== 0) {
      return `+${stats.total_ammo_mod}%`
    }
    return null
  }
}

// Extracted from `guis/textures/pd2/blackmarket/inv_detection_meter`
// (assets_02_0.crate, 64×64, content in the left half; the right half is a
// mirrored copy via `set_texture_rect(64,0,-64,64)`):
//   blue arc 180°→270° (6h→9h), radii 25–30 (≈5px), rgba(0,169,255,211)
//   red  arc 270°→340° (9h→11:20), radii 20–30 (≈10px), rgba(255,42,0,230)
//   ~20°/side gap before 12h
// `VertexColorTexturedRadial` sweeps the vertex RED channel over 360°, while
// the texture arc starts at 180°; blackmarketgui sets
// Color(0.5 + suspicion·0.5, 1, 1) ⇒ net fill per side = suspicion·180°,
// measured from 6 o'clock upward (verified against in-game screenshots:
// DR 23 → 41°/side blue, DR 69 → blue full + ~34-49°/side crimson). The
// vertex tint only darkens the baked red arc; blue stays constant.
const RING_BLUE = 'rgb(0,169,255)'
const ringRed = (tint: number) => `rgb(${Math.round(255 * tint)},42,0)`

/**
 * Authentic Black Market detection ring: faint full track (the game's
 * background bitmap, alpha 0.2) plus a filled arc growing from 6 o'clock —
 * blue up to 9/3 o'clock, then crimson toward the 12 o'clock gap. Geometry
 * and colors mirror the extracted texture at the in-game 0.75 scale.
 */
export function RiskRing({ risk }: { risk: number }) {
  const value = Math.max(0, Math.min(0.75, risk / 100))
  const sweep = value * 180 // degrees per side, from 6 o'clock upward
  const cx = 32
  const cy = 32
  const point = (deg: number, r: number): string => {
    const a = (deg * Math.PI) / 180
    return `${(cx + r * Math.sin(a)).toFixed(2)} ${(cy - r * Math.cos(a)).toFixed(2)}`
  }
  const arc = (from: number, to: number, r: number): string =>
    `M ${point(from, r)} A ${r} ${r} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${to > from ? 1 : 0} ${point(to, r)}`
  const blueR = 27.5
  const redR = 25.5
  const blueSpan = Math.min(sweep, 90)
  const redSpan = Math.max(0, Math.min(sweep - 90, 70))
  const layer = (bSpan: number, rSpan: number, redStroke: string) => (
    <>
      {bSpan > 0.2 && (
        <>
          <path d={arc(180, 180 + bSpan, blueR)} fill="none" strokeWidth="5" stroke={RING_BLUE} />
          <path d={arc(180, 180 - bSpan, blueR)} fill="none" strokeWidth="5" stroke={RING_BLUE} />
        </>
      )}
      {rSpan > 0.2 && (
        <>
          <path d={arc(270, 270 + rSpan, redR)} fill="none" strokeWidth="10" stroke={redStroke} />
          <path d={arc(90, 90 - rSpan, redR)} fill="none" strokeWidth="10" stroke={redStroke} />
        </>
      )}
    </>
  )
  return (
    <svg className="bm-ring" viewBox="0 0 64 64" role="img" aria-label={`risk ${risk}`}>
      <g opacity={0.2}>{layer(90, 70, ringRed(1))}</g>
      <g opacity={0.86}>{layer(blueSpan, redSpan, ringRed(0.5 + value * 0.5))}</g>
      <text className="bm-ring-value" x={cx} y={cy + 0.5} textAnchor="middle" dominantBaseline="central">
        {risk}
      </text>
    </svg>
  )
}

interface Props {
  weapon: Weapon
  /** Which loadout slot this weapon sits in (for the live risk preview). */
  slotKey: 'primary' | 'secondary'
  installed: string[]
  state: BuildState
  lang: Lang
  stats: Stats
  onApply: (mods: string[]) => void
  onClose: () => void
}

export default function WeaponCustomizeView({
  weapon,
  slotKey,
  installed,
  state,
  lang,
  stats,
  onApply,
  onClose,
}: Props) {
  const slots = useMemo(() => weaponSlots(weapon.id), [weapon.id])
  const [pickedType, setPickedType] = useState<string>(() => slots[0]?.type ?? '')
  const [hoveredMod, setHoveredMod] = useState<string | null>(null)
  const [requireSilencer, setRequireSilencer] = useState(false)
  const [includeBoost, setIncludeBoost] = useState(false)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const tabsRef = useRef<HTMLDivElement | null>(null)
  const [tabsClipped, setTabsClipped] = useState({ left: false, right: false })

  // Freeze the page behind the overlay while it is mounted (restored on
  // unmount, whatever the previous value was).
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  const refreshTabsArrows = () => {
    const el = tabsRef.current
    if (!el) return
    setTabsClipped({
      left: el.scrollLeft > 2,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2,
    })
  }
  // Callback ref instead of an effect: measures the strip right after mount
  // (rAF, once layout is known) without the set-state-in-effect pattern.
  const attachTabs = (el: HTMLDivElement | null) => {
    tabsRef.current = el
    if (el) {
      el.addEventListener('scroll', refreshTabsArrows, { passive: true })
      requestAnimationFrame(refreshTabsArrows)
    }
  }

  // Wheel over the slot-tab strip scrolls it horizontally (PD2-style), never
  // the page behind. Native listener because React attaches wheel passively.
  useEffect(() => {
    const el = tabsRef.current
    if (!el) return
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY === 0 || el.scrollWidth <= el.clientWidth) return
      event.preventDefault()
      // Firefox reports line (1) and page (2) delta modes.
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? el.clientWidth : 1
      el.scrollLeft += event.deltaY * unit
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [slots])

  // The parent remounts this view via key={weapon.id}; a picked type that is
  // gone from the slots simply falls back to the first one on render instead
  // of being reset from an effect.
  const activeType = slots.some((entry) => entry.type === pickedType)
    ? pickedType
    : (slots[0]?.type ?? '')

  // Keep the active tab fully visible (click on a tab or an equipped chip).
  useEffect(() => {
    const el = tabsRef.current?.querySelector<HTMLElement>(`[data-slot="${activeType}"]`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
  }, [activeType])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        playSfx('hover')
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    dialogRef.current?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const modStats = useMemo(
    () => computeWeaponStats(weapon.id, installed),
    [weapon.id, installed],
  )
  const bonusLabel = makeBonusLabel(weapon.id, installed)
  const stockStats = useMemo(() => computeWeaponStats(weapon.id, []), [weapon.id])
  const opticalIllusions = getLevel(state, 'optical-illusions') === 2
  const activeSlot = slots.find((entry) => entry.type === activeType) ?? null
  const activeMods = activeSlot?.mods ?? []
  const slotName = (type: string) => WEAPON_MOD_SLOT_NAMES[type]?.[lang] ?? type

  const equippedOfType = useMemo(
    () => installed.filter((id) => WEAPON_MOD_PARTS[id]?.type === activeType),
    [installed, activeType],
  )
  const currentMod = equippedOfType[0] ?? null

  const silencerAvailable = useMemo(() => {
    if (modStats?.silenced) return true
    return slots.some((entry) =>
      entry.mods.some((id) => WEAPON_MOD_PARTS[id]?.perks?.includes('silencer')),
    )
  }, [modStats, slots])

  // Contribution of the part currently chosen in the active slot.
  const chosenDelta = useMemo(() => {
    if (!currentMod) return null
    const without = installed.filter(
      (id) => WEAPON_MOD_PARTS[id]?.type !== activeType,
    )
    return weaponStatDelta(weapon.id, without, currentMod)
  }, [weapon.id, installed, currentMod, activeType])

  // Live swap preview for the hovered card (add, replace or removal hint).
  const compareDelta = useMemo(() => {
    if (!hoveredMod) return null
    if (installed.includes(hoveredMod)) {
      const without = sanitizeWeaponMods(
        weapon.id,
        installed.filter((id) => id !== hoveredMod),
      )
      const delta = weaponStatDelta(weapon.id, without, hoveredMod)
      return Object.fromEntries(
        Object.entries(delta).map(([key, value]) => [key, -value]),
      ) as typeof delta
    }
    return weaponStatDelta(weapon.id, installed, hoveredMod)
  }, [weapon.id, installed, hoveredMod])

  // Which installed parts the hovered mod would strip via forbids/depends_on.
  const conflictNames = useMemo(() => {
    if (!hoveredMod || installed.includes(hoveredMod)) return []
    const next = sanitizeWeaponMods(weapon.id, [...installed, hoveredMod])
    const hoveredType = WEAPON_MOD_PARTS[hoveredMod]?.type
    return installed
      .filter((id) => !next.includes(id) && WEAPON_MOD_PARTS[id]?.type !== hoveredType)
      .map((id) => weaponModMeta(id).name[lang])
  }, [weapon.id, installed, hoveredMod, lang])

  const inspectMod = hoveredMod ?? currentMod
  const inspectMeta = inspectMod ? weaponModMeta(inspectMod) : null

  // What the blueprint would be if the hovered card were clicked: drives the
  // comparison column and the live Detection Risk preview.
  const previewMods = useMemo(() => {
    if (!hoveredMod) return null
    if (installed.includes(hoveredMod)) {
      return sanitizeWeaponMods(
        weapon.id,
        installed.filter((id) => id !== hoveredMod),
      )
    }
    return sanitizeWeaponMods(weapon.id, [...installed, hoveredMod])
  }, [weapon.id, installed, hoveredMod])
  const displayedRisk = useMemo(() => {
    if (!previewMods) return stats.detection
    return detectionRisk({
      ...state,
      weaponMods: { ...state.weaponMods, [slotKey]: previewMods },
    })
  }, [previewMods, state, slotKey, stats.detection])

  const applyMods = (mods: string[]) => onApply(mods)

  const toggleMod = (modId: string) => {
    playSfx('equip')
    // In-game behaviour: clicking the equipped card unequips it (slot returns
    // to the blueprint default), clicking another one replaces the slot.
    const next = installed.includes(modId)
      ? sanitizeWeaponMods(weapon.id, installed.filter((id) => id !== modId))
      : sanitizeWeaponMods(weapon.id, [...installed, modId])
    applyMods(next)
  }

  const runPreset = (preset: OptimizerPreset) => {
    playSfx('equip')
    const result = optimizeForWeapon(weapon.id, preset, {
      requireSilencer: requireSilencer && silencerAvailable,
      includeBoost,
      opticalIllusions,
    })
    if (result) applyMods(result.mods)
  }

  const resetMods = () => {
    playSfx('hover')
    applyMods([])
    setHoveredMod(null)
  }

  return (
    <div
      className="bm-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={tx(lang, 'Модификация оружия', 'Weapon customization')}
      tabIndex={-1}
      ref={dialogRef}
    >
      <div className="bm-frame">
        <div className="bm-left">
          <div className="bm-head">
            <div className="bm-title-block">
              <h2 className="bm-title">
                {tx(lang, 'МОДИФИКАЦИЯ', 'MODIFYING')}:{' '}
                <span className="bm-title-weapon">
                  {lang === 'ru' ? weapon.name.ru : weapon.name.en}
                </span>
                {modStats?.silenced && (
                  <svg
                    className="bm-silencer"
                    viewBox="0 0 24 24"
                    role="img"
                    aria-label={tx(lang, 'Глушитель установлен', 'Silencer equipped')}
                  >
                    <title>{tx(lang, 'Глушитель установлен', 'Silenced')}</title>
                    <rect x="3" y="9" width="14" height="6" rx="2" />
                    <rect x="17" y="10.5" width="5" height="3" rx="1" />
                  </svg>
                )}
              </h2>
              <span className="bm-subtitle">
                {tx(lang, 'Чёрный рынок · обвесы', 'Black market · modifications')}
              </span>
            </div>

            <div className="bm-optimizer">
              <div className="bm-presets" role="group" aria-label={tx(lang, 'Авто-подбор', 'Auto-select')}>
                {OPTIMIZER_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className="bm-preset"
                    onClick={() => runPreset(preset)}
                  >
                    {tx(lang, PRESET_LABELS[preset].ru, PRESET_LABELS[preset].en)}
                  </button>
                ))}
                <button
                  type="button"
                  className="bm-preset is-reset"
                  onClick={resetMods}
                  disabled={!installed.length}
                >
                  {tx(lang, 'Сбросить обвесы', 'Reset mods')}
                </button>
              </div>
              <div className="bm-toggles">
                <label
                  className={cx('infamy-toggle', 'bm-toggle', !silencerAvailable && 'is-disabled')}
                  title={
                    silencerAvailable
                      ? undefined
                      : tx(lang, 'У этого оружия нет глушителя', 'This weapon has no silencer option')
                  }
                >
                  <input
                    type="checkbox"
                    checked={requireSilencer && silencerAvailable}
                    disabled={!silencerAvailable}
                    onChange={(e) => {
                      playSfx('hover')
                      setRequireSilencer(e.target.checked)
                    }}
                  />
                  <span className="infamy-box" aria-hidden />
                  <span>{tx(lang, 'С глушителем', 'Silenced')}</span>
                </label>
                <label className="infamy-toggle bm-toggle">
                  <input
                    type="checkbox"
                    checked={includeBoost}
                    onChange={(e) => {
                      playSfx('hover')
                      setIncludeBoost(e.target.checked)
                    }}
                  />
                  <span className="infamy-box" aria-hidden />
                  <span>{tx(lang, 'Усиление', 'Boost')}</span>
                </label>
                {opticalIllusions && (
                  <span className="bm-oi">
                    {tx(lang, 'Optical Illusions учтён', 'Optical Illusions applied')}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="bm-stage">
            <img className="bm-weapon-art" src={weapon.image} alt="" draggable={false} />
            <div className="bm-equipped" aria-label={tx(lang, 'Надетые обвесы', 'Equipped mods')}>
              {installed.length === 0 ? (
                <span className="bm-equipped-empty">
                  {tx(lang, 'Обвесы не установлены', 'No modifications equipped')}
                </span>
              ) : (
                installed.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="bm-equipped-chip"
                    onClick={() => {
                      const type = WEAPON_MOD_PARTS[id]?.type ?? activeType
                      if (slots.some((entry) => entry.type === type)) setPickedType(type)
                      toggleMod(id)
                    }}
                    onMouseEnter={() => setHoveredMod(id)}
                    onMouseLeave={() => setHoveredMod(null)}
                    title={`${slotName(WEAPON_MOD_PARTS[id]?.type ?? '')} · ${weaponModMeta(id).name[lang]}`}
                  >
                    <ModIcon partId={id} type={WEAPON_MOD_PARTS[id]?.type ?? ''} />
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="bm-picker">
            <div className="bm-tabs-wrap">
              <button
                type="button"
                className={cx('bm-tabs-arrow', 'is-left', !tabsClipped.left && 'is-hidden')}
                aria-label={tx(lang, 'Прокрутить слоты влево', 'Scroll slots left')}
                tabIndex={tabsClipped.left ? 0 : -1}
                onClick={() => tabsRef.current?.scrollBy({ left: -240, behavior: 'smooth' })}
                aria-hidden={!tabsClipped.left}
              >
                ‹
              </button>
              <div className="bm-tabs" role="tablist" aria-label={tx(lang, 'Слоты обвесов', 'Mod slots')} ref={attachTabs}>
                {slots.map((entry) => (
                  <button
                    key={entry.type}
                    type="button"
                    role="tab"
                    data-slot={entry.type}
                    aria-selected={entry.type === activeType}
                    className={cx('bm-tab', entry.type === activeType && 'is-active')}
                    onClick={() => {
                      playSfx('tab')
                      setPickedType(entry.type)
                      setHoveredMod(null)
                    }}
                  >
                    {slotName(entry.type).toUpperCase()}
                    {installed.some((id) => WEAPON_MOD_PARTS[id]?.type === entry.type) && (
                      <span className="bm-tab-dot" aria-hidden />
                    )}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className={cx('bm-tabs-arrow', 'is-right', !tabsClipped.right && 'is-hidden')}
                aria-label={tx(lang, 'Прокрутить слоты вправо', 'Scroll slots right')}
                tabIndex={tabsClipped.right ? 0 : -1}
                onClick={() => tabsRef.current?.scrollBy({ left: 240, behavior: 'smooth' })}
                aria-hidden={!tabsClipped.right}
              >
                ›
              </button>
            </div>

            <div className="bm-cards">
              {activeMods.length === 0 && (
                <span className="bm-cards-empty">
                  {tx(lang, 'Нет доступных обвесов', 'No modifications available')}
                </span>
              )}
              {activeMods.map((modId) => {
                const meta = weaponModMeta(modId)
                const active = installed.includes(modId)
                return (
                  <button
                    key={modId}
                    type="button"
                    className={cx('bm-card', active && 'is-active')}
                    onClick={() => toggleMod(modId)}
                    onMouseEnter={() => {
                      playSfx('hover')
                      setHoveredMod(modId)
                    }}
                    onMouseLeave={() => setHoveredMod(null)}
                    onFocus={() => setHoveredMod(modId)}
                    onBlur={() => setHoveredMod(null)}
                    aria-pressed={active}
                    title={
                      active
                        ? `${meta.name[lang]} · ${tx(lang, 'клик — снять', 'click to unequip')}`
                        : [meta.name.en, otherName(lang, meta.name.ru, meta.name.en)]
                            .filter(Boolean)
                            .join(' / ')
                    }
                  >
                    <span className="bm-card-art">
                      <ModIcon partId={modId} type={meta.type ?? activeType} />
                    </span>
                    <span className="bm-card-name">
                      {meta.name[lang]}
                      {meta.type === 'bonus' && bonusLabel(modId) && (
                        <b className="bm-card-bonus">{bonusLabel(modId)}</b>
                      )}
                    </span>
                    {active ? (
                      <span className="bm-card-state">{tx(lang, 'ВЫБРАНО', 'EQUIPPED')}</span>
                    ) : meta.legacy ? (
                      <span
                        className="armor-status is-locked bm-card-badge"
                        title={tx(lang, 'Снято с продажи', 'Delisted DLC')}
                      >
                        LEGACY
                      </span>
                    ) : meta.dlc && !meta.free ? (
                      <span className="armor-status is-available bm-card-badge">DLC</span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <aside className="bm-inspector">
          <div className="bm-insp-head">
            <span className="bm-insp-kicker">
              {inspectMod ? slotName(WEAPON_MOD_PARTS[inspectMod]?.type ?? activeType) : tx(lang, 'Статистика', 'Statistics')}
            </span>
            <h3 className="bm-insp-title">
              {inspectMeta
                ? inspectMeta.name[lang]
                : lang === 'ru'
                  ? weapon.name.ru
                  : weapon.name.en}
            </h3>
            {inspectMeta && (
              <span className="bm-insp-tags">
                {installed.includes(inspectMod ?? '') ? (
                  <span className="armor-status is-selected">
                    {tx(lang, 'Выбрано', 'Equipped')}
                  </span>
                ) : null}
                {inspectMeta.legacy ? (
                  <span className="armor-status is-locked">LEGACY</span>
                ) : inspectMeta.dlc && !inspectMeta.free ? (
                  <span className="armor-status is-available">DLC</span>
                ) : (
                  <span className="armor-status is-available">
                    {inspectMeta.free ? tx(lang, 'Бесплатно', 'Free') : tx(lang, 'Куплено', 'Owned')}
                  </span>
                )}
              </span>
            )}
            {conflictNames.length > 0 && (
              <p className="bm-conflict">
                {tx(lang, 'Конфликт forbids — будут сняты:', 'forbids conflict — will be removed:')}{' '}
                {conflictNames.join(', ')}
              </p>
            )}
          </div>

          <div className="bm-stats" role="table" aria-label={tx(lang, 'Характеристики', 'Statistics')}>
            <div className="bm-stat-head" role="row">
              <span role="columnheader" />
              <span role="columnheader">{tx(lang, 'Всего', 'Total')}</span>
              <span role="columnheader">{tx(lang, 'Выбрано', 'Equipped')}</span>
              <span role="columnheader">{tx(lang, 'Сравнение', 'Comparison')}</span>
            </div>
            {STAT_ROWS.map((row) => {
              const total = modStats
                ? (modStats as unknown as Partial<Record<keyof Weapon['stats'], number | null>>)[
                    row.key
                  ] ?? null
                : null
              const stock = stockStats
                ? (stockStats as unknown as Partial<Record<keyof Weapon['stats'], number | null>>)[
                    row.key
                  ] ?? null
                : null
              const drift =
                total !== null && stock !== null ? total - stock : 0
              const driftBetter = LOWER_IS_BETTER.has(row.key) ? drift < 0 : drift > 0
              const chosen = chosenDelta?.[row.key as keyof WeaponStats] ?? null
              const compare = compareDelta?.[row.key as keyof WeaponStats] ?? null
              return (
                <div className="bm-stat-row" role="row" key={row.key}>
                  <span className="bm-stat-label" role="cell">
                    {tx(lang, row.ru, row.en)}
                  </span>
                  <span
                    className={cx(
                      'bm-stat-total',
                      drift === 0 ? 'is-zero' : driftBetter ? 'is-pos' : 'is-neg',
                    )}
                    role="cell"
                  >
                    {formatStat(total, row, lang)}
                  </span>
                  <span
                    className={cx(
                      'bm-stat-chosen',
                      chosen === null || chosen === 0
                        ? 'is-zero'
                        : (LOWER_IS_BETTER.has(row.key) ? chosen < 0 : chosen > 0)
                          ? 'is-pos'
                          : 'is-neg',
                    )}
                    role="cell"
                  >
                    {chosen === null || chosen === 0 ? '—' : formatDelta(chosen, row, lang)}
                  </span>
                  <span
                    className={cx(
                      'bm-stat-compare',
                      compare === null || compare === 0
                        ? 'is-zero'
                        : (LOWER_IS_BETTER.has(row.key) ? compare < 0 : compare > 0)
                          ? 'is-pos'
                          : 'is-neg',
                    )}
                    role="cell"
                  >
                    {compare === null || compare === 0 ? '—' : formatDelta(compare, row, lang)}
                  </span>
                </div>
              )
            })}
          </div>

          <div className="bm-risk">
            <RiskRing risk={displayedRisk} />
            <div className="bm-risk-side">
              <span className="bm-risk-label">
                {tx(lang, 'РИСК ОБНАРУЖЕНИЯ', 'DETECTION RISK')}
              </span>
              {previewMods !== null && displayedRisk !== stats.detection && (
                <span className="bm-risk-preview">
                  {stats.detection} → {displayedRisk}
                </span>
              )}
            </div>
          </div>

          <button type="button" className="bm-back" onClick={onClose}>
            {tx(lang, 'НАЗАД', 'BACK')} <span className="bm-back-key">[ESC]</span>
          </button>
        </aside>
      </div>
    </div>
  )
}
