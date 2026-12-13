import { useCallback, useEffect, useRef, useState } from 'react'
import { MUSIC_TRACKS, hasMusic } from '../data/music'
import { getSfxVolume, setSfxVolume } from '../lib/sfx'
import type { Lang } from '../lib/types'
import { cx, tx } from './UI'

const MUSIC_VOL_KEY = 'pd2.skilllab.music.volume'
const MUSIC_TRACK_KEY = 'pd2.skilllab.music.track'

function readStoredVolume(): number {
  const raw = Number(localStorage.getItem(MUSIC_VOL_KEY))
  return Number.isFinite(raw) && raw >= 0 && raw <= 1 ? raw : 0.35
}

function readStoredTrack(): number {
  const raw = Number(localStorage.getItem(MUSIC_TRACK_KEY))
  return Number.isInteger(raw) && raw >= 0 && raw < MUSIC_TRACKS.length ? raw : 0
}

/** Compact interface-volume regulator that replaces the old on/off toggle. */
export function SoundControl({ lang }: { lang: Lang }) {
  const [volume, setVolume] = useState(() => getSfxVolume())

  useEffect(() => {
    const refresh = () => setVolume(getSfxVolume())
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [])

  const apply = (next: number) => {
    setSfxVolume(next)
    setVolume(next)
  }

  const muted = volume <= 0.001

  return (
    <div className="sound-control" role="group" aria-label={tx(lang, 'Громкость интерфейса', 'Interface volume')}>
      <button
        type="button"
        onClick={() => apply(muted ? 0.6 : 0)}
        aria-pressed={!muted}
        aria-label={muted ? tx(lang, 'Включить звуки', 'Unmute interface sounds') : tx(lang, 'Выключить звуки', 'Mute interface sounds')}
        title={tx(lang, 'Звуки интерфейса', 'Interface sounds')}
      >
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M3 6h2l3-2.5v9L5 10H3z" fill="currentColor" stroke="none" />
          {muted ? (
            <path d="M10.4 6.2l4 3.6M14.4 6.2l-4 3.6" />
          ) : (
            <path d="M10.5 5.6a3 3 0 0 1 0 4.8M12.3 3.8a5.4 5.4 0 0 1 0 8.4" />
          )}
        </svg>
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.02}
        value={volume}
        onChange={(e) => apply(Number(e.target.value))}
        aria-label={tx(lang, 'Громкость интерфейса', 'Interface volume')}
      />
    </div>
  )
}

/**
 * Corner jukebox. Starts stopped, and the audio element is only given a src on
 * the first explicit play, so no track bytes are transferred until asked.
 */
export function Jukebox({ lang }: { lang: Lang }) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [index, setIndex] = useState(() => (hasMusic ? readStoredTrack() : 0))
  const [playing, setPlaying] = useState(false)
  const [armed, setArmed] = useState(false)
  const [open, setOpen] = useState(false)
  const [volume, setVolume] = useState(() => readStoredVolume())
  const [error, setError] = useState(false)
  const wrapRef = useRef<HTMLDivElement | null>(null)

  const track = MUSIC_TRACKS[index]

  useEffect(() => {
    if (!hasMusic) return
    localStorage.setItem(MUSIC_TRACK_KEY, String(index))
  }, [index])

  useEffect(() => {
    localStorage.setItem(MUSIC_VOL_KEY, String(volume))
    if (audioRef.current) audioRef.current.volume = volume
  }, [volume])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const element = useCallback(() => {
    if (!audioRef.current) {
      const el = new Audio()
      el.preload = 'none'
      el.volume = volume
      el.addEventListener('ended', () => {
        setIndex((i) => (i + 1) % MUSIC_TRACKS.length)
      })
      el.addEventListener('error', () => {
        setError(true)
        setPlaying(false)
      })
      audioRef.current = el
    }
    return audioRef.current
  }, [volume])

  // Swap the source without ever starting playback on the user's behalf.
  useEffect(() => {
    const el = audioRef.current
    if (!el || !armed || !track) return
    if (el.src.endsWith(track.url)) return
    el.src = track.url
    if (playing) void el.play().catch(() => setPlaying(false))
  }, [track, armed, playing])

  const toggle = () => {
    if (!track) return
    const el = element()
    if (playing) {
      el.pause()
      setPlaying(false)
      return
    }
    setError(false)
    if (!armed) setArmed(true)
    if (!el.src.endsWith(track.url)) el.src = track.url
    void el
      .play()
      .then(() => setPlaying(true))
      .catch(() => {
        setPlaying(false)
        setError(true)
      })
  }

  const next = () => {
    if (!MUSIC_TRACKS.length) return
    setIndex((i) => (i + 1) % MUSIC_TRACKS.length)
  }

  const stop = () => {
    audioRef.current?.pause()
    setPlaying(false)
  }

  if (!hasMusic) return null

  return (
    <div className={cx('jukebox', open && 'is-open')} ref={wrapRef}>
      {open && (
        <div className="jukebox-panel fade-in">
          <div className="jukebox-head">
            <span>{tx(lang, 'МУЗЫКА', 'MUSIC')}</span>
            <span className="jukebox-count">{MUSIC_TRACKS.length}</span>
          </div>
          <ul className="jukebox-list">
            {MUSIC_TRACKS.map((t, i) => (
              <li key={t.file}>
                <button
                  type="button"
                  className={cx('jukebox-item', i === index && 'is-active')}
                  onClick={() => {
                    setIndex(i)
                    if (!playing) setArmed(true)
                    else setPlaying(false)
                  }}
                >
                  <span className="jukebox-item-title">{t.title}</span>
                  {i === index && playing && <span className="jukebox-eq" aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
          <div className="jukebox-volume">
            <span>{tx(lang, 'громкость', 'volume')}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label={tx(lang, 'Громкость музыки', 'Music volume')}
            />
          </div>
          {error && (
            <p className="jukebox-error">
              {tx(lang, 'Файл не загрузился. Проверь public/assets/music/', 'Track failed to load. Check public/assets/music/')}
            </p>
          )}
        </div>
      )}

      <div className="jukebox-bar">
        <button type="button" className="jukebox-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <circle cx="5.5" cy="11.5" r="2.2" />
            <circle cx="12" cy="10" r="2.2" />
            <path d="M7.7 11.5V4l6.5-1.5v7.5" />
          </svg>
          <span className="jukebox-now">
            {playing && track ? track.title : tx(lang, 'Музыка', 'Music')}
          </span>
        </button>
        <button
          type="button"
          className="jukebox-play"
          onClick={toggle}
          aria-label={playing ? tx(lang, 'Пауза', 'Pause') : tx(lang, 'Играть', 'Play')}
          aria-pressed={playing}
        >
          {playing ? (
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden>
              <rect x="4" y="3" width="3" height="10" />
              <rect x="9" y="3" width="3" height="10" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden>
              <path d="M5 3.5 12.5 8 5 12.5z" />
            </svg>
          )}
        </button>
        <button
          type="button"
          className="jukebox-next"
          onClick={next}
          aria-label={tx(lang, 'Следующий трек', 'Next track')}
        >
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden>
            <path d="M4 3.5 10 8l-6 4.5z" />
            <rect x="11" y="3" width="2" height="10" />
          </svg>
        </button>
        {playing && (
          <button type="button" className="jukebox-stop" onClick={stop} aria-label={tx(lang, 'Стоп', 'Stop')}>
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden>
              <rect x="4" y="4" width="8" height="8" />
            </svg>
          </button>
        )}
      </div>
    </div>
  )
}
