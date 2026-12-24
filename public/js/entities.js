// Everything the hero runs into: drones, mail carriers, bikers, lizards, ramp
// trucks, Bella's speech bubbles, mail and bones.
import * as THREE from 'three';
import { G, wx, wy } from './state.js';
import { SCREEN_HEIGHT, GAME_H, GRAVITY, FLAP_STRENGTH, BACKGROUND_SCROLL_SPEED, colliderect } from './config.js';
import { buildDrone, buildWalker, buildBiker, buildChariot, buildCamelRider, buildMail, buildBone, buildMailTruck, buildTennisBall, bubbleTexture, TRUCK, DRONE_ASPECT, WALKERS, BIKERS, LIZARD_SKINS, EGYPT_OUTFITS, CHARIOT_RIDERS, CAMEL_RIDERS, FLIERS, isScarab } from './models.js';
import { disposeModel, noOutline, toon, B as TB, addOutlines } from './toon.js';
import { meshy } from './meshy.js';
import { sfx } from './sfx.js';
import { booBlast, spawnParticles, makeShadow, placeShadow, roadLift, groundBlast, overGround } from './fx.js';

// ------------------------------------------------------------------ OBSTACLES
export const DRONE_KEYS = ['a', 'b', 'c', 'd', 'e', 3, 4, 'f', 'g', 'h', 'i', 'j', ...FLIERS];
export const REGULAR_DRONES = [0, 1, 2, 3, 4, 7, 8, 9, 10, 11];

const inDesert = () => G.playMode === 'NORMAL' && !!G.levelCfg().desert;       // Egyptian lizards, chariots and camels

// ------------------------------------------------------------------ CASTING
// Who turns up next: whoever isn't out there already, and preferably hasn't been lately, so that
// the same face (or drone) rarely shows up twice at once. Each choice is { v, look }: look is the
// model it's seen as (the same person walks and rides), and tint tells apart the lizards that
// share a model but not a colour.
let lately = [];
function cast(choices) {
    const out = G.obstacles.filter(o => o.look && !o.markedForDeletion).map(o => o.look);
    const score = (c) => {
        let s = Math.random() * 15;
        for (const l of out) if (l.look === c.look) s += l.tint === c.tint ? 100 : 45;
        lately.forEach((l, i) => { if (l.look === c.look && l.tint === c.tint) s += 40 / (i + 1); });
        return s;
    };
    let best = null, low = Infinity;
    for (const c of choices) { const s = score(c); if (s < low) { low = s; best = c; } }
    lately = [best, ...lately].slice(0, 6);
    return best;
}
const looks = (list, look) => list.map((x, v) => ({ v, look: look(x, v) }));
const CAST = {
    walkers: looks(WALKERS, w => w.model),
    bikers: looks(BIKERS, b => b.model),
    lizards: LIZARD_SKINS.map((s, v) => ({ v, look: s.model || 'lizard', tint: s.model ? undefined : v })),
    egypt: looks(EGYPT_OUTFITS, o => o),
    chariots: looks(CHARIOT_RIDERS, o => o),
    camels: looks(CAMEL_RIDERS, o => o),
    drones: REGULAR_DRONES.map(v => ({ v, look: 'drone' + v })),
    fliers: FLIERS.map(id => ({ v: DRONE_KEYS.indexOf(id), look: id })),
};
const skin = () => Math.floor(Math.random() * LIZARD_SKINS.length);
const anyOf = (list) => Math.floor(Math.random() * list.length);
const about = (what) => G.obstacles.some(o => o.rides === what && !o.markedForDeletion);

// The lizards' tracks across the road, out of the bikes' way. A tower keeps to the track of whoever's at the bottom of it.
const LIZARD_TRACKS = [26, 58, 90];
let walkerTurn = false;      // which of the two tracks the next walker takes
export class Obstacle {
    constructor(type, lane, isBigDrone, spawnLeft, specificType, stationary) {
        lane = lane || 0; isBigDrone = !!isBigDrone; spawnLeft = !!spawnLeft; stationary = !!stationary;
        const jitter = stationary ? 0 : (Math.random() - 0.5) * 80;
        this.type = type;
        const laneHeight = (SCREEN_HEIGHT * (2 / 3)) / 3;
        this.wobbleTimer = Math.random() * Math.PI * 2;
        this.wobbleSpeed = 0.04 + Math.random() * 0.04;
        this.wobbleAmp = stationary ? 4 : (8 + Math.random() * 8);
        this.currentWobble = 0;
        this.isFalling = false; this.fallVy = 0; this.rotation = 0; this.rotationSpeed = 0;
        this.markedForDeletion = false; this.isGuidedDescending = false; this.guidedTimer = 0; this.guideDir = 0;
        this.speedMult = stationary ? 0 : 1.0;
        this.fallReason = null; this.counted = false;
        this.variant = null;
        if (specificType) {
            if (specificType.startsWith('drone')) {
                this.type = 'drone';
                const map = { drone1a: 0, drone1b: 1, drone1c: 2, drone1d: 3, drone1e: 4, drone3: 5, drone4: 6, drone1f: 7, drone1g: 8, drone1h: 9, drone1i: 10, drone1j: 11 };
                this.droneIndex = map[specificType];
                if (this.droneIndex === 6) isBigDrone = true;
                if (!stationary) this.speedMult = this.droneIndex === 6 ? 1.25 : 1.0;
            } else if (specificType.startsWith('mailman') || specificType.startsWith('walker')) {
                this.type = 'mailman';
                this.variant = parseInt(specificType.replace(/\D/g, ''), 10) || 0;
                if (!stationary) this.speedMult = 0.75;
            } else if (specificType.startsWith('bike')) {
                this.type = 'bike';
                this.variant = parseInt(specificType.replace(/\D/g, ''), 10) || 0;
                if (!stationary) this.speedMult = 2.5;
            } else if (specificType.startsWith('lizard')) {
                this.type = specificType.includes('bike') ? 'bike' : 'mailman';
                this.variant = parseInt(specificType.replace(/\D/g, ''), 10) || 0;
                this.lizard = true;
                if (!stationary) this.speedMult = this.type === 'bike' ? 2.5 : 0.75;
            }
        }
        if (this.lizard === undefined) this.lizard = G.lizardsActive();
        if (this.type === 'bike') {
            if (!stationary) this.speedMult = 2.5;
            this.w = 104 * G.BIKE_SCALE; this.h = 156 * G.BIKE_SCALE;
            this.y = SCREEN_HEIGHT - (this.h + 10);
            this.x = G.SCREEN_WIDTH + jitter;
            this.movingRight = false;
        } else if (this.type === 'mailman') {
            if (!stationary) this.speedMult = 0.75;
            this.w = 104 * G.MAILMAN_SCALE; this.h = 156 * G.MAILMAN_SCALE;
            this.y = SCREEN_HEIGHT - (this.h + 10);
            this.x = G.SCREEN_WIDTH + jitter;
            this.movingRight = false;
        } else {
            this.w = G.BASE_DRONE_WIDTH;
            if (isBigDrone) {
                if (this.droneIndex === undefined) this.droneIndex = 6;
                if (!stationary) this.speedMult = 1.25;
                this.isScriptedDescending = false;
                if (spawnLeft) {
                    this.x = stationary ? 200 : (-this.w - Math.random() * 100);
                    this.movingRight = true;
                    this.descendTriggerX = G.SCREEN_WIDTH / 2 + Math.random() * (G.SCREEN_WIDTH / 2);
                } else {
                    this.x = stationary ? G.SCREEN_WIDTH / 2 - this.w / 2 : G.SCREEN_WIDTH + jitter;
                    this.movingRight = false;
                    this.descendTriggerX = Math.random() * (G.SCREEN_WIDTH / 2);
                }
            } else {
                if (this.droneIndex === undefined) {
                    if (inDesert()) {       // no drones out here: birds and beetles
                        this.look = cast(CAST.fliers); this.droneIndex = this.look.v;
                        if (isScarab(this.look.look)) { this.w *= 0.72; if (!stationary) this.speedMult = 1.1; }
                    } else if (Math.random() < 0.25) this.droneIndex = 5;
                    else { this.look = cast(CAST.drones); this.droneIndex = this.look.v; }
                }
                this.x = stationary ? G.SCREEN_WIDTH / 2 - this.w / 2 : G.SCREEN_WIDTH + jitter;
                this.movingRight = false;
            }
            this.h = this.w * DRONE_ASPECT[DRONE_KEYS[this.droneIndex]];
            // level 2: drones fly a bit faster and home in on the corgi's height
            if (!stationary && G.playMode === 'NORMAL' && G.levelCfg().droneSpeed) this.speedMult *= G.levelCfg().droneSpeed;
            this.aims = !stationary && G.playMode === 'NORMAL' && !!G.levelCfg().aimDrones && this.droneIndex !== 6;
            this.y = isBigDrone ? (lane + 1) * laneHeight - this.h / 2 : lane * laneHeight + laneHeight / 2 - this.h / 2;
        }
        this.buildModel();
        const cart = this.inner.userData.cart;       // it leads the way in: start it off the screen too
        if (cart && this.speedMult && this.type === 'mailman') this.x += (cart.x1 - 50) * this.h / 187;
    }

    buildModel() {
        this.pivot = new THREE.Group();
        let inner;
        if (this.type === 'drone') {
            const v = DRONE_KEYS[this.droneIndex];
            if (!this.look) this.look = { v: this.droneIndex, look: 'drone' + this.droneIndex };
            const hangerIdx = Math.floor(Math.random() * WALKERS.length);
            const opts = { w: this.w };
            if (v === 4) {
                opts.hanger = WALKERS[hangerIdx];
                if (this.lizard) opts.hangerLizard = Math.floor(Math.random() * LIZARD_SKINS.length);
            }
            inner = buildDrone(v, opts);
            inner.position.y = this.h / 2;
            this.flier = !!inner.userData.update && FLIERS.includes(v);
            this.yaw = this.flier ? 0 : 0.35;
            inner.rotation.y = this.yaw;
        } else if (this.type === 'mailman') {
            const camel = inDesert() && Math.random() < 0.3 && !about('camel');
            const who = camel ? CAST.camels : inDesert() ? CAST.egypt : this.lizard ? CAST.lizards : CAST.walkers;
            this.look = this.variant != null && who !== CAST.lizards ? who[this.variant % who.length] : cast(who);
            const v = this.variant != null ? this.variant : who === CAST.lizards ? anyOf(WALKERS) : this.look.v;
            this.variant = v;
            if (camel) {
                inner = buildCamelRider(v); this.rides = 'camel';
                if (this.speedMult) { this.speedMult = 0.7; this.x += 90; }
            } else if (inDesert()) inner = buildWalker(v, skin(), 'egypt');
            else inner = buildWalker(v, this.lizard ? this.look.v : null);
            inner.scale.setScalar(this.h / 187);
            inner.position.y = -this.h / 2 + 20;      // feet on the road
            inner.rotation.y = -Math.PI + 0.3;
        } else {
            const who = inDesert() ? CAST.chariots : this.lizard ? CAST.lizards : CAST.bikers;
            this.look = this.variant != null && who !== CAST.lizards ? who[this.variant % who.length] : cast(who);
            const v = this.variant != null ? this.variant : who === CAST.lizards ? anyOf(BIKERS) : this.look.v;
            this.variant = v;
            if (inDesert()) {
                inner = buildChariot(v, skin()); this.rides = 'chariot';
                if (this.speedMult) { this.speedMult = 2; this.x += 190; }
            } else inner = buildBiker(v, this.lizard ? this.look.v : null);
            inner.scale.setScalar(this.h / 187);
            inner.position.y = -this.h / 2 + 20;      // feet on the road
            inner.rotation.y = -Math.PI + 0.3;
        }
        // Everyone on the road would walk and ride straight through each other: so each kind keeps
        // to its own track across it, walkers taking turns between two, and all are slimmed front
        // to back (it can't be seen from the side) so that they fit. Only what's drawn moves, not
        // what gets bumped into. (Whoever pushes a cart isn't slimmed: his hands would miss it.)
        this.track = 0;
        if (this.type !== 'drone') {
            const cart = this.type === 'mailman' && !this.rides && inner.userData.cart;
            if (this.rides === 'camel') this.track = 28;
            else if (this.type === 'mailman') this.track = cart ? 60 : (walkerTurn = !walkerTurn) ? 60 : inDesert() ? 90 : 26;
            else this.track = -22;
            if (!cart) this.pivot.scale.z = 0.4;
        }
        this.inner = inner;
        this.pivot.add(inner);
        G.actors.add(this.pivot);
        this.shadow = makeShadow();
    }

