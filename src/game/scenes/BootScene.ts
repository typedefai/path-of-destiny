import Phaser from 'phaser';
import { createDemoTextures } from '../art/textures';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const startedAt = performance.now();
    createDemoTextures(this);

    if (import.meta.env.DEV) {
      (
        window as unknown as {
          __demoTimings?: { texturesMs: number };
        }
      ).__demoTimings = {
        texturesMs: Math.round(performance.now() - startedAt),
      };
    }

    this.scene.start('Explore');
  }
}
