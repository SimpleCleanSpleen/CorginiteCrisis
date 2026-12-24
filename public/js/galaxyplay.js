// Level 12, "Stop the Presses": Super Corg defends Corgi Lane on the roof of
// The Weekly Galaxy.
//
// Corgi Lane stands on the crown roof of the tower. There's no floor: Super
// Corg flies around and a little way down the tower face, and the view follows
// him (an alert points back up when Lane's in trouble off screen). He can land
// on her roof.
//  - Reptilians climb the tower face from below, or walk in along the lower
//    roof first and then climb. At the top they pull themselves up and charge her.
//  - Drones fly in from the sides and home in on her.
//  - Carrier drones fly a lizard over the roof and drop it next to her.
//  - Anything that reaches Lane gets one hit in (she has LANE_HP), and then she
//    butt-bumps it off the tower.
//  - Super Corg's new move (it unlocks here): hold SHIFT to grab the nearest
//    climber, drone or tennis ball in reach, then let go to throw it the way
//    you're holding. Anything thrown knocks enemies off the tower, and tennis
//    balls ricochet from enemy to enemy for combos (DOUBLE! TRIPLE!). Lane
//    keeps a pile of balls beside her and noses a fresh one out of her crate a
//    moment after each one is taken. Touching an enemy still hurts him.
//  - Splooted drones fall down the face and take out every climber they hit.
//  - Hold DOWN on Lane's roof to drop through it.
// Three waves, then KING KOMODZILLA: a giant lizard who climbs up for her himself.
// He's too big to grab; hit him with thrown things.
//
// Everything is in play-field px (x from the left edge, y down), like the hero
// and the other obstacles: world x = px - SCREEN_WIDTH / 2, world y = 450 - py.
import * as THREE from 'three';
import { G, wx, wy } from './state.js';
import { SCREEN_HEIGHT, FLAP_STRENGTH, colliderect } from './config.js';
import { buildWeeklyGalaxy } from './buildings3d.js';
import { buildCorgi, buildWalker, buildTennisBall, buildStreetLamp, buildHydrant, buildMailbox, buildTree, WALKERS, LIZARD_SKINS } from './models.js';
import { buildCloud } from './clouds.js';
import { buildNewsChopper } from './vehicles3d.js';
import { lastDevice } from './controls.js';
import { Obstacle, Pickup, spawnWord } from './entities.js';
import { disposeModel, toon, noOutline, addOutlines, G as Grp, S, B, Cy, Co, Tor, Rod } from './toon.js';
import { sfx } from './sfx.js';
import { setItem } from './storage.js';
import { spawnParticles, overGround } from './fx.js';

