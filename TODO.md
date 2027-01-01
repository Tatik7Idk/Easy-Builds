# Not finished or not verified

## Needs you
- [ ] Real Stripe test-mode checkout. Only a local stand-in was used, with correctly signed webhooks.
- [ ] Google, Discord and Microsoft sign-in with real credentials. The buttons have never been exercised.
- [ ] A real mail provider. Email sign-in was tested against a local mail catcher.
- [ ] Lawyer review of terms, privacy and refunds. They are drafts and marked so.
- [ ] Prices, partner benefits, refund terms and FAQ answers are proposals. Confirm them.
- [ ] A support address (`NEXT_PUBLIC_SUPPORT_EMAIL`).

## Never tested
- [ ] Loading an exported file in Minecraft, WorldEdit, Litematica, Bedrock or Blender. Tests write each format and read it back with our own readers. The steps in the export guide are written from knowledge, not from a run.
- [ ] 60 fps on a real laptop. This was built without a graphics card. Measured: a 102 x 102 x 39 town is 1.04 million triangles in 43 draw calls, first build 1.0 s, edits 0.12 to 0.28 s off the main thread.
- [ ] Real phones and Safari. Mobile was tested in Chromium at phone size, painting with a mouse pointer rather than two-finger touch.

## Known gaps
- [ ] Interiors are floors and stairwells, with no furniture.
- [ ] Partner requests and support messages are stored in the database. There is no admin page and nobody is notified.
- [ ] Deleting an account is by email request, not self-service.
- [ ] Structure blocks and Bedrock load limited sizes in one go. Large towns are not split into parts.
