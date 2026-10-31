# Forty-One Candles — Design Bible

> **Note on the build.** The game was rebuilt visually from scratch in real-time
> 3D: the homestead is now a walkable three-dimensional place and every character
> is a modelled, rigged, animated figure with its own idle life. The rules,
> story, characters, pacing and sound design below are unchanged — this document
> remains the source of truth for how a round works. For how the 3D is put
> together, see the "How the 3D is built" section of the README.

> **Logline.** It's November 2nd, Kari turns 41, and Eric has a surprise dinner
> planned for six o'clock. All seven cats are missing and nine hens are loose in
> the barnyard. Round up the whole ridiculous family before the candles are lit.

**Fantasy:** "I am the calm center of a chaotic, loving household, and I can
gather every last creature with patience, snacks, and a very good dog."

**Tone:** warm, funny, autumnal, zero combat, zero fail states.
**Session:** 6–12 minutes, one sitting, replayable for a faster round.
**Platform:** Android first (installable PWA, fullscreen, offline, haptics).
Also plays on desktop with keyboard.

---

## 1. Story

### Prologue — 5:12 PM

Kari comes out onto the porch. The cake is under a silver dome, bunting is up,
and Eric is pretending everything is under control. It is not:

- The cats are scattered across the homestead.
- All nine hens are out of the coop.
- Belma is wearing her guilty face.

Eric confesses: the coop gate was open, Belma was "helping", and the cats took
the opportunity. He can hold the kitchen, but he can't hold the whole farm.

The party is at six. No lectures, no panic — Kari rolls up her cardigan sleeves
and starts walking.

### Act 2 — The roundup

A single continuous playable space. Kari gathers the seven cats at their own
pace, then drives the flock home with Belma. Every animal has an opinion:

- Garfield will not move without lasagna.
- Pheoby will not descend from the fence for anything less than the feather wand.
- The tuxedo brothers must be called together or not at all.
- Ella trusts slow feet only.
- Pree Pree is a rumour in the reeds until you stand perfectly still.
- Frank requires exactly three pets. He is counting.

Belma redeems herself in the barnyard, driving the hens toward the gate with
the enthusiasm of a dog who has been waiting all day for a job.

### Act 3 — Six o'clock

The cake comes out. Forty-one candles is objectively too many. Eric admits he
counted twice. Kari holds the button to breathe in — she fills up, tips back a
touch — and lets go: she leans into the puff, the whole candle cluster tips
away from her, and the candles go out one at a time while the count in the
corner ticks 41, 40, 39. The last one sets off the fireworks. Then she picks
one of three wishes, a quiet line each, and that choice is a keepsake: stored,
printed on the album page, waiting on the end card. Confetti, and a group photo
with every cat, every hen, one good dog and one very relieved boyfriend.

### Epilogue

A birthday-card end screen: the photo, the time she finished, pets given, best
round. The guests (Maya, Kari's oldest friend, and Len, Eric's dad) are finally
allowed in — they appear only as voices through the door, which keeps the
spotlight on the household.

---

## 2. Plots & character arcs

| Character | Want | Obstacle | Resolution |
| --- | --- | --- | --- |
| **Kari** | A quiet birthday; secretly, everyone she loves in one place | Her family is a small zoo | She gets the photo she didn't ask for |
| **Eric** | Pull off the surprise dinner | The farm is eating his plan | He stops apologising and lights the candles |
| **Belma** | To be helpful | Her kind of help opens gates | She becomes the official herder, wearing a party hat |
| **Garfield** | Lasagna | Everything else | Eats, then graciously joins the parade |
| **Frank** | Exactly three pets | Two are never enough; four is insulting | Achieves pet equilibrium |
| **Pheoby** | To be admired, not carried | Dignity | Descends the fence like a queen |
| **Charles & Max** | To stay together | They bolt when crowded | Called as a pair |
| **Ella** | To feel safe | Fast feet | Learns Kari's slow walk |
| **Pree Pree** | To not be perceived | Being tiny | Peek, then parade |
| **Rambo** | To be noticed | Being a rooster among hens | Crows the party in |
| **The eight hens** | Snacks and gossip | A dog with a job | Home before six |

