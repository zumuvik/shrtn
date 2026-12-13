import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * How long the pointer must rest on a row before the inspector switches to it.
 *
 * This is the actual fix for the "cursor dragged the description away" bug. A
 * mouse travelling from a card to the side panel passes over two or three
 * neighbours in tens of milliseconds; without a commit delay the last one of
 * those wins and the text the reader was about to scroll is already replaced.
 * Requiring a short rest means deliberate scanning still previews live while a
 * transit does not.
 */
const HOVER_INTENT_MS = 90

/**
 * Predictable hover-and-pin target for the side inspectors.
 *
 * Three layers resolve in a fixed order:
 *
 *   pinned (an explicit click) > hovered (a row the pointer rested on) > selected
 *
 * The hovered row is deliberately *not* cleared when the pointer leaves the list,
 * so the panel keeps showing what the reader last looked at instead of blanking
 * or snapping back to the equipped item mid-read.
 */
export interface Inspector<T extends string> {
  /** What the inspector should render right now. */
  shown: T
  /** The pinned id, if any — lets the list mark the pinned row. */
  pinned: T | null
  /** True while the pointer is parked over the inspector. */
  held: boolean
  /** Report a pointer-over from the list; commits only after a short rest. */
  hover: (id: T) => void
  /** Report the pointer leaving the list; drops an uncommitted candidate. */
  leaveList: () => void
  /** Click from the list: pins the row, or unpins it when already pinned. */
  pin: (id: T) => void
  /** Drop the pin and go back to following the cursor. */
  clear: () => void
  /** Spread these onto the inspector element. */
  inspectorProps: {
    onMouseEnter: () => void
    onMouseLeave: () => void
  }
}

export function useInspector<T extends string>(selected: T): Inspector<T> {
  const [hovered, setHovered] = useState<T | null>(null)
  const [pinned, setPinned] = useState<T | null>(null)
  const [held, setHeld] = useState(false)
  const timer = useRef<number | null>(null)
  // A ref, not state: hover fires from many rows per second and must read the
  // current gate without being rebuilt on every render.
  const heldRef = useRef(false)

  const cancel = useCallback(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
  }, [])

  const hover = useCallback(
    (id: T) => {
      if (heldRef.current) return
      cancel()
      timer.current = window.setTimeout(() => {
        timer.current = null
        setHovered(id)
      }, HOVER_INTENT_MS)
    },
    [cancel],
  )

  const leaveList = useCallback(() => cancel(), [cancel])
  const pin = useCallback((id: T) => setPinned((prev) => (prev === id ? null : id)), [])
  const clear = useCallback(() => setPinned(null), [])

  useEffect(() => cancel, [cancel])

  const shown = (pinned ?? hovered ?? selected) as T

  return {
    shown,
    pinned,
    held,
    hover,
    leaveList,
    pin,
    clear,
    inspectorProps: {
      onMouseEnter: () => {
        // A candidate still on its way to committing must not land after the
        // reader has already reached the panel.
        cancel()
        heldRef.current = true
        setHeld(true)
      },
      onMouseLeave: () => {
        heldRef.current = false
        setHeld(false)
      },
    },
  }
}

/** Esc drops a pin — the escape hatch a keyboard user needs when stuck. */
export function useEscapeClear(clear: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') clear()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [clear])
}

/**
 * Hover intent for views that keep their own inspector state.
 *
 * useInspector covers the simple id-keyed panels; the equipment and weapon
 * screens resolve a richer selection (kind+id, or a derived weapon object), so
 * they only need the timing half. `schedule` commits after HOVER_INTENT_MS of
 * rest, `cancel` throws away a candidate the pointer never settled on.
 */
export function useHoverIntent(commit: (value: string) => void) {
  const timer = useRef<number | null>(null)
  const commitRef = useRef(commit)
  commitRef.current = commit

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    [],
  )

  return {
    schedule: (value: string) => {
      if (timer.current !== null) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => {
        timer.current = null
        commitRef.current(value)
      }, HOVER_INTENT_MS)
    },
    cancel: () => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current)
        timer.current = null
      }
    },
  }
}
