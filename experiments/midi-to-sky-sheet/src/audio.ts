import { INSTRUMENTS, type InstrumentId } from './converter'

const SYNTH_SR = 44100
const pcmCache = new Map<string, Float32Array>()
const warmed = new Set<InstrumentId>()

const midiToFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

function normalize(samples: Float32Array, peak: number): Float32Array {
  let max = 0
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i])
    if (a > max) max = a
  }
  if (max > 0) {
    const gain = peak / max
    for (let i = 0; i < samples.length; i++) samples[i] *= gain
  }
  return samples
}

/** Additive piano-ish tone: decaying sine partials, brighter in the low register. */
function renderPiano(midi: number): Float32Array {
  const sr = SYNTH_SR
  const freq = midiToFreq(midi)
  const n = Math.floor(sr * 1.9)
  const out = new Float32Array(n)
  const brightness = 1 - clamp01((midi - 48) / 48) * 0.4
  const tau = 1.45 - clamp01((midi - 48) / 40) * 0.75

  const partials = [1, 2.002, 3.006, 4.012, 5.02, 6.03, 7.042, 8.055]
  for (let k = 0; k < partials.length; k++) {
    const mult = partials[k]
    const f = freq * mult
    if (f > sr * 0.42) break
    const amp = (k === 0 ? 1 : 0.5 / Math.pow(k, 1.15)) * (k === 0 ? 1 : brightness + 0.15)
    const tauK = tau / (1 + k * 0.5)
    const mul = Math.exp(-1 / (tauK * sr))
    const w = (2 * Math.PI * f) / sr
    let env = amp
    for (let i = 0; i < n; i++) {
      out[i] += Math.sin(w * i) * env
      env *= mul
    }
  }

  // Soft hammer attack and a faded tail so notes never click.
  const attack = Math.floor(sr * 0.004)
  for (let i = 0; i < attack; i++) out[i] *= i / attack
  const fade = Math.floor(sr * 0.14)
  for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade
  return normalize(out, 0.82)
}

/** Karplus-Strong plucked string, slightly darkened for a nylon guitar body. */
function renderGuitar(midi: number): Float32Array {
  const sr = SYNTH_SR
  const freq = midiToFreq(midi)
  const n = Math.floor(sr * 1.7)
  const period = Math.max(2, Math.round(sr / freq - 0.5))
  const tau = 1.4 - clamp01((midi - 48) / 36) * 0.7
  const loopGain = Math.exp(-1 / (tau * freq))
  const out = new Float32Array(n)

  // Deterministic noise burst + a little body tone to excite the string.
  let seed = (Math.imul(midi, 2654435761) >>> 0) || 1
  const rand = () => {
    seed ^= seed << 13
    seed >>>= 0
    seed ^= seed >>> 17
    seed ^= seed << 5
    seed >>>= 0
    return (seed / 4294967296) * 2 - 1
  }
  const first = new Float32Array(period)
  let lp = 0
  for (let i = 0; i < period; i++) {
    lp += 0.32 * (rand() - lp)
    first[i] = lp + 0.22 * Math.sin((2 * Math.PI * i) / period)
  }
  let mean = 0
  for (let i = 0; i < period; i++) mean += first[i]
  mean /= period
  for (let i = 0; i < period; i++) first[i] -= mean

  const copy = Math.min(period, n)
  for (let i = 0; i < copy; i++) out[i] = first[i]
  for (let i = period; i < n; i++) {
    const prev = i - period
    out[i] = loopGain * 0.5 * (out[prev] + (prev > 0 ? out[prev - 1] : 0))
  }

  // One-pole lowpass blends in a softer body, then fade the tail.
  let y = 0
  for (let i = 0; i < n; i++) {
    y += 0.58 * (out[i] - y)
    out[i] = 0.55 * out[i] + 0.55 * y
  }
  const attack = Math.floor(sr * 0.002)
  for (let i = 0; i < attack; i++) out[i] *= i / attack
  const fade = Math.floor(sr * 0.16)
  for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade
  return normalize(out, 0.8)
}

function pcm(instrument: InstrumentId, midi: number): Float32Array {
  const key = `${instrument}:${midi}`
  const hit = pcmCache.get(key)
  if (hit) return hit
  const samples = instrument === 'Piano' ? renderPiano(midi) : renderGuitar(midi)
  pcmCache.set(key, samples)
  return samples
}

/** Render a sheet's 15 keys in idle slices so the first Play press is instant. */
export function warmupInstrument(instrument: InstrumentId): void {
  if (warmed.has(instrument)) return
  warmed.add(instrument)
  const notes = INSTRUMENTS[instrument].notes
  let index = 0
  const step = () => {
    if (index >= notes.length) return
    pcm(instrument, notes[index++])
    window.setTimeout(step, 12)
  }
  window.setTimeout(step, 40)
}

interface LiveSource {
  src: AudioBufferSourceNode
  gain: GainNode
}

/** Small Web Audio synth that plays sheet notes for Piano and Guitar. */
export class Synth {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private buffers = new Map<string, AudioBuffer>()
  private live = new Set<LiveSource>()

  ensure(): AudioContext {
    if (!this.ctx) {
      const Ctor: typeof AudioContext =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new Ctor()
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -16
      comp.knee.value = 16
      comp.ratio.value = 5
      comp.attack.value = 0.004
      comp.release.value = 0.22
      const master = ctx.createGain()
      master.gain.value = 0.9
      master.connect(comp)
      comp.connect(ctx.destination)
      this.ctx = ctx
      this.master = master
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    return this.ctx
  }

  /** Current audio clock in seconds; does not create a context before one exists. */
  time(): number {
    return this.ctx ? this.ctx.currentTime : 0
  }

  /** True while the audio clock is actually advancing (browser audio is unlocked). */
  isRunning(): boolean {
    return this.ctx?.state === 'running'
  }

  private audioBuffer(instrument: InstrumentId, midi: number): AudioBuffer {
    const key = `${instrument}:${midi}`
    const hit = this.buffers.get(key)
    if (hit) return hit
    const ctx = this.ensure()
    const samples = pcm(instrument, midi)
    const buffer = ctx.createBuffer(1, samples.length, SYNTH_SR)
    buffer.getChannelData(0).set(samples)
    this.buffers.set(key, buffer)
    return buffer
  }

  playAt(instrument: InstrumentId, midi: number, when: number, volume = 1): void {
    const ctx = this.ensure()
    const src = ctx.createBufferSource()
    src.buffer = this.audioBuffer(instrument, midi)
    const gain = ctx.createGain()
    gain.gain.value = 0.78 * volume
    src.connect(gain)
    gain.connect(this.master as GainNode)
    const entry: LiveSource = { src, gain }
    this.live.add(entry)
    src.onended = () => {
      this.live.delete(entry)
      try {
        src.disconnect()
        gain.disconnect()
      } catch {
        /* already torn down */
      }
    }
    src.start(Math.max(when, ctx.currentTime))
  }

  /** Play a key immediately (keypad taps, pill clicks, physical keys). */
  preview(instrument: InstrumentId, midi: number, volume = 1): void {
    const ctx = this.ensure()
    this.playAt(instrument, midi, ctx.currentTime + 0.005, volume)
  }

  /** Cut every sounding and scheduled note. */
  stopAll(): void {
    for (const entry of this.live) {
      try {
        entry.src.onended = null
        entry.src.stop()
        entry.src.disconnect()
        entry.gain.disconnect()
      } catch {
        /* already stopped */
      }
    }
    this.live.clear()
  }
}
