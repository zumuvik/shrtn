import { useEffect, useState } from 'react'
import type { PublishPayload } from '../lib/api'
import type { BuildState, Lang } from '../lib/types'
import { CloseIcon, tx } from './UI'

export function PublishDialog({
  lang,
  build,
  points,
  onClose,
  onSubmit,
  submitting,
  error,
}: {
  lang: Lang
  build: BuildState
  points: number
  onClose: () => void
  onSubmit: (payload: PublishPayload) => void
  submitting: boolean
  error: string | null
}) {
  const [name, setName] = useState('')
  const [author, setAuthor] = useState('')
  const [description, setDescription] = useState('')
  const [style, setStyle] = useState<'loud' | 'stealth'>('loud')
  const [difficulties, setDifficulties] = useState<string[]>(['DSOD'])
  const [tags, setTags] = useState('')
  const [weapons, setWeapons] = useState('')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const toggleDifficulty = (d: string) =>
    setDifficulties((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    onSubmit({
      name: name.trim(),
      author: author.trim() || 'anon',
      description: description.trim(),
      style,
      difficulties: difficulties.length ? difficulties : ['DSOD'],
      tags: tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8),
      weapons: weapons
        .split(',')
        .map((w) => w.trim())
        .filter(Boolean)
        .slice(0, 6),
      build,
    })
  }

  const inputClass =
    'w-full rounded-none border border-line bg-panel-2 px-3 py-2 text-xs text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-neon/60'

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/75 px-3 py-8 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="fade-in panel w-full max-w-xl p-4 shadow-2xl shadow-black/80"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">
              {tx(lang, 'Публикация билда', 'Publish build')}
            </h2>
            <p className="text-[11px] text-slate-500">
              {tx(lang, 'Уйдёт в общий каталог через Go API', 'Posted to the shared catalog via Go API')}
              {' · '}
              {points} pts
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tx(lang, 'Закрыть', 'Close')}
            className="rounded-none border border-line p-1 text-slate-400 transition hover:text-white"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="space-y-2.5">
          <label className="block">
            <span className="mb-1 block text-[10px] uppercase tracking-wider text-slate-500">
              {tx(lang, 'Название', 'Name')} *
            </span>
            <input
              autoFocus
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={tx(lang, 'Например, ANARCHIST SUIT DSOD', 'e.g. ANARCHIST SUIT DSOD')}
              className={inputClass}
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-[10px] uppercase tracking-wider text-slate-500">
                {tx(lang, 'Автор', 'Author')}
              </span>
              <input
                maxLength={40}
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="anon"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] uppercase tracking-wider text-slate-500">
                {tx(lang, 'Оружие через запятую', 'Weapons, comma separated')}
              </span>
              <input
                maxLength={120}
                value={weapons}
                onChange={(e) => setWeapons(e.target.value)}
                placeholder="AK17, 5/7 AP"
                className={inputClass}
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-[10px] uppercase tracking-wider text-slate-500">
              {tx(lang, 'Гайд / описание', 'Guide / description')}
            </span>
            <textarea
              rows={3}
              maxLength={600}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={tx(
                lang,
                'Как играть, ключевые взаимодействия, роль в команде…',
                'How to play, key interactions, team role…',
              )}
              className={inputClass}
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="mb-1 block text-[10px] uppercase tracking-wider text-slate-500">
                {tx(lang, 'Стиль', 'Style')}
              </span>
              <div className="flex gap-1.5">
                {(['loud', 'stealth'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStyle(s)}
                    className={
                      style === s
                        ? 'flex-1 rounded-none border border-neon/60 bg-neon/10 px-2 py-1.5 text-[11px] font-semibold text-[#9ceeff]'
                        : 'flex-1 rounded-none border border-line px-2 py-1.5 text-[11px] text-slate-400'
                    }
                  >
                    {s === 'loud' ? 'Loud' : 'Stealth'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="mb-1 block text-[10px] uppercase tracking-wider text-slate-500">
                {tx(lang, 'Сложность', 'Difficulty')}
              </span>
              <div className="flex gap-1.5">
                {['DW', 'DSOD'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDifficulty(d)}
                    className={
                      difficulties.includes(d)
                        ? 'flex-1 rounded-none border border-gold/60 bg-gold/10 px-2 py-1.5 text-[11px] font-semibold text-gold'
                        : 'flex-1 rounded-none border border-line px-2 py-1.5 text-[11px] text-slate-400'
                    }
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="block">
            <span className="mb-1 block text-[10px] uppercase tracking-wider text-slate-500">
              {tx(lang, 'Теги через запятую', 'Tags, comma separated')}
            </span>
            <input
              maxLength={120}
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder={tx(lang, 'crit, suit, LMG…', 'crit, suit, LMG…')}
              className={inputClass}
            />
          </label>
        </div>

        {error && (
          <div className="mt-3 rounded-none border border-rose-500/40 bg-rose-500/10 px-2.5 py-2 text-[11px] text-rose-200">
            {error}
          </div>
        )}

        <div className="mt-3 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-none border border-line px-3 py-2 text-xs text-slate-400"
          >
            {tx(lang, 'Отмена', 'Cancel')}
          </button>
          <button
            type="submit"
            disabled={submitting || !name.trim()}
            className="rounded-none border border-neon/60 bg-neon/15 px-3 py-2 text-xs font-semibold text-[#9ceeff] transition hover:bg-neon/20 disabled:opacity-40"
          >
            {submitting
              ? tx(lang, 'Публикуем…', 'Publishing…')
              : tx(lang, 'Опубликовать', 'Publish')}
          </button>
        </div>
      </form>
    </div>
  )
}
