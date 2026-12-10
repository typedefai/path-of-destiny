import Phaser from 'phaser';
import { GROUND_HEIGHT, GROUND_WIDTH, isoToScreen } from '../art/iso';

const CHARACTER_TILE = [7, 7] as const;
const PAVILION_TILE = [9, 3] as const;

interface DragState {
  active: boolean;
  moved: boolean;
  startX: number;
  startY: number;
  x: number;
  y: number;
}

interface PineSpec {
  readonly tile: readonly [number, number];
  readonly scale: number;
  readonly flip: boolean;
  readonly alpha: number;
}

interface RockSpec {
  readonly tile: readonly [number, number];
  readonly scale: number;
}

export class ExploreScene extends Phaser.Scene {
  private paper!: Phaser.GameObjects.TileSprite;
  private figure!: Phaser.GameObjects.Image;
  private lantern!: Phaser.GameObjects.Image;

  private readonly drag: DragState = {
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    x: 0,
    y: 0,
  };

  private pinchStartDistance = 0;
  private pinchStartZoom = 1;

  private readonly handleZoomEvent = (event: Event): void => {
    const detail = (event as CustomEvent<number>).detail;
    if (typeof detail === 'number') {
      this.zoomBy(detail);
    }
  };

  private readonly handleResize = (gameSize: Phaser.Structs.Size): void => {
    this.paper.setSize(gameSize.width, gameSize.height);
  };

  constructor() {
    super('Explore');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#e9e0cd');

    this.buildBackdrop();
    this.add.image(0, 0, 'ground').setOrigin(0, 0).setDepth(0);

    this.buildScenery();
    this.buildMist();
    this.buildMotes();
    this.setupCamera();
    this.setupInput();
    this.setupResize();

    if (import.meta.env.DEV) {
      const debugWindow = window as unknown as {
        __demoTimings?: Record<string, number>;
      };
      debugWindow.__demoTimings = {
        ...debugWindow.__demoTimings,
        readyMs: Math.round(performance.now()),
      };
    }

    this.time.delayedCall(480, () => {
      window.dispatchEvent(new Event('game-ready'));
    });
  }

  update(): void {
    const first = this.input.pointer1;
    const second = this.input.pointer2;

    if (first.isDown && second.isDown) {
      this.drag.active = false;

      const distance = Phaser.Math.Distance.Between(
        first.x,
        first.y,
        second.x,
        second.y,
      );

      if (distance > 20) {
        if (this.pinchStartDistance === 0) {
          this.pinchStartDistance = distance;
          this.pinchStartZoom = this.cameras.main.zoom;
        }

        this.cameras.main.setZoom(
          Phaser.Math.Clamp(
            this.pinchStartZoom * (distance / this.pinchStartDistance),
            0.5,
            1.6,
          ),
        );
      }
    } else {
      this.pinchStartDistance = 0;
      this.pinchStartZoom = this.cameras.main.zoom;
    }
  }

  private buildBackdrop(): void {
    const { width, height } = this.scale;

    this.paper = this.add
      .tileSprite(0, 0, width, height, 'paper')
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-10000);

    this.add
      .image(-320, -430, 'mountains')
      .setOrigin(0, 0)
      .setScrollFactor(0.16)
      .setDepth(-9000);

    const backMist = this.add
      .image(920, 360, 'mist')
      .setDisplaySize(1450, 720)
      .setAlpha(0.2)
      .setScrollFactor(0.35)
      .setDepth(-8500)
      .setBlendMode(Phaser.BlendModes.SCREEN);

