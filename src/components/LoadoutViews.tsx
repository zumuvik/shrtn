import { useMemo, useState } from 'react'
import { ARMORS, EQUIPMENT, PERK_BY_ID, PERKS, THROWABLES, THROWABLE_BY_ID, type PerkDef } from '../data/perks'
import { getLevel } from '../lib/build'
import { deployableImage, deployableStats, equipmentLocked, hasSecondSlot } from '../lib/equipment'
import { armorBreakdown, lowBlowCrit, sneakyBastardDodge, type ArmorStatKey, type Stats } from '../lib/stats'
import type { BuildState, Lang } from '../lib/types'
import { PerkCardIcon } from './PerkCardIcon'
import { StatsSummary } from './SkillTreeView'
import { cx, tx } from './UI'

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
  const [preview, setPreview] = useState<{ deck: string; tier: number } | null>(null)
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
  const previewDeck = preview ? PERKS.find((p) => p.id === preview.deck) : null
  const shownDeck = previewDeck ?? perk
  const shownCard =
    (preview ? shownDeck.cards.find((c) => c.tier === preview.tier) : undefined) ??
    shownDeck.cards.find((c) => c.tier === 1) ??
    shownDeck.cards[0]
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
          <span className="perks-count">
            {decks.length} / {PERKS.length}
          </span>
        </div>

        <div className="perks-scroll">
          {decks.map((p) => {
            const active = p.id === state.perk
            return (
              <div
                key={p.id}
                className={cx('perk-row', active && 'is-active')}
                onClick={() => onChange(p.id, 9)}
              >
                <div className="perk-row-head">
                  <span className="perk-row-name">{lang === 'ru' ? p.name.ru : p.name.en}</span>
                  {active && (
                    <span className="perk-row-badge">{tx(lang, 'АКТИВЕН', 'ACTIVE')}</span>
                  )}
                  {active && (
                    <span className="perk-row-count">{state.perkCards} / 9</span>
                  )}
                  <span className="perk-row-tag">{deckTag(p, lang)}</span>
                </div>
                <div className="perk-row-cards" onMouseLeave={() => setPreview(null)}>
                  {p.cards.map((card) => {
                    const unlocked = active && card.tier <= state.perkCards
                    return (
                      <button
                        key={card.tier}
                        type="button"
                        className={cx(
                          'perk-play-card',
                          unlocked && 'is-unlocked',
                          !unlocked && 'is-locked',
                          preview?.deck === p.id && preview.tier === card.tier && 'is-preview',
                        )}
                        onMouseEnter={() => setPreview({ deck: p.id, tier: card.tier })}
                        onFocus={() => setPreview({ deck: p.id, tier: card.tier })}
                        onBlur={() => setPreview(null)}
                        onClick={(e) => {
                          e.stopPropagation()
                          onChange(p.id, card.tier)
                          setPreview({ deck: p.id, tier: card.tier })
                        }}
                        aria-label={`${tx(lang, 'Карта', 'Card')} ${card.tier}: ${
                          lang === 'ru' ? card.nameRu ?? card.name : card.name
                        }`}
                        aria-pressed={unlocked}
                      >
                        <PerkCardIcon deckId={p.id} tier={card.tier} />
                        <span className="perk-play-card-num">
                          {String(card.tier).padStart(2, '0')}
                        </span>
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

      <aside className="perks-inspector">
        <div className="perks-insp-head">
          <span className="perks-insp-kicker">{tx(lang, 'ПЕРК-ДЕК', 'PERK DECK')}</span>
          <h2>{lang === 'ru' ? perk.name.ru : perk.name.en}</h2>
          <p>{lang === 'ru' ? perk.summary.ru : perk.summary.en}</p>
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
        </div>

        <div className="perks-insp-stats">
          <StatsSummary stats={stats} state={state} lang={lang} />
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
  const [hovered, setHovered] = useState<string | null>(null)
  const ironManAced = getLevel(state, 'iron-man') === 2
  const shownId = hovered ?? state.armor
  const shown = ARMORS.find((a) => a.id === shownId) ?? ARMORS[0]
  const breakdown = useMemo(() => armorBreakdown(state, shown), [state, shown])
  const shownName = lang === 'ru' ? shown.name.ru : shown.name.en
  const altName = lang === 'ru' ? shown.name.en : shown.name.ru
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
                    if (!locked) onChange(a.id)
                  }}
                  onMouseEnter={() => setHovered(a.id)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(a.id)}
                  onBlur={() => setHovered(null)}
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

        <aside className="armor-inspector">
          <div className="armor-insp-head">
            <span className="armor-insp-kicker">{tx(lang, 'Инспектор брони', 'Armor inspector')}</span>
            <h2>{shownName}</h2>
            <p className="armor-insp-alt">{altName}</p>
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
  const secondSlot = hasSecondSlot(state)
  const secondEnabled = secondSlot && Boolean(state.equipment2)

  const shownKind = hovered?.kind ?? 'equipment'
  const equipId = hovered?.kind === 'equipment' ? hovered.id : state.equipment
  const throwId = hovered?.kind === 'throwable' ? hovered.id : state.throwable
  const equipInfo = deployableStats(state, equipId, equipId === state.equipment2)
  const equipDef = equipInfo.def
  const equipName = lang === 'ru' ? equipDef.name.ru : equipDef.name.en
  const equipAlt = lang === 'ru' ? equipDef.name.en : equipDef.name.ru
  const equipSelected = equipId === state.equipment
  const equipSecondary = equipId === state.equipment2
  const equipLocked = equipmentLocked(state, equipDef)

  const throwable = THROWABLE_BY_ID[throwId] ?? THROWABLE_BY_ID[state.throwable]
  const throwName = lang === 'ru' ? throwable.name.ru : throwable.name.en
  const throwAlt = lang === 'ru' ? throwable.name.en : throwable.name.ru
  const throwLocked = Boolean(throwable.perk) && throwable.perk !== state.perk
  const requiredPerk = throwable.perk ? PERK_BY_ID[throwable.perk] : undefined
  const requiredPerkName = requiredPerk
    ? lang === 'ru'
      ? requiredPerk.name.ru
      : requiredPerk.name.en
    : ''

  const lowBlow = lowBlowCrit(state)
  const sneaky = sneakyBastardDodge(state)
  const berserkerTaken = stats.berserkerRanged > 0 || stats.berserkerMelee > 0

  const toggleSecond = () => {
    if (!secondSlot) return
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
    if (!def || equipmentLocked(state, def)) return
    if (id === state.equipment2) onChange({ equipment: id, equipment2: '' })
    else onChange({ equipment: id })
  }

  const assignSecondary = (id: string) => {
    if (!secondSlot || id === state.equipment) return
    const def = EQUIPMENT.find((item) => item.id === id)
    if (!def || equipmentLocked(state, def)) return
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
          <div className="equip-scroll">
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
                    onMouseEnter={() => setHovered({ kind: 'equipment', id: item.id })}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => setHovered({ kind: 'equipment', id: item.id })}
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
                      className="equip-render"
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
                    onClick={() => onChange({ throwable: item.id })}
                    onMouseEnter={() => setHovered({ kind: 'throwable', id: item.id })}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => setHovered({ kind: 'throwable', id: item.id })}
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
                      if (!locked) onChange({ throwable: item.id })
                    }}
                    onContextMenu={(event) => event.preventDefault()}
                    onMouseEnter={() => setHovered({ kind: 'throwable', id: item.id })}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => setHovered({ kind: 'throwable', id: item.id })}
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

        <aside className="equip-panel equip-side">
          <div className="equip-scroll">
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
                    <p className="equip-insp-alt">{equipAlt}</p>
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
                    <p className="equip-insp-alt">{throwAlt}</p>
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
                      {throwable.reusable ? tx(lang, ' · восстанавливаются', ' · recharging') : ''}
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
            <div className="equip-params">
              <h3>{tx(lang, 'Параметры билда', 'Build parameters')}</h3>

              <div className="param">
                <div className="param-head">
                  <label htmlFor="detection">{tx(lang, 'Риск обнаружения', 'Detection risk')}</label>
                  <span>{state.detection}</span>
                </div>
                <input
                  id="detection"
                  type="range"
                  min={3}
                  max={75}
                  value={state.detection}
                  onChange={(e) => onChange({ detection: Number(e.target.value) })}
                />
                <div className="param-presets">
                  {[3, 23, 75].map((value) => (
                    <button
                      key={value}
                      type="button"
                      className={cx(state.detection === value && 'is-active')}
                      onClick={() => onChange({ detection: value })}
                    >
                      {value}
                    </button>
                  ))}
                </div>
                <p className="param-caption">
                  {lowBlow.chance > 0
                    ? tx(lang, `«Ниже пояса»: +${lowBlow.chance}% крит`, `Low Blow: +${lowBlow.chance}% crit`)
                    : tx(lang, '«Ниже пояса» не взят — крит от риска 0%', 'Low Blow not taken — 0% crit from risk')}
                  <br />
                  {sneaky > 0
                    ? tx(lang, `«Подлый ублюдок»: +${sneaky}% уклон`, `Sneaky Bastard: +${sneaky}% dodge`)
                    : tx(lang, '«Подлый ублюдок» не взят — уклон 0%', 'Sneaky Bastard not taken — 0% dodge')}
                </p>
              </div>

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
                <p className="param-caption">
                  {stats.yakuza.active && (
                    <>
                      <span className="param-line">
                        {tx(
                          lang,
                          `Якудза (${state.hpPercent}% ХП): +${stats.yakuza.speedPct}% скорость, +${stats.yakuza.armorRecoveryPct}% восст. брони`,
                          `Yakuza (${state.hpPercent}% HP): +${stats.yakuza.speedPct}% speed, +${stats.yakuza.armorRecoveryPct}% armor recovery`,
                        )}
                      </span>
                      {berserkerTaken && <br />}
                    </>
                  )}
                  {berserkerTaken
                    ? tx(
                        lang,
                        `Берсерк: +${stats.berserkerRanged}% стрелковое / +${stats.berserkerMelee}% ближний бой`,
                        `Berserker: +${stats.berserkerRanged}% ranged / +${stats.berserkerMelee}% melee`,
                      )
                    : !stats.yakuza.active
                      ? tx(lang, '«Берсерк» и «Якудза» не активны', 'Berserker and Yakuza are inactive')
                      : null}
                </p>
              </div>
            </div>

            <div className="equip-live-stats">
              <StatsSummary stats={stats} state={state} lang={lang} />
            </div>
          </section>
          </div>
        </aside>
      </div>
    </div>
  )
}
