/**
 * Paints every block texture used by the site from scratch (16x16, procedural).
 * Output: public/textures/blocks.png (vertical strip) and src/voxel/textures.json (name -> layer).
 */
import { PNG } from 'pngjs';
import { mkdirSync, writeFileSync } from 'node:fs';

type RGB = [number, number, number];
type Img = Float32Array; // 16*16*4
const S = 16;
const out: { name: string; img: Img }[] = [];

function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9;
    h ^= h >>> 13;
    return ((h = Math.imul(h, 3266489909)) >>> 0) / 4294967296;
  };
}
const hex = (s: string): RGB => [0, 2, 4].map((i) => parseInt(s.replace('#', '').slice(i, i + 2), 16)) as RGB;
const mul = (c: RGB, f: number): RGB => [c[0] * f, c[1] * f, c[2] * f];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const blank = (): Img => new Float32Array(S * S * 4);
const put = (im: Img, x: number, y: number, c: RGB, a = 255) => {
  x = ((x % S) + S) % S; y = ((y % S) + S) % S;
  const i = (y * S + x) * 4; im[i] = c[0]; im[i + 1] = c[1]; im[i + 2] = c[2]; im[i + 3] = a;
};
const at = (im: Img, x: number, y: number): RGB => { const i = ((((y % S) + S) % S) * S + (((x % S) + S) % S)) * 4; return [im[i], im[i + 1], im[i + 2]]; };
const add = (name: string, img: Img) => { out.push({ name, img }); };
const fill = (f: (x: number, y: number) => RGB | null): Img => { const im = blank(); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = f(x, y); if (c) put(im, x, y, c); } return im; };