    remove() {
        G.actors.remove(this.pivot);
        disposeModel(this.pivot);
        G.actors.remove(this.shadow);
    }

    kill() {
        if (this.markedForDeletion) return;
        if (this.type === 'drone') { // knocked out of the sky
            if (!this.isFalling) {
                this.isFalling = true; this.fallReason = 'shot';
                this.fallVy = (SCREEN_HEIGHT - this.y) / ((G.SCREEN_WIDTH / 4) / G.currentObsSpeed);
                this.rotationSpeed = 0.06;
                if (G.corg && G.corg.ridingDrone === this) G.corg.ridingDrone = null;
            }
            return;
        }
        this.markedForDeletion = true;
        spawnParticles(this.x + this.w / 2, this.y + this.h / 2, ['#8D4645', '#DA6A5C', '#E99467', '#EBD188'], 40);
    }

    update(obsArray, frameTime) {
        // fixedSpeed: keeps pace with the scenery (the stepping-stone drones in bridge holes)
        const speed = this.fixedSpeed != null ? this.fixedSpeed : G.currentObsSpeed * this.speedMult;
        if (this.isGuidedDescending && !this.isFalling) {
            this.guidedTimer = (this.guidedTimer || 0) + (frameTime || 16.67);
            this.y += 2.5 * G.dt;
            if (this.guideDir === -1) this.x -= 6 * G.dt;
            else if (this.guideDir === 1) this.x += 6 * G.dt;
            else this.x += (this.movingRight ? 1 : -1) * speed * 0.5 * G.dt;
            if (this.guidedTimer > 600) {
                this.isGuidedDescending = false;
                this.isFalling = true;
                this.fallReason = 'guided';
                const timeToFall = (G.SCREEN_WIDTH / 4) / G.currentObsSpeed;
                this.fallVy = (SCREEN_HEIGHT - this.y) / timeToFall;
                this.rotationSpeed = 0.05;
                spawnParticles(this.x + this.w / 2, this.y, ['#8D4645', '#BA5851', '#C97062'], 30);
                sfx.sploot();
                G.invulnTimer = 500;
                G.corg.velocity = FLAP_STRENGTH * 0.7;
            }
        } else if (!this.isFalling) {
            let mult = 1;
            if (this.fixedSpeed != null) mult = 1;
            else if (this.type !== 'drone') mult = 1;          // (on foot or on wheels they keep up with the road)
            else if (G.gameState === 'MENU' || G.gameState === 'SCORE_MENU' || G.gameState === 'WALK_IN') mult = this.movingRight ? 0.4 : 0.3;
            else if (G.gameState === 'ZOOM_OUT') mult = 3;
            this.x += (this.movingRight ? 1 : -1) * speed * mult * G.dt;
        }
        if (this.rides === 'chariot' && this.speedMult) this.takeAim(frameTime);
        if (this.type === 'drone') {
            this.wobbleTimer += this.wobbleSpeed * G.dt;
            this.currentWobble = Math.sin(this.wobbleTimer) * this.wobbleAmp;
            if (this.aims && G.gameState === 'PLAY' && G.corg && !this.isFalling && !this.isGuidedDescending && G.corg.ridingDrone !== this) {
                const target = G.corg.y + G.corg.h / 2 - this.h * 0.62;
                const step = Math.max(-1.9, Math.min(1.9, (target - this.y) * 0.03)) * G.dt;
                this.y = Math.max(-this.h * 0.2, Math.min(SCREEN_HEIGHT * 0.66 - this.h * 0.4, this.y + step));
            }
            if (this.droneIndex === 6 && !this.isFalling && !this.isGuidedDescending && this.speedMult > 0) {
                const trig = this.movingRight ? this.x > this.descendTriggerX : this.x < this.descendTriggerX;
                if (!this.isScriptedDescending && trig) {
                    this.isScriptedDescending = true;
                    this.scriptedFallVy = (SCREEN_HEIGHT - this.y) / ((G.SCREEN_WIDTH * 0.75) / speed);
                    this.wobbleAmp *= 3; this.wobbleSpeed *= 3;
                }
            }
            if (this.isFalling || this.isScriptedDescending) {
                this.y += (this.isFalling ? this.fallVy : this.scriptedFallVy) * G.dt;
                if (this.isFalling) this.rotation += this.rotationSpeed * G.dt;
                if (this.y + this.h >= (G.fallFloor || SCREEN_HEIGHT)) {
                    this.markedForDeletion = true;
                    if (!G.fallFloor) groundBlast(this.x + this.w / 2, obsArray);
                    else spawnParticles(this.x + this.w / 2, G.fallFloor - 10, ['#8D8D8D', '#C9B28C', '#5E4A44'], 24);   // level 12: smashes on the street far below
                } else if (obsArray) {
                    obsArray.forEach(other => {
                        if (other !== this && !other.markedForDeletion && colliderect(this.getRect(), other.getRect())) {
                            if (other.isCat && other.pit) return;
                            if (other.isLizard || other.isCat) {
                                // plows through the lizard tower, taking each one out
                                other.kill(this);
                            } else if (other.type === 'mailman' || other.type === 'bike' || other.type === 'truck' || other.type === 'van' || other.type === 'dummy') {
                                this.markedForDeletion = true;
                                groundBlast(this.x + this.w / 2, obsArray);
                            } else if (other.type === 'drone' && !other.isFalling && other.galaxy) {
                                // level 12: its fall speed comes from RaidDrone (the formula below assumes the street is at the bottom of the screen)
                                other.knock(Math.sign(other.x - this.x) || 1);
                            } else if (other.type === 'drone' && !other.isFalling && !other.step) {
                                other.isFalling = true;
                                other.fallVy = (SCREEN_HEIGHT - other.y) / ((G.SCREEN_WIDTH / 4) / G.currentObsSpeed);
                                this.rotationSpeed = this.rotationSpeed || 0.05;
                                other.rotationSpeed = -this.rotationSpeed;
                                spawnParticles(other.x + other.w / 2, other.y + other.h / 2, ['#8D4645', '#BA5851'], 20);
                            }
                        }
                    });
                }
            }
        }
    }

    draw(dtSec) {
        const drawY = this.y + this.currentWobble;
        const near = 1 - this.track / CAM_D;       // nearer the camera, but on the same spot of the screen
        this.pivot.position.set(wx(this.x + this.w / 2) * near, wy(drawY + this.h / 2) * (this.track > 0 ? near : 1), this.track);
        this.pivot.rotation.z = -this.rotation - (this.fly || this.baseY != null ? this.pitch || 0 : 0);
        this.inner.scale.x = Math.abs(this.inner.scale.x) * (this.movingRight && this.type === 'drone' ? -1 : 1);
        if (this.type === 'drone') {
            this.inner.rotation.z = this.isFalling ? 0 : (this.isGuidedDescending ? -0.15 : 0.06) * (this.movingRight ? -1 : 1);
            this.inner.rotation.y = this.movingRight ? -this.yaw : this.yaw;
        }
        let pose = 'walk';
        if (this.type === 'drone') pose = this.isFalling ? 'falling' : 'walk';
        else {
            const over = overGround(this, this.pivot.position.x);
            if (this.ahead) { this.inner.rotation.y = -0.3; if (!G.scroll) pose = 'stand'; }
            this.inner.userData.stepped = this.ahead ? over : -over;
        }
        this.inner.userData.update(dtSec, pose);
        placeShadow(this.shadow, this.x + this.w / 2, this.y + this.h, this.type === 'drone' ? this.w * 0.8 : this.w * 1.1);
    }

    // A chariot that means trouble comes in and drops to a trot, so there's time to see who it is.
    // Then its rider picks up a javelin, leans right back with it, holds it there and lets fly, and
    // whips the horse on. One throw each, and one javelin in the air at a time.
    takeAim(frameTime) {
        const c = G.corg, draw = this.inner.userData.draw;
        if (this.aim == null) {
            this.aim = -1; this.seen = 0;
            this.throws = !this.ramp && !!G.levelCfg().javelins && Math.random() < 0.75;
        }
        const pace = (to) => { this.speedMult += (to - this.speedMult) * Math.min(1, 0.09 * G.dt); };
        const trot = (BACKGROUND_SCROLL_SPEED + 1.7) / G.currentObsSpeed;
        if (this.throws && this.aim < 0 && G.gameState === 'PLAY' && c) {
            const m = this.x + this.w / 2, far = m - (c.x + c.w / 2);
            if (m < G.SCREEN_WIDTH - 60) {
                // (not with somebody in front of him: he goes on by first)
                const hidden = G.obstacles.some(o => (o.type === 'mailman' || o.isMummy || o.isLizard) && !o.markedForDeletion && !o.isFalling && o.y + o.h > SCREEN_HEIGHT - 80
                    && Math.abs(o.x + o.w / 2 - m - 40) < (o.rides ? 230 : 130));
                this.seen += frameTime; pace(hidden ? 2 : trot);
                if (far < 380) this.throws = false;        // too late now
                else if (this.seen > LOOK_MS && !hidden && !G.obstacles.some(o => o.type === 'javelin' && !o.stuck && !o.markedForDeletion)) {
                    this.throws = false; this.aim = 0;
                    this.javelin = new Javelin(this);
                    G.obstacles.push(this.javelin);
                    sfx.neigh && sfx.neigh();
                }
            }
        } else if (this.aim < 0 && this.seen) pace(2);
        if (this.aim >= 0) {
            this.aim += frameTime;
            if (this.aim < THROW_MS) { pace(trot); draw && draw(Math.min(1, this.aim / DRAW_MS), 0); }
            else {
                if (this.javelin) { this.javelin.fly(); this.javelin = null; }
                const t = this.aim - THROW_MS;             // the arm whips over, and comes back to the reins
                draw && draw(Math.max(0, 1 - t / 110), t < 110 ? t / 110 : Math.max(0, 1 - (t - 260) / 300));
                if (t > 600) { this.aim = -2; draw && draw(0, 0); }
            }
        }
    }
    // staying put on the screen (in the drills), he's walking along with the hero
    get ahead() { return this.type === 'mailman' && !this.speedMult; }
    // how far a mount reaches to either side of its middle
    get tail() { return this.rides ? 150 : 0; }
    // the mail cart in front of whoever's pushing one (or whoever's up on a chariot or a camel)
    get cartRect() {
        if (this.rides) {
            const k = this.h / 187, m = this.x + this.w / 2, f = this.y + this.h - 10, up = this.rides === 'camel' ? [-32, 30, 238] : [52, 112, 236];
            return () => ({ x: m + up[0] * k, y: f - up[2] * k, w: (up[1] - up[0]) * k, h: 130 * k });
        }
        const c = this.inner.userData.cart;
        if (this.type !== 'mailman' || !c) return null;
        const k = this.h / 187;
        return () => ({ x: this.x + this.w / 2 + (this.ahead ? c.x0 : 8 - c.x1) * k, y: this.y + this.h - 10 - c.top * k, w: (c.x1 - c.x0) * k, h: c.top * k });
    }
    getRect() {
        const hitY = this.y + this.currentWobble;
        if (this.rides) {
            const k = this.h / 187, m = this.x + this.w / 2, r = this.rides === 'camel' ? [-92, 78, 150] : [-172, 118, 128];
            return { x: m + r[0] * k, y: this.y + this.h - 10 - r[2] * k, w: (r[1] - r[0]) * k, h: (r[2] - 8) * k };
        }
        if (this.type === 'mailman' || this.type === 'bike')
            return { x: this.x + this.w * 0.3, y: hitY + this.h * 0.1, w: this.w * 0.4, h: this.h * 0.85 };
        if (this.droneIndex === 6)
            return { x: this.x + this.w * 0.3, y: hitY + this.h * 0.05, w: this.w * 0.4, h: this.h * 0.95 };
        return { x: this.x + this.w * 0.3, y: hitY + this.h * 0.3, w: this.w * 0.4, h: this.h * 0.7 };
    }
}


