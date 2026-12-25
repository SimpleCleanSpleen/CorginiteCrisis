# Story and biome roadmap (after level 10)

The big story, and what each part of the game may give away: `story-plan.md`.

Planned order. Items 1 and 2 are built (level 11), and so is level 12 ("Stop
the Presses", below); the rest are design notes and assets so far.

**Level 12, Stop the Presses** (built, `galaxyplay.js`): while the team crosses
the bridge, Super Corg defends Corgi Lane on the roof of The Weekly Galaxy.
Lizards climb the tower face (or walk in along the lower roof first), drones home
in on her, and carrier drones drop lizards beside her. Super Corg has no special
move in levels 1-11; here he unlocks grab-and-throw (SHIFT: hold to grab, aim,
let go to throw). Tennis balls from Lane's pile ricochet between enemies for
combos; she restocks the pile from a crate. She has 3 hearts:
anything that reaches her gets one hit in, then she butt-bumps it off the tower.
The view runs from her roof down to the street at the tower's foot. One big
wave, then KING KOMODZILLA, a giant lizard who climbs and rides drones up himself,
covered live by the Weekly Galaxy News chopper (Chief Furry White and cub
photographer Timmy Olsnout, `buildNewsChopper()` in vehicles3d.js), which turns
up halfway through the wave, rescues Lane at the boss's half health (phase 2:
he throws lizards and drones at Super Corg), and comes alongside for the
ending. Checkpoint at the boss. Afterwards
(cutscene K) Super Corg flies across the river to the team where the road runs
into the desert. Story order: level 11, then a codec scene from the tower, then Super Corg's
grab-and-throw drills (11.5, `startThrowTraining()`), then
level 12, then the ending, then the credits.

1. **Squiggly Quagmire joins** (built): Bella's bestie from the shelter, introduced
   in the scene after level 10 (see `bridge-mission.md`).
2. **River bridge** (built, level 11 "Bridge Out"): the edge of the city. Super Corg is away saving Corgi Lane
   at The Weekly Galaxy, so you pick any dog but him (he'd just fly over the
   gaps). Broken bridge gaps,
   with the ferret or drone hopping to cross. Assets: `bridge3d.js`.
   A cruise liner and a container ship sail past on the river behind it
   (`buildCruiseShip()`, `buildContainerShip()` in `vehicles3d.js`; preview
   `solo=cruise`, `solo=container`, or both in `solo=bridge`).
