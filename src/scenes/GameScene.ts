import Phaser from 'phaser';
import { ask } from '@/ai/client';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { createPlayer } from '@/content/player';
import type { Coin } from '@/entities/Coin';
import { Checkpoint } from '@/entities/Checkpoint';
import type { Enemy } from '@/entities/Enemy';
import type { KeyItem } from '@/entities/KeyItem';
import type { LockedGate } from '@/entities/LockedGate';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';
import type { SecretWall } from '@/entities/SecretWall';
import type { Spring } from '@/entities/Spring';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import { TuningPanel } from '@/ui/TuningPanel';
import type { LevelDef, RunResult } from '@/types';
import { isMuted, playSfx, toggleMute } from '@/core/sfx';
import { changeMusicVolume, playMusic, setMusicIntensity, trackBaseIntensity } from '@/core/music';

/** Chain coins and stomps within this window to build a score multiplier. */
const COMBO_WINDOW_MS = 2200;
/** Combo points needed per multiplier step (coin = 1, stomp = 2). */
const COMBO_STEP = 4;
const COMBO_MAX = 5;

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  keys: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  gates: Phaser.Physics.Arcade.StaticGroup;
  checkpoints: Phaser.Physics.Arcade.StaticGroup;
  secretWalls: Phaser.Physics.Arcade.StaticGroup;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
}

