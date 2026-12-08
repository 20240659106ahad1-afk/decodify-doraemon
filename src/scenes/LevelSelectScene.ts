import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { playMusic } from '@/core/music';
import { WORLDS, type World } from '@/levels/worlds';
import { save } from '@/systems/SaveManager';
import { gameState } from '@/systems/GameState';
import type { LevelDef } from '@/types';
import { formatDuration } from '@/utils/time';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  locked: boolean;
}

/**
 * Level select. Shows one world's levels at a time, greys out locked ones, and
 * starts the chosen level. Progression is read from the save file.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;
  private worldIndex = 0;
  private worldLabel!: Phaser.GameObjects.Text;
  private readonly handleMenuKey = (event: KeyboardEvent): void => {
    switch (event.code) {
      case 'ArrowLeft':
        this.move(-1);
        return;
      case 'ArrowRight':
        this.move(1);
        return;
      case 'ArrowUp':
        this.changeWorld(-1);
        return;
      case 'ArrowDown':
        this.changeWorld(1);
        return;
      case 'Enter':
      case 'Space':
        this.startSelected();
        return;
      case 'KeyU':
        save.unlockAll(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
        this.scene.restart();
        return;
      case 'Escape':
        this.scene.start(SCENES.TITLE);
        return;
    }

    const match = /^Digit([1-9])$/.exec(event.code);
    if (!match) return;
    const index = Number(match[1]) - 1;
    if (index < this.cards.length) {
      this.select(index);
      this.startSelected();
    }
  };

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    const theme = resolveTheme('meadow');
    createBackground(this, theme, GAME.WIDTH);
    playMusic('menu');

    this.add
      .text(GAME.WIDTH / 2, 64, 'Choose a Level', {
        fontFamily: GAME.FONT,
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b2430',
        strokeThickness: 8,
      })
      .setOrigin(0.5);

    this.add
      .text(GAME.WIDTH / 2, 106, 'Beat a level to unlock the next one', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        color: '#e6f0ff',
      })
      .setOrigin(0.5);

    this.worldLabel = this.add
      .text(GAME.WIDTH / 2, 148, '', {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color: '#ffe9a8',
      })
      .setOrigin(0.5);

    this.add
      .text(GAME.WIDTH / 2 - 170, 148, '<', {
        fontFamily: GAME.MONO,
        fontSize: '18px',
        color: '#ffe9a8',
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.changeWorld(-1));
    this.add
      .text(GAME.WIDTH / 2 + 170, 148, '>', {
        fontFamily: GAME.MONO,
        fontSize: '18px',
        color: '#ffe9a8',
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.changeWorld(1));

    this.showWorld(0);

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 34,
        '← → LEVEL   ↑ ↓ WORLD   ENTER PLAY   1-9 QUICK PLAY   U UNLOCK ALL   ESC BACK',
        { fontFamily: GAME.MONO, fontSize: '11px', color: '#dbe7ff' },
      )
      .setOrigin(0.5);

    this.select(0);

    window.addEventListener('keydown', this.handleMenuKey);
    this.events.once('shutdown', () => {
      window.removeEventListener('keydown', this.handleMenuKey);
    });
  }

  private showWorld(index: number): void {
    for (const card of this.cards) {
      card.container.removeAll(true);
      card.container.destroy();
    }
    this.cards = [];
    this.worldIndex = (index + WORLDS.length) % WORLDS.length;

    const world = WORLDS[this.worldIndex];
    if (!world) return;

    this.worldLabel.setText(`World ${world.id} - ${world.name}`);
    world.levels.forEach((level, localIndex) => {
      this.createCard(world, level, localIndex, 210);
    });
    this.select(0);
  }

  private changeWorld(delta: number): void {
    this.showWorld(this.worldIndex + delta);
  }

  private createCard(world: World, level: LevelDef, localIndex: number, y: number): void {
    const unlocked = save.isUnlocked(level.id);
    const width = 204;
    const height = 88;
    const gap = 20;
    const cardsPerRow = 4;
    const row = Math.floor(localIndex / cardsPerRow);
    const rowStart = row * cardsPerRow;
    const column = localIndex - rowStart;
    const cardsInRow = Math.min(cardsPerRow, world.levels.length - rowStart);
    const total = cardsInRow * width + (cardsInRow - 1) * gap;
    const x = GAME.WIDTH / 2 - total / 2 + width / 2 + column * (width + gap);
    const cardY = y + row * (height + 10);

    const frame = this.add.rectangle(0, 0, width, height, 0x16202e, 0.92).setOrigin(0.5);
    frame.setStrokeStyle(2, 0xffffff, 0.2);

    const number = this.add
      .text(0, -height / 2 + 5, level.id, {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#9fb4cc',
      })
      .setOrigin(0.5, 0);

    const name = this.add
      .text(0, -15, level.name, {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        color: unlocked ? '#ffffff' : '#7d8ea6',
        align: 'center',
        wordWrap: { width: width - 16 },
      })
      .setOrigin(0.5);

    const best = save.bestFor(level.id);
    const stats = this.add
      .text(
        0,
        8,
        best
          ? `best ${best.coins}c · ${best.score}pt${
              best.timeMs === undefined ? '' : ` · ${formatDuration(best.timeMs)}`
            }`
          : 'not played yet',
        {
          fontFamily: GAME.MONO,
          fontSize: '9px',
          color: '#b9c9dd',
          align: 'center',
        },
      )
      .setOrigin(0.5);

    const badge = this.add
      .text(0, height / 2 - 13, unlocked ? 'PLAY' : 'LOCKED', {
        fontFamily: GAME.FONT,
        fontSize: '12px',
        fontStyle: 'bold',
        color: unlocked ? '#7ef2d0' : '#c98a8a',
      })
      .setOrigin(0.5);

    const container = this.add.container(x, cardY, [frame, number, name, stats, badge]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex);
      this.startSelected();
    });

    this.cards.push({ level, container, frame, locked: !unlocked });
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    this.selected = (index + this.cards.length) % this.cards.length;
    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      card.frame.setStrokeStyle(active ? 3 : 2, active ? 0xffd166 : 0xffffff, active ? 0.95 : 0.2);
      card.frame.setFillStyle(active ? 0x1f2d40 : 0x16202e, 0.94);
    });
  }

  private move(delta: number): void {
    this.select(this.selected + delta);
  }

  private startSelected(): void {
    const card = this.cards[this.selected];
    if (!card) return;

    if (card.locked) {
      this.cameras.main.shake(120, 0.004);
      return;
    }

    gameState.startRun(card.level.id);
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }
}
