# River bridge mission (level 11, "Bridge Out")

Built and playable as **level 11**. The gameplay lives in
`public/js/bridgeplay.js`, the assets in `public/js/bridge3d.js`. Dev views:
`?viewer=1&solo=bridge` (preview), `?play=11` (the level), `?pick=1` (the dog
picker), `?cut=I` (the level 10 → 11 cutscene).

## As built
- **Story flow:** level 10, then the codec scene, then action scene F (a drone swarm
  corners Corgi Lane on The Weekly Galaxy, and Super Corg flies up to save her).
  After that, Bella introduces her shelter bestie Squiggly, then the dog picker,
  then level 11. After level 11 a short codec scene plays (Corgi Lane is safe),
  then the credits.
- **Corgi Lane:** `buildCorgi({ lane: true })`. The corgi without cape or mask,
  plus a black bouffant wig, lashes, red lipstick, a pearl collar and a pink bow.
- **Dog picker:** Bella, Hercules or Allie; Super Corg is greyed out ("Busy
  rescuing Corgi Lane!"). The choice is remembered. Levels with `pick: true` in
  `LEVELS` go through it.
- **Holes:**
  - 1500–1560 units wide (`GAP_W`): just about a perfect double jump, and the far side is only
    in sight on a wide screen once the near one is about to go.
  - The road curls up at both edges (`LIP` in `bridge3d.js`). Bikes take the far lip as a ramp
    and jump at the dog, but only once that lip is on the screen (`bikeRamps()` in `game.js`).
  - Holes are random, at most 2 per 15 s of deck and at least 1300 units apart.
    There are none during the walk-in.
- **Stepping-stone drones:**
  - Every hole has a staircase of three or four (`STAIRS` in `game.js`): up, down, over
    the top, up and down, or longer jumps. They're the way across; Squiggly is the fallback.
  - They keep pace with the deck, never hurt, and can't be bitten.
- **Falling in:** the dog drops for a second, loses a heart, then drops back onto
  the deck past the hole and blinks for 2 s.
- **Squiggly:**
  - Called with E or /, LB / L1, or a tap on his portrait (under the hearts).
  - He stretches across the hole the dog is over or the next one on screen. If
    there's none, he chitters and the cooldown isn't spent.
  - The 45 s cooldown starts when he's called. He lets go once the dog is well
    past.
  - He can span any width the level makes.
- **Banner plane:** flies over every level (city and bridge) every 20–30 s, with
  a random line each pass, never one of the last three.
- **Goal: cross the bridge.** About 90 s of deck. The HUD shows "BRIDGE 47%",
  with no timer and no mail (bones still drop).
- **Lizards, even by day** (up to 6 at a time; no Night Watch lanterns):
  - A lone lizard that reaches a hole hops it about 70% of the time, and drops
    in otherwise.
  - A tower that reaches a hole loses its bottom lizards into the river, but
    the top one leaps for the far side.
  - Lizards that land in a hole fall too.
- **Bikes** ride the deck and bunny-hop every hole. There are no trucks or
  walkers.

## Assets

| Piece | Function | Notes |
|---|---|---|
| Bridge span | `buildBridgeSpan({ gap, seed })` | 800 units long; spans butt end to end and tile forever. A green steel camelback truss runs along the back, with a footway, railing and lamp. Steel girders and a pier sit under the deck. |
| Broken span | `buildBridgeSpan({ gap: [x0, x1] })` | The deck is missing between x0 and x1 (span-local). The break has jagged concrete, rebar, a hanging slab, a snapped and drooping truss chord, torn girders, cones and a barricade. `userData.gap` gives the hole back for gameplay. |
| River | `buildRiver()` | Rippling water out to the horizon, a far bank with a little town and lighthouse, sailboats, a tug and buoys. `userData.update(dt, scroll)` scrolls it. |
| Squiggly Quagmire (the ferret) | `buildFerret()` | A sable ferret in a red bandana. Poses: `idle`, `run`, `stretch`. In `stretch` the origin is the near edge of the gap, he reaches `userData.span` units, and his back is `FERRET.backTop` (19) above the deck. |
| Assist HUD | `makeAssistHUD(faceURL, key)` | A round portrait in the corner. A ring fills during cooldown; when he's ready the ring glows gold and the key hint lights up. |
| Portrait | `ferretPortrait(renderer)` | Renders his face from the 3D model, for the HUD and for codec dialogue. |

Camera: the preview frames the scene 70 units lower than the street levels, so
more of the deck and the holes show. The mission should do the same.

## Gameplay logic

### Gaps
- A gap is an obstacle-like entity of `type: 'gap'` with `x0`/`x1` in play-field
  px. It scrolls at the deck's speed, which must match the bridge tiles exactly.
  The span that owns it updates its `x` each frame.
- Ground height: where the hero is "on the ground" becomes a function,
  `groundAt(x)`. Over a gap there's no ground unless the ferret is spanning it,
  in which case the ground is `deck + FERRET.backTop`. Trucks already work this
  way through `truckSurface()`, so the hero code has the hook.
- Falling in (decided): a splash, lose a heart, then respawn on the **far** side
  of the gap they fell in, with temporary invincibility (the usual blink).
- Enemies avoid gaps: walkers and bikers turn around or don't spawn over them.
  A lizard that walks off a gap just falls in, which is funny.
- Spawning: a gap every 2–4 spans at first, wider later (200 → 450 units).
  Each gap that's too wide to jump gets at least one low drone over or near it.

### Getting across without the ferret: drone hopping
- For this mission, every dog can stand on a drone's top, like a moving
  platform. Herc, Bella and Allie can't ride drones today; only the corgi can.
- Drones over gaps fly lower and slower so a double-jump chain works.
- Bella's and Herc's double jump alone should clear the narrowest gaps but not
  the wide ones, so the ferret or a drone is needed.

### The ferret assist: Squiggly Quagmire
- Every dog has him, all game, once he's introduced. He rides on the dog's back
  (already in the preview).
- New button (decided): keyboard **E** (Shift stays the dog's own power), gamepad
  **left bumper / L1**, and on touch screens tap the portrait itself. Arrow-key
  players get a second key near the arrows (suggested: **/**).
- Pressing it when ready: if a gap starts within about 450 units ahead, he dashes
  to the near edge and stretches across. If no gap is in reach, he chitters and
  stays put. The press is not used up, so the cooldown isn't wasted.
- He holds the bridge until the dog is safely past (or about 6 s), then runs back.
- He's invulnerable: enemies pass over or through him. Only the dog can use him
  as ground.
- Cooldown: **15 s**, starting when he lets go. The HUD ring fills and the portrait
  turns from grey to full colour.
- Gaps wider than his reach (about 520 units) can't be bridged, so those need
  drones.

### Story beats needed
1. **Ferret intro**: a level (or a cutscene plus a short drill) before the bridge,
   where the dogs meet Squiggly Quagmire and he joins.
   He has no real personality and never says actual words, like Kenny or Groot.
   His dialogue box shows squiggles and chitter noises, never text, but every
   other character answers as if he'd said something perfectly clear.
2. **Super Corg busy** (decided): a swarm of drones goes after Corgi Lane on the
   roof of a new building, **The Weekly Galaxy**, and Super Corg flies off to save
   her. He's a boy-scout hero type, so dropping everything to protect someone
   fits him. The Weekly Galaxy needs a building model (and maybe a landmark spot
   in the city before the bridge).
3. **Dog select** (decided): any dog except Super Corg on bridge levels, because
   he could just fly over the gaps. A small picker before the level, with
   Corgi's card greyed out and a reason line. After the bridge, some levels may
   let you pick Corgi again; probably everything but the bridge, still to be
   decided.

### Squiggly's sounds
Placeholder squeaks for now: `sfx.squiggly(mood)` in `sfx.js` makes ferret
"dooks" (quick high chirps). Moods: `go` (dashing off), `stretch` (straining
across a gap), `happy` (back on the dog), `ready` (assist recharged), `chat`
(random chatter for his dialogue lines). The bridge preview plays them, and
tapping his portrait makes him chatter. Luna may record real ones to
replace them.

## Music plan
- Each dog gets their own song by Luna for their day missions. Night missions
  keep "Reptiles"; the boss keeps "Bring On the Mailmen".
- `music.js` already loops m4a files gaplessly on their exact musical length.
  Adding tracks is one entry per song. The per-level track choice moves from
  "level → song" to "day mission → current dog's song".
- Dialogue riffs: each dog gets a short riff (2–4 s) that plays when they first
  speak in a codec cutscene. Meanwhile the background music ducks to about 30%
  and comes back after.
- Best format from Luna: m4a/AAC (or WAV and we convert), 44.1 kHz. Each loop
  should be an exact number of bars. Riffs should be separate short files that
  end cleanly, all mixed to about the same loudness as the current songs.

## Open questions
- Which level number the bridge is.