### The flock roster

Eight hens and one rooster. Cookies (black and white, ringleader), Dixie
(golden, loud), Gemma, Old Girl and Julie (all black), Althea (golden), Lavender
and Judy Lee (both lavender brown), and **Rambo** — the rooster, red hackle over
oil-black plumage, sickle tail, and a crow you can hear from the porch. They
are drawn with distinct plumages and a shared flocking brain; the rooster runs
the same herding logic at a slightly larger scale.

---

## 3. Character bible

### Kari — player character
- **Look:** thin, dirty blonde hair in a loose bun, side-swept fringe, rust
  cardigan over a cream blouse, jeans, brown boots, small gold necklace.
- **Read at 80px:** warm silhouette, gold hair mass, rust shoulders.
- **Animation:** 4-direction walk with leg/arm swing, head bob, hair sway,
  blink, hug/wave, carrying pose (lasagna or wand in hand).
- **Voice:** dry, affectionate, unflappable. Never scolds the animals.

### Eric — partner, cake guardian
- **Look:** tall, medium build, brown hair, olive sweater, flour-dusted cream
  apron, jeans. Warm brown eyes.
- **Animation:** weight shift, arm sway, occasional wave, cooking mime.
- **Role:** tutorial voice, progress check, finale host.

### Belma — brindle Mountain Cur
- **Look:** a real dog silhouette — deep chest with a tuck-up, level back and
  sloping croup, jointed legs with hocks and toes, a wedge head with a defined
  brow, long level muzzle and black nose leather, pendulous triangular ears.
  Warm brown brindle coat with soft irregular stripes, tan muzzle and legs,
  white chest, blaze, paws and tail tip; red polka-dot bandana; party hat in
  the finale.
- **Animation:** trot with fast tail wag, sit, sniff, bark, pant, herd (ears
  back, low run), guilty face (unchanged, but you know).
- **Gameplay:** follows Kari, barks, and on CALL in the barnyard becomes a
  second herding force that drives the flock toward the coop gate.

### The seven cats
| Cat | Coat | Build | Signature |
| --- | --- | --- | --- |
| Garfield | orange tabby, cream chest | big, heavy | mackerel stripes, sleeps on the sun-warm flagstone; Zzz particles |
| Charles | black-and-white tuxedo | lean | plays tag with Max; white bib, blaze and socks |
| Max | black-and-white tuxedo | lean | same, different rng patches |
| Pree Pree | small brown tiger tabby | tiny (0.72×) | warm brown coat with dense black banding, cream belly and chin, ringed tail; only eyes and rustling reeds until she trusts you |
| Pheoby | seal-point Himalayan | tall, elegant | ivory body, dark seal mask, ears, legs and tail, blue eyes; sits on the garden fence, tail flick, slow blink |
| Ella | gray tabby with white socks | slim | skittish, flees fast movement |
| Frank | cream Persian | round, fluffy | flat face, grumpy brows, purr meter |

All cats share one rig: a bezier body with shoulder and haunch volume, four
jointed legs, a tapered swishing tail, a fur-fringed head, ears, whiskers, mood
eyes and a coat-marking pass (tabby, tuxedo, patches or points) clipped to the
body and skull. Pattern, scale, fur length and behaviour are parameters.

### Other characters (world flavour)
- **Maya** and **Len** — the guests; heard through the door at the finale.
- **Pip** — a frog on the pond rock, resplendent, unhelpful.
- **A pair of bluebirds** and the laundry line; **butterflies** over the flowers.
- The homestead itself is a character: creaking porch, chimney smoke, golden hour.

---

## 4. The homestead

A single 2000 × 1500 world, hand-painted once into an offscreen canvas. The
only live layer over it is the pair of hanging signs — *Kari's Kabin* on the
barn batten and *Clucks Carlton* on the coop's ridge clamp — which are redrawn
each frame so their boards can swing on their chains, catch the occasional
gust (which widens the swing, adds a rattle and creaks if you are close to
one), and settle dead level when reduced motion is on.

