import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Jukebox, SoundControl } from './components/AudioControls'
import { BuildsView } from './components/BuildsView'
import { MenuBackdrop } from './components/MenuBackdrop'
import { ArmorView, EquipmentView, MeleeView, PerksView } from './components/LoadoutViews'
import { PublishDialog } from './components/PublishDialog'
import { ShareView } from './components/ShareView'
import { SkillTreeView } from './components/SkillTreeView'
import { Toast, cx, tx } from './components/UI'
import { SKILL_BY_ID, SUBTREE_BY_SKILL, tierThreshold } from './data/skills'
import { listBuilds, likeBuild, publishBuild, viewBuild, type PublishPayload, type RemoteBuild } from './lib/api'
import {
  canSetInfamy,
  cycleSkill,
  getLevel,
  normalizeLoadout,
  resetAll,
  resetTree,
  sanitizeBuild,
  setSkillLevel,
  subtreePointsBelow,
  totalPoints,
} from './lib/build'
import { encodeBuild, readBuildFromHash } from './lib/codec'
import { nudgeStage, supportsMotionFx } from './lib/motion'
import { installAudioUnlock, playSfx } from './lib/sfx'
import { shareLinkFor } from './lib/share'
import { computeStats } from './lib/stats'
import { useDirectionalBlur } from './lib/useDirectionalBlur'
import type { BuildState, Lang, SkillLevel } from './lib/types'
import { EMPTY_BUILD } from './lib/types'

// The full weapon dataset lives in its own chunk; the codec only needs ids.
const WeaponsView = lazy(() => import('./components/WeaponsView'))

type Tab = 'skills' | 'perks' | 'armor' | 'equipment' | 'weapons' | 'melee' | 'builds' | 'share'

const LANG_KEY = 'pd2.skilllab.lang'
const FX_KEY = 'pd2.skilllab.fx'

const TABS: Array<[Tab, string, string]> = [
  ['skills', 'Навыки', 'Skills'],
  ['perks', 'Перки', 'Perks'],
  ['armor', 'Броня', 'Armor'],
  ['equipment', 'Снаряжение', 'Equipment'],
  ['weapons', 'Оружие', 'Weapons'],
  ['melee', 'Ближний бой', 'Melee'],
  ['builds', 'Билды', 'Builds'],
  ['share', 'Поделиться', 'Share'],
]

