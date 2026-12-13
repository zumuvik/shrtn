import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { otherName } from '../components/UI'

/**
 * Guards the English interface against Russian leaking back in.
 *
 * The datasets legitimately carry both languages, so they are out of scope here.
 * Everything under src/components, src/lib and App.tsx must route a user-visible
 * Russian string through tx() or an explicit lang branch — this is the rule the
 * alt-name bug broke, and it is cheap enough to enforce on every commit.
 */
const ROOT = new URL('../', import.meta.url).pathname
const CYRILLIC = /[а-яёА-ЯЁ]/

function sources(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'data' || entry.name === 'assets') continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...sources(full))
    else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) out.push(full)
  }
  return out
}

// A Russian literal immediately followed by a Latin-only literal on the same
// line is a bilingual pair (['Навыки', 'Skills'] or { ru: '…', en: '…' }), which
// is exactly how the label tables are written.
const PAIRED =
  /['"][^'"]*[а-яёА-ЯЁ][^'"]*['"]\s*,\s*['"][^'"]*['"]|ru:\s*['"][^'"]*[а-яёА-ЯЁ][^'"]*['"]\s*,\s*en:/

/**
 * Line numbers covered by a `ru: [...]` literal.
 *
 * Some tables are keyed by language instead of paired per line — NAME_PREFIXES in
 * WeaponsView lists the Russian prefixes in one array and the English in the next.
 * Those are bilingual by construction, so they must not be reported as leaks.
 */
function languageKeyedLines(lines: string[]): Set<number> {
  const covered = new Set<number>()
  lines.forEach((line, i) => {
    const start = line.search(/\bru:\s*\[/)
    if (start < 0) return
    let depth = 0
    for (let j = i; j < lines.length; j += 1) {
      covered.add(j)
      const from = j === i ? start : 0
      for (const ch of lines[j].slice(from)) {
        if (ch === '[') depth += 1
        else if (ch === ']') depth -= 1
      }
      if (depth <= 0) break
    }
  })
  return covered
}

/** True when the line is already bilingual, or is only prose (comment). */
function isTranslated(lines: string[], index: number, keyed: Set<number>): boolean {
  if (keyed.has(index)) return true
  const trimmed = lines[index].trim()
  if (/^(\*|\/\/|\/\*)/.test(trimmed)) return true
  if (PAIRED.test(trimmed)) return true
  // Look back far enough to catch a tx( call or lang branch split over lines.
  const window = lines.slice(Math.max(0, index - 8), index + 1).join('\n')
  return /\btx\(/.test(window) || /lang === ['"](ru|en)['"]/.test(window)
}

describe('otherName', () => {
  it('shows the English official name under Russian UI', () => {
    expect(otherName('ru', 'Винтовка AK', 'AK Rifle')).toBe('AK Rifle')
  })

  it('suppresses the Russian name under English UI', () => {
    expect(otherName('en', 'Винтовка AK', 'AK Rifle')).toBe('')
  })

  it('keeps an alternate name that has no Cyrillic at all', () => {
    expect(otherName('en', 'Kommander', 'Kommander Automatic')).toBe('Kommander')
  })
})

describe('no Russian leaks into the English interface', () => {
  const files = sources(ROOT)

  it('scans a meaningful number of source files', () => {
    expect(files.length).toBeGreaterThan(15)
  })

  it.each(files.map((file) => [relative(ROOT, file), file]))(
    '%s keeps every Russian string bilingual',
    (_name, file) => {
      const lines = readFileSync(file, 'utf-8').split('\n')
      const keyed = languageKeyedLines(lines)
      const offenders: string[] = []
      lines.forEach((line, i) => {
        if (!CYRILLIC.test(line)) return
        if (isTranslated(lines, i, keyed)) return
        offenders.push(`${i + 1}: ${line.trim().slice(0, 120)}`)
      })
      expect(offenders, `untranslated Russian in ${_name}\n${offenders.join('\n')}`).toEqual([])
    },
  )
})
