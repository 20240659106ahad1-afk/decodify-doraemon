import { getAudioContext, isMuted, onMuteChange } from '@/core/sfx';
import type { ThemeName } from '@/types';

/**
 * Adaptive background music, synthesised live with Web Audio. No files needed.
 *
 * Every biome has its own track (key, scale, tempo, instruments, drums). Each
 * track is split into layers — pad, bass, lead, harmony, hats, drums — and a
 * single `intensity` value (0..1) decides which layers are audible. GameScene
 * raises intensity when enemies are near, when a combo is running, when the
 * player is on their last life and as they approach the goal.
 *
 *   playMusic('lava');        // crossfades to the lava track
 *   setMusicIntensity(0.8);   // drums and harmony fade in, tempo nudges up
 *   setMusicDucked(true);     // muffled + quieter (pause menu)
 */

export type TrackName = 'menu' | ThemeName;

type Step = number | null;

interface Track {
  bpm: number;
  /** MIDI note of the key's tonic (60 = middle C). */
  root: number;
  scale: number[];
  /** One chord per bar, as scale degrees. */
  progression: number[];
  lead: OscillatorType;
  leadOctave: number;
  /** 16 steps per bar; numbers are scale degrees above the chord root. */
  leadPattern: Step[];
  bassPattern: Step[];
  kick: string;
  snare: string;
  hat: string;
  /** Low-pass brightness in Hz. */
  cutoff: number;
  /** Resting intensity for this track. */
  base: number;
}

const _ = null;
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];

const TRACKS: Record<TrackName, Track> = {
  menu: {
    bpm: 96, root: 60, scale: MAJOR, progression: [0, 5, 3, 4], lead: 'triangle', leadOctave: 12,
    leadPattern: [0, _, 2, _, 4, _, 2, _, 7, _, 4, _, 2, _, 4, _],
    bassPattern: [0, _, _, _, 4, _, _, _, 0, _, _, _, 4, _, 7, _],
    kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.',
    cutoff: 4200, base: 0.35,
  },
  meadow: {
    bpm: 120, root: 62, scale: MAJOR, progression: [0, 4, 5, 3], lead: 'square', leadOctave: 12,
    leadPattern: [0, 2, 4, 7, _, 4, 2, _, 0, 2, 4, 9, _, 7, 4, _],
    bassPattern: [0, _, 0, _, 4, _, 0, _, 0, _, 0, _, 4, _, 7, _],
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    cutoff: 5200, base: 0.3,
  },
  cave: {
    bpm: 88, root: 57, scale: MINOR, progression: [0, 6, 5, 6], lead: 'sine', leadOctave: 12,
    leadPattern: [0, _, _, 4, _, _, 7, _, _, _, 6, _, 4, _, _, _],
    bassPattern: [0, _, _, _, _, _, 0, _, _, _, 4, _, _, _, _, _],
    kick: 'x.........x.....', snare: '........x.......', hat: '..x.......x...x.',
    cutoff: 1900, base: 0.2,
  },
  dusk: {
    bpm: 100, root: 65, scale: LYDIAN, progression: [0, 1, 0, 1], lead: 'triangle', leadOctave: 12,
    leadPattern: [4, _, 2, _, 0, _, 2, 3, 4, _, _, 6, 4, _, 2, _],
    bassPattern: [0, _, _, 0, _, _, 4, _, 0, _, _, 0, _, _, 4, _],
    kick: 'x.....x...x.....', snare: '....x.......x...', hat: '..x...x...x...xx',
    cutoff: 3600, base: 0.28,
  },
  night: {
    bpm: 92, root: 58, scale: MINOR, progression: [0, 5, 2, 6], lead: 'sine', leadOctave: 12,
    leadPattern: [0, 2, 4, _, 7, _, 4, 2, 0, 2, 4, _, 9, _, 7, _],
    bassPattern: [0, _, _, _, 0, _, _, _, 4, _, _, _, 0, _, _, _],
    kick: 'x.......x.......', snare: '....x.......x...', hat: 'x...x...x...x...',
    cutoff: 2600, base: 0.25,
  },
  crystal: {
    bpm: 110, root: 66, scale: LYDIAN, progression: [0, 4, 1, 4], lead: 'triangle', leadOctave: 24,
    leadPattern: [0, 4, 7, 4, 2, 6, 9, 6, 0, 4, 7, 11, 9, 7, 4, 2],
    bassPattern: [0, _, _, _, _, _, 4, _, 0, _, _, _, 4, _, _, _],
    kick: 'x.......x..x....', snare: '....x.......x...', hat: '.x.x.x.x.x.x.x.x',
    cutoff: 6000, base: 0.32,
  },
  lava: {
    bpm: 138, root: 52, scale: PHRYGIAN, progression: [0, 1, 0, 6], lead: 'sawtooth', leadOctave: 12,
    leadPattern: [0, _, 0, 1, _, 0, 4, _, 0, _, 0, 1, _, 3, 1, _],
    bassPattern: [0, 0, _, 0, 0, _, 0, 0, 0, 0, _, 0, 1, _, 0, _],
    kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx',
    cutoff: 3000, base: 0.45,
  },
  frost: {
    bpm: 104, root: 64, scale: DORIAN, progression: [0, 3, 0, 4], lead: 'sine', leadOctave: 24,
    leadPattern: [4, _, _, 2, _, _, 0, _, 7, _, _, 6, _, 4, _, _],
    bassPattern: [0, _, _, _, 4, _, _, _, 0, _, _, _, 3, _, _, _],
    kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.',
    cutoff: 4800, base: 0.27,
  },
};