| Zone | Landmarks | Gameplay |
| --- | --- | --- |
| **Porch & cottage** | bench, cake table, cloche, wreath, bunting, Belma's doghouse, mailbox | Frank, lasagna, Eric, finale |
| **Garden** | three crop beds, birdbath, wheelbarrow, sunflowers, flagstone | Garfield's sunspot, Pheoby's fence |
| **Meadow** | oak with a rope swing, tall grass, wildflowers, mushrooms, log | Charles & Max, Ella, butterflies |
| **Barn** | red barn, hayloft, hay bales, straw, weathervane | feather wand, chicken yard |
| **Paddock & coop** | henhouse, ramp, feeder, nest boxes, open gate | the nine-hen herding puzzle |
| **Pond** | 500px pond, lily pads, reeds, rocks, frog, willow shade | Pree Pree's hiding place |

**Time of day** is a soft clock: 5:12 PM at the start, climbing about a game
minute every 3.4 seconds. Warm afternoon light slowly turns to gold and then
dusk-blue, with window glow and fireflies. It is atmosphere and a gentle nudge,
never a fail timer.

**Wayfinding:** an edge marker — chevron, name, and a distance that only appears
past 100 m — points to the nearest unfinished objective, and exists only while
that target is off screen; nothing sits in the middle of the playfield. Wild cats
get a dashed gold ring; the coop gate glows; light bubbles above each cat hint at
what it wants; Eric repeats gentle directions.

---

## 5. Game design

### Core loop
1. Read the compass / follow a hint.
2. Walk to a cat or the barnyard.
3. Solve that character's small social puzzle with DO or CALL.
4. Watch them join the parade (heart burst, chime, haptic).
5. Repeat; then herd the hens; then get to the cake.

### Verbs
- **Move** — analog, 8-directional, acceleration-based.
- **DO** — contextual: take, pet, feed, lure, talk, shoo, wave.
- **CALL** — "pspsps" ring for cats; in the barnyard, sends Belma to herd.
- **Tap** — advance dialogue, blow out candles, replay.

### The cat puzzles (teach → test → twist)
1. **Garfield:** fetch lasagna → feed. Teaches items.
2. **Frank:** three pets. Teaches repeated interaction.
3. **Charles & Max:** position both inside the call ring. Teaches the CALL tool.
4. **Ella:** approach at low speed. Teaches analog movement (no extra button).
5. **Pree Pree:** stand still inside the reeds for 1.5s. Inverts the "approach"
   instinct.
6. **Pheoby:** find the wand, then call. Teaches item + tool combination.

Each has a one-line hint bubble, a toast when first approached, and a fallback
line if you press DO without the right tool.

### Herding
Nine hens share a flocking brain: cohesion, separation, flee-from-Kari and
flee-from-Belma, plus a gentle "gate gravity" while Belma is working. The coop
gate is a real gap in a solid fence, so the flock slides along the fence into it.
Belma is the pressure valve: with a 6-second cooldown, she runs behind the flock
and pushes it home. It is impossible to lose a hen permanently — they only
wander, and never more than a few hundred units from the yard.

### Rules (final)
1. The goal is to gather **7 cats** and **9 cooped hens**, then reach the cake.
2. Cats join by being understood, not caught. Each has one specific trigger.
3. Loose hens never leave the barnyard area; steers them through the west gate.
4. CALL sends Belma only when loose hens are nearby; otherwise it calls cats.
5. No health, no damage, no losing. The clock is flavour, not a deadline.
6. The finale is available only when all 16 animals are gathered.
7. Blowing is a **breath**: hold to fill, let go to spend. A longer breath takes
   more candles, they go out one at a time, and the wish is a single tap on one
   of three cards. Missing any of it simply waits for you.
