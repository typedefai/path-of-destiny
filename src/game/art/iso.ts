export const TILE_W = 128;
export const TILE_H = 64;
export const GRID_SIZE = 14;
export const ORIGIN_X = 950;
export const ORIGIN_Y = 120;
export const GROUND_WIDTH = 1900;
export const GROUND_HEIGHT = 1100;

export type Tile = readonly [number, number];

/** A gentle diagonal road from the lower-left stream to the pavilion. */
export const PATH_TILES: readonly Tile[] = [
  [2, 12],
  [3, 11],
  [4, 10],
  [5, 9],
  [6, 8],
  [7, 7],
  [8, 6],
  [9, 5],
  [9, 4],
  [9, 3],
];

export const WATER_TILES: readonly Tile[] = [
  [0, 9],
  [0, 10],
  [0, 11],
  [1, 9],
  [1, 10],
  [1, 11],
  [1, 12],
  [2, 12],
  [2, 13],
  [3, 13],
  [4, 13],
];

export const PAVED_TILES: readonly Tile[] = [
  [9, 3],
  [10, 3],
];

export interface ScreenPoint {
  x: number;
  y: number;
}

export function isoToScreen(i: number, j: number): ScreenPoint {
  return {
    x: ORIGIN_X + (i - j) * (TILE_W / 2),
    y: ORIGIN_Y + (i + j) * (TILE_H / 2),
  };
}

export function isTileIn(tiles: readonly Tile[], i: number, j: number): boolean {
  return tiles.some(([x, y]) => x === i && y === j);
}