export default function App() {
  const [lang, setLang] = useState<Lang>(() => {
    const stored = localStorage.getItem(LANG_KEY)
    return stored === 'en' ? 'en' : 'ru'
  })
  const [build, setBuild] = useState<BuildState>(() => sanitizeBuild(readBuildFromHash() ?? EMPTY_BUILD))
  const [tab, setTab] = useState<Tab>('skills')
  const [backdrop, setBackdrop] = useState({ key: 0, dir: 1 as 1 | -1 })
  // Touch and reduced-motion devices never see the blur at all, so the switch
  // must start off for them instead of promising an effect that will not run.
  const [fx, setFx] = useState(() => supportsMotionFx() && localStorage.getItem(FX_KEY) !== '0')
  const stageRef = useRef<HTMLDivElement | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [remote, setRemote] = useState<RemoteBuild[]>([])
  const [backendDown, setBackendDown] = useState(false)
  const [publishOpen, setPublishOpen] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [publishError, setPublishError] = useState<string | null>(null)

  const changeTab = useCallback(
    (next: Tab) => {
      if (next === tab) return
      const from = TABS.findIndex(([id]) => id === tab)
      const to = TABS.findIndex(([id]) => id === next)
      playSfx('tab')
      setBackdrop((prev) => ({ key: prev.key + 1, dir: to >= from ? 1 : -1 }))
      setTab(next)
    },
    [tab],
  )

  const firstMotion = useRef(true)
  useEffect(() => {
    if (firstMotion.current) {
      firstMotion.current = false
      return
    }
    if (fx) nudgeStage(stageRef.current, backdrop.dir)
  }, [backdrop, fx])

  useEffect(() => {
    localStorage.setItem(FX_KEY, fx ? '1' : '0')
  }, [fx])

  useEffect(() => installAudioUnlock(), [])

  useDirectionalBlur(fx)

  const activeLabel = TABS.find(([id]) => id === tab) ?? TABS[0]
  const points = useMemo(() => totalPoints(build), [build])
  const stats = useMemo(() => computeStats(build, points), [build, points])

  useEffect(() => {
    localStorage.setItem(LANG_KEY, lang)
    document.documentElement.lang = lang
  }, [lang])

  // keep the shareable hash in sync, without adding history entries
  useEffect(() => {
    const code = encodeBuild(build)
    const next = `${window.location.pathname}${window.location.search}#b=${code}`
    window.history.replaceState(null, '', next)
  }, [build])

  useEffect(() => {
    const onHash = () => {
      const restored = readBuildFromHash()
      if (restored) setBuild(sanitizeBuild(restored))
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const loadRemote = useCallback(async () => {
    try {
      const list = await listBuilds()
      setRemote(list.map((r) => ({ ...r, build: sanitizeBuild(r.build) })))
      setBackendDown(false)
    } catch {
      setBackendDown(true)
    }
  }, [])

  useEffect(() => {
    void loadRemote()
  }, [loadRemote])

  const notify = useCallback((message: string) => setToast(message), [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const handleCycle = (id: string) => {
    const result = cycleSkill(build, id)
    if (result.ok) {
      const nextLevel = getLevel(result.state, id)
      playSfx(nextLevel >= 2 ? 'skillAce' : nextLevel === 1 ? 'skillBasic' : 'refund')
      setBuild(result.state)
      return
    }
    playSfx('error')
    if (result.reason === 'points') {
      notify(tx(lang, 'Не хватает очков: максимум 120.', 'Not enough points: 120 max.'))
    } else if (result.reason === 'locked') {
      const subtreeId = SUBTREE_BY_SKILL[id]
      const tier = SKILL_BY_ID[id].tier
      const required = tierThreshold(tier, build.infamy)
      const invested = subtreePointsBelow(build, subtreeId, tier)
      notify(
        tx(
          lang,
          `Ряд закрыт: нужно ${required} очков в подветке (сейчас ${invested}).`,
          `Tier locked: ${required} pts required in the subtree (now ${invested}).`,
        ),
      )
    } else {
      notify(tx(lang, 'Сначала снимите верхние навыки.', 'Remove the higher-tier skills first.'))
    }
  }

  const handleDowngrade = (id: string) => {
    const level = getLevel(build, id)
    if (level === 0) return
    const result = setSkillLevel(build, id, (level - 1) as SkillLevel)
    if (result.ok) {
      playSfx('refund')
      setBuild(result.state)
      return
    }
    playSfx('error')
    notify(
      tx(
        lang,
        'Нельзя откатить: на этом навыке держится открытый верхний ряд.',
        'Cannot downgrade: a higher tier depends on these points.',
      ),
    )
  }

  const handleCopy = async (url?: string) => {
    // Without an explicit url, ask for the short form and fall back to the hash.
    const link = url ?? (await shareLinkFor(build)).url
    try {
      await navigator.clipboard.writeText(link)
      notify(tx(lang, 'Ссылка на билд скопирована.', 'Build link copied.'))
    } catch {
      notify(link)
    }
  }

  const handleOpen = (next: BuildState, viewId?: string) => {
    setBuild(sanitizeBuild(next))
    changeTab('skills')
    window.scrollTo({ top: 0, behavior: 'smooth' })
    if (viewId) {
      void viewBuild(viewId)
        .then((updated) =>
          setRemote((prev) => prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r))),
        )
        .catch(() => undefined)
    }
  }

  const handleLike = async (id: string) => {
    try {
      const updated = await likeBuild(id)
      setRemote((prev) => prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)))
    } catch {
      notify(tx(lang, 'Не удалось поставить лайк (API недоступен).', 'Like failed (API offline).'))
    }
  }

  const handlePublish = async (payload: PublishPayload) => {
    setPublishing(true)
    setPublishError(null)
    try {
      const created = await publishBuild(payload)
      setRemote((prev) => [{ ...created, build: sanitizeBuild(created.build) }, ...prev])
      setPublishOpen(false)
      changeTab('builds')
      setBackendDown(false)
      notify(tx(lang, 'Билд опубликован в каталоге.', 'Build published to the catalog.'))
    } catch (err) {
      setPublishError(
        tx(
          lang,
          `Не удалось опубликовать: ${err instanceof Error ? err.message : 'ошибка сети'}. Проверьте, что Go-сервер запущен.`,
          `Publish failed: ${err instanceof Error ? err.message : 'network error'}. Make sure the Go server is running.`,
        ),
      )
    } finally {
      setPublishing(false)
    }
  }

  const openPublish = () => {
    setPublishError(null)
    setPublishOpen(true)
  }

  return (
    <div className="app-shell">
      <MenuBackdrop transitionKey={backdrop.key} transitionDir={backdrop.dir} fxEnabled={fx} />
      <header className="app-top">
        <div className="top-frame">
          <button type="button" className="brand" onClick={() => changeTab('skills')}>
            <span>
              <span className="brand-title">S.H.R.T.N.</span>
              <span className="brand-sub">
                {tx(lang, 'Калькулятор билдов PAYDAY 2', 'PAYDAY 2 build calculator')}
              </span>
            </span>
          </button>

          <nav className="main-tabs" aria-label={tx(lang, 'Разделы', 'Sections')}>
            {TABS.map(([id, ru, en]) => (
              <button
                key={id}
                type="button"
                onClick={() => changeTab(id)}
                onMouseEnter={() => playSfx('hover')}
                aria-current={tab === id ? 'page' : undefined}
                className={cx('main-tab', tab === id && 'is-active')}
              >
                {tx(lang, ru, en)}
              </button>
            ))}
          </nav>

          <div className="top-tools">
            <div
              className={cx('top-points', tab === 'skills' && 'is-focused')}
              title={tx(lang, 'Очки навыков из 120', 'Skill points out of 120')}
            >
              <span>{tx(lang, 'навыки', 'skills')}</span>
              <strong>{points}</strong>
              <em>/120</em>
            </div>
            <button
              type="button"
              className="top-save"
              onClick={openPublish}
              onMouseEnter={() => playSfx('hover')}
              title={tx(
                lang,
                'Сохранить билд в каталоге и получить ссылку',
                'Save this build to the catalog and get a link',
              )}
            >
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                <path d="M3 2.5h8l2 2v9H3z" />
                <path d="M5.5 2.5v4h5v-4M5 13.5v-4h6v4" />
              </svg>
              <span>{tx(lang, 'Сохранить билд', 'Save build')}</span>
            </button>
            <div className="fx-switch" role="group" aria-label={tx(lang, 'Эффекты', 'Effects')}>
              <button
                type="button"
                aria-pressed={fx}
                aria-label={tx(lang, 'Визуальные эффекты', 'Visual effects')}
                title={tx(lang, 'Направленный блюр, параллакс, анимация фона', 'Directional blur, parallax, backdrop motion')}
                onClick={() => setFx((value) => !value)}
              >
                FX
              </button>
            </div>
            <SoundControl lang={lang} />
            <div className="lang-switch">
              {(['ru', 'en'] as const).map((l) => (
                <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l}>
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="app-main">
        <span className="section-ghost" key={tab} aria-hidden="true">
          {tx(lang, activeLabel[1], activeLabel[2])}
        </span>
        <div className="view-stage" ref={stageRef}>
        {tab === 'skills' && (
          <SkillTreeView
            state={build}
            lang={lang}
            points={points}
            stats={stats}
            motion={fx}
            onCycle={handleCycle}
            onDowngrade={handleDowngrade}
            onResetTree={(treeId) => {
              playSfx('refund')
              setBuild((prev) => resetTree(prev, treeId))
            }}
            onResetAllTrees={() => {
              playSfx('refund')
              setBuild((prev) => normalizeLoadout({ ...prev, skills: {} }))
              notify(
                tx(
                  lang,
                  'Все деревья сброшены, снаряжение сохранено.',
                  'All trees reset, loadout kept.',
                ),
              )
            }}
            onSetInfamy={(value) => {
              if (canSetInfamy(build, value)) {
                playSfx('equip')
                setBuild((prev) => normalizeLoadout({ ...prev, infamy: value }))
              } else {
                playSfx('error')
                notify(
                  tx(
                    lang,
                    'Нельзя отключить Infamy: в четвёртом ряду не хватит очков.',
                    'Cannot disable Infamy: a tier-4 skill would lose its support.',
                  ),
                )
              }
            }}
          />
        )}

        {tab === 'perks' && (
          <PerksView
            state={build}
            lang={lang}
            stats={stats}
            onChange={(perk, perkCards) =>
              setBuild((prev) => normalizeLoadout({ ...prev, perk, perkCards }))
            }
          />
        )}

        {tab === 'armor' && (
          <ArmorView
            state={build}
            lang={lang}
            onChange={(armor) => setBuild((prev) => normalizeLoadout({ ...prev, armor }))}
          />
        )}

        {tab === 'equipment' && (
          <EquipmentView
            state={build}
            lang={lang}
            stats={stats}
            onChange={(patch) => setBuild((prev) => normalizeLoadout({ ...prev, ...patch }))}
          />
        )}

        {tab === 'weapons' && (
          <Suspense
            fallback={
              <div className="loadout">
                <p className="melee-empty">
                  {tx(lang, 'Загрузка арсенала…', 'Loading arsenal…')}
                </p>
              </div>
            }
          >
            <WeaponsView
              state={build}
              lang={lang}
              stats={stats}
              onChange={(patch) => setBuild((prev) => normalizeLoadout({ ...prev, ...patch }))}
            />
          </Suspense>
        )}

        {tab === 'melee' && (
          <MeleeView
            state={build}
            lang={lang}
            stats={stats}
            onChange={(meleeId) => setBuild((prev) => normalizeLoadout({ ...prev, meleeId }))}
          />
        )}

        {tab === 'builds' && (
          <BuildsView
            lang={lang}
            remote={remote}
            onOpen={handleOpen}
            onLike={(id) => void handleLike(id)}
            onPublishClick={openPublish}
            backendDown={backendDown}
          />
        )}

        {tab === 'share' && (
          <ShareView
            state={build}
            lang={lang}
            points={points}
            stats={stats}
            onCopy={(url) => void handleCopy(url)}
            onPublish={openPublish}
            onResetSkills={() => {
              playSfx('refund')
              setBuild((prev) => normalizeLoadout({ ...prev, skills: {} }))
              notify(tx(lang, 'Навыки сброшены, снаряжение сохранено.', 'Skills reset, loadout kept.'))
            }}
            onResetAll={() => {
              playSfx('refund')
              setBuild(resetAll())
              notify(tx(lang, 'Билд сброшен.', 'Build reset.'))
            }}
          />
        )}
        </div>
      </main>

      {publishOpen && (
        <PublishDialog
          lang={lang}
          build={build}
          points={points}
          onClose={() => setPublishOpen(false)}
          onSubmit={(payload) => void handlePublish(payload)}
          submitting={publishing}
          error={publishError}
        />
      )}

      <Jukebox lang={lang} />

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}

    </div>
  )
}