/** tiling value noise, 0..1 */
function vnoise(r: () => number, cell: number) {
  const n = S / cell; const g = Array.from({ length: n * n }, r);
  const s = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const fx = x / cell, fy = y / cell, x0 = Math.floor(fx), y0 = Math.floor(fy);
    const q = (a: number, b: number) => g[(((b % n) + n) % n) * n + (((a % n) + n) % n)];
    const tx = s(fx - x0), ty = s(fy - y0);
    return (q(x0, y0) * (1 - tx) + q(x0 + 1, y0) * tx) * (1 - ty) + (q(x0, y0 + 1) * (1 - tx) + q(x0 + 1, y0 + 1) * tx) * ty;
  };
}
/** speckled matte surface */
function matte(name: string, base: string, amt = 0.07, cell = 4) {
  const r = rng(name), n = vnoise(r, cell), c = hex(base);
  return fill((x, y) => mul(c, 1 + (n(x, y) - 0.5) * amt * 2 + (r() - 0.5) * amt));
}
function stoneSpeck(name: string, base: string, spots: [string, number][]) {
  const im = matte(name, base, 0.09, 4), r = rng(name + 's');
  for (const [c, k] of spots) for (let i = 0; i < k; i++) {
    const x = Math.floor(r() * S), y = Math.floor(r() * S), l = 1 + Math.floor(r() * 3);
    for (let j = 0; j < l; j++) put(im, x + j, y + (r() < 0.3 ? 1 : 0), mix(at(im, x + j, y), hex(c), 0.65));
  }
  return im;
}
function planks(name: string, base: string, rows = 4) {
  const r = rng(name), c = hex(base), im = blank(), h = S / rows;
  for (let b = 0; b < rows; b++) {
    const shade = 0.94 + r() * 0.12, joint = Math.floor(r() * S);
    const streak = Array.from({ length: h }, () => 0.95 + r() * 0.1);
    for (let y = 0; y < h; y++) for (let x = 0; x < S; x++) {
      let f = shade * streak[y] * (0.975 + r() * 0.05);
      if (y === h - 1) f *= 0.72; else if (y === 0) f *= 1.06;
      if (x === joint && y < h - 1) f *= 0.76;
      if (x === (joint + 1) % S && y < h - 1) f *= 1.06;
      put(im, x, b * h + y, mul(c, f));
    }
    for (let k = 0; k < 2; k++) { const gx = Math.floor(r() * S), gy = b * h + Math.floor(r() * (h - 1)), l = 2 + Math.floor(r() * 4); for (let j = 0; j < l; j++) put(im, gx + j, gy, mul(at(im, gx + j, gy), 0.9)); }
  }
  return im;
}
function logSide(name: string, base: string, contrast = 0.16) {
  const r = rng(name), c = hex(base), col = Array.from({ length: S }, () => 1 + (r() - 0.5) * contrast * 2);
  const im = fill((x) => mul(c, col[x] * (0.97 + r() * 0.06)));
  for (let k = 0; k < 9; k++) { const x = Math.floor(r() * S), y = Math.floor(r() * S), l = 3 + Math.floor(r() * 5), f = r() < 0.6 ? 0.78 : 1.14; for (let j = 0; j < l; j++) put(im, x, y + j, mul(at(im, x, y + j), f)); }
  return im;
}
function logTop(name: string, bark: string, wood: string) {
  const r = rng(name), b = hex(bark), w = hex(wood);
  return fill((x, y) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); return d > 7 ? mul(b, 0.92 + r() * 0.14) : mul(w, (Math.floor(d) % 2 ? 0.84 : 1.03) * (0.97 + r() * 0.06)); });
}
function bricks(name: string, base: string[], mortar: string, bw: number, bh: number, bevel = 0.1, jitter = 0.06) {
  const r = rng(name), m = hex(mortar), tone = new Map<string, RGB>();
  const im = blank();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const row = Math.floor(y / bh), ox = (x + (row % 2) * Math.floor(bw / 2)) % S, col = Math.floor(ox / bw), lx = ox % bw, ly = y % bh;
    const k = row + ',' + col; if (!tone.has(k)) tone.set(k, mul(hex(base[Math.floor(r() * base.length)]), 0.94 + r() * 0.12));
    if (lx === bw - 1 || ly === bh - 1) { put(im, x, y, mul(m, 0.95 + r() * 0.1)); continue; }
    let f = 1 + (r() - 0.5) * jitter * 2; if (ly === 0 || lx === 0) f += bevel; if (ly === bh - 2 || lx === bw - 2) f -= bevel;
    put(im, x, y, mul(tone.get(k)!, f));
  }
  return im;
}
function cobble(name: string, pal: string[], mortar: string, count = 11, moss?: string) {
  const r = rng(name), pts = Array.from({ length: count }, () => [r() * S, r() * S, 0.88 + r() * 0.24, Math.floor(r() * pal.length)]);
  const n = vnoise(rng(name + 'm'), 4);
  return fill((x, y) => {
    let a = 99, b = 99, id = 0;
    pts.forEach((p, i) => { let dx = Math.abs(x + 0.5 - p[0]), dy = Math.abs(y + 0.5 - p[1]); dx = Math.min(dx, S - dx); dy = Math.min(dy, S - dy); const d = Math.hypot(dx, dy * 1.2); if (d < a) { b = a; a = d; id = i; } else if (d < b) b = d; });
    let c: RGB = b - a < 0.9 ? mul(hex(mortar), 0.95 + r() * 0.1) : mul(hex(pal[pts[id][3]]), pts[id][2] * (1.1 - a * 0.045) * (0.97 + r() * 0.06));
    if (moss && n(x, y) > 0.55) c = mix(c, mul(hex(moss), 0.85 + r() * 0.3), 0.75);
    return c;
  });
}
function strata(name: string, base: string, band: string) {
  const r = rng(name), c = hex(base), b = hex(band);
  const rows = Array.from({ length: S }, (_, y) => (y < 3 ? 1.04 : y === 3 ? 0.86 : y > 12 ? 0.95 : 0.98 + r() * 0.05));
  return fill((x, y) => { let k = mul(c, rows[y] * (0.98 + r() * 0.04)); if ((y === 7 || y === 11) && r() < 0.6) k = mix(k, b, 0.5); return k; });
}
function framed(name: string, base: string, amt = 0.04, edge = 0.86) {
  const im = matte(name, base, amt, 4);
  for (let i = 0; i < S; i++) { for (const [x, y, f] of [[i, 15, edge], [15, i, edge], [i, 0, 1.07], [0, i, 1.05]] as const) put(im, x, y, mul(at(im, x, y), f)); }
  return im;
}
function cut(name: string, base: string) {
  const im = matte(name, base, 0.04, 4);
  for (let i = 0; i < S; i++) { put(im, i, 15, mul(hex(base), 0.8)); put(im, i, 0, mul(hex(base), 1.08)); if (i > 1 && i < 14) { put(im, i, 2, mul(hex(base), 0.88)); put(im, i, 13, mul(hex(base), 1.07)); put(im, 2, i, mul(hex(base), 0.9)); put(im, 13, i, mul(hex(base), 1.05)); } }
  return im;
}
function wool(name: string, base: string) {
  const r = rng(name), c = hex(base), n = vnoise(r, 4);
  return fill((x, y) => mul(c, 0.97 + ((x + y * 3) % 4 === 0 ? -0.055 : 0.02) + (n(x, y) - 0.5) * 0.1 + (r() - 0.5) * 0.03));
}
function leaves(name: string, base: string, bloom?: string, density = 0.88) {
  const r = rng(name), c = hex(base), n = vnoise(r, 2);
  const im = blank();
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = n(x, y); const hole = r() > density; put(im, x, y, mul(c, (hole ? 0.6 : 0.74 + v * 0.52) * (0.94 + r() * 0.12)), hole ? 0 : 255); }
  if (bloom) for (let k = 0; k < 11; k++) { const x = Math.floor(r() * S), y = Math.floor(r() * S), b = hex(bloom); put(im, x, y, b); put(im, x + 1, y, mul(b, 0.88)); put(im, x, y + 1, mul(b, 0.8)); if (r() < 0.5) put(im, x + 1, y + 1, mul(b, 1.1)); }
  return im;
}
function sprite(rows: string[], pal: Record<string, string>): Img {
  const im = blank(); const oy = S - rows.length;
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (pal[ch]) put(im, x + Math.floor((S - row.length) / 2), y + oy, hex(pal[ch])); }));
  return im;
}

