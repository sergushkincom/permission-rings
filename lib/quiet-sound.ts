export const SOUND_STORAGE_KEY = 'sound'

export type QuietSound = 'drop' | 'undo'

type Tone = {
  frequency: number
  duration: number
  gain: number
  type: OscillatorType
  delay?: number
}

const SOUND_TONES: Record<QuietSound, Tone[]> = {
  // Soft, short click as a face lands on a ring.
  drop: [{ frequency: 880, duration: 0.048, gain: 0.055, type: 'triangle' }],
  // Lower two-note fall, distinct from the drop click.
  undo: [
    { frequency: 392, duration: 0.07, gain: 0.045, type: 'sine' },
    { frequency: 262, duration: 0.09, gain: 0.04, type: 'sine', delay: 0.055 },
  ],
}

let audio: AudioContext | null = null
const listeners = new Set<() => void>()

export function soundEnabledFromStored(value: string | null): boolean {
  return value === 'on'
}

export function readSoundEnabled(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return soundEnabledFromStored(window.localStorage.getItem(SOUND_STORAGE_KEY))
  } catch {
    return false
  }
}

export function writeSoundEnabled(on: boolean) {
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, on ? 'on' : 'off')
  } catch {
    // Private mode can refuse storage. The toggle still works for this visit.
  }
  for (const listener of listeners) listener()
}

export function subscribeSound(onChange: () => void) {
  listeners.add(onChange)
  const onStorage = (event: StorageEvent) => {
    if (event.key === SOUND_STORAGE_KEY || event.key === null) onChange()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener('storage', onStorage)
  }
}

function contextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null
  return window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ?? null
}

function getAudio(): AudioContext | null {
  const Ctor = contextConstructor()
  if (!Ctor) return null
  if (!audio) audio = new Ctor()
  if (audio.state === 'suspended') void audio.resume()
  return audio
}

/** Resume audio from a click. Does not play a sound. */
export function unlockSound() {
  getAudio()
}

function playTone(ctx: AudioContext, tone: Tone) {
  const start = ctx.currentTime + (tone.delay ?? 0)
  const osc = ctx.createOscillator()
  const amp = ctx.createGain()
  osc.type = tone.type
  osc.frequency.value = tone.frequency
  osc.frequency.setValueAtTime(tone.frequency, start)
  amp.gain.setValueAtTime(0.0001, start)
  amp.gain.exponentialRampToValueAtTime(tone.gain, start + 0.008)
  amp.gain.exponentialRampToValueAtTime(0.0001, start + tone.duration)
  osc.connect(amp)
  amp.connect(ctx.destination)
  osc.start(start)
  osc.stop(start + tone.duration + 0.02)
}

export function playQuietSound(kind: QuietSound) {
  if (!readSoundEnabled()) return
  const ctx = getAudio()
  if (!ctx) return
  for (const tone of SOUND_TONES[kind]) playTone(ctx, tone)
}
