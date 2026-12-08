import { Coin } from '@/entities/Coin';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export class Gem extends Coin {
  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y);
    this.setTexture(TEX.gem);
    this.bonusScore = 40;
  }
}