const VOLUME_KEY = 'decodify.musicVolume.v1';
const LOOKAHEAD_S = 0.15;
const TICK_MS = 30;
const MASTER_LEVEL = 0.3;

type LayerName = 'pad' | 'bass' | 'lead' | 'harmony' | 'hat' | 'drums';

let ctx: AudioContext | undefined;
let master: GainNode | undefined;
let filter: BiquadFilterNode | undefined;
let layers: Record<LayerName, GainNode> | undefined;
let noise: AudioBuffer | undefined;
let timer: number | undefined;
let trackName: TrackName | undefined;
let track: Track = TRACKS.menu;
let step = 0;
let nextTime = 0;
let intensity = 0.3;
let targetIntensity = 0.3;
let ducked = false;
let switchToken = 0;
let volume = readVolume();

onMuteChange(() => applyMaster(0.05));

/* ------------------------------------------------------------ public API */

/** Start (or crossfade to) a track. Safe to call every scene start. */
export function playMusic(name: TrackName = 'menu'): void {
  if (typeof window === 'undefined') return;
  if (!ensureGraph() || !ctx) return;
  const next = TRACKS[name] ? name : 'meadow';
  if (next === trackName && timer !== undefined) return;

  const token = ++switchToken;
  const wasPlaying = timer !== undefined;
  if (wasPlaying) master?.gain.setTargetAtTime(0, ctx.currentTime, 0.12);

  const begin = (): void => {
    if (token !== switchToken || !ctx) return;
    trackName = next;
    track = TRACKS[next];
    step = 0;
    nextTime = ctx.currentTime + 0.06;
    targetIntensity = track.base;
    intensity = track.base;
    if (timer === undefined) timer = window.setInterval(tick, TICK_MS);
    applyMaster(0.4);
  };
  if (wasPlaying) window.setTimeout(begin, 420);
  else begin();
}

export function stopMusic(): void {
  switchToken++;
  if (ctx && master) master.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
  if (timer !== undefined) window.clearInterval(timer);
  timer = undefined;
  trackName = undefined;
}

/** 0 = calm, 1 = full band. Smoothed, so call it as often as you like. */
export function setMusicIntensity(value: number): void {
  targetIntensity = clamp01(value);
}

export function trackBaseIntensity(name: TrackName): number {
  return (TRACKS[name] ?? TRACKS.meadow).base;
}

/** Muffle and lower the music, e.g. while paused. */
export function setMusicDucked(value: boolean): void {
  ducked = value;
  applyMaster(0.15);
}

export function getMusicVolume(): number {
  return volume;
}

export function setMusicVolume(value: number): number {
  volume = Math.round(clamp01(value) * 10) / 10;
  try {
    localStorage.setItem(VOLUME_KEY, String(volume));
  } catch {
    // Optional preference.
  }
  applyMaster(0.05);
  return volume;
}

export function changeMusicVolume(delta: number): number {
  return setMusicVolume(volume + delta);
}

/* -------------------------------------------------------------- engine */

function ensureGraph(): boolean {
  const context = getAudioContext();
  if (!context) return false;
  if (ctx === context && master) return true;

  ctx = context;
  filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 0.7;
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(filter);
  filter.connect(ctx.destination);

  const make = (): GainNode => {
    const g = ctx!.createGain();
    g.gain.value = 0;
    g.connect(master!);
    return g;
  };
  layers = { pad: make(), bass: make(), lead: make(), harmony: make(), hat: make(), drums: make() };

  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return true;
}

