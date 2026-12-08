import { buildShareUrl } from '../lib/codec'
import type { Stats } from '../lib/stats'
import type { BuildState, Lang } from '../lib/types'
import { tx } from './UI'

export function ShareView({
  state,
  lang,
  points,
  stats,
  onCopy,
  onPublish,
  onResetSkills,
  onResetAll,
}: {
  state: BuildState
  lang: Lang
  points: number
  stats: Stats
  onCopy: () => void
  onPublish: () => void
  onResetSkills: () => void
  onResetAll: () => void
}) {
  const url = buildShareUrl(state)
  const rows: Array<[string, string]> = [
    [tx(lang, 'Очков вложено', 'Points spent'), `${points} / 120`],
    [tx(lang, 'Здоровье', 'Health'), `${stats.hp}`],
    [tx(lang, 'Броня (значение)', 'Armor (value)'), `${stats.armor}`],
    [tx(lang, 'Крит', 'Crit'), `${stats.critChance}%`],
    [tx(lang, 'Уклон', 'Dodge'), `${stats.dodge}%`],
    [tx(lang, 'Берсерк (стрелк./ближ.)', 'Berserker (ranged/melee)'), `${stats.berserkerRanged}% / ${stats.berserkerMelee}%`],
    [tx(lang, 'Риск обнаружения', 'Detection risk'), `${stats.detection}`],
    [tx(lang, 'Перк', 'Perk deck'), lang === 'ru' ? stats.perk.name.ru : stats.perk.name.en],
    [tx(lang, 'Тип брони', 'Armor type'), lang === 'ru' ? stats.armorDef.name.ru : stats.armorDef.name.en],
  ]

  return (
    <div className="share-layout">
      <div className="share-card">
        <h2>{tx(lang, 'Поделиться билдом', 'Share build')}</h2>
        <div className="share-link">
          <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Build URL" />
          <button type="button" className="btn" onClick={onCopy}>
            {tx(lang, 'Копировать', 'Copy')}
          </button>
        </div>
        <div className="share-actions">
          <button type="button" className="btn is-primary" onClick={onPublish}>
            {tx(lang, 'Опубликовать в каталоге', 'Publish to catalog')}
          </button>
          <button type="button" className="btn is-danger" onClick={onResetSkills}>
            {tx(lang, 'Сбросить навыки', 'Reset skills')}
          </button>
          <button type="button" className="btn is-danger" onClick={onResetAll}>
            {tx(lang, 'Сбросить всё', 'Reset everything')}
          </button>
        </div>
        <p className="loadout-hint" style={{ marginTop: 14 }}>
          {tx(
            lang,
            'Ссылка содержит полный билд. Каталог требует запущенный Go-сервер; без него билд остаётся доступен по ссылке.',
            'The link carries the whole build. The catalog needs the Go server; without it the build is still shareable by link.',
          )}
        </p>
      </div>

      <div className="share-card">
        <h2>{tx(lang, 'Сводка', 'Summary')}</h2>
        <dl className="stats-grid">
          {rows.map(([label, value]) => (
            <div key={label} className="stat-row">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
