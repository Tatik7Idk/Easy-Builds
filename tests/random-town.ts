import type { Cell, CellType, StyleId, TownData } from '../src/engine/types';
/** paints like a careless person: random strokes, stacking, odd attachments */
export function randomTown(style: StyleId, seed: number, strokes = 14): TownData {
  let s = seed * 7919 + 13; const r = () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0) / 4294967296, ri = (n: number) => Math.floor(r() * n);
  const cells = new Map<string, Cell>(), has = (x: number, y: number, z: number) => cells.has(`${x},${y},${z}`);
  const looks = [0, 1, 2].map(() => ({ w: ri(6), r: ri(6), f: ri(4), b: ri(3) }));
  for (let i = 0; i < strokes; i++) {
    const t = (['building', 'building', 'building', 'building', 'porch', 'canopy', 'stairs'] as CellType[])[ri(7)], y = Math.min(i, ri(4)), w = t === 'stairs' ? 1 : 1 + ri(3), d = t === 'stairs' ? 1 : 1 + ri(3), x0 = 18 + ri(8), z0 = 18 + ri(8), l = looks[ri(3)];
    for (let x = x0; x < x0 + w; x++) for (let z = z0; z < z0 + d; z++) {
      if (has(x, y, z)) continue; const ok = y === 0 || has(x, y - 1, z) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => has(x + a, y, z + b)); if (ok) cells.set(`${x},${y},${z}`, { x, y, z, t, ...(t === 'building' ? { l } : {}) });
    }
  }
  return { style, seed, cells: [...cells.values()], doors: [] };
}
