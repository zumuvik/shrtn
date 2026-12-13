# Jukebox tracks

Drop any `.mp3`, `.ogg`, `.opus`, `.m4a`, `.wav` or `.flac` file in this folder.

- The player picks them up automatically at build time (in `npm run dev` a new
  file shows up on save) and lists them sorted by file name.
- Nothing is downloaded until the visitor presses play — the `<audio>` element
  uses `preload="none"`.
- With this folder empty the jukebox button simply does not render; there are no
  failed requests and no console errors.
- Pretty names are optional: edit `TITLES` in `src/data/music.ts` to map a file
  name to a nicer label, otherwise the file name is used.

Keep the files out of git (`/public/assets/music/*` is ignored) — they are
user-supplied and much larger than the rest of the bundle.
