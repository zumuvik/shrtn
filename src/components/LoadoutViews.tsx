import { useMemo, useRef, useState } from 'react'
import { ARMORS, EQUIPMENT, PERK_BY_ID, PERKS, THROWABLES, THROWABLE_BY_ID, type PerkDef } from '../data/perks'
import { MELEE_BY_ID, MELEE_WEAPONS } from '../data/melee'
import { getLevel } from '../lib/build'
import { playSfx } from '../lib/sfx'
import { deployableImage, deployableStats, equipmentLocked, hasSecondSlot } from '../lib/equipment'
import {
  armorBreakdown,
  meleeBreakdown,
  totalConcealment,
  type ArmorStatKey,
  type MeleeStatKey,
  type MeleeStatRow,
  type MeleeStatValue,
  type Stats,
} from '../lib/stats'
import type { BuildState, Lang } from '../lib/types'
import { useEscapeClear, useHoverIntent, useInspector } from '../lib/useInspector'
import { PerkCardIcon } from './PerkCardIcon'
import { StatsSummary } from './SkillTreeView'
import { cx, otherName, tx } from './UI'

function deckTag(p: PerkDef, lang: Lang): string {
  if (p.armorToHp) return tx(lang, 'HP → БРОНЯ', 'HP → ARMOR')
  const parts: string[] = []
  if (p.dodge) parts.push(`+${p.dodge}% ${tx(lang, 'УКЛОН', 'DODGE')}`)
  if (p.hpPct) parts.push(`+${Math.round(p.hpPct * 100)}% HP`)
  if (p.armorPct) parts.push(`+${Math.round(p.armorPct * 100)}% ${tx(lang, 'БРОНЯ', 'ARMOR')}`)
  return parts.slice(0, 2).join(' · ') || tx(lang, '9 КАРТ', '9 CARDS')
}

