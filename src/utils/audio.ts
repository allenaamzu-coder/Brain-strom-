// Gentle synthesized Web Audio feedback (zero external audio files needed)

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  frequency: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delay = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + duration + 0.02);
}

// Pentatonic marimba-like scale for spatial memory tiles
const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];

export const soundFx = {
  tileTone(index: number, enabled: boolean) {
    if (!enabled) return;
    const freq = PENTATONIC[index % PENTATONIC.length];
    playTone(freq, 0.22, 'triangle', 0.09);
  },

  correct(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.12, 'sine', 0.075, 0);
    playTone(659.25, 0.18, 'sine', 0.075, 0.065);
  },

  subtleTick(enabled: boolean) {
    if (!enabled) return;
    playTone(440, 0.07, 'sine', 0.045);
  },

  wrong(enabled: boolean) {
    if (!enabled) return;
    playTone(196, 0.14, 'triangle', 0.08, 0);
    playTone(164.81, 0.22, 'triangle', 0.07, 0.08);
  },

  levelUp(enabled: boolean) {
    if (!enabled) return;
    playTone(392.0, 0.14, 'triangle', 0.075, 0);
    playTone(523.25, 0.14, 'triangle', 0.075, 0.07);
    playTone(659.25, 0.22, 'triangle', 0.085, 0.14);
  },

  complete(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.16, 'sine', 0.08, 0);
    playTone(659.25, 0.16, 'sine', 0.08, 0.09);
    playTone(783.99, 0.2, 'sine', 0.08, 0.18);
    playTone(1046.5, 0.36, 'sine', 0.09, 0.27);
  },

  uiClick(enabled: boolean) {
    if (!enabled) return;
    playTone(587.33, 0.05, 'sine', 0.035);
  },
};
