import { useMemo, useState } from 'react'
import { PERKS } from '../data/perks'
import { PRESETS, presetToBuild, type PresetBuild } from '../data/presets'
import { totalPoints } from '../lib/build'
import type { RemoteBuild } from '../lib/api'
import type { BuildState, Lang } from '../lib/types'
import { cx, tx, HeartIcon, EyeIcon, SearchIcon, SectionTitle, Select } from './UI'

type Entry =
  | { kind: 'preset'; preset: PresetBuild; key: string }
  | { kind: 'remote'; remote: RemoteBuild; key: string }

const perkName = (id: string, lang: Lang) => {
  const p = PERKS.find((x) => x.id === id)
  return p ? (lang === 'ru' ? p.name.ru : p.name.en) : id
}

export function BuildsView({
  lang,
  remote,
  onOpen,
  onLike,
  onPublishClick,
  backendDown,
}: {
  lang: Lang
  remote: RemoteBuild[]
  onOpen: (build: BuildState, viewId?: string) => void
  onLike: (id: string) => void
  onPublishClick: () => void
  backendDown: boolean
}) {
  const [perk, setPerk] = useState('all')
  const [style, setStyle] = useState('all')
  const [difficulty, setDifficulty] = useState('all')
  const [query, setQuery] = useState('')

  const entries = useMemo<Entry[]>(() => {
    const all: Entry[] = [
      ...PRESETS.map((preset) => ({ kind: 'preset' as const, preset, key: preset.id })),
      ...remote.map((r) => ({ kind: 'remote' as const, remote: r, key: r.id })),
    ]
    const q = query.trim().toLowerCase()
    return all.filter((entry) => {
      const base =
        entry.kind === 'preset'
          ? {
              perk: entry.preset.perk,
              style: entry.preset.style,
              difficulties: entry.preset.difficulties,
              name: `${entry.preset.name.en} ${entry.preset.name.ru}`,
              weapons: entry.preset.weapons.map((w) => w.weapon).join(' '),
              tags: entry.preset.tags.join(' '),
            }
          : {
              perk: entry.remote.build.perk,
              style: entry.remote.style,
              difficulties: entry.remote.difficulties,
              name: entry.remote.name,
              weapons: entry.remote.weapons.join(' '),
              tags: entry.remote.tags.join(' '),
            }
      if (perk !== 'all' && base.perk !== perk) return false
      if (style !== 'all' && base.style !== style) return false
      if (difficulty !== 'all' && !base.difficulties.includes(difficulty)) return false
      if (q && !`${base.name} ${base.weapons} ${base.tags}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [remote, perk, style, difficulty, query])

  return (
    <div className="fade-in">
      <div className="panel mb-4 p-3">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[150px] flex-1">
            <SectionTitle>{tx(lang, 'Поиск', 'Search')}</SectionTitle>
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tx(lang, 'Название, оружие, тег…', 'Name, weapon, tag…')}
                className="w-full rounded-none border border-line bg-panel-2 py-2 pl-8 pr-3 text-xs text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-neon/60"
              />
            </div>
          </div>
          <div className="w-[170px]">
            <SectionTitle>{tx(lang, 'Перк', 'Perk')}</SectionTitle>
            <Select value={perk} onChange={setPerk} ariaLabel={tx(lang, 'Перк', 'Perk')}>
              <option value="all">{tx(lang, 'Все перки', 'All perks')}</option>
              {PERKS.map((p) => (
                <option key={p.id} value={p.id}>
                  {lang === 'ru' ? p.name.ru : p.name.en}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-[140px]">
            <SectionTitle>{tx(lang, 'Стиль', 'Style')}</SectionTitle>
            <Select value={style} onChange={setStyle} ariaLabel={tx(lang, 'Стиль', 'Style')}>
              <option value="all">{tx(lang, 'Любой', 'Any')}</option>
              <option value="loud">{tx(lang, 'Loud', 'Loud')}</option>
              <option value="stealth">{tx(lang, 'Stealth', 'Stealth')}</option>
            </Select>
          </div>
          <div className="w-[130px]">
            <SectionTitle>{tx(lang, 'Сложность', 'Difficulty')}</SectionTitle>
            <Select value={difficulty} onChange={setDifficulty} ariaLabel={tx(lang, 'Сложность', 'Difficulty')}>
              <option value="all">{tx(lang, 'Любая', 'Any')}</option>
              <option value="DW">Death Wish</option>
              <option value="DSOD">DSOD</option>
            </Select>
          </div>
          <button
            type="button"
            onClick={onPublishClick}
            className="ml-auto rounded-none border border-gold/45 bg-gold/10 px-3 py-2 text-xs font-semibold text-gold transition hover:border-gold/80"
          >
            + {tx(lang, 'Свой билд', 'Publish build')}
          </button>
        </div>
        <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
          <span>
            {entries.length} {tx(lang, 'билдов', 'builds')} · {tx(lang, 'мета + сообщество', 'meta + community')}
          </span>
          {backendDown && (
            <span className="text-rose-300/80">
              {tx(lang, 'API недоступен — показаны только готовые билды', 'API offline — showing curated builds only')}
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {entries.map((entry) => (
          <BuildCard key={entry.key} entry={entry} lang={lang} onOpen={onOpen} onLike={onLike} />
        ))}
      </div>

      {entries.length === 0 && (
        <div className="panel px-4 py-10 text-center text-sm text-slate-400">
          {tx(lang, 'Ничего не найдено. Сбросьте фильтры.', 'Nothing matches. Clear the filters.')}
        </div>
      )}
    </div>
  )
}

function BuildCard({
  entry,
  lang,
  onOpen,
  onLike,
}: {
  entry: Entry
  lang: Lang
  onOpen: (build: BuildState, viewId?: string) => void
  onLike: (id: string) => void
}) {
  const data =
    entry.kind === 'preset'
      ? {
          name: lang === 'ru' ? entry.preset.name.ru : entry.preset.name.en,
          perk: entry.preset.perk,
          style: entry.preset.style,
          difficulties: entry.preset.difficulties,
          weapons: entry.preset.weapons.map((w) => w.weapon),
          guide: lang === 'ru' ? entry.preset.guide.ru : entry.preset.guide.en,
          tags: entry.preset.tags,
          build: presetToBuild(entry.preset),
          likes: null as number | null,
          views: null as number | null,
          author: 'PD2 META',
          remoteId: null as string | null,
        }
      : {
          name: entry.remote.name,
          perk: entry.remote.build.perk,
          style: entry.remote.style,
          difficulties: entry.remote.difficulties,
          weapons: entry.remote.weapons,
          guide: entry.remote.description,
          tags: entry.remote.tags,
          build: entry.remote.build,
          likes: entry.remote.likes,
          views: entry.remote.views,
          author: entry.remote.author || 'anon',
          remoteId: entry.remote.id,
        }

  const points = totalPoints(data.build)

  return (
    <article className="panel clip-corner flex flex-col p-3.5 transition hover:border-[#2f4a6b]">
      <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[9px] font-semibold uppercase tracking-wider">
        <span className="rounded-none bg-[#00d4ff]/12 px-1.5 py-0.5 text-[#7de9ff]">{perkName(data.perk, lang)}</span>
        <span
          className={cx(
            'rounded-none px-1.5 py-0.5',
            data.style === 'loud' ? 'bg-rose-500/15 text-rose-300' : 'bg-teal-500/15 text-teal-300',
          )}
        >
          {data.style}
        </span>
        {data.difficulties.map((d) => (
          <span key={d} className="rounded-none bg-gold/12 px-1.5 py-0.5 text-gold/90">
            {d}
          </span>
        ))}
        <span className="ml-auto font-mono text-[10px] normal-case text-slate-500">{points} pts</span>
      </div>

      <h3 className="mb-1 text-[15px] font-bold leading-tight text-white">{data.name}</h3>
      <div className="mb-2 text-[10px] uppercase tracking-wider text-slate-500">
        {data.author}
        {data.likes !== null && (
          <span className="ml-2 inline-flex items-center gap-2 normal-case tracking-normal">
            <span className="inline-flex items-center gap-1">
              <HeartIcon className="h-3 w-3" filled /> {data.likes}
            </span>
            <span className="inline-flex items-center gap-1">
              <EyeIcon className="h-3 w-3" /> {data.views ?? 0}
            </span>
          </span>
        )}
      </div>

      <div className="mb-2 flex flex-wrap gap-1">
        {data.weapons.slice(0, 4).map((w) => (
          <span key={w} className="rounded-none border border-line bg-[#0b111c] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
            {w}
          </span>
        ))}
      </div>

      <p className="mb-3 line-clamp-3 text-[11.5px] leading-snug text-slate-400">{data.guide}</p>

      <div className="mt-auto flex items-center gap-2">
        <button
          type="button"
          onClick={() => onOpen(data.build, data.remoteId ?? undefined)}
          className="flex-1 rounded-none border border-neon/40 bg-neon/10 px-2 py-2 text-[11px] font-semibold text-[#9ceeff] transition hover:border-neon/80 hover:bg-neon/15"
        >
          {tx(lang, 'Открыть в калькуляторе', 'Open in calculator')}
        </button>
        {data.remoteId && (
          <button
            type="button"
            onClick={() => onLike(data.remoteId!)}
            title={tx(lang, 'Лайк', 'Like')}
            className="rounded-none border border-line p-2 text-slate-400 transition hover:border-rose-400/60 hover:text-rose-300"
          >
            <HeartIcon className="h-4 w-4" />
          </button>
        )}
      </div>
    </article>
  )
}
