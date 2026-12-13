import { useCallback, useEffect, useState } from 'react'
import { encodeBuild } from '../lib/codec'
import { hashShareUrl, shareLinkFor, type ShareLink } from '../lib/share'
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
  onCopy: (url: string) => void
  onPublish: () => void
  onResetSkills: () => void
  onResetAll: () => void
}) {
  const code = encodeBuild(state)
  const [link, setLink] = useState<ShareLink | null>(null)
  const [shortening, setShortening] = useState(true)

  // The long hash form is always ready, so the field is never empty while the
  // short-link request is in flight or when the API is offline.
  useEffect(() => {
    let alive = true
    setShortening(true)
    void shareLinkFor(state).then((next) => {
      if (!alive) return
      setLink(next)
      setShortening(false)
    })
    return () => {
      alive = false
    }
    // `code` is the state's fingerprint, so it is the only dependency that matters.
  }, [code]) // eslint-disable-line react-hooks/exhaustive-deps

  const url = link?.url ?? hashShareUrl(state)
  const isShort = link?.kind === 'short'
  const copy = useCallback(() => onCopy(url), [onCopy, url])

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
          <button type="button" className="btn is-primary" onClick={copy}>
            {tx(lang, 'Копировать', 'Copy')}
          </button>
        </div>

        <p className="share-note">
          {shortening
            ? tx(lang, 'Укорачиваю ссылку…', 'Shortening the link…')
            : isShort
              ? tx(
                  lang,
                  'Короткая ссылка хранится на сервере и открывает ровно этот билд.',
                  'This short link is stored on the server and opens exactly this build.',
                )
              : tx(
                  lang,
                  'Сервер коротких ссылок недоступен — ссылка самодостаточна и везёт весь билд в адресе.',
                  'Short-link service unavailable — this link is self-contained and carries the whole build in its address.',
                )}
        </p>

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
            'Ссылка содержит полный билд. Каталог требует запущенный Go-сервер; без него билд всё равно остаётся доступным по ссылке.',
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