// ------------------------------------------------------------------ LIZARDS (level 2)
// They stalk the corgi back and forth, turn around to find him, leap when he's
// close and stack on each other's heads until the tower reaches him.
// Every lizard level also has:
//  - Night Watch lizards (opts.watch): they patrol with a lantern instead of
//    chasing. Step into the light and an alarm calls drones down on you.
//  - Return to Sender: a lizard on the ground lobs a parcel that flies at you
//    and boomerangs back to its hands.
//  - Drone grabbing: a lizard that leaps into a drone grabs on and dangles
//    from it, and lets go when it's right above you.
const CONE_LEN = 520, CONE_HALF = 0.42, CONE_TILT = -0.22;
export class Lizard {
    constructor(fromLeft, x, opts) {
        this.type = 'mailman';
        this.isLizard = true;
        this.w = 104 * G.MAILMAN_SCALE; this.h = 156 * G.MAILMAN_SCALE;
        this.groundY = SCREEN_HEIGHT - (this.h + 10);
        this.x = x != null ? x : (fromLeft ? -this.w : G.SCREEN_WIDTH);
        this.y = this.groundY;
        this.vx = 0; this.vy = 0;
        this.state = 'ground';
        this.below = null; this.above = null; this.stackOff = 0;
        this.face = fromLeft ? 1 : -1;
        this.turnT = 0; this.jumpCD = 1000 + Math.random() * 1500;
        this.dartT = 0; this.freezeT = 0;
        this.yaw = this.face > 0 ? -0.3 : -Math.PI + 0.3;
        this.markedForDeletion = false;
        this.currentWobble = 0;
        this.pivot = new THREE.Group();
        this.look = cast(inDesert() ? CAST.egypt : CAST.lizards);
        this.inner = inDesert() ? buildWalker(this.look.v, skin(), 'egypt') : buildWalker(anyOf(WALKERS), this.look.v);
        this.inner.scale.setScalar(this.h / 187);
        this.inner.position.y = -this.h / 2 + 20;      // feet on the road
        this.pivot.add(this.inner);
        G.actors.add(this.pivot);
        this.shadow = makeShadow();
        this.track = this.freeTrack(); this.lane = this.track;
        this.pivot.scale.z = 0.4;        // (slimmed front to back like everyone else on the road)
        this.throwCD = 2500 + Math.random() * 3000; this.throwT = 0;
        if (opts && opts.watch) this.makeWatch();
    }
    // the track with the most room around here
    freeTrack() {
        let best = LIZARD_TRACKS[0], most = -1;
        for (const z of LIZARD_TRACKS) {
            let room = 700 + Math.random();
            for (const o of G.obstacles || []) {
                if (o === this || !o.isLizard || o.below || o.state === 'dangle' || o.markedForDeletion || o.track !== z) continue;
                room = Math.min(room, Math.abs(o.x - this.x));
            }
            if (room > most) { most = room; best = z; }
        }
        return best;
    }
    // two on the same track don't stand in each other: whoever's further from the hero hangs back
    keepApart(obsArray, dx) {
        for (const o of obsArray) {
            if (o === this || !o.isLizard || o.markedForDeletion || o.state !== 'ground' || o.track !== this.track) continue;
            const d = o.x - this.x, gap = this.w * 0.62;
            if (Math.abs(d) >= gap) continue;
            const far = Math.abs(G.corg.x + G.corg.w / 2 - o.x - o.w / 2);
            if (Math.abs(dx) < far || (Math.abs(dx) === far && obsArray.indexOf(this) < obsArray.indexOf(o))) continue;
            const room = this.freeTrack();       // step over to another track if there's one with space
            if (!this.above && room !== this.track && !obsArray.some(p => p !== this && p.isLizard && p.state === 'ground' && p.track === room && Math.abs(p.x - this.x) < gap)) { this.track = room; return; }
            const push = Math.min(1.6 * G.dt, gap - Math.abs(d));
            this.x += (d > 0 || (d === 0 && dx > 0) ? -1 : 1) * push;
            return;
        }
    }
    // a lantern in hand and a cone of light in front of it
    makeWatch() {
        this.watch = true;
        this.alarmCD = 1500; this.alarmT = 0; this.patrolT = 2000 + Math.random() * 2000;
        this.lamp = new THREE.Group();
        this.lamp.position.set(this.w * 0.34, this.h * 0.06, 0);
        const lan = new THREE.Group();
        TB(lan, 0x3A2E2E, 14, 4, 14, 0, 12, 0); TB(lan, 0x3A2E2E, 16, 4, 16, 0, -12, 0);
        const glassM = noOutline(new THREE.MeshBasicMaterial({ color: 0xFFE59A }));
        const gl = new THREE.Mesh(new THREE.BoxGeometry(11, 20, 11), glassM); lan.add(gl);
        addOutlines(lan);
        this.lamp.add(lan);
        const pts = [0, 0, 0], N = 12;
        for (let i = 0; i <= N; i++) { const a = CONE_TILT - CONE_HALF + (2 * CONE_HALF * i) / N; pts.push(Math.cos(a) * CONE_LEN, Math.sin(a) * CONE_LEN, 0); }
        const idx = []; for (let i = 1; i <= N; i++) idx.push(0, i, i + 1);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); geo.setIndex(idx);
        this.coneMat = noOutline(new THREE.MeshBasicMaterial({ color: 0xFFE59A, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
        const cone = new THREE.Mesh(geo, this.coneMat);
        cone.position.z = -25;
        this.lamp.add(cone);
        this.pivot.add(this.lamp);
    }
    // is the hero standing in the lantern light?
    spots(c) {
        const lx = this.x + this.w / 2 + this.face * this.w * 0.34, ly = this.y + this.h / 2 - this.h * 0.06;
        const hx = c.x + c.w / 2, hy = c.y + c.h / 2;
        const d = (hx - lx) * this.face;
        if (d < 10 || d > CONE_LEN) return false;
        const ang = Math.atan2(-(hy - ly), d);
        return Math.abs(ang - CONE_TILT) < CONE_HALF;
    }
    updateWatch(frameTime) {
        const c = G.corg;
        if (this.alarmCD > 0) this.alarmCD -= frameTime;
        if (this.alarmT > 0) this.alarmT -= frameTime / 1000;
        if (this.turnT > 0) {                       // stops, looks around, turns back
            this.turnT -= frameTime;
            if (this.state === 'ground') this.x -= G.scroll * G.dt;
            // (with the road going by he gets along faster to the left, so he goes that way for less long)
            if (this.turnT <= 0) { this.turnT = 0; this.face = -this.face; this.patrolT = (2200 + Math.random() * 2400) * (G.scroll && this.face < 0 ? 0.55 : 1); }
        } else {
            this.x += (!G.scroll ? this.face * 1.1 : this.face > 0 ? 2.1 : -G.scroll - 0.8) * G.dt;
            this.patrolT -= frameTime;
            const atEdge = this.entered && (this.face > 0 ? this.x > G.SCREEN_WIDTH - this.w * 1.1 : this.x < this.w * 0.1);
            if (this.patrolT <= 0 || atEdge) this.turnT = 650;
        }
        if (this.state === 'air') {                 // knocked off his feet
            this.vy += GRAVITY * G.dt; this.x += this.vx * G.dt; this.y += this.vy * G.dt;
            if (this.y >= this.groundY) { this.y = this.groundY; this.state = 'ground'; this.vx = this.vy = 0; this.tumbling = false; }
        }
        if (c && G.gameState === 'PLAY' && this.alarmCD <= 0 && this.entered && !c.ghosting && this.spots(c)) this.raiseAlarm(c);
        if (!this.entered && this.x > 0 && this.x < G.SCREEN_WIDTH - this.w) this.entered = true;
        if (this.entered) this.x = Math.max(-this.w * 0.3, Math.min(G.SCREEN_WIDTH - this.w * 0.7, this.x));
    }
    raiseAlarm(c) {
        this.alarmCD = 5500; this.alarmT = 1.2;
        sfx.alarm();
        spawnWord('!!', this.x + this.w * 0.2, this.y - 70, 'boss');
        // a drone dives in at the hero's height, and every lizard nearby pounces
        const laneH = (SCREEN_HEIGHT * (2 / 3)) / 3;
        const lane = Math.max(0, Math.min(2, Math.floor((c.y + c.h / 2) / laneH)));
        const d = new Obstacle('drone', lane); d.aims = true; d.speedMult *= 1.2;
        G.obstacles.push(d);
        for (const o of G.obstacles) if (o.isLizard && !o.watch && Math.abs(o.x - c.x) < 600) o.jumpCD = 0;
    }
    // Return to Sender: lob a parcel at the hero now and then
    maybeThrow(dx, frameTime) {
        if (this.throwCD > 0) { this.throwCD -= frameTime; return; }
        if (G.gameState !== 'PLAY' || (G.playMode !== 'NORMAL' && G.playMode !== 'DEV') || this.turnT > 0 || !this.entered) return;
        const ad = Math.abs(dx);
        if (ad < 280 || ad > 950 || Math.random() > 0.004 * G.dt) return;
        if (G.obstacles.filter(o => o.type === 'parcel' && !o.markedForDeletion).length >= 2) return;
        this.throwCD = 4500 + Math.random() * 3500; this.throwT = 0.35;
        G.obstacles.push(new ReturnParcel(this));
    }
    // a drone low enough to leap up and grab
    droneInReach(obsArray) {
        for (const o of obsArray) {
            if (o.type !== 'drone' || o.isFalling || o.isGuidedDescending || o.passenger || o.markedForDeletion || (G.corg && G.corg.ridingDrone === o)) continue;
            const bottom = o.y + o.h;
            if (Math.abs((o.x + o.w / 2) - (this.x + this.w / 2)) < 260 && bottom < this.y + 20 && bottom > this.y - 300) return o;
        }
        return null;
    }
    grab(d) {
        this.state = 'dangle'; this.drone = d; d.passenger = this;
        this.vx = this.vy = 0; this.swayT = Math.random() * 6;
        if (Math.random() < 0.5) sfx.hiss();
    }
    letGo() {
        if (this.drone && this.drone.passenger === this) this.drone.passenger = null;
        this.drone = null; this.state = 'air'; this.vx = 0; this.vy = 0;
        this.jumpCD = Math.max(this.jumpCD, 1200);
    }
    updateDangle() {
        const d = this.drone;
        if (!d || d.markedForDeletion || d.isFalling || d.isGuidedDescending) { this.letGo(); return; }
        // carried off the screen with it
        if (d.x + d.w < -80 || d.x > G.SCREEN_WIDTH + 80) { this.markedForDeletion = true; if (d.passenger === this) d.passenger = null; return; }
        this.swayT += 0.08 * G.dt;
        this.x = d.x + d.w / 2 - this.w / 2 + Math.sin(this.swayT) * 6;
        this.y = d.y + d.currentWobble + d.h * 0.72 - this.h * 0.04;
        // drop on the hero from above
        const c = G.corg;
        if (c && G.gameState === 'PLAY' && Math.abs((c.x + c.w / 2) - (this.x + this.w / 2)) < 45 && c.y > this.y + this.h * 0.6 && Math.random() < 0.08 * G.dt) this.letGo();
    }
    get movingRight() { return this.face > 0; }
    stackHeight() { let n = 1, b = this.below; while (b && n < 12) { n++; b = b.below; } return n; }
    top() { let t = this, n = 0; while (t.above && n++ < 12) t = t.above; return t; }
    bottom() { let b = this, n = 0; while (b.below && n++ < 12) b = b.below; return b; }
    stackOffFor(tg) { return Math.max(-this.w * 0.12, Math.min(this.w * 0.12, (this.x - tg.x) * 0.3)); }
    carries(o) { let a = this.above, n = 0; while (a && n++ < 12) { if (a === o) return true; a = a.above; } return false; }
    startClimb(target) {
        // reserve the spot on top so nobody else takes it mid-climb
        target.above = this;
        this.track = target.track;
        this.climbTarget = target;
        this.state = 'climb';
        this.climbT = 0;
        this.climbFrom = { x: this.x, y: this.y };
        this.climbDur = 420 + 380 * Math.max(1, (this.y - (target.y - this.h * 0.78)) / (this.h * 0.78));
        if (Math.random() < 0.35) sfx.hiss();
    }
    detach() {
        if (this.below) { this.below.above = null; this.below = null; }
        this.state = 'air'; this.vx = 0; this.vy = 0;
    }
    kill() {
        if (this.markedForDeletion) return;
        this.markedForDeletion = true;
        if (this.drone && this.drone.passenger === this) this.drone.passenger = null;
        if (this.climbTarget && this.climbTarget.above === this) this.climbTarget.above = null;
        if (this.above) { this.above.below = null; this.above.state = 'air'; this.above.vy = 0; this.above = null; }
        if (this.below) { this.below.above = null; this.below = null; }
        spawnParticles(this.x + this.w / 2, this.y + this.h / 2, ['#6E9F5A', '#4F8F84', '#8E9B4E', '#F7E3A9'], 40);
    }
    // a bike plowed through the tower: this lizard goes flying, and everyone
    // stacked above it loses their footing and tumbles down too. They land
    // dazed, get back up and start building the tower again.
    knock(dir) {
        const above = [];
        for (let a = this.above, n = 0; a && n < 12; a = a.above, n++) above.push(a);
        if (this.below && this.below.above === this) this.below.above = null;
        if (this.climbTarget && this.climbTarget.above === this) this.climbTarget.above = null;
        this.fling(dir, 1);
        above.forEach((l, i) => l.fling(Math.random() < 0.3 ? -dir : dir, 0.55 + 0.15 * i));
        spawnParticles(this.x + this.w / 2, this.y + this.h * 0.6, ['#6E9F5A', '#8E9B4E', '#CF9579'], 12);
        sfx.thwack();
    }
    fling(dir, power) {
        this.below = null; this.above = null; this.climbTarget = null;
        this.state = 'air';
        this.vx = dir * (4 + Math.random() * 3) * power;
        this.vy = -(5 + Math.random() * 3) * power;
        this.tumbling = true;
        this.spin = dir * (5 + Math.random() * 4);
    }
    leapTo(tx, ty) {
        // ballistic hop that lands at (tx, ty)
        const T = 38;
        this.vx = (tx - this.x) / T;
        this.vy = (ty - this.y - 0.5 * GRAVITY * T * T) / T;
        this.vy = Math.max(-17, Math.min(-7, this.vy));
        if (this.below) { this.below.above = null; this.below = null; }
        this.state = 'air';
        if (Math.random() < 0.5) sfx.hiss();
    }
    update(obsArray, frameTime) {
        if (this.markedForDeletion || !G.corg) return;
        // fell through a hole in the bridge: tumble down into the river
        if (this.pit) {
            this.vy += GRAVITY * G.dt; this.y += this.vy * G.dt;
            if (this.y > SCREEN_HEIGHT + 400) this.markedForDeletion = true;
            return;
        }
        if (this.throwT > 0) this.throwT -= frameTime / 1000;
        if (this.watch) { this.updateWatch(frameTime); return; }
        if (this.state === 'dangle') { this.updateDangle(); return; }
        const cx = G.corg.x + G.corg.w / 2, mx = this.x + this.w / 2;
        const dx = cx - mx;
        // turning around is slow and deliberate: they stop, look, then turn
        const want = dx >= 0 ? 1 : -1;
        if (want !== this.face) { this.turnT += frameTime; if (this.turnT > 420) { this.face = want; this.turnT = 0; } }
        else this.turnT = 0;
        if (this.jumpCD > 0) this.jumpCD -= frameTime;
        const near = Math.abs(dx) < 380;
        // a bike riding through a tower knocks it over
        const inTower = this.below || this.state === 'climb' || (this.above && this.above.below === this);
        if (inTower && !this.tumbling) {
            const r = this.getRect();
            for (const o of obsArray) {
                if (o.type !== 'bike' || o.markedForDeletion || o.isFalling || !colliderect(r, o.getRect())) continue;
                this.knock(o.movingRight ? 1 : -1);
                break;
            }
        }
        if (this.state === 'stack') {
            const b = this.below;
            if (!b || b.markedForDeletion) { this.detach(); }
            else {
                this.x = b.x + this.stackOff; this.track = b.track;
                this.y = b.y - this.h * 0.78;
                // from the top of a tower they lunge at a nearby corgi
                if (!this.above && near && this.jumpCD <= 0 && Math.random() < 0.012 * G.dt && G.corg.y < this.y) {
                    this.jumpCD = 2200;
                    this.leapTo(G.corg.x, G.corg.y - this.h * 0.4);
                }
            }
        } else if (this.state === 'climb') {
            const tg = this.climbTarget;
            if (!tg || tg.markedForDeletion || tg.state === 'air') {
                if (tg && tg.above === this) tg.above = null;
                this.climbTarget = null; this.state = 'air'; this.vx = 0; this.vy = 0;
            } else {
                this.climbT = Math.min(1, this.climbT + frameTime / this.climbDur);
                const k = this.climbT;
                const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
                const endX = tg.x + this.stackOffFor(tg), endY = tg.y - this.h * 0.78;
                // hand-over-hand: pull up in little jerks
                const jerk = Math.max(0, Math.sin(k * Math.PI * 6)) * 4;
                this.x = this.climbFrom.x + (endX - this.climbFrom.x) * Math.min(1, ease * 1.4);
                this.y = this.climbFrom.y + (endY - this.climbFrom.y) * ease - jerk;
                if (k >= 1) {
                    this.state = 'stack'; this.below = tg; this.climbTarget = null; this.track = tg.track;
                    this.stackOff = this.stackOffFor(tg);
                }
            }
        } else if (this.state === 'ground') {
            // the road carries whoever stands still on it; at the edge of the screen they have to walk to stay on
            const S = G.scroll, atEdge = S && (!this.entered || this.x <= -this.w * 0.28);
            if (atEdge) this.freezeT = 0;
            if (this.freezeT > 0) { this.freezeT -= frameTime; this.x -= S * G.dt; }
            else {
                if (this.dartT > 0) this.dartT -= frameTime;
                else if (Math.random() < 0.004 * G.dt) this.dartT = 380;
                if (Math.random() < 0.003 * G.dt) this.freezeT = 500 + Math.random() * 600;
                // to the left they have to outpace the road, or they'd be walking backwards on it
                const dart = this.dartT > 0, sp = this.face > 0 || !S ? (dart ? 4.6 : 1.7) : S + (dart ? 2.6 : 1);
                if (this.turnT === 0 && Math.abs(dx) > 30) this.x += this.face * sp * G.dt;
                else this.x -= S * G.dt;
            }
            this.keepApart(obsArray, dx);
            // bumped into another lizard? climb straight up its back
            if (!this.above && this.entered) {
                for (const o of obsArray) {
                    if (!o.isLizard || o === this || o.markedForDeletion || o.state === 'air' || o.state === 'climb' || o.state === 'dangle' || o.watch) continue;
                    const base = o.state === 'stack' ? o.bottom() : o;
                    if (base.state !== 'ground') continue;
                    const ddx = (base.x + base.w / 2) - (this.x + this.w / 2);
                    if (Math.abs(ddx) < this.w * 0.55 && (Math.sign(ddx) === this.face || Math.abs(ddx) < this.w * 0.25)) {
                        const t = base.top();
                        if (t === this || this.carries(t) || t.state === 'climb' || t.above || t.stackHeight() >= 4) continue;
                        this.startClimb(t);
                        break;
                    }
                }
            }
            if (this.state === 'ground' && !this.above) this.maybeThrow(dx, frameTime);
            if (this.state === 'ground' && !this.above && this.jumpCD <= 0 && G.playMode !== 'TUTORIAL') {
                const d = this.droneInReach(obsArray);
                if (d && Math.random() < 0.02 * G.dt) { this.jumpCD = 2200; this.leapTo(d.x + d.w / 2 - this.w / 2, d.y + d.h * 0.7); }
            }
            if (this.state === 'ground' && near && this.jumpCD <= 0 && !this.above && Math.random() < 0.028 * G.dt) {
                this.jumpCD = 1800 + Math.random() * 1200;
                // prefer climbing a tower that's closer to the corgi
                let best = null, bd = 1e9;
                for (const o of obsArray) {
                    if (!o.isLizard || o === this || o.markedForDeletion || o.state === 'air' || o.state === 'climb' || o.state === 'dangle' || o.watch) continue;
                    const t = o.top();
                    if (t.state === 'climb') continue;
                    if (t === this || this.carries(t) || t.stackHeight() >= 4) continue;
                    const d = Math.abs((t.x + t.w / 2) - cx);
                    if (Math.abs(t.x - this.x) < 420 && d < bd) { bd = d; best = t; }
                }
                if (best && bd < Math.abs(dx) + 60) this.leapTo(best.x, best.y - this.h * 0.78);
                else this.leapTo(this.x + Math.sign(dx) * Math.min(260, Math.abs(dx)), Math.min(this.groundY, G.corg.y));
            }
        } else { // airborne
            this.vy += GRAVITY * G.dt;
            this.x += this.vx * G.dt;
            this.y += this.vy * G.dt;
            // leapt into a drone? grab on and hang from it
            if (!this.tumbling) {
                const r = this.getRect();
                for (const o of obsArray) {
                    if (o.type !== 'drone' || o.isFalling || o.isGuidedDescending || o.passenger || o.markedForDeletion || (G.corg && G.corg.ridingDrone === o)) continue;
                    if (colliderect(r, o.getRect())) { this.grab(o); return; }
                }
            }
            if (this.vy > 0 && !this.tumbling) {
                for (const o of obsArray) {
                    if (!o.isLizard || o === this || o.markedForDeletion || o.state === 'air' || o.state === 'climb' || o.state === 'dangle' || o.watch || o.above || this.carries(o)) continue;
                    const landY = o.y - this.h * 0.78;
                    if (Math.abs((o.x + o.w / 2) - (this.x + this.w / 2)) < this.w * 0.5 && this.y >= landY - 6 && this.y <= landY + 24) {
                        this.state = 'stack'; this.below = o; o.above = this; this.track = o.track;
                        this.stackOff = Math.max(-this.w * 0.15, Math.min(this.w * 0.15, this.x - o.x));
                        this.vx = this.vy = 0;
                        break;
                    }
                }
            }
            if (this.state === 'air' && this.y >= this.groundY) {
                this.y = this.groundY; this.state = 'ground'; this.vx = this.vy = 0;
                this.track = this.freeTrack();
                if (this.tumbling) { this.tumbling = false; this.freezeT = 600 + Math.random() * 500; this.jumpCD = Math.max(this.jumpCD, 1400); }
            }
        }
        if (!this.entered && this.x > 0 && this.x < G.SCREEN_WIDTH - this.w) this.entered = true;
        if (this.entered) this.x = Math.max(-this.w * 0.3, Math.min(G.SCREEN_WIDTH - this.w * 0.7, this.x));
    }
    draw(dtSec) {
        this.lane += ((this.state === 'dangle' ? 0 : this.track) - this.lane) * Math.min(1, dtSec * 7);      // (steps across, doesn't jump)
        const near = 1 - this.lane / CAM_D;
        this.pivot.position.set(wx(this.x + this.w / 2) * near, (wy(this.y + this.h / 2) + roadLift(this.x + this.w / 2, this.groundY - this.y)) * near, this.lane);
        this.pivot.rotation.z = this.tumbling ? this.pivot.rotation.z - this.spin * dtSec : 0;
        const target = this.face > 0 ? -0.3 : -Math.PI + 0.3;
        // turning sweeps through facing the camera - an unsettling stare
        this.yaw += (target - this.yaw) * Math.min(1, dtSec * 5);
        this.inner.rotation.y = this.yaw;
        const over = overGround(this, this.pivot.position.x), still = Math.abs(over) < 0.5 * G.dt;
        let pose = 'stalk';
        if (this.tumbling) pose = 'look';
        else if (this.state === 'dangle') pose = 'hang';
        else if (this.throwT > 0) pose = 'reach';
        else if (this.watch) pose = still ? 'look' : Math.abs(over) > 3 * G.dt ? 'stalk' : 'walk';      // (some of them only know how to stroll)
        else if (this.state === 'air') pose = 'leap';
        else if (this.state === 'climb') pose = 'climb';
        else if (this.state === 'stack') pose = this.above ? 'look' : 'reach';
        else if (still) pose = 'look';
        this.inner.userData.stepped = over * this.face;
        this.inner.userData.update(dtSec, pose);
        if (this.lamp) {
            this.lamp.scale.x = this.face;
            const alarm = this.alarmT > 0 && Math.floor(this.alarmT * 8) % 2 === 0;
            this.coneMat.color.setHex(this.alarmT > 0 ? (alarm ? 0xFF5A4A : 0xFFB090) : 0xFFE59A);
            this.coneMat.opacity = this.alarmT > 0 ? 0.35 : 0.18 + Math.sin(performance.now() / 300) * 0.04;
        }
        placeShadow(this.shadow, this.x + this.w / 2, this.state === 'ground' ? this.y + this.h : this.y + this.h + 100, this.w);
    }
    getRect() { return { x: this.x + this.w * 0.28, y: this.y + this.h * 0.12, w: this.w * 0.44, h: this.h * 0.8 }; }
    remove() { G.actors.remove(this.pivot); disposeModel(this.pivot); G.actors.remove(this.shadow); }
}

// ------------------------------------------------------------------ RAMP TRUCKS (levels 3 & 4)
const TRUCK_S = 1.25;       // the size of the trucks
// Height of the walkable top of a truck (cab roof, cargo roof, ramp) at screen x, or null.
export function truckSurface(t, cx) {
    if (t.surface) return t.surface(cx);       // (the desert's stone ramp)
    const rel = cx - (t.x + t.w / 2);
    const bottom = t.y + t.h;
    const k = TRUCK_S, off = 20;
    const m = (rel - off) / k;                 // into truck-model units
    if (m >= -160 && m < -76) return bottom - 136 * k;       // cab roof
    if (m >= -76 && m <= 162) return bottom - 176 * k;       // cargo roof
    if (m > 162 && m <= 162 + TRUCK.rampLen) return bottom - TRUCK.roofY * k * (1 - (m - 162) / TRUCK.rampLen); // ramp
    return null;
}
// The truck sits further back on the street than everyone else, so carriers,
// lizards and bikes pass in front of it instead of clipping through it. It's
// scaled up by TRUCK_K to look the same size from the camera; being further
// back it sits TRUCK_LIFT px higher on screen, so its logical y moves up to
// match and the roof and ramp you stand on still line up with the model.
const CAM_D = (GAME_H / 2) / Math.tan(15 * Math.PI / 180); // camera distance (30deg FOV)
const TRUCK_Z = 130;
const TRUCK_K = (CAM_D + TRUCK_Z) / CAM_D;
const TRUCK_LIFT = (SCREEN_HEIGHT - 14 - GAME_H / 2) * (1 - 1 / TRUCK_K);
export class Truck {
    constructor() {
        this.type = 'truck';
        this.w = TRUCK.bodyW * TRUCK_S; this.h = TRUCK.h * TRUCK_S;
        this.x = G.SCREEN_WIDTH + 40;
        this.y = SCREEN_HEIGHT - this.h - 14 - TRUCK_LIFT;
        this.movingRight = false;
        this.markedForDeletion = false;
        this.currentWobble = 0;
        this.pivot = new THREE.Group();
        this.inner = buildMailTruck(G.lizardsActive()); // a scaly driver at night
        this.inner.scale.setScalar(TRUCK_S);
        this.inner.position.set(20, -this.h / 2, -30);
        this.inner.rotation.y = 0; // perfectly side-on
        this.pivot.add(this.inner);
        G.actors.add(this.pivot);
        this.shadow = makeShadow();
        this.bikesLeft = 1 + (Math.random() < 0.6 ? 1 : 0);
        this.nextBike = 400;
    }
    // it's parked: it goes by exactly as fast as the street it stands on
    get speedMult() { return BACKGROUND_SCROLL_SPEED * 1.15 / TRUCK_K / G.currentObsSpeed; }
    // ramp runs from rampFoot (ground) up to rampTop (roof height) at the truck's rear
    rampTopX() { return this.x + this.w + 30; }
    rampFootX() { return this.rampTopX() + TRUCK.rampLen * TRUCK_S; }
    update(obsArray, frameTime) {
        this.x -= G.currentObsSpeed * this.speedMult * G.dt;
        if (this.bikesLeft > 0 && this.x < G.SCREEN_WIDTH - 200) {
            this.nextBike -= frameTime;
            if (this.nextBike <= 0) { this.bikesLeft--; this.nextBike = 1100; G.obstacles.push(new RampBike(this)); }
        }
    }
    kill() {
        if (this.markedForDeletion) return;
        this.markedForDeletion = true;
        spawnParticles(this.x + this.w / 2, this.y + this.h / 2, ['#F3E2AE', '#3F7D69', '#8D4645', '#E99467'], 70);
    }
    draw(dtSec) {
        this.pivot.position.set(wx(this.x + this.w / 2) * TRUCK_K, wy(this.y + this.h / 2) * TRUCK_K, -TRUCK_Z);
        this.pivot.scale.setScalar(TRUCK_K);
        this.inner.userData.update(dtSec, 0);       // parked: wheels still
        placeShadow(this.shadow, this.x + this.w / 2, SCREEN_HEIGHT - 30, this.w * 1.2 * TRUCK_K);
        this.shadow.position.x *= TRUCK_K; this.shadow.position.z = -TRUCK_Z + 10;
    }
    getRect() { return { x: this.x + 10, y: this.y + 20, w: this.w - 20, h: this.h - 20 }; }
    remove() { G.actors.remove(this.pivot); disposeModel(this.pivot); G.actors.remove(this.shadow); }
}

// The Express Van and a firing Sorting Beam flatten any other enemy in their way.
function plowThrough(hazard, obsArray) {
    const r = hazard.getRect();
    for (const o of obsArray || G.obstacles) {
        if (o === hazard || o.markedForDeletion || o.type === 'van' || o.type === 'beam') continue;
        if (o.type === 'drone' && o.isFalling) continue;
        if (colliderect(r, o.getRect())) o.kill();
    }
}

// ------------------------------------------------------------------ EXPRESS VAN (Allie's levels)
// A lizard-driven van that never stops, with a tower of lizards on its roof all
// the way to the top of the screen: no way over it, no way round it. Ghost through.
export class ExpressVan {
    constructor() {
        this.type = 'van'; this.harmful = true;
        this.w = TRUCK.bodyW * TRUCK_S; this.h = TRUCK.h * TRUCK_S;
        this.x = G.SCREEN_WIDTH + 650;           // starts well off screen: you hear it first
        this.y = SCREEN_HEIGHT - this.h - 14 - TRUCK_LIFT;
        this.speedMult = 1.7;
        this.movingRight = false;
        this.markedForDeletion = false;
        this.currentWobble = 0;
        this.pivot = new THREE.Group();
        this.inner = buildMailTruck(true, { express: true });
        this.inner.scale.setScalar(TRUCK_S);
        this.inner.position.set(20, -this.h / 2, -30);
        this.pivot.add(this.inner);
        // the lizard tower on the cargo roof, two columns wide, up past the top of the screen
        this.riders = [];
        const LH = 156 * G.MAILMAN_SCALE, roofY = this.y + this.h - 176 * TRUCK_S;   // screen y of the cargo roof
        const rows = Math.ceil(roofY / (LH * 0.78));
        for (let r = 0; r < rows; r++) for (const cx of [-12, 136]) {
            const m = buildWalker(Math.floor(Math.random() * WALKERS.length), Math.floor(Math.random() * LIZARD_SKINS.length));
            m.scale.setScalar(LH / 187);
            m.position.set(cx + (r % 2 ? 10 : -10), -this.h / 2 + 176 * TRUCK_S + r * LH * 0.78, -20 + (cx > 0 ? 18 : 0));
            m.rotation.y = 0.3 + (Math.random() - 0.5) * 0.4;
            m.userData.pose = r === rows - 1 ? 'reach' : (Math.random() < 0.5 ? 'look' : 'hiss');
            this.pivot.add(m);
            this.riders.push(m);
        }
        G.actors.add(this.pivot);
        this.shadow = makeShadow();
        this.warn = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture('HONK HONK!', 'boss'), transparent: true, depthWrite: false }));
        this.warn.scale.set(170, 106, 1);
        G.actors.add(this.warn);
        sfx.honk();
    }
    update(obsArray) {
        this.x -= G.currentObsSpeed * this.speedMult * G.dt;
        if (!this.cleared && G.corg && this.x + this.w < G.corg.x) this.cleared = true;
        if (this.x < G.SCREEN_WIDTH) plowThrough(this, obsArray);
    }
    kill() { }                                   // nothing stops the Express
    draw(dtSec) {
        this.pivot.position.set(wx(this.x + this.w / 2) * TRUCK_K, wy(this.y + this.h / 2) * TRUCK_K, -TRUCK_Z);
        this.pivot.scale.setScalar(TRUCK_K);
        this.inner.userData.update(dtSec, G.dt ? -overGround(this, this.pivot.position.x) / G.dt / TRUCK_S / TRUCK_K : 0);
        for (const m of this.riders) m.userData.update(dtSec, m.userData.pose);
        placeShadow(this.shadow, this.x + this.w / 2, SCREEN_HEIGHT - 30, this.w * 1.2 * TRUCK_K);
        this.shadow.position.x *= TRUCK_K; this.shadow.position.z = -TRUCK_Z + 10;
        // the warning bubble rides the right edge until the van shows up
        const off = this.x > G.SCREEN_WIDTH - 60;
        this.warn.visible = off;
        if (off) this.warn.position.set(wx(G.SCREEN_WIDTH - 110), wy(SCREEN_HEIGHT - 260) + Math.sin(performance.now() / 70) * 6, 60);
    }
    getRect() { return { x: this.x + 46, y: -200, w: this.w - 92, h: this.y + this.h + 200 }; }
    remove() { G.actors.remove(this.pivot); disposeModel(this.pivot); G.actors.remove(this.shadow); G.actors.remove(this.warn); this.warn.material.dispose(); }
}

