import { bus } from '@/core/EventBus';

/**
 * Run state that must survive a scene restart: lives, coins, score.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 */
class GameState {
  lives = 3;
  /** Gems collected across the whole run (shown in the HUD). */
  coins = 0;
  keys = 0;
  score = 0;
  jumps = 0;
  runElapsedMs = 0;
  levelElapsedMs = 0;
  levelFailures = 0;
  /** Gems collected in the current level (saved as the level best). */
  levelCoins = 0;
  currentLevelId = '';
  private adaptiveHintClaimed = false;
  private timerBucket = 0;

  startRun(levelId: string): void {
    this.lives = 3;
    this.coins = 0;
    this.keys = 0;
    this.score = 0;
    this.jumps = 0;
    this.runElapsedMs = 0;
    this.levelElapsedMs = 0;
    this.levelFailures = 0;
    this.adaptiveHintClaimed = false;
    this.currentLevelId = '';
    this.timerBucket = 0;
    this.startLevel(levelId);
  }

  /** Entering a new level keeps lives/score, resets per-level counters. */
  startLevel(levelId: string): void {
    if (this.currentLevelId !== levelId) {
      this.levelElapsedMs = 0;
      this.levelFailures = 0;
      this.adaptiveHintClaimed = false;
    }
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    this.keys = 0;
  }

  tickRun(deltaMs: number): void {
    if (!Number.isFinite(deltaMs) || deltaMs <= 0) return;
    const elapsed = Math.min(deltaMs, 250);
    this.runElapsedMs += elapsed;
    this.levelElapsedMs += elapsed;

    const bucket = Math.floor(this.runElapsedMs / 100);
    if (bucket === this.timerBucket) return;
    this.timerBucket = bucket;
    bus.emit('timer:changed', {
      runTimeMs: this.runElapsedMs,
      levelTimeMs: this.levelElapsedMs,
    });
  }

  addCoin(): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(10);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addKey(): void {
    this.keys += 1;
    bus.emit('keys:changed', { keys: this.keys });
  }

  useKey(): boolean {
    if (this.keys <= 0) return false;
    this.keys -= 1;
    bus.emit('keys:changed', { keys: this.keys });
    return true;
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  recordJump(): void {
    this.jumps += 1;
    bus.emit('jumps:changed', { jumps: this.jumps });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.levelFailures += 1;
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  claimAdaptiveHint(): boolean {
    if (this.levelFailures < 2 || this.adaptiveHintClaimed) return false;
    this.adaptiveHintClaimed = true;
    return true;
  }

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.keys = 0;
    this.score = 0;
    this.jumps = 0;
    this.runElapsedMs = 0;
    this.levelElapsedMs = 0;
    this.levelFailures = 0;
    this.levelCoins = 0;
    this.currentLevelId = '';
    this.adaptiveHintClaimed = false;
    this.timerBucket = 0;
  }
}

export const gameState = new GameState();