8. A round is scored by completion time; the best time is stored locally.
9. Pausing (**Esc**, with the same card on the ribbon) freezes the simulation;
   audio can be muted from the ribbon card or with M.

### Pacing
| Minute | Beat |
| --- | --- |
| 0:00 | Intro on the porch: Eric, Belma, the problem |
| 0:30 | First cat (Garfield or Frank) within sight of the porch |
| 2:00 | Meadow opens: the brothers and Ella |
| 3:30 | Wand found; Pheoby; the pond reeds |
| 5:00 | Barnyard: Belma's herding turn |
| 7:00 | Last cat; "everyone's here" fanfare; cake appears |
| 8:00 | Finale: the breath, 41 candles, the wish card, fireworks, photo |

### Feedback & juice
- Every join: chime arpeggio, hearts, floating name, 12 ms haptic, and a
  discovery card that flips in while the world freezes for 60 ms and the camera
  gives a 1.6% punch that eases straight back. One card at a time, so nine hens
  going home in a row never queue up a slideshow.
- Every hen: cluck, feathers, dust, "Dixie is home!" and a milestone toast.
- Max 3 concurrent systems (movement, hint toast, compass); no modal spam.
- The finale answers every gesture: the breath ring fills while the finger
  holds, the numeral pops once per candle, each candle smokes where it stood,
  and the last puff gets the fireworks before the wish is even offered.
- The camera eases at 5.2/s, with a small shake on barks and fireworks.

---

## 6. Movement & animation

All characters are procedural canvas vectors — no sprite sheets.

- **Kari:** velocity-driven, 214 u/s; step cadence tied to distance; 13 u
  collision radius; walk cycle swings legs ±7°, arms counter-swing, body bobs
  1.8 px, hair lags with a sine; blinks every 2–5 s; 4-direction rig with a
  dedicated profile head.
- **Cats:** position-follow a breadcrumb trail 3 points behind the cat ahead,
  with a lateral fan so the parade doesn't stack. Slow cats (Garfield, Frank)
  run at 58–62% speed and get a catch-up boost past 420 u. Wild cats use tiny
  wander targets; Ella's flee is a 190 u/s bolt; the brothers scatter inside
  74 u.
- **Hens:** wander at 30 u/s, flee at 126 u/s, accelerate into turns, bob and
  peck, flap while fleeing, lay dust puffs.
- **Belma:** spring-follow at 44–66 u away; herd mode at 252 u/s with ears back
  and a bark every few seconds.
- **Environment:** pond shimmer, chimney smoke, falling leaves, 5 butterflies,
  dusk fireflies, drifting cloud shadows, grain overlay.
- **Camera:** follows with exponential smoothing and clamps to world bounds;
  zooms from `max(h/720, w/1000)` so phones and desktops frame similarly.
- **Finale:** a dedicated screen-space tableau (not the live world) so the party
  is always composed correctly on any aspect ratio.

---

## 7. Visual direction

**Palette** — autumn homestead: sage and olive grass, terracotta roof and barn,
butter-yellow coop, cream and parchment, dusty rose, antique gold, dusk violet.
Characters use one saturated accent each (Kari rust, Eric olive, Belma berry).

**Type** — *Fraunces* for the wordmark and hand-painted signs; *Nunito* for UI,
dialogue and numbers. Both self-hosted (OFL) so the game looks identical offline
on Android and desktop.

**Rules**
- Soft outlines (`rgba(58,38,28,0.55)`) at 1–1.5 px, never pure black.
- Highlights come from the top-left; shadows are warm, not gray.
- Rounded silhouettes, oversized heads on animals, readable at 60 px.
- Text always sits on a translucent panel or gets a dark stroke for contrast.
- Every screen has a warm light source: sun, window, candle, fireworks.