// ------------------------------------------------------------------ SORTING BEAM (Allie's levels)
// A drone skims the top of the screen and sweeps a scanning beam from the sky to
// the street. It's far too tall to jump: ghost through it.
const beamGeo = new THREE.BoxGeometry(1, 1, 1); beamGeo.userData.shared = true;
export class SortingBeam {
    constructor() {
        this.type = 'beam'; this.harmful = true;
        this.w = G.BASE_DRONE_WIDTH; this.h = this.w * DRONE_ASPECT.j;
        this.x = G.SCREEN_WIDTH + 30;
        this.y = -this.h * 0.25;
        this.speedMult = 1.25;
        this.movingRight = false;
        this.markedForDeletion = false;
        this.currentWobble = 0;
        this.warmT = 0; this.on = false;
        this.pivot = new THREE.Group();
        this.inner = buildDrone('j', { w: this.w });
        this.inner.position.y = this.h / 2; this.inner.rotation.y = 0.35;
        this.pivot.add(this.inner);
        G.actors.add(this.pivot);
        this.beamMat = noOutline(new THREE.MeshBasicMaterial({ color: 0xFF5A7A, transparent: true, opacity: 0.15, depthWrite: false, blending: THREE.AdditiveBlending }));
        this.coreMat = noOutline(new THREE.MeshBasicMaterial({ color: 0xFFF0F4, transparent: true, opacity: 0, depthWrite: false }));
        this.beam = new THREE.Mesh(beamGeo, this.beamMat);
        this.core = new THREE.Mesh(beamGeo, this.coreMat);
        G.actors.add(this.beam, this.core);
        sfx.dash();
    }
    get top() { return this.y + this.h * 0.8; }
    get bottom() { return SCREEN_HEIGHT - 30; }
    update(obsArray, frameTime) {
        this.x -= G.currentObsSpeed * this.speedMult * G.dt;
        this.currentWobble = Math.sin(this.x / 60) * 4;
        // warms up (a thin flicker) for a moment once it's on screen, then fires
        if (!this.on && this.x < G.SCREEN_WIDTH - this.w * 0.6) {
            this.warmT += frameTime;
            if (this.warmT > 700) { this.on = true; sfx.beam(); }
        }
        if (this.on && !this.cleared && G.corg && this.x + this.w / 2 < G.corg.x - 40) this.cleared = true;
        if (this.on) plowThrough(this, obsArray);
    }
    kill() { }
    draw(dtSec) {
        const cx = this.x + this.w / 2;
        this.pivot.position.set(wx(cx), wy(this.y + this.currentWobble + this.h / 2), 0);
        this.inner.userData.update(dtSec, 'walk');
        const top = this.top, bot = this.bottom, t = performance.now() / 1000;
        const width = this.on ? 34 + Math.sin(t * 40) * 4 : 6;
        for (const [m, k] of [[this.beam, 1], [this.core, 0.3]]) {
            m.position.set(wx(cx), wy((top + bot) / 2), 5);
            m.scale.set(width * k, bot - top, width * k);
        }
        this.beamMat.opacity = this.on ? 0.55 : (Math.floor(t * 12) % 2 ? 0.25 : 0.05);
        this.coreMat.opacity = this.on ? 0.9 : 0;
    }
    getRect() {
        if (!this.on) return { x: -5000, y: -5000, w: 0, h: 0 };
        const cx = this.x + this.w / 2;
        return { x: cx - 16, y: this.top, w: 32, h: this.bottom - this.top };
    }
    remove() {
        G.actors.remove(this.pivot, this.beam, this.core); disposeModel(this.pivot);
        this.beamMat.dispose(); this.coreMat.dispose();
    }
}

