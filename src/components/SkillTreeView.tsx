import { useEffect, useMemo, useRef, useState } from 'react'
import {
  SKILL_BY_ID,
  SUBTREE_BY_SKILL,
  TIER_COST,
  TREES,
  tierThreshold,
  type SkillDef,
  type TreeDef,
} from '../data/skills'
import { getLevel, subtreeFillPercent, subtreePoints, subtreePointsBelow } from '../lib/build'
import { nudgeStage } from '../lib/motion'
import { playSfx } from '../lib/sfx'
import type { Stats } from '../lib/stats'
import type { BuildState, Lang, SkillLevel } from '../lib/types'
import { Glyph } from './Glyph'
import { SkillIcon } from './SkillIcon'
import { cx, tx } from './UI'

function SkillSlot({
  def,
  level,
  locked,
  lang,
  onHover,
  onCycle,
  onDowngrade,
}: {
  def: SkillDef
  level: SkillLevel
  locked: boolean
  lang: Lang
  onHover: () => void
  onCycle: () => void
  onDowngrade: () => void
}) {
  const name = lang === 'ru' ? def.ru.name : def.en.name
  return (
    <button
      type="button"
      className={cx('skill-slot', level === 1 && 'is-basic', level === 2 && 'is-aced', locked && 'is-locked')}
      onMouseEnter={onHover}
      onFocus={onHover}
      onClick={onCycle}
      onContextMenu={(e) => {
        e.preventDefault()
        onDowngrade()
      }}
      aria-label={`${name}${locked ? ' — locked' : ''}`}
      title={name}
    >
      <span className="skill-badge">
        {level === 2 && (
          <span className="ace-card" aria-hidden>
            <Glyph name="spade" className="ace-spade" />
          </span>
        )}
        <SkillIcon id={def.id} size={46} className="skill-glyph" />
        {locked && <Glyph name="lock" className="lock-glyph" solid />}
      </span>
      <span className="skill-name">{name}</span>
    </button>
  )
}

