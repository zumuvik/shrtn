import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readdirSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

const MUSIC_DIR = resolve(import.meta.dirname, 'public/assets/music')
const AUDIO_EXT = /\.(mp3|ogg|opus|m4a|aac|wav|flac)$/i

/**
 * Playlist discovered at config time instead of at runtime.
 *
 * import.meta.glob is the usual trick, but `eager` makes Vite actually import
 * every match — a README.md sitting in that folder then breaks the build, and
 * real audio would be re-emitted as a bundled asset on top of the public/ copy.
 * Reading the directory here costs nothing and only yields file names, which the
 * player turns into /assets/music/<name> URLs it fetches solely on play.
 *
 * Restart the dev server (or rebuild) after dropping in a track.
 */
function musicTracks(): string[] {
  if (!existsSync(MUSIC_DIR)) return []
  try {
    return readdirSync(MUSIC_DIR)
      .filter((name) => AUDIO_EXT.test(name))
      .sort((a, b) => a.localeCompare(b, 'en'))
  } catch {
    return []
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __MUSIC_TRACKS__: JSON.stringify(musicTracks()),
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8080',
    },
  },
})
