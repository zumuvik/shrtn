export const TAB_MOTION_MS = 145

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Whether the heavy per-frame effects should run at all.
 *
 * A directional SVG blur costs a full repaint of the scrolling layer every
 * frame. Phones and tablets pay that on a weaker compositor and have no precise
 * pointer to aim the effect at anyway, so they get the static version — as does
 * anyone whose OS asked for reduced motion.
 */
export function supportsMotionFx() {
  if (typeof window === 'undefined') return false
  if (prefersReducedMotion()) return false
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const touch = 'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0
  return !coarse && !touch
}

/** Restarts the short horizontal tab/tree nudge without remounting the view. */
export function nudgeStage(el: HTMLElement | null, dir: 1 | -1) {
  if (!el || prefersReducedMotion()) return
  const name = dir > 0 ? 'tab-nudge-right' : 'tab-nudge-left'
  el.style.animation = 'none'
  void el.offsetWidth
  el.style.animation = `${name} ${TAB_MOTION_MS}ms cubic-bezier(0.22, 0.75, 0.3, 1)`
}
