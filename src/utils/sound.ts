/** Gentle Web Audio API sound effects (zero external files, safe offline). */

let audioCtx: AudioContext | null = null;

/** زر كتم الصوت في الشريط يوقف كل المؤثرات. */
let soundOn = true;
export const setSoundOn = (on: boolean) => {
  soundOn = on;
};
export const isSoundOn = () => soundOn;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

function playTone(
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08
) {
  const ctx = soundOn ? getCtx() : null;
  if (!ctx) return;
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playCorrectSound(enabled: boolean) {
  if (!enabled) return;
  try {
    playTone(523.25, 0, 0.16, 'triangle', 0.09); // C5
    playTone(659.25, 0.09, 0.18, 'triangle', 0.09); // E5
    playTone(783.99, 0.18, 0.28, 'triangle', 0.08); // G5
  } catch {
    // Ignore audio errors on restricted devices
  }
}

export function playRetrySound(enabled: boolean) {
  if (!enabled) return;
  try {
    playTone(340, 0, 0.14, 'sine', 0.05);
    playTone(290, 0.11, 0.18, 'sine', 0.045);
  } catch {
    // Ignore
  }
}

export function playCelebrateSound(enabled: boolean) {
  if (!enabled) return;
  try {
    playTone(523.25, 0, 0.14, 'triangle', 0.08);
    playTone(659.25, 0.08, 0.14, 'triangle', 0.08);
    playTone(783.99, 0.16, 0.16, 'triangle', 0.08);
    playTone(1046.5, 0.26, 0.42, 'triangle', 0.09);
  } catch {
    // Ignore
  }
}

export function playClickSound(enabled: boolean) {
  if (!enabled) return;
  try {
    playTone(580, 0, 0.05, 'sine', 0.03);
  } catch {
    // Ignore
  }
}