// ------------------------------------------------------------------ CHARIOT JAVELINS (level 13)
// Special delivery: a javelin with a letter pinned to it. It's held up until the rider
// throws, flies in an arc at where the hero is, and stands quivering in the sand after.
const LOOK_MS = 1400, DRAW_MS = 550, THROW_MS = 1050;       // how long he's looked at, draws back, and has it back before it flies
const _hand = new THREE.Vector3();
export class Javelin {
    constructor(thrower) {
        this.type = 'javelin'; this.harmful = false;
        this.thrower = thrower; this.held = true; this.stuck = false;
        this.w = 34; this.h = 20; this.x = this.y = 0; this.vx = this.vy = 0; this.t = 0;
        this.markedForDeletion = false; this.currentWobble = 0; this.ang = 0;
        this.pivot = new THREE.Group();
        const r = this.rod = new THREE.Group();       // along x, its point at the front (0)
        TB(r, 0x8D6A55, 112, 5, 5, -66, 0, 0);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(8, 28, 4), toon(0xC9C2B4)); tip.rotation.z = -Math.PI / 2; tip.position.x = -4; r.add(tip);
        TB(r, 0xE8B84A, 9, 8, 8, -20, 0, 0);
        for (const k of [0, 1]) TB(r, k ? 0x2F5DA8 : 0xD9505A, 20, 16, 2, -112 + k * 12, 0, 0).rotation.x = k * Math.PI / 2;
        this.letter = new THREE.Group(); this.letter.position.set(-52, -4, 5); r.add(this.letter);
        TB(this.letter, 0xF6EBD2, 32, 22, 2, 0, -10, 0); TB(this.letter, 0xC9445A, 7, 7, 3, 0, -9, 0.5);
        addOutlines(r);
        this.pivot.add(r);
        G.actors.add(this.pivot);
        this.shadow = makeShadow();
        this.hold();
    }
    get movingRight() { return this.vx > 0; }
    hold() {        // in the rider's hand, or up by his ear if he can't say where that is
        const o = this.thrower, k = o.h / 187, m = o.x + o.w / 2, c = G.corg, hand = o.inner.userData.hand;
        if (hand) { hand(_hand); this.x = _hand.x + G.SCREEN_WIDTH / 2 - 60; this.y = wy(0) - _hand.y; }
        else { this.x = m + 22 * k; this.y = o.y + o.h - 10 - 236 * k; }
        if (c) this.ang = Math.max(-0.5, Math.min(0.5, Math.atan2(c.y + c.h / 2 - this.y, this.x - c.x - c.w / 2)));
    }
    fly() {
        const c = G.corg, speed = 23 * Math.max(1, G.currentObsSpeed / 9);
        this.held = false; this.harmful = true;
        const tx = c.x + c.w / 2, ty = c.y + c.h / 2, T = Math.max(22, (this.x - tx) / speed);
        this.vx = -Math.abs(this.x - tx) / T; this.vy = Math.max(-14, Math.min(14, (ty - this.y - 0.5 * JAVELIN_G * T * T) / T));
        sfx.toss();
    }
    update(obs, frameTime) {
        this.t += frameTime;
        if (this.held) {
            if (this.thrower.markedForDeletion) { this.markedForDeletion = true; return; }
            this.hold(); return;
        }
        if (this.stuck) { this.x -= BACKGROUND_SCROLL_SPEED * 1.15 * G.dt; return; }
        this.vy += JAVELIN_G * G.dt;
        this.x += this.vx * G.dt; this.y += this.vy * G.dt;
        this.ang = Math.atan2(this.vy, -this.vx);
        if (this.y > SCREEN_HEIGHT - 30) {
            this.stuck = true; this.harmful = false; this.t = 0; this.y = SCREEN_HEIGHT - 26;
            this.ang = Math.max(0.5, this.ang);
            spawnParticles(this.x, this.y, ['#E8D3A8', '#D9B583', '#CF9579'], 8); sfx.thwack();
        }
    }
    kill() {
        if (this.markedForDeletion || this.stuck || this.held) return;
        this.markedForDeletion = true;
        spawnParticles(this.x, this.y, ['#8D6A55', '#F6EBD2', '#E8B84A'], 16);
    }
    draw(dtSec) {
        this.pivot.position.set(wx(this.x), wy(this.y), this.held ? 34 : 20);
        const quiver = this.stuck ? Math.sin(this.t * 0.06) * 0.12 * Math.max(0, 1 - this.t / 600) : 0;
        this.rod.rotation.set(0, Math.PI, 0);         // (its point leads to the left)
        this.pivot.rotation.z = this.ang + quiver;
        this.letter.rotation.z = Math.sin(this.t * 0.03) * (this.stuck || this.held ? 0.08 : 0.3);
        placeShadow(this.shadow, this.x + 50, this.y, 90);
        if (this.held || this.stuck) this.shadow.visible = false;
    }
    getRect() { return this.held || this.stuck ? { x: -9999, y: -9999, w: 1, h: 1 } : { x: this.x - 4, y: this.y - 10, w: 46, h: 20 }; }
    remove() { G.actors.remove(this.pivot); disposeModel(this.pivot); G.actors.remove(this.shadow); }
}
const JAVELIN_G = 0.16;

