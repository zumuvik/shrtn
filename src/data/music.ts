/**
 * Jukebox playlist.
 *
 * Drop any .mp3 / .ogg / .opus / .m4a / .aac / .wav / .flac file into
 * `public/assets/music/` and it appears in the player on the next build or dev
 * server restart. Nothing is fetched at page load: the `<audio>` element keeps
 * `preload="none"` and only receives a src once the user presses play, so an
 * empty folder costs zero requests and logs no errors.
 *
 * The list itself is injected by vite.config.ts, which reads the directory with
 * Node's fs rather than import.meta.glob — see the comment there.
 */
declare const __MUSIC_TRACKS__: string[]

const MUSIC_DIR = '/assets/music'
const TRACK_PATTERN = /\.(mp3|ogg|opus|m4a|aac|wav|flac)$/i

/** Optional pretty names keyed by file name; otherwise the file name is used. */
const TITLES: Record<string, string> = {}

export interface MusicTrack {
  /** File name inside public/assets/music, also the stable storage key. */
  file: string
  url: string
  title: string
}

function labelFor(file: string): string {
  if (TITLES[file]) return TITLES[file]
  return file
    .replace(TRACK_PATTERN, '')
    .replace(/_/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const declared = typeof __MUSIC_TRACKS__ === 'undefined' ? [] : __MUSIC_TRACKS__

export const MUSIC_TRACKS: MusicTrack[] = declared
  .filter((file) => TRACK_PATTERN.test(file))
  .map((file) => ({ file, url: `${MUSIC_DIR}/${file}`, title: labelFor(file) }))

export const hasMusic = MUSIC_TRACKS.length > 0
