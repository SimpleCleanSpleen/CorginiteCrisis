// THE DESERT CATS (level 13, and at their queen's call in level 14).
// Hunters. One trots in and prowls along, low, eyes on the hero, until a drone comes by
// that it likes the look of. Up it goes, sits there and rides, its head and its eyes
// following the hero the whole way; and once they're close enough below it gathers itself
// (that wiggle is the warning) and pounces. If they never come close it hops to another
// drone, or down again. A hero who's higher up than it is (flying, or riding a drone) and
// in reach gets the same: the wiggle, then a pounce up at them, from the ground or from a
// drone. After a pounce or two it slinks off.
import * as THREE from 'three';
import { G, wx, wy } from './state.js';
import { SCREEN_HEIGHT, GRAVITY } from './config.js';
import { buildCat, CAT_KINDS } from './models.js';
import { disposeModel } from './toon.js';
import { sfx } from './sfx.js';
import { spawnParticles, makeShadow, placeShadow, overGround } from './fx.js';
import { spawnWord } from './entities.js';

const FLOOR = SCREEN_HEIGHT - 24;       // where their paws are
const CROUCH = 380, WIGGLE = 520;       // ms of warning: before a leap, and before a pounce from above
const HOP = 38;                         // frames it takes to jump up onto a drone
const REACH_UP = 430, REACH_ACROSS = 540;      // how far up, and to the side, it can pounce at a hero above it
const HIGH = 110, HIGH_FOR = 1000;      // from the ground: how high up they have to be, and for how many ms (longer than a single jump lasts)
const LANDS = 0.42;                     // seconds into the pounce when the front paws touch down
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const DUST = ['#E8D3A8', '#D9B583', '#CF9579'];