// ------------------------------------------------------------------ RETURN TO SENDER
// A parcel a lizard throws at the hero. It slows, turns round and flies back to
// the lizard's hands - so it can get you twice.
export class ReturnParcel {
    constructor(thrower) {
        this.type = 'parcel'; this.harmful = true;
        this.thrower = thrower;
        this.w = 62 * G.ITEM_SCALE; this.h = 50 * G.ITEM_SCALE;
        this.dir = thrower.face;
        this.x = thrower.x + thrower.w / 2 + this.dir * thrower.w * 0.3 - this.w / 2;
        this.y = thrower.y + thrower.h * 0.2;
        const c = G.corg;
        this.ty = Math.max(SCREEN_HEIGHT * 0.3, Math.min(SCREEN_HEIGHT - 50 - this.h, c ? c.y + c.h / 2 - this.h / 2 : this.y));
        this.vx = this.dir * 15; this.ax = -this.dir * 0.21;
        this.returning = false;
        this.markedForDeletion = false;
        this.currentWobble = 0;
        this.pivot = new THREE.Group();
        const box = new THREE.Group();
        TB(box, 0xC9A27A, this.w, this.h, this.w * 0.7, 0, 0, 0);
        TB(box, 0xE8D3A8, this.w + 1, 8, this.w * 0.7 + 1, 0, 0, 0);
        TB(box, 0xE8D3A8, 8, this.h + 1, this.w * 0.7 + 1, 0, 0, 0);
        TB(box, 0xC9445A, this.w * 0.36, this.h * 0.24, 2, -this.w * 0.2, this.h * 0.24, this.w * 0.36);
        addOutlines(box);
        this.box = box;
        this.pivot.add(box);
        G.actors.add(this.pivot);
        this.shadow = makeShadow();
        sfx.toss();
        if (Math.random() < 0.5) spawnWord('Return to sender!', thrower.x, thrower.y - 70, 'boss');
    }
    get movingRight() { return this.vx > 0; }
    update() {
        this.vx = Math.max(-18, Math.min(18, this.vx + this.ax * G.dt));
        this.x += this.vx * G.dt;
        if (!this.returning && Math.sign(this.vx) === -this.dir) this.returning = true;
        const t = this.thrower;
        if (this.returning && t && !t.markedForDeletion && t.state !== 'dangle') {
            this.ty = t.y + t.h * 0.2;
            const tx = t.x + t.w / 2 - this.w / 2;
            if ((this.x - tx) * this.dir <= 0) { this.markedForDeletion = true; t.throwT = 0.3; }   // caught it
        }
        this.y += (this.ty - this.y) * Math.min(1, 0.08 * G.dt);
    }
    kill() {
        if (this.markedForDeletion) return;
        this.markedForDeletion = true;
        spawnParticles(this.x + this.w / 2, this.y + this.h / 2, ['#C9A27A', '#E8D3A8', '#8D6A55'], 16);
    }
    draw(dtSec) {
        this.pivot.position.set(wx(this.x + this.w / 2), wy(this.y + this.h / 2), 20);
        this.box.rotation.z -= this.vx * 0.012 * (dtSec * 60);
        this.box.rotation.y += dtSec * 3;
        placeShadow(this.shadow, this.x + this.w / 2, this.y + this.h, this.w);
    }
    getRect() { return { x: this.x + 6, y: this.y + 6, w: this.w - 12, h: this.h - 12 }; }
    remove() { G.actors.remove(this.pivot); disposeModel(this.pivot); G.actors.remove(this.shadow); }
}

