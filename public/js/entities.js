// Everything the hero runs into: drones, mail carriers, bikers, lizards, ramp
// trucks, Bella's speech bubbles, mail and bones.
import * as THREE from 'three';
import { G, wx, wy } from './state.js';
import { SCREEN_HEIGHT, GAME_H, GRAVITY, FLAP_STRENGTH, colliderect } from './config.js';
import { buildDrone, buildWalker, buildBiker, buildMail, buildBone, buildMailTruck, bubbleTexture, TRUCK, DRONE_ASPECT, WALKERS, BIKERS, LIZARD_SKINS } from './models.js';
import { disposeModel } from './toon.js';
import { sfx } from './sfx.js';
import { spawnParticles, makeShadow, placeShadow, groundBlast } from './fx.js';

// ------------------------------------------------------------------ OBSTACLES
export const DRONE_KEYS = ['a', 'b', 'c', 'd', 'e', 3, 4, 'f', 'g', 'h', 'i', 'j'];
export const REGULAR_DRONES = [0, 1, 2, 3, 4, 7, 8, 9, 10, 11];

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
                    if (Math.random() < 0.25) this.droneIndex = 5;
                    else this.droneIndex = REGULAR_DRONES[Math.floor(Math.random() * REGULAR_DRONES.length)];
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
    }

    buildModel() {
        this.pivot = new THREE.Group();
        let inner;
        if (this.type === 'drone') {
            const v = DRONE_KEYS[this.droneIndex];
            const hangerIdx = Math.floor(Math.random() * WALKERS.length);
            const opts = { w: this.w };
            if (v === 4) {
                opts.hanger = WALKERS[hangerIdx];
                if (this.lizard) opts.hangerLizard = Math.floor(Math.random() * LIZARD_SKINS.length);
            }
            inner = buildDrone(v, opts);
            inner.position.y = this.h / 2;
            inner.rotation.y = 0.35;
            this.yaw = 0.35;
        } else if (this.type === 'mailman') {
            const v = this.variant != null ? this.variant : Math.floor(Math.random() * WALKERS.length);
            this.variant = v;
            inner = buildWalker(v, this.lizard ? Math.floor(Math.random() * LIZARD_SKINS.length) : null);
            inner.scale.setScalar(this.h / 187);
            inner.position.y = -this.h / 2 + 10;
            inner.rotation.y = -Math.PI + 0.3;
        } else {
            const v = this.variant != null ? this.variant : Math.floor(Math.random() * BIKERS.length);
            this.variant = v;
            inner = buildBiker(v, this.lizard ? Math.floor(Math.random() * LIZARD_SKINS.length) : null);
            inner.scale.setScalar(this.h / 187);
            inner.position.y = -this.h / 2 + 10;
            inner.rotation.y = -Math.PI + 0.3;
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
        const speed = G.currentObsSpeed * this.speedMult;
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
            if (G.gameState === 'MENU' || G.gameState === 'SCORE_MENU' || G.gameState === 'WALK_IN') mult = this.movingRight ? 0.4 : 0.3;
            else if (G.gameState === 'ZOOM_OUT') mult = 3;
            this.x += (this.movingRight ? 1 : -1) * speed * mult * G.dt;
        }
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
                if (this.y + this.h >= SCREEN_HEIGHT) {
                    this.markedForDeletion = true;
                    groundBlast(this.x + this.w / 2, obsArray);
                } else if (obsArray) {
                    obsArray.forEach(other => {
                        if (other !== this && !other.markedForDeletion && colliderect(this.getRect(), other.getRect())) {
                            if (other.isLizard) {
                                // plows through the lizard tower, taking each one out
                                other.kill();
                            } else if (other.type === 'mailman' || other.type === 'bike' || other.type === 'truck') {
                                this.markedForDeletion = true;
                                groundBlast(this.x + this.w / 2, obsArray);
                            } else if (other.type === 'drone' && !other.isFalling) {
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
        this.pivot.position.set(wx(this.x + this.w / 2), wy(drawY + this.h / 2), 0);
        this.pivot.rotation.z = -this.rotation;
        this.inner.scale.x = Math.abs(this.inner.scale.x) * (this.movingRight && this.type === 'drone' ? -1 : 1);
        if (this.type === 'drone') {
            this.inner.rotation.z = this.isFalling ? 0 : (this.isGuidedDescending ? -0.15 : 0.06) * (this.movingRight ? -1 : 1);
            this.inner.rotation.y = this.movingRight ? -this.yaw : this.yaw;
        }
        this.inner.userData.update(dtSec, this.isFalling ? 'falling' : 'walk');
        placeShadow(this.shadow, this.x + this.w / 2, this.y + this.h, this.type === 'drone' ? this.w * 0.8 : this.w * 1.1);
    }

    getRect() {
        const hitY = this.y + this.currentWobble;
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
export class Lizard {
    constructor(fromLeft, x) {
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
        this.inner = buildWalker(Math.floor(Math.random() * WALKERS.length), Math.floor(Math.random() * LIZARD_SKINS.length));
        this.inner.scale.setScalar(this.h / 187);
        this.inner.position.y = -this.h / 2 + 10;
        this.pivot.add(this.inner);
        G.actors.add(this.pivot);
        this.shadow = makeShadow();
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
                this.x = b.x + this.stackOff;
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
                    this.state = 'stack'; this.below = tg; this.climbTarget = null;
                    this.stackOff = this.stackOffFor(tg);
                }
            }
        } else if (this.state === 'ground') {
            if (this.freezeT > 0) this.freezeT -= frameTime;
            else {
                if (this.dartT > 0) this.dartT -= frameTime;
                else if (Math.random() < 0.004 * G.dt) this.dartT = 380;
                if (Math.random() < 0.003 * G.dt) this.freezeT = 500 + Math.random() * 600;
                const sp = (this.dartT > 0 ? 4.6 : 1.7) * G.dt;
                if (this.turnT === 0 && Math.abs(dx) > 30) this.x += this.face * sp;
            }
            // bumped into another lizard? climb straight up its back
            if (!this.above && this.entered) {
                for (const o of obsArray) {
                    if (!o.isLizard || o === this || o.markedForDeletion || o.state === 'air' || o.state === 'climb') continue;
                    const base = o.state === 'stack' ? o.bottom() : o;
                    if (base.state !== 'ground') continue;
                    const ddx = (base.x + base.w / 2) - (this.x + this.w / 2);
                    if (Math.abs(ddx) < this.w * 0.55 && (Math.sign(ddx) === this.face || Math.abs(ddx) < this.w * 0.25)) {
                        const t = base.top();
                        if (t === this || this.carries(t) || t.state === 'climb' || t.above || t.stackHeight() >= 5) continue;
                        this.startClimb(t);
                        break;
                    }
                }
            }
            if (this.state === 'ground' && near && this.jumpCD <= 0 && !this.above && Math.random() < 0.028 * G.dt) {
                this.jumpCD = 1800 + Math.random() * 1200;
                // prefer climbing a tower that's closer to the corgi
                let best = null, bd = 1e9;
                for (const o of obsArray) {
                    if (!o.isLizard || o === this || o.markedForDeletion || o.state === 'air' || o.state === 'climb') continue;
                    const t = o.top();
                    if (t.state === 'climb') continue;
                    if (t === this || this.carries(t) || t.stackHeight() >= 5) continue;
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
            if (this.vy > 0 && !this.tumbling) {
                for (const o of obsArray) {
                    if (!o.isLizard || o === this || o.markedForDeletion || o.state === 'air' || o.state === 'climb' || o.above || this.carries(o)) continue;
                    const landY = o.y - this.h * 0.78;
                    if (Math.abs((o.x + o.w / 2) - (this.x + this.w / 2)) < this.w * 0.5 && this.y >= landY - 6 && this.y <= landY + 24) {
                        this.state = 'stack'; this.below = o; o.above = this;
                        this.stackOff = Math.max(-this.w * 0.15, Math.min(this.w * 0.15, this.x - o.x));
                        this.vx = this.vy = 0;
                        break;
                    }
                }
            }
            if (this.state === 'air' && this.y >= this.groundY) {
                this.y = this.groundY; this.state = 'ground'; this.vx = this.vy = 0;
                if (this.tumbling) { this.tumbling = false; this.freezeT = 600 + Math.random() * 500; this.jumpCD = Math.max(this.jumpCD, 1400); }
            }
        }
        if (!this.entered && this.x > 0 && this.x < G.SCREEN_WIDTH - this.w) this.entered = true;
        if (this.entered) this.x = Math.max(-this.w * 0.3, Math.min(G.SCREEN_WIDTH - this.w * 0.7, this.x));
    }
    draw(dtSec) {
        this.pivot.position.set(wx(this.x + this.w / 2), wy(this.y + this.h / 2), 0);
        this.pivot.rotation.z = this.tumbling ? this.pivot.rotation.z - this.spin * dtSec : 0;
        const target = this.face > 0 ? -0.3 : -Math.PI + 0.3;
        // turning sweeps through facing the camera - an unsettling stare
        this.yaw += (target - this.yaw) * Math.min(1, dtSec * 5);
        this.inner.rotation.y = this.yaw;
        let pose = 'stalk';
        if (this.tumbling) pose = 'look';
        else if (this.state === 'air') pose = 'leap';
        else if (this.state === 'climb') pose = 'climb';
        else if (this.state === 'stack') pose = this.above ? 'look' : 'reach';
        else if (this.turnT > 0 || this.freezeT > 0) pose = 'look';
        this.inner.userData.update(dtSec, pose);
        placeShadow(this.shadow, this.x + this.w / 2, this.state === 'ground' ? this.y + this.h : this.y + this.h + 100, this.w);
    }
    getRect() { return { x: this.x + this.w * 0.28, y: this.y + this.h * 0.12, w: this.w * 0.44, h: this.h * 0.8 }; }
    remove() { G.actors.remove(this.pivot); disposeModel(this.pivot); G.actors.remove(this.shadow); }
}

// ------------------------------------------------------------------ RAMP TRUCKS (levels 3 & 4)
// Height of the walkable top of a truck (cab roof, cargo roof, ramp) at screen x, or null.
export function truckSurface(t, cx) {
    const rel = cx - (t.x + t.w / 2);
    const bottom = t.y + t.h;
    const k = 1.05, off = 20;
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
        this.w = TRUCK.bodyW * 1.05; this.h = TRUCK.h * 1.05;
        this.x = G.SCREEN_WIDTH + 40;
        this.y = SCREEN_HEIGHT - this.h - 14 - TRUCK_LIFT;
        this.speedMult = 0.45; // lumbers along slowly
        this.movingRight = false;
        this.markedForDeletion = false;
        this.currentWobble = 0;
        this.pivot = new THREE.Group();
        this.inner = buildMailTruck(G.lizardsActive()); // a scaly driver at night
        this.inner.scale.setScalar(1.05);
        this.inner.position.set(20, -this.h / 2, -30);
        this.inner.rotation.y = 0; // perfectly side-on
        this.pivot.add(this.inner);
        G.actors.add(this.pivot);
        this.shadow = makeShadow();
        this.bikesLeft = 1 + (Math.random() < 0.6 ? 1 : 0);
        this.nextBike = 400;
    }
    // ramp runs from rampFoot (ground) up to rampTop (roof height) at the truck's rear
    rampTopX() { return this.x + this.w + 30; }
    rampFootX() { return this.rampTopX() + TRUCK.rampLen * 1.05; }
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
        this.inner.userData.update(dtSec, G.currentObsSpeed * this.speedMult);
        placeShadow(this.shadow, this.x + this.w / 2, SCREEN_HEIGHT - 30, this.w * 1.2 * TRUCK_K);
        this.shadow.position.x *= TRUCK_K; this.shadow.position.z = -TRUCK_Z + 10;
    }
    getRect() { return { x: this.x + 10, y: this.y + 20, w: this.w - 20, h: this.h - 20 }; }
    remove() { G.actors.remove(this.pivot); disposeModel(this.pivot); G.actors.remove(this.shadow); }
}

// A biker that catches up to a truck, rides its ramp and launches at the player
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
            this.y = ground - Math.min(1, k) * (TRUCK.roofY * 1.05 + TRUCK_LIFT);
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

// ------------------------------------------------------------------ BELLA'S SPEECH BUBBLES
export const BELLA_WORDS = [
    'Slay', 'Yaaas', 'Bork', 'SLAY!', 'Yaaas!', 'BORK!', 'Slaaay', 'Bork bork',
    'Periodt', 'Iconic', 'Queen', 'Ate', 'No crumbs', 'Fierce', 'Mother', 'Snatched',
    'Bye!', 'Rude!', 'Ew.', 'Yikes', 'Not today', 'Main character', 'Bestie',
    'Woof!', 'Arf!', 'Boop!', 'Zoomies!', 'Good girl', 'Treat pls', 'Sniff sniff',
    'Bad lizard', 'Return to sender', 'Sit. Stay.', 'Who let me out?', 'Pawsitively',
];
let bubbles = [];
// Bella's words fly whichever way she's facing and knock out what they hit
export function spawnBubble(hero) {
    const word = BELLA_WORDS[Math.floor(Math.random() * BELLA_WORDS.length)];
    const mat = new THREE.SpriteMaterial({ map: bubbleTexture(word), transparent: true, depthWrite: false });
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
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture(word, 'grump'), transparent: true, depthWrite: false }));
    sp.scale.set(1, 1, 1);
    G.actors.add(sp);
    bubbles.push({ sp, x: hero.x + hero.w * 0.3, y: hero.y - 90, w: 120, h: 75, vx: 0, vy: -1.2, life: 1.3, t: 0, harmless: true, sx: 130, sy: 82 });
    sfx.grumble();
}
export function updateBubbles(dtSec) {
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
                if (o.markedForDeletion || o.type === 'truck' || (o.type === 'drone' && o.isFalling)) continue;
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
export function clearBubbles() { bubbles.forEach(b => { G.actors.remove(b.sp); b.sp.material.dispose(); }); bubbles = []; }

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
