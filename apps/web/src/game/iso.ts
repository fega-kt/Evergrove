export const ISO_TILE_W = 128;
export const ISO_TILE_H = 64;
export const ISO_HALF_W = ISO_TILE_W / 2;
export const ISO_HALF_H = ISO_TILE_H / 2;

export interface IsoPoint {
  x: number;
  y: number;
}

export interface GridPoint {
  col: number;
  row: number;
}

/**
 * Converts isometric grid coordinates (col, row) into 2.5D screen coordinates.
 */
export function gridToIso(col: number, row: number): IsoPoint {
  return {
    x: (col - row) * ISO_HALF_W,
    y: (col + row) * ISO_HALF_H,
  };
}

/**
 * Converts 2.5D world coordinates back into fractional grid coordinates.
 */
export function isoToGrid(x: number, y: number): GridPoint {
  const halfX = x / ISO_HALF_W;
  const halfY = y / ISO_HALF_H;
  return {
    col: (halfX + halfY) / 2,
    row: (halfY - halfX) / 2,
  };
}

/**
 * Painter's algorithm depth key for 2.5D isometric sorting.
 */
export function isoDepth(col: number, row: number, layerBase = 200, tieBreaker = 0): number {
  return layerBase + (col + row) * 16 + tieBreaker;
}
