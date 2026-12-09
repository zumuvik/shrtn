/**
 * Tiny procedural UI sound engine for the skill lab.
 *
 * The PAYDAY 2 soundbanks are packed binary blobs and decoding them would need
 * third-party tools, so every cue here is synthesised with the Web Audio API:
 * dry, short, metallic-digital clicks instead of chiptune beeps.
 */

export type SfxName =
  | 'hover'
  | 'tab'
  | 'skillBasic'
  | 'skillAce'
  | 'refund'
  | 'equip'
  | 'error'

const SFX_KEY = 'pd2.skilllab.sfx'
const HOVER_THROTTLE_MS = 40

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noiseBuffer: AudioBuffer | null = null
let enabled = readEnabled()
let lastHover = 0

function readEnabled() {
  try {
    return localStorage.getItem(SFX_KEY) !== '0'
  } catch {
    return true
  }
}

export function isSfxEnabled() {
  return enabled
}

export function setSfxEnabled(value: boolean) {
  enabled = value
  try {
    localStorage.setItem(SFX_KEY, value ? '1' : '0')
  } catch {
    /* storage may be unavailable (private mode) */
  }
  if (!value) lastHover = 0
  else if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => undefined)
}

function ensureContext() {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    ctx = new Ctor()
    master = ctx.createGain()
    master.gain.value = 0.32
    master.connect(ctx.destination)
  }
  return ctx
}

/** Must be called from a user gesture at least once; safe to call repeatedly. */
export function unlockSfx() {
  const context = ensureContext()
  if (!context) return
  if (context.state === 'suspended') void context.resume().catch(() => undefined)
}

function getNoise(context: AudioContext) {
  if (noiseBuffer) return noiseBuffer
  const length = Math.floor(context.sampleRate * 0.4)
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1
  noiseBuffer = buffer
  return buffer
}

type ToneOptions = {
  freq: number
  to?: number
  dur: number
  gain: number
  type?: OscillatorType
  delay?: number
  filter?: { type: BiquadFilterType; freq: number; q?: number }
}

function tone(context: AudioContext, out: GainNode, options: ToneOptions) {
  const start = context.currentTime + (options.delay ?? 0)
  const osc = context.createOscillator()
  const gain = context.createGain()
  osc.type = options.type ?? 'sine'
  osc.frequency.setValueAtTime(options.freq, start)
  if (options.to !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.to), start + options.dur)
  }
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(options.gain, start + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + options.dur)
  let node: AudioNode = osc
  if (options.filter) {
    const filter = context.createBiquadFilter()
    filter.type = options.filter.type
    filter.frequency.value = options.filter.freq
    filter.Q.value = options.filter.q ?? 0.9
    node.connect(filter)
    node = filter
  }
  node.connect(gain)
  gain.connect(out)
  osc.start(start)
  osc.stop(start + options.dur + 0.02)
}

type ClickOptions = {
  dur: number
  gain: number
  freq: number
  q?: number
  type?: BiquadFilterType
  delay?: number
}

function click(context: AudioContext, out: GainNode, options: ClickOptions) {
  const start = context.currentTime + (options.delay ?? 0)
  const source = context.createBufferSource()
  source.buffer = getNoise(context)
  const filter = context.createBiquadFilter()
  filter.type = options.type ?? 'bandpass'
  filter.frequency.value = options.freq
  filter.Q.value = options.q ?? 2.4
  const gain = context.createGain()
  gain.gain.setValueAtTime(options.gain, start)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + options.dur)
  source.connect(filter)
  filter.connect(gain)
  gain.connect(out)
  source.start(start, Math.random() * 0.2, options.dur + 0.02)
}

function play(name: SfxName) {
  if (!enabled) return
  // Never create the context outside a user gesture (autoplay policy).
  const context = ctx
  if (!context || !master || context.state !== 'running') return
  const out = master

  switch (name) {
    case 'hover': {
      const now = performance.now()
      if (now - lastHover < HOVER_THROTTLE_MS) return
      lastHover = now
      click(context, out, { dur: 0.014, gain: 0.05, freq: 2600, q: 3.2, delay: 0 })
      tone(context, out, { freq: 2320, to: 1980, dur: 0.035, gain: 0.018, type: 'triangle' })
      break
    }
    case 'tab': {
      click(context, out, { dur: 0.03, gain: 0.16, freq: 1400, q: 1.6 })
      tone(context, out, { freq: 190, to: 132, dur: 0.09, gain: 0.09, type: 'sine', filter: { type: 'lowpass', freq: 520 } })
      break
    }
    case 'skillBasic': {
      click(context, out, { dur: 0.035, gain: 0.2, freq: 1900, q: 1.2 })
      tone(context, out, { freq: 700, to: 1050, dur: 0.11, gain: 0.075, type: 'square', filter: { type: 'bandpass', freq: 1200, q: 1.1 } })
      tone(context, out, { freq: 1400, to: 1600, dur: 0.07, gain: 0.035, type: 'triangle', delay: 0.03 })
      break
    }
    case 'skillAce': {
      click(context, out, { dur: 0.04, gain: 0.24, freq: 2300, q: 1.1 })
      click(context, out, { dur: 0.035, gain: 0.18, freq: 1500, q: 1.4, delay: 0.07 })
      tone(context, out, { freq: 1480, to: 1760, dur: 0.16, gain: 0.05, type: 'triangle', filter: { type: 'bandpass', freq: 2200, q: 0.8 } })
      tone(context, out, { freq: 1970, to: 2360, dur: 0.18, gain: 0.04, type: 'sine', delay: 0.07 })
      tone(context, out, { freq: 260, to: 180, dur: 0.13, gain: 0.05, type: 'sine', delay: 0.07 })
      break
    }
    case 'refund': {
      click(context, out, { dur: 0.03, gain: 0.1, freq: 720, q: 1.2, type: 'lowpass' })
      tone(context, out, { freq: 520, to: 150, dur: 0.24, gain: 0.085, type: 'sine', filter: { type: 'lowpass', freq: 760 } })
      break
    }
    case 'equip': {
      click(context, out, { dur: 0.03, gain: 0.17, freq: 1700, q: 1.6 })
      tone(context, out, { freq: 330, to: 260, dur: 0.08, gain: 0.08, type: 'triangle', filter: { type: 'lowpass', freq: 900 } })
      break
    }
    case 'error': {
      tone(context, out, { freq: 138, to: 104, dur: 0.17, gain: 0.1, type: 'sawtooth', filter: { type: 'bandpass', freq: 340, q: 1.4 } })
      tone(context, out, { freq: 96, to: 78, dur: 0.19, gain: 0.07, type: 'square', filter: { type: 'lowpass', freq: 420 }, delay: 0.01 })
      click(context, out, { dur: 0.05, gain: 0.09, freq: 900, q: 1.2, delay: 0 })
      break
    }
  }
}

export function playSfx(name: SfxName) {
  play(name)
}

export function installAudioUnlock() {
  if (typeof window === 'undefined') return () => undefined
  const unlock = () => unlockSfx()
  window.addEventListener('pointerdown', unlock, { passive: true })
  window.addEventListener('keydown', unlock)
  return () => {
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
  }
}