export function PerksView({
  state,
  lang,
  stats,
  onChange,
}: {
  state: BuildState
  lang: Lang
  stats: Stats
  onChange: (perk: string, cards: number) => void
}) {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const decks = q
    ? PERKS.filter(
        (p) =>
          p.name.en.toLowerCase().includes(q) ||
          p.name.ru.toLowerCase().includes(q) ||
          p.id.includes(q),
      )
    : PERKS
  const perk = PERKS.find((p) => p.id === state.perk) ?? PERKS[0]
  // The inspector target is a deck+card pair, flattened to one string so the
  // shared hover-intent hook can drive it.
  const cardKey = (deck: string, tier: number) => `${deck}:${tier}`
  const insp = useInspector<string>(cardKey(perk.id, 1))
  useEscapeClear(insp.clear)
  const shownKey = insp.shown
  const [shownDeckId, shownTierText] = shownKey.split(':')
  const shownDeck = PERKS.find((p) => p.id === shownDeckId) ?? perk
  const shownTier = Number(shownTierText) || 1
  const shownCard = shownDeck.cards.find((c) => c.tier === shownTier) ?? shownDeck.cards[0]
  const shownActive = shownDeck.id === state.perk && shownCard.tier <= state.perkCards

  return (
    <div className="perks-layout">
      <section className="perks-main">
        <div className="perks-toolbar">
          <label className="perks-search">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="m15 15 6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={query}
              placeholder={tx(lang, 'ПОИСК ПЕРК-ДЕКА', 'SEARCH PERK DECK')}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {insp.pinned && (
            <button
              type="button"
              className="perks-unpin"
              onClick={insp.clear}
              title={tx(lang, 'Отпустить фиксацию', 'Release the pinned card')}
            >
              {tx(lang, 'Открепить', 'Unpin')}
            </button>
          )}
        </div>

        <div className="perks-scroll" data-scroll-blur onMouseLeave={insp.leaveList}>
          {decks.map((p) => {
            const active = p.id === state.perk
            return (
              <div
                key={p.id}
                className={cx('perk-row', active && 'is-active')}
                onClick={() => {
                  playSfx('equip')
                  onChange(p.id, 9)
                }}
              >
                <div className="perk-row-id">
                  <span className="perk-row-name">
                    {active && <i className="perk-star" aria-hidden="true" />}
                    {lang === 'ru' ? p.name.ru : p.name.en}
                  </span>
                  {active && (
                    <span className="perk-row-equipped">
                      {tx(lang, `(ВЫБРАНО ${state.perkCards}/9)`, `(EQUIPPED ${state.perkCards}/9)`)}
                    </span>
                  )}
                  <span className="perk-row-tag">{deckTag(p, lang)}</span>
                </div>
                <div className="perk-row-cards">
                  {p.cards.map((card) => {
                    const key = cardKey(p.id, card.tier)
                    const unlocked = active && card.tier <= state.perkCards
                    return (
                      <button
                        key={card.tier}
                        type="button"
                        className={cx(
                          'perk-play-card',
                          active && 'is-owned-deck',
                          unlocked && 'is-unlocked',
                          !unlocked && 'is-locked',
                          shownKey === key && 'is-preview',
                          insp.pinned === key && 'is-pinned',
                        )}
                        onMouseEnter={() => {
                          playSfx('hover')
                          insp.hover(key)
                        }}
                        onFocus={() => insp.hover(key)}
                        onClick={(e) => {
                          e.stopPropagation()
                          playSfx('equip')
                          onChange(p.id, card.tier)
                          insp.pin(key)
                        }}
                        aria-label={`${tx(lang, 'Карта', 'Card')} ${card.tier}: ${
                          lang === 'ru' ? card.nameRu ?? card.name : card.name
                        }`}
                        aria-pressed={unlocked}
                      >
                        <PerkCardIcon deckId={p.id} tier={card.tier} />
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}

          {decks.length === 0 && (
            <p className="perks-empty">
              {tx(lang, 'Ничего не найдено, бака.', 'Nothing found, dummy.')}
            </p>
          )}
        </div>
      </section>

      <aside
        className={cx('perks-inspector', insp.held && 'is-held')}
        {...insp.inspectorProps}
      >
        <div className="perks-insp-head">
          <span className="perks-insp-kicker">{tx(lang, 'ПЕРК-ДЕК', 'PERK DECK')}</span>
          <h2>{lang === 'ru' ? shownDeck.name.ru : shownDeck.name.en}</h2>
          <p>{lang === 'ru' ? shownDeck.summary.ru : shownDeck.summary.en}</p>
        </div>

        <div className="perks-card-preview">
          <span className="perks-card-kicker">
            {tx(lang, 'КАРТА', 'CARD')} {String(shownCard.tier).padStart(2, '0')}
            {shownDeck.id !== perk.id && ` · ${lang === 'ru' ? shownDeck.name.ru : shownDeck.name.en}`}
            <span className={cx('perks-card-state', shownActive ? 'is-active' : 'is-locked')}>
              {shownActive ? tx(lang, 'АКТИВНА', 'ACTIVE') : tx(lang, 'НЕ ВЫБРАНА', 'LOCKED')}
            </span>
          </span>
          <strong className="perks-card-name">
            {lang === 'ru' ? shownCard.nameRu ?? shownCard.name : shownCard.name}
          </strong>
          <p className="perks-card-effect">
            {lang === 'ru' ? shownCard.effectRu ?? shownCard.effect : shownCard.effect}
          </p>
          <p className="perks-card-hint">
            {insp.pinned
              ? tx(lang, 'Закреплено — скролль свободно', 'Pinned — scroll freely')
              : tx(lang, 'Клик закрепляет описание', 'Click to pin this description')}
          </p>
        </div>

        <div className="perks-insp-stats">
          <StatsSummary stats={stats} lang={lang} />
        </div>
      </aside>
    </div>
  )
}


const ARMOR_STAT_LABELS: Record<ArmorStatKey, [string, string]> = {
  health: ['Здоровье', 'Health'],
  armor: ['Броня', 'Armor'],
  concealment: ['Скрытность', 'Concealment'],
  speed: ['Скорость', 'Speed'],
  dodge: ['Уклонение', 'Dodge'],
  steadiness: ['Стойкость', 'Steadiness'],
  stamina: ['Выносливость', 'Stamina'],
}

function formatStatValue(value: number, digits: number, suffix = '', signed = false): string {
  const rounded = Number(value.toFixed(digits))
  const body = Math.abs(rounded).toFixed(digits)
  if (signed && rounded !== 0) return `${rounded > 0 ? '+' : '−'}${body}${suffix}`
  return `${rounded < 0 ? '−' : ''}${body}${suffix}`
}

/** Russian plural form: 1 сумка, 2 сумки, 5 сумок. */
function pluralRu(n: number, forms: [string, string, string]): string {
  const abs = Math.abs(Math.round(n))
  const mod10 = abs % 10
  const mod100 = abs % 100
  if (mod10 === 1 && mod100 !== 11) return forms[0]
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1]
  return forms[2]
}

export function ArmorView({
  state,
  lang,
  onChange,
}: {
  state: BuildState
  lang: Lang
  onChange: (armor: string) => void
}) {
  const insp = useInspector<string>(state.armor)
  const ironManAced = getLevel(state, 'iron-man') === 2
  const shownId = insp.shown
  const shown = ARMORS.find((a) => a.id === shownId) ?? ARMORS[0]
  const breakdown = useMemo(() => armorBreakdown(state, shown), [state, shown])
  const shownName = lang === 'ru' ? shown.name.ru : shown.name.en
  const altName = otherName(lang, shown.name.ru, shown.name.en)
  const isSelected = shown.id === state.armor

  return (
    <div className="loadout">
      <div className="loadout-head">
        <h2 className="loadout-title">{tx(lang, 'Броня', 'Armor')}</h2>
        <span className="loadout-hint">
          {tx(lang, 'Выбор брони · скрытность · уклонение', 'Armor selection · concealment · dodge')}
        </span>
      </div>

      <div className="armor-layout">
        <div className="armor-grid-panel">
          <div className="armor-grid">
            {ARMORS.map((a, index) => {
              const locked = Boolean(a.requiresIronManAce) && !ironManAced
              const selected = a.id === state.armor
              const active = a.id === shown.id
              const name = lang === 'ru' ? a.name.ru : a.name.en
              return (
                <button
                  key={a.id}
                  type="button"
                  className={cx(
                    'armor-cell',
                    selected && 'is-selected',
                    active && !selected && 'is-active',
                    locked && 'is-locked',
                  )}
                  onClick={() => {
                    if (locked) {
                      playSfx('error')
                      return
                    }
                    playSfx('equip')
                    onChange(a.id)
                    insp.pin(a.id)
                  }}
                  onMouseEnter={() => {
                    playSfx('hover')
                    insp.hover(a.id)
                  }}
                  onMouseLeave={insp.leaveList}
                  onFocus={() => insp.hover(a.id)}
                  onBlur={insp.leaveList}
                  aria-pressed={selected}
                  aria-disabled={locked}
                  aria-label={name}
                >
                  <img
                    className="armor-render"
                    src={`/assets/armors/level_${index + 1}.png`}
                    alt={name}
                    draggable={false}
                  />
                  {selected && (
                    <span className="armor-badge">{tx(lang, 'Выбрано', 'Equipped')}</span>
                  )}
                  {locked && <span className="armor-lock" aria-hidden="true" />}
                </button>
              )
            })}
          </div>
        </div>

        <aside className="armor-inspector" {...insp.inspectorProps}>
          <div className="armor-insp-head">
            <span className="armor-insp-kicker">{tx(lang, 'Инспектор брони', 'Armor inspector')}</span>
            <h2>{shownName}</h2>
            {altName && <p className="armor-insp-alt">{altName}</p>}
            <span
              className={cx(
                'armor-status',
                breakdown.locked ? 'is-locked' : isSelected ? 'is-selected' : 'is-available',
              )}
            >
              {breakdown.locked
                ? tx(lang, 'Требуется: Железный человек (ПРО)', 'Requires: Iron Man (Aced)')
                : isSelected
                  ? tx(lang, 'Выбрано', 'Equipped')
                  : tx(lang, 'Доступно', 'Available')}
            </span>
          </div>

          <div className="armor-stats" role="table" aria-label={tx(lang, 'Характеристики', 'Statistics')}>
            <div className="armor-stat-head" role="row">
              <span role="columnheader">{tx(lang, 'Параметр', 'Stat')}</span>
              <span role="columnheader">{tx(lang, 'Всего', 'Total')}</span>
              <span role="columnheader">{tx(lang, 'Станд.', 'Base')}</span>
              <span role="columnheader">{tx(lang, 'Нав.', 'Bonus')}</span>
            </div>
            {breakdown.rows.map((row) => {
              const [ru, en] = ARMOR_STAT_LABELS[row.key]
              const totalNeg = row.total < 0
              return (
                <div className="armor-stat-row" role="row" key={row.key}>
                  <span className="armor-stat-label" role="cell">
                    {tx(lang, ru, en)}
                  </span>
                  <span
                    className={cx('armor-stat-total', totalNeg && 'is-neg')}
                    role="cell"
                  >
                    {formatStatValue(row.total, row.digits, row.suffix)}
                  </span>
                  <span className="armor-stat-base" role="cell">
                    {formatStatValue(row.base, row.digits, row.suffix)}
                  </span>
                  <span
                    className={cx(
                      'armor-stat-bonus',
                      row.bonus < 0 ? 'is-neg' : row.bonus > 0 ? 'is-pos' : 'is-zero',
                    )}
                    role="cell"
                  >
                    {formatStatValue(row.bonus, row.digits, row.suffix, true)}
                  </span>
                </div>
              )
            })}
          </div>

          {breakdown.locked && (
            <p className="armor-lock-note">
              {tx(
                lang,
                'Для экипировки ICTV возьмите навык «Железный человек» — ПРО.',
                'Ace Iron Man to equip the ICTV.',
              )}
            </p>
          )}
        </aside>
      </div>
    </div>
  )
}

const MELEE_STAT_LABELS: Record<MeleeStatKey, [string, string]> = {
  damage: ['Урон', 'Damage'],
  knockdown: ['Нокдаун', 'Knockdown'],
  charge: ['Замах', 'Swing'],
  range: ['Дистанция', 'Range'],
  concealment: ['Скрытность', 'Concealment'],
}

const MELEE_EFFECT_SHORT: Record<'poison' | 'fire' | 'tase', [string, string]> = {
  poison: ['ЯД', 'PSN'],
  fire: ['ОГОНЬ', 'FIRE'],
  tase: ['ШОК', 'SHK'],
}

const MELEE_EFFECT_FULL: Record<'poison' | 'fire' | 'tase', [string, string]> = {
  poison: ['Яд', 'Poison'],
  fire: ['Огонь', 'Fire'],
  tase: ['Электрошок', 'Shock'],
}

const MELEE_EFFECT_CLASS: Record<'poison' | 'fire' | 'tase', string> = {
  poison: 'is-poison',
  fire: 'is-fire',
  tase: 'is-tase',
}

/** `30 (80)` for ranged stats, a single value when min == max. */
function formatMeleeSpan(value: MeleeStatValue, row: MeleeStatRow, signed = false): string {
  const one = (n: number) => formatStatValue(n, row.digits, row.suffix ?? '', signed)
  if (!row.pair) return one(value.min)
  if (value.min === value.max) return one(value.min)
  return `${one(value.min)} (${one(value.max)})`
}

type MeleeFilter = 'all' | 'concealed' | 'effect' | 'damage'
type MeleeSort = 'default' | 'damage' | 'concealment' | 'range' | 'swing'

export function MeleeView({
  state,
  lang,
  stats,
  onChange,
}: {
  state: BuildState
  lang: Lang
  stats: Stats
  onChange: (meleeId: string) => void
}) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<MeleeFilter>('all')
  const [sort, setSort] = useState<MeleeSort>('default')
  const insp = useInspector<string>(state.meleeId)

  const shownId = insp.shown
  const shown = MELEE_BY_ID[shownId] ?? MELEE_BY_ID.weapon
  const breakdown = useMemo(() => meleeBreakdown(state, shown), [state, shown])
  const totalConc = totalConcealment(state)
  const isSelected = shown.id === state.meleeId
  const shownName = lang === 'ru' ? shown.name.ru : shown.name.en
  const altName = otherName(lang, shown.name.ru, shown.name.en)

  const items = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = MELEE_WEAPONS.filter((w) => {
      if (
        q &&
        !w.name.ru.toLowerCase().includes(q) &&
        !w.name.en.toLowerCase().includes(q)
      ) {
        return false
      }
      if (filter === 'concealed') return w.concealment >= 30
      if (filter === 'effect') return Boolean(w.effect)
      if (filter === 'damage') return w.damage.max >= 200
      return true
    })
    const sorted = [...list]
    if (sort === 'damage') sorted.sort((a, b) => b.damage.max - a.damage.max)
    else if (sort === 'concealment') sorted.sort((a, b) => b.concealment - a.concealment)
    else if (sort === 'range') sorted.sort((a, b) => b.range - a.range)
    else if (sort === 'swing') sorted.sort((a, b) => a.chargeTime - b.chargeTime)
    return sorted
  }, [query, filter, sort])

  const filters: Array<[MeleeFilter, string, string]> = [
    ['all', 'Все', 'All'],
    ['concealed', 'Скрытность 30+', 'Concealment 30+'],
    ['effect', 'Яд, огонь и шок', 'Poison, fire & shock'],
    ['damage', 'Высокий урон', 'High damage'],
  ]

  const sorts: Array<[MeleeSort, string, string]> = [
    ['default', 'По умолчанию', 'Default'],
    ['damage', 'По урону', 'Damage'],
    ['concealment', 'По скрытности', 'Concealment'],
    ['range', 'По дистанции', 'Range'],
    ['swing', 'По замаху', 'Swing speed'],
  ]

  const activeBonuses: string[] = []
  if (breakdown.bonuses.pumpingIron > 0) activeBonuses.push(tx(lang, 'Качалка', 'Pumping Iron'))
  if (breakdown.bonuses.berserker > 0)
    activeBonuses.push(
      tx(
        lang,
        `Берсерк +${Math.round(breakdown.bonuses.berserker * 100)}%`,
        `Berserker +${Math.round(breakdown.bonuses.berserker * 100)}%`,
      ),
    )
  if (breakdown.bonuses.martialArts > 0)
    activeBonuses.push(tx(lang, 'Боевые искусства ПРО', 'Martial Arts Aced'))
  if (breakdown.bonuses.innerPockets > 0)
    activeBonuses.push(tx(lang, 'Скрытый карман', 'Inner Pockets'))
  if (breakdown.bonuses.bloodthirst) activeBonuses.push(tx(lang, 'Кровожадность', 'Bloodthirst'))

  return (
    <div className="loadout">
      <div className="loadout-head">
        <h2 className="loadout-title">{tx(lang, 'Ближний бой', 'Melee')}</h2>
        <span className="loadout-hint">
          {tx(lang, 'Оружие ближнего боя · урон · скрытность', 'Melee weapons · damage · concealment')}
        </span>
      </div>

      <div className="armor-layout melee-layout">
        <div className="armor-grid-panel melee-grid-panel">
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
              {items.length} / {MELEE_WEAPONS.length}
            </span>
          </div>

          <div className="melee-filters" role="group" aria-label={tx(lang, 'Фильтры', 'Filters')}>
            {filters.map(([id, ru, en]) => (
              <button
                key={id}
                type="button"
                className={cx('melee-chip', filter === id && 'is-active')}
                onClick={() => {
                  playSfx('hover')
                  setFilter(id)
                }}
                aria-pressed={filter === id}
              >
                {tx(lang, ru, en)}
              </button>
            ))}
            <label className="melee-sort">
              <span>{tx(lang, 'Сортировка', 'Sort')}</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as MeleeSort)}>
                {sorts.map(([id, ru, en]) => (
                  <option key={id} value={id}>
                    {tx(lang, ru, en)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="melee-scroll" data-scroll-blur>
            {items.length === 0 ? (
              <p className="melee-empty">
                {tx(lang, 'Ничего не найдено. Меняй фильтры.', 'Nothing found. Change the filters.')}
              </p>
            ) : (
              <div className="melee-grid">
                {items.map((w) => {
                  const selected = w.id === state.meleeId
                  const active = w.id === shown.id
                  const name = lang === 'ru' ? w.name.ru : w.name.en
                  return (
                    <button
                      key={w.id}
                      type="button"
                      className={cx('melee-cell', selected && 'is-selected', active && !selected && 'is-active')}
                      onClick={() => {
                        playSfx('equip')
                        onChange(w.id)
                        insp.pin(w.id)
                      }}
                      onMouseEnter={() => {
                        playSfx('hover')
                        insp.hover(w.id)
                      }}
                      onMouseLeave={insp.leaveList}
                      onFocus={() => insp.hover(w.id)}
                      onBlur={insp.leaveList}
                      aria-pressed={selected}
                      aria-label={name}
                    >
                      <span className="melee-cell-art">
                        <img src={w.image} alt={name} loading="lazy" draggable={false} />
                        {w.effect && (
                          <span className={cx('melee-badge', MELEE_EFFECT_CLASS[w.effect])}>
                            {tx(lang, MELEE_EFFECT_SHORT[w.effect][0], MELEE_EFFECT_SHORT[w.effect][1])}
                          </span>
                        )}
                      </span>
                      <span className="melee-cell-name">{name}</span>
                      <span className="melee-cell-conceal">
                        {tx(lang, 'Скрытность', 'Concealment')} {w.concealment}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        <aside className="armor-inspector melee-inspector" {...insp.inspectorProps}>
          <div className="melee-insp-icon">
            <img src={shown.image} alt={shownName} loading="lazy" draggable={false} />
          </div>

          <div className="armor-insp-head">
            <span className="armor-insp-kicker">{tx(lang, 'Инспектор ближнего боя', 'Melee inspector')}</span>
            <h2>{shownName}</h2>
            {altName && <p className="armor-insp-alt">{altName}</p>}
            <div className="melee-insp-tags">
              <span className="armor-status is-available">
                {shown.free ? tx(lang, 'Бесплатно', 'Free') : shown.dlc ? 'DLC' : tx(lang, 'Бесплатно', 'Free')}
              </span>
              {shown.effect && (
                <span className={cx('melee-effect', MELEE_EFFECT_CLASS[shown.effect])}>
                  {tx(lang, MELEE_EFFECT_FULL[shown.effect][0], MELEE_EFFECT_FULL[shown.effect][1])}
                </span>
              )}
              <span className={cx('armor-status', isSelected ? 'is-selected' : 'is-available')}>
                {isSelected ? tx(lang, 'Выбрано', 'Equipped') : tx(lang, 'Доступно', 'Available')}
              </span>
            </div>
          </div>

          <div className="armor-stats" role="table" aria-label={tx(lang, 'Характеристики', 'Statistics')}>
            <div className="armor-stat-head" role="row">
              <span role="columnheader" />
              <span role="columnheader">{tx(lang, 'Всего', 'Total')}</span>
              <span role="columnheader">{tx(lang, 'Станд.', 'Base')}</span>
              <span role="columnheader">{tx(lang, 'Нав.', 'Bonus')}</span>
            </div>
            {breakdown.rows.map((row) => {
              const [ru, en] = MELEE_STAT_LABELS[row.key]
              const hasBonus = row.bonus.min !== 0 || row.bonus.max !== 0
              return (
                <div className="armor-stat-row" role="row" key={row.key}>
                  <span className="armor-stat-label" role="cell">
                    {tx(lang, ru, en)}
                  </span>
                  <span className="armor-stat-total" role="cell">
                    {formatMeleeSpan(row.total, row)}
                  </span>
                  <span className="armor-stat-base" role="cell">
                    {formatMeleeSpan(row.base, row)}
                  </span>
                  <span className={cx('armor-stat-bonus', hasBonus ? 'is-pos' : 'is-zero')} role="cell">
                    {hasBonus ? formatMeleeSpan(row.bonus, row, true) : '—'}
                  </span>
                </div>
              )
            })}
          </div>

          {activeBonuses.length > 0 && (
            <div className="melee-bonuses">
              {activeBonuses.map((b) => (
                <span key={b} className="melee-bonus-chip">
                  {b}
                </span>
              ))}
            </div>
          )}

          <div className="melee-live">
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
    </div>
  )
}

export function EquipmentView({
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
  const [hovered, setHovered] = useState<{ kind: 'equipment' | 'throwable'; id: string } | null>(null)
  // Last item the player hovered or picked; the inspector keeps showing it after the cursor leaves.
  const [inspected, setInspected] = useState<{ kind: 'equipment' | 'throwable'; id: string } | null>(null)
  // While the pointer sits over the side panel, previews are swallowed so that
  // crossing a neighbouring tile cannot rewrite the text being read. A candidate
  // must also survive the hover-intent delay, so a transit never commits.
  const readingRef = useRef(false)
  const intent = useHoverIntent((key) => {
    const [kind, id] = key.split(':')
    setHovered({ kind: kind as 'equipment' | 'throwable', id })
    setInspected({ kind: kind as 'equipment' | 'throwable', id })
  })
  const previewItem = (kind: 'equipment' | 'throwable', id: string) => {
    playSfx('hover')
    if (readingRef.current) return
    intent.schedule(`${kind}:${id}`)
  }
  const sideProps = {
    onMouseEnter: () => {
      intent.cancel()
      readingRef.current = true
    },
    onMouseLeave: () => {
      readingRef.current = false
      setHovered(null)
    },
  }

  const secondSlot = hasSecondSlot(state)
  const secondEnabled = secondSlot && Boolean(state.equipment2)

  const shownKind = inspected?.kind ?? 'equipment'
  const equipId = inspected?.kind === 'equipment' ? inspected.id : state.equipment
  const throwId = inspected?.kind === 'throwable' ? inspected.id : state.throwable
  const equipInfo = deployableStats(state, equipId, equipId === state.equipment2)
  const equipDef = equipInfo.def
  const equipName = lang === 'ru' ? equipDef.name.ru : equipDef.name.en
  const equipAlt = otherName(lang, equipDef.name.ru, equipDef.name.en)
  const equipSelected = equipId === state.equipment
  const equipSecondary = equipId === state.equipment2
  const equipLocked = equipmentLocked(state, equipDef)

  const throwable = THROWABLE_BY_ID[throwId] ?? THROWABLE_BY_ID[state.throwable]
  const throwName = lang === 'ru' ? throwable.name.ru : throwable.name.en
  const throwAlt = otherName(lang, throwable.name.ru, throwable.name.en)
  const throwLocked = Boolean(throwable.perk) && throwable.perk !== state.perk
  const requiredPerk = throwable.perk ? PERK_BY_ID[throwable.perk] : undefined
  const requiredPerkName = requiredPerk
    ? lang === 'ru'
      ? requiredPerk.name.ru
      : requiredPerk.name.en
    : ''

  const berserkerTaken = stats.berserkerRanged > 0 || stats.berserkerMelee > 0
  // The HP slider only matters for Berserker and Yakuza scaling.
  const showParams = berserkerTaken || stats.yakuza.active

  const toggleSecond = () => {
    if (!secondSlot) return
    playSfx('equip')
    if (state.equipment2) {
      onChange({ equipment2: '' })
      return
    }
    const alt = EQUIPMENT.find(
      (item) => item.id !== state.equipment && !equipmentLocked(state, item),
    )
    if (alt) onChange({ equipment2: alt.id })
  }

  const selectEquipment = (id: string) => {
    if (id === state.equipment) return
    const def = EQUIPMENT.find((item) => item.id === id)
    if (!def) return
    if (equipmentLocked(state, def)) {
      playSfx('error')
      return
    }
    playSfx('equip')
    if (id === state.equipment2) onChange({ equipment: id, equipment2: '' })
    else onChange({ equipment: id })
  }

  const assignSecondary = (id: string) => {
    if (!secondSlot || id === state.equipment) return
    const def = EQUIPMENT.find((item) => item.id === id)
    if (!def) return
    if (equipmentLocked(state, def)) {
      playSfx('error')
      return
    }
    playSfx('equip')
    onChange({ equipment2: id })
  }

  return (
    <div className="loadout">
      <div className="loadout-head">
        <h2 className="loadout-title">{tx(lang, 'Снаряжение', 'Equipment')}</h2>
        <span className="loadout-hint">
          {tx(lang, 'Снаряжение · метательное · параметры билда', 'Equipment · throwables · build parameters')}
        </span>
      </div>

      <div className="equip-layout">
        <div className="equip-panel equip-main">
          <div className="equip-scroll" data-scroll-blur>
            <section className="equip-panel">
            <div className="equip-section-head">
              <div>
                <h3>{tx(lang, 'Экипировка', 'Equipment')}</h3>
                <p className="equip-subnote">
                  {secondEnabled
                    ? tx(lang, 'ПКМ или Shift+клик — назначить доп. снаряжение', 'RMB or Shift+click — assign secondary deployable')
                    : tx(lang, 'Выберите снаряжение на ограбление', 'Choose your equipment for the heist')}
                </p>
              </div>
              {secondSlot ? (
                <button
                  type="button"
                  className={cx('second-slot', secondEnabled && 'is-on')}
                  onClick={toggleSecond}
                  aria-pressed={secondEnabled}
                >
                  {secondEnabled
                    ? tx(lang, 'Доп. слот: вкл', 'Second slot: on')
                    : tx(lang, 'Доп. слот: выкл', 'Second slot: off')}
                </button>
              ) : (
                <span className="equip-note">
                  {tx(lang, '«Мастер на все руки ПРО» — второй слот', 'Ace Jack of All Trades for a second slot')}
                </span>
              )}
            </div>

            <div className="equip-grid">
              {EQUIPMENT.map((item) => {
                const primary = item.id === state.equipment
                const secondary = item.id === state.equipment2
                const info = deployableStats(state, item.id, secondary)
                const active = hovered?.kind === 'equipment' && hovered.id === item.id
                const locked = equipmentLocked(state, item)
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={cx(
                      'equip-cell',
                      primary && 'is-selected',
                      secondary && 'is-secondary',
                      active && 'is-active',
                      locked && 'is-locked',
                    )}
                    onClick={() => selectEquipment(item.id)}
                    onContextMenu={(event) => {
                      event.preventDefault()
                      assignSecondary(item.id)
                    }}
                    onMouseEnter={() => previewItem('equipment', item.id)}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => previewItem('equipment', item.id)}
                    onBlur={() => setHovered(null)}
                    aria-pressed={primary}
                    aria-disabled={locked}
                    aria-label={lang === 'ru' ? item.name.ru : item.name.en}
                  >
                    {primary && <span className="equip-badge">{tx(lang, 'Основное', 'Primary')}</span>}
                    {secondary && (
                      <span className="equip-badge is-secondary">{tx(lang, 'Доп.', 'Secondary')}</span>
                    )}
                    {locked && (
                      <span className="gadget-tag is-locked">
                        {tx(lang, 'Требуется: Инженерия', 'Requires: Engineering')}
                      </span>
                    )}
                    <span className="equip-count">
                      ×{info.count}
                      {info.altCount !== null ? `/${info.altCount}` : ''}
                    </span>
                    <img
                      className={cx('equip-render', item.id === 'spy-camera' && 'is-compact')}
                      src={deployableImage(state, item)}
                      alt=""
                      draggable={false}
                    />
                    <span className="equip-cell-name">{lang === 'ru' ? item.name.ru : item.name.en}</span>
                    {secondary && <span className="equip-half">50%</span>}
                  </button>
                )
              })}
            </div>
          </section>

          <section className="equip-panel">
            <div className="equip-section-head">
              <div>
                <h3>{tx(lang, 'Метательное', 'Throwable')}</h3>
                <p className="equip-subnote">
                  {tx(lang, 'Слот гранаты или метательного предмета', 'Grenade or throwing weapon slot')}
                </p>
              </div>
            </div>

            <div className="equip-grid throw-grid">
              {THROWABLES.filter((item) => item.kind === 'throwable').map((item) => {
                const selected = item.id === state.throwable
                const active = hovered?.kind === 'throwable' && hovered.id === item.id
                const name = lang === 'ru' ? item.name.ru : item.name.en
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={cx('equip-cell', 'throw-cell', selected && 'is-selected', active && 'is-active')}
                    onClick={() => {
                      playSfx('equip')
                      onChange({ throwable: item.id })
                    }}
                    onMouseEnter={() => previewItem('throwable', item.id)}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => previewItem('throwable', item.id)}
                    onBlur={() => setHovered(null)}
                    aria-pressed={selected}
                    aria-label={name}
                  >
                    {selected && <span className="equip-badge">{tx(lang, 'Выбрано', 'Equipped')}</span>}
                    <span className="equip-count">×{item.capacity}</span>
                    <img className="equip-render" src={item.image} alt="" draggable={false} />
                    <span className="equip-cell-name">{name}</span>
                  </button>
                )
              })}
            </div>

            <div className="equip-gadget-head">
              <h4>{tx(lang, 'Гаджеты перков', 'Perk gadgets')}</h4>
              <p className="equip-subnote">
                {tx(lang, 'Выдаются автоматически активным перк-деком', 'Auto-equipped by the active perk deck')}
              </p>
            </div>

            <div className="equip-grid throw-grid">
              {THROWABLES.filter((item) => item.kind === 'gadget').map((item) => {
                const locked = Boolean(item.perk) && item.perk !== state.perk
                const selected = item.id === state.throwable
                const active = hovered?.kind === 'throwable' && hovered.id === item.id
                const name = lang === 'ru' ? item.name.ru : item.name.en
                const perk = item.perk ? PERK_BY_ID[item.perk] : undefined
                const perkName = perk ? (lang === 'ru' ? perk.name.ru : perk.name.en) : ''
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={cx(
                      'equip-cell',
                      'throw-cell',
                      'is-gadget',
                      selected && 'is-selected',
                      locked && 'is-locked',
                      active && 'is-active',
                    )}
                    onClick={() => {
                      if (locked) {
                        playSfx('error')
                        return
                      }
                      playSfx('equip')
                      onChange({ throwable: item.id })
                    }}
                    onContextMenu={(event) => event.preventDefault()}
                    onMouseEnter={() => previewItem('throwable', item.id)}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => previewItem('throwable', item.id)}
                    onBlur={() => setHovered(null)}
                    aria-pressed={selected}
                    aria-disabled={locked}
                    aria-label={name}
                  >
                    {selected && <span className="equip-badge">{tx(lang, 'Выбрано', 'Equipped')}</span>}
                    <span className={cx('gadget-tag', locked && 'is-locked')}>
                      {locked ? tx(lang, 'Закрыто', 'Locked') : perkName}
                    </span>
                    <img className="equip-render" src={item.image} alt="" draggable={false} />
                    <span className="equip-cell-name">{name}</span>
                    <span className="gadget-req">{perkName}</span>
                  </button>
                )
              })}
            </div>
          </section>
          </div>
        </div>

        <aside className="equip-panel equip-side" {...sideProps}>
          <div className="equip-scroll" data-scroll-blur>
          <section className="equip-panel equip-inspector">
            <span className="equip-kicker">
              {tx(lang, 'Инспектор снаряжения', 'Equipment inspector')}
            </span>

            {shownKind === 'equipment' ? (
              <>
                <div className="equip-insp-head">
                  <img className="equip-insp-render" src={deployableImage(state, equipDef)} alt={equipName} draggable={false} />
                  <div>
                    <h2>{equipName}</h2>
                    {equipAlt && <p className="equip-insp-alt">{equipAlt}</p>}
                    <span
                      className={cx(
                        'equip-status',
                        equipLocked
                          ? 'is-locked'
                          : equipSelected
                            ? 'is-selected'
                            : equipSecondary
                              ? 'is-secondary'
                              : 'is-available',
                      )}
                    >
                      {equipLocked
                        ? tx(lang, 'Требуется: Инженерия', 'Requires: Engineering')
                        : equipSelected
                          ? tx(lang, 'Основное', 'Primary')
                          : equipSecondary
                            ? tx(lang, 'Дополнительное · 50%', 'Secondary · 50%')
                            : tx(lang, 'Доступно', 'Available')}
                    </span>
                  </div>
                </div>

                <dl className="equip-facts">
                  <div>
                    <dt>{tx(lang, 'Количество', 'Amount')}</dt>
                    <dd>
                      {equipInfo.count}{' '}
                      {lang === 'ru'
                        ? pluralRu(equipInfo.count, equipDef.countLabel.ru)
                        : equipDef.countLabel.en[equipInfo.count === 1 ? 0 : 1]}
                    </dd>
                  </div>
                  {equipInfo.uses !== null && equipDef.usesNote && (
                    <div>
                      <dt>{tx(lang, 'Заряды', 'Charges')}</dt>
                      <dd>
                        {equipInfo.uses}{' '}
                        <span className="equip-unit">
                          · {lang === 'ru' ? equipDef.usesNote.ru : equipDef.usesNote.en}
                        </span>
                      </dd>
                    </div>
                  )}
                  {equipDef.damage !== undefined && (
                    <div>
                      <dt>{tx(lang, 'Урон', 'Damage')}</dt>
                      <dd>{equipDef.damage}</dd>
                    </div>
                  )}
                </dl>

                <p className="equip-desc">{lang === 'ru' ? equipDef.description.ru : equipDef.description.en}</p>
              </>
            ) : (
              <>
                <div className="equip-insp-head">
                  <img className="equip-insp-render" src={throwable.image} alt={throwName} draggable={false} />
                  <div>
                    <h2>{throwName}</h2>
                    {throwAlt && <p className="equip-insp-alt">{throwAlt}</p>}
                    <span
                      className={cx(
                        'equip-status',
                        throwLocked ? 'is-locked' : throwId === state.throwable ? 'is-selected' : 'is-available',
                      )}
                    >
                      {throwLocked
                        ? tx(lang, `Требуется: ${requiredPerkName}`, `Requires: ${requiredPerkName}`)
                        : throwId === state.throwable
                          ? tx(lang, 'Выбрано', 'Equipped')
                          : tx(lang, 'Доступно', 'Available')}
                    </span>
                  </div>
                </div>

                <dl className="equip-facts">
                  <div>
                    <dt>{tx(lang, 'Заряды', 'Charges')}</dt>
                    <dd>
                      {throwable.capacity}
                      {throwable.recovery === 'regen' &&
                        tx(
                          lang,
                          ` · +1 каждые ${throwable.cooldown} с`,
                          ` · +1 every ${throwable.cooldown} s`,
                        )}
                      {throwable.recovery === 'pickup' && tx(lang, ' · подбираются', ' · retrievable')}
                    </dd>
                  </div>
                  {throwable.damage !== undefined && (
                    <div>
                      <dt>{tx(lang, 'Урон', 'Damage')}</dt>
                      <dd>{throwable.damage}</dd>
                    </div>
                  )}
                  {throwable.cooldown !== undefined && (
                    <div>
                      <dt>{tx(lang, 'Кулдаун', 'Cooldown')}</dt>
                      <dd>{throwable.cooldown} {tx(lang, 'с', 's')}</dd>
                    </div>
                  )}
                  {throwable.splash !== undefined && (
                    <div>
                      <dt>{tx(lang, 'Радиус', 'Radius')}</dt>
                      <dd>{throwable.splash} {tx(lang, 'м', 'm')}</dd>
                    </div>
                  )}
                </dl>

                <p className="equip-desc">
                  {lang === 'ru' ? throwable.description.ru : throwable.description.en}
                </p>
              </>
            )}
          </section>

          <section className="equip-panel equip-build-panel">
            {showParams && (
              <div className="equip-params">
                <h3>{tx(lang, 'Параметры билда', 'Build parameters')}</h3>

                <div className="param">
                  <div className="param-head">
                    <label htmlFor="hp">{tx(lang, 'Текущее здоровье', 'Current health')}</label>
                    <span>{state.hpPercent}%</span>
                  </div>
                  <input
                    id="hp"
                    type="range"
                    min={1}
                    max={100}
                    value={state.hpPercent}
                    onChange={(e) => onChange({ hpPercent: Number(e.target.value) })}
                  />
                  <div className="param-presets">
                    {[1, 30, 100].map((value) => (
                      <button
                        key={value}
                        type="button"
                        className={cx(state.hpPercent === value && 'is-active')}
                        onClick={() => onChange({ hpPercent: value })}
                      >
                        {value}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className={cx('equip-live-stats', showParams && 'has-divider')}>
              <StatsSummary stats={stats} lang={lang} />
            </div>
          </section>
          </div>
        </aside>
      </div>
    </div>
  )
}
