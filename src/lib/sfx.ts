/**
 * PAYDAY 2 UI sound playback.
 *
 * The cues are real PAYDAY 2 samples: in-bank Wwise media for hover/tab/error
 * and streamed `.stream` WEMs for the skill-invest and item-buy events
 * (`soundbanks/streamed/menu/<sourceID>` entries), re-encoded to small OGG
 * files in `public/assets/sfx/`. They are preloaded and decoded once the
 * AudioContext is unlocked by the first user gesture, then played through a
 * small voice pool so fast hovers/clicks never cut each other off.
 *
 * Event mapping (from pd2-lua `lib/managers/menu/`):
 *   hover      -> highlight
 *   tab        -> menu_enter
 *   skillBasic -> menu_skill_investment      (sourceID 473854007)
 *   skillAce   -> menu_skill_investment      (same event, game has no ace cue)
 *   refund     -> menu_skill_investment      (refund_point uses the same event)
 *   equip      -> item_buy                   (sourceID 717001668)
 *   error      -> menu_error
 *
 * If a file cannot be fetched or decoded (offline build, blocked asset), the
 * matching cue falls back to a quiet procedural Web Audio approximation so the
 * UI never turns silently broken.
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
const MAX_VOICES = 12
const MASTER_GAIN = 0.5

const BASE = `${import.meta.env.BASE_URL}assets/sfx/`

const FILES: Record<SfxName, string> = {
  hover: 'hover.ogg',
  tab: 'tab.ogg',
  skillBasic: 'skill_basic.ogg',
  skillAce: 'skill_ace.ogg',
  refund: 'refund.ogg',
  equip: 'equip.ogg',
  error: 'error.ogg',
}

const GAINS: Record<SfxName, number> = {
  hover: 0.55,
  tab: 0.7,
  skillBasic: 0.45,
  skillAce: 0.5,
  refund: 0.45,
  // The long streamed item_buy clip is hotter than the short UI ticks.
  equip: 0.34,
  error: 0.6,
}

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noiseBuffer: AudioBuffer | null = null
let enabled = readEnabled()
let lastHover = 0
let loadPromise: Promise<void> | null = null

const buffers = new Map<SfxName, AudioBuffer>()
const failed = new Set<SfxName>()
const voices: AudioBufferSourceNode[] = []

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
  if (master && ctx) {
    master.gain.setTargetAtTime(value ? MASTER_GAIN : 0, ctx.currentTime, 0.01)
  }
  if (value && ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined)
  }
}

function ensureContext() {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    ctx = new Ctor()
    master = ctx.createGain()
    master.gain.value = enabled ? MASTER_GAIN : 0
    master.connect(ctx.destination)
  }
  return ctx
}

/** Decode every cue once; failures mark that cue for the synth fallback. */
function loadSamples() {
  if (loadPromise) return loadPromise
  const context = ctx
  if (!context) return Promise.resolve()
  loadPromise = Promise.all(
    (Object.keys(FILES) as SfxName[]).map(async (name) => {
      try {
        const res = await fetch(`${BASE}${FILES[name]}`, { cache: 'force-cache' })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.arrayBuffer()
        buffers.set(name, await context.decodeAudioData(data))
      } catch {
        failed.add(name)
      }
    }),
  ).then(() => undefined)
  return loadPromise
}

/** Must be called from a user gesture at least once; safe to call repeatedly. */
export function unlockSfx() {
  const context = ensureContext()
  if (!context) return
  if (context.state === 'suspended') void context.resume().catch(() => undefined)
  void loadSamples()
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

function trimVoices() {
  while (voices.length > MAX_VOICES) {
    const oldest = voices.shift()
    try {
      oldest?.stop()
    } catch {
      /* already stopped */
    }
  }
}

function playSample(context: AudioContext, out: GainNode, name: SfxName) {
  const buffer = buffers.get(name)
  if (!buffer) return false
  const source = context.createBufferSource()
  source.buffer = buffer
  const gain = context.createGain()
  gain.gain.value = GAINS[name]
  source.connect(gain)
  gain.connect(out)
  voices.push(source)
  trimVoices()
  source.onended = () => {
    const index = voices.indexOf(source)
    if (index >= 0) voices.splice(index, 1)
    gain.disconnect()
  }
  source.start()
  return true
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

/** Quiet synth approximation, used only when a sample failed to load. */
function playFallback(context: AudioContext, out: GainNode, name: SfxName) {
  switch (name) {
    case 'hover':
      click(context, out, { dur: 0.014, gain: 0.035, freq: 2600, q: 3.2 })
      tone(context, out, { freq: 2320, to: 1980, dur: 0.035, gain: 0.012, type: 'triangle' })
      break
    case 'tab':
      click(context, out, { dur: 0.03, gain: 0.09, freq: 1400, q: 1.6 })
      tone(context, out, { freq: 190, to: 132, dur: 0.09, gain: 0.05, type: 'sine', filter: { type: 'lowpass', freq: 520 } })
      break
    case 'skillBasic':
      click(context, out, { dur: 0.035, gain: 0.1, freq: 1900, q: 1.2 })
      tone(context, out, { freq: 700, to: 1050, dur: 0.11, gain: 0.04, type: 'square', filter: { type: 'bandpass', freq: 1200, q: 1.1 } })
      break
    case 'skillAce':
      click(context, out, { dur: 0.04, gain: 0.12, freq: 2300, q: 1.1 })
      click(context, out, { dur: 0.035, gain: 0.09, freq: 1500, q: 1.4, delay: 0.07 })
      tone(context, out, { freq: 1480, to: 1760, dur: 0.16, gain: 0.028, type: 'triangle', filter: { type: 'bandpass', freq: 2200, q: 0.8 } })
      break
    case 'refund':
      click(context, out, { dur: 0.03, gain: 0.055, freq: 720, q: 1.2, type: 'lowpass' })
      tone(context, out, { freq: 520, to: 150, dur: 0.24, gain: 0.045, type: 'sine', filter: { type: 'lowpass', freq: 760 } })
      break
    case 'equip':
      click(context, out, { dur: 0.03, gain: 0.09, freq: 1700, q: 1.6 })
      tone(context, out, { freq: 330, to: 260, dur: 0.08, gain: 0.045, type: 'triangle', filter: { type: 'lowpass', freq: 900 } })
      break
    case 'error':
      tone(context, out, { freq: 138, to: 104, dur: 0.17, gain: 0.06, type: 'sawtooth', filter: { type: 'bandpass', freq: 340, q: 1.4 } })
      click(context, out, { dur: 0.05, gain: 0.05, freq: 900, q: 1.2 })
      break
  }
}

export function playSfx(name: SfxName) {
  if (!enabled) return
  // Never create the context outside a user gesture (autoplay policy).
  const context = ctx
  if (!context || !master || context.state !== 'running') return
  if (name === 'hover') {
    const now = performance.now()
    if (now - lastHover < HOVER_THROTTLE_MS) return
    lastHover = now
  }
  if (playSample(context, master, name)) return
  if (failed.has(name)) playFallback(context, master, name)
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
