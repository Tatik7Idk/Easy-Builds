/** Bakes facts and renders every gallery image from our own engine. Needs a server with /studio (see README). */
import { mkdirSync, writeFileSync } from 'node:fs'; import sharp from 'sharp'; import { EXAMPLES } from '../src/content/examples'; import { openStudio } from './_studio.mjs';
const facts: Record<string, unknown> = {}, only = process.argv[2]; mkdirSync('public/renders', { recursive: true }); const queue = EXAMPLES.filter((e) => !only || only.split(',').includes(e.slug));
await Promise.all([0, 1, 2].map(async () => { const { browser, page, shot } = await openStudio({ width: 1600, height: 1040 });
  for (let e = queue.shift(); e; e = queue.shift()) for (const [i, [a, az, el, time]] of ([['front', e.az, 20, 'day'], ['side', e.az + 75, 18, 'golden'], ['back', e.az + 180, 24, 'day'], ['above', e.az - 25, 52, 'day'], ['dusk', e.az - 12, 15, 'dusk'], ['brush', e.az, 20, 'day']] as const).entries()) { const r = await shot({ ...(i ? {} : { town: e.town }), az, el, time, zoom: 0.93, brush: a === 'brush' }); facts[e.slug] = { ...r.stats, materials: r.stats!.materials.slice(0, 40) }; await sharp(await page.screenshot()).webp({ quality: 84 }).toFile(`public/renders/${e.slug}-${a}.webp`); }
  await browser.close(); }));
if (!only) writeFileSync('src/content/examples.json', JSON.stringify(facts)); console.log(Object.keys(facts).length, 'builds');
