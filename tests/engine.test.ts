import { describe, expect, it } from 'vitest';
import { audit } from '../src/engine/audit'; import { generate } from '../src/engine/generate'; import type { StyleId } from '../src/engine/types'; import { layout, STRESS } from '../src/content/layouts'; import { randomTown } from './random-town';
for (const style of ['medieval', 'desert'] as StyleId[]) describe(style, () => {
  for (const [name, s] of Object.entries(STRESS)) it(`${name}: nothing floats, no holes, doors open, no blank walls`, () => { for (const seed of [1, 2]) expect(audit(generate(layout(style, s.floors, s.looks, { seed }))!)).toEqual([]); });
  it('survives 60 random towns', () => { for (let i = 0; i < 60; i++) expect(audit(generate(randomTown(style, i))!), `seed ${i}`).toEqual([]); });
});
describe('rules', () => {
  const t = layout('medieval', ['BBB\nBBB', 'BBB\nBBB']);
  it('is deterministic', () => { const a = generate(t)!.grid, b = generate(structuredClone(t))!.grid; expect(a.palette).toEqual(b.palette); expect(Buffer.from(a.data.buffer).equals(Buffer.from(b.data.buffer))).toBe(true); });
  it('changes with the seed', () => { expect(Buffer.from(generate(t)!.grid.data.buffer).equals(Buffer.from(generate({ ...t, seed: 9 })!.grid.data.buffer))).toBe(false); });
  it('puts a user door where asked, also round the corner', () => { const c = t.cells[0]; for (const [d, o] of [['north', 2], ['west', 3]] as const) { const r = generate({ ...t, doors: [{ x: c.x, y: 0, z: c.z, d, o }] })!.doors; expect(r).toHaveLength(1); expect(r[0]).toMatchObject({ d, auto: false, x: c.x, z: c.z }); } });
  it('stairs reach a door on the next floor', () => { const r = generate(layout('medieval', ['BBB\nBBB\n.S.', 'BBB\nBBB']))!; expect(r.doors.some((q) => q.y === 1)).toBe(true); });
  it('keeps separate houses for separate looks', () => expect(generate(layout('medieval', ['1122\n1122'], [{ w: 0 }, { w: 2 }]))!.houses).toBe(2));
  it('returns nothing for an empty meadow', () => expect(generate({ style: 'medieval', seed: 1, cells: [], doors: [] })).toBeNull());
});