**UI — the Quiet Ribbon.** One element at the top of the playfield: sixteen
progress pips (cat marks, a separator, hen marks — each filling from a bead into
a beeswax bar), the goal as one sentence, and the clock in Fraunces numerals. A
notification borrows the ribbon's second row instead of stacking a panel under
it, and the queue holds at most two, so a milestone can never swallow a cat's
hint. Tapping the ribbon opens **the album**. Under the thumb there is one
contextual verb button that appears only when there is something to do, a
secondary CALL button that appears only when it can act (its cooldown arc drawn
inside the ring), and a stick that fades in under the finger and out when it
lifts. HUD text has a 17 px floor and one scale factor, so a phone and a tablet
agree on the layout.

**UI — the album.** The ribbon's card grew into the collection: one parchment
spread with a page for the crew and a page for the flock, the counts in the
header, the wish she made printed under them, what Kari is carrying, and *How to
play* / *Sound* in the footer. Each
row is a card — a drawn portrait, the name and breed, and, once it is earned,
the character's own line of writing — and every row carries a badge saying how
well you know them: nothing to begin with, `met` once you have been close, and
`found` once they are gathered, which is what unlocks the line. Two ways out: a
tap outside the spread, or Escape. Rows are measured before they are drawn, so
the seven cats fit a phone in one page.

The same paper, type scale and chip are the frame's own furniture now: the title
screen stacks wordmark, subtitle, date and its *Tap to begin* chip from measured
heights (a short window tightens the wordmark first, so the words can never
reach the cast), and the end card is an album page — eyebrow, wordmark, four
measured lines — with the crew spread under it when there is room for it and one
*Play again* chip in the corner. Both use the same 17 px floor as the playfield.

**UI — the finale.** One numeral, in Fraunces, in a panel that matches the
ribbon: the candles remaining, a flame beside it, ticking down a candle at a
time and popping a shade lighter on each. No fraction, no pill of uppercase.
Under the thumb, the blow button carries its own breath ring and a label that
says which half of the gesture you are in ("Blow", then "Breathing"). When the
cake goes dark, the button's place on the floor is taken by the three wish
cards: measured from their own lines, each with a drawn mark, tap-sized even in
the tier that drops the mark. They ignore taps while they are landing, because
the thumb that just finished the last puff is sitting exactly where they arrive.

Palette: cream on cocoa glass, gold accents, rust primary, sage secondary.

---

## 8. Audio

A tiny WebAudio synth, no files:

- **The score is five stems** on their own faders. 8-bar 3/4 waltz at ~83 BPM
  (0.72 s per beat), Cmaj7–Am7–Fmaj7–G, upright bass on beat one, brushed shaker
  on three, feedback delay for air. Pad and shaker from the first tap; the
  music-box melody arrives with the first find; a counter-melody an octave down
  enters past half the round; a drone opens under the finale. Every change is a
  1.2 s ramp, never a switch — the tune is the same tune, the arrangement just
  fills in.
- **Ambience bed**, always under the world: the noise buffer looped and
  low-passed at 380 Hz for wind (0.018–0.048 gain, moved by the same gusts the
  signs swing in), birdsong every 6–14 s panned off centre and thinning as the
  light goes, pond frogs once dusk passes and Kari is near the water, and the
  flock muttering behind the gate, panned toward the coop and louder the closer
  she gets. Ambience bypasses the ducking stage, so a line never silences the
  farm.
- **Ducking:** the score steps back 6 dB under a line of dialogue, a discovery
  motif or a fanfare, and releases over 250 ms; a second call extends the hold
  instead of stacking on it.
- **The reprise:** the end card stops the loop, lets the delay tail ring out,
  then plays the melody alone at 0.92 s per beat — the same tune, changed
  meaning. "One more year" brings the waltz back at the top of its phrase.
- **SFX:** meow (two-stage glide + vibrato), purr, feather flap, bark, pspsps
  whistle, shoo, pickup bell, join arpeggio, coop chime, a breath intake and a
  candle puff, a wooden tick under the count, firework crackle, fanfare.
- **Variance:** a cluck is one of three shapes — three falling notes, a bock-bock
  question and answer, or a rising gawk — with up to ±40 cents of pitch drift,
  so the ninth bird home never sounds like the first. Footsteps alternate a hard
  sole and a soft one and arrive a hair behind the dust the walk kicks up.
