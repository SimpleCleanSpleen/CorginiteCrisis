# River bridge mission: design notes (not built yet)

The assets exist in `public/js/bridge3d.js`. To see them in motion, open the dev
preview: `?viewer=1&solo=bridge` (bridge, river, gaps and the ferret bridging
them) or `?viewer=1&solo=ferret` (ferret close-up: idle, run, stretch).
None of it is reachable from the game's menus yet.

## Assets

| Piece | Function | Notes |
|---|---|---|
| Bridge span | `buildBridgeSpan({ gap, seed })` | 800 units long; spans butt end to end and tile forever. A green steel camelback truss runs along the back, with a footway, railing and lamp. Steel girders and a pier sit under the deck. |
| Broken span | `buildBridgeSpan({ gap: [x0, x1] })` | The deck is missing between x0 and x1 (span-local). The break has jagged concrete, rebar, a hanging slab, a snapped and drooping truss chord, torn girders, cones and a barricade. `userData.gap` gives the hole back for gameplay. |
| River | `buildRiver()` | Rippling water out to the horizon, a far bank with a little town and lighthouse, sailboats, a tug and buoys. `userData.update(dt, scroll)` scrolls it. |
| Ferret | `buildFerret()` | A sable ferret in a red bandana. Poses: `idle`, `run`, `stretch`. In `stretch` the origin is the near edge of the gap, he reaches `userData.span` units, and his back is `FERRET.backTop` (19) above the deck. |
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
- Falling in: the hero drops below the deck. Suggestion: a splash, lose a heart,
  then respawn on the near edge with the usual ghost blink. Instant death would
  feel harsh.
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

### The ferret assist
- Every dog has him, all game, once he's introduced. He rides on the dog's back
  (already in the preview).
- New button: keyboard **E** (Shift stays the dog's own power), gamepad
  **left bumper / L1**, and on touch screens tap the portrait itself.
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
   where the dogs meet him and he joins. Needs a name and personality.
2. **Super Corg busy**: a cutscene before the bridge explaining why the flying dog
   isn't there, since flying would trivialise the gaps.
3. **Dog select**: Bella, Herc or Allie. A small picker before the level.
   Corgi's card is greyed out with a reason line.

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
- The ferret's name and personality? Is the red bandana right?
- Is the assist button OK (E / L1 / tap the portrait)?
- What happens on a fall: lose a heart and respawn, or restart the level?
- Which level number the bridge is, and what keeps Super Corg busy.
