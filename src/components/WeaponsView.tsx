import { useEffect, useMemo, useRef, useState } from 'react'
import {
  WEAPON_BY_ID,
  WEAPON_CATEGORIES,
  WEAPONS_BY_SLOT,
  type Weapon,
} from '../data/weapons'
import { DEFAULT_PRIMARY_ID, DEFAULT_SECONDARY_ID } from '../data/weaponIndex'
import { WEAPON_MOD_PARTS } from '../data/weaponMods'
import { getLevel } from '../lib/build'
import { playSfx } from '../lib/sfx'
import { totalConcealment, weaponPairConcealment, type Stats } from '../lib/stats'
import { weaponSilencer } from '../lib/weaponConcealment'
import {
  OPTIMIZER_PRESETS,
  optimizeForWeapon,
  type OptimizerPreset,
} from '../lib/weaponOptimizer'
import { computeWeaponStats, weaponSlots } from '../lib/weaponStats'
import { useHoverIntent } from '../lib/useInspector'
import type { BuildState, Lang } from '../lib/types'
import WeaponCustomizeView from './WeaponCustomizeView'
import {
  LOWER_IS_BETTER,
  PRESET_LABELS,
  STAT_ROWS,
  formatDelta,
  formatStat,
} from './weaponRows'
import { StatsSummary } from './SkillTreeView'
import { cx, otherName, tx } from './UI'

type Slot = 'primary' | 'secondary'

const SLOT_ID: Record<Slot, 'primaryId' | 'secondaryId'> = {
  primary: 'primaryId',
  secondary: 'secondaryId',
}

const NO_MODS: string[] = []

/** Long localized type prefixes that eat the card width on RU. */
const NAME_PREFIXES: Record<Lang, string[]> = {
  ru: [
    'Парные пистолеты',
    'Парные револьверы',
    'Парные дробовики',
    'Штурмовая винтовка',
    'Снайперская винтовка',
    'Пистолет-пулемет',
    'Ручной пулемет',
    'Парные ПП',
    'Гранатомет',
    'Пистолет',
    'Дробовик',
    'Револьвер',
    'Винтовка',
    'Карабин',
    'Арбалет',
    'Огнемет',
    'Лук',
  ],
  en: [
    'Light Machine Gun',
    'Submachine Gun',
    'Assault Rifle',
    'Sniper Rifle',
    'Rocket Launcher',
    'Grenade Launcher',
    'Akimbo Shotgun',
    'Akimbo Pistol',
    'Machine Gun',
    'Akimbo SMG',
    'Revolver',
    'Shotgun',
    'Pistol',
    'Rifle',
    'Crossbow',
    'Bow',
  ],
}

/**
 * Split "Снайперская винтовка Platypus 70" into the type prefix and the
 * model so the grid card always shows the model, while the inspector keeps
 * the full official name.
 */
function splitWeaponName(name: string, lang: Lang): { type: string; model: string } | null {
  const prefixes = [...NAME_PREFIXES[lang]].sort((a, b) => b.length - a.length)
  for (const prefix of prefixes) {
    if (name.length > prefix.length + 1 && name.startsWith(`${prefix} `)) {
      return { type: prefix, model: name.slice(prefix.length + 1) }
    }
  }
  return null
}

