import { useEffect } from 'react'
import { supportsMotionFx } from './motion'

const FILTER_ID = 'pd2-scroll-blur'
const MAX_BLUR = 3.5
const MIN_BLUR = 0.15

function ensureFilter() {
  let svg = document.getElementById('pd2-scroll-blur-svg') as SVGSVGElement | null
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('id', 'pd2-scroll-blur-svg')
    svg.setAttribute('aria-hidden', 'true')
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none'
    const filter = document.createElementNS('http://www.w3.org/2000/svg', 'filter')
    filter.setAttribute('id', FILTER_ID)
    filter.setAttribute('x', '-5%')
    filter.setAttribute('y', '-5%')
    filter.setAttribute('width', '110%')
    filter.setAttribute('height', '110%')
    const blur = document.createElementNS('http://www.w3.org/2000/svg', 'feGaussianBlur')
    blur.setAttribute('in', 'SourceGraphic')
    blur.setAttribute('stdDeviation', '0 0')
    filter.appendChild(blur)
    svg.appendChild(filter)
    document.body.appendChild(svg)
  }
  return svg.querySelector('feGaussianBlur') as SVGFEGaussianBlurElement | null
}

/**
 * Directional Y-only motion blur for real scrolling.
 *
 * The filter is attached to the scrolling content host only while it moves, so
 * fixed layers (backdrop, header, dialogs) and resting text stay crisp. Touch and
 * reduced-motion devices skip it entirely — see supportsMotionFx.
 */
export function useDirectionalBlur(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !supportsMotionFx()) return
    const blurNode = ensureFilter()
    if (!blurNode) return

    type Item = { resolve: () => HTMLElement | null; pos: () => number; filter: string }
    const items: Item[] = [
      {
        resolve: () => document.querySelector<HTMLElement>('.app-main'),
        pos: () => window.scrollY,
        filter: FILTER_ID,
      },
    ]

    const nodes = () => Array.from(document.querySelectorAll<HTMLElement>('[data-scroll-blur]'))
    const tracked = new Map<HTMLElement, number>()
    let active: HTMLElement | null = null
    let blur = 0
    let last = performance.now()
    let frame = 0
    let stopped = false

    const sample = () => {
      const targets = nodes()
      for (const el of targets) {
        if (!tracked.has(el)) tracked.set(el, el.scrollTop)
      }
      for (const el of Array.from(tracked.keys())) {
        if (!el.isConnected) tracked.delete(el)
      }
      return targets
    }

    const clear = (el: HTMLElement | null) => {
      if (el) el.style.filter = ''
    }

    const tick = (now: number) => {
      if (stopped) return
      const dt = Math.max(1, now - last)
      last = now
      let bestSpeed = 0
      let bestTarget: HTMLElement | null = null

      for (const item of items) {
        const el = item.resolve()
        if (!el) continue
        const previous = tracked.get(el) ?? item.pos()
        const current = item.pos()
        tracked.set(el, current)
        const speed = (Math.abs(current - previous) / dt) * 16.67
        if (speed > bestSpeed) {
          bestSpeed = speed
          bestTarget = el
        }
      }

      for (const el of sample()) {
        const previous = tracked.get(el) ?? 0
        const current = el.scrollTop
        tracked.set(el, current)
        const speed = (Math.abs(current - previous) / dt) * 16.67
        if (speed > bestSpeed) {
          bestSpeed = speed
          bestTarget = el
        }
      }

      if (bestTarget && bestTarget !== active) {
        clear(active)
        active = bestTarget
      }

      const target = Math.min(MAX_BLUR, bestSpeed * 0.28)
      const factor = target > blur ? 0.5 : 0.45
      blur += (target - blur) * factor
      if (target === 0 && blur < 0.6) blur = Math.min(blur, MIN_BLUR * 0.9)

      if (blur > MIN_BLUR && active) {
        active.style.filter = `url(#${FILTER_ID})`
        blurNode.setAttribute('stdDeviation', `0 ${blur.toFixed(2)}`)
      } else {
        if (active) active.style.filter = ''
        if (blur < MIN_BLUR) blur = 0
        blurNode.setAttribute('stdDeviation', '0 0')
      }

      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)

    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      clear(active)
      blurNode.setAttribute('stdDeviation', '0 0')
      document.getElementById('pd2-scroll-blur-svg')?.remove()
    }
  }, [enabled])
}