3. **Desert** (built: level 13 "Pyramid Scheme" and level 14, the Sphynx boss Cleocatra, any
   of the four dogs; `DesertRun` in `desert3d.js`, `cats.js`, `sphynx.js`): ancient-Egypt style. Pyramids, the Sphinx, obelisks, palms,
   temple ruins and dunes. The lizards dress as Egyptians: pharaoh, priest,
   guard, scribe and porter. The background is 16 Meshy
   models (`MESHY_DESERT` in `meshy.js`): pyramids, cliff temple, cat temple, town, bazaar.
   Assets: `desert3d.js` and `buildWalker(i, skin,
   'egypt')` in `models.js`. The pyramids have chunky outlined block courses,
   and `buildGiza()` groups the three Giza pyramids on one mound (the big one
   keeps its broken casing cap); preview `solo=giza`.
   Preview: `?viewer=1&solo=desert` (also `solo=egypt`, `sphinx`, `temple`,
   `pyramid`).
   Out here the moped lizards ride **chariots** (a plumed horse, a red-and-gold
   chariot with a bundle of mail scrolls) and **camels** (striped saddle
   blankets, saddlebags full of mail). `buildChariot(i, skin)` and
   `buildCamelRider(i, skin)` in `models.js`. Preview: `solo=chariot`,
   `solo=camel`.
   **Egypt levels** (built, levels 13 to 18): six levels in all, two of them boss
   fights: 13 Pyramid Scheme, 14 Cleocatra, 15 Under Wraps (night: mummies, lanterns, javelins),
   16 Snakes on a Lane (holes and snakes), 17 Dead Letter Night (all of it, without Squiggly), 18 Snap
   Decision (Sobek Snaps, god of the river: Jeremy's pick, drawn on two legs). Which enemies are in
   which level is all in `config.js`. The notes they were made from: Every one keeps the same desert setting and background; the scenery next changes
   at the cave, then hell. What tells them apart is the time of day (night levels for sure),
   the mix of enemies and the hazards.
   - Fliers instead of drones: falcons, an ibis, scarabs (built).
   - **Mummy lizard**: shoots out his bandages, grabs another enemy and flings it at you.
     He spins around first, as the warning.
   - **Snake holes**: holes in the road that snakes jump out of, and that you can fall into.
     Squiggly can stretch across them to save you. Not in the first Egypt level: a later one
     introduces them.
   - Maybe a **giant snake boss** (an idea to keep, not to build yet).
   - Turned down: jackal-headed couriers (the villains stay reptiles, plus the cats, because
     cats versus dogs), a scarab boss.
   - Pictures for these: `gemini-egypt-refs-2.md`.
   - Models made from them, in `public/assets/models/`:
     `mummytall` and `mummyround` (rigged; clips `walk`, `cast`, `fling`), `cobra`, `viper`, `asp`,
     `snakehole`. The viper and the asp are straight, for the game to bend; the cobra rears up
     and its tail curls round behind, to be kept down in the hole.
4. **Cave**: the end of the desert leads into a cave with a dark blue and purple
   upside-down city. Boss: a crystal boss. Assets in `underworld3d.js`:
   - city buildings hanging roof-down from the cave roof, with neon windows,
     upside-down water towers, blinking antennas and neon signs
   - glowing crystal clusters, stalactites, stalagmites, a vein-lit rock floor
     and floating motes
   - the crystal boss: a faceted violet crystal lizard with a pulsing pink heart,
     shard claws, a crystal crown and orbiting crystals. Poses: idle, attack, hurt.
   Preview: `?viewer=1&solo=cave`, `solo=crystalboss`.
   Music: the crystal boss fight uses Luna's "Spelunking"
   (`public/assets/Spelunking.m4a`, 84 s; in the credits, not wired up yet).
5. **Descent into hell**: through the cave and down. Lizards in dark hooded
   robes, glowing pentagrams on the ground. Assets in `underworld3d.js`:
   - a basalt road with glowing cracks, a cliff edge over a lava lake, and rock
     spires
   - obsidian pillars with burning braziers, glowing pentagram ritual circles
     ringed with candles, and rising embers
   - a burning ziggurat on the horizon: the final boss's temple
   - hooded lizards via `buildWalker(i, skin, 'hooded')`: leader (horned hood,
     staff with a burning orb), candle bearer, grimoire, censer and chanter.
     The face is lost in the shadow of the hood: only the snout tip and fangs
     poke out, with two glowing red eyes in the dark that slowly blink
   - **pentagram circles are hazards** (decided): stepping on one costs 1 heart
     and summons hooded lizards on either side of you
   Preview: `?viewer=1&solo=hell`, `solo=hooded`.
6. **Final boss (hell)**: the Anunnaki, now **Luna's design** (decided
   2026-12-19; we'll revisit it when hell gets built). `buildAnunnaki()` is her
   drawing minus the hat, plus horns: a bone-pale reptile skull in profile with
   sunken red eyes, curling black ram horns and her bony crest; a tapered body
   with a V collar and a great eye in the chest; black scythe-claw arms edged
   with spines and cracked with embers; and no legs, just a spiked mass of
   shadow full of blinking eyes. He hovers. Poses: idle, attack, roar. Preview
   `?viewer=1&solo=anunnaki`. Music for hell: Luna's "Limbo".
   The first design is kept as `buildAnunnakiClassic()` (`solo=anunnakiclassic`):
   a Satan-like figure who turns out to be an Anunnaki god: a
   reptilian alien. `buildAnunnaki()` has crimson scales, devil horns, the tiered
   horned crown of the Mesopotamian gods, a braided beard, raised feathered
   wings, a glowing third eye and an arrow-tipped tail. He carries the "pine cone
   and bucket" from the ancient carvings. Poses: idle (hovering), cast (arms up,
   a pentagram halo burning behind him) and roar.
   Preview: `?viewer=1&solo=anunnaki`.