    this.tweens.add({
      targets: backMist,
      x: 990,
      alpha: 0.13,
      duration: 11000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private buildScenery(): void {
    const pavilionPosition = isoToScreen(...PAVILION_TILE);

    this.add
      .image(pavilionPosition.x, pavilionPosition.y, 'pavilion')
      .setOrigin(0.5, 1)
      .setDisplaySize(320, 310)
      .setDepth(pavilionPosition.y);

    this.lantern = this.add
      .image(pavilionPosition.x + 76, pavilionPosition.y - 124, 'lantern')
      .setOrigin(0.5, 1)
      .setDisplaySize(40, 60)
      .setDepth(pavilionPosition.y + 2)
      .setAlpha(0.8);

    const lanternScaleX = this.lantern.scaleX;
    const lanternScaleY = this.lantern.scaleY;

    this.tweens.add({
      targets: this.lantern,
      alpha: 1,
      scaleX: lanternScaleX * 1.06,
      scaleY: lanternScaleY * 1.06,
      duration: 2100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const pines: readonly PineSpec[] = [
      { tile: [3, 4], scale: 1.0, flip: false, alpha: 0.95 },
      { tile: [12, 8], scale: 1.05, flip: true, alpha: 0.9 },
      { tile: [5, 11], scale: 0.88, flip: false, alpha: 0.94 },
      { tile: [13, 3], scale: 0.92, flip: true, alpha: 0.86 },
      { tile: [6, 2], scale: 0.76, flip: false, alpha: 0.78 },
    ];

    for (const pine of pines) {
      const point = isoToScreen(pine.tile[0], pine.tile[1]);
      this.add
        .image(point.x, point.y, 'pine')
        .setOrigin(0.5, 1)
        .setDisplaySize(130 * pine.scale, 195 * pine.scale)
        .setFlipX(pine.flip)
        .setAlpha(pine.alpha)
        .setDepth(point.y);
    }

    const rocks: readonly RockSpec[] = [
      { tile: [8, 10], scale: 1.0 },
      { tile: [2, 7], scale: 0.78 },
      { tile: [12, 10], scale: 0.66 },
      { tile: [4, 3], scale: 0.58 },
      { tile: [10, 8], scale: 0.52 },
    ];

    for (const rock of rocks) {
      const point = isoToScreen(rock.tile[0], rock.tile[1]);
      this.add
        .image(point.x, point.y, 'rock')
        .setOrigin(0.5, 1)
        .setDisplaySize(96 * rock.scale, 60 * rock.scale)
        .setDepth(point.y);
    }

    const stoneLanterns: ReadonlyArray<{
      tile: readonly [number, number];
      scale: number;
    }> = [
      { tile: [5.9, 10.0], scale: 1.0 },
      { tile: [10.8, 3.7], scale: 0.8 },
    ];

    for (const stoneLantern of stoneLanterns) {
      const point = isoToScreen(stoneLantern.tile[0], stoneLantern.tile[1]);
      this.add
        .image(point.x, point.y, 'stoneLantern')
        .setOrigin(0.5, 1)
        .setDisplaySize(54 * stoneLantern.scale, 90 * stoneLantern.scale)
        .setDepth(point.y);
    }

    const characterPosition = isoToScreen(...CHARACTER_TILE);

    this.figure = this.add
      .image(characterPosition.x, characterPosition.y, 'figure')
      .setOrigin(0.5, 1)
      .setDisplaySize(96, 168)
      .setDepth(characterPosition.y);

    this.figure.setInteractive({ useHandCursor: true });

    this.figure.on('pointerover', () => {
      this.input.setDefaultCursor('pointer');
    });

    this.figure.on('pointerout', () => {
      this.input.setDefaultCursor('grab');
    });

    this.figure.on('pointerup', () => {
      if (this.drag.moved) {
        return;
      }

      this.tweens.add({
        targets: this.figure,
        scaleX: this.figure.scaleX * 1.035,
        scaleY: this.figure.scaleY * 0.965,
        duration: 95,
        yoyo: true,
        ease: 'Sine.easeOut',
      });

      window.dispatchEvent(new Event('npc-talk'));
    });

    this.tweens.add({
      targets: this.figure,
      y: characterPosition.y - 4,
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private buildMist(): void {
    const layers: ReadonlyArray<{
      x: number;
      y: number;
      width: number;
      height: number;
      alpha: number;
      depth: number;
      scroll: number;
      drift: number;
      duration: number;
    }> = [
      { x: 520, y: 560, width: 760, height: 380, alpha: 0.1, depth: 3900, scroll: 0.72, drift: 54, duration: 13000 },
      { x: 1120, y: 700, width: 920, height: 420, alpha: 0.075, depth: 3950, scroll: 0.82, drift: -46, duration: 16000 },
      { x: 760, y: 900, width: 1350, height: 340, alpha: 0.055, depth: 4900, scroll: 0.94, drift: 40, duration: 19000 },
    ];

    for (const layer of layers) {
      const mist = this.add
        .image(layer.x, layer.y, 'mist')
        .setDisplaySize(layer.width, layer.height)
        .setAlpha(layer.alpha)
        .setScrollFactor(layer.scroll)
        .setDepth(layer.depth)
        .setBlendMode(Phaser.BlendModes.NORMAL);

      this.tweens.add({
        targets: mist,
        x: layer.x + layer.drift,
        alpha: layer.alpha * 0.62,
        duration: layer.duration,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private buildMotes(): void {
    for (let index = 0; index < 18; index += 1) {
      const x = Phaser.Math.Between(240, 1680);
      const y = Phaser.Math.Between(320, 940);
      const size = Phaser.Math.FloatBetween(3, 5.5);

      const mote = this.add
        .image(x, y, 'mote')
        .setDisplaySize(size, size)
        .setAlpha(0)
        .setScrollFactor(0.9)
        .setDepth(5200);

      this.tweens.add({
        targets: mote,
        y: y - Phaser.Math.Between(24, 68),
        x: x + Phaser.Math.Between(-20, 20),
        alpha: { from: 0, to: 0.34 },
        duration: Phaser.Math.Between(4200, 8200),
        delay: Phaser.Math.Between(0, 4200),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private setupCamera(): void {
    const camera = this.cameras.main;
    const narrow = this.scale.width < 600;
    const targetZoom = narrow
      ? 0.6
      : Phaser.Math.Clamp(
          Math.min(this.scale.width / 1250, this.scale.height / 780),
          0.62,
          1.04,
        );
    const targetX = narrow ? 1160 : 1120;

    camera.setBounds(
      -260,
      -260,
      GROUND_WIDTH + 520,
      GROUND_HEIGHT + 520,
    );

    camera.setZoom(targetZoom * 0.78);
    camera.centerOn(910, 520);
    camera.pan(targetX, 430, 1900, 'Sine.easeInOut');
    camera.zoomTo(targetZoom, 1900, 'Sine.easeInOut');
  }

  private setupInput(): void {
    this.input.setDefaultCursor('grab');

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.cameras.main.panEffect.reset();
      this.cameras.main.zoomEffect.reset();

      this.drag.active = true;
      this.drag.moved = false;
      this.drag.startX = pointer.x;
      this.drag.startY = pointer.y;
      this.drag.x = pointer.x;
      this.drag.y = pointer.y;
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.drag.active || !pointer.isDown) {
        return;
      }

      if (this.input.pointer1.isDown && this.input.pointer2.isDown) {
        return;
      }

      const dx = pointer.x - this.drag.x;
      const dy = pointer.y - this.drag.y;

      if (
        Math.hypot(pointer.x - this.drag.startX, pointer.y - this.drag.startY) >
        6
      ) {
        this.drag.moved = true;
      }

      if (this.drag.moved) {
        const camera = this.cameras.main;
        camera.scrollX -= dx / camera.zoom;
        camera.scrollY -= dy / camera.zoom;
      }

      this.drag.x = pointer.x;
      this.drag.y = pointer.y;
    });

    this.input.on('pointerup', () => {
      this.drag.active = false;
    });

    this.input.on('gameout', () => {
      this.drag.active = false;
    });

    this.input.on(
      'wheel',
      (
        _pointer: Phaser.Input.Pointer,
        _over: Phaser.GameObjects.GameObject[],
        _deltaX: number,
        deltaY: number,
      ) => {
        this.zoomBy(deltaY > 0 ? -0.07 : 0.07);
      },
    );

    window.addEventListener('camera-zoom', this.handleZoomEvent);
  }

  private setupResize(): void {
    this.scale.on('resize', this.handleResize);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize);
      window.removeEventListener('camera-zoom', this.handleZoomEvent);
    });
  }

  private zoomBy(delta: number): void {
    const camera = this.cameras.main;
    const next = Phaser.Math.Clamp(camera.zoom + delta, 0.5, 1.6);
    camera.zoomTo(next, 220, 'Sine.easeOut');
  }
}
