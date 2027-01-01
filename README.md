# Blockmeadow

Paint a rough shape on a meadow and a procedural engine turns it into a medieval or desert town. Export as `.schem`, `.nbt`, `.litematic`, `.mcstructure` or `.glb`.

## Run it

You need Node 22 and Postgres 16.

1. `npm install`
2. `cp .env.example .env`, then fill in `DATABASE_URL` and `AUTH_SECRET`
3. `npx prisma generate && npm run db:push`
4. `npm run dev` and open http://localhost:3000

Without `EMAIL_SERVER`, sign-in links are written to `.data/mail.txt` in development. Production needs a real mail server. Google, Discord and Microsoft buttons appear once both of their values are set. Callback address: `<site>/api/auth/callback/<google|discord|microsoft-entra-id>`.

## Stripe (test mode only)

The server refuses keys that do not start with `sk_test_`. Create a monthly price and a one-off price, put their ids in `.env`, and send webhooks to `/api/stripe/webhook` for `checkout.session.completed`, `checkout.session.async_payment_succeeded` and `customer.subscription.*`. Prices shown on the site are text in `src/lib/plans.ts`: keep them the same as in Stripe.

## Deploying

Run it behind a proxy that overwrites `X-Forwarded-For`. The guest limit relies on that address.

## Tests

- `npm test`: engine and file formats
- `npm run build && npm run e2e`: server rules, pages, accessibility and editor, against a separate `blockmeadow_test` database. Mail and Stripe are local stand-ins.

## Where things are

| Path | What |
| --- | --- |
| `src/config/site.ts` | Product name |
| `src/engine` | Shape to building. Styles are data in `themes.ts` |
| `src/voxel`, `src/scene` | Blocks, meshing, rendering, worker |
| `src/editor` | `/build` |
| `src/export` | File formats |
| `src/content` | Gallery builds and blog posts |
| `src/lib/access.ts` | Placement limits and export rights |

`npm run assets:textures`, `assets:renders` and `assets:video` regenerate the art. The last two, and `scripts/perf.ts`, need a running dev server, and the video needs ffmpeg. `npm run preview` bundles the editor alone into one HTML file.
