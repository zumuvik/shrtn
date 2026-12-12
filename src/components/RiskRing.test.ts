import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RiskRing } from './WeaponCustomizeView'

const paths = (risk: number) => {
  const html = renderToStaticMarkup(RiskRing({ risk }))
  const groups = [...html.matchAll(/<g opacity="([\d.]+)">(.*?)<\/g>/g)].map(([, op, body]) => ({
    opacity: Number(op),
    d: [...body.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]),
    stroke: [...body.matchAll(/ stroke="([^"]+)"/g)].map((m) => m[1]),
  }))
  return { track: groups[0], active: groups[1] }
}

const endAngle = (d: string): number => {
  const nums = [...d.matchAll(/-?[\d.]+/g)].map((m) => Number(m[0]))
  const x = nums[nums.length - 2]
  const y = nums[nums.length - 1]
  return (Math.atan2(x - 32, 32 - y) * 180 / Math.PI + 360) % 360
}

describe('RiskRing matches the extracted inv_detection_meter geometry', () => {
  it('track is the full faint arc (blue 90°/side + red 70°/side)', () => {
    const { track } = paths(23)
    expect(track.opacity).toBe(0.2)
    expect(track.d).toHaveLength(4)
    expect(Math.abs(endAngle(track.d[0]) - 270)).toBeLessThan(0.5)
    expect(Math.abs(endAngle(track.d[2]) - 340)).toBeLessThan(0.5)
  })

  it.each([
    // risk, expected blue °/side from 6h, expected red °/side
    [3, 5.4, 0],
    [13, 23.4, 0],
    [23, 41.4, 0],
    [52, 90, 3.6],
    [75, 90, 45],
  ] as const)('DR %i: fill per side = risk/100·180 from 6 o\'clock', (risk, blue, red) => {
    const { active } = paths(risk)
    const expected = red > 0.2 ? 4 : 2
    expect(active.d.length, `paths for DR ${risk}`).toBe(expected)
    const blueEnd = endAngle(active.d[0])
    expect(Math.abs(((blueEnd - 180 + 360) % 360) - blue), `blue span DR ${risk}`).toBeLessThan(0.6)
    if (red > 0.2) {
      const redEnd = endAngle(active.d[2])
      expect(Math.abs(((redEnd - 270 + 360) % 360) - red), `red span DR ${risk}`).toBeLessThan(0.6)
      // vertex tint darkens red with risk: r = 255·(0.5 + risk/200)
      expect(active.stroke[2]).toBe(`rgb(${Math.round(255 * (0.5 + risk / 200))},42,0)`)
    }
    expect(active.stroke[0]).toBe('rgb(0,169,255)')
  })

  it('symmetric on both sides (mirrored bitmaps)', () => {
    const { active } = paths(52)
    // sweep 93.6°/side: blue caps at 90° (ends exactly at 270°/90°), red +3.6°
    expect(Math.abs(endAngle(active.d[0]) - 270)).toBeLessThan(0.6)
    expect(Math.abs(endAngle(active.d[1]) - 90)).toBeLessThan(0.6)
    expect(Math.abs(endAngle(active.d[2]) - 273.6)).toBeLessThan(0.6)
    expect(Math.abs(endAngle(active.d[3]) - 86.4)).toBeLessThan(0.6)
  })
})
