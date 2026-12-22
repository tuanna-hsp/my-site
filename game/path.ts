import { TILE_SIZE } from "./maps";

/**
 * Shortest walk between two tiles (8 directions, never cutting corners).
 * A blocked goal resolves to the closest reachable tile. Returns tile centres.
 */
export function findPath(
  isSolid: (tx: number, ty: number) => boolean,
  cols: number,
  sx: number,
  sy: number,
  gx: number,
  gy: number
): Array<{ x: number; y: number }> {
  const key = (x: number, y: number) => y * cols + x;
  const start = key(sx, sy);
  const cost: Record<number, number> = { [start]: 0 };
  const prev: Record<number, number> = {};
  // Dial's buckets: steps cost 10 (straight) or 14 (diagonal)
  const buckets: number[][] = [[start]];
  let best = start;
  let bestDist = Math.hypot(gx - sx, gy - sy);

  for (let c = 0; c < buckets.length && bestDist > 0; c++) {
    for (const node of buckets[c] || []) {
      if (cost[node] !== c) continue;
      const x = node % cols;
      const y = Math.floor(node / cols);
      const dist = Math.hypot(gx - x, gy - y);
      if (dist < bestDist) {
        best = node;
        bestDist = dist;
      }
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          if (isSolid(x + dx, y + dy)) continue;
          if (isSolid(x + dx, y) || isSolid(x, y + dy)) continue;
          const next = key(x + dx, y + dy);
          const nc = c + (dx !== 0 && dy !== 0 ? 14 : 10);
          if (cost[next] !== undefined && cost[next] <= nc) continue;
          cost[next] = nc;
          prev[next] = node;
          if (!buckets[nc]) buckets[nc] = [];
          buckets[nc].push(next);
        }
      }
    }
  }

  const path: Array<{ x: number; y: number }> = [];
  for (let n: number | undefined = best; n !== undefined; n = prev[n]) {
    path.unshift({
      x: (n % cols) * TILE_SIZE + TILE_SIZE / 2,
      y: Math.floor(n / cols) * TILE_SIZE + TILE_SIZE / 2,
    });
  }
  return path;
}
