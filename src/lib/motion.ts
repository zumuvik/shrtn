export const TAB_MOTION_MS = 145

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Restarts the short horizontal tab/tree nudge without remounting the view. */
export function nudgeStage(el: HTMLElement | null, dir: 1 | -1) {
  if (!el || prefersReducedMotion()) return
  const name = dir > 0 ? 'tab-nudge-right' : 'tab-nudge-left'
  el.style.animation = 'none'
  void el.offsetWidth
  el.style.animation = `${name} ${TAB_MOTION_MS}ms cubic-bezier(0.22, 0.75, 0.3, 1)`
}
