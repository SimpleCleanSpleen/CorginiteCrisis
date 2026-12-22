// THE DESERT CATS (level 13, and at their queen's call in level 14).
// They get about like the dogs do, only nimbler: a run-up, a quick crouch, then a leap
// at the hero, over their head, or up onto a drone to pounce from. In the air they can
// jump once more, and they kick off the edges of the screen. After a few leaps a cat
// loses interest and runs off.
import * as THREE from 'three';
import { G, wx, wy } from './state.js';
import { SCREEN_HEIGHT, GRAVITY } from './config.js';
import { buildCat, CAT_KINDS } from './models.js';
import { disposeModel } from './toon.js';
import { sfx } from './sfx.js';
import { spawnParticles, makeShadow, placeShadow } from './fx.js';
import { spawnWord } from './entities.js';

const FLOOR = SCREEN_HEIGHT - 24;       // where their paws are
const CROUCH = 380;                     // ms of warning before a leap
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const DUST = ['#E8D3A8', '#D9B583', '#CF9579'];

export class Cat {
    constructor(fromLeft, opts) {
        opts = opts || {};
        this.type = 'mailman';          // (hurts to touch, and everything that stops a mailman stops a cat)
        this.isCat = true;
        this.kind = opts.kind || pick(CAT_KINDS);
        const k = G.MAILMAN_SCALE;
        this.w = 118 * k; this.h = 92 * k;
        this.x = opts.x != null ? opts.x : fromLeft ? -this.w : G.SCREEN_WIDTH;
        this.y = FLOOR - this.h;
        this.vx = 0; this.vy = 0;
        this.face = fromLeft ? 1 : -1;
        this.state = 'run'; this.t = 0; this.wait = 300 + Math.random() * 700;
        this.leaps = opts.leaps || 4 + Math.floor(Math.random() * 3);
        this.chain = 0; this.again = false; this.kicked = false; this.flip = 0;
        this.isFalling = false; this.markedForDeletion = false; this.currentWobble = 0;
        this.pivot = new THREE.Group();
        this.inner = buildCat(this.kind);
        this.inner.scale.setScalar(k * 0.95);
        this.pivot.add(this.inner);
        G.actors.add(this.pivot);
        this.shadow = makeShadow();
        this.yaw = this.face > 0 ? -0.3 : -Math.PI + 0.3; this.pitch = 0;
    }
    get movingRight() { return this.face > 0; }
    get cx() { return this.x + this.w / 2; }
    go(state) { this.state = state; this.t = 0; }
    // jump so as to be at (tx, feet at ty) T frames from now
    leap(tx, ty, T) {
        this.vx = (tx - this.cx) / T;
        this.vy = Math.max(-19, (ty - (this.y + this.h) - 0.5 * GRAVITY * T * T) / T);
        if (Math.abs(this.vx) > 0.5) this.face = Math.sign(this.vx);
        this.drone = null;
        this.go('air');
    }
    perchable() {
        return G.obstacles.filter(o => o.type === 'drone' && !o.isFalling && !o.isGuidedDescending && !o.markedForDeletion && !o.passenger && !o.cat
            && G.corg.ridingDrone !== o && o.x > 40 && o.x + o.w < G.SCREEN_WIDTH && Math.abs(o.x + o.w / 2 - this.cx) < 620 && o.y > 90);
    }
    // where to next?
    aim() {
        const c = G.corg, hx = c.x + c.w / 2, r = Math.random();
        this.again = this.kicked = false;
        const drones = this.state === 'perch' ? [] : this.perchable();
        if (drones.length && r < 0.4) {
            const d = pick(drones), T = 40, v = G.currentObsSpeed * d.speedMult * (d.movingRight ? 1 : -1);
            this.goal = d;
            this.leap(d.x + d.w / 2 + v * T, d.y + d.h * 0.4, T);
        } else if (r < 0.72) this.leap(hx + (Math.random() - 0.5) * 60, c.y + c.h, 36 + Math.min(14, Math.abs(hx - this.cx) / 40));     // straight at them
        else this.leap(hx + Math.sign(hx - this.cx) * (220 + Math.random() * 160), FLOOR, 52);        // clean over, to the other side
        this.leaps--;
        sfx.pounce();
        spawnParticles(this.cx, this.y + this.h, DUST, 6);
    }
    update(obs, frameTime) {
        const dt = G.dt, c = G.corg, SW = G.SCREEN_WIDTH;
        this.t += frameTime;
        if (this.isFalling) {           // seen off: tumbles away off the bottom of the screen
            this.vy += GRAVITY * dt; this.x += this.vx * dt; this.y += this.vy * dt;
            if (this.y > SCREEN_HEIGHT + 200) this.markedForDeletion = true;
            return;
        }
        if (!c) return;
        const hx = c.x + c.w / 2, dx = hx - this.cx, done = this.leaps <= 0;
        if (this.x > 0 && this.x + this.w < SW) this.entered = true;
        if (this.state === 'run') {
            this.x += this.face * (done ? 9 : 7.4) * dt;
            if (done) { if (this.x < -this.w - 60 || this.x > SW + 60) this.markedForDeletion = true; return; }
            if (this.entered) {
                if (this.x < 10) this.face = 1; else if (this.x > SW - this.w - 10) this.face = -1;
                if (G.gameState === 'PLAY' && this.t > this.wait && Math.abs(dx) < 720) { this.face = Math.sign(dx) || 1; this.go('crouch'); }
            }
        } else if (this.state === 'crouch') {
            this.face = Math.sign(dx) || 1;
            this.x -= G.currentObsSpeed * 0.25 * dt;
            if (this.t > (this.chain ? CROUCH * 0.6 : CROUCH)) this.aim();
        } else if (this.state === 'perch') {
            const d = this.drone;
            if (!d || d.markedForDeletion || d.isFalling || d.isGuidedDescending) { this.offDrone(); this.go('air'); this.vx = 0; this.vy = -5; return; }
            this.x = d.x + d.w / 2 - this.w / 2; this.y = d.y + d.currentWobble + d.h * 0.42 - this.h;
            this.face = Math.sign(dx) || 1;
            if (this.t > 850 || d.x < 20 || d.x + d.w > SW - 20) { this.offDrone(); this.aim(); }
        } else if (this.state === 'land') {
            if (this.t > 170) {
                if (done) { this.face = Math.sign(this.cx - SW / 2) || 1; this.go('run'); }
                else if (++this.chain % 3) this.go('crouch');            // straight off again
                else { this.wait = 500 + Math.random() * 900; this.face = Math.random() < 0.5 ? -this.face : this.face; this.go('run'); }
            }
        } else {                        // in the air
            const feet = this.y + this.h;
            this.vy += GRAVITY * dt; this.x += this.vx * dt; this.y += this.vy * dt;
            // off the edge of the screen like it was a wall
            if (this.entered && (this.x < 0 && this.vx < 0 || this.x + this.w > SW && this.vx > 0)) {
                this.x = Math.max(0, Math.min(SW - this.w, this.x));
                if (this.kicked) this.vx = 0;
                else {
                    this.kicked = true; this.face = -this.face;
                    this.vx = this.face * 9; this.vy = Math.min(this.vy, -8.5);
                    spawnParticles(this.face > 0 ? this.x : this.x + this.w, this.y + this.h / 2, DUST, 8); sfx.pounce();
                }
            }
            // a second jump, turned right round on the hero
            if (!this.again && !this.goal && this.vy > 1 && this.vy < 5 && this.y < FLOOR - 260 && G.gameState === 'PLAY' && Math.abs(dx) > 120 && Math.random() < 0.05 * dt) {
                this.again = true; this.flip = 1;
                this.leap(hx, c.y + c.h, 34); sfx.pounce();
            }
            const g = this.goal;
            if (g && this.vy > 0 && !g.isFalling && !g.markedForDeletion && Math.abs(g.x + g.w / 2 - this.cx) < g.w * 0.55) {
                const top = g.y + g.currentWobble + g.h * 0.42;
                if (feet <= top + 14 && this.y + this.h >= top) { this.drone = g; g.cat = this; this.goal = null; this.go('perch'); return; }
            }
            if (this.y + this.h >= FLOOR) { this.y = FLOOR - this.h; this.vx = this.vy = 0; this.goal = null; this.go('land'); spawnParticles(this.cx, FLOOR, DUST, 5); }
        }
    }
    offDrone() { if (this.drone && this.drone.cat === this) this.drone.cat = null; this.drone = null; }
    kill() {
        if (this.isFalling || this.markedForDeletion) return;
        this.offDrone();
        this.isFalling = this.pit = true;
        this.vx = -this.face * (4 + Math.random() * 3); this.vy = -10;
        sfx.yowl();
        spawnWord(pick(['MROW!', 'RRREOW!', 'HISSS!', 'MEOW?!']), this.x, this.y - 60, 'boss');
        spawnParticles(this.cx, this.y + this.h / 2, ['#F7E3A9', '#E8B84A', '#CF9579'], 16);
    }
    draw(dtSec) {
        this.pivot.position.set(wx(this.cx), wy(this.y + this.h), 4);
        this.yaw += ((this.face > 0 ? -0.3 : -Math.PI + 0.3) - this.yaw) * Math.min(1, dtSec * 14);
        this.inner.rotation.y = this.yaw;
        let pose = 'idle', rate = 1, lean = 0;
        if (this.isFalling) { pose = 'fly'; this.pivot.rotation.z -= dtSec * 9 * -this.face; }
        else if (this.state === 'run') { pose = 'run'; rate = 1.5; }
        else if (this.state === 'crouch') { pose = 'leap'; rate = 0.55 / (CROUCH / 1000) * (this.chain ? 1.6 : 1); }
        else if (this.state === 'land') { pose = 'land'; rate = 1.6; }
        else if (this.state === 'air') { pose = this.vy < 0 ? 'leap' : 'fly'; rate = 1.5; lean = Math.max(-0.7, Math.min(0.7, -this.vy * 0.05)) * this.face; }
        if (!this.isFalling) {
            this.flip = Math.max(0, this.flip - dtSec * 2.4);
            this.pitch += (lean - this.pitch) * Math.min(1, dtSec * 10);
            this.pivot.rotation.z = this.pitch + this.flip * Math.PI * 2 * this.face;
        }
        this.inner.userData.update(dtSec, pose, rate);
        placeShadow(this.shadow, this.cx, this.y + this.h, this.w * 0.8);
        if (this.isFalling) this.shadow.visible = false;
    }
    getRect() { return { x: this.x + this.w * 0.24, y: this.y + this.h * 0.25, w: this.w * 0.52, h: this.h * 0.6 }; }
    remove() { this.offDrone(); G.actors.remove(this.pivot); disposeModel(this.pivot); G.actors.remove(this.shadow); }
}
