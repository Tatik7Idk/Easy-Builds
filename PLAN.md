# Blockmeadow: plan

Working name lives in `src/config/site.ts` (`SITE.name`). Nothing else hard-codes it.

## 1. Architecture

```
src/engine/     pure TypeScript, no DOM. Runs in the worker, in Node (export, scripts) and in tests
  types.ts        Cell, Look, Door, Town
  themes.ts       DATA for Medieval and Desert (palettes + rules)
  generate.ts     cells -> voxels (orchestrates the passes below)
  roofs.ts walls.ts porches.ts ground.ts connect.ts
  audit.ts        finds floating blocks, roof holes, blocked doors, flat walls
src/voxel/      block registry, texture index, model shapes, light flood, chunk mesher (used by worker + GLB)
src/export/     NBT reader/writer + schem, nbt, litematic, mcstructure, glb
src/editor/     zustand store, canvas, tools, HUD, persistence
src/app/        pages and API routes
scripts/        texture generator, example baker, gallery renderer, hero recorder, engine contact sheet
```

The same engine runs in the browser and on the server, so an exported file is always built from the
saved brush layout. The client never uploads blocks.

## 2. Scale

* 1 brush cell = 5 x 5 blocks, 1 floor = 4 blocks. Ground surface is y=0; floor `k` starts at `y = 1 + 4k`.
* Grid is 48 x 48 cells, 10 floors.
* A one-cell house is 5 x 5; a normal house of 2 x 3 cells is 10 x 15.

## 3. Generation rules

**Houses.** Building cells joined on any face that share a look form one house. Its anchor is the oldest
cell, so growing a house does not reshuffle its random choices. Details use position hashes for the same reason.

**Walls** are three layers deep. Ring 0 (outermost) carries posts, beams, braces, shutters and planters.
Ring 1 carries the infill and the windows. Ring -1 (outside the footprint) carries balconies, oriels, eaves and
beam ends. Each straight facade is split into a symmetric set of bays, 2 to 5 blocks wide, by a small search.

**Roofs** are height fields. Each roof region (cells with nothing above) is split into rectangles.
Each rectangle becomes a gable prism, the field is the maximum of all prisms. That gives valleys at L and T
junctions with no holes by construction. Dormers and cross-gables are more prisms. Lean-to roofs are used
where a long side meets a taller wall. A vertical fill pass closes any step.

**Unsupported cells.** Support on opposite sides: arched passage. Support on one side: brackets, and posts
at the far end if deeper than one cell. No support: stilts.

**Doors.** Every ground-level house edge is scored (stairs, porch, facade length, centre, clear outside). The user can
override; the door snaps to the nearest bay.

**Porch** = deck, posts, railing, lean-to roof (open terrace upstairs). **Canopy** = striped awning or free stall.
**Stairs** = straight flight to the neighbour one floor up; stacked stair cells become a spiral.

**Ground.** Stone paths link doors by shortest path; planting along walls.

**Themes** are data: palettes, facade kind (`timber` | `massive`), roof kind (`pitched` | `terrace`), rule weights.

## 4. Data model (Postgres / Prisma)

* Auth.js tables: `User`, `Account`, `Session`, `VerificationToken`
* `Town`: owner, name, `data` (brush layout JSON), `paid` (positions already charged), `baseSlug`, timestamps
* `Allowance`: subject (`user:id`, `guest:id`, `ip:hash`), window start, used, unsettled
* `Subscription`: Stripe customer, subscription, status, period end
* `TownPass`: town, user, checkout session, unlimited until; the row itself unlocks export forever
* `StripeEvent`: processed webhook ids (idempotency)
* `PartnerApplication`, `SupportMessage`

## 5. Limits (server side)

* Free: 150 placements. The window opens on first use and refills completely 3 hours later. Erasing costs nothing.
* The editor reserves placements per stroke. When the server refuses, the stroke is rolled back.
* Saving re-checks: cells that were never charged for must be covered by reserved placements, so a
  modified client cannot save or export unpaid work.
* Export runs on the server and needs a Builder plan or a Town Pass. Gallery downloads need an account only.

## 6. Order of work

1. Textures, block registry, mesher, renderer
2. Engine, 20+ layout contact sheet, audit tests
3. Editor
4. Export and round-trip tests
5. Gallery, renders, hero video, pages
6. Accounts, allowance, Stripe test mode

Each phase: tests, desktop and mobile screenshots, fix, commit.
