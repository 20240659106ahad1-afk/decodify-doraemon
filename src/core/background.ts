import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { THEMES } from '@/config/theme';
import { TEX } from '@/core/textures';
import type { Theme, ThemeName } from '@/types';

/**
 * Adds the supplied landscape artwork as a fixed, screen-space background.
 */
export function createBackground(scene: Phaser.Scene, theme: Theme): void {
  const name = (Object.keys(THEMES) as ThemeName[]).find((key) => THEMES[key] === theme);
  scene.cameras.main.setBackgroundColor(theme.sky);
  scene.add
    .image(GAME.WIDTH / 2, GAME.HEIGHT / 2, TEX.background)
    .setScrollFactor(0)
    .setDepth(DEPTH.background);
  if (name) createAmbience(scene, name, theme);
}

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Screen-space weather for each biome: pollen, dust, fireflies, sparkles,
 * embers and snow. Uses the shared particle texture, tinted per theme.
 */
export function createAmbience(scene: Phaser.Scene, name: ThemeName, theme: Theme): void {
  if (reducedMotion() || !scene.textures.exists(TEX.particle)) return;

  const W = GAME.WIDTH;
  const H = GAME.HEIGHT;
  const configs: Record<ThemeName, Phaser.Types.GameObjects.Particles.ParticleEmitterConfig> = {
    meadow: {
      x: { min: -20, max: W }, y: { min: 60, max: H - 80 },
      speedX: { min: 15, max: 45 }, speedY: { min: -12, max: 12 },
      lifespan: 9000, frequency: 340, scale: { min: 0.25, max: 0.45 },
      alpha: { start: 0.8, end: 0 }, tint: 0xfff6c2,
    },
    cave: {
      x: { min: 0, max: W }, y: { min: 0, max: H },
      speedX: { min: -8, max: 8 }, speedY: { min: 4, max: 14 },
      lifespan: 7000, frequency: 200, scale: { min: 0.15, max: 0.35 },
      alpha: { start: 0.45, end: 0 }, tint: theme.accent,
    },
    dusk: {
      x: { min: 0, max: W }, y: { min: H * 0.45, max: H },
      speedX: { min: -14, max: 14 }, speedY: { min: -18, max: 4 },
      lifespan: 4200, frequency: 240, scale: { start: 0.5, end: 0.1 },
      alpha: { start: 0.9, end: 0 }, tint: 0xffc48a, blendMode: Phaser.BlendModes.ADD,
    },
    night: {
      x: { min: 0, max: W }, y: { min: H * 0.4, max: H },
      speedX: { min: -16, max: 16 }, speedY: { min: -16, max: 6 },
      lifespan: 4500, frequency: 260, scale: { start: 0.5, end: 0.1 },
      alpha: { start: 0.95, end: 0 }, tint: 0xfff3a0, blendMode: Phaser.BlendModes.ADD,
    },
    crystal: {
      x: { min: 0, max: W }, y: { min: 0, max: H },
      speed: 0, lifespan: 1400, frequency: 120, scale: { start: 0.8, end: 0 },
      alpha: { start: 1, end: 0 }, tint: [theme.accent, theme.cloud], blendMode: Phaser.BlendModes.ADD,
    },
    lava: {
      x: { min: 0, max: W }, y: H + 8,
      speedX: { min: -20, max: 20 }, speedY: { min: -110, max: -45 },
      lifespan: 5200, frequency: 70, scale: { start: 0.55, end: 0 },
      alpha: { start: 1, end: 0 }, tint: [0xffb347, 0xff6b3d, 0xffe56b], blendMode: Phaser.BlendModes.ADD,
    },
    frost: {
      x: { min: -40, max: W + 40 }, y: -8,
      speedX: { min: -25, max: 10 }, speedY: { min: 35, max: 80 },
      lifespan: 9000, frequency: 55, scale: { min: 0.25, max: 0.6 },
      alpha: { start: 0.9, end: 0.3 }, tint: 0xffffff,
    },
  };

  const emitter = scene.add.particles(0, 0, TEX.particle, configs[name]);
  emitter.setScrollFactor(0).setDepth(DEPTH.tiles - 1);
  // Pre-warm so the screen isn't empty for the first few seconds.
  emitter.fastForward(4000);
}
