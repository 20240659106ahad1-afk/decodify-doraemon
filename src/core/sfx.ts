export type SfxName = 'jump' | 'coin' | 'gem' | 'stomp' | 'spring' | 'hurt' | 'complete' | 'gameover' | 'combo';

const MUTE_KEY = 'decodify.muted.v1';

let audioContext: AudioContext | undefined;
const muteListeners = new Set<(muted: boolean) => void>();

/** Notified whenever mute is toggled (the music engine listens). */
export function onMuteChange(listener: (muted: boolean) => void): () => void {
  muteListeners.add(listener);
  return () => muteListeners.delete(listener);
}

/**
 * Browsers keep audio suspended until the first user gesture. Call once at
 * startup; the first key, click or tap resumes the shared context.
 */
export function unlockAudio(): void {
  if (typeof window === 'undefined') return;
  const resume = (): void => {
    const context = getAudioContext();
    if (context) resumeAudioContext(context);
    if (context?.state === 'running') {
      ['keydown', 'pointerdown', 'touchstart'].forEach((e) => window.removeEventListener(e, resume));
    }
  };
  ['keydown', 'pointerdown', 'touchstart'].forEach((e) => window.addEventListener(e, resume));
}

export function isMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Audio preference is optional when storage is unavailable.
  }
  muteListeners.forEach((listener) => listener(muted));
}

export function toggleMute(): boolean {
  const muted = !isMuted();
  setMuted(muted);
  return muted;
}

export function playSfx(name: SfxName): void {
  if (isMuted() || typeof window === 'undefined') return;

  const context = getAudioContext();
  if (!context) return;
  resumeAudioContext(context);
  const now = context.currentTime;
  const tones: Record<SfxName, Array<[number, number, number]>> = {
    jump: [[330, 0, 0.09], [440, 0.07, 0.08]],
    coin: [[880, 0, 0.06], [1320, 0.06, 0.09]],
    gem: [[660, 0, 0.07], [990, 0.06, 0.08], [1320, 0.13, 0.12]],
    stomp: [[150, 0, 0.08], [90, 0.06, 0.1]],
    spring: [[220, 0, 0.08], [440, 0.07, 0.1], [660, 0.14, 0.12]],
    hurt: [[180, 0, 0.1], [120, 0.09, 0.14]],
    complete: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.18]],
    gameover: [[220, 0, 0.15], [165, 0.14, 0.15], [110, 0.28, 0.22]],
    combo: [[784, 0, 0.05], [988, 0.05, 0.05], [1175, 0.1, 0.1]],
  };

  tones[name].forEach(([frequency, delay, duration]) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = name === 'hurt' || name === 'gameover' ? 'sawtooth' : 'square';
    oscillator.frequency.setValueAtTime(frequency, now + delay);
    gain.gain.setValueAtTime(0.055, now + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now + delay);
    oscillator.stop(now + delay + duration);
  });
}

export function getAudioContext(): AudioContext | undefined {
  if (audioContext && audioContext.state !== 'closed') return audioContext;

  const AudioContextClass =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return undefined;

  audioContext = new AudioContextClass();
  return audioContext;
}

function resumeAudioContext(context: AudioContext): void {
  if (context.state === 'suspended') {
    void context.resume().catch((error: unknown) => {
      console.warn('Could not resume game audio.', error);
    });
  }
}