// A biker that catches up to a truck, rides its ramp and launches at the player
// ------------------------------------------------------------------ TENNIS-BALL DUMMY (training)
// A harmless practice target made of stacked tennis balls on a little wheeled
// stand. It holds still on screen so the player can drop a sploot-bombed drone
// on it; the crash blast knocks it apart (onKnocked is called once).
export class TennisDummy {
    constructor(x, onKnocked) {
        this.type = 'dummy';
        this.w = 90; this.h = 170;
        this.x = x; this.y = SCREEN_HEIGHT - this.h - 14;
        this.movingRight = false; this.markedForDeletion = false;
        this.onKnocked = onKnocked; this.t = Math.random() * 6;
        this.pivot = new THREE.Group();
        const body = new THREE.Group(); this.body = body;
        const ball = (r, x, y, z) => { const b = buildTennisBall(r); b.position.set(x, y, z || 0); b.rotation.set(Math.random() * 6, Math.random() * 6, 0); body.add(b); return b; };
        // stand: a wooden plank on four little wheels with a post up the back
        const wood = 0x9B6A4E;
        this.pivot.add(TB(null, wood, 86, 8, 40, 0, 12, 0));
        this.wheels = [];
        for (const [wxo, wzo] of [[-32, 16], [32, 16], [-32, -16], [32, -16]]) {
            const wh = buildTennisBall(7); wh.scale.set(1, 1, 0.6); wh.position.set(wxo, 6, wzo); this.pivot.add(wh); this.wheels.push(wh);
        }
        this.pivot.add(TB(null, wood, 6, 120, 6, 0, 76, -16));
        // legs, hips, a chubby torso, arms and a big head
        body.position.y = 16;
        for (const s of [-1, 1]) { ball(12, s * 13, 12); ball(12, s * 13, 34); }
        ball(14, -12, 58); ball(14, 12, 58);
        ball(18, 0, 86); ball(15, -18, 92, -4); ball(15, 18, 92, -4); ball(16, 0, 112);
        for (const s of [-1, 1]) { ball(10, s * 32, 104); ball(10, s * 42, 86); ball(9, s * 46, 68); }
        const head = ball(22, 0, 144);
        // a painted-on face and a little sweatband
        const eye = (x) => { const e = TB(null, 0x2A1E1E, 4, 6, 3, x, 4, 21); head.add(e); };
        head.rotation.set(0, 0, 0); eye(-7); eye(7);
        head.add(TB(null, 0x2A1E1E, 10, 2, 3, 0, -8, 21));
        const band = TB(null, 0xC9524A, 46, 7, 46, 0, 10, 0); head.add(band);
        this.pivot.add(body);
        addOutlines(this.pivot);
        G.actors.add(this.pivot);
        this.shadow = makeShadow();
    }
    update() {
        this.t += 0.05 * G.dt;
        for (const wh of this.wheels) wh.rotation.z += 0.08 * G.dt;
    }
    draw() {
        this.pivot.position.set(wx(this.x + this.w / 2), wy(this.y + this.h), 0);
        this.pivot.rotation.y = -0.35;
        this.body.rotation.z = Math.sin(this.t) * 0.05;
        placeShadow(this.shadow, this.x + this.w / 2, this.y + this.h, this.w * 1.1);
    }
    getRect() { return { x: this.x + 10, y: this.y, w: this.w - 20, h: this.h }; }
    kill() {
        if (this.markedForDeletion) return;
        this.markedForDeletion = true;
        spawnParticles(this.x + this.w / 2, this.y + this.h / 2, ['#D8E84A', '#C4D93A', '#F2F7C8', '#FFFFFF'], 50);
        if (this.onKnocked) this.onKnocked();
    }
    remove() { G.actors.remove(this.pivot); disposeModel(this.pivot); G.actors.remove(this.shadow); }
}

export class RampBike extends Obstacle {
    constructor(truck) {
        super('bike', 0, false, false, null, false);
        this.truck = truck;
        this.mode = 'road';
        this.x = Math.max(G.SCREEN_WIDTH + 60, truck.rampFootX() + 60);
        this.speedMult = 3.1;
        this.pitch = 0;
    }
    update(obsArray, frameTime) {
        const t = this.truck;
        const sp = G.currentObsSpeed * this.speedMult * G.dt;
        const ground = SCREEN_HEIGHT - (this.h + 10);
        if (this.mode === 'road') {
            this.x -= sp;
            const cx = this.x + this.w / 2;
            if (!t.markedForDeletion && cx <= t.rampFootX() && cx > t.rampTopX()) this.mode = 'ramp';
        } else if (this.mode === 'ramp') {
            this.x -= sp;
            const cx = this.x + this.w / 2;
            const k = (t.rampFootX() - cx) / (t.rampFootX() - t.rampTopX());
            this.y = ground - Math.min(1, k) * (TRUCK.roofY * TRUCK_S + TRUCK_LIFT);
            this.pitch = 0.6;
            if (k >= 1 || t.markedForDeletion) {
                // launch: aim the arc at where the corgi is right now
                this.mode = 'air';
                const vx = -Math.max(8, sp / G.dt * 0.9);
                const ccx = G.corg ? G.corg.x + G.corg.w / 2 : 0, ccy = G.corg ? G.corg.y + G.corg.h / 2 : 300;
                let T = (cx - ccx) / -vx;
                if (T < 18) T = 30;
                T = Math.min(T, 90);
                this.vx = vx;
                this.vy = ((ccy - this.h * 0.5) - this.y - 0.5 * GRAVITY * T * T) / T;
                this.vy = Math.max(-21, Math.min(-6, this.vy));
                sfx.dash();
            }
        } else if (this.mode === 'air') {
            this.vy += GRAVITY * G.dt;
            this.x += this.vx * G.dt;
            this.y += this.vy * G.dt;
            this.pitch = Math.max(-0.5, Math.min(0.6, -this.vy * 0.05));
            if (this.y >= ground) { this.y = ground; this.mode = 'land'; this.pitch = 0; spawnParticles(this.x + this.w / 2, SCREEN_HEIGHT - 20, ['#CF9579', '#E4A082'], 14); }
        } else {
            this.x -= sp;
        }
    }
    draw(dtSec) {
        super.draw(dtSec);
        this.pivot.rotation.z = -this.pitch;
    }
}

// ------------------------------------------------------------------ THE DESERT'S RAMP (level 13)
// A carved stone wedge by the road, foot to the right and high end to the left, that
// chariots thunder up and fly off. It stands as far back as the ramp trucks do, and the
// chariot going over it keeps to the same line, so everyone else passes in front.
const RAMP = { w: 480, top: 175, flat: 0.17 };       // its flat deck at the high end: that share of its length
export class StoneRamp {
    constructor() {
        this.type = 'truck';                // (you can stand on it, and it never hurts)
        this.stone = true;
        this.w = RAMP.w; this.h = RAMP.top;
        this.x = G.SCREEN_WIDTH + 60;
        this.y = SCREEN_HEIGHT - 14 - TRUCK_LIFT - this.h;
        this.movingRight = false; this.markedForDeletion = false; this.currentWobble = 0;
        this.pivot = new THREE.Group();
        const m = meshy('stoneramp');
        if (m) this.pivot.add(m);
        else {      // a plain wedge, if the model isn't there
            const s = new THREE.Shape([[-240, 0], [240, 0], [-240 + RAMP.w * RAMP.flat, 175], [-240, 175]].map(p => new THREE.Vector2(p[0], p[1])));
            const g = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 150, bevelEnabled: false }), toon(0xE2BF88)); g.position.z = -75; this.pivot.add(g);
            addOutlines(this.pivot);
        }
        G.actors.add(this.pivot);
        this.shadow = makeShadow();
        this.riders = Math.random() < 0.4 ? 2 : 1; this.nextRider = 0;
    }
    get speedMult() { return BACKGROUND_SCROLL_SPEED * 1.15 / TRUCK_K / G.currentObsSpeed; }
    get bottom() { return this.y + this.h; }
    // how high it is at screen x (past the ends: null, or carrying on, if `on`)
    surface(cx, on) {
        const k = (cx - this.x) / this.w;
        if (!on && (k < 0 || k > 1)) return null;
        return this.bottom - RAMP.top * (k < RAMP.flat ? 1 : Math.max(0, 1 - (k - RAMP.flat) / (1 - RAMP.flat)));
    }
    update(obs, frameTime) {
        this.x -= G.currentObsSpeed * this.speedMult * G.dt;
        if (this.riders > 0 && this.x < G.SCREEN_WIDTH - this.w * 0.8) {
            this.nextRider -= frameTime;
            if (this.nextRider <= 0) { this.riders--; this.nextRider = 1700; G.obstacles.push(new RampChariot(this)); }
        }
    }
    kill() {
        if (this.markedForDeletion) return;
        this.markedForDeletion = true;
        spawnParticles(this.x + this.w / 2, this.y + this.h / 2, ['#E2BF88', '#D9B583', '#2F5DA8', '#E8B84A'], 70);
    }
    draw() {
        this.pivot.position.set(wx(this.x + this.w / 2) * TRUCK_K, wy(this.bottom) * TRUCK_K, -TRUCK_Z);
        this.pivot.scale.setScalar(TRUCK_K);
        placeShadow(this.shadow, this.x + this.w / 2, SCREEN_HEIGHT - 30, this.w * 1.05 * TRUCK_K);
        this.shadow.position.x *= TRUCK_K; this.shadow.position.z = -TRUCK_Z + 10;
    }
    getRect() { return { x: this.x + 6, y: this.y + 10, w: this.w - 40, h: this.h - 10 }; }
    remove() { G.actors.remove(this.pivot); disposeModel(this.pivot); G.actors.remove(this.shadow); }
}
class RampChariot extends Obstacle {
    constructor(ramp) {
        super('bike', 0, false, false, null, false);
        this.ramp = ramp;
        this.mode = 'road';
        this.x = Math.max(G.SCREEN_WIDTH + 240, ramp.x + ramp.w + 240);
        this.speedMult = 2.4;
        this.pitch = 0; this.back = 1;       // back: how far it is over to the ramp's side of the road
        this.ground = this.y;
    }
    update(obsArray, frameTime) {
        const r = this.ramp, sp = G.currentObsSpeed * this.speedMult * G.dt, k = this.h / 187, m = () => this.x + this.w / 2;
        const drop = TRUCK_LIFT - 16;        // the ground is that much higher up the screen, back there
        if (this.mode === 'road') {
            this.x -= sp;
            if (r.markedForDeletion) { this.back = Math.max(0, this.back - 0.05 * G.dt); this.y = this.ground - drop * this.back; this.pitch = 0; return; }
            // front hooves and back wheels each on whatever is under them
            const at = (cx) => cx > r.x + r.w ? 0 : r.bottom - r.surface(Math.max(cx, r.x + r.w * RAMP.flat), true) + Math.max(0, r.x + r.w * RAMP.flat - cx) * 0.44;
            const f = at(m() - 105 * k), b = at(m() + 85 * k);
            this.pitch = Math.atan2(f - b, 190 * k);
            this.y = this.ground - drop - (f * 85 + b * 105) / 190;
            if (m() < r.x + r.w * RAMP.flat + 40) {
                // off the end: the arc goes to where the hero is now
                this.mode = 'air';
                const c = G.corg, vx = -Math.max(8, sp / G.dt * 0.8), cx = c ? c.x + c.w / 2 : 0, cy = c ? c.y + c.h / 2 : 300;
                let T = (m() - cx) / -vx;
                if (T < 18) T = 30;
                T = Math.min(T, 90);
                this.vx = vx;
                this.vy = Math.max(-17, Math.min(-6, ((cy - this.h * 0.5) - this.y - 0.5 * GRAVITY * T * T) / T));
                sfx.dash(); sfx.neigh && sfx.neigh();
                spawnParticles(m(), this.y + this.h, ['#E8D3A8', '#D9B583'], 14);
            }
        } else if (this.mode === 'air') {
            this.vy += GRAVITY * G.dt;
            this.x += this.vx * G.dt; this.y += this.vy * G.dt;
            this.back = Math.max(0, this.back - 0.04 * G.dt);
            this.pitch += (Math.max(-0.35, Math.min(0.5, -this.vy * 0.04)) - this.pitch) * Math.min(1, 0.2 * G.dt);
            if (this.y >= this.ground - drop * this.back) {
                this.y = this.ground - drop * this.back; this.mode = 'land';
                G.shake(6); sfx.thwack();
                spawnParticles(m(), SCREEN_HEIGHT - 20, ['#E8D3A8', '#D9B583', '#CF9579'], 22);
            }
        } else {
            this.x -= sp;
            this.back = Math.max(0, this.back - 0.04 * G.dt); this.y = this.ground - drop * this.back;
            this.pitch *= Math.pow(0.7, G.dt);
        }
    }
    draw(dtSec) {
        super.draw(dtSec);
        const k = 1 + (TRUCK_K - 1) * this.back, p = this.pivot;
        p.position.x *= k; p.position.y *= k; p.position.z = this.track - (TRUCK_Z + this.track) * this.back;
        p.scale.set(k, k, k * 0.4);
        p.rotation.z = -this.pitch;
        if (this.mode === 'road') this.shadow.visible = false;
    }
}