// ---------------------------------------------------------------- woods
const WOODS: Record<string, [string, string, string]> = { // planks, bark, stripped
  oak: ['#b08d57', '#6d5636', '#b9975f'], spruce: ['#7a5936', '#46331f', '#80603a'], birch: ['#cdbb84', '#d9d6c9', '#cfbd88'],
  dark_oak: ['#5b3d27', '#523b27', '#644730'], acacia: ['#b5633a', '#6b645a', '#b8683f'], jungle: ['#a87b56', '#594a22', '#ad8159'],
  mangrove: ['#7b3a35', '#54442f', '#813f38'],
};
for (const [w, [p, bark, st]] of Object.entries(WOODS)) {
  add(`${w}_planks`, planks(w + 'p', p));
  const side = logSide(w + 'l', bark, w === 'birch' ? 0.05 : 0.16);
  if (w === 'birch') { const r = rng('birchmarks'); for (let k = 0; k < 9; k++) { const x = Math.floor(r() * S), y = Math.floor(r() * S), l = 2 + Math.floor(r() * 3); for (let j = 0; j < l; j++) put(side, x + j, y, hex('#4a463d')); } }
  add(`${w}_log`, side); add(`${w}_log_top`, logTop(w + 't', bark, st));
  add(`stripped_${w}_log`, logSide(w + 's', st, 0.07)); add(`stripped_${w}_log_top`, logTop(w + 'st', st, st));
  // trapdoor: framed board with slats
  const c = hex(p), r = rng(w + 'td');
  add(`${w}_trapdoor`, fill((x, y) => { const e = x < 2 || x > 13 || y < 2 || y > 13; if (e) return mul(c, (x === 0 || y === 0 ? 1.08 : x === 15 || y === 15 ? 0.72 : 0.94) * (0.97 + r() * 0.06)); const k = (y - 2) % 4; return mul(c, (k === 3 ? 0.55 : k === 0 ? 1.02 : 0.84) * (0.97 + r() * 0.06)); }));
  const door = (top: boolean) => fill((x, y) => {
    const e = x < 2 || x > 13 || (top ? y < 2 : y > 13); let f = e ? 0.9 : (x - 2) % 3 === 2 ? 0.66 : 1.0;
    if (x === 0) f = 1.08; if (x === 15) f = 0.7;
    if (!top && (y === 5 || y === 6)) return mul(hex('#4b4a4a'), x < 11 ? 1 : 0.9);
    if (top && (y === 9 || y === 10)) return mul(hex('#4b4a4a'), x < 11 ? 1 : 0.9);
    if (top && x > 5 && x < 10 && y > 2 && y < 7) return x === 6 || y === 3 ? hex('#33402f') : hex('#f2cf7f');
    if (!top && x >= 12 && x <= 13 && y >= 1 && y <= 2) return hex('#d9b45a');
    return mul(c, f * (0.96 + r() * 0.08));
  });
  add(`${w}_door_top`, door(true)); add(`${w}_door_bottom`, door(false));
}
// bamboo mosaic doubles as thatch-coloured shingles
add('bamboo_mosaic', (() => { const r = rng('mosaic'), c = hex('#c8a950'); return fill((x, y) => { const row = Math.floor(y / 4), ly = y % 4, lx = (x + row * 3) % 5; return mul(c, (ly === 3 ? 0.72 : ly === 0 ? 1.09 : 0.98) * (lx === 4 ? 0.8 : 1) * (0.95 + r() * 0.1)); }); })());

