# Corginite Crisis

A 2.5D game about dogs fighting reptilian postmen, built with Three.js.

**Play it:** https://corginitecrisis.quest

**Classic 2D version:** https://corginitecrisis.quest/classic/. Its original code is kept on the `classic-2d` branch and the `v1-2d` tag.

## What's in it
- **3D cast with animations, all built in code:** Super Corg (walk, stand, jump, dive, dash and bite poses, with a flowing cape), 5 drone variants plus the mail-bag drone and the drone carrying a carrier, 5 walking mail carriers (including the new bearded walker), 5 moped carriers (based on the new bike art), mail and bones.
- **Level 1:** collect 10 pieces of mail.
- **Level 2:** the night-time lizard ambush, where the goal is to survive for 75 seconds. Reptilian carriers stalk the corgi, turn around to find him, leap at him and stack into towers until they reach him. The only way to clear them is to bomb them with drones. Drones also track the corgi's height and fly faster.
- **Level 3:** mail trucks with ramps launch bikers at the player. It ends with Super Corg rescuing **Barky Bella**.
- **Level 4:** play as Barky Bella at dusk. She can't fly or dash, but she double jumps and SHIFT shoots speech bubbles ("Slay", "Yaaas", "Bork") that knock out enemies.
- **Lady Allie (levels 9 and 10, and any level with a dog picker):** SHIFT ghosts: nothing can touch her for 1.2 seconds. She comes back with a BOO! that knocks out every enemy close to her on both sides (press SHIFT again to do it early), then needs a 1.2 second breather. Vans, beams and trucks don't scare, and it sends Cleocatra's hairballs back at her.
- **Level 11, Bridge Out:** pick Bella, Hercules or Allie to cross the broken river bridge. The holes are wider than the screen, too wide for any double jump (every dog jumps like Lady Allie, and Hercules' lunges are counted in): ride the drone in the middle of a hole, or have Squiggly the ferret stretch across it (E / LB / L1, or tap his picture; then he naps for 45 seconds). Fall in and you lose a heart; if there's no solid deck on screen, Squiggly catches you.
- **11.5, Super Corg's Drills:** after level 11, on the roof of The Weekly Galaxy with Corgi Lane, Super Corg learns grab-and-throw (SHIFT): a tennis ball hanging to his left, one to his right, then one of Lane's tosses caught and thrown; then 3 enemies grabbed and thrown (at least one lizard and one drone). Practice enemies can't hurt him. Also in level select (BRIDGE tab), and `?train=throw`.
- **Level 12, Stop the Presses:** Super Corg defends Corgi Lane on the roof of The Weekly Galaxy (`public/js/galaxyplay.js`). Lizards climb the tower in three lanes (the middle face, or up a wing, across its roof and up the sides of the main tower), and drones come up the sides of the tower and home in on her; she has 3 hearts, and anything that reaches her gets one hit in before she butt-bumps it off. Super Corg loses his dash in this version and learns grab-and-throw here: hold SHIFT to grab a climber, a drone or one of Lane's tennis balls. He hovers on the spot while you aim with the arrows, then throws when you let go. Thrown balls can be grabbed again before they fall away. Lizards see a throw's first flight coming and hop to a safer lane (into the air past the wings they fall, unless they land on or grab a drone); ricochets surprise them. Lane tosses fresh balls up to either side of her for Super Corg to catch. The view scrolls with Super Corg all the way down the tower to the street at its foot, where new lizards walk in before they climb, and an alert points back up when Lane is in trouble off screen. The lizard lanes are the middle of the tower and the outer edges of the wings; the drone lanes run up near the edges of the screen. Tennis balls ricochet into the next enemy for DOUBLE / TRIPLE combos. One big wave of lizards and drones together (just "DEFEND!"), then "SOMETHING BIG IS COMING...": the boss KING KOMODZILLA, who dodges thrown things about as well as the lizards do and rides drones while more keep coming (a drone wears out and drops after 5 seconds under him, and he jumps off just before). Super Corg starts on Lane's roof. Once half the wave is beaten, the Weekly Galaxy News chopper flies in to cover the fight live, with speech bubbles: gruff editor Chief Furry White on the microphone and cub photographer Timmy Olsnout snapping pictures (both built on the same corgi as Super Corg and Lane). When KING KOMODZILLA is down to half health they drop a rope ladder and lift Lane out, and phase 2 begins: he hunts Super Corg, grabbing nearby lizards and drones and throwing them at him (grab one out of the air with SHIFT to throw it back). After the win the chopper comes alongside for a few words before Super Corg flies off to the pack. Bones appear every 20 seconds, top left and top right in turn. Reaching KING KOMODZILLA is a checkpoint (a retry starts there) and refills Super Corg's hearts. Tennis balls fall straight through Lane's roof. It ends with Super Corg flying across the river to rejoin the team at the edge of the desert (cutscene K).
- **Level 13, Pyramid Scheme:** the desert, with whichever of the four dogs you like. Collect scrolls and mail among Egyptian lizards, chariots, camels and desert cats (`public/js/cats.js`), which crouch, then leap at you (down from a drone, or up if you are flying or riding a drone within reach), bounce off drones and the edges of the screen, and jump again in mid-air.
- **Level 14, Queen of the Nile:** the boss Cleocatra, the Great Sphynx (`public/js/sphynx.js`). She pounces (a ring marks the spot, and a shockwave follows), sweeps her tail, coughs up hairballs, calls a cat to help, and charges at the end. Jump at her too soon and she rears up and swats you away. Sploot birds onto her or send her hairballs back until she's dizzy, then stomp her head or back.
- **Level 15, Under Wraps:** the Valley of the Tombs by night. Mummy lizards (`public/js/mummies.js`) spin round as a warning, shoot out a bandage, reel in whoever is near and fling them at you. Collect 12 scrolls and letters, and keep out of the lanterns.
- **Level 16, Snakes on a Lane:** a road full of holes (`holes.js`, `snakes.js`). Vipers spring out, asps loop from side to side and cobras rear up in the middle; two eyes in the dark give them away. Fall in and you lose a heart. Squiggly bridges them, as on the river bridge.
- **Level 17, Dead Letter Night:** hold the road for 90 seconds while Squiggly opens the last tomb: everything in the desert at once, holes included, and no Squiggly to bridge them.
- **Level 18, Snap Decision:** the boss Sobek Snaps, god of the river (`public/js/sobek.js`). He swims under the sand with only his crown and eyes showing. When he dives at the ring on the road and misses, he's stuck head down: stomp him twice. He also bursts up from under you, floods the road and sends a wave along it, swims across (ride on his back), and breathes everything in (knock a bird into his mouth and he chokes). Then what's in the tomb, and the credits.
- **Overworld map** (`public/js/overworld.js`): PLAY opens a board-game map of the story (it replaces the old level list, which is now dev-only), in the spirit of the old platformer world maps, with the main menu theme. The pack walks a dotted path from stop to stop in story order: a packed city on the first island (the landmark shops in their districts, blocks of buildings rising to a downtown round The Weekly Galaxy, a few parks), each dog's drills between the chapters, the broken river bridge (planked over once level 11 is beaten), The Weekly Galaxy on a spur off the bridgehead, then the desert's stops and the cave mouth, which opens once every level is beaten. Out in the north-east sea is a bonus island with a cave, a lighthouse and one grey stop: an easter egg, not joined to the paths yet. Every unlocked dog walks in the line, with Squiggly riding small on Bella's back. Before level 3 is beaten Bella is locked in a cage beside the path, complaining in speech bubbles. Between levels 10 and 12 Super Corg is at the tower on his own while the team crosses the bridge; picking a stop moves whichever group it belongs to; once 12 is beaten Super Corg flies across to the team on the desert side. Ships and boats go round the islands, the banner plane flies over, and the news chopper circles the tower once you've seen it in level 12. Right walks on and left walks back; where the path forks, up or down takes the branch heading that way. ENTER / A plays, ESC / B goes back; tap a stop to walk to it; touch screens also get arrow buttons in the corner (▲ ▼ only at a fork, dimmed when the way is locked), so you can walk on when the next stop is off screen; the mouse wheel, a pinch or +/- zoom. Nothing tall is placed between the camera and a stop, and the still scenery is merged into a few meshes so the map stays light to draw. After a level's cutscene you're back on the map and the pack walks on to what's next. The map is made a bit at a time (`work()`): behind the title screen when there's time, so PLAY opens it at once, and otherwise behind a loading screen. New scenery steps should `yield` now and then so the page never freezes.
- **The maps under the ground** (`public/js/undermaps.js`): the cave mouth leads to a second map, the crystal cave (levels 19 and 20, the crystal boss at 21), and the skull gate at its far end leads down to a third, hell (levels 22 to 27, the last at the burning ziggurat). The stops are grey "coming soon" ones until their levels are made. Going between maps fades to black; ESC or the button at the top goes back up a map. Hell plays Luna's "Limbo".
- **Ground blasts:** a drone that crashes into the street explodes and wipes out everything on the ground within about a fifth of the street's width.
- **Walking carriers:** at most 4 are on screen at once.
- **12 drone variants:** the original 7 plus a siren drone, a hexacopter, a claw drone, a spy-camera drone and a parcel hauler.
- **Endless city:** the landmark buildings are modeled in 3D with crisp, redrawn sign text. They are Logurt's Gym, Cap Uthoff's, Koppies + the truck + Ozzy's Loft/Huny B Diner, Church of Jiminism, and Meg's Green Parking with Mocha Matt's. They shuffle randomly on the front row, with three rows of generic 3D buildings behind them for parallax.
- **Cutscenes staged in 3D:**
  - Before level 2, the ambush: carriers rip off their disguises.
  - After level 2, the tennis-ball mortar barrage, then Barklee's history lesson.
  - After level 3, Bella's rescue.
- **Attract mode:** an autopilot corgi plays level 1 behind the main menu.
- **Same Firebase project** (`corginitecrisis`): Google login, an anonymous fallback, and level progress shared with the 2D game.

## Run locally
No build step. Serve the `public/` folder with any static server:
```
cd public && python3 -m http.server 8000
```
Pushing to `main` deploys to Firebase Hosting (corginitecrisis.quest) through the GitHub Action.
Then open http://localhost:8000.

## Project layout
| File | What it does |
|---|---|
| `public/js/game.js` | Game rules, states, input, HUD, level flow (ported from the 2D `game.js`) |
| `public/js/no3d.js` | The message shown when the browser can't draw 3D (WebGL off), with how to switch it back on |
| `public/js/models.js` | Procedural 3D models + their animations |
| `public/js/world.js` | Street, props, building rows, day/dusk/night themes |
| `public/js/clouds.js` | The clouds: puffy models at three depths that scroll by with the street and drift on the wind |
| `public/js/buildings3d.js` | The 3D landmark buildings and their signs |
| `public/js/props3d.js` | Truck, cat, vans, plants, cafe tables |
| `public/js/meshy.js` | Loads the Meshy-made models in `public/assets/models/` (the desert's sixteen monuments and town buildings, hydrant, mailbox, tree, bench, diner truck, mail truck body, the map's house and depot, the drone body, and the gym, church and parking garage) and, in the background after boot, 16 city buildings; the code-built versions and plain blocks are the fallback. Shop signs for them are drawn in `buildings3d.js` (`MESHY_SHOPS`) |
| `public/js/lite.js` | Phones and tablets get half-size pictures and drop the map during levels, to stay inside iPhone memory limits (`?lite=1` / `?lite=0` to test) |
| `public/js/title3d.js` | The 3D title on the main menu: extruded letters with a crystal O in corgi ears, drawn over the menu in the space `#title-3d` keeps free |
| `public/js/rigged.js` | The Meshy models with bones: the mail carriers, the lizard, the dogs and the ferret. Their builders (`models.js`, `bridge3d.js`) still do the posing, and the model follows; walking and running play its own animations. Any file that doesn't load falls back to the code-built version |
| `tools/prep-model.mjs` | Shrinks a Meshy download and snaps its colours to the game's palette (`tools/meshy-palettes.json`); `--building` instead lifts the colours and marks the windows that light up at night |
| `tools/prep-character.mjs` | The same for a rigged Meshy download, with its animation files folded in |
| `public/js/cutscene.js` | 3D "static" action cutscene |
| `public/js/overworld.js` | The overworld map for picking missions |
| `public/js/undermaps.js` | The cave and hell maps, built on `overworld.js` with scenery from `underworld3d.js` and the models in `MESHY_UNDER` (`meshy.js`) |
| `public/js/toon.js` | Toon materials, primitives, outline shader |
| `public/js/textures.js` | Canvas-drawn textures (logos, decals, facades) |
| `public/js/firebase.js` | Auth + progress (same Firestore path as the 2D game) |

## Dev / testing URL flags
`?map=cave` and `?map=hell` open the maps under the ground (`&at=21` on a stop, `&unlock=14` to see the whole pack). `?map` opens the overworld map (`?map=7` or `?map=throw` on a node; add `&unlock=N` to see it as if levels 1-N were beaten, which saves nothing, and `&mapzoom=3` to see more of it). `?viewer=1&solo=anunnaki` shows Luna's Anunnaki (idle, attack, roar; `solo=anunnakiclassic` for the first design). `?dev=1` shows the DEV MODE button. `?viewer=1` opens the model viewer (add `&solo=corgi|drones|walkers|bikers|lizards|lizardbikers|pickups`). `?play=N` jumps straight to level N (`?play=12` for the tower; `?play=12&boss` starts at KING KOMODZILLA). `?train=throw` (or basic, bella, herc, allie) opens a drill set. `padtest.html` (linked from Settings for the dev account) shows what the browser reports for a game controller. `?cut=K` plays the level 12 ending, `?cut=S` the tomb opening after 17 and `?cut=T&skip=4` what's inside it after 18 (`O` and `Q` are the calls after 15 and 16). `?cut=A|B|C` plays a 3D cutscene. `?hero=bella` plays as Bella. `?viewer=1&solo=bella|truck|newdrones|bld&b=0-4` shows close-ups. `?debug=1` adds a status readout.

## Layout
- `public/`: the 3D game (served at the site root)
- `public/classic/`: the original 2D game
- `reference-art/`: the character art the 3D models were based on