// ------------------------------------------------------------------ BELLA'S SPEECH BUBBLES
export const BELLA_WORDS = [
    'Slay', 'Yaaas', 'Bork', 'SLAY!', 'Yaaas!', 'BORK!', 'Slaaay', 'Bork bork',
    'Periodt', 'Iconic', 'Queen', 'Ate', 'No crumbs', 'Fierce', 'Mother', 'Snatched',
    'Bye!', 'Rude!', 'Ew.', 'Yikes', 'Not today', 'Main character', 'Bestie',
    'Woof!', 'Arf!', 'Boop!', 'Zoomies!', 'Good girl', 'Treat pls', 'Sniff sniff',
    'Bad lizard', 'Return to sender', 'Sit. Stay.', 'Who let me out?', 'Pawsitively',
];
let bubbles = [];      // (drawn over everybody: a word half inside a boss can't be read)
// Bella's words fly whichever way she's facing and knock out what they hit
export function spawnBubble(hero) {
    const word = BELLA_WORDS[Math.floor(Math.random() * BELLA_WORDS.length)];
    const mat = new THREE.SpriteMaterial({ map: bubbleTexture(word), transparent: true, depthWrite: false, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(150, 94, 1);
    G.actors.add(sp);
    const f = hero.facing || 1;
    bubbles.push({ sp, x: f > 0 ? hero.x + hero.w * 0.8 : hero.x + hero.w * 0.2 - 130, y: hero.y - 20, w: 130, h: 80, vx: 13 * f, life: 1.6, t: 0 });
    sfx.shout();
}
// Hercules mutters while he bites. Just for show - grumbles don't hit anything.
export const GRUMBLES = [
    'Hmph!', 'Bah!', 'Scram!', 'Get off my lawn!', 'Back in my day...', 'Kids these days', 'Whippersnapper!',
    "I'm too old for this", 'Who ordered THIS?', 'Return THAT', 'Where are my glasses?', 'Grrr', 'Yip!',
    'Nap time?', 'Not on MY street', 'I was RIGHT', 'Told ya so', 'My hip!', 'Bite me', 'Mailman!!',
];
export function spawnGrumble(hero) {
    const word = GRUMBLES[Math.floor(Math.random() * GRUMBLES.length)];
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture(word, 'grump'), transparent: true, depthWrite: false, depthTest: false }));
    sp.scale.set(1, 1, 1);
    G.actors.add(sp);
    bubbles.push({ sp, x: hero.x + hero.w * 0.3, y: hero.y - 90, w: 120, h: 75, vx: 0, vy: -1.2, life: 1.3, t: 0, harmless: true, sx: 130, sy: 82 });
    sfx.grumble();
}
// a word that pops up and floats away (alarms, taunts) - it doesn't hit anything
export function spawnWord(word, x, y, style) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture(word, style), transparent: true, depthWrite: false, depthTest: false }));
    sp.scale.set(1, 1, 1);
    G.actors.add(sp);
    bubbles.push({ sp, x, y, w: 120, h: 75, vx: 0, vy: -1.2, life: 1.3, t: 0, harmless: true, sx: 130, sy: 82 });
}
export function updateBubbles(dtSec) {
    if (boo) boo.t -= dtSec;
    for (const b of bubbles) {
        b.t += dtSec;
        b.x += b.vx * G.dt;
        b.y += b.harmless ? b.vy * G.dt : Math.sin(b.t * 10) * 0.8;
        b.life -= dtSec;
        b.sp.position.set(wx(b.x + b.w / 2), wy(b.y + b.h / 2), 40);
        const pop = Math.min(1, b.t * 6);
        b.sp.scale.set((b.sx || 150) * pop, (b.sy || 94) * pop, 1);
        if (b.harmless) { b.sp.material.opacity = Math.min(1, b.life * 2.5); continue; }
        if (G.gameState === 'PLAY') {
            for (const o of G.obstacles) {
                if (o.markedForDeletion || o.type === 'truck' || o.isCat && o.pit || (o.type === 'drone' && o.isFalling && !o.flung)) continue;
                if (colliderect({ x: b.x, y: b.y, w: b.w, h: b.h }, o.getRect())) {
                    o.kill();
                    if (G.playMode === 'TUTORIAL' && G.currentTutType === 'bellashout') { G.tutProgress++; G.tutorialProgressHUD.innerText = G.tutProgress + '/' + G.tutGoal; }
                    spawnParticles(b.x + b.w / 2, b.y + b.h / 2, ['#E86A9A', '#FFF8FC', '#F4A8C0'], 18);
                    sfx.pop();
                    b.life = 0;
                    break;
                }
            }
        }
    }
    bubbles = bubbles.filter(b => {
        if (b.life > 0 && b.x < G.SCREEN_WIDTH + 50 && b.x > -200) return true;
        G.actors.remove(b.sp); b.sp.material.dispose(); return false;
    });
}
// Lady Allie's BOO!: everything within BOO_REACH of her (in her own widths) is
// knocked out the moment she reappears. Vans, beams and trucks don't scare.
const BOO_REACH = 2.1;
let boo = null;          // the last one: { x, y, R, t }, open for a moment so a boss can check it
const inBoo = (b, r) => Math.hypot(Math.max(r.x - b.x, 0, b.x - r.x - r.w), Math.max(r.y - b.y, 0, b.y - r.y - r.h)) < b.R;
export function spawnBoo(hero) {
    boo = { x: hero.x + hero.w / 2, y: hero.y + hero.h / 2, R: hero.w * BOO_REACH, t: 0.12 };
    let hits = 0;
    for (const o of [...G.obstacles]) {
        if (o.markedForDeletion || o.isFalling && !o.flung || o.pit || o.step || o === hero.ridingDrone || ['truck', 'van', 'beam'].includes(o.type)) continue;
        if (!inBoo(boo, o.getRect())) continue;
        o.kill();
        hits++;
    }
    if (hits && G.playMode === 'TUTORIAL' && G.currentTutType === 'allieboo') { G.tutProgress += hits; G.tutorialProgressHUD.innerText = Math.min(G.tutProgress, G.tutGoal) + '/' + G.tutGoal; }
    booBlast(boo.x, boo.y, boo.R);
    spawnWord('BOO!', boo.x - 60, hero.y - 100, 'allie');
    sfx.boo();
    if (hits) { G.shake(6); G.hitStop(60); }
}
// Did a BOO! just go off over this rectangle? (Cleocatra's hairballs ask.)
export function booHits(rect) { return !!boo && boo.t > 0 && inBoo(boo, rect); }
export function clearBubbles() { boo = null; bubbles.forEach(b => { G.actors.remove(b.sp); b.sp.material.dispose(); }); bubbles = []; }

export class Pickup {
    constructor(kind, lane, stationary, fixedX, fixedY) {
        this.kind = kind;
        this.stationary = !!stationary;
        const big = kind === 'mail';
        this.w = (big ? 80 : 60) * G.ITEM_SCALE; this.h = (big ? 80 : 50) * G.ITEM_SCALE;
        const laneHeight = (SCREEN_HEIGHT * (2 / 3)) / 3;
        this.x = stationary && fixedX != null ? fixedX : G.SCREEN_WIDTH;
        this.y = stationary && fixedY != null ? fixedY : lane * laneHeight + laneHeight / 2 - this.h / 2;
        this.collected = false;
        this.model = big ? buildMail() : buildBone();
        this.model.scale.setScalar(G.ITEM_SCALE * (big ? 1.05 : 1.1));
        G.actors.add(this.model);
        this.shadow = makeShadow();
    }
    update() { if (!this.stationary) this.x -= G.currentObsSpeed * G.dt; }
    draw(dtSec) {
        this.model.visible = !this.collected;
        this.model.position.set(wx(this.x + this.w / 2), wy(this.y + this.h / 2), 20);
        this.model.userData.update(dtSec);
        placeShadow(this.shadow, this.x + this.w / 2, this.y + this.h, this.w * 0.7);
    }
    getRect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
    remove() { G.actors.remove(this.model); G.actors.remove(this.shadow); }
}
// Does one of Bella's shouts hit this rectangle? If so it's used up. (The boss
// uses this so her shouts can knock its packages out of the air.)
export function popBubbleAt(rect) {
    for (const b of bubbles) {
        if (b.harmless || b.life <= 0) continue;
        if (colliderect({ x: b.x, y: b.y, w: b.w, h: b.h }, rect)) { b.life = 0; return true; }
    }
    return false;
}
