import { useEffect, useRef } from 'react'

type MenuBackdropProps = {
  /** Changes when the user switches tabs/screens; triggers a short camera nudge. */
  transitionKey?: string | number
  /** Direction of the nudge: 1 = right, -1 = left. */
  transitionDir?: 1 | -1
}

type FogBlob = {
  x: number
  y: number
  scale: number
  alpha: number
  drift: number
  phase: number
}

type Dust = {
  x: number
  y: number
  z: number
  radius: number
  phase: number
  soft: boolean
}

type Beacon = {
  x: number
  y: number
  phase: number
  speed: number
  radius: number
}

const TRANSITION_MS = 160
const TRANSITION_SHIFT = 22

function createRandom(seed: number) {
  let value = seed >>> 0
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0
    return value / 4294967296
  }
}

function makeGlowSprite() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const half = size / 2
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half)
  gradient.addColorStop(0, 'rgba(208,236,255,0.5)')
  gradient.addColorStop(0.3, 'rgba(152,204,242,0.2)')
  gradient.addColorStop(0.68, 'rgba(104,156,200,0.06)')
  gradient.addColorStop(1, 'rgba(80,128,170,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)
  return canvas
}

export function MenuBackdrop({ transitionKey, transitionDir = 1 }: MenuBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const pulseRef = useRef({ dir: transitionDir, start: -1 })

  useEffect(() => {
    pulseRef.current = { dir: transitionDir, start: performance.now() }
  }, [transitionKey, transitionDir])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const random = createRandom(0x51f2c0de)
    const softGlow = makeGlowSprite()

    let width = 0
    let height = 0
    let dpr = 1
    let frameId = 0
    let running = false
    let elapsed = 0
    let lastTime = 0
    let reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 }

    const fogFar: FogBlob[] = Array.from({ length: 7 }, () => ({
      x: random(),
      y: random(),
      scale: 0.5 + random() * 0.55,
      alpha: 0.05 + random() * 0.04,
      drift: 0.03 + random() * 0.035,
      phase: random() * Math.PI * 2,
    }))
    const fogNear: FogBlob[] = Array.from({ length: 5 }, () => ({
      x: random(),
      y: random(),
      scale: 0.35 + random() * 0.4,
      alpha: 0.04 + random() * 0.035,
      drift: 0.045 + random() * 0.05,
      phase: random() * Math.PI * 2,
    }))
    const dust: Dust[] = Array.from({ length: 74 }, () => {
      const z = 0.15 + random() * 0.85
      return {
        x: random(),
        y: random(),
        z,
        radius: 0.5 + z * 2.1,
        phase: random() * Math.PI * 2,
        soft: z > 0.55 && random() > 0.45,
      }
    })
    const beacons: Beacon[] = [
      { x: 0.18, y: 0.26, phase: 0.4, speed: 0.55, radius: 9 },
      { x: 0.79, y: 0.34, phase: 2.1, speed: 0.42, radius: 7 },
      { x: 0.63, y: 0.73, phase: 4.2, speed: 0.34, radius: 11 },
    ]

    let bgGradient: CanvasGradient | null = null
    let vignette: CanvasGradient | null = null
    let topBeam: CanvasGradient | null = null
    let sideBeam: CanvasGradient | null = null

    const wrap = (value: number) => ((value % 1) + 1) % 1

    const resize = () => {
      width = Math.max(1, window.innerWidth)
      height = Math.max(1, window.innerHeight)
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      bgGradient = ctx.createLinearGradient(0, 0, width * 0.35, height)
      bgGradient.addColorStop(0, '#030911')
      bgGradient.addColorStop(0.55, '#071526')
      bgGradient.addColorStop(1, '#091e34')

      topBeam = ctx.createLinearGradient(width * 0.1, -height * 0.15, width * 0.75, height)
      topBeam.addColorStop(0, 'rgba(96,164,214,0.16)')
      topBeam.addColorStop(0.42, 'rgba(60,120,168,0.05)')
      topBeam.addColorStop(1, 'rgba(20,52,80,0)')

      sideBeam = ctx.createRadialGradient(width * 1.02, -height * 0.08, 0, width * 1.02, -height * 0.08, Math.max(width, height) * 0.72)
      sideBeam.addColorStop(0, 'rgba(120,190,240,0.12)')
      sideBeam.addColorStop(0.5, 'rgba(72,132,184,0.04)')
      sideBeam.addColorStop(1, 'rgba(20,52,80,0)')

      vignette = ctx.createRadialGradient(
        width * 0.5,
        height * 0.44,
        Math.min(width, height) * 0.22,
        width * 0.5,
        height * 0.44,
        Math.max(width, height) * 0.78,
      )
      vignette.addColorStop(0, 'rgba(2,6,10,0)')
      vignette.addColorStop(0.62, 'rgba(2,6,10,0.28)')
      vignette.addColorStop(1, 'rgba(1,4,8,0.78)')

      if (reduced) draw(0)
    }

    const drawFog = (blobs: FogBlob[], time: number, offsetX: number, offsetY: number) => {
      const base = Math.min(width, height) * 0.95
      for (const blob of blobs) {
        const swayX = Math.sin(time * blob.drift + blob.phase) * 0.04
        const swayY = Math.cos(time * blob.drift * 0.78 + blob.phase) * 0.03
        const x = wrap(blob.x + swayX) * width + offsetX
        const y = wrap(blob.y + swayY) * height + offsetY
        const size = blob.scale * base
        ctx.globalAlpha = blob.alpha * (0.82 + 0.18 * Math.sin(time * 0.22 + blob.phase))
        ctx.drawImage(softGlow, x - size / 2, y - size / 2, size, size)
      }
    }

    const drawCrimeNet = (time: number, offsetX: number, offsetY: number) => {
      ctx.save()
      ctx.translate(offsetX, offsetY)
      ctx.globalAlpha = 0.05
      ctx.strokeStyle = 'rgba(126,192,238,1)'
      ctx.lineWidth = 1
      const step = 84
      ctx.beginPath()
      for (let x = (width % step) / 2; x < width; x += step) {
        ctx.moveTo(x + 0.5, 0)
        ctx.lineTo(x + 0.5, height)
      }
      for (let y = (height % step) / 2; y < height; y += step) {
        ctx.moveTo(0, y + 0.5)
        ctx.lineTo(width, y + 0.5)
      }
      ctx.stroke()

      ctx.globalAlpha = 0.055
      ctx.strokeStyle = 'rgba(150,208,245,1)'
      ctx.beginPath()
      for (const point of [
        { x: width * 0.16, y: height * 0.22 },
        { x: width * 0.82, y: height * 0.31 },
        { x: width * 0.58, y: height * 0.76 },
      ]) {
        const size = 13
        ctx.moveTo(point.x - size, point.y)
        ctx.lineTo(point.x + size, point.y)
        ctx.moveTo(point.x, point.y - size)
        ctx.lineTo(point.x, point.y + size)
        ctx.moveTo(point.x - size, point.y - size)
        ctx.lineTo(point.x - size + 4, point.y - size)
      }
      ctx.stroke()

      ctx.globalAlpha = 0.07
      ctx.fillStyle = 'rgba(176,220,248,1)'
      ctx.font = '9px "Oswald Variable", "Arial Narrow", sans-serif'
      ctx.textBaseline = 'middle'
      ctx.fillText('CRIME.NET  //  RELAY 04', width * 0.055, height * 0.07)
      ctx.fillText('51.5074 N   0.1278 W', width * 0.055, height * 0.07 + 12)
      ctx.fillText('54.3520 N   18.6466 E', width * 0.845, height * 0.93)
      ctx.restore()

      for (const beacon of beacons) {
        const pulse = 0.5 + 0.5 * Math.sin(time * beacon.speed + beacon.phase)
        const x = beacon.x * width + offsetX
        const y = beacon.y * height + offsetY
        const glow = beacon.radius * (2.4 + pulse * 1.6)
        ctx.globalAlpha = 0.025 + pulse * 0.085
        ctx.drawImage(softGlow, x - glow, y - glow, glow * 2, glow * 2)
        ctx.globalAlpha = 0.04 + pulse * 0.08
        ctx.strokeStyle = 'rgba(168,220,252,1)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(x, y, beacon.radius + pulse * 7, 0, Math.PI * 2)
        ctx.stroke()
        ctx.globalAlpha = 0.06 + pulse * 0.06
        ctx.fillStyle = 'rgba(210,238,255,1)'
        ctx.beginPath()
        ctx.arc(x, y, 1.6, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const drawDust = (time: number, nearX: number, nearY: number) => {
      for (const mote of dust) {
        const driftX = wrap(mote.x + time * (0.0018 + mote.z * 0.0042) + Math.sin(time * 0.3 + mote.phase) * 0.01)
        const driftY = wrap(mote.y - time * (0.0012 + mote.z * 0.003) + Math.cos(time * 0.22 + mote.phase) * 0.008)
        const x = driftX * width + nearX * mote.z
        const y = driftY * height + nearY * mote.z
        const flicker = 0.62 + 0.38 * Math.sin(time * 0.6 + mote.phase)
        if (mote.soft) {
          const size = mote.radius * 9
          ctx.globalAlpha = (0.022 + mote.z * 0.04) * flicker
          ctx.drawImage(softGlow, x - size / 2, y - size / 2, size, size)
        } else {
          ctx.globalAlpha = (0.1 + mote.z * 0.24) * flicker
          ctx.fillStyle = 'rgba(222,240,255,1)'
          ctx.beginPath()
          ctx.arc(x, y, mote.radius, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }

    const draw = (time: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.fillStyle = bgGradient ?? '#030911'
      ctx.fillRect(0, 0, width, height)

      // Cold diagonal spotlights, one per top corner.
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 1
      if (topBeam) {
        ctx.fillStyle = topBeam
        ctx.fillRect(0, 0, width, height)
      }
      if (sideBeam) {
        ctx.fillStyle = sideBeam
        ctx.fillRect(0, 0, width, height)
      }
      ctx.globalCompositeOperation = 'source-over'

      const farX = pointer.x * 4
      const farY = pointer.y * 3
      const midX = pointer.x * 9
      const midY = pointer.y * 7
      const nearX = pointer.x * 16
      const nearY = pointer.y * 12

      let shift = 0
      const pulse = pulseRef.current
      if (pulse.start >= 0) {
        const age = (performance.now() - pulse.start) / TRANSITION_MS
        if (age >= 1) {
          pulse.start = -1
        } else {
          shift = pulse.dir * TRANSITION_SHIFT * Math.sin(Math.PI * age)
        }
      }

      drawCrimeNet(time, farX + shift, farY)
      drawFog(fogFar, time, farX * 0.7 + shift, farY * 0.7)
      drawFog(fogNear, time * 0.82, midX + shift, midY)
      drawDust(time, nearX + shift, nearY)

      ctx.globalAlpha = 1
      if (vignette) {
        ctx.fillStyle = vignette
        ctx.fillRect(0, 0, width, height)
      }
    }

    const frame = (now: number) => {
      const delta = Math.min(64, now - lastTime) / 1000
      lastTime = now
      elapsed += delta
      pointer.x += (pointer.targetX - pointer.x) * Math.min(1, delta * 3.6)
      pointer.y += (pointer.targetY - pointer.y) * Math.min(1, delta * 3.6)
      draw(elapsed)
      frameId = requestAnimationFrame(frame)
    }

    const stop = () => {
      if (!running) return
      running = false
      cancelAnimationFrame(frameId)
    }

    const start = () => {
      if (running || reduced || document.hidden) return
      running = true
      lastTime = performance.now()
      frameId = requestAnimationFrame(frame)
    }

    const onPointerMove = (event: PointerEvent) => {
      if (reduced) return
      pointer.targetX = (event.clientX / width) * 2 - 1
      pointer.targetY = (event.clientY / height) * 2 - 1
    }

    const onPointerLeave = () => {
      pointer.targetX = 0
      pointer.targetY = 0
    }

    const onVisibility = () => {
      if (document.hidden) stop()
      else start()
    }

    const onMotionChange = () => {
      reduced = motionQuery.matches
      if (reduced) {
        stop()
        draw(0)
      } else {
        start()
      }
    }

    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.addEventListener('pointerleave', onPointerLeave)
    document.addEventListener('visibilitychange', onVisibility)
    motionQuery.addEventListener('change', onMotionChange)
    if (reduced) draw(0)
    else start()

    return () => {
      stop()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('pointerleave', onPointerLeave)
      document.removeEventListener('visibilitychange', onVisibility)
      motionQuery.removeEventListener('change', onMotionChange)
    }
  }, [])

  return <canvas ref={canvasRef} className="menu-backdrop" aria-hidden="true" />
}
