import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { THEMES } from '@/config/theme';
import { TEX } from '@/core/textures';
import type { Theme, ThemeName } from '@/types';

function blendColor(from: number, to: number, amount: number): number {
  const channel = (shift: number): number => {
    const start = (from >> shift) & 0xff;
    const end = (to >> shift) & 0xff;
    return Math.round(start + (end - start) * amount);
  };
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

/**
 * Procedural, theme-driven sky and parallax scenery. No external assets needed.
 */
export function createBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  scene.cameras.main.setBackgroundColor(theme.sky);

  const sky = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.background);
  const bands = 36;
  const bandHeight = Math.ceil(GAME.HEIGHT / bands);
  for (let band = 0; band < bands; band++) {
    const color = blendColor(theme.sky, theme.hillFar, (band / bands) * 0.62);
    sky.fillStyle(color, 1);
    sky.fillRect(0, band * bandHeight, GAME.WIDTH, bandHeight + 1);
  }

  const luminance =
    (((theme.sky >> 16) & 0xff) * 0.2126 +
      ((theme.sky >> 8) & 0xff) * 0.7152 +
      (theme.sky & 0xff) * 0.0722) /
    255;
  if (luminance < 0.3) {
    const stars = scene.add.graphics().setScrollFactor(0.08).setDepth(DEPTH.clouds - 1);
    stars.fillStyle(0xffffff, 0.72);
    let seed = 17;
    for (let i = 0; i < 54; i++) {
      seed = (seed * 16807) % 2147483647;
      const x = (seed / 2147483647) * GAME.WIDTH;
      seed = (seed * 16807) % 2147483647;
      const y = 24 + (seed / 2147483647) * 240;
      stars.fillRect(x, y, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
    }
    if (!reducedMotion()) {
      scene.tweens.add({ targets: stars, alpha: 0.45, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  // Sun / moon, pinned to the camera.
  const sun = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.hills - 1);
  sun.fillStyle(theme.accent, 0.16);
  sun.fillCircle(GAME.WIDTH - 150, 110, 96);
  sun.fillStyle(theme.accent, 0.1);
  sun.fillCircle(GAME.WIDTH - 150, 110, 118);
  sun.fillStyle(0xffffff, 0.18);
  sun.fillCircle(GAME.WIDTH - 150, 110, 80);
  sun.fillStyle(0xffffff, 0.3);
  sun.fillCircle(GAME.WIDTH - 150, 110, 52);

  const farWidth = widthPx * 0.25 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 1);
  for (let x = -80; x < farWidth + 200; x += 180) {
    far.fillEllipse(x, GAME.HEIGHT - 6, 340, 220);
  }

  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add
    .graphics()
    .setScrollFactor(0.45)
    .setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 1);
  for (let x = 40; x < nearWidth + 200; x += 240) {
    near.fillEllipse(x, GAME.HEIGHT + 18, 420, 210);
  }

  const cloudWidth = widthPx * 0.1 + GAME.WIDTH;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, 0.75);
  let seed = 3;
  for (let x = 0; x < cloudWidth + 300; x += 260) {
    const y = 70 + ((seed = (seed * 7 + 5) % 11) / 11) * 110;
    clouds.fillEllipse(x, y, 150, 34);
    clouds.fillEllipse(x + 50, y - 12, 100, 30);
  }

  if (!reducedMotion()) {
    // Clouds drift on their own, so the sky feels alive even when standing still.
    scene.tweens.add({ targets: clouds, x: -220, duration: 70000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.tweens.add({ targets: sun, alpha: 0.75, duration: 3200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  const name = (Object.keys(THEMES) as ThemeName[]).find((key) => THEMES[key] === theme);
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
