import Phaser from 'phaser';
import {
  GROUND_HEIGHT,
  GROUND_WIDTH,
  GRID_SIZE,
  TILE_H,
  TILE_W,
  isoToScreen,
  isTileIn,
  PATH_TILES,
  PAVED_TILES,
  WATER_TILES,
} from './iso';
import { between, createRandom, pick } from './random';

type Paint = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
) => void;

function makeTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  paint: Paint,
): void {
  if (scene.textures.exists(key)) {
    return;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error(`Unable to create 2D context for texture "${key}"`);
  }

  paint(ctx, width, height);
  scene.textures.addCanvas(key, canvas);
}

function diamondPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - halfH);
  ctx.lineTo(cx + halfW, cy);
  ctx.lineTo(cx, cy + halfH);
  ctx.lineTo(cx - halfW, cy);
  ctx.closePath();
}

function fillDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  fill: string | CanvasGradient,
): void {
  diamondPath(ctx, cx, cy, halfW, halfH);
  ctx.fillStyle = fill;
  ctx.fill();
}

function softBlob(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
): void {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function blurred(
  ctx: CanvasRenderingContext2D,
  amount: number,
  paint: () => void,
): void {
  ctx.save();
  ctx.filter = `blur(${amount}px)`;
  paint();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Paper                                                               */
/* ------------------------------------------------------------------ */

function paintPaper(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const rand = createRandom(0x8a17);

  ctx.fillStyle = '#e9e0cd';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 12; i += 1) {
    softBlob(
      ctx,
      between(rand, 0, w),
      between(rand, 0, h),
      between(rand, 70, 210),
      `rgba(129, 114, 86, ${between(rand, 0.018, 0.045)})`,
    );
  }

  ctx.lineCap = 'round';
  for (let i = 0; i < 170; i += 1) {
    const x = between(rand, 0, w);
    const y = between(rand, 0, h);
    const length = between(rand, 8, 52);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + length, y + between(rand, -1.2, 1.2));
    ctx.strokeStyle = `rgba(92, 80, 58, ${between(rand, 0.018, 0.045)})`;
    ctx.lineWidth = between(rand, 0.4, 0.9);
    ctx.stroke();
  }

  for (let i = 0; i < 2800; i += 1) {
    ctx.fillStyle = `rgba(66, 58, 42, ${between(rand, 0.015, 0.055)})`;
    ctx.fillRect(
      between(rand, 0, w),
      between(rand, 0, h),
      between(rand, 0.7, 1.5),
      between(rand, 0.7, 1.5),
    );
  }

  for (let i = 0; i < 7; i += 1) {
    const y = between(rand, 0, h);
    const gradient = ctx.createLinearGradient(0, y, w, y + between(rand, -20, 20));
    gradient.addColorStop(0, 'rgba(255, 250, 238, 0)');
    gradient.addColorStop(0.5, `rgba(255, 250, 238, ${between(rand, 0.04, 0.1)})`);
    gradient.addColorStop(1, 'rgba(255, 250, 238, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, y - 18, w, 36);
  }
}

/* ------------------------------------------------------------------ */
/* Ground                                                              */
/* ------------------------------------------------------------------ */

function smoothPath(
  ctx: CanvasRenderingContext2D,
  points: ReadonlyArray<{ x: number; y: number }>,
): void {
  if (points.length === 0) {
    return;
  }

  const first = points[0]!;
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);

  if (points.length === 1) {
    return;
  }

  for (let i = 1; i < points.length - 1; i += 1) {
    const current = points[i]!;
    const next = points[i + 1]!;
    ctx.quadraticCurveTo(
      current.x,
      current.y,
      (current.x + next.x) / 2,
      (current.y + next.y) / 2,
    );
  }

  const last = points[points.length - 1]!;
  ctx.lineTo(last.x, last.y);
}

function mapDiamondPath(ctx: CanvasRenderingContext2D): void {
  const corners = [
    isoToScreen(0, 0),
    isoToScreen(GRID_SIZE - 1, 0),
    isoToScreen(GRID_SIZE - 1, GRID_SIZE - 1),
    isoToScreen(0, GRID_SIZE - 1),
  ];

  ctx.beginPath();
  ctx.moveTo(corners[0]!.x, corners[0]!.y);
  for (let i = 1; i < corners.length; i += 1) {
    ctx.lineTo(corners[i]!.x, corners[i]!.y);
  }
  ctx.closePath();
}