function SubtreeColumn({
  subtree,
  state,
  lang,
  hovered,
  setHovered,
  onCycle,
  onDowngrade,
}: {
  subtree: TreeDef['subtrees'][number]
  state: BuildState
  lang: Lang
  hovered: string | null
  setHovered: (id: string | null) => void
  onCycle: (id: string) => void
  onDowngrade: (id: string) => void
}) {
  const pts = subtreePoints(state, subtree.id)
  const fill = subtreeFillPercent(pts, state.infamy)
  const tiers = useMemo(
    () =>
      ([4, 3, 2, 1] as const).map((tier) => ({
        tier,
        skills: subtree.skills.filter((skill) => skill.tier === tier),
      })),
    [subtree],
  )

  return (
    <section className="skill-column" style={{ ['--fill' as string]: `${fill}%` }}>
      <div className="tier-stack">
        <span className="column-fill" aria-hidden />
        {tiers.map(({ tier, skills }) => {
          const below = subtreePointsBelow(state, subtree.id, tier)
          const required = tierThreshold(tier, state.infamy)
          return (
            <div key={tier} className="tier-band">
              <span className="tier-marker" aria-hidden>
                <em>{String(required).padStart(3, '0')}</em>
                <i />
              </span>
              <div className={cx('tier-row', skills.length === 1 ? 'is-single' : 'is-double')}>
                {skills.map((def) => (
                  <SkillSlot
                    key={def.id}
                    def={def}
                    level={getLevel(state, def.id)}
                    locked={below < required}
                    lang={lang}
                    onHover={() => {
                      playSfx('hover')
                      setHovered(def.id)
                    }}
                    onCycle={() => onCycle(def.id)}
                    onDowngrade={() => onDowngrade(def.id)}
                  />
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <footer className={cx('col-footer', hovered && SUBTREE_BY_SKILL[hovered] === subtree.id && 'is-hot')}>
        <span className="col-name">{lang === 'ru' ? subtree.name.ru : subtree.name.en}</span>
        <span className="col-points">{pts}</span>
      </footer>
    </section>
  )
}

function statValueNodes(value: string) {
  return value
    .split(/(\+\d+(?:\.\d+)?%)/)
    .filter((part) => part !== '')
    .map((part, index) =>
      /^\+\d+(?:\.\d+)?%$/.test(part) ? (
        <em key={index} className="stat-bonus">
          {part}
        </em>
      ) : (
        <span key={index}>{part}</span>
      ),
    )
}

export function StatsSummary({ stats, lang }: { stats: Stats; lang: Lang }) {
  const rows: Array<[string, string]> = [
    [tx(lang, 'Здоровье', 'Health'), `${stats.hp}`],
    [tx(lang, 'Броня', 'Armor'), `${stats.armor}`],
    [tx(lang, 'Крит', 'Crit'), `${stats.critChance}%`],
    [tx(lang, 'Уклон', 'Dodge'), `${stats.dodge}%`],
    [
      tx(lang, 'Скорость', 'Speed'),
      `${stats.speed.toFixed(1)}${stats.speedBonusPct > 0 ? ` (+${stats.speedBonusPct}%)` : ''}`,
    ],
    [
      tx(lang, 'Восст. брони', 'Armor recovery'),
      stats.armorRecoveryBonus > 0 ? `+${stats.armorRecoveryBonus}%` : '—',
    ],
  ]
  rows.push(
    [
      tx(lang, 'Берсерк', 'Berserker'),
      stats.berserkerMelee > 0 && stats.berserkerRanged > 0
        ? lang === 'ru'
          ? `огн. +${stats.berserkerRanged}% · ближ. +${stats.berserkerMelee}%`
          : `+${stats.berserkerRanged}% gun · +${stats.berserkerMelee}% melee`
        : stats.berserkerMelee > 0
          ? tx(lang, `+${stats.berserkerMelee}% ближ.`, `+${stats.berserkerMelee}% melee`)
          : '—',
    ],
    [tx(lang, 'Риск обнаружения', 'Detection risk'), `${stats.detection}`],
  )

  return (
    <div className="stats-block">
      <div className="stats-title">{tx(lang, 'Живые статы', 'Live stats')}</div>
      <dl className="stats-grid">
        {rows.map(([label, value]) => (
          <div key={label} className="stat-row">
            <dt>{label}</dt>
            <dd>{statValueNodes(value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function SkillTreeView({
  state,
  lang,
  points,
  stats,
  motion = true,
  onCycle,
  onDowngrade,
  onResetTree,
  onResetAllTrees,
  onSetInfamy,
}: {
  state: BuildState
  lang: Lang
  points: number
  stats: Stats
  motion?: boolean
  onCycle: (id: string) => void
  onDowngrade: (id: string) => void
  onResetTree: (treeId: string) => void
  onResetAllTrees: () => void
  onSetInfamy: (value: boolean) => void
}) {
  const [treeId, setTreeId] = useState(TREES[0].id)
  const [hovered, setHovered] = useState<string | null>(null)
  // Clicking a skill pins its description; the pointer crossing other slots on
  // the way to the panel used to rewrite the text being read.
  const [pinned, setPinned] = useState<string | null>(null)
  const [last, setLast] = useState<string | null>(null)
  const readingRef = useRef(false)
  const hoverSkill = (id: string | null) => {
    if (readingRef.current) return
    setHovered(id)
    if (id) setLast(id)
  }
  const cyclePinned = (id: string) => {
    setPinned((prev) => (prev === id ? null : id))
    setLast(id)
    onCycle(id)
  }
  const panelProps = {
    onMouseEnter: () => {
      readingRef.current = true
    },
    onMouseLeave: () => {
      readingRef.current = false
      setHovered(null)
    },
  }
  const stageRef = useRef<HTMLDivElement | null>(null)
  const firstTree = useRef(true)
  const treeIndex = useRef(TREES.findIndex((t) => t.id === TREES[0].id))
  useEffect(() => {
    const next = TREES.findIndex((t) => t.id === treeId)
    if (firstTree.current) {
      firstTree.current = false
      treeIndex.current = next
      return
    }
    const dir: 1 | -1 = next >= treeIndex.current ? 1 : -1
    treeIndex.current = next
    if (motion) nudgeStage(stageRef.current, dir)
  }, [treeId, motion])
  const tree = TREES.find((t) => t.id === treeId) ?? TREES[0]
  const focusId = pinned ?? hovered ?? last
  const skill = focusId ? SKILL_BY_ID[focusId] ?? null : null
  const remaining = Math.max(0, 120 - points)
  const level = skill ? getLevel(state, skill.id) : 0
  const subtree = skill ? tree.subtrees.find((s) => s.id === SUBTREE_BY_SKILL[skill.id]) : null
  const [baseCost, aceAdd] = skill ? TIER_COST[skill.tier] : [0, 0]

  return (
    <div className="skill-layout" ref={stageRef}>
      <section className="tree-main">
        <div className="tree-tabs">
          <div className="tree-tabs-row" role="tablist" aria-label={tx(lang, 'Деревья навыков', 'Skill trees')}>
            {TREES.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={t.id === tree.id}
                className={cx('tree-tab', t.id === tree.id && 'is-active')}
                onMouseEnter={() => playSfx('hover')}
                onClick={() => {
                  if (t.id === tree.id) return
                  playSfx('tab')
                  setTreeId(t.id)
                  setHovered(null)
                  setPinned(null)
                  setLast(null)
                }}
              >
                {lang === 'ru' ? t.name.ru : t.name.en}
              </button>
            ))}
          </div>
          <div className="tree-actions">
            <button type="button" className="reset-tree" onClick={() => onResetTree(tree.id)}>
              {tx(lang, 'Сбросить дерево', 'Reset tree')}
            </button>
            <button type="button" className="reset-tree is-wide" onClick={onResetAllTrees}>
              {tx(lang, 'Сбросить все деревья', 'Reset all trees')}
            </button>
          </div>
        </div>

        <div className="skill-columns">
          {tree.subtrees.map((sub) => (
            <SubtreeColumn
              key={sub.id}
              subtree={sub}
              state={state}
              lang={lang}
              hovered={focusId}
              setHovered={hoverSkill}
              onCycle={cyclePinned}
              onDowngrade={onDowngrade}
            />
          ))}
        </div>
      </section>

      <aside className="skill-panel" {...panelProps}>
        <div className="panel-head">
          <div className="points-left">
            <span>{tx(lang, 'ОЧКОВ НАВЫКОВ ОСТАЛОСЬ:', 'SKILL POINTS LEFT:')}</span>
            <strong>{remaining}</strong>
          </div>
          {pinned && (
            <button
              type="button"
              className="panel-release"
              onClick={() => setPinned(null)}
              title={tx(lang, 'Отпустить описание', 'Release the pinned description')}
            >
              {tx(lang, 'Откреплено', 'Pinned')}
            </button>
          )}
          <label className="infamy-toggle">
            <input
              type="checkbox"
              checked={state.infamy}
              onChange={(e) => onSetInfamy(e.target.checked)}
            />
            <span className="infamy-box" aria-hidden />
            <span>{tx(lang, 'Infamy II+', 'Infamy II+')}</span>
          </label>
        </div>

        <div className="panel-rule" />

        {skill && subtree ? (
          <div className="skill-detail">
            <div className="detail-kicker">
              {lang === 'ru' ? subtree.name.ru : subtree.name.en} ·{' '}
              {tx(lang, `РЯД ${skill.tier}`, `TIER ${skill.tier}`)}
            </div>
            <h2 className="detail-name">{lang === 'ru' ? skill.ru.name : skill.en.name}</h2>

            <div className={cx('detail-tier', level === 1 && 'is-bought')}>
              <h3>
                {tx(lang, 'БАЗОВЫЙ', 'BASIC')}
                <em>{tx(lang, `${baseCost} очк.`, `${baseCost} pt`)}</em>
              </h3>
              <p>{lang === 'ru' ? skill.ru.basic : skill.en.basic}</p>
            </div>

            <div className={cx('detail-tier', level === 2 && 'is-bought')}>
              <h3>
                {tx(lang, 'ПРО', 'ACED')}
                <em>{tx(lang, `${baseCost + aceAdd} очк.`, `${baseCost + aceAdd} pt`)}</em>
              </h3>
              <p>{lang === 'ru' ? skill.ru.aced : skill.en.aced}</p>
            </div>
          </div>
        ) : (
          <div className="skill-detail is-empty">
            <div className="detail-kicker">{lang === 'ru' ? tree.name.ru : tree.name.en}</div>
            <p className="detail-hint">
              {tx(
                lang,
                'Наведите на навык, чтобы прочитать базовую и ПРО-версию. ЛКМ — взять или улучшить, ПКМ — понизить.',
                'Hover a skill to read its Basic and Aced versions. LMB buys or upgrades, RMB downgrades.',
              )}
            </p>
            <p className="detail-hint muted">
              {tx(
                lang,
                'Ряды открываются по очкам, вложенным в подветку: 1 / 3 / 16 (18 без Infamy II+).',
                'Tiers unlock by points invested in the subtree: 1 / 3 / 16 (18 without Infamy II+).',
              )}
            </p>
          </div>
        )}

        <div className="panel-rule" />
        <StatsSummary stats={stats} lang={lang} />
      </aside>
    </div>
  )
}