function tick(): void {
  if (!ctx || !layers) return;
  if (ctx.state !== 'running') {
    // Waiting for the first click/key (autoplay policy). Don't build a backlog.
    nextTime = ctx.currentTime + 0.05;
    return;
  }

  intensity += (targetIntensity - intensity) * 0.06;
  const levels = layerLevels(intensity);
  const now = ctx.currentTime;
  (Object.keys(levels) as LayerName[]).forEach((name) => {
    layers![name].gain.setTargetAtTime(levels[name], now, 0.35);
  });
  if (filter) {
    const cutoff = ducked ? 650 : Math.min(12000, track.cutoff * (0.75 + 0.6 * intensity));
    filter.frequency.setTargetAtTime(cutoff, now, 0.2);
  }

  while (nextTime < now + LOOKAHEAD_S) {
    const stepDur = 60 / (track.bpm * (1 + 0.06 * intensity)) / 4;
    scheduleStep(step, nextTime, stepDur, levels);
    nextTime += stepDur;
    step++;
  }
}

function layerLevels(i: number): Record<LayerName, number> {
  return {
    pad: 0.85 - 0.3 * i,
    bass: 0.7 + 0.3 * i,
    lead: clamp01((i - 0.12) / 0.25),
    harmony: clamp01((i - 0.7) / 0.2) * 0.6,
    hat: clamp01((i - 0.28) / 0.2),
    drums: clamp01((i - 0.5) / 0.2),
  };
}

function scheduleStep(n: number, t: number, stepDur: number, levels: Record<LayerName, number>): void {
  if (!layers) return;
  const s = n % 16;
  const barIndex = Math.floor(n / 16);
  const chord = track.progression[barIndex % track.progression.length];

  if (s === 0) {
    for (const degree of [0, 2, 4]) {
      tone(midiFreq(degreeToMidi(chord + degree)), t, stepDur * 16, 'triangle', 0.07, layers.pad, 0.4, 5);
    }
  }

  const bass = track.bassPattern[s];
  if (bass !== null && bass !== undefined) {
    tone(midiFreq(degreeToMidi(chord + bass) - 24), t, stepDur * 1.8, 'triangle', 0.32, layers.bass, 0.01);
  }

  const lead = track.leadPattern[s];
  if (lead !== null && lead !== undefined && levels.lead > 0.02) {
    // Every fourth bar the second half rises a step, so the loop breathes.
    const lift = barIndex % 4 === 3 && s >= 8 ? 1 : 0;
    const midi = degreeToMidi(chord + lead + lift) + track.leadOctave;
    const leadVol = track.lead === 'sawtooth' || track.lead === 'square' ? 0.05 : 0.11;
    tone(midiFreq(midi), t, stepDur * 1.6, track.lead, leadVol, layers.lead, 0.012);
    if (levels.harmony > 0.02) {
      const harmony = degreeToMidi(chord + lead + lift + 2) + track.leadOctave + 12;
      tone(midiFreq(harmony), t, stepDur * 1.2, 'triangle', 0.05, layers.harmony, 0.01);
    }
  }

  if (track.hat[s] === 'x' && levels.hat > 0.02) noiseHit(t, 0.035, 7000, 0.12, layers.hat);
  if (levels.drums > 0.02) {
    if (track.kick[s] === 'x') kick(t, layers.drums);
    if (track.snare[s] === 'x') noiseHit(t, 0.14, 1400, 0.3, layers.drums);
  }
}

function degreeToMidi(degree: number): number {
  const len = track.scale.length;
  const octave = Math.floor(degree / len);
  const index = ((degree % len) + len) % len;
  return track.root + track.scale[index] + 12 * octave;
}

function midiFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function tone(
  freq: number,
  t: number,
  dur: number,
  type: OscillatorType,
  vol: number,
  out: AudioNode,
  attack: number,
  detune = 0,
): void {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (detune) osc.detune.setValueAtTime(detune, t);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(vol, t + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(env);
  env.connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function kick(t: number, out: AudioNode): void {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(140, t);
  osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  env.gain.setValueAtTime(0.7, t);
  env.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  osc.connect(env);
  env.connect(out);
  osc.start(t);
  osc.stop(t + 0.22);
}

function noiseHit(t: number, dur: number, highpass: number, vol: number, out: AudioNode): void {
  if (!ctx || !noise) return;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = highpass;
  const env = ctx.createGain();
  env.gain.setValueAtTime(vol, t);
  env.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(hp);
  hp.connect(env);
  env.connect(out);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

function applyMaster(timeConstant: number): void {
  if (!ctx || !master || timer === undefined) return;
  const level = isMuted() ? 0 : volume * MASTER_LEVEL * (ducked ? 0.55 : 1);
  master.gain.setTargetAtTime(level, ctx.currentTime, timeConstant);
}

function readVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    if (raw !== null && !Number.isNaN(Number(raw))) return clamp01(Number(raw));
  } catch {
    // Fall through to default.
  }
  return 0.7;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