function paintGround(ctx: CanvasRenderingContext2D): void {
  const rand = createRandom(0x4f2c);
  const halfW = TILE_W / 2;
  const halfH = TILE_H / 2;
  const base = '#c6c0a8';

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft shadow beneath the floating island.
  for (let i = 0; i < GRID_SIZE; i += 1) {
    for (let j = 0; j < GRID_SIZE; j += 1) {
      const { x, y } = isoToScreen(i, j);
      fillDiamond(ctx, x, y + 10, halfW, halfH, 'rgba(28, 34, 29, 0.05)');
    }
  }

  // A single ground wash. Deliberately no tile seams: the terrain should read
  // as a painted island, not a strategy grid.
  for (let i = 0; i < GRID_SIZE; i += 1) {
    for (let j = 0; j < GRID_SIZE; j += 1) {
      const { x, y } = isoToScreen(i, j);
      fillDiamond(ctx, x, y, halfW, halfH, base);
    }
  }

  ctx.save();
  mapDiamondPath(ctx);
  ctx.clip();

  const light = ctx.createLinearGradient(0, 120, 0, 952);
  light.addColorStop(0, 'rgba(250, 244, 228, 0.26)');
  light.addColorStop(0.48, 'rgba(250, 244, 228, 0)');
  light.addColorStop(1, 'rgba(60, 76, 58, 0.1)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, GROUND_WIDTH, GROUND_HEIGHT);

  // Broad moss / earth washes. Radial gradients already have soft edges;
  // avoid a full-canvas blur here, which is expensive on low-end mobile.
  for (let i = 0; i < 20; i += 1) {
    softBlob(
      ctx,
      between(rand, 90, GROUND_WIDTH - 90),
      between(rand, 150, GROUND_HEIGHT - 90),
      between(rand, 60, 230),
      `rgba(${Math.floor(between(rand, 76, 120))}, ${Math.floor(
        between(rand, 94, 132),
      )}, ${Math.floor(between(rand, 70, 96))}, ${between(rand, 0.02, 0.052)})`,
    );
  }

  // Faint topographic ink lines.
  for (let i = 0; i < 14; i += 1) {
    const startX = between(rand, 120, GROUND_WIDTH - 120);
    const startY = between(rand, 180, GROUND_HEIGHT - 120);
    const points = [{ x: startX, y: startY }];

    for (let k = 1; k < 4; k += 1) {
      points.push({
        x: startX + k * between(rand, 30, 70),
        y: startY + between(rand, -34, 34),
      });
    }

    smoothPath(ctx, points);
    ctx.strokeStyle = `rgba(64, 80, 62, ${between(rand, 0.045, 0.085)})`;
    ctx.lineWidth = between(rand, 0.7, 1.3);
    ctx.stroke();
  }

  // Stone apron under the pavilion.
  for (const [i, j] of PAVED_TILES) {
    const { x, y } = isoToScreen(i, j);
    fillDiamond(ctx, x, y, halfW, halfH, 'rgba(158, 150, 130, 0.4)');
    diamondPath(ctx, x, y, halfW, halfH);
    ctx.strokeStyle = 'rgba(58, 66, 56, 0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x - 34, y - 4);
    ctx.lineTo(x + 8, y + 16);
    ctx.moveTo(x + 2, y - 18);
    ctx.lineTo(x + 36, y);
    ctx.strokeStyle = 'rgba(82, 88, 74, 0.12)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Stream: a curved jade ribbon, clipped to the island.
  const streamPoints = [
    isoToScreen(0.1, 6.6),
    isoToScreen(0.35, 8.2),
    isoToScreen(0.7, 9.7),
    isoToScreen(1.25, 11.15),
    isoToScreen(2.15, 12.35),
    isoToScreen(3.45, 13.05),
    isoToScreen(5.1, 13.25),
  ];

  smoothPath(ctx, streamPoints);
  ctx.strokeStyle = 'rgba(42, 68, 61, 0.22)';
  ctx.lineWidth = 92;
  ctx.stroke();

  smoothPath(ctx, streamPoints);
  ctx.strokeStyle = 'rgba(105, 134, 126, 0.92)';
  ctx.lineWidth = 76;
  ctx.stroke();

  smoothPath(ctx, streamPoints);
  ctx.strokeStyle = 'rgba(214, 232, 222, 0.2)';
  ctx.lineWidth = 26;
  ctx.stroke();

  // Ripples.
  for (let i = 0; i < streamPoints.length - 1; i += 1) {
    const start = streamPoints[i]!;
    const end = streamPoints[i + 1]!;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy) || 1;
    const perpX = -dy / length;
    const perpY = dx / length;

    for (let k = 0; k < 3; k += 1) {
      const t = between(rand, 0.08, 0.92);
      const offset = between(rand, -25, 25);
      const x = start.x + dx * t + perpX * offset;
      const y = start.y + dy * t + perpY * offset;

      ctx.beginPath();
      ctx.moveTo(x - 9, y);
      ctx.quadraticCurveTo(x, y - 2.2, x + 9, y);
      ctx.strokeStyle = 'rgba(47, 78, 70, 0.24)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  }

  // Reeds on both banks.
  for (let i = 0; i < 30; i += 1) {
    const segment = Math.floor(rand() * (streamPoints.length - 1));
    const start = streamPoints[segment]!;
    const end = streamPoints[segment + 1]!;
    const t = between(rand, 0.1, 0.9);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy) || 1;
    const perpX = -dy / length;
    const perpY = dx / length;
    const side = rand() > 0.5 ? 1 : -1;
    const offset = side * between(rand, 36, 54);
    const x = start.x + dx * t + perpX * offset;
    const y = start.y + dy * t + perpY * offset;
    const height = between(rand, 9, 24);

    for (let blade = 0; blade < 2; blade += 1) {
      ctx.beginPath();
      ctx.moveTo(x + blade * 2, y);
      ctx.quadraticCurveTo(
        x + between(rand, -5, 5),
        y - height * 0.55,
        x + between(rand, -8, 8),
        y - height,
      );
      ctx.strokeStyle = 'rgba(58, 80, 58, 0.36)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Trail: a hand-drawn ribbon from the stream to the pavilion.
  const pathRaw = [
    isoToScreen(2.05, 12.45),
    isoToScreen(3.0, 11.5),
    isoToScreen(4.05, 10.4),
    isoToScreen(5.2, 9.3),
    isoToScreen(6.5, 8.2),
    isoToScreen(7.7, 7.1),
    isoToScreen(8.7, 6.0),
    isoToScreen(9.35, 4.9),
    isoToScreen(9.2, 3.6),
  ];
  const offsetX = [0, 5, -3, 6, -4, 3, -2, 5, 0];
  const offsetY = [0, -2, 2, -1, 2, -2, 1, -1, 0];
  const pathPoints = pathRaw.map((point, index) => ({
    x: point.x + (offsetX[index] ?? 0),
    y: point.y + (offsetY[index] ?? 0),
  }));

  const pathGradient = ctx.createLinearGradient(
    pathPoints[0]!.x,
    pathPoints[0]!.y,
    pathPoints[pathPoints.length - 1]!.x,
    pathPoints[pathPoints.length - 1]!.y,
  );
  pathGradient.addColorStop(0, 'rgba(178, 155, 112, 0.94)');
  pathGradient.addColorStop(0.5, 'rgba(197, 174, 131, 0.92)');
  pathGradient.addColorStop(1, 'rgba(174, 150, 108, 0.94)');

  smoothPath(ctx, pathPoints);
  ctx.strokeStyle = 'rgba(80, 64, 40, 0.13)';
  ctx.lineWidth = 58;
  ctx.stroke();

  smoothPath(ctx, pathPoints);
  ctx.strokeStyle = pathGradient;
  ctx.lineWidth = 46;
  ctx.stroke();

  smoothPath(ctx, pathPoints);
  ctx.strokeStyle = 'rgba(224, 206, 166, 0.22)';
  ctx.lineWidth = 20;
  ctx.stroke();

  // A small clearing in front of the pavilion.
  const pathEnd = pathPoints[pathPoints.length - 1]!;
  ctx.beginPath();
  ctx.ellipse(pathEnd.x, pathEnd.y + 8, 44, 22, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(185, 160, 115, 0.4)';
  ctx.fill();

  // A small plank bridge where the trail crosses the stream.
  const bridge = isoToScreen(2.0, 12.22);
  ctx.save();
  ctx.translate(bridge.x, bridge.y);
  ctx.rotate(-0.03);

  ctx.fillStyle = 'rgba(32, 38, 31, 0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 15, 43, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(101, 78, 49, 0.92)';
  ctx.fillRect(-38, -13, 76, 26);
  ctx.strokeStyle = 'rgba(57, 44, 28, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-38, -13, 76, 26);

  ctx.strokeStyle = 'rgba(63, 49, 31, 0.5)';
  ctx.lineWidth = 0.9;
  for (let k = -5; k <= 5; k += 1) {
    ctx.beginPath();
    ctx.moveTo(k * 7, -11);
    ctx.lineTo(k * 7, 11);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(148, 120, 78, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-38, -12);
  ctx.lineTo(38, -12);
  ctx.moveTo(-38, 12);
  ctx.lineTo(38, 12);
  ctx.stroke();

  ctx.restore();

  // Rough path edges.
  for (let i = 0; i < pathPoints.length - 1; i += 1) {
    const start = pathPoints[i]!;
    const end = pathPoints[i + 1]!;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy) || 1;
    const perpX = -dy / length;
    const perpY = dx / length;

    for (let k = 0; k < 2; k += 1) {
      const t = between(rand, 0.2, 0.8);
      const side = k === 0 ? -1 : 1;
      const offset = side * between(rand, 21, 25);
      const x = start.x + dx * t + perpX * offset;
      const y = start.y + dy * t + perpY * offset;

      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + perpX * 5, y + perpY * 5);
      ctx.strokeStyle = 'rgba(86, 70, 44, 0.2)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  }

  // Ford stones where the trail meets the stream.
  const ford = pathPoints[0]!;
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.ellipse(
      ford.x - 24 + i * 12,
      ford.y + 5 + (i % 2) * 3,
      7,
      3.2,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = 'rgba(150, 148, 128, 0.62)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(64, 72, 60, 0.25)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  ctx.restore();

  // Weeds encroaching on the trail, so its edge is not a clean ribbon.
  for (let i = 0; i < pathPoints.length - 1; i += 1) {
    const start = pathPoints[i]!;
    const end = pathPoints[i + 1]!;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy) || 1;
    const perpX = -dy / length;
    const perpY = dx / length;

    for (let k = 0; k < 3; k += 1) {
      const t = between(rand, 0.05, 0.95);
      const side = rand() > 0.5 ? 1 : -1;
      const offset = side * between(rand, 24, 33);
      const x = start.x + dx * t + perpX * offset;
      const y = start.y + dy * t + perpY * offset;

      for (let blade = 0; blade < 2; blade += 1) {
        ctx.beginPath();
        ctx.moveTo(x + blade * 2, y);
        ctx.quadraticCurveTo(
          x + between(rand, -3, 3),
          y - 4,
          x + between(rand, -5, 5),
          y - between(rand, 5, 10),
        );
        ctx.strokeStyle = `rgba(54, 76, 54, ${between(rand, 0.2, 0.34)})`;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }
  }

  // Grass tufts.
  for (let i = 0; i < 680; i += 1) {
    const ti = Math.floor(rand() * GRID_SIZE);
    const tj = Math.floor(rand() * GRID_SIZE);
    if (
      isTileIn(WATER_TILES, ti, tj) ||
      isTileIn(PAVED_TILES, ti, tj) ||
      isTileIn(PATH_TILES, ti, tj)
    ) {
      continue;
    }

    const center = isoToScreen(ti, tj);
    const u = rand() * 2 - 1;
    const v = rand() * 2 - 1;
    if (Math.abs(u) + Math.abs(v) > 0.92) {
      continue;
    }

    const x = center.x + u * (halfW - 5);
    const y = center.y + v * (halfH - 4);
    const blades = 2 + Math.floor(rand() * 3);

    for (let b = 0; b < blades; b += 1) {
      const lean = between(rand, -4, 4);
      const height = between(rand, 3, 9);
      ctx.beginPath();
      ctx.moveTo(x + b * 2, y);
      ctx.quadraticCurveTo(
        x + b * 2 + lean * 0.4,
        y - height * 0.6,
        x + b * 2 + lean,
        y - height,
      );
      ctx.strokeStyle = `rgba(54, 76, 54, ${between(rand, 0.22, 0.42)})`;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  // Low shrubs, breaking up the empty ground.
  for (let i = 0; i < 11; i += 1) {
    const ti = Math.floor(rand() * GRID_SIZE);
    const tj = Math.floor(rand() * GRID_SIZE);
    if (
      isTileIn(WATER_TILES, ti, tj) ||
      isTileIn(PAVED_TILES, ti, tj) ||
      isTileIn(PATH_TILES, ti, tj)
    ) {
      continue;
    }

    const center = isoToScreen(ti, tj);
    const x = center.x + between(rand, -28, 28);
    const y = center.y + between(rand, -10, 10);

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y - 12);
    ctx.moveTo(x, y);
    ctx.lineTo(x + 4, y - 10);
    ctx.strokeStyle = 'rgba(58, 72, 54, 0.32)';
    ctx.lineWidth = 1;
    ctx.stroke();

    for (let k = 0; k < 5; k += 1) {
      ctx.beginPath();
      ctx.ellipse(
        x + between(rand, -13, 13),
        y - between(rand, 8, 20),
        between(rand, 4, 9),
        between(rand, 2.5, 5),
        between(rand, -0.5, 0.5),
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = `rgba(44, 60, 46, ${between(rand, 0.2, 0.38)})`;
      ctx.fill();
    }
  }

  // Moss patches.
  for (let i = 0; i < 26; i += 1) {
    softBlob(
      ctx,
      between(rand, 70, GROUND_WIDTH - 70),
      between(rand, 150, GROUND_HEIGHT - 80),
      between(rand, 30, 100),
      `rgba(92, 116, 82, ${between(rand, 0.03, 0.065)})`,
    );
  }

  // Pebbles on the road.
  for (let i = 0; i < 50; i += 1) {
    const [ti, tj] = pick(rand, PATH_TILES);
    const center = isoToScreen(ti, tj);
    ctx.beginPath();
    ctx.ellipse(
      center.x + between(rand, -32, 32),
      center.y + between(rand, -9, 9),
      between(rand, 1.2, 3.2),
      between(rand, 0.6, 1.4),
      between(rand, 0, Math.PI),
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = `rgba(78, 66, 44, ${between(rand, 0.16, 0.3)})`;
    ctx.fill();
  }

  // Edge shadow and a fine ink outline.
  const top = isoToScreen(0, 0);
  const left = isoToScreen(0, GRID_SIZE - 1);
  const bottom = isoToScreen(GRID_SIZE - 1, GRID_SIZE - 1);
  const right = isoToScreen(GRID_SIZE - 1, 0);

  blurred(ctx, 10, () => {
    ctx.beginPath();
    ctx.moveTo(left.x, left.y + 10);
    ctx.lineTo(bottom.x, bottom.y + 10);
    ctx.lineTo(right.x, right.y + 10);
    ctx.strokeStyle = 'rgba(28, 34, 29, 0.12)';
    ctx.lineWidth = 13;
    ctx.stroke();
  });

  mapDiamondPath(ctx);
  ctx.strokeStyle = 'rgba(42, 50, 43, 0.1)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // A fringe of grass breaks up the machined edge of the island.
  const corners = [top, right, bottom, left];
  for (let edgeIndex = 0; edgeIndex < corners.length; edgeIndex += 1) {
    const start = corners[edgeIndex]!;
    const end = corners[(edgeIndex + 1) % corners.length]!;

    for (let i = 0; i < 30; i += 1) {
      const t = between(rand, 0.02, 0.98);
      const x = start.x + (end.x - start.x) * t + between(rand, -3, 3);
      const y = start.y + (end.y - start.y) * t + between(rand, -3, 3);
      const height = between(rand, 4, 12);

      for (let blade = 0; blade < 2; blade += 1) {
        ctx.beginPath();
        ctx.moveTo(x + blade * 2, y);
        ctx.quadraticCurveTo(
          x + between(rand, -4, 4),
          y - height * 0.6,
          x + between(rand, -6, 6),
          y - height,
        );
        ctx.strokeStyle = `rgba(54, 72, 52, ${between(rand, 0.16, 0.34)})`;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Distant mountains                                                   */
/* ------------------------------------------------------------------ */

function mountainRidge(
  ctx: CanvasRenderingContext2D,
  width: number,
  baseY: number,
  minHeight: number,
  maxHeight: number,
  topColor: string,
  bottomColor: string,
  seed: number,
  blur: number,
): void {
  const rand = createRandom(seed);
  blurred(ctx, blur, () => {
    const gradient = ctx.createLinearGradient(0, baseY - maxHeight, 0, baseY + 80);
    gradient.addColorStop(0, topColor);
    gradient.addColorStop(1, bottomColor);

    ctx.beginPath();
    ctx.moveTo(-50, 1100);
    ctx.lineTo(-50, baseY);

    let x = -50;
    while (x < width + 60) {
      const step = between(rand, 80, 180);
      const peakY = baseY - between(rand, minHeight, maxHeight);
      ctx.quadraticCurveTo(
        x + step * 0.45,
        peakY,
        x + step,
        baseY - between(rand, 0, 34),
      );
      x += step;
    }

    ctx.lineTo(width + 60, 1100);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();
  });
}

function paintMountains(ctx: CanvasRenderingContext2D, w: number, _h: number): void {
  // Moon.
  softBlob(ctx, w - 330, 185, 155, 'rgba(247, 238, 218, 0.3)');
  ctx.beginPath();
  ctx.arc(w - 330, 185, 74, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(247, 240, 222, 0.85)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w - 330, 185, 76, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(120, 112, 92, 0.1)';
  ctx.lineWidth = 1;
  ctx.stroke();

  mountainRidge(ctx, w, 610, 90, 230, 'rgba(88, 100, 88, 0.26)', 'rgba(233, 224, 205, 0)', 0x1a3, 6);
  mountainRidge(ctx, w, 700, 120, 300, 'rgba(58, 70, 60, 0.34)', 'rgba(233, 224, 205, 0)', 0x2b7, 4);

  mountainRidge(ctx, w, 790, 160, 340, 'rgba(38, 48, 40, 0.44)', 'rgba(233, 224, 205, 0)', 0x3c4, 2);

  // Mist bands.
  for (let i = 0; i < 5; i += 1) {
    const y = 540 + i * 62;
    const gradient = ctx.createLinearGradient(0, y - 28, 0, y + 28);
    gradient.addColorStop(0, 'rgba(240, 233, 218, 0)');
    gradient.addColorStop(0.5, `rgba(240, 233, 218, ${0.16 + i * 0.03})`);
    gradient.addColorStop(1, 'rgba(240, 233, 218, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, y - 28, w, 56);
  }

  // Birds.
  ctx.strokeStyle = 'rgba(48, 58, 50, 0.3)';
  ctx.lineWidth = 1.2;
  const birds: ReadonlyArray<readonly [number, number]> = [
    [w - 520, 270],
    [w - 488, 252],
    [w - 456, 280],
  ];
  for (const [bx, by] of birds) {
    ctx.beginPath();
    ctx.moveTo(bx - 7, by);
    ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 7, by);
    ctx.stroke();
  }
}

/* ------------------------------------------------------------------ */
/* Mist                                                                */
/* ------------------------------------------------------------------ */

function paintMist(ctx: CanvasRenderingContext2D): void {
  softBlob(ctx, 256, 128, 250, 'rgba(244, 239, 226, 0.55)');
  softBlob(ctx, 178, 128, 150, 'rgba(248, 243, 231, 0.4)');
  softBlob(ctx, 330, 110, 130, 'rgba(248, 243, 231, 0.32)');
}

/* ------------------------------------------------------------------ */
/* Pine                                                                */
/* ------------------------------------------------------------------ */

function paintPine(ctx: CanvasRenderingContext2D): void {
  const rand = createRandom(0x7d1);

  blurred(ctx, 7, () => {
    ctx.beginPath();
    ctx.ellipse(120, 340, 54, 11, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(28, 34, 29, 0.18)';
    ctx.fill();
  });

  blurred(ctx, 11, () => {
    softBlob(ctx, 118, 180, 105, 'rgba(42, 54, 44, 0.13)');
  });

  // Trunk.
  ctx.strokeStyle = '#3d4439';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 338);
  ctx.bezierCurveTo(122, 290, 128, 244, 120, 196);
  ctx.bezierCurveTo(116, 166, 118, 142, 120, 120);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(196, 198, 176, 0.16)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(124, 334);
  ctx.bezierCurveTo(119, 286, 124, 238, 117, 190);
  ctx.stroke();

  // Branches.
  const branches: ReadonlyArray<readonly [number, number, number, number]> = [
    [122, 238, 60, 210],
    [121, 205, 186, 172],
    [120, 176, 66, 148],
    [120, 150, 174, 124],
    [120, 132, 90, 108],
  ];
  for (const [sx, sy, ex, ey] of branches) {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo((sx + ex) / 2, sy - 12, ex, ey);
    ctx.strokeStyle = 'rgba(53, 62, 51, 0.8)';
    ctx.lineWidth = between(rand, 3, 5);
    ctx.stroke();
  }

  // Ink foliage.
  const clusters: ReadonlyArray<readonly [number, number, number]> = [
    [120, 104, 48],
    [82, 136, 43],
    [160, 132, 46],
    [102, 172, 50],
    [150, 178, 45],
    [120, 214, 48],
    [78, 204, 34],
    [166, 210, 35],
    [120, 254, 38],
    [94, 238, 30],
  ];

  for (const [cx, cy, radius] of clusters) {
    blurred(ctx, 2.2, () => {
      for (let k = 0; k < 5; k += 1) {
        ctx.beginPath();
        ctx.ellipse(
          cx + between(rand, -radius * 0.36, radius * 0.36),
          cy + between(rand, -radius * 0.28, radius * 0.28),
          radius * between(rand, 0.55, 0.9),
          radius * between(rand, 0.3, 0.5),
          between(rand, -0.5, 0.5),
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = `rgba(40, 50, 42, ${between(rand, 0.22, 0.4)})`;
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(
        cx - radius * 0.15,
        cy - radius * 0.15,
        radius * 0.5,
        radius * 0.26,
        -0.3,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = 'rgba(110, 124, 104, 0.16)';
      ctx.fill();
    });
  }

  // Needles at the silhouette edge.
  ctx.lineCap = 'round';
  for (let i = 0; i < 170; i += 1) {
    const angle = between(rand, 0, Math.PI * 2);
    const radius = between(rand, 20, 52);
    const cx = 120 + Math.cos(angle) * between(rand, 0, 38);
    const cy = 180 + Math.sin(angle) * between(rand, 0, 62);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.strokeStyle = `rgba(44, 56, 46, ${between(rand, 0.1, 0.3)})`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Base moss.
  blurred(ctx, 8, () => {
    softBlob(ctx, 128, 336, 34, 'rgba(76, 92, 70, 0.18)');
  });
}

/* ------------------------------------------------------------------ */
/* Rock                                                                */
/* ------------------------------------------------------------------ */

function paintRock(ctx: CanvasRenderingContext2D): void {
  const rand = createRandom(0x3aa);

  blurred(ctx, 6, () => {
    ctx.beginPath();
    ctx.ellipse(80, 86, 40, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(28, 34, 29, 0.16)';
    ctx.fill();
  });

  const points: ReadonlyArray<readonly [number, number]> = [
    [22, 82],
    [28, 55],
    [46, 34],
    [78, 24],
    [108, 34],
    [134, 56],
    [128, 78],
    [104, 92],
    [52, 92],
  ];

  ctx.beginPath();
  ctx.moveTo(points[0]![0], points[0]![1]);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i]![0], points[i]![1]);
  }
  ctx.closePath();

  const gradient = ctx.createLinearGradient(40, 24, 120, 92);
  gradient.addColorStop(0, '#a9aa98');
  gradient.addColorStop(0.55, '#7f8576');
  gradient.addColorStop(1, '#565f53');
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = 'rgba(38, 46, 38, 0.68)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(48, 36);
  ctx.quadraticCurveTo(70, 52, 62, 88);
  ctx.moveTo(108, 34);
  ctx.quadraticCurveTo(94, 58, 112, 84);
  ctx.strokeStyle = 'rgba(42, 50, 42, 0.32)';
  ctx.lineWidth = 1;
  ctx.stroke();

  for (let i = 0; i < 9; i += 1) {
    softBlob(
      ctx,
      between(rand, 40, 120),
      between(rand, 44, 82),
      between(rand, 6, 14),
      `rgba(98, 122, 88, ${between(rand, 0.05, 0.14)})`,
    );
  }
}

/* ------------------------------------------------------------------ */
/* Character                                                           */
/* ------------------------------------------------------------------ */

function paintFigure(ctx: CanvasRenderingContext2D): void {
  blurred(ctx, 6, () => {
    ctx.beginPath();
    ctx.ellipse(80, 266, 37, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(24, 30, 25, 0.2)';
    ctx.fill();
  });

  blurred(ctx, 14, () => {
    softBlob(ctx, 80, 154, 56, 'rgba(35, 43, 36, 0.1)');
  });

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Robe.
  ctx.beginPath();
  ctx.moveTo(80, 76);
  ctx.bezierCurveTo(62, 82, 52, 110, 46, 148);
  ctx.bezierCurveTo(40, 190, 40, 230, 34, 252);
  ctx.lineTo(126, 252);
  ctx.bezierCurveTo(120, 226, 120, 188, 114, 148);
  ctx.bezierCurveTo(108, 110, 98, 82, 80, 76);
  ctx.closePath();
  ctx.fillStyle = '#2f362f';
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 25, 21, 0.72)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner robe.
  ctx.beginPath();
  ctx.moveTo(80, 88);
  ctx.bezierCurveTo(68, 112, 62, 160, 60, 246);
  ctx.lineTo(100, 246);
  ctx.bezierCurveTo(98, 160, 92, 112, 80, 88);
  ctx.closePath();
  ctx.fillStyle = 'rgba(122, 137, 116, 0.3)';
  ctx.fill();

  // Sleeves.
  ctx.beginPath();
  ctx.moveTo(66, 92);
  ctx.bezierCurveTo(44, 112, 28, 148, 22, 166);
  ctx.bezierCurveTo(30, 176, 42, 174, 48, 164);
  ctx.bezierCurveTo(52, 140, 58, 112, 70, 102);
  ctx.closePath();
  ctx.fillStyle = '#3a4339';
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 25, 21, 0.5)';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(94, 92);
  ctx.bezierCurveTo(112, 112, 124, 142, 130, 160);
  ctx.bezierCurveTo(122, 170, 112, 168, 106, 158);
  ctx.bezierCurveTo(102, 136, 98, 112, 90, 102);
  ctx.closePath();
  ctx.fillStyle = '#343c34';
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 25, 21, 0.5)';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Sash.
  ctx.beginPath();
  ctx.moveTo(53, 148);
  ctx.quadraticCurveTo(80, 158, 107, 150);
  ctx.strokeStyle = 'rgba(169, 139, 95, 0.75)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(78, 153, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#8d744e';
  ctx.fill();

  // Folds.
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(62 + i * 8, 174 + i * 12);
    ctx.quadraticCurveTo(58 + i * 8, 212 + i * 8, 50 + i * 7, 244);
    ctx.strokeStyle = 'rgba(196, 206, 187, 0.11)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Feet.
  ctx.beginPath();
  ctx.ellipse(63, 252, 12, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(97, 252, 12, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#20251f';
  ctx.fill();

  // Neck and head.
  ctx.fillStyle = '#d8c6a5';
  ctx.fillRect(74, 70, 12, 14);
  ctx.beginPath();
  ctx.arc(80, 60, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#d9c7a6';
  ctx.fill();
  ctx.strokeStyle = 'rgba(54, 46, 34, 0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Hair.
  ctx.beginPath();
  ctx.arc(80, 58, 17, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fillStyle = '#252b25';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(80, 36, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#252b25';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(70, 35);
  ctx.lineTo(90, 31);
  ctx.strokeStyle = 'rgba(52, 60, 48, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Eyes, minimal.
  ctx.strokeStyle = 'rgba(42, 38, 30, 0.6)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(71, 62);
  ctx.quadraticCurveTo(74, 60, 77, 62);
  ctx.moveTo(84, 62);
  ctx.quadraticCurveTo(87, 60, 90, 62);
  ctx.stroke();

  // Bamboo hat.
  ctx.beginPath();
  ctx.moveTo(34, 54);
  ctx.quadraticCurveTo(80, 14, 126, 54);
  ctx.quadraticCurveTo(80, 44, 34, 54);
  ctx.closePath();
  ctx.fillStyle = '#242a25';
  ctx.fill();
  ctx.strokeStyle = 'rgba(14, 18, 15, 0.8)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(44, 51);
  ctx.quadraticCurveTo(80, 31, 116, 51);
  ctx.strokeStyle = 'rgba(190, 196, 174, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Sword on the back.
  ctx.beginPath();
  ctx.moveTo(114, 112);
  ctx.lineTo(145, 252);
  ctx.strokeStyle = '#1e241f';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(106, 124);
  ctx.lineTo(124, 116);
  ctx.strokeStyle = '#5d4933';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(126, 116);
  ctx.quadraticCurveTo(134, 128, 130, 140);
  ctx.strokeStyle = 'rgba(70, 78, 62, 0.8)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

/* ------------------------------------------------------------------ */
/* Pavilion                                                            */
/* ------------------------------------------------------------------ */

function paintPavilion(ctx: CanvasRenderingContext2D): void {
  const rand = createRandom(0x6b2);

  blurred(ctx, 12, () => {
    ctx.beginPath();
    ctx.ellipse(320, 568, 265, 34, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(28, 34, 29, 0.24)';
    ctx.fill();
  });

  blurred(ctx, 18, () => {
    softBlob(ctx, 320, 500, 190, 'rgba(48, 60, 48, 0.08)');
  });

  // Stone base.
  fillDiamond(ctx, 320, 548, 214, 64, '#958c77');
  fillDiamond(ctx, 320, 540, 214, 64, '#aaa18b');
  diamondPath(ctx, 320, 540, 214, 64);
  ctx.strokeStyle = 'rgba(42, 49, 42, 0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Steps.
  for (let k = 0; k < 3; k += 1) {
    fillDiamond(ctx, 320, 580 + k * 11, 82 - k * 13, 20 - k * 3, k % 2 === 0 ? '#a69d88' : '#b2a993');
    diamondPath(ctx, 320, 580 + k * 11, 82 - k * 13, 20 - k * 3);
    ctx.strokeStyle = 'rgba(46, 53, 46, 0.3)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Rear pillars.
  ctx.fillStyle = '#51412e';
  ctx.fillRect(214, 288, 10, 226);
  ctx.fillRect(416, 288, 10, 226);

  // Rear railing.
  ctx.strokeStyle = 'rgba(82, 64, 44, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(218, 436);
  ctx.lineTo(422, 436);
  ctx.moveTo(218, 466);
  ctx.lineTo(422, 466);
  ctx.stroke();
  for (let x = 228; x < 422; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 436);
    ctx.lineTo(x, 512);
    ctx.strokeStyle = 'rgba(82, 64, 44, 0.4)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Under-roof shadow.
  ctx.fillStyle = 'rgba(26, 32, 27, 0.28)';
  ctx.fillRect(150, 286, 340, 28);

  // Front pillars.
  ctx.fillStyle = '#4a3a2b';
  ctx.fillRect(170, 300, 14, 230);
  ctx.fillRect(456, 300, 14, 230);
  ctx.strokeStyle = 'rgba(26, 31, 26, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(170, 300, 14, 230);
  ctx.strokeRect(456, 300, 14, 230);

  // Front railing.
  ctx.strokeStyle = 'rgba(77, 59, 39, 0.86)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(177, 452);
  ctx.lineTo(463, 452);
  ctx.moveTo(177, 486);
  ctx.lineTo(463, 486);
  ctx.stroke();
  for (let x = 190; x < 463; x += 38) {
    ctx.beginPath();
    ctx.moveTo(x, 452);
    ctx.lineTo(x, 520);
    ctx.strokeStyle = 'rgba(77, 59, 39, 0.46)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Lower roof.
  ctx.beginPath();
  ctx.moveTo(54, 300);
  ctx.quadraticCurveTo(320, 166, 586, 300);
  ctx.lineTo(550, 332);
  ctx.quadraticCurveTo(320, 228, 90, 332);
  ctx.closePath();
  ctx.fillStyle = '#2e352f';
  ctx.fill();
  ctx.strokeStyle = 'rgba(18, 23, 19, 0.8)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Upper roof.
  ctx.beginPath();
  ctx.moveTo(118, 266);
  ctx.quadraticCurveTo(320, 126, 522, 266);
  ctx.lineTo(496, 292);
  ctx.quadraticCurveTo(320, 186, 144, 292);
  ctx.closePath();
  ctx.fillStyle = '#262c27';
  ctx.fill();
  ctx.strokeStyle = 'rgba(14, 18, 15, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Roof ribs.
  for (let k = -4; k <= 4; k += 1) {
    const offset = k * 52;
    ctx.beginPath();
    ctx.moveTo(320 + offset * 0.2, 210);
    ctx.quadraticCurveTo(320 + offset * 0.7, 260, 320 + offset, 324);
    ctx.strokeStyle = 'rgba(198, 205, 184, 0.09)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Eave upturns.
  ctx.strokeStyle = '#1d231e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(54, 300);
  ctx.quadraticCurveTo(38, 292, 30, 278);
  ctx.moveTo(586, 300);
  ctx.quadraticCurveTo(602, 292, 610, 278);
  ctx.stroke();

  // Ridge and finial.
  ctx.beginPath();
  ctx.moveTo(118, 266);
  ctx.quadraticCurveTo(320, 186, 522, 266);
  ctx.strokeStyle = 'rgba(190, 198, 178, 0.16)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(320, 188);
  ctx.lineTo(320, 160);
  ctx.strokeStyle = '#2a302a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(320, 156, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#2a302a';
  ctx.fill();

  // Plaque.
  ctx.fillStyle = '#d8ccb4';
  ctx.fillRect(282, 306, 76, 34);
  ctx.strokeStyle = 'rgba(45, 52, 45, 0.6)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(282, 306, 76, 34);
  ctx.strokeStyle = 'rgba(45, 52, 45, 0.25)';
  ctx.lineWidth = 1;
  for (let k = 0; k < 3; k += 1) {
    ctx.beginPath();
    ctx.moveTo(298 + k * 20, 316);
    ctx.lineTo(298 + k * 20, 330);
    ctx.stroke();
  }

  // Lamp glow.
  softBlob(ctx, 472, 372, 44, 'rgba(214, 166, 92, 0.28)');
  ctx.beginPath();
  ctx.ellipse(472, 372, 12, 18, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(201, 154, 84, 0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(74, 55, 32, 0.7)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(472, 354);
  ctx.lineTo(472, 344);
  ctx.moveTo(466, 390);
  ctx.lineTo(472, 404);
  ctx.strokeStyle = 'rgba(60, 46, 28, 0.7)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Moss at the base.
  for (let i = 0; i < 7; i += 1) {
    softBlob(
      ctx,
      between(rand, 140, 500),
      between(rand, 536, 566),
      between(rand, 10, 28),
      `rgba(92, 116, 82, ${between(rand, 0.04, 0.1)})`,
    );
  }
}

/* ------------------------------------------------------------------ */
/* Lantern and motes                                                   */
/* ------------------------------------------------------------------ */

function paintLantern(ctx: CanvasRenderingContext2D): void {
  softBlob(ctx, 40, 54, 36, 'rgba(218, 172, 94, 0.34)');
  ctx.beginPath();
  ctx.ellipse(40, 54, 15, 22, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(207, 158, 84, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(82, 58, 32, 0.75)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(40, 54, 15, 22, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(110, 78, 40, 0.4)';
  ctx.lineWidth = 0.8;
  for (let k = -2; k <= 2; k += 1) {
    ctx.beginPath();
    ctx.moveTo(40 + k * 6, 32);
    ctx.lineTo(40 + k * 6, 76);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(90, 64, 35, 0.85)';
  ctx.fillRect(30, 30, 20, 4);
  ctx.fillRect(32, 74, 16, 4);

  ctx.beginPath();
  ctx.moveTo(40, 78);
  ctx.lineTo(40, 100);
  ctx.strokeStyle = 'rgba(90, 64, 35, 0.7)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function paintMote(ctx: CanvasRenderingContext2D): void {
  softBlob(ctx, 8, 8, 7, 'rgba(250, 243, 226, 0.9)');
}

function paintStoneLantern(ctx: CanvasRenderingContext2D): void {
  const rand = createRandom(0x51d);

  blurred(ctx, 5, () => {
    ctx.beginPath();
    ctx.ellipse(60, 186, 30, 7, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(28, 34, 29, 0.18)';
    ctx.fill();
  });

  // Base.
  ctx.beginPath();
  ctx.moveTo(34, 184);
  ctx.lineTo(42, 166);
  ctx.lineTo(78, 166);
  ctx.lineTo(86, 184);
  ctx.closePath();
  ctx.fillStyle = '#8a8978';
  ctx.fill();
  ctx.strokeStyle = 'rgba(44, 52, 44, 0.62)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Pillar.
  ctx.fillStyle = '#9c9a86';
  ctx.fillRect(52, 122, 16, 46);
  ctx.strokeRect(52, 122, 16, 46);

  // Light box.
  ctx.fillStyle = '#b0ac96';
  ctx.fillRect(36, 88, 48, 38);
  ctx.strokeStyle = 'rgba(44, 52, 44, 0.66)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(36, 88, 48, 38);

  // Warm paper windows.
  ctx.fillStyle = 'rgba(220, 170, 92, 0.72)';
  ctx.fillRect(42, 95, 15, 24);
  ctx.fillRect(63, 95, 15, 24);
  ctx.strokeStyle = 'rgba(90, 66, 35, 0.45)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(49, 96);
  ctx.lineTo(49, 118);
  ctx.moveTo(70, 96);
  ctx.lineTo(70, 118);
  ctx.stroke();

  // Roof.
  ctx.beginPath();
  ctx.moveTo(24, 88);
  ctx.quadraticCurveTo(60, 64, 96, 88);
  ctx.lineTo(88, 96);
  ctx.quadraticCurveTo(60, 78, 32, 96);
  ctx.closePath();
  ctx.fillStyle = '#4d574c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 37, 31, 0.8)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Finial.
  ctx.beginPath();
  ctx.moveTo(60, 66);
  ctx.lineTo(60, 56);
  ctx.strokeStyle = '#3f493f';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(60, 54, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#3f493f';
  ctx.fill();

  // Moss.
  for (let i = 0; i < 5; i += 1) {
    softBlob(
      ctx,
      between(rand, 40, 86),
      between(rand, 160, 184),
      between(rand, 5, 12),
      `rgba(92, 116, 82, ${between(rand, 0.08, 0.16)})`,
    );
  }
}

/* ------------------------------------------------------------------ */

export function createDemoTextures(scene: Phaser.Scene): void {
  makeTexture(scene, 'paper', 512, 512, paintPaper);
  makeTexture(scene, 'ground', GROUND_WIDTH, GROUND_HEIGHT, (ctx) => paintGround(ctx));
  makeTexture(scene, 'mountains', 2400, 1000, paintMountains);
  makeTexture(scene, 'mist', 512, 256, paintMist);
  makeTexture(scene, 'pine', 240, 360, paintPine);
  makeTexture(scene, 'rock', 160, 100, paintRock);
  makeTexture(scene, 'figure', 160, 280, paintFigure);
  makeTexture(scene, 'pavilion', 640, 620, paintPavilion);
  makeTexture(scene, 'lantern', 80, 120, paintLantern);
  makeTexture(scene, 'stoneLantern', 120, 200, paintStoneLantern);
  makeTexture(scene, 'mote', 16, 16, paintMote);
}