// ---------------------------------------------------------------- stone
add('cobblestone', cobble('cob', ['#8d8b85', '#9b9991', '#7e7d79'], '#5f5e5a'));
add('mossy_cobblestone', cobble('cob', ['#8d8b85', '#9b9991', '#7e7d79'], '#5f5e5a', 11, '#64753c'));
add('stone_bricks', bricks('sb', ['#8b8983', '#94918a', '#83817c'], '#625f5a', 8, 8, 0.09));
{ const im = bricks('sb', ['#8b8983', '#94918a', '#83817c'], '#625f5a', 8, 8, 0.09), n = vnoise(rng('mossy'), 4), r = rng('mz'); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (n(x, y) > 0.56) put(im, x, y, mix(at(im, x, y), mul(hex('#687a40'), 0.85 + r() * 0.3), 0.72)); add('mossy_stone_bricks', im); }
add('andesite', stoneSpeck('andesite', '#8b8c89', [['#a9aaa5', 12], ['#70716e', 10]]));
add('polished_andesite', framed('pandesite', '#8d8f8c'));
add('granite', stoneSpeck('granite', '#99705d', [['#b98f7a', 14], ['#7c5444', 10]]));
add('diorite', stoneSpeck('diorite', '#c0bfba', [['#e0dfda', 14], ['#93928f', 14]]));
add('stone', stoneSpeck('stone', '#85847f', [['#95948f', 9], ['#757470', 9]]));
add('gravel', stoneSpeck('gravel', '#89837d', [['#a29b94', 20], ['#67625e', 20], ['#776a60', 10]]));
add('calcite', stoneSpeck('calcite', '#e4e1d8', [['#f0eee7', 10], ['#d3cfc4', 8]]));
add('bricks', bricks('br', ['#a05a45', '#96503e', '#ab664e', '#8d4a3a'], '#a88b76', 8, 4, 0.05));
add('nether_bricks', bricks('nb', ['#43242a', '#4c2930', '#3b1f25'], '#251216', 8, 4, 0.08));
add('deepslate_tiles', bricks('dt', ['#454a52', '#4e545d', '#3d4249'], '#272b31', 8, 4, 0.14));
add('dark_prismarine', bricks('dp', ['#355f54', '#3d6c5f', '#2f574c'], '#23423a', 8, 4, 0.13));
add('waxed_oxidized_cut_copper', bricks('oc', ['#52a287', '#4b997e', '#5aad91'], '#367a65', 8, 8, 0.09));
add('mud_bricks', bricks('mb', ['#8f6f55', '#977760', '#86664e'], '#6d5341', 8, 4, 0.06));
add('packed_mud', matte('pmud', '#94714f', 0.09));
add('smooth_quartz', matte('sq', '#ebe5db', 0.025)); add('quartz_block', framed('qb', '#ebe5db', 0.025, 0.9));
for (const [pre, base, band] of [['', '#dcc992', '#c4a96b'], ['red_', '#c17a3f', '#a35e2b']] as const) {
  add(`${pre}sandstone`, strata(pre + 'ss', base, band)); add(`${pre}sandstone_top`, matte(pre + 'sst', base, 0.04)); add(`cut_${pre}sandstone`, cut(pre + 'cs', base));
  const ch = cut(pre + 'ch', base); const d = hex(band); for (const [x, y] of [[7, 4], [8, 4], [6, 5], [9, 5], [5, 6], [10, 6], [4, 7], [11, 7], [4, 8], [11, 8], [5, 9], [10, 9], [6, 10], [9, 10], [7, 11], [8, 11], [7, 7], [8, 7], [7, 8], [8, 8]]) put(ch, x, y, mul(d, 0.92)); add(`chiseled_${pre}sandstone`, ch);
}
const TERRA: Record<string, string> = { white: '#d6b7a4', pink: '#b56d63', yellow: '#c1892f', light_blue: '#7d7c98', orange: '#ad5f30', terracotta: '#9c6248', cyan: '#5b6263', lime: '#728043', red: '#9c4334', brown: '#58402f' };
for (const [k, c] of Object.entries(TERRA)) add(k === 'terracotta' ? 'terracotta' : `${k}_terracotta`, matte('tc' + k, c, 0.045));
add('white_concrete_powder', matte('wcp', '#e6e5e1', 0.05, 2));

