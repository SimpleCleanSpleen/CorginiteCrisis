// Game-wide constants, level definitions and hero stats.
export const GAME_W = 1600, GAME_H = 900, SCREEN_HEIGHT = GAME_H;
export const TOTAL_LEVELS = 7;
// Level 1: collect mail. Level 2: night-time lizard attack - just survive.
// Level 3: ramp trucks launch bikes; ends with rescuing Barky Bella.
// Level 4: play as Bella in a level like 3.
// Level 5: Bella at night - the lizard ambush again, now with ramp trucks.
// Level 6: BOSS - the Postmaster General's flying saucer, as Bella. Ends with Hercules.
// Level 7: Hercules the grumpy chihuahua on his home turf.
// Levels get harder through new enemy types, not by getting faster.
export const LEVELS = {
    1: { name: 'Special Delivery', theme: 'day', goal: 10, par: 75 },
    2: { name: 'Lizard Ambush', theme: 'night', lizards: true, survive: 75, aimDrones: true, droneSpeed: 1.25, noMail: true },
    3: { name: 'Ramp Rush', theme: 'day', trucks: true, goal: 10, par: 80 },
    4: { name: "Bella's Debut", theme: 'dusk', trucks: true, hero: 'bella', goal: 10, par: 80 },
    5: { name: 'Night Shift', theme: 'night', hero: 'bella', lizards: true, trucks: true, survive: 75, aimDrones: true, droneSpeed: 1.25, noMail: true },
    6: { name: 'The Postmaster General', theme: 'dusk', hero: 'bella', boss: true, par: 150, track: 'boss' },
    7: { name: 'Get Off My Lawn', theme: 'day', hero: 'hercules', trucks: true, lizards: true, lizardCap: 3, goal: 10, par: 80, track: 'herc' },
};
// mail needed to clear a level (0 = survival / boss)
export const levelGoals = Object.fromEntries(Object.entries(LEVELS).map(([k, v]) => [k, v.goal || 0]));

// The playable dogs.
//  corgi    - Super Corg: flies (flap), dashes, sploot bombs
//  bella    - Barky Bella: double jump, shouts speech bubbles
//  hercules - a grumpy old chihuahua: tiny and fast; double jump, and the
//             Chupacabra Bite lunge (every kill gives a heart back)
// size scales the hero's hitbox and model alike (Bella biggest, Hercules
// smallest); modelW is the model width that maps to size 1.
export const HEROES = {
    corgi: { name: 'Super Corg', maxHP: 4, speed: 7.2, size: 1, modelW: 145 },
    bella: { name: 'Barky Bella', maxHP: 5, speed: 7.2, size: 1.35, modelW: 145 },
    hercules: { name: 'Hercules', maxHP: 3, speed: 9.8, size: 0.75, modelW: 145 },
};
export const heroStats = (h) => HEROES[h] || HEROES.corgi;
// model scale for cutscenes and credits: same proportions as in play
export const heroModelScale = (h) => { const s = heroStats(h); return 0.85 * 145 * s.size / s.modelW; };

// constants from the 2D game
export const GRAVITY = 0.4, FLAP_STRENGTH = -10;
export const BASE_OBSTACLE_SPEED = 6.0, BASE_OBSTACLE_FREQUENCY = 1200, BACKGROUND_SCROLL_SPEED = 2.8;
export const MAX_HEALTH = 5; // most hearts any hero has

export function colliderect(r1, r2) {
    return r1.x < r2.x + r2.w && r1.x + r1.w > r2.x && r1.y < r2.y + r2.h && r1.y + r1.h > r2.y;
}
