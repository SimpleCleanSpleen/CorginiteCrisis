// Game-wide constants, level definitions and hero stats.
export const GAME_W = 1600, GAME_H = 900, SCREEN_HEIGHT = GAME_H;
export const TOTAL_LEVELS = 18;
// Level 1: collect mail. Level 2: night-time lizard attack - just survive.
// Level 3: ramp trucks launch bikes; ends with rescuing Barky Bella.
// Level 4: play as Bella in a level like 3.
// Level 5: Bella at night - the lizard ambush again, now with ramp trucks.
// Level 6: BOSS - the Postmaster General's flying saucer, as Bella. Ends with Hercules.
// Level 7: Hercules the grumpy chihuahua on his home turf.
// Level 8: Hercules at night; lantern-carrying Night Watch lizards. Ends at the
//          antique shop, where he finds Lady Allie's haunted portrait.
// Level 9: Lady Allie by day: Sorting Beams and Express Vans you can only ghost through.
// Level 10: Lady Allie's long night - survive until sunrise.
// Level 11: Bridge Out - pick a dog and cross the broken river bridge.
// Level 12: Stop the Presses - Super Corg keeps the lizards off Corgi Lane's roof.
// Level 13: Pyramid Scheme - the desert: Egyptian lizards, chariots, camels and cats. Any dog.
// Level 14: BOSS - Cleocatra, the Great Sphynx (sphynx.js). Any dog.
// Level 15: Under Wraps - the desert by night: mummy lizards (mummies.js), lantern lizards, javelins.
// Level 16: Snakes on a Lane - holes in the road and the snakes in them (snakes.js). Get to the other end.
// Level 17: Dead Letter Night - all of it at once, by night, while Squiggly picks the lock of the tomb.
// Level 18: BOSS - Sobek Snaps, god of the river (sobek.js). Any dog.
// Levels get harder through new enemy types, not by getting faster.
export const LEVELS = {
    1: { name: 'Special Delivery', theme: 'day', goal: 10, par: 75 },
    2: { name: 'Lizard Ambush', theme: 'night', lizards: true, survive: 75, aimDrones: true, droneSpeed: 1.25, noMail: true },
    3: { name: 'Ramp Rush', theme: 'day', trucks: true, goal: 10, par: 80 },
    4: { name: "Bella's Debut", theme: 'dusk', trucks: true, hero: 'bella', goal: 10, par: 80 },
    5: { name: 'Night Shift', theme: 'night', hero: 'bella', lizards: true, trucks: true, survive: 75, aimDrones: true, droneSpeed: 1.25, noMail: true },
    6: { name: 'The Postmaster General', theme: 'dusk', hero: 'bella', boss: true, par: 150, track: 'boss' },
    7: { name: 'Get Off My Lawn', theme: 'day', hero: 'hercules', trucks: true, lizards: true, lizardCap: 3, goal: 10, par: 80, track: 'herc' },
    8: { name: 'Night at the Antiques', theme: 'night', hero: 'hercules', lizards: true, lizardCap: 4, watch: 0.5, goal: 10, par: 90 },
    9: { name: 'Ghost of a Chance', theme: 'day', hero: 'allie', trucks: true, hazards: true, goal: 10, par: 95 },
    10: { name: 'The Long Night', theme: 'night', hero: 'allie', lizards: true, lizardCap: 5, watch: 0.3, hazards: true, survive: 90, aimDrones: true, droneSpeed: 1.2, noMail: true },
    // pick: choose Bella, Hercules or Allie (Super Corg is off saving Corgi Lane)
    // cross: get to the far end (90 s of bridge, no timer shown; the word is what the counter calls it); lizards and bikes even by day
    11: { name: 'Bridge Out', theme: 'day', bridge: true, pick: true, cross: 'BRIDGE', survive: 90, noMail: true, lizards: true, lizardCap: 6, watch: 0, par: 95 },
    // galaxy: defend Corgi Lane on the roof of The Weekly Galaxy (galaxyplay.js):
    // three waves of climbers and drones, then KING KOMODZILLA
    12: { name: 'Stop the Presses', theme: 'night', galaxy: true, noMail: true, par: 170, track: 'forces' },
    // desert: the city makes way for the desert (desert3d.js) and everyone in it dresses for it.
    // pick 'all': Super Corg can go too. walkers: carriers on foot as well as the stalking lizards. cats: how many at once (a second one is rare). ramps: a stone ramp for the chariots now and then.
    // chariots: how likely one is when somebody comes along the road. javelins: their riders throw. mummies: how many at once.
    // holes: [least, most] road between two of them, in px; holeW: how wide they are, if not as in snakes.js; alone: Squiggly isn't there to bridge them.
    // track: the level's own song; 'hero': the theme of whoever's playing, even at night
    // calm: a roomier level: how much longer between waves, how many at once on foot, and how many of everything
    13: { name: 'Pyramid Scheme', theme: 'day', desert: true, pick: 'all', lizards: true, lizardCap: 1, watch: 0, walkers: true, cats: 1, ramps: true, chariots: 0.2, calm: { wait: 1.5, walkers: 2, most: 6 }, goal: 12, par: 95, track: 'desert' },
    14: { name: 'Queen of the Nile', theme: 'dusk', desert: true, pick: 'all', boss: 'sphynx', par: 150, track: 'sphynx' },
    15: { name: 'Under Wraps', theme: 'night', desert: true, pick: 'all', lizards: true, lizardCap: 1, watch: 1, walkers: true, chariots: 0.2, javelins: true, mummies: 2, calm: { wait: 1.4, walkers: 2, most: 7 }, goal: 12, par: 100, track: 'hero' },
    16: { name: 'Snakes on a Lane', theme: 'day', desert: true, pick: 'all', holes: [900, 1500], snakes: ['viper', 'asp', 'cobra'], walkers: true, chariots: 0, cats: 1, calm: { wait: 1.3, walkers: 1, most: 7 }, cross: 'ROAD', survive: 80, noMail: true, par: 85, track: 'desert' },
    17: { name: 'Dead Letter Night', theme: 'night', desert: true, pick: 'all', holes: [1300, 2100], holeW: [800, 920], alone: true, snakes: ['cobra', 'viper', 'asp'], walkers: true, chariots: 0.25, javelins: true, ramps: true, cats: 1, mummies: 1, calm: { wait: 1.15, walkers: 2, most: 8 }, survive: 90, noMail: true, par: 95, track: 'behind' },
    18: { name: 'Snap Decision', theme: 'dusk', desert: true, pick: 'all', boss: 'sobek', par: 170, track: 'sobek' },
};
// mail needed to clear a level (0 = survival / boss)
export const levelGoals = Object.fromEntries(Object.entries(LEVELS).map(([k, v]) => [k, v.goal || 0]));