interface GameSceneData {
  levelId?: string;
  checkpoint?: { x: number; y: number };
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, finish).
 *
 * Deliberately flat — you can read it top to bottom. Systems live in
 * `src/systems` so this file stays about *rules*, not plumbing.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;

  private finished = false;
  private dying = false;
  private tuning?: TuningPanel;
  private checkpointSpawn?: { x: number; y: number };
  private sceneGeneration = 0;
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();
  private comboCount = 0;
  private comboMultiplier = 1;
  private comboExpiresAt = 0;

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData = {}): void {
    this.sceneGeneration += 1;
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.checkpointSpawn = data.checkpoint;
    this.platformPrev.clear();
    this.comboCount = 0;
    this.comboMultiplier = 1;
    this.comboExpiresAt = 0;
    gameState.startLevel(def.id);
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;

    const theme = resolveTheme(def.theme);
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      keys: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      gates: this.physics.add.staticGroup(),
      checkpoints: this.physics.add.staticGroup(),
      secretWalls: this.physics.add.staticGroup(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
    };

    this.level = new LevelManager(this, def);
    this.level.build();

    if (data.checkpoint) {
      const activeCheckpoint = this.groups.checkpoints
        .getChildren()
        .find(
          (object): object is Checkpoint =>
            object instanceof Checkpoint &&
            object.x === data.checkpoint?.x && object.y === data.checkpoint?.y,
        );
      activeCheckpoint?.activate();
    }

    const spawn = data.checkpoint ?? this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.player = createPlayer(this, spawn.x, spawn.y);

    this.setupCamera();
    this.setupCollisions();

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    this.time.delayedCall(500, () => this.maybeOfferAdaptiveHint());
    this.bindKeys();
    this.sound.mute = isMuted();

    // Each biome has its own track; intensity follows what's happening on screen.
    playMusic(def.theme ?? 'meadow');
    this.updateMusicIntensity();
    this.time.addEvent({ delay: 300, loop: true, callback: () => this.updateMusicIntensity() });
    bus.emit('combo:changed', { count: 0, multiplier: 1, windowMs: COMBO_WINDOW_MS });

    this.events.once('shutdown', () => {
      this.sceneGeneration += 1;
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (!this.finished) gameState.tickRun(delta);
    if (this.comboCount > 0 && time > this.comboExpiresAt) this.resetCombo();
    if (this.finished || this.dying) return;

    this.player.update(time, delta);
    this.carryRiders();

    if (this.player.y > this.level.heightPx + 120) this.killPlayer();
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(this.player, this.level.oneways);
    this.physics.add.collider(this.player, this.groups.platforms);
    this.physics.add.collider(this.player, this.groups.gates, (_player, object) => {
      this.handleGate(object as LockedGate);
    });
    this.physics.add.collider(this.player, this.groups.secretWalls, (_player, object) => {
      this.handleSecretWall(object as SecretWall);
    });

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.keys, (_p, object) => {
      this.handleKey(object as KeyItem);
    });

    this.physics.add.overlap(this.player, this.groups.checkpoints, (_p, object) => {
      this.handleCheckpoint(object as Checkpoint);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer();
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.finished) this.scene.restart({ levelId: this.levelDef.id });
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
    this.input.keyboard?.on('keydown-M', () => {
      const muted = toggleMute();
      this.sound.mute = muted;
      bus.emit('toast', { text: muted ? 'Sound muted' : 'Sound on' });
    });
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (event.key === '-' || event.key === '_') this.nudgeVolume(-0.1);
      if (event.key === '=' || event.key === '+') this.nudgeVolume(0.1);
    });
  }

  private nudgeVolume(delta: number): void {
    const volume = changeMusicVolume(delta);
    bus.emit('toast', { text: `Music volume ${Math.round(volume * 100)}%` });
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    gameState.addCoin();
    if (coin.bonusScore > 0) {
      gameState.addScore(coin.bonusScore);
      playSfx('gem');
    } else {
      playSfx('coin');
    }
    this.registerCombo(1, 10 + coin.bonusScore, coin.x, coin.y);
    this.burst(coin.x, coin.y, 0xffd166, 6);
  }

  private handleKey(key: KeyItem): void {
    if (!key.collect()) return;
    gameState.addKey();
    playSfx('coin');
    bus.emit('toast', { text: 'Key found. Use it at the locked gate.' });
    this.burst(key.x, key.y, 0xffe08a, 8);
  }

  private handleGate(gate: LockedGate): void {
    if (gameState.keys > 0) {
      if (!gate.open()) return;
      gameState.useKey();
      playSfx('complete');
      bus.emit('toast', { text: 'Gate unlocked.' });
      this.burst(gate.x, gate.y, 0xffe08a, 10);
      return;
    }

    if (gate.shouldShowLockedHint(this.time.now)) {
      bus.emit('toast', { text: 'This gate is locked. Find a key.' });
    }
  }

  private handleCheckpoint(checkpoint: Checkpoint): void {
    if (!checkpoint.activate()) return;
    this.checkpointSpawn = { x: checkpoint.x, y: checkpoint.y };
    bus.emit('toast', { text: 'Checkpoint reached. Your next respawn starts here.' });
    this.burst(checkpoint.x, checkpoint.y - 12, 0x7ef2d0, 8);
  }

  private handleSecretWall(wall: SecretWall): void {
    if (!wall.reveal()) return;
    bus.emit('toast', { text: 'Secret passage found!' });
    this.burst(wall.x, wall.y, 0xa99ad8, 10);
  }

  private maybeOfferAdaptiveHint(): void {
    if (this.finished || this.dying || !gameState.claimAdaptiveHint()) return;

    const levelId = this.levelDef.id;
    const generation = this.sceneGeneration;
    const fallback =
      this.levelDef.hint?.trim() || 'Try a different route and time your jumps carefully.';
    bus.emit('toast', { text: `Hint: ${fallback}` });

    void ask(
      `The player has lost multiple lives in "${this.levelDef.name}" (${this.levelDef.theme ?? 'meadow'} biome). ` +
        `Existing level hint: "${fallback}". Give one short, actionable hint about trying a safer route or timing.`,
      {
        system:
          'You are a friendly platform-game guide. Give one safe, concise gameplay hint in at most 18 words. Do not invent level objects.',
        temperature: 0.4,
      },
    ).then((reply) => {
      const hint = reply?.replace(/\s+/g, ' ').replace(/^["']|["']$/g, '').trim().slice(0, 150);
      if (!hint || generation !== this.sceneGeneration || levelId !== this.levelDef.id || this.finished) {
        return;
      }
      bus.emit('toast', { text: `Adaptive hint: ${hint}` });
    });
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive) return;

    const player = this.player;
    const stomping = player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 18;

    if (stomping) {
      enemy.kill();
      player.bounce();
      gameState.addScore(enemy.points);
      playSfx('stomp');
      this.registerCombo(2, enemy.points, enemy.x, enemy.y);
      this.burst(enemy.x, enemy.y, 0x9a6cff, 8);
      this.cameras.main.shake(70, 0.0035);
      return;
    }

    if (!player.hurt(enemy.x, this.time.now)) return;
    playSfx('hurt');
    this.resetCombo();
    this.burst(player.x, player.y, 0xff6b6b, 5);
    const alive = gameState.loseLife();
    if (alive) this.maybeOfferAdaptiveHint();
    else this.gameOver();
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    // Only launch when not already travelling upward: avoids re-triggering.
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    playSfx('spring');
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 6);
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    this.player.kill();
    this.resetCombo();
    const alive = gameState.loseLife();
    playSfx(alive ? 'hurt' : 'gameover');
    this.cameras.main.shake(140, 0.009);

    this.time.delayedCall(780, () => {
      if (alive)
        this.scene.restart({ levelId: this.levelDef.id, checkpoint: this.checkpointSpawn });
      else this.gameOver();
    });
  }

  private gameOver(): void {
    if (this.finished) return;
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
      timeMs: gameState.levelElapsedMs,
    });

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);
    playSfx('complete');

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 18);
    this.cameras.main.flash(180, 255, 255, 255);

    this.time.delayedCall(550, () => this.finishRun('complete'));
  }

  private finishRun(outcome: RunResult['outcome']): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;
    setMusicIntensity(0.05);

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
      jumps: gameState.jumps,
      runTimeMs: gameState.runElapsedMs,
      levelTimeMs: gameState.levelElapsedMs,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  private pauseGame(): void {
    if (this.finished || this.dying) return;
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  /**
   * Carry whoever stands on a moving platform by its per-frame motion.
   *
   * We cannot use `platform.body.deltaX()` here: Arcade resets its delta after
   * the physics step, so by the time the scene's `update` runs it is always 0.
   * Instead we remember where each platform was last frame and move the rider
   * by the difference.
   */
  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------ combo + music */

  private registerCombo(points: number, base: number, x: number, y: number): void {
    const now = this.time.now;
    this.comboCount = now < this.comboExpiresAt ? this.comboCount + points : points;
    this.comboExpiresAt = now + COMBO_WINDOW_MS;

    const multiplier = Math.min(COMBO_MAX, 1 + Math.floor(this.comboCount / COMBO_STEP));
    const bonus = base * (multiplier - 1);
    if (bonus > 0) gameState.addScore(bonus);

    if (multiplier > this.comboMultiplier) {
      playSfx('combo');
      this.cameras.main.flash(90, 255, 230, 140, false);
    }
    this.comboMultiplier = multiplier;

    this.popup(
      x,
      y - 16,
      multiplier > 1 ? `+${base + bonus}  ×${multiplier}` : `+${base}`,
      multiplier > 1 ? '#ffd166' : '#ffffff',
    );
    bus.emit('combo:changed', { count: this.comboCount, multiplier, windowMs: COMBO_WINDOW_MS });
  }

  private resetCombo(): void {
    if (this.comboCount === 0) return;
    this.comboCount = 0;
    this.comboMultiplier = 1;
    this.comboExpiresAt = 0;
    bus.emit('combo:changed', { count: 0, multiplier: 1, windowMs: COMBO_WINDOW_MS });
  }

  /** Music gets busier near enemies, during combos, on the last life and near the goal. */
  private updateMusicIntensity(): void {
    if (!this.player || this.finished) return;
    let value = trackBaseIntensity(this.levelDef.theme ?? 'meadow');

    let nearby = 0;
    for (const child of this.groups.enemies.getChildren()) {
      const enemy = child as Enemy;
      if (!enemy.alive) continue;
      if (Phaser.Math.Distance.Between(enemy.x, enemy.y, this.player.x, this.player.y) < 300) nearby++;
    }
    value += Math.min(0.4, nearby * 0.2);
    value += (this.comboMultiplier - 1) * 0.08;
    if (gameState.lives <= 1) value += 0.15;
    if (this.level.widthPx > 0) value += (this.player.x / this.level.widthPx) * 0.15;
    setMusicIntensity(value);
  }

  /* ------------------------------------------------------------ effects */

  private popup(x: number, y: number, text: string, color: string): void {
    const label = this.add
      .text(x, y, text, {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color,
        stroke: '#0b1220',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.effects + 1);
    this.tweens.add({
      targets: label,
      y: y - 38,
      alpha: 0,
      duration: 750,
      ease: 'Cubic.easeOut',
      onComplete: () => label.destroy(),
    });
  }

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