const droneSpeed = (d) => (d.fixedSpeed != null ? d.fixedSpeed : G.currentObsSpeed * d.speedMult) * (d.movingRight ? 1 : -1);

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
        this.leaps = opts.leaps || 2 + Math.floor(Math.random() * 2);       // pounces, before it has had enough
        this.patience = opts.leaps ? 1600 : 9000;      // ms it will prowl about waiting for a drone
        this.kicked = false; this.diving = false; this.hops = 0; this.high = 0;
        this.isFalling = false; this.markedForDeletion = false; this.currentWobble = 0;
        this.pivot = new THREE.Group();
        this.inner = buildCat(this.kind);
        this.inner.scale.setScalar(k * 0.95);
        this.pivot.add(this.inner);
        G.actors.add(this.pivot);
        this.shadow = makeShadow();
        this.yaw = this.face > 0 ? -0.3 : -Math.PI + 0.3; this.pitch = 0; this.speed = 0;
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
    // the best drone to hunt from: high, in reach, and with a while to go before it passes the hero
    vantage() {
        const c = G.corg, hx = c.x + c.w / 2, SW = G.SCREEN_WIDTH;
        let best = null, bs = -Infinity;
        for (const o of G.obstacles) {
            if (o.type !== 'drone' || o === this.drone || o.isFalling || o.isGuidedDescending || o.isScriptedDescending || o.markedForDeletion || o.passenger || o.cat || c.ridingDrone === o) continue;
            const mx = o.x + o.w / 2 + droneSpeed(o) * HOP, far = Math.abs(mx - this.cx), way = (hx - mx) * (o.movingRight ? 1 : -1);      // how far it still has to go to the hero
            if (mx < 180 || o.x + o.w > SW - 10 || far > 600 || o.y < 70) continue;
            if (way < 60 && !o.step) continue;
            const s = Math.min(way, 500) * 0.6 + Math.min(300, c.y + c.h - o.y) - far * 0.4;
            if (s > bs) { bs = s; best = o; }
        }
        return best;
    }
    hopTo(d) {
        this.offDrone();
        this.goal = d; this.left = HOP; this.kicked = this.diving = false;
        this.leap(d.x + d.w / 2 + droneSpeed(d) * HOP, d.y + d.h * 0.42, HOP);
        sfx.pounce();
        spawnParticles(this.cx, this.y + this.h, DUST, 6);
    }
    // how far up its paws have to go to be right at the hero (less than 0: they're lower than that)
    rise() { const c = G.corg; return this.y + this.h - (c.y + c.h / 2 + this.h * 0.45); }
    // (slack: once it's getting ready it isn't put off by a few steps more)
    inReachAbove(least, slack = 0) {
        const c = G.corg, up = this.rise();
        return up > least && up < REACH_UP + slack * 0.2 && Math.abs(c.x + c.w / 2 - this.cx) < REACH_ACROSS + slack;
    }
    // up at the hero: it gets to them at the top of its jump, and comes down again
    pounceUp() {
        const c = G.corg, d = c.ridingDrone, up = Math.max(0, this.rise());
        const T = Math.max(26, Math.sqrt(2 * up / GRAVITY), Math.abs(c.x + c.w / 2 - this.cx) / 14);
        const lead = d && !d.isGuidedDescending ? droneSpeed(d) * T : 0;     // riding a drone, they'll be further on by then
        const tx = Math.max(this.w / 2, Math.min(G.SCREEN_WIDTH - this.w / 2, c.x + c.w / 2 + lead + (Math.random() - 0.5) * 40));
        this.offDrone();
        this.goal = null; this.kicked = this.diving = false; this.high = 0;
        this.leap(tx, this.y + this.h - up, T);
        this.leaps--; this.hops = 0;
        sfx.pounce();
        spawnParticles(this.cx, this.y + this.h, DUST, 8);
    }
    // at the hero, a little ahead of where they're going. From a drone, or from the ground.
    pounce() {
        const c = G.corg, hx = c.x + c.w / 2, up = !!this.drone, far = Math.abs(hx - this.cx);
        const T = up ? Math.max(20, Math.min(34, 16 + far / 22)) : 36 + Math.min(14, far / 40);
        this.offDrone();
        this.goal = null; this.kicked = false; this.diving = up; this.flight = T;
        this.leap(hx + (Math.random() - 0.5) * 40, c.y + c.h, T);
        this.leaps--; this.hops = 0;
        sfx.pounce();
        spawnParticles(this.cx, this.y + this.h, DUST, 8);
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
        const hx = c.x + c.w / 2, dx = hx - this.cx, done = this.leaps <= 0, playing = G.gameState === 'PLAY';
        if (this.x > 0 && this.x + this.w < SW) this.entered = true;
        this.high = playing && !this.drone && this.inReachAbove(HIGH) ? this.high + frameTime : 0;
        if (this.state === 'run') {     // in from the side, or away
            this.x += this.face * (done ? 9 : 6.4) * dt;
            if (done) { if (this.x < -this.w - 60 || this.x > SW + 60) this.markedForDeletion = true; return; }
            if (this.entered && this.t > this.wait) { this.waited = 0; this.go('stalk'); }
        } else if (this.state === 'stalk') {
            // keeps its distance, to one side or the other, never taking its eyes off them
            this.waited += frameTime;
            this.face = Math.sign(dx) || 1;
            const off = Math.abs(dx) - 430, room = this.face > 0 ? this.x > 30 : this.x + this.w < SW - 30;
            // (once it's off, it goes on till it's where it wants to be)
            this.pace = off > 50 ? 1 : off < -50 && room ? -1 : this.pace > 0 && off > 0 || this.pace < 0 && off < 0 && room ? this.pace : 0;
            const way = this.face * this.pace, S = G.scroll;
            this.x += (way > 0 ? 2.3 : way < 0 ? -Math.max(2.3, S + 1.3) : -S) * dt;       // sitting still, the road takes it along
            this.x = Math.max(10, Math.min(SW - this.w - 10, this.x));
            if (playing && this.t > 450 && this.high > HIGH_FOR) this.go('gather');
            else if (playing && this.t > 450) {
                const d = this.vantage();
                if (d) { this.want = d; this.go('crouch'); }
                else if (this.waited > this.patience && Math.abs(dx) < 620) { this.want = null; this.go('crouch'); }     // no drone: from here, then
            }
        } else if (this.state === 'crouch') {
            const d = this.want;
            this.x = Math.max(10, this.x - G.scroll * dt);
            this.face = Math.sign(d ? d.x + d.w / 2 - this.cx : dx) || 1;
            if (d && (d.markedForDeletion || d.isFalling || d.isGuidedDescending || d.passenger || d.cat || d.x < 30)) { this.want = null; this.go('stalk'); }
            else if (this.t > CROUCH) { if (d) this.hopTo(d); else this.pounce(); }
        } else if (this.state === 'gather') {       // about to pounce up at them, unless they come down first
            this.x = Math.max(10, this.x - G.scroll * dt);
            this.face = Math.sign(dx) || 1;
            if (!playing || !this.inReachAbove(HIGH * 0.5, 150)) this.go('stalk');
            else if (this.t > WIGGLE) this.pounceUp();
        } else if (this.state === 'perch' || this.state === 'ready') {
            const d = this.drone;
            if (!d || d.markedForDeletion || d.isFalling || d.isGuidedDescending) { this.offDrone(); this.diving = false; this.go('air'); this.vx = 0; this.vy = -5; return; }
            this.x = d.x + d.w / 2 - this.w / 2; this.y = d.y + d.currentWobble + d.h * 0.42 - this.h;
            if (Math.abs(dx) > 30) this.face = Math.sign(dx);
            const over = c.y + c.h * 0.5 - (this.y + this.h), leaving = d.x < 30 || d.x + d.w > SW - 10 && this.t > 600;
            if (this.state === 'ready') { if (this.t > WIGGLE) { if (over > 30) this.pounce(); else if (this.inReachAbove(-Infinity, 150)) this.pounceUp(); else this.go('perch'); } }
            else if (playing && this.t > 750 && over > 30 && Math.abs(dx) < Math.min(420, 120 + over * 1.1)) this.go('ready');
            else if (playing && this.t > 750 && over <= 30 && this.inReachAbove(-Infinity)) this.go('ready');       // level with it, or above
            else if (leaving || (playing && this.t > 1500 && dx * (d.movingRight ? 1 : -1) < -150)) {
                // carried past them: on to another drone, or down
                const n = this.hops < 2 && this.vantage();
                if (n) { this.hops++; this.hopTo(n); }
                else { this.offDrone(); this.goal = null; this.diving = false; this.leap(this.cx + (Math.sign(SW / 2 - this.cx) || 1) * 160, FLOOR, 40); }
            }
        } else if (this.state === 'land') {
            this.x -= G.scroll * dt;
            if (this.t > (this.diving ? 420 : 170)) {
                this.diving = false;
                if (done) { this.face = Math.sign(this.cx - SW / 2) || 1; this.go('run'); }
                else { this.wait = 900; this.face = dx > 0 && this.x > 260 || this.x > SW - 300 ? -1 : 1; this.go('run'); }        // puts some room between them first
            }
        } else {                        // in the air
            const g = this.goal;
            if (g && !g.isFalling && !g.markedForDeletion && !g.isGuidedDescending) {   // onto a drone: it keeps its eye on it, all the way there
                this.left -= dt;
                if (this.left <= 0) { this.drone = g; g.cat = this; this.goal = null; this.go('perch'); return; }
                const n = Math.max(1, this.left);
                this.vx = (g.x + g.w / 2 + droneSpeed(g) * n - this.cx) / n;
                this.vy = (g.y + g.currentWobble + g.h * 0.42 - this.y - this.h) / n - 0.5 * GRAVITY * n;
                this.x += this.vx * dt; this.y += this.vy * dt;
                return;
            }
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
        const up = this.state === 'perch' || this.state === 'ready', side = up ? 0.6 : 0.3;      // up there it sits half turned to us
        // how it's getting along: a trot if it's quick, and then it faces the way it's going (it can look back)
        const over = overGround(this, this.pivot.position.x), v = dtSec > 0 ? over / dtSec : 0;
        this.speed += (v - this.speed) * Math.min(1, dtSec * 14);
        const trot = this.state === 'stalk' && Math.abs(this.speed) > 95, faces = trot ? Math.sign(this.speed) : this.face;
        this.yaw += ((faces > 0 ? -side : -Math.PI + side) - this.yaw) * Math.min(1, dtSec * (up ? 7 : 14));
        this.inner.rotation.y = this.yaw;
        let pose = 'idle', rate = 1, lean = 0;
        if (this.isFalling) { pose = 'fly'; this.pivot.rotation.z -= dtSec * 9 * -this.face; }
        else if (this.state === 'run') pose = 'run';
        else if (this.state === 'stalk') pose = trot ? 'run' : Math.abs(this.speed) > 15 ? 'stalk' : 'idle';
        else if (this.state === 'crouch') { pose = 'leap'; rate = 0.55 / (CROUCH / 1000); }
        else if (this.state === 'perch') pose = this.t < 160 ? 'land' : 'sit';
        else if (this.state === 'ready' || this.state === 'gather') {      // gathers itself, with a wiggle of the hips
            pose = 'leap'; rate = 0.45 / (WIGGLE / 1000);
            this.inner.rotation.y += Math.sin(this.t * 0.045) * 0.1 * Math.min(1, this.t / 150);
        }
        else if (this.state === 'land') { pose = this.diving ? 'pounce' : 'land'; rate = this.diving ? 1.4 : 1.6; }
        else if (this.diving) { pose = 'pounce'; rate = LANDS / (this.flight / 60); lean = Math.max(-0.5, Math.min(0.2, -this.vy * 0.03)) * this.face; }
        else { pose = this.vy < 0 ? 'leap' : 'fly'; rate = 1.5; lean = Math.max(-0.7, Math.min(0.7, -this.vy * 0.05)) * this.face; }
        if (!this.isFalling) {
            this.pitch += (lean - this.pitch) * Math.min(1, dtSec * 10);
            this.pivot.rotation.z = this.pitch;
        }
        // watching: the drone it's about to jump for, or else always the hero
        const d = this.state === 'crouch' && this.want, c = G.corg;
        if (this.isFalling || !c || this.state === 'run' && this.leaps <= 0) this.inner.userData.look();
        else if (d) this.inner.userData.look(wx(d.x + d.w / 2), wy(d.y + d.h * 0.4), 40);
        else this.inner.userData.look(wx(c.x + c.w / 2), wy(c.y + c.h * 0.4), up ? 190 : 70);
        this.inner.userData.stepped = over * faces;
        this.inner.userData.update(dtSec, pose, rate);
        placeShadow(this.shadow, this.cx, this.y + this.h, this.w * 0.8);
        if (this.isFalling || up) this.shadow.visible = false;
    }
    getRect() { return { x: this.x + this.w * 0.24, y: this.y + this.h * 0.25, w: this.w * 0.52, h: this.h * 0.6 }; }
    remove() { this.offDrone(); G.actors.remove(this.pivot); disposeModel(this.pivot); G.actors.remove(this.shadow); }
}
