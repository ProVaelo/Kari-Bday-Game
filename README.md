# Forty-One Candles — Kari's Birthday Roundup

**Play it now: <https://site-512c4fffee42499b8d556bba4d4c4e33.freebuff.page>**

A complete, fully animated **3D** birthday adventure for Android (installable web
app). It's November 2nd. Eric has a surprise dinner planned for 6 PM, the cats
have scattered across the homestead, and the whole flock is out of the coop —
eight hens and Rambo the rooster. You are Kari. Round up the crew before cake.

Everything — the world, the characters, the animation, the music, the sound — is
generated at runtime. There are no image, model or audio files in the build.

![title screen](artifacts/title.png)

| | |
|---|---|
| ![the porch and the cake](artifacts/gameplay.png) | ![herding the flock](artifacts/herding.png) |
| ![the album](artifacts/album.png) | ![the finale](artifacts/finale.png) |
| ![Kari](artifacts/closeup-kari.png) | ![Garfield](artifacts/closeup-cat.png) |
| ![Belma](artifacts/closeup-belma.png) | ![the wish](artifacts/wish.png) |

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
| Walk | drag the stick in the lower left | WASD / arrow keys |
| Ease along slowly (Ella needs this) | drag the stick a little | hold Shift |
| DO — take, pet, feed, pick up, shoo | big rust paw, bottom right | Space / E / Enter |
| CALL — send Belma, or call both brothers | round cream button | C / Q |
| Turn the camera | drag anywhere on the scene | drag the mouse |
| Pause (stops the clock and the score) | the small pause button | Esc / P |
| The album | tap the ribbon, top left | Esc closes |
| How to play | **Help** in the accessible control bar | H / ? |
| Mute | **Sound** in the accessible control bar | M |

At six the cake is waiting. Hold the paw to breathe in, let go to blow out all
forty-one candles one at a time, then pick one of three wishes. The album
remembers it.

Every primary control also exists as a real button in the page (press Tab to
open the control bar), and each find, each line of dialogue and the pause state
are announced through a live region, so the round can be played with a keyboard
and a screen reader alone.

## The cast

- **Kari** — 41 today. Dirty blonde, thin, cardigan, endless patience.
- **Eric** — her boyfriend and partner. Tall, brown hair and beard, flour on his
  apron. Guarding the cake.
- **Belma** — a brindle Mountain Cur with a proper dog build: deep chest, tuck-up,
  jointed legs, wedge head and long muzzle. Opened the coop gate "helping".
  Now your herding partner; press CALL and she drives the flock to the run.
- **Garfield** — orange tabby. Moves only for lasagna.
- **Charles & Max** — the black-and-white brothers. Bolt if you crowd them; call
  when both are close.
- **Pree Pree** — tiny brown tiger tabby kitten. Hides in the pond reeds; stand
  still and she'll peek out.
- **Pheoby** — seal-point Himalayan queen. Needs the feather wand from the hay
  barn.
- **Ella** — gray tabby and skittish. Walk, never run.
- **Frank** — Persian. Exactly three pets, on the porch bench.
- **The flock** — eight hens (Cookies the black-and-white, Dixie and Althea
  the golden, Gemma, Old Girl and Julie the black, Lavender and Judy Lee the
  lavender brown) plus **Rambo**, the red-and-black rooster. Herd them all down
  the run into the coop.

### The album

Tap the ribbon and the roundup opens as a paper book: one page for the seven
cats, one for the nine birds, each with a portrait rendered from the actual 3D
model, a name and a breed. Being close to a wild cat files them in as *met*;
gathering them turns the card *found* and unlocks the line of writing underneath.
Every character has their own five-note motif. The wish from the finale is
printed at the top of the page, so the keepsake outlives the round.

Full story, rules and level design: [DESIGN.md](DESIGN.md).

## How the 3D is built

The whole game is drawn in real time by three.js on WebGL 2 — no exported
engine project, no binary art, one codebase that installs as a PWA.

- **The look.** Every surface is a smooth, untextured matte material lit by one
  warm key light with soft shadows, a cool sky bounce and a small studio
  environment map. Nothing is flat-shaded, nothing carries a photo texture: the
  clean, rounded, clay-like read comes from capsule and sphere geometry, generous
  bevels and colour that lives in the material rather than a map. ACES tone
  mapping keeps highlights soft instead of clipping them to white.
- **The characters.** People, cats, birds and the dog are assembled from jointed
  geometry — ellipsoid ribcages, capsule limbs with filled knee and elbow
  joints, skulls with a squared jaw, hooded eyes with an iris, a pupil and a
  catchlight. They idle-breathe, blink, wag, peck, fold into a loaf when they
  sit, and turn to face where they're going. Coats are built from soft patches
  and bands rather than rings, so a tabby still reads as one animal.
- **The world.** A farmhouse with porch, gable, attic window and flower boxes;
  a fenced kitchen garden; a coop with a fenced run; a hay barn; a pond with
  reeds, lilies, ripples and butterflies; oaks that shed leaves; a stone path
  network; clouds that drift; and a sky that warms from late afternoon to the
  moment the lamps come on. The porch is a real 0.67 m deck you walk up, and
  buildings are keep-out volumes rather than decoration.
- **The light.** The clock drives the sky: as the round runs from 5:12 to six,
  the key light drops and warms, the horizon turns apricot and the windows pick
  up their glow.
- **The portraits.** Each album card is a real render of that character, posed
  and lit in a throwaway scene at boot, so the album can never drift out of sync
  with the cast.
- **The sound.** Unchanged from the original build and still synthesised live: a
  five-stem waltz that fills in as the round does, an ambience bed of wind,
  birdsong, frogs and coop muttering, ducking under dialogue, and twenty sounds
  with three cluck shapes and alternating footfalls.

## Develop

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run build      # static build in dist/
npm run test:sw    # build, then drive the service worker through its lifecycle
npm run icons      # regenerate the PWA icons
npm run shots      # regenerate the screenshots in artifacts/ (dev server must be up)
```

`npm run shots` drives the running game in a headless browser via Playwright and
rewrites every image the top of this file embeds. It needs Playwright's browser
once: `npx playwright install chromium`.

`npm run test:sw` also needs that browser. It serves the built app over local
HTTPS and takes the service worker through install, activate, an offline
launch, a stalled navigation, a missing asset and two publishes, with nothing
mocked. CI runs it on every push and pull request
(`.github/workflows/service-worker.yml`), so a red job there is a real lifecycle
failure rather than an environment quirk.

The stage jumps from the 2D build are gone; to inspect a moment, use the dev
hook in the console:

```js
__game.debugCam([x, y, z], [lookX, lookY, lookZ]); // free camera
__game.clearDebugCam();
```

## Tech

- three.js on WebGL 2, TypeScript, Vite. No other runtime dependencies.
- Two stacked canvases: the 3D scene at device resolution, and a 2D HUD canvas
  for crisp type, floating name tags and the touch chrome. Panels are real DOM.
- The simulation (cats, flock, dog, interactions, finale, clock) is ordinary
  TypeScript with no engine: seek, flock, shoo, herd, and a scripted final scene.
- Audio is a small WebAudio synthesiser; no sound files.
