/** Renders every stress layout in both styles into contact sheets. usage: tsx scripts/contact-sheet.ts [style] [filter] [az] */
import sharp, { type OverlayOptions } from 'sharp';
import { layout, STRESS } from '../src/content/layouts';
import type { StyleId } from '../src/engine/types';
import { openStudio } from './_studio.mjs';
const [, , style = 'medieval', filter = '', az = '35', el = '24', out = 'sheet'] = process.argv, dir = process.env.OUT ?? '/tmp';
const names = Object.keys(STRESS).filter((n) => !filter || filter.split(',').some((f) => n === f)), W = 640, H = 480, cols = names.length > 4 ? 4 : Math.min(2, names.length);
const comps: OverlayOptions[] = [], queue = [...names.entries()];
await Promise.all(Array.from({ length: Math.min(3, names.length) }, async (_, w) => {
  const { browser, shot } = await openStudio({ width: W, height: H });
  for (let q = queue.shift(); q; q = queue.shift()) {
    const [i, n] = q, s = STRESS[n], p = `${dir}/_${out}${w}.png`, r = await shot({ town: layout(style as StyleId, s.floors, s.looks), az: +az, el: +el }, p); console.log(n, Math.round(r.ms) + 'ms', r.stats?.blocks, r.tris);
    comps.push({ input: await sharp(p).composite([{ input: Buffer.from(`<svg width="300" height="40"><text x="8" y="26" font-size="22" font-family="sans-serif" fill="#222">${n}</text></svg>`), left: 0, top: 0 }]).toBuffer(), left: (i % cols) * W, top: Math.floor(i / cols) * H });
  }
  await browser.close();
}));
await sharp({ create: { width: cols * W, height: Math.ceil(names.length / cols) * H, channels: 3, background: '#fff' } }).composite(comps).png().toFile(`${dir}/${out}.png`);