// ---------------------------------------------------------------- cloth
const WOOL: Record<string, string> = { white: '#ebe8df', red: '#a83a30', orange: '#d97f34', yellow: '#e5b642', lime: '#86ad45', green: '#58713a', cyan: '#2d8285', light_blue: '#5fa5c4', blue: '#3f4d8f', purple: '#74458f', magenta: '#ab5296', pink: '#dc93a3', brown: '#76512f' };
for (const [k, c] of Object.entries(WOOL)) add(`${k}_wool`, wool('w' + k, c));

// ---------------------------------------------------------------- nature
add('dirt', stoneSpeck('dirt', '#86613f', [['#9b7450', 14], ['#6c4c30', 14]]));
const grassTop = (() => { const r = rng('grass'), a = hex('#8aa35c'), b = hex('#9cb36b'), n = vnoise(r, 4), m = vnoise(r, 2); return fill((x, y) => mul(mix(a, b, n(x, y)), 0.95 + m(x, y) * 0.08 + r() * 0.045)); })();
add('grass_block_top', grassTop);
add('grass_block_side', (() => { const d = stoneSpeck('dirt', '#86613f', [['#9b7450', 14], ['#6c4c30', 14]]), r = rng('gs'); for (let x = 0; x < S; x++) { const h = 3 + Math.floor(r() * 3); for (let y = 0; y < h; y++) put(d, x, y, mul(at(grassTop, x, y), y === h - 1 ? 0.82 : 1)); } return d; })());
add('dirt_path_top', stoneSpeck('path', '#b79c63', [['#c8ae78', 14], ['#9b814e', 12], ['#8a7345', 5]]));
add('coarse_dirt', stoneSpeck('cdirt', '#7c5b3e', [['#93887a', 12], ['#5f442c', 14]]));
add('moss_block', matte('moss', '#66793a', 0.13, 2));
add('sand', matte('sand', '#e2d3a2', 0.06, 2));
add('oak_leaves', leaves('ol', '#6c8f3c')); add('spruce_leaves', leaves('sl', '#4c6b45')); add('azalea_leaves', leaves('al', '#5f8436'));
add('flowering_azalea_leaves', leaves('al', '#5f8436', '#c868b4')); add('cherry_leaves', leaves('chl', '#e8a9c0', '#f6d3dd')); add('mangrove_leaves', leaves('ml', '#7a9a36'));
const G = '#5f8a3a', H = '#7fa84c';
const bloom = (p: string, q: string, c: string) => sprite(['....pp....', '...ppqp...', '...pccp...', '....pp....', '....g.....', '..h.g.....', '...hg.h...', '....gh....', '....g.....'], { p, q, c, g: G, h: H });
add('poppy', bloom('#c8382c', '#e0584a', '#3a1c18')); add('dandelion', sprite(['...yy...', '..yYYy..', '...yy...', '...g....', '.h.g....', '..hg....', '...g....'], { y: '#eec83c', Y: '#f8e07a', g: G, h: H }));
add('cornflower', bloom('#4d6fc4', '#6f90dd', '#2f468c')); add('allium', bloom('#b07ad0', '#c99be2', '#8c58ae')); add('red_tulip', bloom('#d24a3a', '#e6705c', '#d24a3a'));
add('azure_bluet', sprite(['..w...w...', '.wyw.wyw..', '..w...w.w.', '..g.w.gwyw', '..gwywg.w.', '...gw.g.g.', '...g.g.g..', '....ggg...'], { w: '#eef0ea', y: '#e9cf57', g: G }));
add('oxeye_daisy', sprite(['...www...', '..wwyww..', '..wyyyw..', '..wwyww..', '...www...', '....g....', '.h..g....', '..h.g.h..', '...hgh...', '....g....'], { w: '#f3f2ec', y: '#e7bd3c', g: G, h: H }));
add('short_grass', (() => { const r = rng('sg'), im = blank(); for (let x = 1; x < 15; x++) { if (r() < 0.25) continue; const h = 3 + Math.floor(r() * 8), lean = r() < 0.5 ? 1 : -1; for (let y = 0; y < h; y++) put(im, x + (y > h * 0.6 ? lean : 0), 15 - y, mul(hex('#8aa35a'), 0.78 + (y / h) * 0.4)); } return im; })());
add('fern', (() => { const im = blank(), c = hex('#6f9a45'); for (let y = 2; y < 16; y++) { put(im, 7, y, mul(c, 0.75)); const w = Math.min(6, Math.floor((y - 1) * 0.55)); if (y % 2 === 0) for (let i = 1; i <= w; i++) { put(im, 7 - i, y + (i > 3 ? 1 : 0), mul(c, 1 - i * 0.03)); put(im, 7 + i, y + (i > 3 ? 1 : 0), mul(c, 1.05 - i * 0.03)); } } return im; })());
add('cactus_side', (() => { const r = rng('cact'), c = hex('#6a8f3e'); return fill((x, y) => mul(c, (x % 4 === 0 ? 0.74 : x % 4 === 2 ? 1.12 : 1) * (0.96 + r() * 0.08) + (x % 4 === 2 && y % 4 === 1 ? 0.5 : 0))); })());
add('cactus_top', matte('cacttop', '#8bae58', 0.07));