// The playable dogs.
//  corgi    - Super Corg: flies (flap), dashes, sploot bombs
//  bella    - Barky Bella: double jump, shouts speech bubbles
//  hercules - a grumpy old chihuahua: tiny and fast; double jump, and the
//             Chupacabra Bite lunge (every kill gives a heart back)
//  allie    - Lady Alison Fair Paw, a ghostly springer spaniel: double jump, and
//             SHIFT to ghost (intangible and untouchable for a moment), then BOO!
// size scales the hero's hitbox and model alike (Bella biggest, Hercules
// smallest); modelW is the model width that maps to size 1.
export const HEROES = {
    corgi: { name: 'Super Corg', maxHP: 4, speed: 7.2, size: 1, modelW: 145 },
    bella: { name: 'Barky Bella', maxHP: 5, speed: 7.2, size: 1.3, modelW: 145 },
    hercules: { name: 'Hercules', maxHP: 3, speed: 9.8, size: 0.8, modelW: 145 },
    allie: { name: 'Lady Allie', maxHP: 4, speed: 7.6, size: 1.15, modelW: 145 },
};
export const heroStats = (h) => HEROES[h] || HEROES.corgi;
// model scale for cutscenes and credits: same proportions as in play
export const heroModelScale = (h) => { const s = heroStats(h); return 0.66 * 145 * s.size / s.modelW; };

// constants from the 2D game
export const GRAVITY = 0.4, FLAP_STRENGTH = -10;
export const BASE_OBSTACLE_SPEED = 6.0, BASE_OBSTACLE_FREQUENCY = 1200, BACKGROUND_SCROLL_SPEED = 2.8;
export const MAX_HEALTH = 5; // most hearts any hero has

export function colliderect(r1, r2) {
    return r1.x < r2.x + r2.w && r1.x + r1.w > r2.x && r1.y < r2.y + r2.h && r1.y + r1.h > r2.y;
}
