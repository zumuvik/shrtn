import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { StatsSummary } from '../components/SkillTreeView'
import { computeStats } from './stats'
import { EMPTY_BUILD, type BuildState, type Lang } from './types'

const render = (skills: BuildState['skills'], lang: Lang) =>
  renderToStaticMarkup(
    createElement(StatsSummary, {
      stats: computeStats({ ...EMPTY_BUILD, hpPercent: 1, skills }, 0),
      lang,
    }),
  )

/** Visible text of the rendered markup, ignoring the bonus highlight spans. */
const text = (html: string) => html.replace(/<[^>]+>/g, '')

describe('Berserker live stat', () => {
  it('shows a dash when Berserker is not taken', () => {
    const html = render({}, 'ru')
    expect(text(html)).not.toContain('+245%')
  })

  it('shows only the melee bonus for basic Berserker', () => {
    const ru = render({ berserker: 1 }, 'ru')
    expect(text(ru)).toContain('+245% ближ.')
    expect(text(ru)).not.toContain('огн.')

    const en = render({ berserker: 1 }, 'en')
    expect(text(en)).toContain('+245% melee')
    expect(text(en)).not.toContain('gun')
  })

  it('shows both bonuses for aced Berserker', () => {
    const ru = render({ berserker: 2 }, 'ru')
    expect(text(ru)).toContain('огн. +98% · ближ. +245%')

    const en = render({ berserker: 2 }, 'en')
    expect(text(en)).toContain('+98% gun · +245% melee')
  })
})