// ---------------------------------------------------------------- props
add('glass', (() => { const r = rng('glass'), a = hex('#4d6470'), b = hex('#6f8a94'); return fill((x, y) => { if (x === 0 || x === 15 || y === 0 || y === 15) return hex('#8d9c98'); if (x === 7 || x === 8) return mul(hex('#4a3a2a'), 1); if (y === 7) return mul(hex('#4a3a2a'), 1); const d = (x + y) % 11; return mul(mix(a, b, d < 2 ? 0.9 : d === 2 ? 0.45 : (15 - y) / 34), 0.98 + r() * 0.04); }); })());
add('glass_edge', matte('ge', '#7f8d8a', 0.02));
add('iron', matte('iron', '#5b5e62', 0.08, 2));
add('lantern_side', fill((x, y) => { const dx = Math.abs(x - 7.5), dy = Math.abs(y - 7.5); return dx > 6.5 || dy > 6.5 || (x % 5 === 0) ? hex('#3f4247') : mix(hex('#fff0b0'), hex('#f3a53c'), Math.min(1, Math.hypot(dx, dy) / 8)); }));
add('lantern_cap', matte('lc', '#484b51', 0.08, 2));
add('barrel_side', (() => { const p = planks('barrel', '#86633c'); for (let x = 0; x < S; x++) for (const y of [2, 13]) { put(p, x, y, mul(hex('#4a4a4b'), 1)); } return p; })());
add('barrel_top', (() => { const r = rng('bt'), c = hex('#8a673f'); return fill((x, y) => { const e = x < 2 || y < 2 || x > 13 || y > 13; if (e) return mul(hex('#5d432a'), 0.95 + r() * 0.1); if (x > 5 && x < 10 && y > 5 && y < 10) return hex('#2c2018'); return mul(c, (y % 4 === 1 ? 0.75 : 1) * (0.95 + r() * 0.1)); }); })());
add('hay_block_side', (() => { const r = rng('hay'), c = hex('#c9a433'); return fill((x, y) => (y === 4 || y === 5 || y === 11 || y === 12) ? mul(hex('#a0522d'), 0.94 + r() * 0.12) : mul(c, 0.82 + r() * 0.34)); })());
add('hay_block_top', (() => { const r = rng('hayt'), c = hex('#c9a433'); return fill((x, y) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); return mul(c, (Math.floor(d) % 2 ? 0.84 : 1.04) * (0.93 + r() * 0.14)); }); })());
add('bookshelf', (() => { const p = planks('bs', WOODS.oak[0]), r = rng('books'), cols = ['#8a3a32', '#41658a', '#5a7a40', '#b98a3a', '#6b4a7a']; for (const y0 of [2, 9]) { let x = 1; while (x < 15) { const w = 1 + Math.floor(r() * 2), h = 4 + Math.floor(r() * 2), c = hex(cols[Math.floor(r() * 5)]); for (let i = 0; i < w && x < 15; i++, x++) for (let y = 0; y < 6; y++) put(p, x, y0 + y, y >= 6 - h ? mul(c, i ? 0.85 : 1.05) : hex('#3a2817')); } } return p; })());
add('melon_side', (() => { const r = rng('melon'); return fill((x) => mul(hex(x % 5 < 2 ? '#8aa634' : '#5e7f2a'), 0.93 + r() * 0.14)); })()); add('melon_top', matte('melt', '#7f9a33', 0.12, 2));
add('pumpkin_side', (() => { const r = rng('pump'); return fill((x) => mul(hex('#d3802a'), (x % 4 === 0 ? 0.76 : 1.02) * (0.95 + r() * 0.1))); })()); add('pumpkin_top', matte('pumt', '#c67a2a', 0.12, 2));
add('flower_pot', matte('pot', '#8c4f3a', 0.06, 2));

mkdirSync('public/textures', { recursive: true });
const png = new PNG({ width: S, height: S * out.length });
const index: Record<string, number> = {};
out.forEach(({ name, img }, i) => {
  if (index[name] !== undefined) throw new Error('duplicate texture ' + name);
  index[name] = i;
  // bleed average colour into transparent pixels so mipmaps do not darken cutouts
  let n = 0; const avg = [0, 0, 0]; for (let p = 0; p < 256; p++) if (img[p * 4 + 3] > 0) { n++; for (let c = 0; c < 3; c++) avg[c] += img[p * 4 + c]; }
  for (let p = 0; p < 256; p++) { const o = (i * 256 + p) * 4, t = img[p * 4 + 3] === 0; for (let c = 0; c < 3; c++) png.data[o + c] = Math.max(0, Math.min(255, Math.round(t ? avg[c] / n : img[p * 4 + c]))); png.data[o + 3] = img[p * 4 + 3]; }
});
writeFileSync('public/textures/blocks.png', PNG.sync.write(png));
writeFileSync('src/voxel/textures.json', JSON.stringify(index));
console.log(out.length, 'textures');