export const LANE_HP = 3;
export const ROOF_Y = 360;                  // px: the crown roof Corgi Lane stands on
const FLOOR_Y = SCREEN_HEIGHT - 30;         // px: the tower's wing roofs (scenery only: there's no floor)
// the model's crown roof is at y 860 and its wing roofs at 610: scale it so
// those land on ROOF_Y and FLOOR_Y
const TS = (FLOOR_Y - ROOF_Y) / (860 - 610);
// The view scrolls down the tower with Super Corg, all the way to the street at
// its foot (the model's y 0), where he can land.
export const STREET_Y = FLOOR_Y + 610 * TS;
export const WORLD_BOTTOM = STREET_Y;
const CAM_MAX = STREET_Y + 50 - SCREEN_HEIGHT;
const FALL_OUT = STREET_Y;                  // things knocked off the tower land (and are gone) here
// The tower in px from the middle, read off buildWeeklyGalaxy (model units * TS):
// three climbing lanes. The middle lane goes straight up the face to Lane's roof.
// The side lanes go up a wing to its roof, along it to the main tower, then up
// the main tower's side and the crown's side to her roof. Outside the wings are
// the drone lanes, where drones come up the sides - and a lizard that jumps out
// there falls, unless it lands on (or grabs onto) a drone.
const WING_X = 145 * TS;                    // middle of each wing's face
const WING_OUT = 210 * TS;                  // outer edge of the wings
const TOWER_HALF = 95 * TS;                 // half the main tower's width
const CROWN_HALF = 75 * TS;                 // half the crown's width (Lane's roof)
const TOWER_TOP = FLOOR_Y - (780 - 610) * TS;   // px: where the main tower steps in to the crown
// the drone lanes: out near the edges of the screen, well clear of the wings
const droneX = () => Math.max(WING_OUT + 110, (G.SCREEN_WIDTH || 1600) / 2 - 110);
// the side lizard lanes go up the wings close to their outer edges
const SIDE_X = WING_OUT - 58;
const MON_LANE = 320;                       // KING KOMODZILLA's three lanes are 'about this far apart' (see Monitor.laneX)
// how far in front of the tower (z) a climber's middle sits so its hands and
// feet touch the face without sinking in: the sign and the main face, the wings
const CLIMB_Z = { mid: -4, wing: -16 };
// how lizards see thrown things coming: only their first, unbounced flight
const REACT = { dist: 230, chance: 0.75 };          // climbers: notice from this far away, this often
const BOSS_REACT = { dist: 260, chance: 0.5, cool: 1.6 };   // KING KOMODZILLA: no sharper than the little ones (a bit slower, being so big)
const WEAR_MAX = 5;                         // seconds a drone holds KING KOMODZILLA before it gives out
const BOSS_LEAVE = 3.9;
// KING KOMODZILLA's throw, in seconds from the grab: his hand reaches out and closes
// round it, it struggles while he stares Super Corg down, he winds up, and throws
const GRIP_T = { reach: 0.4, hold: 1.4, wind: 2.0 };                     // ...and he knows to jump off before then
const BOSS_Z = { wall: 30, drone: 44, side: 0 };
export const ROOF_HALF = 140;               // half the crown roof's width
const LANE_Z = -80;                         // Lane stands back on the roof, in front of the pedestal
const FACE_RIGHT = -0.3, FACE_LEFT = -Math.PI + 0.3, FACE_WALL = Math.PI / 2;
const LIZ_W = () => 104 * G.MAILMAN_SCALE, LIZ_H = () => 156 * G.MAILMAN_SCALE;
const OFF = { x: -9999, y: -9999, w: 0, h: 0 };   // the hit box of something that can't be touched
// grab and throw
const GRAB_REACH = 85;                      // px from Super Corg's middle to the edge of what he grabs
const THROW_SPEED = { ball: 1250, lizard: 1000, drone: 950 };
const THROW_GRAVITY = { ball: 900, lizard: 900, drone: 600 };
const BALL_R = 36;
const TOSS_DELAY = 1.3;                     // seconds after Lane's last ball is gone before she fetches another
const COMBO_WORDS = ['', '', 'DOUBLE!', 'TRIPLE!', 'QUADRUPLE!'];
// The Weekly Galaxy news chopper: Chief Furry White (the gruff editor-in-chief)
// and Timmy Olsnout (cub photographer) fly in once half the wave is beaten to
// cover the fight, lift Corgi Lane off the roof when KING KOMODZILLA is down to half
// health, and come alongside Super Corg at the end. A line is [who, text, flash?]
// (who: chief, cub, lane or corg; flash: Timmy takes a picture as it's said).
const NEWS_INTRO = [['chief', 'This is Furry White, Weekly Galaxy News, LIVE!'], ['cub', 'Lizards are climbing our building, Chief!', 'flash'], ['chief', "DON'T call me Chief!"]];
const NEWS_WAVE = [
    [['chief', 'Super Corg is defending our own Corgi Lane!']],
    [['chief', 'Olsnout! Get that shot!'], ['cub', 'Say cheese, Super Corg!', 'flash']],
    [['chief', 'Lizards on the Galaxy! Front page news!']],
    [['cub', 'Smile, Miss Lane!', 'flash'], ['lane', 'Not now, Timmy!']],
    [['chief', 'Is it a bird? Is it a drone?'], ['cub', "It's Super Corg!", 'flash']],
    [['cub', 'Golly, Chief!'], ['chief', "DON'T call me Chief!"]],
    [['chief', "Great Caesar's bone!"]],
];
const NEWS_BOSS_INTRO = [['cub', 'Jeepers! What is THAT?!', 'flash'], ['chief', 'Get us closer! We have to get Miss Lane off that roof!']];
const NEWS_BOSS = [
    [['cub', "We can't get close, Chief! Too many drones!"]],
    [['chief', 'Wear him down, Super Corg! We need an opening!']],
    [['chief', "Hold on, Miss Lane! We're coming!"]],
    [['cub', 'He dodges everything, Chief!'], ['chief', 'Then bounce one off something, Super Corg!']],
];
const NEWS_RESCUE = [['chief', "He's hurt! NOW, Olsnout! Drop the ladder!"]];
const NEWS_ABOARD = [['lane', 'Thank you, boys!'], ['chief', 'Miss Lane is safe! Now get him, Super Corg!']];
const NEWS_PHASE2 = [
    [['cub', "He's throwing lizards, Chief!"], ['chief', 'Catch them, Super Corg! Hit SHIFT just as they reach you!']],
    [['lane', 'Be careful, Super Corg!']],
    [['chief', 'Hold the front page!']],
    [['cub', 'Jeepers, what a scoop!', 'flash']],
    [['chief', "Great Caesar's bone!"]],
];
const NEWS_OUTRO = [
    ['chief', 'Super Corg! You saved the Weekly Galaxy!'],
    ['cub', 'Hold still, Super Corg! Front page!', 'flash'],
    ['lane', 'My hero! Where will you go now?'],
    ['corg', "My pack needs me. They're out past the river!"],
    ['chief', 'Olsnout! Headline: SUPER CORG SAVES THE DAY!'],
    ['cub', 'Bye, Super Corg!', 'flash'],
];
const NEWS_Z = -60;                        // on station the chopper hovers behind the action
const CHOPPER_SCALE = 0.9;
const BONE_EVERY = 20;                      // seconds between bones, top left and top right in turn
const SPEAKERS = { chief: ['CHIEF FURRY WHITE', '#3F7A4E'], cub: ['TIMMY OLSNOUT', '#3F6FB0'], lane: ['CORGI LANE', '#D0486E'], corg: ['SUPER CORG', '#4F8270'] };
// a speech bubble with the speaker's name on a tab, the line wrapped to fit
function speechTex(who, text) {
    const [name, col] = SPEAKERS[who] || SPEAKERS.chief;
    const c = document.createElement('canvas'); c.width = 640; c.height = 300;
    const g = c.getContext('2d');
    const x = 8, y = 44, w = 624, h = 190, r = 34;
    g.lineJoin = 'round';
    g.fillStyle = '#FFF8EA'; g.strokeStyle = '#8D4645'; g.lineWidth = 8;
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.lineTo(350, y + h); g.lineTo(320, 294); g.lineTo(290, y + h);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
    g.fill(); g.stroke();
    g.font = '30px "Lilita One"';
    const nw = g.measureText(name).width + 34;
    g.fillStyle = col; g.beginPath(); g.roundRect(26, 8, nw, 52, 14); g.fill(); g.stroke();
    g.fillStyle = '#FFF8EA'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(name, 43, 36);
    let size = 48, lines;
    const wrap = () => {
        const out = []; let cur = '';
        for (const wd of text.split(' ')) { const t = cur ? cur + ' ' + wd : wd; if (g.measureText(t).width > w - 60 && cur) { out.push(cur); cur = wd; } else cur = t; }
        out.push(cur); return out;
    };
    for (;;) { g.font = `${size}px "Lilita One"`; lines = wrap(); if ((lines.length * size * 1.08 <= h - 46 && lines.every(l => g.measureText(l).width <= w - 40)) || size <= 20) break; size -= 2; }
    g.fillStyle = '#5A2E33'; g.textAlign = 'center';
    const lh = size * 1.08, mid = y + 12 + (h - 12) / 2;
    lines.forEach((l, i) => g.fillText(l, x + w / 2, mid + (i - (lines.length - 1) / 2) * lh));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

// One big wave: climbers, drones and carrier drones all at once, spawned in a
// shuffled order every `every` seconds (never more than `cap` alive at once).
// Then KING KOMODZILLA, with drones still coming.
export const WAVES = [
    { name: 'DEFEND', climbers: 18, drones: 12, carriers: 4, every: 1.05, climb: 56, cap: 8 },
];
export const BOSS_NAME = 'KING KOMODZILLA';   // a giant komodo dragon (nods to King Kong and Godzilla)
const BOSS_HP = 10;                         // as many hits as the mothership (level 10)
const BOSS_KNOCK = 0.4;                     // each hit knocks him this much of his height down the wall

const rnd = (a, b) => a + Math.random() * (b - a);
const pickSkin = () => Math.floor(Math.random() * LIZARD_SKINS.length);
const pickWalker = () => Math.floor(Math.random() * WALKERS.length);

// ------------------------------------------------------------------ climbers
// predicts where a thrown thing goes if nothing gets in its way (that's all a
// lizard can judge: it can't see a ricochet coming)
export function predictHit(s, rect, upSpeed, pad) {
    const g = THROW_GRAVITY[s.kind];
    for (let t = 0; t <= 1.4; t += 1 / 60) {
        const px = s.x + s.vx * t, py = s.y + s.vy * t + 0.5 * g * t * t;
        const ry = rect.y - upSpeed * t;
        if (px > rect.x - pad && px < rect.x + rect.w + pad && py > ry - pad && py < ry + rect.h + pad) return { t, x: px, y: py };
    }
    return null;
}

// Climbing at v px a second on average (below 0: down). Sets the walker's hands and feet
// going at the pace that keeps them still on the wall, and gives its speed right now: it
// moves in surges, as each pull hauls it along.
function climbStep(inner, v) {
    const u = inner.userData, round = u.climbTravel * inner.scale.y;
    u.climbRate = round ? Math.max(-1.6, Math.min(1.6, v / round)) : u.shapeRate;
    return v * (u.climbSurge == null ? 1 : u.climbSurge);
}
class Climber {
    // from: 'below' (climbs up from under the view, in a random lane) or 'drop'
    // (let go by a carrier drone above the roof)
    // lane: -2..2. 0 is the middle of the tower, -1 / 1 the wings (and above
    // the wing roofs, the sides of the main tower), -2 / 2 the drone lanes outside.
    constructor(run, from, opts) {
        opts = opts || {};
        this.run = run;
        this.type = 'mailman';
        this.isLizard = true;
        this.galaxy = true;
        this.markedForDeletion = false;
        this.movingRight = false;
        this.currentWobble = 0;
        this.w = LIZ_W(); this.h = LIZ_H();
        this.climbSpeed = opts.climb || 55;
        this.t = Math.random() * 10;
        this.face = 1;
        this.z = 0;
        this.jit = rnd(-45, 45);
        this.lane = opts.lane != null ? opts.lane : [-1, 0, 1][Math.floor(Math.random() * 3)];
        this.vx = 0; this.vy = 0;
        if (from === 'drop') {
            this.state = 'drop';
            this.x = opts.x - this.w / 2; this.y = opts.y;
            this.z = LANE_Z + 30;
        } else if (run.camY + SCREEN_HEIGHT + 10 + this.h > STREET_Y) {
            // the street's in view: walk in along it from the nearer side, then climb
            this.state = 'approach';
            this.y = STREET_Y - this.h;
            const fromLeft = this.lane < 0 || (this.lane === 0 && Math.random() < 0.5);
            this.x = fromLeft ? -this.w - 20 : G.SCREEN_WIDTH + 20;
            this.face = fromLeft ? 1 : -1;
        } else {
            // from just below the view
            this.state = 'climb';
            this.y = Math.min(run.camY + SCREEN_HEIGHT + 10, STREET_Y - this.h);
            this.x = this.laneX(this.lane) - this.w / 2;
        }
        this.yaw = this.state === 'climb' ? FACE_WALL : FACE_LEFT;
        this.pivot = new THREE.Group();
        this.inner = buildWalker(pickWalker(), pickSkin());
        this.inner.scale.setScalar(this.h / 187);
        this.inner.position.y = -this.h / 2 + 10;
        this.pivot.add(this.inner);
        G.actors.add(this.pivot);
    }
    get alive() { return !this.markedForDeletion && this.state !== 'fling' && this.state !== 'fall'; }
    get onWall() { return this.state === 'climb' || this.state === 'side'; }
    // where the middle of this lizard goes in a lane, at its current height
    laneX(lane, y) {
        const cx = this.run.cx, s = Math.sign(lane), my = (y != null ? y : this.y) + this.h / 2;
        if (lane === 0) return cx + this.jit * 0.6;
        if (Math.abs(lane) === 2) return cx + s * droneX();
        if (my > FLOOR_Y) return cx + s * (SIDE_X + this.jit * 0.3);
        return cx + s * ((my > TOWER_TOP ? TOWER_HALF : CROWN_HALF) + this.w * 0.24);
    }
    update(obs, frameTime) {
        const dt = frameTime / 1000, run = this.run;
        this.t += dt;
        if (this.held || this.state === 'thrown') return;   // Super Corg has it (see GalaxyRun)
        // quicker while out of sight below the view, so it doesn't take forever when he's low
        const speed = climbStep(this.inner, this.climbSpeed * (this.y > run.camY + SCREEN_HEIGHT ? 2.5 : 1.14));
        const cxNow = this.x + this.w / 2;
        if (this.state === 'approach') {
            const tx = this.laneX(this.lane) - this.w / 2, d = tx - this.x, step = 150 * dt;
            this.face = Math.sign(d) || this.face;
            if (Math.abs(d) <= step) { this.x = tx; this.state = 'climb'; } else this.x += Math.sign(d) * step;
            this.y = STREET_Y - this.h;
        } else if (this.state === 'climb') {
            // up a face: the middle of the tower, or a wing
            this.y -= speed * dt;
            const tx = this.laneX(this.lane) + Math.sin(this.t * 1.7) * 6;
            this.x += (tx - this.w / 2 - this.x) * Math.min(1, dt * 6);
            if (this.lane === 0) {
                if (this.y <= ROOF_Y - this.h * 0.55) this.startMount();
            } else if (this.y + this.h <= FLOOR_Y + 6) {
                // over the top of the wing: along its roof to the main tower
                this.y = FLOOR_Y - this.h; this.state = 'walk';
            }
        } else if (this.state === 'walk') {
            const tx = run.cx + Math.sign(this.lane) * (TOWER_HALF + this.w * 0.24);
            const d = tx - cxNow, step = 110 * dt;
            this.face = Math.sign(d) || this.face;
            if (Math.abs(d) <= step) { this.x = tx - this.w / 2; this.state = 'side'; }
            else this.x += Math.sign(d) * step;
            this.y = FLOOR_Y - this.h;
        } else if (this.state === 'side') {
            // up the side of the main tower, then the crown
            this.y -= speed * dt;
            const tx = this.laneX(this.lane);
            this.x += (tx - this.w / 2 - this.x) * Math.min(1, dt * 5);
            if (this.y <= ROOF_Y - this.h * 0.55) this.startMount();
        } else if (this.state === 'leap') {
            // dodging a throw: a hop sideways into the next lane
            const L = this.leapInfo;
            L.t += dt;
            const k = Math.min(1, L.t / L.dur);
            this.x = L.x0 + (L.x1 - L.x0) * k;
            this.y = L.y0 + (L.y1 - L.y0) * k - Math.sin(k * Math.PI) * L.arc;
            if (this.catchDrone()) return;
            if (k >= 1) this.land();
        } else if (this.state === 'fall') {
            // jumped out into the air
            this.vy += 1500 * dt;
            this.x += this.vx * dt; this.y += this.vy * dt;
            if (this.catchDrone()) return;
            const c = this.x + this.w / 2;
            if (this.vy > 0 && this.y + this.h >= FLOOR_Y && this.y + this.h - this.vy * dt <= FLOOR_Y + 4
                && Math.abs(c - run.cx) > TOWER_HALF && Math.abs(c - run.cx) < WING_OUT) {
                // landed on a wing roof
                this.y = FLOOR_Y - this.h; this.vy = 0; this.vx = 0;
                this.lane = Math.sign(c - run.cx); this.state = 'walk';
            }
            if (this.y > run.camY + SCREEN_HEIGHT + 300 || this.y > FALL_OUT) this.markedForDeletion = true;
        } else if (this.state === 'ride' || this.state === 'hang') {
            // on top of a drone, or hanging from its belly, going wherever it goes
            const d = this.drone;
            if (!d || d.markedForDeletion || d.isFalling || d.held || d.thrown || d.leaving || d.bossGrip || d.bossShot) {
                this.drone = null; this.state = 'fall'; this.vy = 0; this.vx = 0;
                return;
            }
            const dc = d.x + d.w / 2;
            this.x = dc - this.w / 2;
            this.y = this.state === 'ride' ? d.y + d.h * 0.18 - this.h : d.y + d.h * 0.55;
            this.face = d.movingRight ? 1 : -1;
            // over Lane's roof: let go and drop onto it
            if (Math.abs(dc - run.laneX) < 170 && d.y < ROOF_Y) {
                this.drone = null; this.state = 'drop'; this.vy = 0; this.z = LANE_Z + 30;
                sfx.hiss();
            }
        } else if (this.state === 'mount') {
            this.mountT += dt;
            const k = Math.min(1, this.mountT / 0.45);
            this.y = this.y0 + (ROOF_Y - this.h - this.y0) * k - Math.sin(k * Math.PI) * 34;
            this.x = this.x0 + (this.mx - this.x0) * k;
            this.z = LANE_Z * 0.6 * k;
            if (k >= 1) this.state = 'charge';
        } else if (this.state === 'drop') {
            this.vy += 1500 * dt;
            this.y += this.vy * dt;
            if (this.y >= ROOF_Y - this.h) {
                this.y = ROOF_Y - this.h; this.state = 'charge';
                spawnParticles(this.x + this.w / 2, ROOF_Y - 4, ['#E9E2D2', '#DCC6A0'], 10);
            }
        } else if (this.state === 'charge') {
            const cx = this.x + this.w / 2, d = run.laneX - cx;
            this.face = Math.sign(d) || 1;
            this.x += this.face * 95 * dt;
            this.y = ROOF_Y - this.h;
            if (Math.abs(d) < 62) run.laneHit(this);
        } else if (this.state === 'fling') {
            this.vy += 1600 * dt;
            this.x += this.vx * dt; this.y += this.vy * dt;
            this.pivot.rotation.z += this.spin * dt;
            if (this.y > FALL_OUT) this.markedForDeletion = true;
        }
    }
    dropOff() { if (this.drone) { this.drone.rider = null; this.drone = null; } this.state = 'fall'; this.vy = 0; this.vx = 0; }
    startMount() {
        this.state = 'mount'; this.mountT = 0; this.y0 = this.y;
        // pull up onto the roof, inside its edges
        const run = this.run;
        this.mx = Math.max(run.cx - ROOF_HALF, Math.min(run.cx + ROOF_HALF - this.w, this.x));
        this.x0 = this.x;
        if (Math.random() < 0.5) sfx.hiss();
    }
    // a thrown thing is coming: hop into a lane next to this one
    // Only to a lane the throw will miss (a throw straight across the tower
    // can't be dodged sideways).
    dodge(hitX, shot, pad) {
        if (!this.onWall) return false;
        const run = this.run;
        let opts;
        if (this.state === 'side') opts = [0, 'out'];                       // onto the face, or out onto the wing roof
        else if (this.lane === 0) opts = [-1, 1];
        else opts = [0, this.lane * 2];                                       // the middle, or out into a drone lane
        // jump away from where it would hit, mostly (lizards panic)
        const xOf = (o) => o === 'out' ? run.cx + Math.sign(this.lane) * WING_X : this.laneX(o);
        const r = this.body();
        opts = opts.filter(o => !predictHit(shot, { x: r.x + xOf(o) - (this.x + this.w / 2), y: r.y - 24, w: r.w, h: r.h }, 0, pad));
        if (!opts.length) return false;
        opts.sort((a, b) => Math.abs(xOf(b) - hitX) - Math.abs(xOf(a) - hitX));
        const pick = opts.length > 1 && Math.random() > 0.75 ? opts[1] : opts[0];
        const x1 = xOf(pick) - this.w / 2;
        this.leapInfo = { t: 0, dur: 0.42, x0: this.x, y0: this.y, x1, y1: this.y - 24, arc: 46, to: pick };
        this.state = 'leap';
        this.face = Math.sign(x1 - this.x) || 1;
        if (Math.random() < 0.5) sfx.hiss();
        spawnWord(['EEP!', 'YIKES!', 'NOPE!'][Math.floor(Math.random() * 3)], this.x + this.w / 2 - 60, this.y - 70, 'grump');
        return true;
    }
    land() {
        const to = this.leapInfo.to, my = this.y + this.h / 2;
        if (to === 'out' || Math.abs(to) === 2) {
            // nothing to hold on to out there
            this.state = 'fall'; this.vy = 0; this.vx = this.face * 60;
            if (to !== 'out') this.lane = to;
            return;
        }
        this.lane = to;
        this.state = to !== 0 && my <= FLOOR_Y ? 'side' : 'climb';
    }
    // jumping or falling into a drone: from above it rides on top, from below it grabs the bottom
    catchDrone() {
        for (const d of this.run.enemies) {
            if (!(d instanceof RaidDrone) || !d.alive || d.held || d.carrier || d.rider) continue;
            if (!colliderect(this.body(), d.body())) continue;
            const above = this.y + this.h * 0.5 < d.y + d.h * 0.4;
            this.state = above ? 'ride' : 'hang';
            this.drone = d; d.rider = this;
            sfx.hiss();
            return true;
        }
        return false;
    }
    // knocked off the tower, away from whatever hit it
    fling(dir) {
        if (this.state === 'fling') return;
        if (this.drone) { this.drone.rider = null; this.drone = null; }
        this.state = 'fling';
        this.vx = dir * rnd(380, 560); this.vy = -rnd(420, 560); this.spin = -dir * rnd(6, 9);
        this.z = 40;
        spawnParticles(this.x + this.w / 2, this.y + this.h / 2, ['#8D4645', '#DA6A5C', '#E99467', '#EBD188'], 24);
        sfx.thwack();
    }
    // splooted drones and ground blasts knock climbers off
    kill() {
        if (this.held || this.state === 'thrown') return;
        const c = G.corg;
        const dir = c ? Math.sign(this.x + this.w / 2 - (c.x + c.w / 2)) || 1 : 1;
        this.fling(dir);
    }
    // touching one hurts the hero, unless it's already on its way down
    onHero() { return this.run.drillMode || this.state === 'fling' || this.state === 'thrown' || this.state === 'fall' || !!this.held; }
    draw(dtSec) {
        // hug the wall while climbing a face; stand clear of it otherwise
        if (this.state === 'climb' || this.state === 'side' || this.state === 'walk' || this.state === 'approach') {
            const zt = this.state === 'climb' ? (this.lane === 0 ? CLIMB_Z.mid : CLIMB_Z.wing) : 0;
            this.z += (zt - this.z) * Math.min(1, dtSec * 8);
        }
        this.pivot.position.set(wx(this.x + this.w / 2), wy(this.y + this.h / 2), this.z);
        if (this.bossGrip) {
            // in KING KOMODZILLA's fist: squirming, kicking and screaming
            this.pivot.rotation.z = Math.sin(performance.now() / 70) * 0.22;
            this.yaw += (FACE_RIGHT * 0.5 - this.yaw) * Math.min(1, dtSec * 10);
            this.inner.rotation.y = this.yaw;
            this.inner.userData.update(dtSec, 'struggle');
            return;
        }
        // a little side-to-side sway as it hauls itself up
        if (this.state !== 'fling' && this.state !== 'thrown') this.pivot.rotation.z = this.onWall ? (this.inner.userData.climbSway || 0) * 0.07 : 0;
        // facing the wall on a face; side-on (toward the tower) on its side
        const target = this.state === 'climb' ? FACE_WALL : this.state === 'side' ? (this.lane < 0 ? 0 : -Math.PI) : this.face > 0 ? FACE_RIGHT : FACE_LEFT;
        this.yaw += (target - this.yaw) * Math.min(1, dtSec * 10);
        this.inner.rotation.y = this.yaw;
        const pose = this.held || this.state === 'hang' ? 'hang' : ({ approach: 'walk', walk: 'stalk', climb: 'wallclimb', side: 'wallclimb', mount: 'leap', drop: 'leap', charge: 'stalk', fling: 'leap', thrown: 'leap', leap: 'leap', fall: 'leap', ride: 'stalk' }[this.state] || 'walk');
        const over = overGround(this, this.pivot.position.x);
        if (this.state === 'approach' || this.state === 'walk' || this.state === 'charge') this.inner.userData.stepped = over * this.face;
        this.inner.userData.update(dtSec, pose);
    }
    getRect() {
        if (this.state === 'fling' || this.state === 'thrown' || this.held) return OFF;
        return this.body();
    }
    // its real body, for a thrown thing hitting it
    body() { return { x: this.x + this.w * 0.3, y: this.y + this.h * 0.1, w: this.w * 0.4, h: this.h * 0.85 }; }
    remove() { if (this.drone) this.drone.rider = null; G.actors.remove(this.pivot); disposeModel(this.pivot); }
}

// ------------------------------------------------------------------ drones
// Come up the drone lanes beside the tower, then home in on Corgi Lane
// (carriers: on a spot just over the roof beside her, where they let their
// lizard go, then fly off). A drone Super Corg is riding stops where it is.
const RAID_TYPES = ['drone1a', 'drone1b', 'drone1c', 'drone1f', 'drone1g', 'drone1h', 'drone1i', 'drone1j'];
class RaidDrone extends Obstacle {
    constructor(run, carrier) {
        // a carrier's passenger should be a lizard, not a mail carrier
        const keep = G.lizardsActive;
        if (carrier) G.lizardsActive = () => true;
        super('drone', 0, !!carrier, false, carrier ? 'drone4' : RAID_TYPES[Math.floor(Math.random() * RAID_TYPES.length)]);
        G.lizardsActive = keep;
        this.run = run;
        this.galaxy = true;
        this.carrier = !!carrier;
        this.fixedSpeed = 0; this.speedMult = 0; this.aims = false;
        const left = Math.random() < 0.5;
        this.side = left ? -1 : 1;
        // up the drone lane from below the view, to about roof height
        this.x = run.cx + this.side * (droneX() + rnd(-30, 30)) - this.w / 2;
        this.y = run.camY + SCREEN_HEIGHT + 40;
        if (this.y > STREET_Y - this.h - 20) {
            // the street's in view: come in low from the edge of the screen instead
            this.y = STREET_Y - this.h - rnd(160, 320);
            this.x = left ? -this.w - 30 : G.SCREEN_WIDTH + 30;
        }
        this.riseTo = carrier ? rnd(ROOF_Y - 300, ROOF_Y - 200) : rnd(ROOF_Y - 220, ROOF_Y + 160);
        this.rising = true;
        this.movingRight = !left;
        this.v = carrier ? rnd(150, 180) : rnd(105, 145);
        this.riseV = rnd(170, 210);
        this.bumpVx = 0;
    }
    update(obs, frameTime) {
        const dt = frameTime / 1000, run = this.run, c = G.corg;
        if (this.bossGrip) {
            // in the big lizard's fist: rotors racing, sputtering and throwing sparks
            this.wobbleTimer += this.wobbleSpeed * 4 * G.dt;
            this.rotation = Math.sin(performance.now() / 40) * 0.18 + Math.sin(performance.now() / 97) * 0.1;
            if (Math.random() < dt * 14) spawnParticles(this.x + this.w / 2 + rnd(-this.w * 0.4, this.w * 0.4), this.y + this.h * rnd(0.1, 0.5), ['#FFE070', '#FF9A3A', '#FFFFFF', '#6B6B6B'], 3);
            return;
        }
        if (this.held || this.thrown || this.bossShot) { this.wobbleTimer += this.wobbleSpeed * G.dt; return; }   // Super Corg (or KING KOMODZILLA) has it
        if (this.isFalling && this.fallVy < 6) this.fallVy = 9;   // never left hanging in the air
        // worn out by the big lizard: once he's had it for long enough, down it goes
        if (this.worn && !this.isFalling) {
            if (!this.rider) this.wear(dt);
            if (this.worn >= WEAR_MAX) { this.knock(this.side); return; }
        }
        // drill targets (level 11.5) just hover where they were put
        if (run.drillMode && !this.isFalling && !this.rising) {
            this.y = this.hoverY + Math.sin(performance.now() / 600 + this.side) * 10;
            super.update(obs, frameTime);
            return;
        }
        const free = !this.isFalling && !this.isGuidedDescending && (!c || c.ridingDrone !== this);
        if (free && G.gameState === 'PLAY') {
            let tx, ty;
            if (this.rising) {
                // straight up the side of the tower (faster while out of sight below)
                this.y -= this.riseV * (this.y > run.camY + SCREEN_HEIGHT ? 2 : 1) * dt;
                this.x += (run.cx + this.side * droneX() - this.w / 2 - this.x) * Math.min(1, dt * 1.5);
                if (this.y <= this.riseTo) this.rising = false;
                super.update(obs, frameTime);
                return;
            }
            if (this.leaving) { tx = this.side * 2 * G.SCREEN_WIDTH; ty = -600; }
            else if (this.carrier) { tx = run.laneX + this.side * 120; ty = ROOF_Y - this.h - 6; }
            else if (run.laneSafe) {
                // Lane's off the roof: hang about beside the tower for a while (ammo for the big lizard), then go home
                if (this.idleX == null) { this.idleX = rnd(220, 430); this.idleY = rnd(ROOF_Y - 140, ROOF_Y + 260); this.idleT = rnd(9, 13); }
                this.idleT -= dt;
                if (this.idleT <= 0 && !this.rider) this.leaving = true;
                tx = run.cx + this.side * this.idleX; ty = this.idleY;
            }
            else { tx = run.laneX; ty = ROOF_Y - 52 - this.h * 0.65; }
            const dx = tx - (this.x + this.w / 2), dy = ty - this.y, d = Math.hypot(dx, dy);
            const step = Math.min(d, this.v * dt * (this.leaving ? 2.2 : 1) * (this.rider && this.rider.isBoss ? 0.6 : 1));
            if (d > 0.5) { this.x += dx / d * step; this.y += dy / d * step; }
            // they're all after the same thing: whoever's further from it holds back, out of the others' rotors
            for (const o of obs) {
                if (o === this || !(o instanceof RaidDrone) || !o.alive || o.rising || o.held || this.leaving) continue;
                const ex = o.x + o.w / 2 - this.x - this.w / 2, ey = o.y - this.y, near = Math.hypot(ex, ey * 1.4) || 1;
                if (near > this.w * 0.95 || d < Math.hypot(tx - o.x - o.w / 2, ty - o.y)) continue;
                const push = Math.min(this.w * 0.95 - near, 210 * dt);
                this.x -= (Math.abs(ex) < 1 ? -this.side : ex / near) * push; this.y -= ey / near * push;
            }
            if (Math.abs(dx) > 8) this.movingRight = dx > 0;
            if (this.carrier && !this.leaving && d < 14) this.drop();
            if (this.leaving && (this.y < -this.h - 40 || this.x > G.SCREEN_WIDTH + 200 || this.x < -this.w - 200)) this.markedForDeletion = true;
            if (!this.carrier && !this.leaving && colliderect(this.getRect(), run.laneRect())) run.laneHit(this);
        }
        if (this.bumpVx) {
            this.x += this.bumpVx * G.dt;
            this.bumpVx *= Math.pow(0.97, G.dt);
        }
        super.update(obs, frameTime);
    }
    // let the lizard go over the roof, then head home
    drop() {
        const hanger = this.inner.userData.hanger;
        if (hanger) hanger.visible = false;
        this.carrier = false; this.leaving = true; this.dropped = true;
        const cl = new Climber(this.run, 'drop', { x: this.x + this.w / 2, y: this.y + this.h * 0.35 });
        this.run.add(cl);
        sfx.hiss();
    }
    // knocked out of the sky: Obstacle works the fall speed out from the street's
    // scroll speed, which is 0 up here, so set it ourselves
    kill() {
        const was = this.isFalling;
        super.kill();
        if (this.isFalling && !was) { this.fallVy = 9; this.rotationSpeed = this.rotationSpeed || 0.06; }
        if (this.rider && this.rider.drone === this) this.rider.dropOff && this.rider.dropOff();
    }
    // KING KOMODZILLA is heavy: a drone he's on wears out and drops after WEAR_MAX seconds
    wear(dt) {
        this.worn = (this.worn || 0) + dt;
        if (this.worn > WEAR_MAX * 0.45 && Math.random() < dt * 8) spawnParticles(this.x + this.w / 2 + rnd(-30, 30), this.y + this.h * 0.3, ['#6B6B6B', '#9A9A9A', '#3E3E3E'], 3);
        this.currentWobble = Math.sin(this.worn * (6 + this.worn * 5)) * this.worn * 2.5;
    }
    // knocked down: falls, tumbling, and smashes whatever it lands on
    knock(dir) {
        if (this.isFalling) return;
        this.kill();
        this.bumpVx = dir * 7;
        sfx.crash();
    }
    onHero() { return this.run.drillMode || !!(this.held || this.thrown); }
    get alive() { return !this.markedForDeletion && !this.isFalling && !this.leaving && !this.thrown; }
    getRect() {
        if (this.held || this.thrown || this.bossGrip || this.bossShot) return OFF;
        return this.body();
    }
    body() {
        if (this.dropped) { const hitY = this.y + this.currentWobble; return { x: this.x + this.w * 0.3, y: hitY + this.h * 0.05, w: this.w * 0.4, h: this.h * 0.35 }; }
        return Obstacle.prototype.getRect.call(this);
    }
}

// ------------------------------------------------------------------ the boss
// KING KOMODZILLA: a huge lizard who climbs the middle of the tower. Too big to
// grab: hit him with thrown balls, lizards and drones (or sploot a drone onto
// him). He dodges anything he sees coming, so ricochets are the way to get him.
// Each hit knocks him down the wall a little. Every few seconds he roars and
// calls a drone or a climber.
class Monitor {
    // states: climb (up the wall, in one of three lanes), leap (to a drone or
    // back to the wall), ride / hang (on top of / under a drone), fling (beaten)
    constructor(run) {
        this.run = run;
        this.type = 'mailman';
        this.isLizard = true;
        this.galaxy = true; this.isBoss = true;
        this.markedForDeletion = false; this.movingRight = false; this.currentWobble = 0;
        this.w = LIZ_W() * 1.95; this.h = LIZ_H() * 1.95;
        this.x = run.cx - this.w / 2; this.y = Math.min(run.camY + SCREEN_HEIGHT + 30, STREET_Y - this.h);
        this.spawnY = this.y;   // Lane's butt bump sends him all the way back down to here
        this.sway = 1;
        this.hp = BOSS_HP; this.maxHp = BOSS_HP;
        this.state = 'climb'; this.stun = 0; this.invuln = 0; this.t = 0;
        this.roarT = 5;
        this.lane = 0; this.offX = 0; this.dodgeCool = 0; this.hop = 0;
        this.droneLook = 3; this.rideCool = 2; this.safeT = 0;
        this.z = BOSS_Z.wall; this.face = 1;
        // phase 2 (from half health, once Lane is being lifted out): he hunts
        // Super Corg instead, grabbing whatever's near and throwing it at him
        this.hunt = false; this.throwT = 2; this.grip = null; this.laneLook = 0;
        this.pivot = new THREE.Group();
        this.inner = buildWalker(3, 2, 'king');
        this.inner.userData.shapeRate = 0.55;   // big, slow, heavy pulls (when his model didn't load)
        this.inner.scale.setScalar(this.h / 187);
        this.inner.position.y = -this.h / 2 + 10;
        // facing the wall he's climbing, like the little ones
        this.yaw = FACE_WALL;
        this.inner.rotation.y = FACE_WALL;
        this.pivot.add(this.inner);
        // a point in each fist, to hold what he grabs
        this.human = this.inner.userData.human;
        this.hands = this.human.userData.parts.arms.map(a => { const h = new THREE.Object3D(); h.position.set(0, -(a.sh.userData.hand || 24) - 3, 0); a.el.add(h); return h; });
        this.throwPose = 0;
        G.actors.add(this.pivot);
        sfx.bossRoar();
    }
    get alive() { return !this.markedForDeletion && this.state !== 'fling'; }
    get onDrone() { return this.state === 'ride' || this.state === 'hang'; }
    // where his middle goes in a lane at height y, like the little ones: the middle of the
    // face; the side lanes up a wing's face, then (once he's over the wing roof) up
    // the side of the main tower and the crown, side-on
    laneX(lane, y) {
        const cx = this.run.cx;
        if (!lane) return cx;
        y = y != null ? y : this.y;
        if (y + this.h * 0.8 > FLOOR_Y) return cx + lane * WING_X;
        return cx + lane * ((y + this.h * 0.5 > TOWER_TOP ? TOWER_HALF : CROWN_HALF) + this.w * 0.26);
    }
    get sideOn() { return this.state === 'climb' && this.lane !== 0 && this.y + this.h * 0.8 <= FLOOR_Y; }
    update(obs, frameTime) {
        const dt = frameTime / 1000, run = this.run;
        this.t += dt;
        if (this.invuln > 0) this.invuln -= dt;
        if (this.safeT > 0) this.safeT -= dt;
        if (this.state === 'fling') {
            this.vy += 1300 * dt; this.y += this.vy * dt; this.x += this.vx * dt;
            this.pivot.rotation.z += this.spin * dt;
            if (this.y > run.camY + SCREEN_HEIGHT + 400 || this.y > FALL_OUT) this.markedForDeletion = true;
            return;
        }
        if (this.dodgeCool > 0) this.dodgeCool -= dt;
        if (this.rideCool > 0) this.rideCool -= dt;
        this.roarT -= dt;
        if (this.roarT <= 0) {
            this.roarT = rnd(4, 6);
            sfx.bossRoar(); G.shake(10);
            spawnWord('HSSSSS!', this.x + this.w * 0.2, this.y - 40, 'boss');
            run.spawn('drone');
            // more to throw: a lizard comes up his lane
            if (this.hunt) run.add(new Climber(run, 'below', { lane: this.lane, climb: 80 }));
        }
        if (this.hunt && this.state !== 'leap') this.updateThrow(dt);
        if (this.throwPose > 0) this.throwPose -= dt;
        if (this.state === 'leap') return this.updateLeap(dt);
        // holding on with one hand while the other's busy: he stays put
        if ((this.grip || this.throwPose > 0) && this.state === 'climb' && !(this.slip > 0) && this.stun <= 0) return;
        if (this.onDrone) return this.updateDrone(dt);
        // ---- on the wall
        if (this.slip > 0) { const s = Math.min(this.slip, (this.slipV || 520) * dt); this.y += s; this.slip -= s; if (this.y > STREET_Y - this.h) { this.y = STREET_Y - this.h; this.slip = 0; } }
        else this.slipV = 0;
        if (this.stun > 0) { this.stun -= dt; return; }
        // he climbs faster as he gets angrier
        const c = G.corg, haste = this.y > run.camY + SCREEN_HEIGHT ? 3 : 1.14;
        if (this.hunt && c) {
            // phase 2: up or down the wall to stay level with Super Corg (never over the roof), in the lane nearest him
            const ty = Math.max(ROOF_Y + 30, Math.min(STREET_Y - this.h, c.y + c.h / 2 - this.h * 0.4));
            const sp = 75 * haste, up = Math.max(-sp, Math.min(sp, (this.y - ty) * 4));
            this.y -= climbStep(this.inner, up) * dt;
            this.laneLook -= dt;
            if (this.laneLook <= 0 && this.hop <= 0) { this.laneLook = rnd(2, 3.5); const off = c.x + c.w / 2 - run.cx; this.lane = Math.abs(off) < 160 ? 0 : Math.sign(off); }
        } else this.y -= climbStep(this.inner, (26 + (this.maxHp - this.hp) * 2) * haste) * dt;
        // he shifts between his three lanes, quicker when he dodges (a gentle sway only up the middle)
        const tx = this.laneX(this.lane) - run.cx;
        this.offX += (tx - this.offX) * Math.min(1, dt * (this.hop > 0 ? 7 : 3));
        if (this.hop > 0) this.hop -= dt;
        this.sway += ((this.lane === 0 ? 1 : 0) - this.sway) * Math.min(1, dt * 2);
        this.x = run.cx - this.w / 2 + this.offX + Math.sin(this.t * 0.9) * 20 * this.sway;
        // a drone in reach? jump on it (or grab it from below) and ride it up
        this.droneLook -= dt;
        if (this.droneLook <= 0) {
            this.droneLook = 0.5;
            const d = this.rideCool <= 0 && Math.random() < 0.5 && this.findDrone();
            if (d) this.leapTo(d);
        }
        // his hands are over the edge of her roof: at her
        if (!this.hunt && this.y <= ROOF_Y - this.h * 0.1) run.laneHit(this);
    }
    // phase 2: grab the nearest lizard or drone, hold it up, and throw it at Super Corg
    updateThrow(dt) {
        const run = this.run, c = G.corg;
        if (this.grip) {
            const g = this.grip, e = g.e;
            if (e.held || e.markedForDeletion || (e instanceof RaidDrone ? e.isFalling : e.state !== 'thrown')) { this.dropGrip(true); this.throwT = 1; return; }
            g.t += dt;
            if (c) this.face = Math.sign(c.x + c.w / 2 - (this.x + this.w / 2)) || this.face;
            // reach: the hand goes out to it, and it's yanked the rest of the way into his fist
            const hand = this.handAt(g.arm, e);
            const k = Math.min(1, g.t / GRIP_T.reach), pull = Math.max(0, (k - 0.45) / 0.55);
            const ease = pull * pull * (3 - 2 * pull);
            const jig = g.t > GRIP_T.reach ? Math.sin(g.t * 31) * 5 : 0;
            e.x = g.x0 + (hand.x - g.x0) * ease + jig; e.y = g.y0 + (hand.y - g.y0) * ease;
            if (e instanceof Climber && ease >= 1) e.z = hand.z;
            if (g.t >= GRIP_T.reach && !g.yelled) {
                g.yelled = true;
                const words = e instanceof Climber ? ['AAAH!', 'HELP!', 'LEMME GO!', 'NOT AGAIN!'] : ['BZZT!', 'MAYDAY!', 'ERROR 404!'];
                spawnWord(words[Math.floor(Math.random() * words.length)], e.x + e.w / 2 - 60, e.y - 50, 'grump');
                sfx.hiss();
            }
            if (g.t >= GRIP_T.hold && !g.warned) {
                // the wind-up: he locks eyes with Super Corg
                g.warned = true;
                sfx.bossRoar(); G.shake(4);
                spawnWord(['CATCH!', 'HEADS UP!', 'FETCH THIS!'][Math.floor(Math.random() * 3)], this.x + this.w * 0.3, this.y - 40, 'boss');
            }
            if (g.t >= GRIP_T.wind) {
                this.grip = null; e.bossGrip = false;
                run.bossThrow(e);
                this.throwT = rnd(2.6, 3.6); this.throwPose = 0.35; this.throwArm = g.arm;
            }
            return;
        }
        this.throwT -= dt;
        if (this.throwT > 0 || this.stun > 0 || !c || c.scripted) return;
        const e = this.findAmmo();
        if (!e) { this.throwT = 0.6; return; }
        if (e instanceof Climber) { if (e.drone) { e.drone.rider = null; e.drone = null; } e.state = 'thrown'; }
        else if (e.rider && e.rider !== this && e.rider.dropOff) e.rider.dropOff();
        e.bossGrip = true;
        if (c) this.face = Math.sign(c.x + c.w / 2 - (this.x + this.w / 2)) || this.face;
        // the arm nearer the camera once he's turned to Super Corg
        this.grip = { e, t: 0, x0: e.x, y0: e.y, arm: this.face > 0 ? 0 : 1 };
        sfx.hiss();
    }
    // where the thing in his fist goes (its middle round the hand), in px; z for a lizard
    handAt(arm, e) {
        const v = this.hands[arm].getWorldPosition(new THREE.Vector3());
        if (e instanceof Climber) return { x: v.x + G.SCREEN_WIDTH / 2 - e.w / 2, y: 450 - v.y - e.h * 0.42, z: v.z + 10 };
        const p = this.run.toPx(this.hands[arm]);
        return { x: p.x - e.w / 2, y: p.y - e.h * 0.35, z: 0 };
    }
    // lets go of whatever's in his fist: it falls away (or just goes back to normal if it's already gone)
    dropGrip(quiet) {
        if (!this.grip) return;
        const e = this.grip.e;
        this.grip = null; e.bossGrip = false;
        if (quiet || e.markedForDeletion || e.held) return;
        if (e instanceof Climber) e.fling(this.face); else e.knock(this.face);
    }
    // the throwing arm's pose for this moment of the grab (see models.js 'grab')
    grabPose() {
        const c = G.corg, g = this.grip;
        const sx = this.x + this.w / 2, sy = this.y + this.h * 0.3;
        // head and eyes on Super Corg
        let look = 0;
        if (c) look = Math.max(-0.6, Math.min(0.6, Math.atan2(sy - (c.y + c.h / 2), Math.abs(c.x + c.w / 2 - sx) + 1)));
        const angTo = (tx, ty) => Math.atan2(Math.abs(tx - sx), ty - sy);   // 0 down, PI/2 straight ahead, PI up
        const ease = (k) => k * k * (3 - 2 * k);
        if (!g) {
            // the follow-through
            const k = ease(1 - Math.max(0, this.throwPose) / 0.35);
            return { arm: this.throwArm, sh: 3.7 + (1.1 - 3.7) * Math.min(1, k * 2.5), el: 0.2, lean: -0.3, headZ: look, glare: 1, snarl: 1, eyeY: look };
        }
        const t = g.t, e = g.e;
        if (t < GRIP_T.reach) {
            // the hand shoots out toward it
            const k = ease(Math.min(1, t / (GRIP_T.reach * 0.6)));
            const a = angTo(e.x + e.w / 2, e.y + e.h / 2);
            return { arm: g.arm, sh: 0.6 + (a - 0.6) * k, el: 0.9 - 0.8 * k, shx: 0.15, lean: -0.1 * k, headZ: look * 0.5, glare: 0.3 };
        }
        if (t < GRIP_T.hold) {
            // holding it out in front, fist round its middle, while it fights to get free
            return { arm: g.arm, sh: 1.45 + Math.sin(t * 23) * 0.07, el: 0.55 + Math.sin(t * 17) * 0.05, lean: 0, headZ: look, glare: Math.min(1, (t - GRIP_T.reach) * 2), eyeY: look, snarl: 0.4 };
        }
        // the wind-up: slowly back over his shoulder, leaning back, glaring
        const k = ease(Math.min(1, (t - GRIP_T.hold) / (GRIP_T.wind - GRIP_T.hold)));
        return { arm: g.arm, sh: 1.45 + (3.7 - 1.45) * k, el: 0.55 + 0.5 * k, shx: 0.1 + 0.25 * k, lean: 0.28 * k, headZ: look, glare: 1, eyeY: look, snarl: 0.5 + 0.5 * k };
    }

    findAmmo() {
        const mx = this.x + this.w / 2, my = this.y + this.h / 2;
        let best = null, bd = 500;
        for (const e of this.run.enemies) {
            if (e === this || !e.alive || e.held || e.bossGrip || e.bossShot || e === this.drone) continue;
            if (e instanceof Climber && (e.state === 'thrown' || e.state === 'mount' || e.state === 'charge')) continue;
            const d = Math.hypot(e.x + e.w / 2 - mx, e.y + e.h / 2 - my);
            if (d < bd) { bd = d; best = e; }
        }
        return best;
    }
    // a free drone near enough to jump to
    findDrone(not) {
        const mx = this.x + this.w / 2, my = this.y + this.h / 2;
        let best = null, bd = 520;
        for (const d of this.run.enemies) {
            if (!(d instanceof RaidDrone) || d === not || !d.alive || d.held || d.thrown || d.carrier || d.rider || (d.worn || 0) > 1) continue;
            const dx = d.x + d.w / 2 - mx, dy = d.y + d.h / 2 - my;
            if (Math.abs(dy) > 360 || d.y > this.run.camY + SCREEN_HEIGHT) continue;
            const dist = Math.hypot(dx, dy);
            if (dist < bd) { bd = dist; best = d; }
        }
        return best;
    }
    leapTo(d) {
        this.dropGrip();
        // always up onto it (hanging off the bottom of one looks silly on someone his size)
        this.leap = { t: 0, dur: 0.6, x0: this.x, y0: this.y, drone: d, above: true };
        this.state = 'leap'; this.slip = 0; this.vShift = 0; this.stun = 0;
        this.face = Math.sign(d.x + d.w / 2 - (this.x + this.w / 2)) || 1;
        sfx.hiss();
        spawnWord(['MINE!', 'GOING UP!', 'HSSS!'][Math.floor(Math.random() * 3)], this.x + this.w * 0.3, this.y - 40, 'boss');
    }
    // back onto the wall, in whichever lane is nearest (or the one given)
    leapToWall(lane) {
        const run = this.run;
        this.dropGrip();
        if (this.drone) { this.drone.rider = null; this.drone = null; }
        const cxOff = this.x + this.w / 2 - run.cx;
        if (lane == null) lane = Math.max(-1, Math.min(1, Math.round(cxOff / MON_LANE)));
        // never back on the wall right at the top (that would hit Lane straight away)
        const y1 = Math.max(ROOF_Y - this.h * 0.1 + 40, this.y + 30);
        const x1 = this.laneX(lane, y1) - this.w / 2;
        this.leap = { t: 0, dur: 0.55, x0: this.x, y0: this.y, x1, y1, lane };
        this.state = 'leap';
        this.rideCool = 2.5; this.safeT = 1.5;
        this.face = Math.sign(x1 - this.x) || this.face;
        sfx.hiss();
    }
    updateLeap(dt) {
        const L = this.leap;
        L.t += dt;
        const k = Math.min(1, L.t / L.dur);
        let x1 = L.x1, y1 = L.y1;
        if (L.drone) {
            const d = L.drone;
            // it got knocked out or grabbed while he was in the air: back to the wall
            if (!d.alive || d.held || d.thrown || (d.rider && d.rider !== this)) { L.drone = null; return this.leapToWall(); }
            x1 = d.x + d.w / 2 - this.w / 2;
            y1 = L.above ? d.y + d.h * 0.2 - this.h : d.y + d.h * 0.5;
            d.rider = this;   // called it
        }
        this.x = L.x0 + (x1 - L.x0) * k;
        this.y = L.y0 + (y1 - L.y0) * k - Math.sin(k * Math.PI) * 120;
        if (k < 1) return;
        if (L.drone) {
            this.drone = L.drone; this.state = L.above ? 'ride' : 'hang';
            this.drone.worn = this.drone.worn || 0.001;
            G.shake(6); sfx.thwack();
        } else {
            this.state = 'climb'; this.lane = L.lane;
            this.sway = this.lane === 0 ? 1 : 0;
            this.offX = this.x + this.w / 2 - this.run.cx - Math.sin(this.t * 0.9) * 20 * this.sway;
        }
    }
    updateDrone(dt) {
        const d = this.drone, run = this.run;
        if (!d || !d.alive || d.held || d.thrown) return this.leapToWall();
        d.wear(dt);
        const dc = d.x + d.w / 2;
        this.x = dc - this.w / 2;
        this.y = this.state === 'ride' ? d.y + d.h * 0.2 - this.h + d.currentWobble : d.y + d.h * 0.5 + d.currentWobble;
        this.face = d.movingRight ? 1 : -1;
        // it's giving out: get off before it drops (to another drone if one's close)
        if (d.worn >= BOSS_LEAVE) {
            spawnWord('WHOA!', this.x + this.w * 0.3, this.y - 40, 'boss');
            const next = this.findDrone(d);
            d.rider = null; this.drone = null;
            if (next && Math.random() < 0.6) this.leapTo(next); else this.leapToWall();
            return;
        }
        // carried right up to her: onto the roof and at her
        if (!this.hunt && Math.abs(dc - run.laneX) < 220 && d.y < ROOF_Y + 40) {
            this.drone = null; d.rider = null; this.state = 'climb';
            d.knock(Math.sign(dc - run.laneX) || 1);
            run.laneHit(this);
        }
    }
    get onWall() { return this.state === 'climb' && this.stun <= 0 && this.dodgeCool <= 0 && this.hop <= 0; }
    // no sharper than the little lizards: from the wall only, one lane over, and only if the throw will miss him there
    dodge(hitX, shot, pad) {
        if (!this.onWall) return false;
        const r = this.body();
        let opts = (this.lane === 0 ? [-1, 1] : [0]).filter(l => !predictHit(shot, { x: r.x + this.laneX(l) - this.laneX(this.lane), y: r.y, w: r.w, h: r.h }, 0, pad));
        if (!opts.length) return false;
        opts.sort((a, b) => Math.abs(this.laneX(b) - hitX) - Math.abs(this.laneX(a) - hitX));
        this.lane = opts.length > 1 && Math.random() > 0.75 ? opts[1] : opts[0];
        this.hop = 0.45; this.dodgeCool = BOSS_REACT.cool;
        sfx.hiss();
        spawnWord(['TOO SLOW!', 'MISSED ME!', 'HSSS!'][Math.floor(Math.random() * 3)], this.x + this.w * 0.3, this.y - 40, 'boss');
        return true;
    }
    // Lane's butt bump sends him back down the wall (off any drone)
    bumped() {
        if (this.drone) { this.drone.rider = null; this.drone = null; }
        if (this.state !== 'climb') { this.state = 'climb'; this.lane = 0; this.sway = 1; this.offX = this.x + this.w / 2 - this.run.cx; this.y = Math.max(this.y, ROOF_Y - this.h * 0.35); }
        // all the way back down to where he started, fast
        this.slip = Math.max(300, this.spawnY - this.y); this.slipV = 1100;
        this.stun = this.slip / 1100 + 0.6; sfx.bossHit();
        spawnWord('WHOOOA!', this.x + this.w * 0.3, this.y - 40, 'boss');
    }
    damage(n) {
        if (this.invuln > 0 || this.state === 'fling') return;
        this.hp = Math.max(0, this.hp - n);
        this.invuln = 0.7;
        if (this.hp > 0 && this.hp <= this.maxHp / 2 && !this.run.phase2) this.run.startPhase2();
        // knocked down the wall (off a drone and back onto the wall, lower down), away from the roof
        const knock = this.h * BOSS_KNOCK;
        if (this.hp > 0 && this.grip) this.dropGrip();   // hit mid-wind-up: he drops it
        if (this.hp > 0) {
            if (this.state === 'climb') { this.slip = Math.max(this.slip || 0, knock); this.vShift = 0; }
            else if (this.onDrone) { this.leapToWall(); this.leap.y1 = Math.min(STREET_Y - this.h, this.leap.y1 + knock); }
            else if (this.state === 'leap' && !this.leap.drone) this.leap.y1 = Math.min(STREET_Y - this.h, this.leap.y1 + knock);
        }
        sfx.bossHit(); G.shake(8);
        spawnParticles(this.x + this.w / 2, this.y + this.h * 0.2, ['#8D4645', '#DA6A5C', '#EBD188'], 30);
        if (this.hp <= 0) {
            if (this.drone) { this.drone.rider = null; this.drone = null; }
            this.dropGrip();
            this.state = 'fling';
            const c = G.corg;
            const dir = c ? Math.sign(this.x + this.w / 2 - (c.x + c.w / 2)) || 1 : 1;
            this.vx = dir * 160; this.vy = -380; this.spin = -dir * 2.5;
            this.yaw = this.inner.rotation.y = dir > 0 ? FACE_RIGHT : FACE_LEFT;
            sfx.bossRoar();
            spawnWord('NOOOO!', this.x + this.w * 0.2, this.y - 40, 'boss');
            this.run.onBossDown();
        }
    }
    // a falling drone landing on him hurts (but not the worn-out one he just jumped off).
    // Any one thing only ever hurts him once, for 1: a thrown drone that hit him
    // doesn't get a second go when it falls on him.
    kill(src) {
        if (this.safeT > 0 || (src && src.hitBoss)) return;
        if (src) src.hitBoss = true;
        this.damage(1);
    }
    onHero() { return this.state === 'fling'; }
    draw(dtSec) {
        const onWall = this.state === 'climb', side = this.sideOn;
        this.z += ((side ? BOSS_Z.side : onWall ? BOSS_Z.wall : BOSS_Z.drone) - this.z) * Math.min(1, dtSec * 6);
        this.pivot.position.set(wx(this.x + this.w / 2), wy(this.y + this.h / 2), this.z);
        this.pivot.visible = this.state === 'fling' || !(this.invuln > 0 && Math.floor(performance.now() / 80) % 2 === 0);
        if (this.state !== 'fling') {
            const busy = this.grip || this.throwPose > 0;
            this.pivot.rotation.z = onWall && this.stun <= 0 && !busy ? (this.inner.userData.climbSway || 0) * 0.05 : 0;
            // turned side-on to throw
            // facing the wall up a face; side-on, toward the tower, up its side
            const target = side && !busy ? (this.lane < 0 ? 0 : -Math.PI) : onWall && !busy ? FACE_WALL : this.face > 0 ? FACE_RIGHT : FACE_LEFT;
            this.yaw += (target - this.yaw) * Math.min(1, dtSec * 8);
            this.inner.rotation.y = this.yaw;
        }
        const grabbing = this.state !== 'fling' && (this.grip || this.throwPose > 0);
        this.human.userData.grabPose = grabbing ? this.grabPose() : null;
        const pose = this.state === 'fling' || this.state === 'leap' ? 'leap' : grabbing ? 'grab' : this.stun > 0 ? 'hiss'
            : this.state === 'ride' ? 'stalk' : this.state === 'hang' ? 'hang' : 'wallclimb';
        this.inner.userData.update(dtSec, pose);
    }
    getRect() {
        if (this.state === 'fling') return OFF;
        return this.body();
    }
    body() {
        return { x: this.x + this.w * 0.18, y: this.y + this.h * 0.05, w: this.w * 0.64, h: this.h * 0.9 };
    }
    remove() { if (this.drone) this.drone.rider = null; G.actors.remove(this.pivot); disposeModel(this.pivot); }
}

// ------------------------------------------------------------------ the level
// hooks: banner(text), bossBar(name or null, fraction), laneDown(), win(),
// music(track), portrait (Corgi Lane's face, a data URL)
export class GalaxyRun {
    constructor(scene, hooks) {
        this.scene = scene;
        this.hooks = hooks || {};
        this.group = new THREE.Group();
        scene.add(this.group);
        this.buildStage();
        // Corgi Lane
        this.lane = buildCorgi({ lane: true });
        this.lane.scale.setScalar(0.8);
        this.group.add(this.lane);
        this.laneHP = LANE_HP;
        this.laneX = this.cx;
        this.laneFace = -1; this.laneYaw = FACE_LEFT;
        this.bump = null; this.hurtT = 0; this.t = 0;
        this.enemies = [];
        this.waveIdx = -1;
        this.phase = 'intro'; this.timer = 0.6;
        this.queue = []; this.spawnT = 0;
        this.monitor = null;
        // grab and throw
        this.held = null;           // { kind: 'ball' | 'lizard' | 'drone', obj }
        this.shots = [];            // things in flight
        this.shiftWas = false;
        this.lastHP = G.currentHealth;
        this.makeCrate();
        this.task = null;           // Lane fetching a ball to toss: { phase, t }
        this.refillT = 1.5;
        this.threatSide = 0; this.threatT = 0;
        this.makeHUD();
        // her roof is solid ground, unless the hero holds DOWN to drop through it
        G.surfaceAt = (x) => (!G.keys.down && Math.abs(x - this.cx) < ROOF_HALF + 12 ? ROOF_Y : null);
        // the hero flies anywhere from the roof down to the street and the view follows him
        this.camY = 0;
        G.floorPy = STREET_Y;
        G.fallFloor = FALL_OUT;
        this.alertT = 0; this.alertOn = false;
        this.bossShots = [];        // things KING KOMODZILLA has thrown at Super Corg
        this.boneT = 12; this.boneSide = 1;
        // Super Corg's drills (level 11.5): no waves, just practice on the roof (see drillStart)
        if (this.hooks.drill) { this.drillMode = true; this.phase = 'drill'; this.drill = { step: 'idle' }; }
        // a retry after reaching KING KOMODZILLA starts here, with the chopper already on the scene
        if (this.hooks.fromCheckpoint) {
            this.fromCheckpoint = true;
            this.waveIdx = WAVES.length - 1;
            this.phase = 'break'; this.timer = 2.6; this.bigBanner = false;
            this.startChopper(true);
        }
    }
    get cx() { return (G.SCREEN_WIDTH || 1600) / 2; }
    // Super Corg starts on the roof beside her
    placeHero(c) {
        c.x = Math.min(this.cx + 64, this.cx + ROOF_HALF - c.w * 0.5); c.y = ROOF_Y - c.h; c.velocity = 0; c.facing = 1;
        c.onTruck = null; c.ridingDrone = null;
    }

    buildStage() {
        const g = this.group;
        // the tower, sized so its crown roof is ROOF_Y and the wing roofs are
        // the floor; squashed front to back so the actors sit right in front of it
        const tower = buildWeeklyGalaxy();
        tower.scale.set(TS, TS, TS * 0.35);
        tower.position.set(0, wy(FLOOR_Y) - 610 * TS, -40);
        g.add(tower);
        this.buildStreet();
        // the city far below, lost in the haze
        let seed = 11;
        const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
        const cols = [0xB9A8C9, 0xA99BBF, 0xC4B3C8, 0x9D93B5];
        for (let i = 0; i < 70; i++) {
            const w = 160 + r() * 360, top = -1250 + r() * 750, z = -3600 - r() * 2600, x = -5200 + r() * 10400;
            const m = B(g, cols[i % cols.length], w, 1400, 160 + r() * 200, x, top - 700, z);
            m.userData.noHull = true;
        }
        // a few clouds drifting past at roof height, in front of the skyline
        this.clouds = [];
        const cm = toon(0xFFFFFF);
        for (let i = 0; i < 6; i++) {
            const c = buildCloud(cm, 75 + r() * 45, i);
            c.position.set(-2400 + i * 900, -150 + r() * 650, -1400 - r() * 900);
            c.userData.v = 18 + r() * 24;
            g.add(c);
            this.clouds.push(c);
        }
    }

    // the street at the foot of the tower: sidewalk, curb and road, a few street
    // props, two shorter neighbours, and the ground running back under the skyline
    buildStreet() {
        const g = this.group, ws = wy(STREET_Y);
        B(g, 0xCFC3C9, 24000, 6, 9000, 0, ws - 22, -4700).userData.noHull = true;   // distant ground in the haze
        B(g, 0xE3D6BE, 9000, 14, 300, 0, ws - 7, 0);           // sidewalk
        B(g, 0xC4B394, 9000, 20, 16, 0, ws - 4, 156);          // curb
        B(g, 0x77707C, 9000, 10, 1600, 0, ws - 12, 960);       // road
        for (let x = -4400; x <= 4400; x += 260) B(g, 0xEBD188, 120, 2, 12, x, ws - 6, 620);
        for (let x = -4400; x <= 4400; x += 150) B(g, 0xD5C7AC, 3, 2, 300, x, ws, 0);   // sidewalk joints
        const props = [[-640, 'lamp'], [640, 'lamp'], [-1150, 'lamp'], [1150, 'lamp'], [-860, 'tree'], [880, 'tree'], [-520, 'hydrant'], [540, 'mailbox']];
        for (const [x, kind] of props) {
            const m = kind === 'lamp' ? buildStreetLamp(false) : kind === 'tree' ? buildTree() : kind === 'hydrant' ? buildHydrant() : buildMailbox();
            m.position.set(x, ws, kind === 'lamp' ? 120 : 90);
            m.scale.setScalar(kind === 'lamp' ? 1.5 : 1.3);
            if (kind === 'lamp' && x > 0) m.rotation.y = Math.PI;
            g.add(m);
        }
        // the neighbours: a brick block and a teal one, much shorter than the Galaxy
        for (const [side, col, hgt] of [[-1, 0xB9765E, 980], [1, 0x7FA89A, 860]]) {
            const bx = side * 1500, bz = -420;
            B(g, col, 700, hgt, 380, bx, ws + hgt / 2, bz);
            B(g, 0xE3D6BE, 720, 22, 400, bx, ws + hgt + 11, bz);
            for (let r = 0; r < Math.floor(hgt / 150) - 1; r++) for (let c = 0; c < 4; c++)
                B(g, 0xFFE7A0, 70, 90, 6, bx - 240 + c * 160, ws + 200 + r * 150, bz + 192);
            B(g, 0x5E4A44, 140, 150, 8, bx, ws + 75, bz + 193);          // door
        }
    }

    // ---- the Weekly Galaxy news chopper
    // modes: station (hovering at one side, reporting), rescue (in over the
    // roof to lift Lane out), outro (alongside Super Corg on the roof at the end)
    startChopper(instant) {
        if (this.chopper) return;
        setItem('cc3d_chopper', '1');     // from now on it circles the tower on the overworld map
        const m = buildNewsChopper();
        m.scale.setScalar(CHOPPER_SCALE);
        this.group.add(m);
        const people = this.buildReporters(m);
        this.chopper = Object.assign({ m, mode: 'station', side: -1, face: 1, sx: 1, t: 0, swapT: rnd(16, 20), lineQ: [], idleT: 4, flashT: 2.5, camUp: 0, pick: {}, bubble: null, gapT: 0.5 }, people);
        const st = this.chopperStation(-1);
        if (instant) m.position.copy(st);
        else { m.position.set(st.x - 1500, st.y + 200, st.z); this.newsSay(NEWS_INTRO); }
    }
    // the reporters (and a seat for Lane), on the same corgi as Super Corg and Lane,
    // standing in the door facing us
    buildReporters(m) {
        const door = m.userData.door, DARK = 0x3E3236;
        const add = (opts, x) => { const c = buildCorgi(opts); c.scale.setScalar(0.78); c.rotation.y = -Math.PI / 2; c.position.set(x, 0, 0); door.add(c); return c; };
        // Chief Furry White: greying, with an editor's green eyeshade, round
        // glasses, bushy brows, shirt and tie, and a microphone
        const chief = add({ who: 'chief', fur: 0xB8693E, cream: 0xE6DFD6 }, -52);
        if (!chief.userData.made) {
            const h = chief.userData.head, b = chief.userData.body;
            const band = Tor(h, 0x3F7A4E, 20.5, 2.2, -1, 13, 0); band.rotation.x = Math.PI / 2;
            const visor = B(h, 0x7CC98A, 17, 1.8, 32, 19, 15, 0); visor.rotation.z = -0.4;
            for (const sd of [-1, 1]) {
                const gl = Tor(h, DARK, 5.4, 1.1, 16.6, 6, sd * 19.4); gl.rotation.y = sd > 0 ? 0.64 : Math.PI - 0.64;
                const br = B(h, 0xF4F1EC, 9, 3.4, 4, 15.5, 11.8, sd * 17.5); br.rotation.y = -sd * 0.64;
            }
            Rod(h, DARK, 0.9, [19, 7, -15], [22.5, 8, 0]); Rod(h, DARK, 0.9, [22.5, 8, 0], [19, 7, 15]);
            const col = Tor(b, 0xFFFFFF, 15.5, 3.6, 44, 12, 0); col.rotation.y = Math.PI / 2; col.rotation.x = 0.35;
            const tie = B(b, 0x3F6FB0, 3.5, 22, 8, 65.5, -6, 0); tie.rotation.z = 0.15;
            S(b, 0x3F6FB0, 3, 4, 5, 64, 7, 0);
            const mic = Grp(h, 36, -20, 12); mic.rotation.z = 0.55; mic.rotation.x = -0.3;
            Cy(mic, DARK, 1.8, 2.2, 16, 0, 0, 0, 8);
            B(mic, 0xD9735E, 6.5, 5, 6.5, 0, 4, 0);
            S(mic, 0x8A8A8A, 4.6, 4.6, 4.6, 0, 10, 0);
        }
        // Timmy Olsnout: bright ginger, freckles, newsboy cap, red bow tie, and
        // his camera on a strap (up to his eye for a picture)
        const cub = add({ who: 'timmy', fur: 0xE8904A, cream: 0xFAE8C4 }, 46);
        let camChest, camFace;
        const camera = (g) => { B(g, DARK, 8, 12, 18, 0, 0, 0); const l = Cy(g, 0x55505A, 4.5, 5.2, 9, 7, 0, 0, 10); l.rotation.z = -Math.PI / 2; B(g, 0xD8D8D8, 5, 4, 7, 0, 8, -4); };
        if (cub.userData.made) {
            camChest = Grp(); camera(camChest);
            cub.userData.pin(camChest, 'chest', 0.58, -0.36, 0.42); camChest.rotation.y = -0.42;
            camFace = Grp(); camera(camFace); camFace.visible = false;
            cub.userData.pin(camFace, 'head', 0.98, 0.32, 0.2);
        } else {
            const h = cub.userData.head, b = cub.userData.body;
            S(h, 0x7C8DA6, 22.5, 9, 22.5, -3, 17, 0);
            S(h, 0x66768E, 12, 2.4, 19, 17, 13.5, 0);
            S(h, 0x66768E, 3, 2.2, 3, -3, 26, 0);
            for (const [fx, fz] of [[33, 6], [32.5, -6], [31, 8.5], [31, -8.5]]) S(h, 0xB8683A, 1.2, 1.2, 1.2, fx, -3, fz);
            for (const sd of [-1, 1]) { const wg = Co(b, 0xD0283E, 4.6, 10, 64, 14, sd * 5.5); wg.rotation.x = sd * Math.PI / 2; }
            S(b, 0xB01E30, 2.8, 2.8, 2.8, 64.5, 14, 0);
            const strap = Tor(b, 0x5E4A44, 17, 1.2, 46, 6, 0); strap.rotation.y = Math.PI / 2; strap.rotation.x = 0.6;
            camChest = Grp(b, 70, -6, 0); camera(camChest);
            camFace = Grp(h, 41, 4, 0); camera(camFace); camFace.visible = false;
        }
        const lanePass = add({ lane: true }, -3);
        lanePass.visible = false;
        // (their models stand at an angle: turned so that the rest of them is indoors, looking at us)
        for (const [c, turn] of [[chief, -0.42], [cub, 0.42], [lanePass, 0.5]]) if (c.userData.made) {
            c.userData.still = true; c.scale.setScalar(0.72);
            c.rotation.y += turn; c.userData.head.rotation.y = -turn;
        }
        if (lanePass.userData.made) lanePass.position.set(2, 0, 16);
        addOutlines(door);
        return { chief, cub, lanePass, camChest, camFace };
    }
    // world <-> play-field px through the camera, for a thing at depth z
    camK(z) { return G.camera.position.z / (G.camera.position.z - z); }
    // the world spot at depth z that shows up where play-field point (px, py) does
    pxToWorld(px, py, z, camWorldY) {
        const k = this.camK(z), cy = camWorldY != null ? camWorldY : -this.camY;
        return new THREE.Vector3((px - G.SCREEN_WIDTH / 2) / k, cy + ((450 - py) - cy) / k, z);
    }
    chopperStation(side) {
        const SW = G.SCREEN_WIDTH;
        return this.pxToWorld(side < 0 ? 360 : SW - 360, this.camY + (side < 0 ? 330 : 395) + Math.sin(this.t * 0.8) * 14, NEWS_Z);
    }
    toPx(obj) {
        const v = obj.getWorldPosition(new THREE.Vector3());
        const k = this.camK(v.z), cy = G.camera.position.y;
        return { x: v.x * k + G.SCREEN_WIDTH / 2, y: 450 - (cy + (v.y - cy) * k) };
    }
    // where the chopper's root has to be for one of its parts to be at `want`
    chopperFor(part, want) { const m = this.chopper.m; return want.sub(part.getWorldPosition(new THREE.Vector3()).sub(m.position)); }
    // queue lines (urgent ones cut in)
    newsSay(lines, urgent) {
        const C = this.chopper;
        if (!C) return;
        if (urgent) { C.lineQ = lines.slice(); this.clearBubble(); C.gapT = 0.1; }
        else if (C.lineQ.length < 2) C.lineQ.push(...lines);
        C.idleT = Math.max(C.idleT, 4);
    }
    showLine(ln) {
        const C = this.chopper, [who, text, flash] = ln;
        this.clearBubble();
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: speechTex(who, text), transparent: true, depthWrite: false, depthTest: false }));
        sp.renderOrder = 50;
        this.group.add(sp);
        C.bubble = { sp, who, t: 0, dur: 1.4 + text.length * 0.045 };
        if (flash) this.cameraFlash();
    }
    clearBubble() {
        const C = this.chopper, b = C && C.bubble;
        if (!b) return;
        this.group.remove(b.sp); b.sp.material.map.dispose(); b.sp.material.dispose();
        C.bubble = null;
    }
    speakerPx(who) {
        const C = this.chopper, c = G.corg;
        if (who === 'corg') return c ? { x: c.x + c.w / 2, y: c.y - 6 } : { x: this.cx, y: ROOF_Y - 150 };
        const head = who === 'chief' ? C.chief.userData.head : who === 'cub' ? C.cub.userData.head : (this.laneAboard ? C.lanePass.userData.head : this.lane.userData.head);
        const p = this.toPx(head);
        return { x: p.x, y: p.y - 30 };
    }
    // the bubble sits over whoever's talking, kept on screen and clear of the HUD boxes up top
    // (Lane's hearts hang lower on the right, so everything does there)
    placeBubble(dt) {
        const b = this.chopper.bubble;
        b.t += dt;
        const W = 330, H = 155, p = this.speakerPx(b.who);
        const px = Math.max(W / 2 + 12, Math.min(G.SCREEN_WIDTH - W / 2 - 12, p.x));
        const py = Math.max(this.camY + (px > G.SCREEN_WIDTH - 310 - W / 2 ? 178 : 96) + H / 2, Math.min(this.camY + SCREEN_HEIGHT - 120 - H / 2, p.y - H / 2));
        const z = 90, k = this.camK(z), cy = G.camera.position.y;
        const pop = Math.min(1, b.t * 7);
        b.sp.position.set((px - G.SCREEN_WIDTH / 2) / k, cy + ((450 - py) - cy) / k, z);
        b.sp.scale.set(W / k * pop, H / k * pop, 1);
        b.sp.material.opacity = Math.max(0, Math.min(1, (b.dur - b.t) * 4));
    }
    updateLines(dt) {
        const C = this.chopper;
        if (C.bubble) {
            this.placeBubble(dt);
            if (C.bubble.t >= C.bubble.dur) { this.clearBubble(); C.gapT = 0.35; }
            return;
        }
        if (C.gapT > 0) { C.gapT -= dt; return; }
        if (C.lineQ.length) { this.showLine(C.lineQ.shift()); return; }
        if (C.mode !== 'station' || this.phase === 'won' || this.phase === 'outro' || this.phase === 'done') return;
        C.idleT -= dt;
        if (C.idleT <= 0) {
            C.idleT = rnd(5, 7.5);
            const key = this.phase2 ? 'p2' : this.phase === 'boss' ? 'boss' : 'wave';
            const pool = key === 'p2' ? NEWS_PHASE2 : key === 'boss' ? NEWS_BOSS : NEWS_WAVE;
            C.pick[key] = (C.pick[key] || 0) + 1;
            C.lineQ.push(...pool[(C.pick[key] - 1) % pool.length]);
        }
    }
    cameraFlash() {
        const C = this.chopper;
        C.camFace.visible = true; C.camChest.visible = false; C.camUp = 0.7;
        const f = C.m.userData.flashMesh;
        if (f.parent !== C.camFace) { C.camFace.add(f); f.position.set(10, 2, 0); }
        C.m.userData.flash();
        sfx.click();
    }
    // once she's aboard, Lane lobs Super Corg a tennis ball underhand every few seconds:
    // a gentle arc right to him, easy to catch (SHIFT) and throw at the big lizard
    chopperToss(dt) {
        const C = this.chopper, c = G.corg;
        if (!this.laneAboard || this.phase !== 'boss' || C.mode !== 'station' || !c || c.scripted || G.gameState !== 'PLAY') return;
        if (this.held || this.shots.some(s => s.chop)) { C.tossT = Math.max(C.tossT || 0, 1.5); return; }
        C.tossT = (C.tossT == null ? 2 : C.tossT) - dt;
        if (C.tossT > 0) return;
        C.tossT = rnd(4, 5.5);
        const from = this.toPx(C.lanePass);
        from.y -= 30;
        const tx = c.x + c.w / 2, ty = c.y + c.h * 0.3;
        if (Math.hypot(tx - from.x, ty - from.y) < 120) return;
        const T = Math.max(0.9, Math.min(1.5, Math.hypot(tx - from.x, ty - from.y) / 700)), g = THROW_GRAVITY.ball;
        const m = buildTennisBall(BALL_R);
        this.group.add(m);
        const dir = Math.sign(tx - from.x) || 1;
        this.shots.push({ kind: 'ball', lane: true, chop: true, obj: m, x: from.x, y: from.y, vx: (tx - from.x) / T, vy: (ty - from.y) / T - 0.5 * g * T,
            t: 0, hits: new Set(), seen: new Set(), combo: 0, target: null, homeT: 0, spin: dir * 6 });
        sfx.toss();
        if (Math.random() < 0.4) this.newsSay([['lane', ['Catch, Super Corg!', 'Heads up!', 'Here, use this!'][Math.floor(Math.random() * 3)]]]);
    }
    updateChopper(dt) {
        const C = this.chopper;
        if (!C) return;
        C.t += dt;
        const m = C.m;
        let target, face = C.face, speed = 1.1;
        if (C.mode === 'rescue') { target = this.updateRescue(dt); speed = 1.8; }
        else if (C.mode === 'outro') { target = this.updateOutro(dt); face = 1; speed = 1.6; }
        else {
            C.swapT -= dt;
            if (C.swapT <= 0) { C.side = -C.side; C.swapT = rnd(16, 20); }
            target = this.chopperStation(C.side); face = C.side < 0 ? 1 : -1;
        }
        C.face = face;
        m.position.x += (target.x - m.position.x) * Math.min(1, dt * speed);
        m.position.y += (target.y - m.position.y) * Math.min(1, dt * speed * 1.5);
        m.position.z += (target.z - m.position.z) * Math.min(1, dt * 2);
        // turning round: mirrored to face the other way (the logo stays readable)
        C.sx += (face - C.sx) * Math.min(1, dt * 3);
        const sx = Math.abs(C.sx) < 0.06 ? 0.06 * (Math.sign(C.sx) || 1) : C.sx;
        m.scale.set(CHOPPER_SCALE * sx, CHOPPER_SCALE, CHOPPER_SCALE);
        m.userData.sign.scale.x = sx < 0 ? -1 : 1;
        m.rotation.z = Math.max(-0.18, Math.min(0.18, -(target.x - m.position.x) * 0.0005 * Math.sign(sx)));
        m.userData.update(dt);
        const talking = C.bubble ? C.bubble.who : null;
        C.chief.userData.update(dt, talking === 'chief' ? 'talk' : 'stand');
        C.cub.userData.update(dt, talking === 'cub' ? 'talk' : 'stand');
        if (C.lanePass.visible) C.lanePass.userData.update(dt, talking === 'lane' ? 'talk' : 'stand');
        this.chopperToss(dt);
        // Timmy snaps away
        if (C.camUp > 0) { C.camUp -= dt; if (C.camUp <= 0) { C.camFace.visible = false; C.camChest.visible = true; } }
        C.flashT -= dt;
        if (C.flashT <= 0) { C.flashT = rnd(2.5, 4.5); this.cameraFlash(); }
        this.updateLines(dt);
    }
    // ---- phase 2 and the rescue: at half health KING KOMODZILLA gives up on Lane
    // and goes after Super Corg, and the chopper comes in for her
    startPhase2() {
        if (this.phase2) return;
        this.phase2 = true;
        this.laneSafe = true;          // nothing can hurt her from now on
        const m = this.monitor;
        if (m) { m.hunt = true; m.throwT = 2.4; if (m.state === 'climb') { m.slip = 420; m.stun = 1.2; } }
        if (this.hooks.banner) this.hooks.banner(BOSS_NAME + ' IS FURIOUS!', 2200);
        if (!this.chopper) this.startChopper(true);
        const C = this.chopper;
        C.mode = 'rescue'; C.rs = { step: 'fly', t: 0, len: 0 };
        this.rescueX = this.cx + 95;     // she trots over to where the ladder comes down
        this.task = null; this.mouthBall.visible = false;
        this.newsSay(NEWS_RESCUE, true);
    }
    updateRescue(dt) {
        const C = this.chopper, R = C.rs, ud = C.m.userData;
        R.t += dt;
        // the top of the ladder a little way above her roof, beside the trophy, in front of everything
        const want = new THREE.Vector3(wx(this.rescueX), wy(ROOF_Y - 115), 110);
        const lw = ud.ladder.getWorldPosition(new THREE.Vector3());
        const target = this.chopperFor(ud.ladder, want.clone());
        const need = Math.max(0, (lw.y - wy(ROOF_Y - 4)) / CHOPPER_SCALE);
        if (R.step === 'fly') {
            if (Math.hypot(lw.x - want.x, lw.y - want.y) < 30 || R.t > 4.5) { R.step = 'lower'; R.t = 0; sfx.toss(); }
        } else if (R.step === 'lower') {
            R.len = Math.min(need, R.len + 420 * dt);
            if (R.len >= need - 1 && Math.abs(this.laneX - this.rescueX) < 4 && !this.bump) { R.step = 'climb'; R.t = 0; this.laneClimb = { t: 0 }; }
        } else if (R.step === 'climb') {
            R.len = need;
            if (R.t >= 1.6) { R.step = 'up'; R.t = 0; this.boardLane(); }
        } else if (R.step === 'up') {
            R.len = Math.max(0, R.len - 600 * dt);
            if (R.len <= 0) {
                C.mode = 'station'; C.swapT = rnd(16, 20);
                C.side = this.monitor && this.monitor.x + this.monitor.w / 2 < this.cx ? 1 : -1;
            }
        }
        ud.setLadder(R.len);
        return target;
    }
    boardLane() {
        if (this.laneAboard) return;
        this.laneClimb = null; this.laneAboard = true;
        this.lane.visible = false;
        this.chopper.lanePass.visible = true;
        this.updateHUD();
        sfx.collect();
        if (this.hooks.banner) this.hooks.banner('LANE IS SAFE!', 1800);
        this.newsSay(NEWS_ABOARD, true);
    }
    // Things KING KOMODZILLA throws fly at where Super Corg was. They hurt if they
    // hit him, but he can grab one out of the air (SHIFT) and throw it back.
    bossThrow(e) {
        const c = G.corg;
        const sx = e.x + e.w / 2, sy = e.y + e.h / 2;
        const tx = c ? c.x + c.w / 2 : this.cx, ty = c ? c.y + c.h / 2 : ROOF_Y;
        const SPEED = 760, GRAV = 520;
        const T = Math.max(0.35, Math.hypot(tx - sx, ty - sy) / SPEED);
        e.bossShot = true;
        this.bossShots.push({ e, x: sx, y: sy, vx: (tx - sx) / T, vy: (ty - sy) / T - 0.5 * GRAV * T, t: 0, grav: GRAV });
        sfx.toss(); G.shake(5);
    }
    updateBossShots(dt) {
        const c = G.corg;
        for (const s of this.bossShots) {
            const e = s.e;
            if (e.held || e.markedForDeletion || !e.bossShot) { s.done = true; e.bossShot = false; continue; }
            s.t += dt; s.vy += s.grav * dt; s.x += s.vx * dt; s.y += s.vy * dt;
            e.x = s.x - e.w / 2; e.y = s.y - e.h / 2;
            if (e instanceof Climber) { e.z = 30; e.pivot.rotation.z -= (Math.sign(s.vx) || 1) * 7 * dt; }
            else e.rotation += 0.25 * (Math.sign(s.vx) || 1);
            const r = { x: s.x - e.w * 0.28, y: s.y - e.h * 0.3, w: e.w * 0.56, h: e.h * 0.6 };
            // SHIFT pressed in the moment before it gets to him: caught it
            if (c && !c.scripted && !this.held && G.gameState === 'PLAY' && G.keys.shift && this.t - (this.shiftPressT || -9) < 0.45) {
                const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
                if (Math.hypot(s.x - cx, s.y - cy) < GRAB_REACH + Math.max(e.w, e.h) * 0.5 + 40) {
                    s.done = true; this.grabEnemy(c, e instanceof Climber ? 'lizard' : 'drone', e);
                    continue;
                }
            }
            if (c && !c.scripted && G.gameState === 'PLAY' && colliderect(r, c.getRect())) {
                if (G.invulnTimer <= 0 && this.hooks.hurtHero) this.hooks.hurtHero();
                this.endBossShot(s); continue;
            }
            if (s.t > 3 || s.y > this.camY + SCREEN_HEIGHT + 200 || s.x < -300 || s.x > G.SCREEN_WIDTH + 300) this.endBossShot(s);
        }
        this.bossShots = this.bossShots.filter(s => !s.done);
    }
    endBossShot(s) {
        s.done = true;
        const e = s.e, dir = Math.sign(s.vx) || 1;
        e.bossShot = false;
        if (e instanceof Climber) { e.state = 'fling'; e.vx = s.vx * 0.3; e.vy = -250; e.spin = -dir * 6; }
        else e.knock(dir);
    }
    // ---- the end: the chopper comes alongside, a word, and Super Corg flies off to the pack
    startOutro() {
        if (!this.chopper) this.startChopper(true);
        const C = this.chopper, c = G.corg;
        this.phase = 'outro';
        if (!this.laneAboard && this.laneClimb) this.boardLane();
        C.m.userData.setLadder(0);
        C.mode = 'outro'; C.os = { step: 'gather', t: 0 };
        C.lineQ = []; this.clearBubble(); C.gapT = 0.5;
        if (this.held) this.dropHeld();
        if (c) { c.hovering = false; c.scripted = true; c.scriptPose = 'jump'; }
        G.invulnTimer = 1e9;
        if (this.hooks.bossBar) this.hooks.bossBar(null);
    }
    updateOutro(dt) {
        const C = this.chopper, O = C.os, c = G.corg;
        O.t += dt;
        // hovering off the left of the roof, door toward him
        const target = this.chopperFor(C.m.userData.door, new THREE.Vector3(wx(this.cx - 330), wy(ROOF_Y - 70), 80));
        if (O.step === 'gather') {
            if (c) {
                const tx = this.cx + 70 - c.w / 2, ty = ROOF_Y - c.h;
                // quicker from farther away (he might be down at the street)
                const dx = tx - c.x, dy = ty - c.y, d = Math.hypot(dx, dy), st = Math.min(d, Math.max(460, d * 1.6) * dt);
                if (d > 0.5) { c.x += dx / d * st; c.y += dy / d * st; }
                c.facing = d > 30 ? (Math.sign(dx) || c.facing) : -1;
                c.scriptPose = d > 4 ? 'jump' : 'stand';
                O.landed = d <= 1;
                if (O.t > 6) { c.x = tx; c.y = ty; O.landed = true; }
            }
            if (O.t > 2.4 && (O.landed || !c)) { O.step = 'talk'; O.t = 0; C.lineQ = NEWS_OUTRO.slice(); C.gapT = 0; }
        } else if (O.step === 'talk') {
            if (c) { c.facing = -1; c.scriptPose = 'stand'; }
            if (!C.lineQ.length && !C.bubble) { O.step = 'leave'; O.t = 0; sfx.jump(); }
        } else if (O.step === 'leave') {
            if (c) { c.facing = 1; c.scriptPose = 'jump'; c.x += 560 * dt; c.y -= 170 * dt; }
            if (!c || c.x > G.SCREEN_WIDTH + 160) {
                O.doneT = (O.doneT || 0) + dt;
                if (O.doneT > 0.8 && this.phase === 'outro') { this.phase = 'done'; if (this.hooks.win) this.hooks.win(); }
            }
        }
        return target;
    }

    makeHUD() {
        const el = document.createElement('div');
        el.className = 'lane-hud';
        Object.assign(el.style, {
            position: 'absolute', top: '88px', right: '30px', zIndex: '20', display: 'flex', alignItems: 'center', gap: '10px',
            background: 'rgba(43,30,38,0.72)', border: '3px solid #E0587A', borderRadius: '14px', padding: '6px 12px 6px 6px',
            pointerEvents: 'none', fontFamily: '"Lilita One", sans-serif', color: '#FBE7EC',
        });
        const img = document.createElement('img');
        img.alt = '';
        if (this.hooks.portrait) img.src = this.hooks.portrait;
        Object.assign(img.style, { width: '54px', height: '54px', borderRadius: '10px', border: '2px solid #E0587A', objectFit: 'cover', background: '#0E1A12' });
        const col = document.createElement('div');
        const name = document.createElement('div');
        name.textContent = 'CORGI LANE';
        Object.assign(name.style, { fontSize: '18px', letterSpacing: '1px', color: '#F7A8BC' });
        this.heartsEl = document.createElement('div');
        Object.assign(this.heartsEl.style, { display: 'flex', gap: '3px', marginTop: '2px' });
        col.append(name, this.heartsEl);
        el.append(img, col);
        (document.getElementById('ui-root') || document.body).appendChild(el);
        this.hud = el;
        // "Lane's in trouble" alert, for when she's off the top of the screen
        const a = document.createElement('div');
        a.className = 'lane-alert';
        a.innerHTML = '<div style="font-size:34px;line-height:28px">&#9650;</div>LANE NEEDS YOU!';
        Object.assign(a.style, {
            position: 'absolute', top: '92px', left: '50%', transform: 'translateX(-50%)', zIndex: '21', display: 'none',
            background: '#E0587A', border: '3px solid #FBE7EC', borderRadius: '14px', padding: '4px 16px 8px', textAlign: 'center',
            pointerEvents: 'none', fontFamily: '"Lilita One", sans-serif', color: '#FFF', fontSize: '22px', letterSpacing: '1px',
            boxShadow: '0 4px 0 rgba(43,30,38,0.5)',
        });
        (document.getElementById('ui-root') || document.body).appendChild(a);
        this.alertEl = a;
        this.updateHUD();
    }
    updateHUD() {
        if (this.laneAboard) { this.heartsEl.innerHTML = '<span style="color:#9BE3B0;font-size:17px;letter-spacing:1px">SAFE IN THE CHOPPER</span>'; return; }
        let h = '';
        for (let i = 0; i < LANE_HP; i++) {
            const on = i < this.laneHP;
            h += `<svg width="22" height="22" viewBox="0 0 24 24" fill="${on ? '#F06A8E' : '#5A3442'}" stroke="#8D3A52" stroke-width="2" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>`;
        }
        this.heartsEl.innerHTML = h;
    }
    showHUD(on) { if (this.hud) this.hud.style.display = on && !this.drillMode ? 'flex' : 'none'; }

    // ---- Lane's tennis balls: she fetches one from her crate, trots back and
    // tosses it up to her left or right. Super Corg has to grab it before it
    // falls past the tower and out of sight.
    makeCrate() {
        this.crateX = this.cx - 108;                     // px, beside her on the roof
        const crate = new THREE.Group();
        B(crate, 0xB98A55, 62, 50, 50, 0, 25, 0);
        B(crate, 0x8D6440, 64, 7, 52, 0, 45, 0); B(crate, 0x8D6440, 64, 7, 52, 0, 8, 0);
        const ball = buildTennisBall(20); ball.position.set(-12, 58, 6); crate.add(ball);
        const ball2 = buildTennisBall(20); ball2.position.set(14, 56, -10); crate.add(ball2);
        crate.position.set(wx(this.crateX), wy(ROOF_Y), LANE_Z - 6);
        this.group.add(crate);
        // the ball she carries in her mouth
        this.mouthBall = buildTennisBall(BALL_R);
        this.mouthBall.scale.setScalar(0.55);
        this.mouthBall.visible = false;
        this.group.add(this.mouthBall);
        this.tossSide = Math.random() < 0.5 ? -1 : 1;
    }
    laneBallOut() { return this.shots.some(s => s.lane); }
    toss() {
        const side = this.tossSide; this.tossSide = -side;
        const m = buildTennisBall(BALL_R);
        this.group.add(m);
        this.mouthBall.visible = false;
        this.shots.push({ kind: 'ball', lane: true, obj: m, x: this.laneX + side * 40, y: ROOF_Y - 70, vx: side * rnd(240, 380), vy: -rnd(700, 820),
            t: 0, hits: new Set(), seen: new Set(), combo: 0, target: null, homeT: 0, spin: side * 8 });
        sfx.toss();
    }

    // ---- grab and throw
    grabTargets() {
        const out = [];
        // Lane's tosses, and balls that have been thrown, can be caught
        for (const s of this.shots) if (s.kind === 'ball' && (s.lane || s.t > 0.25)) out.push({ kind: 'loose', shot: s, rect: { x: s.x - BALL_R, y: s.y - BALL_R, w: BALL_R * 2, h: BALL_R * 2 } });
        for (const e of this.enemies) {
            if (!e.alive || e.held || e.isBoss || e.bossGrip) continue;   // not out of KING KOMODZILLA's hand
            if (e instanceof Climber && e.state !== 'drop') out.push({ kind: 'lizard', obj: e, rect: e.body() });
            else if (e instanceof RaidDrone) out.push({ kind: 'drone', obj: e, rect: e.body() });
        }
        return out;
    }
    tryGrab(c) {
        c.grabT = 0.22;
        const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
        let best = null, bd = GRAB_REACH;
        for (const t of this.grabTargets()) {
            const r = t.rect;
            const dx = Math.max(r.x - cx, 0, cx - (r.x + r.w)), dy = Math.max(r.y - cy, 0, cy - (r.y + r.h));
            const d = Math.hypot(dx, dy);
            if (d <= bd) { bd = d; best = t; }
        }
        if (!best) { sfx.bite(); return; }
        sfx.bite();
        // he hovers right where he grabbed it while he aims
        c.hovering = true;
        this.aim = { x: c.facing, y: 0 };
        this.keyRecent = null;
        if (best.kind === 'loose') {
            best.shot.done = true; best.shot.caught = true;
            this.shots = this.shots.filter(s => s !== best.shot);
            this.held = { kind: 'ball', obj: best.shot.obj, from: best.shot.hover ? 'hover' : best.shot.lane ? 'lane' : 'loose' };
            if (best.shot.lane) spawnWord('NICE CATCH!', cx - 60, c.y - 70, 'allie');
        } else this.grabEnemy(c, best.kind, best.obj);
    }
    grabEnemy(c, kind, e) {
        const cx = c.x + c.w / 2;
        c.hovering = true; c.grabT = 0.22;
        if (!this.aim) this.aim = { x: c.facing, y: 0 };
        {
            if (e.bossShot || e.bossGrip) {
                // caught one of KING KOMODZILLA's throws (or snatched it out of his hands)
                e.bossShot = false; e.bossGrip = false;
                if (e instanceof Climber) e.state = 'climb';
                spawnWord('NICE CATCH!', cx - 60, c.y - 110, 'allie');
            }
            e.held = true;
            if (e.drone) { e.drone.rider = null; e.drone = null; }
            if (c.ridingDrone === e) c.ridingDrone = null;
            if (e instanceof RaidDrone) { e.isGuidedDescending = false; }
            if (e instanceof RaidDrone) e.rotation = 0;
            else if (e.pivot) e.pivot.rotation.z = 0;
            this.held = { kind, obj: e };
            this.heldFrames = 0;
            spawnWord(kind === 'lizard' ? 'GOTCHA!' : 'CHOMP!', cx - 60, c.y - 70);
        }
    }
    // where the held thing hangs: from Super Corg's mouth
    carry(c, h) {
        h = h || this.held;
        const f = c.facing, a = this.aim || { x: f, y: 0 };
        const reach = c.w * 0.45 + (h.kind === 'ball' ? BALL_R * 0.8 : 0);
        const mx = c.x + c.w / 2 + a.x * reach, my = c.y + c.h * 0.42 + a.y * reach;
        if (h.kind === 'ball') { h.obj.position.set(wx(mx), wy(my), 40); return { x: mx, y: my }; }
        const e = h.obj;
        if (h.kind === 'lizard') {
            e.x = mx - e.w / 2 + a.x * e.w * 0.25;
            e.y = my - e.h * 0.5 + a.y * e.h * 0.4;
            e.z = 36; e.face = f;
        } else {
            e.x = mx - e.w / 2 + a.x * e.w * 0.4;
            e.y = my - e.h * 0.5 + a.y * e.h * 0.45;
            e.movingRight = f > 0;
        }
        return { x: e.x + e.w / 2, y: e.y + e.h / 2 };
    }
    // let go: it flies the way the player is holding (or the way he faces)
    throwHeld(c) {
        const h = this.held;
        this.held = null;
        c.hovering = false;
        const a = this.aim || { x: c.facing, y: 0 };
        const dx = a.x, dy = a.y;
        const n = Math.hypot(dx, dy) || 1, sp = THROW_SPEED[h.kind];
        const from = this.carry(c, h);
        const shot = { kind: h.kind, obj: h.obj, x: from.x, y: from.y, vx: dx / n * sp, vy: dy / n * sp, t: 0, hits: new Set(), seen: new Set(), combo: 0, target: null, homeT: 0, spin: (dx || 1) * 14 };
        if (h.kind === 'lizard') { h.obj.held = false; h.obj.state = 'thrown'; h.obj.z = 30; }
        if (h.kind === 'drone') { h.obj.held = false; h.obj.thrown = true; }
        this.shots.push(shot);
        c.grabT = 0.18;
        sfx.toss();
        if (this.drillMode) this.drillThrew(h);
    }
    // dropped when the hero gets hurt: a ball rolls away, an enemy falls
    dropHeld() {
        const h = this.held;
        if (!h) return;
        this.held = null;
        if (G.corg) G.corg.hovering = false;
        if (h.kind === 'ball') { this.group.remove(h.obj); disposeModel(h.obj); return; }
        h.obj.held = false;
        if (h.kind === 'lizard') { h.obj.state = 'climb'; h.obj.fling(G.corg ? G.corg.facing : 1); }
        else h.obj.knock(G.corg ? G.corg.facing : 1);
    }
    shotRect(s) {
        if (s.kind === 'ball') return { x: s.x - BALL_R, y: s.y - BALL_R, w: BALL_R * 2, h: BALL_R * 2 };
        const e = s.obj;
        return { x: s.x - e.w * 0.3, y: s.y - e.h * 0.35, w: e.w * 0.6, h: e.h * 0.7 };
    }
    // the next thing a ricochet goes for: the nearest enemy it hasn't hit yet
    nextTarget(s) {
        let best = null, bd = 760;
        for (const e of this.enemies) {
            if (!e.alive || e.held || s.hits.has(e) || e === s.obj) continue;
            const r = e.body(), d = Math.hypot(r.x + r.w / 2 - s.x, r.y + r.h / 2 - s.y);
            if (d < bd) { bd = d; best = e; }
        }
        return best;
    }
    updateShots(dt) {
        const SW = G.SCREEN_WIDTH;
        for (const s of this.shots) {
            s.t += dt;
            if (s.hover) {
                // a drill ball hanging in the air, waiting to be grabbed
                s.y = s.hy + Math.sin(s.t * 2.5) * 8;
                s.obj.position.set(wx(s.x), wy(s.y), 40); s.obj.rotation.y += dt;
                continue;
            }
            const sp = THROW_SPEED[s.kind];
            if (s.target && s.target.alive && s.homeT > 0) {
                // a ricochet steers itself onto the next enemy
                s.homeT -= dt;
                const r = s.target.body(), tx = r.x + r.w / 2, ty = r.y + r.h / 2;
                const d = Math.hypot(tx - s.x, ty - s.y) || 1;
                s.vx = (tx - s.x) / d * sp; s.vy = (ty - s.y) / d * sp;
            } else {
                s.target = null;
                s.vy += THROW_GRAVITY[s.kind] * dt;
            }
            s.x += s.vx * dt; s.y += s.vy * dt;
            if (s.kind === 'ball') this.bounceBall(s, dt);
            // move the model
            if (s.kind === 'ball') { s.obj.position.set(wx(s.x), wy(s.y), 40); s.obj.rotation.z -= s.spin * dt; }
            else {
                const e = s.obj;
                e.x = s.x - e.w / 2; e.y = s.y - e.h / 2;
                if (s.kind === 'lizard') { e.z = 30; e.pivot.rotation.z -= s.spin * 0.5 * dt; }
                else { e.rotation += 0.3 * Math.sign(s.vx || 1); }
            }
            // hits (a ball lying around doesn't hurt anyone)
            const sr = this.shotRect(s);
            const fast = !s.lane && (s.kind !== 'ball' || Math.hypot(s.vx, s.vy) > 320);
            for (const e of fast ? this.enemies : []) {
                if (!e.alive || e.held || e === s.obj || s.hits.has(e)) continue;
                const r = e.body();
                if (!colliderect(sr, r)) continue;
                s.hits.add(e);
                this.hitWith(s, e, r);
                if (s.kind === 'ball') {
                    const nt = this.nextTarget(s);
                    if (nt) { s.target = nt; s.homeT = 0.9; }
                    else { s.target = null; s.vx = -s.vx * 0.35; s.vy = -420; }
                    break;
                }
            }
            // gone once it's off the sides or below the view (thrown up, it comes back down)
            const out = s.x < -BALL_R * 2 || s.x > SW + BALL_R * 2 || s.y > this.camY + SCREEN_HEIGHT + BALL_R * 2;
            const gone = s.kind === 'ball' ? out : (out || s.y < -500 || s.t > 1.6);
            if (gone) this.endShot(s);
        }
        this.shots = this.shots.filter(s => !s.done);
    }
    // a loose ball falls straight through Lane's roof (it only bounces on the street) and rolls to a stop
    bounceBall(s, dt) {
        if (s.y < -200) { s.target = null; }
        const ground = STREET_Y;
        if (s.y > ground - BALL_R && s.vy > 0) {
            s.y = ground - BALL_R; s.target = null;
            s.vy = s.vy > 140 ? -s.vy * 0.55 : 0;
            s.bounced = true;
            s.vx *= 0.8;
            if (s.vy < -200) sfx.pop();
        }
        if (s.y >= ground - BALL_R - 0.5 && !s.vy) s.vx *= Math.pow(0.05, dt);
        s.spin = s.vx / BALL_R;
    }
    // Lizards watch thrown things coming. Each one judges a throw once, from its
    // first (unbounced) flight: if it's going to be hit and it's far enough away
    // to notice, it hops into another lane. Ricochets take them by surprise.
    watchShots() {
        for (const s of this.shots) {
            if (s.lane || s.done || s.hits.size || s.target || s.bounced) continue;
            const pad = s.kind === 'ball' ? BALL_R : 30;
            for (const e of this.enemies) {
                if (!e.alive || e.held || !e.onWall || s.seen.has(e) || e === s.obj) continue;
                const boss = !!e.isBoss, r = e.body();
                const hit = predictHit(s, r, boss ? 30 : e.climbSpeed, pad);
                if (!hit) continue;
                s.seen.add(e);
                const R = boss ? BOSS_REACT : REACT;
                const dist = Math.hypot(r.x + r.w / 2 - s.x, r.y + r.h / 2 - s.y);
                if (dist > R.dist && Math.random() < R.chance) e.dodge(hit.x, s, pad);
            }
        }
    }
    hitWith(s, e, r) {
        const dir = Math.sign(s.vx) || 1;
        const hx = r.x + r.w / 2, hy = r.y + r.h * 0.35;
        // (a drone that's hit him can't hurt him again when it falls on him; balls can be re-thrown, and a throw only hits each enemy once anyway)
        if (e instanceof Monitor) { if (!(s.kind === 'drone' && s.obj.hitBoss)) e.damage(1); if (s.kind === 'drone') s.obj.hitBoss = true; }
        else if (e instanceof Climber) e.fling(dir);
        else if (e instanceof RaidDrone) e.knock(dir);
        s.combo++;
        G.hitStop(45);
        G.shake(4 + s.combo * 2);
        spawnParticles(hx, hy, ['#D8E86A', '#FFFFFF', '#F7E3A9'], 12 + s.combo * 6);
        if (s.combo >= 2 && this.chopper) this.newsSay([['chief', 'Did you get that, Olsnout?!'], ['cub', 'Got it, Chief!', 'flash']]);
        if (s.combo >= 2) {
            // keep the whole bubble on screen and clear of the HUD boxes in the
            // corners (hearts and Lane's panel at the top, the wave box at the
            // bottom), including the ~95px it floats up
            const bx = Math.max(15, Math.min(G.SCREEN_WIDTH - 140, hx - 60));
            const by = Math.max(this.camY + 240, Math.min(this.camY + SCREEN_HEIGHT - 240, hy - 90));
            spawnWord(COMBO_WORDS[s.combo] || 'MEGA COMBO!', bx, by, 'boss');
            sfx.combo(s.combo);
        } else sfx.thwack();
    }
    endShot(s) {
        s.done = true;
        if (s.kind === 'ball') { spawnParticles(s.x, s.y, ['#D8E86A', '#FFFFFF'], 8); this.group.remove(s.obj); disposeModel(s.obj); return; }
        const e = s.obj;
        if (s.kind === 'lizard') { e.state = 'fling'; e.vx = s.vx; e.vy = s.vy; e.spin = -(Math.sign(s.vx) || 1) * 6; }
        else { e.thrown = false; e.knock(Math.sign(s.vx) || 1); }
    }
    // while he holds something, the direction pressed turns him (nose up or down for diagonals)
    // Diagonals: two arrows at once. Nobody lets go of both on the same frame, so
    // an arrow counts as held for a moment after it's released; letting go of
    // up+right then SHIFT still throws up-right. A controller's stick aims at any angle.
    updateAim(c, dt) {
        const k = G.keys, GRACE = 0.14;
        const rec = this.keyRecent || (this.keyRecent = { left: 9, right: 9, up: 9, down: 9 });
        for (const n of ['left', 'right', 'up', 'down']) rec[n] = k[n] ? 0 : rec[n] + dt;
        const on = (n) => rec[n] < GRACE;
        let dx = (on('right') ? 1 : 0) - (on('left') ? 1 : 0), dy = (on('down') ? 1 : 0) - (on('up') ? 1 : 0);
        if (Math.hypot(k.aimX || 0, k.aimY || 0) > 0.5) { dx = k.aimX; dy = k.aimY; }
        if (dx || dy) { const n = Math.hypot(dx, dy); this.aim = { x: dx / n, y: dy / n }; }
        if (this.aim.x) c.facing = Math.sign(this.aim.x);
        // nose up is positive; straight up or down tips him as far as looks right
        c.aimPitch = Math.max(-1.2, Math.min(1.2, Math.atan2(-this.aim.y, Math.abs(this.aim.x))));
        if (!this.arrow) {
            this.arrow = new THREE.Mesh(new THREE.ConeGeometry(22, 50, 3), toon(0xFFF3C4, { unique: true }));
            this.arrow.material.transparent = true; this.arrow.material.opacity = 0.85;
            this.group.add(this.arrow);
        }
        const r = c.w * 0.5 + 120;
        this.arrow.visible = true;
        this.arrow.position.set(wx(c.x + c.w / 2 + this.aim.x * r), wy(c.y + c.h * 0.42 + this.aim.y * r), 60);
        this.arrow.rotation.set(0, 0, Math.atan2(-this.aim.y, this.aim.x) - Math.PI / 2);
    }
    updateGrab(dt, playing) {
        if (this.arrow) this.arrow.visible = false;
        const c = G.corg;
        if (!c) return;
        this.updateBossShots(dt);
        if (c.scripted) { c.hovering = false; this.updateShots(dt); return; }
        if (c.grabT > 0) c.grabT -= dt;
        // getting hurt makes him let go
        if (G.currentHealth < this.lastHP && this.held) this.dropHeld();
        this.lastHP = G.currentHealth;
        if (!playing) { this.shiftWas = !!G.keys.shift; if (this.held) this.carry(c); return; }
        const down = !!G.keys.shift;
        if (down && !this.shiftWas) this.shiftPressT = this.t;
        // phones only get a quick swipe, so there it's swipe to grab, swipe again to throw
        const toggle = lastDevice() === 'touch';
        if (down && !this.shiftWas) {
            if (!this.held) this.tryGrab(c);
            else if (toggle) this.throwHeld(c);
        } else if (!down && this.shiftWas && this.held && !toggle && this.heldFrames > 1) this.throwHeld(c);
        this.heldFrames = this.held ? (this.heldFrames || 0) + 1 : 0;
        this.shiftWas = down;
        if (this.held) { this.updateAim(c, dt); this.carry(c); }
        else c.hovering = false;
        this.updateShots(dt);
        this.watchShots();
    }

    laneRect() { return { x: this.laneX - 48, y: ROOF_Y - 92, w: 96, h: 92 }; }

    // something reached her: it gets one hit in, then she butt-bumps it off
    laneHit(e) {
        if (this.laneSafe || this.drillMode) {
            // she's being lifted out (or gone): they get nothing
            const dir = Math.sign((e.x + e.w / 2) - this.laneX) || 1;
            if (e instanceof Climber) { e.fling(dir); if (Math.random() < 0.5) spawnWord('HEY! COME BACK!', e.x - 40, e.y - 60, 'grump'); }
            else if (e instanceof RaidDrone) e.knock(dir);
            else if (e instanceof Monitor) e.bumped();
            return;
        }
        this.alertT = 2.5;
        if (this.laneHP <= 0 || this.phase === 'won') return;
        const dir = Math.sign((e.x + e.w / 2) - this.laneX) || 1;
        this.laneHP--;
        this.hits = (this.hits || 0) + 1;
        this.updateHUD();
        this.hurtT = 0.6;
        this.bump = { t: 0, dir };
        if (this.hooks.laneHurt) this.hooks.laneHurt();
        sfx.hurt();
        G.shake(7);
        spawnParticles(this.laneX, ROOF_Y - 50, ['#F06A8E', '#FBE7EC', '#E0587A'], 18);
        setTimeout(() => sfx.thwack(), 120);
        spawnWord(this.laneHP > 0 ? 'BUTT BUMP!' : 'EEK!', this.laneX - 60 + dir * 70, ROOF_Y - 190);
        if (e instanceof Climber) e.fling(dir);
        else if (e instanceof RaidDrone) e.knock(dir);
        else if (e instanceof Monitor) e.bumped();
        if (this.chopper && this.laneHP > 0) this.newsSay([['chief', 'Miss Lane is hit!']]);
        if (this.laneHP <= 0 && this.hooks.laneDown) this.hooks.laneDown();
    }

    add(e) { this.enemies.push(e); G.obstacles.push(e); }
    spawn(kind) {
        const wave = WAVES[Math.min(Math.max(this.waveIdx, 0), WAVES.length - 1)];
        if (kind === 'drone') this.add(new RaidDrone(this, false));
        else if (kind === 'carrier') this.add(new RaidDrone(this, true));
        else {
            const r = Math.random();
            this.add(new Climber(this, 'below', { climb: wave.climb }));
        }
    }
    aliveCount() { return this.enemies.filter(e => e.alive && !e.isBoss).length; }

    startWave(i) {
        const w = WAVES[i];
        this.waveIdx = i;
        this.queue = [];
        for (let k = 0; k < w.climbers; k++) this.queue.push('climb');
        for (let k = 0; k < w.drones; k++) this.queue.push('drone');
        for (let k = 0; k < w.carriers; k++) this.queue.push('carrier');
        for (let k = this.queue.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [this.queue[k], this.queue[j]] = [this.queue[j], this.queue[k]]; }
        this.total = this.queue.length;
        this.phase = 'wave';
        this.spawnT = 1.2;
        if (this.hooks.banner) this.hooks.banner('DEFEND!');
    }
    startBoss() {
        this.phase = 'boss';
        this.startChopper();
        this.newsSay(NEWS_BOSS_INTRO, true);
        // back to full health for the big one
        if (this.hooks.healHero) this.hooks.healHero();
        const c = G.corg;
        if (c) spawnWord('FULL HEALTH!', c.x + c.w / 2 - 60, c.y - 90, 'allie');
        this.monitor = new Monitor(this);
        this.add(this.monitor);
        this.trickle = 4; this.droneTrickle = 1.5;
        if (this.hooks.banner) this.hooks.banner(BOSS_NAME + ' IS CLIMBING!', 2600);
        // (the level's song, Forces, keeps playing through the boss)
    }
    onBossDown() {
        this.phase = 'won'; this.timer = 2.4;
        this.newsSay([['chief', 'STOP THE PRESSES!']], true);
        // everyone else gives up and lets go
        for (const e of this.enemies) if (e !== this.monitor && e.alive) { if (e instanceof Climber) e.fling(Math.sign(e.x - this.cx) || 1); else if (e instanceof RaidDrone) e.knock(Math.sign(e.x - this.cx) || 1); }
    }
    // a bone to heal up: every BONE_EVERY seconds, high up at the left or right of the tower, in turn
    dropBone() {
        this.boneSide = -this.boneSide;
        const SW = G.SCREEN_WIDTH, w = 60 * G.ITEM_SCALE;
        const x = this.boneSide < 0 ? 170 : SW - 170 - w;
        if (G.bones.some(b => !b.collected && Math.abs(b.x - x) < 80)) return;   // the last one on this side is still there
        G.bones.push(new Pickup('bone', 0, true, x, ROOF_Y - 200));
    }

    // ---- Super Corg's drills (level 11.5)
    // throwball: a ball hanging to his left, then one to his right, then one of
    // Lane's tosses caught and thrown. throwenemy: grab and throw 3 enemies, at
    // least one lizard and one drone. game.js shows the cards and calls these.
    drillStart(type) {
        this.drillClear();
        const D = this.drill = { type, step: type === 'throwball' ? 'ballL' : 'enemies', balls: 0, lizards: 0, drones: 0, cue: 0 };
        if (D.step === 'ballL') this.hoverBall(-1);
        else this.drillEnemies();
    }
    hoverBall(side) {
        const m = buildTennisBall(BALL_R);
        this.group.add(m);
        const x = this.cx + side * 330, y = ROOF_Y - 150;
        this.shots.push({ kind: 'ball', hover: true, obj: m, x, y, hy: y, vx: 0, vy: 0, t: 0, hits: new Set(), seen: new Set(), combo: 0, target: null, homeT: 0, spin: 0 });
        spawnParticles(x, y, ['#D8E86A', '#FFFFFF'], 12);
    }
    // keep two lizards climbing and two drones hovering around the roof
    drillEnemies() {
        const lizards = this.enemies.filter(e => e instanceof Climber && e.alive).length;
        const drones = this.enemies.filter(e => e instanceof RaidDrone && e.alive).length;
        for (let i = lizards; i < 2; i++) {
            const cl = new Climber(this, 'below', { climb: 22, lane: [-1, 0, 1][Math.floor(Math.random() * 3)] });
            cl.state = 'climb'; cl.y = ROOF_Y + rnd(200, 380); cl.x = cl.laneX(cl.lane) - cl.w / 2; cl.yaw = FACE_WALL;
            this.add(cl);
        }
        for (let i = drones; i < 2; i++) {
            const used = this.enemies.filter(e => e instanceof RaidDrone && e.alive).map(e => e.side);
            const dr = new RaidDrone(this, false);
            dr.side = used.includes(-1) ? 1 : used.includes(1) ? -1 : dr.side;
            dr.rising = false; dr.hoverY = ROOF_Y - rnd(60, 160);
            dr.x = this.cx + dr.side * rnd(300, 420) - dr.w / 2; dr.y = dr.hoverY; dr.movingRight = dr.side < 0;
            this.add(dr);
            spawnParticles(dr.x + dr.w / 2, dr.y + dr.h / 2, ['#F3E2AE', '#5E8C7C'], 10);
        }
    }
    drillThrew(h) {
        const D = this.drill;
        if (D.type === 'throwball' && h.kind === 'ball') {
            if ((D.step === 'ballL' || D.step === 'ballR') && h.from === 'hover') {
                D.balls++;
                if (D.step === 'ballL') { D.step = 'ballR'; setTimeout(() => this.drillMode && this.drill === D && this.hoverBall(1), 500); }
                else { D.step = 'lane'; this.refillT = 0.8; spawnWord('CATCH MY TOSS!', this.laneX - 60, ROOF_Y - 200, 'allie'); }
            } else if (D.step === 'lane' && h.from === 'lane') { D.balls++; D.step = 'done'; }
        } else if (D.type === 'throwenemy' && (h.kind === 'lizard' || h.kind === 'drone')) {
            if (h.kind === 'lizard') D.lizards++; else D.drones++;
            if (D.lizards + D.drones >= 3 && D.lizards && D.drones) D.step = 'done';
        }
    }
    updateDrill(dt) {
        const D = this.drill;
        if (!D || D.step === 'idle' || D.step === 'done') return;
        // a hanging ball that got dropped comes back
        if ((D.step === 'ballL' || D.step === 'ballR') && !this.held && !this.shots.some(s => s.hover)) this.hoverBall(D.step === 'ballL' ? -1 : 1);
        if (D.step === 'enemies') { D.cue -= dt; if (D.cue <= 0) { D.cue = 1.5; this.drillEnemies(); } }
    }
    drillDone() { return !!(this.drill && this.drill.step === 'done'); }
    drillText() {
        const D = this.drill;
        if (!D || D.step === 'idle') return '';
        if (D.type === 'throwball') return 'BALLS: ' + D.balls + '/3' + (D.step === 'ballL' ? ' · GRAB THE LEFT ONE' : D.step === 'ballR' ? ' · NOW THE RIGHT ONE' : D.step === 'lane' ? " · CATCH LANE'S TOSS" : '');
        const n = D.lizards + D.drones;
        return 'THROWN: ' + Math.min(n, 3) + '/3' + (n >= 3 && !D.lizards ? ' · NOW A LIZARD' : n >= 3 && !D.drones ? ' · NOW A DRONE' : '');
    }
    // between drills: everything off the roof
    drillClear() {
        if (this.held) this.dropHeld();
        for (const s of this.shots) if (s.kind === 'ball') { this.group.remove(s.obj); disposeModel(s.obj); }
        this.shots = [];
        for (const e of this.enemies) e.markedForDeletion = true;
        this.task = null; this.mouthBall.visible = false;
        if (this.drill) this.drill.step = 'idle';
    }

    hudText() {
        if (this.phase === 'outro' || this.phase === 'done') return 'LANE IS SAFE!';
        if (this.phase === 'boss' || this.phase === 'won') return 'BOSS: ' + BOSS_NAME;
        if (this.waveIdx < 0 || this.phase === 'intro') return 'GET READY';
        if (this.fromCheckpoint && this.phase === 'break') return 'CHECKPOINT';
        const left = this.queue.length + this.aliveCount();
        return 'DEFEND · ' + left + ' LEFT';
    }
    progressText() {
        if (this.phase === 'boss') return 'You reached ' + BOSS_NAME + ' (' + this.monitor.hp + ' of ' + BOSS_HP + ' health left)';
        const left = this.queue.length + this.aliveCount();
        return 'You stopped ' + Math.max(0, (this.total || 0) - left) + ' of ' + (this.total || 0) + ' before ' + BOSS_NAME + ' showed up';
    }
    // dev shortcut (?win=12): skip to the end
    debugWin() {
        if (this.phase === 'outro') {
            // fast-forward the ending: he's already gone (the win itself comes from update)
            const C = this.chopper;
            C.os.step = 'leave'; C.os.doneT = 1; C.lineQ = []; this.clearBubble();
            if (G.corg) G.corg.x = G.SCREEN_WIDTH + 200;
            return;
        }
        if (this.phase === 'won' || this.phase === 'done') return;
        if (this.phase !== 'boss') { for (const e of this.enemies) if (e.alive) e.markedForDeletion = true; this.queue = []; this.startBoss(); }
        else if (this.monitor) { this.monitor.invuln = 0; this.monitor.damage(BOSS_HP); }
    }

    // dtSec: seconds this frame. playing: the game is in PLAY (spawns and waves run)
    update(dtSec, playing) {
        this.t += dtSec;
        for (const c of this.clouds) { c.position.x -= c.userData.v * dtSec; if (c.position.x < -2600) c.position.x += 5400; }
        this.enemies = this.enemies.filter(e => !e.markedForDeletion);
        // anything knocked off or falling is gone once it's out of sight
        const SW = G.SCREEN_WIDTH;
        for (const e of this.enemies) {
            if (e.alive || e.held || e.thrown || e.state === 'thrown') continue;
            if (e.y + e.h >= STREET_Y - 4 && !e.markedForDeletion) {
                // splat on the street
                spawnParticles(e.x + e.w / 2, STREET_Y - 10, ['#8D8D8D', '#C9B28C', '#8D4645'], 16);
                if (e.y < this.camY + SCREEN_HEIGHT) { sfx.crash(); G.shake(3); }
                e.markedForDeletion = true; continue;
            }
            if (e.y > this.camY + SCREEN_HEIGHT + 150 || e.x + e.w < -100 || e.x > SW + 100 || e.y + e.h < this.camY - 700) e.markedForDeletion = true;
        }
        if (playing) { if (this.drillMode) this.updateDrill(dtSec); else this.updateWaves(dtSec); }
        this.updateGrab(dtSec, playing);
        this.updateLane(dtSec);
        this.updateView(dtSec, playing);
        this.updateChopper(dtSec);
        if (this.monitor && this.hooks.bossBar && (this.phase === 'boss' || this.phase === 'won')) this.hooks.bossBar(BOSS_NAME, this.monitor.hp / this.monitor.maxHp);
    }
    // the view follows Super Corg down the tower, and an alert points back up at
    // Lane if something gets to her (or is about to) while she's off screen
    updateView(dt, playing) {
        const c = G.corg;
        if (c) this.camY = Math.max(0, Math.min(CAM_MAX, c.y + c.h / 2 - SCREEN_HEIGHT * 0.45));
        if (this.alertT > 0) this.alertT -= dt;
        const offScreen = this.camY > ROOF_Y - 70;
        const danger = this.alertT > 0 || this.enemies.some(e => e.alive && !e.held && (e.state === 'mount' || e.state === 'charge' || e.state === 'drop' || e.state === 'ride' || e.state === 'hang'
            || ((e.state === 'climb' || e.state === 'side') && e.y < ROOF_Y + 60) || (e instanceof RaidDrone && Math.abs(e.x + e.w / 2 - this.laneX) < 220 && e.y < ROOF_Y)));
        const on = playing && offScreen && danger && this.laneHP > 0 && !this.laneSafe && !this.drillMode;
        if (on && !this.alertOn) sfx.alarm();
        this.alertOn = on;
        if (this.alertEl) {
            this.alertEl.style.display = on ? 'block' : 'none';
            if (on) this.alertEl.style.opacity = (Math.floor(this.t * 5) % 2) ? '1' : '0.65';
        }
    }
    updateWaves(dt) {
        if (this.phase === 'wave' || this.phase === 'break' || this.phase === 'boss') {
            this.boneT -= dt;
            if (this.boneT <= 0) { this.boneT = BONE_EVERY; this.dropBone(); }
        }
        if (this.phase === 'intro' || this.phase === 'break') {
            this.timer -= dt;
            if (this.phase === 'break' && this.waveIdx + 1 >= WAVES.length && !this.bigBanner && this.timer < 2.2) {
                this.bigBanner = true;
                if (this.hooks.banner) this.hooks.banner('SOMETHING BIG IS COMING...', 2200);
            }
            if (this.timer <= 0) { if (this.waveIdx + 1 < WAVES.length) this.startWave(this.waveIdx + 1); else this.startBoss(); }
        } else if (this.phase === 'wave') {
            const w = WAVES[this.waveIdx];
            this.spawnT -= dt;
            if (this.spawnT <= 0 && this.queue.length && this.aliveCount() < w.cap) {
                this.spawn(this.queue.shift());
                this.spawnT = w.every * rnd(0.7, 1.3);
            }
            // the news chopper turns up once half the wave is beaten
            const left = this.queue.length + this.aliveCount();
            if (!this.chopper && this.total && this.total - left >= this.total / 2) this.startChopper();
            if (!this.queue.length && this.aliveCount() === 0) {
                this.phase = 'break'; this.timer = 3.8; this.bigBanner = false;
                if (this.waveIdx + 1 >= WAVES.length) {
                    // a retry starts from here
                    if (this.hooks.checkpoint) this.hooks.checkpoint();
                    if (this.hooks.banner) this.hooks.banner('CHECKPOINT!', 1500);
                } else if (this.hooks.banner) this.hooks.banner('WAVE CLEAR!', 2400);
            }
        } else if (this.phase === 'boss') {
            // a trickle of climbers and drones while the big one climbs
            this.trickle -= dt; this.droneTrickle -= dt;
            // drones keep coming the whole fight (he rides and grabs them), and a few climbers
            if (this.trickle <= 0) { this.trickle = this.phase2 ? rnd(3, 4.5) : rnd(5, 7); if (this.aliveCount() < (this.phase2 ? 6 : 5)) this.spawn('climb'); }
            if (this.droneTrickle <= 0) { this.droneTrickle = rnd(2.6, 3.8); if (this.aliveCount() < 6) this.spawn(Math.random() < 0.2 ? 'carrier' : 'drone'); }
        } else if (this.phase === 'won') {
            this.timer -= dt;
            if (this.timer <= 0) this.startOutro();
        }
    }
    // Corgi Lane stands her ground in the middle of the roof. She turns to face
    // whatever comes up on the roof (and only turns if it stays on that side a
    // moment, so she doesn't twitch), butt-bumps whatever reaches her, and
    // restocks the tennis balls.
    updateLane(dt) {
        const L = this.lane, home = this.rescueX || this.cx;
        if (this.laneAboard) { L.visible = false; return; }
        if (this.laneClimb) {
            // up the rope ladder into the chopper, tail toward us
            const T = this.laneClimb;
            T.t += dt;
            const lw = this.chopper.m.userData.ladder.getWorldPosition(new THREE.Vector3());
            const k = Math.min(1, T.t / 1.6), y0 = wy(ROOF_Y);
            L.position.set(lw.x + Math.sin(T.t * 9) * 3, y0 + (lw.y - 70 - y0) * k, lw.z - 8);
            L.rotation.set(0, Math.PI / 2, Math.sin(T.t * 9) * 0.08);
            L.visible = true;
            L.userData.update(dt, 'jump');
            return;
        }
        const x0 = this.laneX;
        let pose = 'stand';
        // which side the nearest threat on her roof is on
        let side = 0, nd = 340;
        for (const e of this.enemies) {
            if (!e.alive || e.held || !(e.state === 'charge' || e.state === 'mount' || e instanceof RaidDrone || e.isBoss)) continue;
            const d = e.x + e.w / 2 - this.laneX;
            if (Math.abs(d) < nd) { nd = Math.abs(d); side = Math.sign(d) || 1; }
        }
        if (side && side !== this.laneFace) { this.threatT += dt; if (this.threatT > 0.25) { this.laneFace = side; this.threatT = 0; } }
        else this.threatT = 0;
        // a moment after her last ball is gone (caught or lost), fetch and toss another
        if (this.refillT > 0 && !this.laneBallOut()) this.refillT -= dt;
        if (!this.task && !this.bump && this.refillT <= 0 && !this.laneBallOut() && this.phase !== 'won' && this.phase !== 'outro' && this.laneHP > 0 && !this.laneSafe && (!this.drillMode || this.drill.step === 'lane')) this.task = { phase: 'go', t: 0 };
        const walkTo = (x) => { const d = x - this.laneX; this.laneX += Math.sign(d) * Math.min(Math.abs(d), 170 * dt); return Math.abs(d) < 1; };
        if (this.bump) {
            this.bump.t += dt;
            const k = Math.min(1, this.bump.t / 0.4);
            // rear end toward it, then a hop backwards into it
            this.laneFace = -this.bump.dir;
            pose = 'jump';
            this.bumpOff = this.bump.dir * Math.sin(k * Math.PI) * 46;
            if (k >= 1) { this.bump = null; this.bumpOff = 0; }
        } else if (this.task) {
            const T = this.task;
            T.t += dt;
            this.bumpOff = 0;
            if (T.phase === 'go') {
                // trot over to the crate
                this.laneFace = -1;
                if (walkTo(this.crateX + 70)) { T.phase = 'nose'; T.t = 0; }
            } else if (T.phase === 'nose') {
                // grab one in her mouth
                this.laneFace = -1; pose = 'bite';
                if (T.t > 0.35) { this.mouthBall.visible = true; sfx.pop(); T.phase = 'back'; T.t = 0; }
            } else if (T.phase === 'back') {
                if (walkTo(home)) { T.phase = 'aim'; T.t = 0; }
            } else if (T.phase === 'aim') {
                // turn to the side she'll toss it, then fling it up with a hop
                this.laneFace = this.tossSide;
                pose = T.t > 0.25 ? 'jump' : 'stand';
                if (T.t > 0.45) { this.toss(); this.task = null; this.refillT = TOSS_DELAY; }
            }
        } else {
            this.bumpOff = 0;
            walkTo(home);
        }
        if (this.mouthBall.visible) this.mouthBall.position.set(wx(this.laneX + this.laneFace * 48), wy(ROOF_Y - 52), LANE_Z + 40);
        if (Math.abs(this.laneX - x0) > 0.3 * 60 * dt) pose = 'walk';
        if (this.hurtT > 0) this.hurtT -= dt;
        const target = this.laneFace > 0 ? FACE_RIGHT : FACE_LEFT;
        this.laneYaw += (target - this.laneYaw) * Math.min(1, dt * 10);
        L.position.set(wx(this.laneX + (this.bumpOff || 0)), wy(ROOF_Y), LANE_Z);
        L.rotation.set(0, this.laneYaw, this.bump ? -this.bump.dir * 0.25 * Math.sin(Math.min(1, this.bump.t / 0.4) * Math.PI) : 0);
        L.visible = this.laneHP <= 0 || !(this.hurtT > 0 && Math.floor(performance.now() / 90) % 2 === 0);
        L.userData.stepped = (this.laneX - x0) * this.laneFace;
        L.userData.update(dt, pose);
    }

    dispose() {
        G.surfaceAt = null;
        G.floorPy = null; G.fallFloor = null;
        if (this.alertEl) this.alertEl.remove();
        if (G.corg) { G.corg.grabT = 0; G.corg.hovering = false; }
        if (this.hud) this.hud.remove();
        if (this.hooks.bossBar) this.hooks.bossBar(null);
        this.scene.remove(this.group);
        disposeModel(this.group);
    }
}