export default function WeaponsView({
  state,
  lang,
  stats,
  onChange,
}: {
  state: BuildState
  lang: Lang
  stats: Stats
  onChange: (patch: Partial<BuildState>) => void
}) {
  const [slot, setSlot] = useState<Slot>('primary')
  const [category, setCategory] = useState<string>('all')
  const [query, setQuery] = useState('')
  const [hovered, setHovered] = useState<string | null>(null)
  // Last card the reader clicked: the inspector holds it while they scroll.
  const [pinned, setPinned] = useState<string | null>(null)
  const readingRef = useRef(false)
  const gridRef = useRef<HTMLDivElement | null>(null)
  const [customizeOpen, setCustomizeOpen] = useState(false)
  const [requireSilencer, setRequireSilencer] = useState(false)
  const [includeBoost, setIncludeBoost] = useState(false)

  const intent = useHoverIntent(setHovered)

  const hoverWeapon = (id: string) => {
    playSfx('hover')
    if (readingRef.current) return
    intent.schedule(id)
  }
  const leaveWeapon = () => {
    // Drop an unsettled candidate but keep the committed one on screen, so the
    // panel does not snap back to the equipped gun while the reader scrolls it.
    intent.cancel()
  }
  const inspectorProps = {
    onMouseEnter: () => {
      intent.cancel()
      readingRef.current = true
    },
    onMouseLeave: () => {
      readingRef.current = false
    },
  }

  const selectedId = state[SLOT_ID[slot]] || (slot === 'primary' ? DEFAULT_PRIMARY_ID : DEFAULT_SECONDARY_ID)
  const selected = WEAPON_BY_ID[selectedId] ?? WEAPONS_BY_SLOT[slot][0]
  const focusId = pinned ?? hovered
  const shown = (focusId && WEAPON_BY_ID[focusId]) || selected
  const shownName = lang === 'ru' ? shown.name.ru : shown.name.en
  const altName = otherName(lang, shown.name.ru, shown.name.en)
  const shownCategory = WEAPON_CATEGORIES.find(
    (entry) => entry.key === shown.category && entry.slot === shown.slot,
  )
  const isSelected = shown.id === selected.id
  const pairConcealment = weaponPairConcealment(state)
  const totalConc = totalConcealment(state)

  const installed = state.weaponMods?.[slot] ?? NO_MODS
  const modSlots = useMemo(() => (isSelected ? weaponSlots(selected.id) : []), [isSelected, selected.id])
  const hasModData = modSlots.length > 0
  const modStats = useMemo(
    () => (isSelected && hasModData ? computeWeaponStats(selected.id, installed) : null),
    [isSelected, hasModData, selected.id, installed],
  )
  const silencerAvailable = useMemo(() => {
    if (!isSelected || !hasModData) return false
    if (weaponSilencer(selected.id, installed).silenced) return true
    return modSlots.some((entry) =>
      entry.mods.some((id) => WEAPON_MOD_PARTS[id]?.perks?.includes('silencer')),
    )
  }, [isSelected, hasModData, selected.id, installed, modSlots])
  const opticalIllusions = getLevel(state, 'optical-illusions') === 2
  const modsActive = isSelected && installed.length > 0

  const applyMods = (mods: string[]) => {
    onChange({ weaponMods: { ...(state.weaponMods ?? {}), [slot]: mods } })
  }
  const runPreset = (preset: OptimizerPreset) => {
    playSfx('equip')
    const result = optimizeForWeapon(selectedId, preset, {
      requireSilencer: requireSilencer && silencerAvailable,
      includeBoost,
      opticalIllusions,
    })
    if (result) applyMods(result.mods)
  }
  const resetMods = () => {
    playSfx('hover')
    applyMods([])
  }

  const categories = useMemo(
    () => WEAPON_CATEGORIES.filter((entry) => entry.slot === slot),
    [slot],
  )

  const items = useMemo(() => {
    const q = query.trim().toLowerCase()
    return WEAPONS_BY_SLOT[slot].filter((weapon) => {
      if (category !== 'all' && weapon.category !== category) return false
      if (!q) return true
      return (
        weapon.name.ru.toLowerCase().includes(q) ||
        weapon.name.en.toLowerCase().includes(q) ||
        weapon.id.includes(q)
      )
    })
  }, [slot, category, query])

  const switchSlot = (next: Slot) => {
    playSfx('hover')
    setSlot(next)
    setCategory('all')
    setQuery('')
    setHovered(null)
    setPinned(null)
    setCustomizeOpen(false)
  }

  const pick = (weapon: Weapon) => {
    playSfx('equip')
    onChange(weapon.slot === 'primary' ? { primaryId: weapon.id } : { secondaryId: weapon.id })
    setHovered(null)
    setPinned(null)
  }

  const [revealNonce, setRevealNonce] = useState(0)

  /**
   * Jump the grid to the weapon equipped in the active slot. The list is long
   * and filtered, so filters are cleared first — otherwise the target cell may
   * not be in the DOM at the moment the scroll runs.
   */
  const revealSelected = () => {
    setCategory('all')
    setQuery('')
    setPinned(null)
    setHovered(selectedId)
    setRevealNonce((n) => n + 1)
  }

  useEffect(() => {
    if (!revealNonce) return
    const cell = gridRef.current?.querySelector<HTMLElement>(`[data-weapon="${selectedId}"]`)
    if (!cell) return
    cell.scrollIntoView({ block: 'center', behavior: 'smooth' })
    cell.focus({ preventScroll: true })
    // Reads selectedId from the render that scheduled the reveal, after the
    // filter state has been flushed to the DOM.
  }, [revealNonce, selectedId])

  return (
    <div className="loadout">
      <div className="loadout-head">
        <h2 className="loadout-title">{tx(lang, 'Оружие', 'Weapons')}</h2>
        <span className="loadout-hint">
          {tx(
            lang,
            'Основное и вторичное оружие · статы · скрытность',
            'Primary and secondary weapons · stats · concealment',
          )}
        </span>
      </div>

      <div className="armor-layout melee-layout">
        <div className="armor-grid-panel melee-grid-panel">
          <div className="weapon-slots" role="tablist" aria-label={tx(lang, 'Слоты оружия', 'Weapon slots')}>
            {(['primary', 'secondary'] as const).map((id) => {
              const active = slot === id
              const equipped = WEAPON_BY_ID[state[SLOT_ID[id]]]
              const name = equipped
                ? lang === 'ru'
                  ? equipped.name.ru
                  : equipped.name.en
                : '—'
              const equippedConcealment = equipped?.stats.concealment ?? 0
              const equippedMods = state.weaponMods?.[id]?.length ?? 0
              return (
                <div
                  key={id}
                  role="tab"
                  aria-selected={active}
                  tabIndex={0}
                  className={cx('weapon-slot', active && 'is-active')}
                  onClick={() => switchSlot(id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      switchSlot(id)
                    }
                  }}
                >
                  <span className="weapon-slot-label">
                    {id === 'primary'
                      ? tx(lang, 'Основное', 'Primary')
                      : tx(lang, 'Вторичное', 'Secondary')}
                  </span>
                  <span className="weapon-slot-body">
                    {equipped ? (
                      <img
                        className="weapon-slot-art"
                        src={equipped.image}
                        alt=""
                        draggable={false}
                        loading="lazy"
                      />
                    ) : (
                      <span className="weapon-slot-art is-empty" aria-hidden="true" />
                    )}
                    <span className="weapon-slot-text">
                      <span className="weapon-slot-name">{name}</span>
                      <span className="weapon-slot-meta">
                        <span>
                          {tx(lang, 'скрытность', 'conc')} {equippedConcealment}
                        </span>
                        {equippedMods > 0 && (
                          <span className="is-mods">
                            +{equippedMods} {tx(lang, 'мод', 'mods')}
                          </span>
                        )}
                      </span>
                    </span>
                  </span>
                  {equipped && (
                    <button
                      type="button"
                      className="weapon-slot-find"
                      onClick={(event) => {
                        event.stopPropagation()
                        if (!active) setSlot(id)
                        playSfx('tab')
                        revealSelected()
                      }}
                      title={tx(lang, 'Показать в списке', 'Reveal in the list')}
                    >
                      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                        <circle cx="7" cy="7" r="4.4" />
                        <path d="M10.4 10.4 14 14M7 5.2v3.6M5.2 7h3.6" strokeLinecap="round" />
                      </svg>
                      <span className="sr-only">
                        {tx(lang, 'Показать выбранное оружие в списке', 'Reveal the equipped weapon in the list')}
                      </span>
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          <div className="melee-toolbar">
            <label className="melee-search">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                <circle cx="7" cy="7" r="4.5" />
                <path d="M10.5 10.5L14 14" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tx(lang, 'Поиск оружия…', 'Search weapons…')}
                aria-label={tx(lang, 'Поиск оружия', 'Search weapons')}
              />
            </label>
            <span className="melee-count">
              {items.length} / {WEAPONS_BY_SLOT[slot].length}
            </span>
          </div>

          <div className="melee-filters" role="group" aria-label={tx(lang, 'Категории', 'Categories')}>
            <button
              type="button"
              className={cx('melee-chip', category === 'all' && 'is-active')}
              onClick={() => {
                playSfx('hover')
                setCategory('all')
              }}
              aria-pressed={category === 'all'}
            >
              {tx(lang, 'Все', 'All')}
            </button>
            {categories.map((entry) => (
              <button
                key={entry.key}
                type="button"
                className={cx('melee-chip', category === entry.key && 'is-active')}
                onClick={() => {
                  playSfx('hover')
                  setCategory(entry.key)
                }}
                aria-pressed={category === entry.key}
              >
                {lang === 'ru' ? entry.name.ru : entry.name.en}
              </button>
            ))}
          </div>

          <div className="melee-scroll" data-scroll-blur>
            {items.length === 0 ? (
              <p className="melee-empty">
                {tx(lang, 'Ничего не найдено. Меняй фильтры.', 'Nothing found. Change the filters.')}
              </p>
            ) : (
              <div className="melee-grid" ref={gridRef}>
                {items.map((weapon) => {
                  const equipped = weapon.id === state[SLOT_ID[slot]]
                  const active = weapon.id === shown.id
                  const name = lang === 'ru' ? weapon.name.ru : weapon.name.en
                  const parts = splitWeaponName(name, lang)
                  return (
                    <button
                      key={weapon.id}
                      type="button"
                      data-weapon={weapon.id}
                      className={cx(
                        'melee-cell',
                        'weapon-cell',
                        equipped && 'is-selected',
                        active && !equipped && 'is-active',
                      )}
                      onClick={() => pick(weapon)}
                      onDoubleClick={() => {
                        pick(weapon)
                        if (weaponSlots(weapon.id).length > 0) {
                          playSfx('equip')
                          setCustomizeOpen(true)
                        }
                      }}
                      onKeyDown={(event) => {
                        // Enter on the already-equipped cell opens the mods;
                        // on any other cell it keeps the native select-on-click.
                        if (
                          event.key === 'Enter' &&
                          equipped &&
                          weaponSlots(weapon.id).length > 0
                        ) {
                          event.preventDefault()
                          playSfx('equip')
                          setCustomizeOpen(true)
                        }
                      }}
                      onMouseEnter={() => hoverWeapon(weapon.id)}
                      onMouseLeave={leaveWeapon}
                      onFocus={() => hoverWeapon(weapon.id)}
                      onBlur={leaveWeapon}
                      aria-pressed={equipped}
                      aria-label={name}
                      title={name}
                    >
                      <span className="melee-cell-art">
                        <img src={weapon.image} alt={name} loading="lazy" draggable={false} />
                        {weapon.legacy ? (
                          <span className="melee-badge is-legacy">LEGACY</span>
                        ) : weapon.dlc && !weapon.free ? (
                          <span className="melee-badge is-dlc">DLC</span>
                        ) : null}
                      </span>
                      <span className="melee-cell-name weapon-cell-name">
                        {parts ? (
                          <>
                            <span className="weapon-cell-type">{parts.type}</span>
                            <span className="weapon-cell-model">{parts.model}</span>
                          </>
                        ) : (
                          name
                        )}
                      </span>
                      <span className="melee-cell-conceal">
                        {tx(lang, 'Скрытность', 'Concealment')} {weapon.stats.concealment ?? '—'}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        <aside className="armor-inspector melee-inspector" {...inspectorProps}>
          <div
            className="melee-insp-icon"
            onDoubleClick={() => {
              if (isSelected && hasModData) {
                playSfx('equip')
                setCustomizeOpen(true)
              }
            }}
          >
            <img src={shown.image} alt={shownName} loading="lazy" draggable={false} />
          </div>

          <div className="armor-insp-head">
            <span className="armor-insp-kicker">{tx(lang, 'Инспектор оружия', 'Weapon inspector')}</span>
            <h2>{shownName}</h2>
            {altName && <p className="armor-insp-alt">{altName}</p>}
            <div className="melee-insp-tags">
              {shown.legacy ? (
                <span
                  className="armor-status is-legacy"
                  title={tx(
                    lang,
                    'Снято с продажи: пак больше нельзя купить',
                    'Delisted DLC: no longer sold',
                  )}
                >
                  LEGACY
                </span>
              ) : (
                <span className="armor-status is-available">
                  {shown.free
                    ? shown.dlc
                      ? tx(lang, 'Сообщество', 'Community')
                      : tx(lang, 'Бесплатно', 'Free')
                    : shown.dlc
                      ? 'DLC'
                      : tx(lang, 'Куплено', 'Owned')}
                </span>
              )}
              {shownCategory && (
                <span className="melee-effect weapon-category">
                  {lang === 'ru' ? shownCategory.name.ru : shownCategory.name.en}
                </span>
              )}
              <span className={cx('armor-status', isSelected ? 'is-selected' : 'is-available')}>
                {isSelected ? tx(lang, 'Выбрано', 'Equipped') : tx(lang, 'Наведено', 'Hovered')}
              </span>
            </div>
            {shown.legacy && (
              <p className="weapon-legacy-note">
                {tx(lang, 'Снято с продажи (Delisted DLC)', 'Delisted DLC (no longer sold)')}
              </p>
            )}
            {shown.description[lang] && (
              <p className="weapon-description">{shown.description[lang]}</p>
            )}
          </div>

          <div className="armor-stats" role="table" aria-label={tx(lang, 'Характеристики', 'Statistics')}>
            <div className="armor-stat-head" role="row">
              <span role="columnheader" />
              <span role="columnheader">
                {modsActive ? tx(lang, 'С обвесами', 'With mods') : tx(lang, 'Всего', 'Total')}
              </span>
              <span role="columnheader">
                {modsActive ? tx(lang, 'Сток', 'Stock') : tx(lang, 'Выбрано', 'Equipped')}
              </span>
              <span role="columnheader">{tx(lang, 'Δ', 'Δ')}</span>
            </div>
            {STAT_ROWS.map((row) => {
              const modded = modStats
                ? (modStats as unknown as Partial<Record<keyof Weapon['stats'], number | null>>)[
                    row.key
                  ]
                : null
              const value = isSelected ? (modded ?? shown.stats[row.key]) : shown.stats[row.key]
              const selectedValue = selected.stats[row.key]
              const delta =
                value !== null && selectedValue !== null && (modsActive || !isSelected)
                  ? value - selectedValue
                  : 0
              const better = LOWER_IS_BETTER.has(row.key) ? delta < 0 : delta > 0
              return (
                <div className="armor-stat-row" role="row" key={row.key}>
                  <span className="armor-stat-label" role="cell">
                    {tx(lang, row.ru, row.en)}
                  </span>
                  <span className="armor-stat-total" role="cell">
                    {formatStat(value, row, lang)}
                  </span>
                  <span className="armor-stat-base" role="cell">
                    {formatStat(selectedValue, row, lang)}
                  </span>
                  <span
                    className={cx(
                      'armor-stat-bonus',
                      delta === 0 ? 'is-zero' : better ? 'is-pos' : 'is-neg',
                    )}
                    role="cell"
                  >
                    {delta === 0 ? '—' : formatDelta(delta, row, lang)}
                  </span>
                </div>
              )
            })}
          </div>

          {isSelected && hasModData && (
            <section className="mod-panel" aria-label={tx(lang, 'Модификации', 'Modifications')}>
              <div className="mod-head">
                <h3>
                  {tx(lang, 'Модификации', 'Modifications')}{' '}
                  <b className="mod-count">{installed.length}</b>
                </h3>
                <button
                  type="button"
                  className="mod-customize-btn"
                  onClick={() => {
                    playSfx('equip')
                    setCustomizeOpen(true)
                  }}
                >
                  {tx(lang, 'Модифицировать', 'Customize')}
                </button>
              </div>
              <p className="mod-hint">
                {tx(lang, 'или 2×ЛКМ по стволу · Enter на выбранном', 'or double-click a gun · Enter on the equipped one')}
              </p>

              <div className="mod-presets" role="group" aria-label={tx(lang, 'Авто-подбор', 'Auto-select')}>
                {OPTIMIZER_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className="melee-chip"
                    onClick={() => runPreset(preset)}
                    title={tx(lang, PRESET_LABELS[preset].ru, PRESET_LABELS[preset].en)}
                  >
                    {tx(lang, PRESET_LABELS[preset].ru, PRESET_LABELS[preset].en)}
                  </button>
                ))}
              </div>

              <div className="mod-toggles">
                <label
                  className={cx('infamy-toggle', 'mod-toggle', !silencerAvailable && 'is-disabled')}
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
                <label className="infamy-toggle mod-toggle">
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
                <button
                  type="button"
                  className="mod-reset"
                  onClick={resetMods}
                  disabled={!installed.length}
                >
                  {tx(lang, 'Сбросить обвесы', 'Reset mods')}
                </button>
              </div>
            </section>
          )}

          <div className="melee-live">
            <div className="melee-live-row">
              <span>{tx(lang, 'Скрытность оружия', 'Weapon concealment')}</span>
              <b>{pairConcealment}</b>
            </div>
            <div className="melee-live-row">
              <span>{tx(lang, 'Скрытность билда', 'Build concealment')}</span>
              <b>{totalConc}</b>
            </div>
            <div className="melee-live-row">
              <span>{tx(lang, 'Риск обнаружения', 'Detection risk')}</span>
              <b>{stats.detection}</b>
            </div>
          </div>

          <StatsSummary stats={stats} lang={lang} />
        </aside>
      </div>

      {customizeOpen && isSelected && hasModData && (
        <WeaponCustomizeView
          key={selected.id}
          weapon={selected}
          slotKey={slot}
          installed={installed}
          state={state}
          lang={lang}
          stats={stats}
          onApply={applyMods}
          onClose={() => setCustomizeOpen(false)}
        />
      )}
    </div>
  )
}
