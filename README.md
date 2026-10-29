# Forty-One Candles — Kari's Birthday Roundup

A complete, fully animated birthday adventure for Android (installable web app).
It's November 2nd. Eric has a surprise dinner planned for 6 PM, the cats have
scattered across the homestead, and the whole flock is out of the coop — eight
hens and Rambo the rooster. You are Kari. Round up the crew before cake.

Everything — characters, world, animation, music, sound — is drawn and
synthesised at runtime. There are no image or audio files.

![title screen](artifacts/title.png)

| | |
|---|---|
| ![porch](artifacts/gameplay.png) | ![herding](artifacts/herding.png) |
| ![the album](artifacts/album.png) | ![the flock page](artifacts/album-flock.png) |
| ![Belma](artifacts/belma.png) | ![finale](artifacts/finale.png) |
| ![the wish](artifacts/finale-wish.png) | ![end screen](artifacts/portrait.png) |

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
| Pause (stops the clock and the score) | the small pause button beside the ribbon | Esc / P |
| The album (both pages, help, settings, sound) | tap the ribbon, top left | tap the ribbon; Esc closes |
| How to play | **Help** in the album footer | H / ? |
| Volume (music / sound / ambience) and haptics | **Settings** in the album footer | Tab to the controls, then the sliders |
| Mute | **Sound** in the album footer | M |

Tap dialogue boxes to advance. In the finale, hold the button to breathe in and
let go to blow the candles out one at a time — all 41 of them, counted in the
corner — then pick one of three wishes. The album remembers it.

Leaving the tab pauses the round, and the pause card offers Resume, Settings
and How to play. Every primary control also exists as a real button in the page
(press Tab to open the control panel), with native faders for the mix, and the
ribbon's news, each line of dialogue and the pause state are announced through
a live region, so the game can be played with a keyboard and a screen reader
alone.

| | |
|---|---|
| ![the pause card](artifacts/paused.png) | ![the accessible control panel](artifacts/controls.png) |

## The cast

- **Kari** — 41 today. Dirty blonde, thin, cardigan, endless patience.
- **Eric** — her boyfriend and partner. Tall, medium build, brown hair, flour on
  his apron. Guarding the cake.
- **Belma** — a fawn brindle Mountain Cur with fine black striping, a white
  chest, blaze, paws and tail tip, and a proper dog build: deep chest, tuck-up,
  jointed legs, wedge head and long muzzle. Opened the coop gate "helping".
  Now your herding partner; press CALL near the flock to send her.
- **Garfield** — orange mackerel tabby with a white chest and paws. Moves only
  for lasagna.
- **Charles & Max** — the tabby brothers. Charles is white with a gray-brown
  tabby mantle and cap; Max is a gray-brown mackerel with a white bib and paws.
  Bolt if you crowd them; call when both are inside the ring.
- **Pree Pree** — tiny smoke-brown mackerel tabby (dark banding over a cool
  gray-brown coat, white chin, bib and toes, big ears, ringed tail). Hides in
  the pond reeds; stand still.
- **Pheoby** — seal-point Himalayan queen, ivory coat with a dark mask, ears,
  legs and tail. Needs the feather wand from the hay bale.
- **Ella** — gray tabby and skittish. Walk, never run.
- **Frank** — Persian. Exactly three pets, on the porch bench.
- **The flock** — eight hens (Henrietta the black-and-white, Nugget and Maple
  the golden, Biscuit, Pip and Dumpling the black, Cheddar and Waffles the
  lavender brown) plus **Rambo**, the red-and-black rooster. Herd them all
  through the coop gate.

### The album

Tap the ribbon and the roundup opens as a book: one page for the seven cats,
one for the nine birds, each with a drawn portrait, a name and a breed. Being
close to a wild cat — or to a loose hen — files them in as *met*; gathering
them turns the card *found* and unlocks the line of writing underneath. A find
also flips a card in mid-round, prints in the ribbon, and plays that
character's own five notes: all sixteen are different. The wish from the finale
is printed at the top of the page, so the keepsake outlives the round.

Full story, rules, level design and animation notes: [DESIGN.md](DESIGN.md).

## Develop

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run build      # static build in dist/
npm run icons      # regenerate the PWA icons
npm run shots      # regenerate the screenshots in artifacts/ (dev server must be up)
```

Development-only scene jumps (useful while working on art):

```
/?scene=garden   /?scene=hens   /?scene=pond
/?scene=cats     /?scene=finale /?scene=wish /?scene=end
```

These are compiled out of production builds.

`npm run shots` drives the running game in a headless browser and rewrites
every image this file embeds. It needs Playwright's browser once:
`npx playwright install chromium` (on Linux, `--with-deps` as well for the
system libraries Playwright expects).

## Tech

- Canvas 2D, hand-rolled engine (fixed camera follow, particle system,
  gesture-friendly input, PWA offline cache).
- The homestead is painted once into a 1.6× offscreen canvas; characters are
  drawn as animated vector shapes every frame — smooth bezier silhouettes,
  tapered tubes for limbs and tails, layered gradients for volume, and coat,
  fur and feather detail clipped to each body. No rectangles, no stick limbs.
- Music and SFX come from a small WebAudio synthesiser: a five-stem waltz that
  fills in as the round does (pad and shaker, melody at the first find, a
  counter-melody past half, a drone under the finale), an ambience bed (wind,
  birdsong, frogs at dusk, the coop muttering), 6 dB of ducking under dialogue
  and fanfares, and a music-box reprise on the end card — plus 20 sounds, with
  three cluck shapes and two alternating footfalls so repetition never becomes a
  metronome. Music, sound and ambience each have a fader in the settings sheet.
- No runtime dependencies beyond the build tooling.
