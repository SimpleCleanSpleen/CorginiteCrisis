# Corginite Crisis

A 2.5D game about dogs fighting reptilian postmen, built with Three.js.

**Play it:** https://corginitecrisis.quest

**Classic 2D version:** https://corginitecrisis.quest/classic/. Its original code is kept on the `classic-2d` branch and the `v1-2d` tag.

## What's in it
- **3D cast with animations, all built in code:** Super Corg (walk, stand, jump, dive and dash, with a flowing cape), 5 drone variants plus the mail-bag drone and the drone carrying a carrier, 5 walking mail carriers (including the new bearded walker), 5 moped carriers (based on the new bike art), mail and bones.
- **Level 1:** collect 10 pieces of mail.
- **Level 2:** the night-time lizard ambush, where the goal is to survive for 75 seconds. Reptilian carriers stalk the corgi, turn around to find him, leap at him and stack into towers until they reach him. The only way to clear them is to bomb them with drones. Drones also track the corgi's height and fly faster.
- **Level 3:** mail trucks with ramps launch bikers at the player. It ends with Super Corg rescuing **Barky Bella**.
- **Level 4:** play as Barky Bella at dusk. She can't fly or dash, but she double jumps and SHIFT shoots speech bubbles ("Slay", "Yaaas", "Bork") that knock out enemies.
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
| `public/js/models.js` | Procedural 3D models + their animations |
| `public/js/world.js` | Street, props, building rows, day/dusk/night themes |
| `public/js/buildings3d.js` | The 3D landmark buildings and their signs |
| `public/js/props3d.js` | Truck, cat, dog, vans, plants, cafe tables |
| `public/js/cutscene.js` | 3D "static" action cutscene |
| `public/js/toon.js` | Toon materials, primitives, outline shader |
| `public/js/textures.js` | Canvas-drawn textures (logos, decals, facades) |
| `public/js/firebase.js` | Auth + progress (same Firestore path as the 2D game) |

## Dev / testing URL flags
`?dev=1` shows the DEV MODE button. `?viewer=1` opens the model viewer (add `&solo=corgi|drones|walkers|bikers|lizards|lizardbikers|pickups`). `?play=N` jumps straight to level N. `?cut=A|B|C` plays a 3D cutscene. `?hero=bella` plays as Bella. `?viewer=1&solo=bella|truck|newdrones|bld&b=0-4` shows close-ups. `?debug=1` adds a status readout.

## Layout
- `public/`: the 3D game (served at the site root)
- `public/classic/`: the original 2D game
- `reference-art/`: the character art the 3D models were based on