- **Mix:** master 0.55; music 0.30, SFX 0.85 and ambience 0.6 as composed. The
  settings sheet puts a fader on each of those three buses — 100% is the mix as
  designed, and each fader scales its bus (`foc_music`, `foc_sfx`, `foc_amb`).
  Mute stays the master switch above them (`foc_muted`). Haptics are gated twice:
  once by the browser having `navigator.vibrate` at all (the switch only exists
  where it does) and once by the setting (`foc_haptics`).
- **Motifs:** sixteen five-note discovery melodies over C major pentatonic, one
  per character, so a find has a name before you have read it.

---

## 9. Onboarding & UX

- Title card states the date, the place and the promise; one tap starts.
- Five-line intro establishes the goal, the cast, and Belma's guilt.
- First hint fires within 240 u of any wild cat; the compass always points at
  the nearest unfinished thing.
- Help — reached from the album's footer, or Esc — lists all seven cat quirks
  and the hen rule in one card; Settings, beside it, holds the three faders and
  the two switches.
- The album is the tutorial's long tail: a wild cat you have only met already
  has a card in it, which is what makes the last two worth finding.
- No fail state, no timer pressure; the clock only changes the light, and at
  6:00 PM the porch lanterns come on.
- Everything is reachable with one thumb; the left 58% is the stick zone and the
  right side holds the two buttons, which appear only when they can act.

---

## 10. Technical notes

- **Engine:** Canvas 2D, ~3.5k lines of TypeScript, fixed max-dt step, one
  render pass. No game framework.
- **World:** painted to a 1.6× offscreen canvas at boot, then blitted; dynamic
  overlays (water, smoke, leaves, particles) run per frame.
- **Collision:** circle-vs-AABB push-out plus an ellipse pond; the same routine
  serves Kari, cats, hens and Belma.
- **Followers:** a breadcrumb trail of Kari's positions; each cat claims a slot.
- **Persistence:** the best round time, the wish she made, the three faders and
  the two preferences (`foc_best`, `foc_wish`, `foc_music`, `foc_sfx`, `foc_amb`,
  `foc_motion`, `foc_haptics`).
- **PWA:** manifest, maskable icons, service worker that asks the network first
  for the page and serves the cache after 2.5 s without a response or on
  failure, with cache-first content-hashed assets — a new publish lands on the
  next launch, a stalled connection still starts the app, and the installed app
  opens offline; fullscreen, no zoom, no scroll, haptics where supported.
- **Build:** Vite + TypeScript strict; `npm run build`.

---

## 11. Accessibility

- Colour is never the only signal: icons + labels + shapes.
- Text has a 17 px floor with high-contrast strokes; UI scales with the viewport.
- Mute is one tap and remembered; haptics are optional and short.
- Controls support one-handed touch, keyboard, and any screen orientation.
- A real pause — the small button beside the ribbon, `Esc`/`P`, and automatically
  when the tab is hidden — suspends the audio context and returns from `update`
  before the clock, characters, particles and finale timers advance. The card
  carries Resume, Settings and How to play, so the pause is not a dead end.
- The canvas is not the only interface: a DOM mirror of the primary controls
  (real buttons, clipped until focused and revealed at the bottom on Tab), a
  polite live region for ribbon news, dialogue and pause announcements, and
  native faders/checkboxes for the same three buses and two preferences. The
  full keyboard set is WASD/arrows, Space/E/Enter, C/Q, Esc/P, H/? and M.
- Animations are gentle; the only rapid flashing is fireworks, confined to the
  celebration screen, and reduced motion keeps even those still.

---

## 12. What could come next

- A guest page for the album: Maya, Len, Pip the frog, and the bluebirds.
- A second day (Thanksgiving?) with new animal behaviours.
- Herding combos: two dogs, one flock.
- A "story mode" narration toggle for reading aloud to kids.
- Optional real APK via Capacitor/Bubblewrap for Play Store distribution.