## Story buildings and extras
- **The Weekly Galaxy**: Corgi Lane's newspaper, an art-deco tower with a
  ringed planet on top wrapped in a banner. `buildWeeklyGalaxy()` in
  `buildings3d.js`; preview `solo=galaxy`. It appears in the cutscene after
  level 10, not in the scrolling skyline.
- **Banner plane**: a biplane flown by a dog in a leather cap and goggles,
  towing a banner; only the propeller animates. `buildBannerPlane(line)` in
  `vehicles3d.js`, `userData.setLine(text)` to change the words. Lines so far
  (`BANNER_LINES`): SEND MORE SNACKS, SPLOOT RESPONSIBLY, LIZARD PEOPLE ARE
  NOT REAL, MARRY ME, CORGI LANE?, DRONES ARE NOT BIRDS, HONK IF YOU LIKE MAIL.
  It flies over every level now, every 20–30 s, with a random line each pass
  (`pickBannerLine()` skips the last three shown). Preview `solo=plane` (add
  `&line=YOUR TEXT` to try one).
- **Corgi Lane**: `buildCorgi({ lane: true })`, the corgi minus cape and mask,
  with a black wig and lipstick; preview `solo=lane`.

## Boss idea, level not chosen: the lizard tower
The lizards stack and hold onto each other like gymnasts to form one giant
body that walks at you. You knock the outer lizards off to break it apart and
expose the big lizard in the middle, then jump on his head to do damage.

## Approved looks
- Luna approved the upside-down cave city and the crystal boss (a crystal
  lizard) as they are.

## Still open
- The upside-down city: scenery only, or gameplay where the dogs run on the
  ceiling for parts of the level.

## Music
Each dog gets a day-mission song by Luna. Night missions keep "Reptiles". The cave's
crystal boss fight gets "Spelunking". Short
per-character riffs play during dialogue. See `bridge-mission.md`.

New from Luna (2026-12-19), all in the credits:
- "Level Complete": the results card after a win, carrying on into the cutscene ("bees into cutscenes").
- "Limbo": for somewhere in hell.
- "Gardens of Forever": the desert (level 13).
- "Mischievous": the Sphynx boss (level 14).
- "Old Memories": was level 15, which now plays the hero's own theme (Luna, 2026-12-24); free for another level. "He's Right Behind Me, Isn't He?": level 17. "Dog Powerrrr": Sobek Snaps (level 18).

## Overworld map
PLAY (the only way in now; the old level list is dev-only) opens the story map
(`overworld.js`), with the main menu theme ("Hope Is Somewhere"). New levels need a stop: add it to `NODES` in story order, a path to `EDGES`
(with corners if it has to go round something), and an entry in `mapInfo()` in
game.js. The paths form a tree: the Weekly Galaxy is a spur off the bridgehead.
On the map: Squiggly rides on Bella's back; Bella sits caged between 3 and her
drills until level 3 frees her; between levels 10 and 12 Super Corg is at the
tower on his own while the team crosses the bridge (after 11 they wait at its
far end), and once 12 is beaten he flies over to them on the desert side.
Forks: right keeps to the main path, up / down takes a side branch (mark it in
`BRANCHES`). The cave mouth leads down to two more maps (`undermaps.js`): the
crystal cave (19, 20 and the crystal boss, 21), then hell (22 to 27). Their stops
are in `CAVE_NODES` and `HELL_NODES`, grey until `LEVELS` has their number. The bonus island (`ISLE`) has a cave, a lighthouse and a grey stop that
isn't joined to the paths yet (an easter-egg way up to hell, a bonus mission).
Still scenery goes in `this.statics` and is merged by `bake()`; anything that
animates or changes visibility must stay out of it (`opts.live` /
`userData.keep`).

## Characters
- Super Corg: a boy-scout, Superman-type hero.
- Corgi Lane: works at The Weekly Galaxy and gets targeted by the drone swarm.
- Squiggly Quagmire: the ferret assist. No personality and no words: his lines
  are squiggles and chitters, and everyone understands him anyway.
