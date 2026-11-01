## What changed

<!-- One or two sentences: what this does and why. -->

## Checks

- [ ] `npm run build` passes (it typechecks first)
- [ ] `npm run test:sw` passes — **required before merging**
- [ ] If `public/sw.js` or the registration in `src/main3d.ts` changed, the
      lifecycle test covers the new behaviour

`npm run test:sw` builds the app and drives the shipped worker through install,
activate, an offline launch, a stalled navigation, a missing asset and two
publishes in headless Chromium. It needs Playwright's browser once:
`npx playwright install chromium`.

The `service worker` workflow runs the same command on every push and pull
request, so a red job there blocks the merge: the worker's lifecycle has to be
fixed rather than the check waived. If the failure looks environmental instead —
chromium unable to start, or a timeout that has nothing to do with the worker —
say so in a comment rather than pushing the change through.
