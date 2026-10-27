# Forty-One Candles — Kari's Birthday Roundup

A complete, fully animated birthday adventure for Android (installable web app).
It's November 2nd. Eric has a surprise dinner planned for 6 PM, the cats have
scattered across the homestead, and all nine hens are out of the coop. You are
Kari. Round up the crew before cake.

Everything — characters, world, animation, music, sound — is drawn and
synthesised at runtime. There are no image or audio files.

![title screen](artifacts/title.png)

| | |
|---|---|
| ![porch](artifacts/gameplay.png) | ![herding](artifacts/herding.png) |
| ![Belma](artifacts/belma.png) | ![finale](artifacts/finale.png) |

![end screen](artifacts/portrait.png)

## Play on Android

1. Open the published URL in Chrome.
2. Tap the browser menu → **Add to Home screen** (or "Install app").
3. Launch it from the home screen — it runs fullscreen, offline, and locks out
   browser gestures and accidental zooming.

The game is a PWA: `manifest.webmanifest`, maskable icons and a service worker
are included, so the installed app works with no network.

### Controls

| Action | Touch | Keyboard |
| --- | --- | --- |
| Move | drag anywhere on the lower-left of the screen | WASD / arrow keys |
| DO (take, pet, feed, talk, shoo) | big rust button, bottom right | Space / E / Enter |
| CALL (pspsps — or send Belma) | round cream button | C / Q |
| Pause / help | **?** top right | Esc |
| Mute | speaker icon | M |

Tap dialogue boxes to advance. In the finale, hold the button to make a wish,
then tap to blow out all 41 candles.

## The cast

- **Kari** — 41 today. Dirty blonde, thin, cardigan, endless patience.
- **Eric** — her boyfriend and partner. Tall, medium build, brown hair, flour on
  his apron. Guarding the cake.
- **Belma** — a brindle Mountain Cur. Opened the coop gate "helping". Now
  your herding partner; press CALL near the hens to send her.
- **Garfield** — orange cat. Moves only for lasagna.
- **Charles & Max** — black-and-white brothers. Bolt if you crowd them; call
  when both are inside the ring.
- **Pree Pree** — tiny tri-colour kitten. Hides in the pond reeds; stand still.
- **Pheoby** — adult tri-colour queen. Needs the feather wand from the hay bale.
- **Ella** — gray and skittish. Walk, never run.
- **Frank** — Persian. Exactly three pets, on the porch bench.
- **Nine hens** — Henrietta, Nugget, Biscuit, Pip, Dumpling, Maple, Cheddar,
  Waffles and Clucks-a-Lot. Herd them through the coop gate.

Full story, rules, level design and animation notes: [DESIGN.md](DESIGN.md).

## Develop

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run build      # static build in dist/
npm run icons      # regenerate the PWA icons
```

Development-only scene jumps (useful while working on art):

```
/?scene=garden   /?scene=hens   /?scene=pond
/?scene=cats     /?scene=finale /?scene=end
```

These are compiled out of production builds.

## Tech

- Canvas 2D, hand-rolled engine (fixed camera follow, particle system,
  gesture-friendly input, PWA offline cache).
- The homestead is painted once into a 1.6× offscreen canvas; characters are
  drawn as animated vector shapes every frame.
- Music and SFX come from a small WebAudio synthesiser (waltz loop + 20 sounds).
- No runtime dependencies beyond the build tooling.
