// THE SNAKES' ROAD (levels 16 and 17): holes in the desert road, and what lives in them.
//
//  SnakeRoad   the holes themselves (holes.js does the falling in, and Squiggly's bridge)
//  Snake       one of three, out of a hole that's on the screen:
//     viper    springs at the hero and burrows back into the road where it lands
//     asp      fat and lazy: loops up out of one side of the hole and down into the other, again and again
//     cobra    rears up out of the middle, sways, and ducks back down; the way over is while it's down
// The hole gives them away first: a hiss, a puff of sand and two eyes in the dark.
import * as THREE from 'three';
import { G, wx, wy } from './state.js';
import { SCREEN_HEIGHT } from './config.js';
import { HoleRun } from './holes.js';
import { meshy } from './meshy.js';
import { toon, noOutline, addOutlines, outlineMaterial, disposeModel, GEO } from './toon.js';
import { GROUND_Y } from './world.js';
import { sfx } from './sfx.js';
import { spawnParticles } from './fx.js';
import { spawnWord } from './entities.js';

export const SNAKES = ['viper', 'asp', 'cobra'];
const HOLE_W = [330, 400];          // across the opening: any dog clears it in one good jump
const RIM = 1.62;                   // the model, rim and all, next to its opening
const LIFT = { w: 95, h: 30 };      // the broken slabs round it
const SNAKE_G = 0.4, WARN = 950;
const ROAD_PY = SCREEN_HEIGHT - 30;       // where the road is, in the play field
const SAND = ['#E8D3A8', '#D9B583', '#CF9579'];

// ------------------------------------------------------------------ the road
export class SnakeRoad extends HoleRun {
    // spacing: [least, most] road between holes, in px. snakes: which ones live here. alone: without Squiggly.
    constructor(scene, renderer, opts) {
        super(scene, renderer, LIFT, opts.alone);
        this.opts = opts;
        this.next = (G.SCREEN_WIDTH || 1600) + 500;
        this.n = Math.floor(Math.random() * 3);
        this.fill();
    }
    fill() {
        while (this.next < this.dist + this.halfW * 2 + 500) {
            const w = HOLE_W[0] + Math.random() * (HOLE_W[1] - HOLE_W[0]), [a, b] = this.opts.spacing;
            const g = { d0: this.next, d1: this.next + w, bridged: false, w };
            g.snake = this.opts.snakes[this.n++ % this.opts.snakes.length];
            g.model = this.buildHole(w);
            this.group.add(g.model);
            this.gaps.push(g);
            this.next += w + a + Math.random() * (b - a);
        }
    }
    buildHole(w) {
        const root = new THREE.Group(), m = meshy('snakehole');
        if (m) {
            const k = w * RIM / m.userData.size[0];
            m.scale.set(k, 0.85, Math.min(k, 480 / m.userData.size[2]));
            root.add(m);
        } else {
            const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.13, 8, 28), toon(0xC9905E));
            rim.rotation.x = -Math.PI / 2; rim.scale.set(w * 0.6, 150, 120); root.add(rim); addOutlines(root);
        }
        // the dark inside, just above whatever sand the model has in the middle
        const dark = new THREE.Mesh(GEO.cyl, noOutline(new THREE.MeshBasicMaterial({ color: 0x3A1E1E })));
        dark.scale.set(w * 0.5, 1, 118); dark.position.y = 13; root.add(dark);
        const eyes = new THREE.Group();
        for (const s of [-1, 1]) {
            const e = new THREE.Mesh(GEO.sphereLo, noOutline(new THREE.MeshBasicMaterial({ color: 0xFFE45A })));
            e.scale.set(9, 6, 3); e.position.set(s * 17, 0, 0); eyes.add(e);
        }
        eyes.position.set(0, 24, 20); eyes.visible = false; root.add(eyes);
        root.userData.eyes = eyes;
        return root;
    }
    update(dx, dtSec, hero) {
        this.hero = hero;
        this.dist += dx;
        this.gaps = this.gaps.filter(g => {
            if (this.p1(g) > -400) return true;
            this.group.remove(g.model); disposeModel(g.model);
            return false;
        });
        this.fill();
        for (const g of this.gaps) {
            const a = this.p0(g), b = this.p1(g), m = (a + b) / 2;
            g.model.position.set(m - this.halfW, GROUND_Y - 1, 0);
            if (G.gameState !== 'PLAY' || !hero) continue;
            const on = b < G.SCREEN_WIDTH - 20 && a > 0, busy = g.live && !g.live.markedForDeletion;
            if (g.live && !busy) { g.live = null; g.rest = (g.rested = (g.rested || 0) + 1) > 2 ? 1e9 : 1500; }
            const eyes = g.model.userData.eyes;
            if (g.warn > 0) {
                g.warn -= dtSec * 1000;
                eyes.visible = Math.floor(g.warn / 90) % 7 !== 0;
                if (Math.random() < dtSec * 12) spawnParticles(m + (Math.random() - 0.5) * g.w * 0.6, ROAD_PY - 20, SAND, 1);
                if (g.bridged) { g.warn = 0; eyes.visible = false; g.rest = 1500; }       // (Squiggly's in the way)
                else if (g.warn <= 0) { eyes.visible = false; g.live = new Snake(g.snake, this, g); G.obstacles.push(g.live); }
            } else if (on && !busy && !g.bridged) {
                g.rest = (g.rest || 0) - dtSec * 1000;
                if (g.rest <= 0) { g.warn = WARN; sfx.rattle(); }
            }
        }
        this.updateFerret(dx, dtSec, hero);
    }
    dispose() {
        for (const g of this.gaps) { this.group.remove(g.model); disposeModel(g.model); }
        super.dispose();
    }
}

// ------------------------------------------------------------------ a model that can bend
// A straight model lying along x, its head at the right. Its corners are laid along a line:
// at(s) gives the place { x, y } and the way { tx, ty } it goes, s back from the tip of its nose.
class Bendy {
    constructor(model) {
        this.root = new THREE.Group();
        const L = this.length = model.userData.size[0], mid = model.userData.size[1] / 2;
        this.parts = [];
        const own = (geo) => {
            const g = new THREE.BufferGeometry(), p = geo.attributes.position, n = geo.attributes.normal, N = p.count;
            for (const [k, v] of Object.entries(geo.attributes)) g.setAttribute(k, k === 'position' || k === 'normal' ? new THREE.BufferAttribute(new Float32Array(N * 3), 3) : v);
            g.setIndex(geo.index);
            const s = new Float32Array(N), ix = new Uint8Array(N), u = new Float32Array(N), z = new Float32Array(N);
            for (let i = 0; i < N; i++) { s[i] = L / 2 - p.getX(i); ix[i] = Math.max(0, Math.min(BONES, Math.round(s[i] / L * BONES))); u[i] = p.getY(i) - mid; z[i] = p.getZ(i); }
            this.parts.push({ g, n, s, ix, u, z });
            return g;
        };
        model.traverse(o => {
            if (!o.isMesh || o.userData.isHull) return;
            const m = new THREE.Mesh(own(o.geometry), o.material);
            m.frustumCulled = false; m.userData.hasHull = true;
            const h = o.children.find(c => c.userData.isHull);
            if (h) { const hm = new THREE.Mesh(own(h.geometry), h.material); hm.userData.isHull = true; hm.frustumCulled = false; m.add(hm); }
            this.root.add(m);
        });
        this.bones = Array.from({ length: BONES + 1 }, () => ({ x: 0, y: 0, tx: 1, ty: 0 }));
    }
    // flip: which way its back is: 1 if it's going to the right, -1 to the left
    bend(at, flip, fat = 1) {
        const L = this.length;
        for (let i = 0; i <= BONES; i++) at(i / BONES * L, this.bones[i]);
        for (const { g, n, s, ix, u, z } of this.parts) {
            const P = g.attributes.position.array, Q = g.attributes.normal.array;
            for (let i = 0; i < s.length; i++) {
                const b = this.bones[ix[i]], along = ix[i] / BONES * L - s[i], nx = -b.ty * flip, ny = b.tx * flip, a = u[i] * fat;
                P[i * 3] = b.x + b.tx * along + nx * a; P[i * 3 + 1] = b.y + b.ty * along + ny * a; P[i * 3 + 2] = z[i] * flip * fat;
                const X = n.getX(i), Y = n.getY(i);
                Q[i * 3] = b.tx * X + nx * Y; Q[i * 3 + 1] = b.ty * X + ny * Y; Q[i * 3 + 2] = n.getZ(i) * flip;
            }
            g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
        }
    }
    dispose() { for (const { g } of this.parts) g.dispose(); }
}
const BONES = 40;

// The cobra's file has it reared up over a long tail. Only its head, its hood and a bit of neck are
// kept; the rest of the neck is made here, down into the hole, so that it can sway.
let cobraHead = null;
function buildCobraHead() {
    const m = meshy('cobra');
    if (!m) return null;
    if (!cobraHead) {
        const cut = (geo) => {
            const p = geo.attributes.position, ix = geo.index ? geo.index.array : [...Array(p.count).keys()], keep = [];
            for (let i = 0; i < ix.length; i += 3) if (Math.max(p.getY(ix[i]), p.getY(ix[i + 1]), p.getY(ix[i + 2])) > COBRA.cut) keep.push(ix[i], ix[i + 1], ix[i + 2]);
            const g = geo.clone(); g.setIndex(keep); g.translate(-COBRA.x, -COBRA.cut, -COBRA.z); g.userData.shared = true;
            return g;
        };
        m.traverse(o => { if (o.isMesh && !o.userData.isHull) cobraHead = { geo: cut(o.geometry), hull: cut(o.children[0].geometry), mat: o.material, hullMat: o.children[0].material }; });
    }
    const head = new THREE.Mesh(cobraHead.geo, cobraHead.mat), hull = new THREE.Mesh(cobraHead.hull, cobraHead.hullMat);
    head.userData.hasHull = true; hull.userData.isHull = true; head.add(hull);
    return head;
}
const COBRA = { cut: 112, x: 330, z: 249, k: 0.62, neck: 330 };
let neckProto = null;
function buildCobraNeck() {
    if (!neckProto) {
        const L = COBRA.neck, geo = new THREE.CylinderGeometry(1, 1.12, L, 18, 20, true);
        geo.rotateZ(-Math.PI / 2); geo.scale(1, 27, 42);
        const p = geo.attributes.position, col = [], gold = new THREE.Color(0xF2A43A), cream = new THREE.Color(0xF6D9A2), line = new THREE.Color(0xB9773A);
        for (let i = 0; i < p.count; i++) (p.getY(i) < -13 ? (Math.round((p.getX(i) + L / 2) / (L / 20)) % 2 ? cream : line.clone().lerp(cream, 0.55)) : gold).toArray(col, i * 3);
        geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        const mat = toon(0xffffff, { unique: true }); mat.vertexColors = true; mat.userData.cached = true;
        const m = new THREE.Mesh(geo, mat), h = new THREE.Mesh(geo, outlineMaterial());
        h.userData.isHull = true; m.add(h);
        neckProto = new THREE.Group(); neckProto.add(m);
        neckProto.userData.size = [L, 0, 0];         // (0: the middle of it is at 0)
    }
    return new Bendy(neckProto);
}

// ------------------------------------------------------------------ one snake
export class Snake {
    constructor(kind, road, gap) {
        this.type = 'mailman'; this.isSnake = true;
        this.kind = kind; this.road = road; this.gap = gap;
        this.markedForDeletion = false; this.currentWobble = 0; this.movingRight = false;
        this.w = 90; this.h = 90; this.t = 0; this.speedMult = 1;
        this.pivot = new THREE.Group();
        const mid = (gap.d0 + gap.d1) / 2;
        if (kind === 'cobra') this.buildCobra();
        else {
            const m = meshy(kind);
            if (m) { this.body = new Bendy(m); this.pivot.add(this.body.root); }
            else { this.plain = new THREE.Mesh(GEO.sphere, toon(kind === 'asp' ? 0x7FB07A : 0xE0463A)); this.plain.scale.set(60, 30, 30); this.pivot.add(this.plain); addOutlines(this.pivot); }
            this.len = this.body ? this.body.length : 300;
            const c = G.corg, px = c ? c.x + c.w / 2 : 300;
            if (kind === 'viper') {
                // at where the hero will be by the time it's down, but never too far or too short
                const T = 62, rel = px - road.px(mid - road.dist), dir = rel < 0 ? -1 : 1;
                const far = dir * Math.max(330, Math.min(760, Math.abs(rel) + (dir < 0 ? -1 : 1) * G.scroll * T));
                this.path(mid, far, T);
            } else {
                this.loops = 2;
                this.path(mid - gap.w * 0.27, gap.w * 0.54, 80);
            }
        }
        this.place();
        G.actors.add(this.pivot);
        spawnParticles(this.x + this.w / 2, ROAD_PY - 20, SAND, 16);
        sfx.pounce(0.8);
        if (Math.random() < 0.45) spawnWord(kind === 'asp' ? 'Hiss. Whatever.' : 'HISSSS!', road.px(mid - road.dist) - 60, SCREEN_HEIGHT - 330, 'boss');
    }
    get cx() { return this.x + this.w / 2; }
    // ---- the two that leap. d0: where on the road they come up; far: how much further on they go in; T: frames in the air
    path(d0, far, T) {
        this.p = { d0, vx: far / T, vy: SNAKE_G * T / 2, T };
        this.flip = far < 0 ? -1 : 1;
        // how much of its length has gone by at each frame, so that the body follows the nose
        const { vx, vy } = this.p, D = this.dists = [0];
        for (let i = 1; i <= T; i++) D.push(D[i - 1] + Math.hypot(vx, vy - SNAKE_G * (i - 0.5)));
        this.nose = -40; this.landed = false;
    }
    // a place on its way: s px along it (before it: straight up out of the hole; after it: on into the ground)
    at(s, out) {
        const { vx, vy, T } = this.p, D = this.dists, end = D[T], sp = Math.hypot(vx, vy);
        if (s <= 0) { out.x = vx / sp * s; out.y = vy / sp * s; out.tx = vx / sp; out.ty = vy / sp; }
        else if (s >= end) { out.x = vx * T + vx / sp * (s - end); out.y = -vy / sp * (s - end); out.tx = vx / sp; out.ty = -vy / sp; }
        else {
            let i = Math.min(T - 1, Math.floor(s / end * T));
            while (i > 0 && D[i] > s) i--;
            while (i < T - 1 && D[i + 1] < s) i++;
            const f = i + (s - D[i]) / (D[i + 1] - D[i]), y = vy - SNAKE_G * f, v = Math.hypot(vx, y);
            out.x = vx * f; out.y = vy * f - SNAKE_G * f * f / 2; out.tx = vx / v; out.ty = y / v;
        }
        return out;
    }
    // ---- the cobra
    buildCobra() {
        this.up = 0;
        this.body = buildCobraNeck();
        this.pivot.add(this.body.root);
        this.head = new THREE.Group();
        const h = buildCobraHead();
        if (h) { h.scale.setScalar(COBRA.k); h.rotation.y = 0.95; this.head.add(h); }        // (it looks along the road, turned a little to us)
        this.pivot.add(this.head);
        this.stands = 2;
    }
    // how high its head is: up, sways about for a bit, down, and once more
    cobraUp() {
        const t = this.t, UP = 260, STAY = 1500, DOWN = 260, OFF = 1100, cycle = UP + STAY + DOWN + OFF, i = Math.floor(t / cycle), u = t - i * cycle;
        if (i >= this.stands) { this.markedForDeletion = true; return 0; }
        if (i !== this.round) { this.round = i; if (i) { sfx.rattle(); } }
        return u < UP ? u / UP : u < UP + STAY ? 1 : u < UP + STAY + DOWN ? 1 - (u - UP - STAY) / DOWN : 0;
    }
    place() {
        const r = this.road;
        if (this.kind === 'cobra') {
            const mx = r.px((this.gap.d0 + this.gap.d1) / 2 - r.dist);
            this.base = mx;
            this.sway = Math.sin(this.t / 330) * 34;
            const high = 205 * this.up;
            this.w = 96; this.h = 150;
            this.x = mx + this.sway - this.w / 2; this.y = ROAD_PY - high - 105;
            return;
        }
        const h = this.at(this.nose - 45, HEAD), x = r.px(this.p.d0 - r.dist) + h.x, y = ROAD_PY - h.y;
        this.w = this.h = 74;
        this.x = x - this.w / 2; this.y = y - this.h / 2;
    }
    update(obs, frameTime) {
        this.t += frameTime;
        const c = G.corg;
        this.faceTo = c && c.x + c.w / 2 > this.x + this.w / 2 ? 1 : -1;
        if (this.kind === 'cobra') {
            if (!this.gap.bridged) this.up = this.cobraUp();
            else if ((this.up -= frameTime / 200) <= 0) { this.up = 0; this.markedForDeletion = true; }     // (there's a ferret on its head)
        }
        else {
            const end = this.dists[this.p.T], before = this.nose;
            this.nose += (this.kind === 'asp' ? 11 : 15) * G.dt;
            if (before < end && this.nose >= end) {
                spawnParticles(this.road.px(this.p.d0 - this.road.dist) + this.p.vx * this.p.T, ROAD_PY - 6, SAND, 18);
                if (this.kind === 'viper') sfx.thwack();
            }
            if (this.kind === 'viper' && this.nose > end && this.nose < end + this.len && Math.random() < 0.5) spawnParticles(this.road.px(this.p.d0 - this.road.dist) + this.p.vx * this.p.T, ROAD_PY - 6, SAND, 1);
            if (this.nose > end + this.len + 40) {
                if (this.loops && --this.loops) { this.path(this.p.d0, this.p.vx * this.p.T, this.p.T); sfx.rattle(); }
                else this.markedForDeletion = true;
            }
        }
        this.place();
    }
    // it only hurts above ground
    getRect() {
        if (this.kind === 'cobra' ? this.up < 0.35 : this.y + this.h * 0.4 > ROAD_PY) return AWAY;
        if (this.kind === 'cobra') return { x: this.x + 14, y: this.y + 12, w: this.w - 28, h: this.h };
        return { x: this.x + 10, y: this.y + 12, w: this.w - 20, h: this.h - 24 };
    }
    // the middle of it, behind the head
    get cartRect() {
        if (this.kind === 'cobra') return this.up < 0.35 ? null : () => ({ x: this.base + this.sway * 0.4 - 18, y: this.y + 130, w: 36, h: Math.max(1, ROAD_PY - this.y - 130) });
        const b = this.at(this.nose - this.len * 0.5, MID);
        if (b.y < 25) return null;
        const x = this.road.px(this.p.d0 - this.road.dist) + b.x, y = ROAD_PY - b.y;
        return () => ({ x: x - 24, y: y - 20, w: 48, h: 40 });
    }
    kill() {
        if (this.markedForDeletion) return;
        this.markedForDeletion = true;
        this.gap.rested = 9;             // (that hole is quiet now)
        spawnParticles(this.x + this.w / 2, Math.min(ROAD_PY - 30, this.y + this.h / 2), { viper: ['#E0463A', '#F6E0AE'], asp: ['#7FB07A', '#4F7A55', '#E8B84A'], cobra: ['#F0A53C', '#2F5DA8', '#F3D9A4'] }[this.kind], 40);
        sfx.hiss();
    }
    draw() {
        const r = this.road;
        if (this.kind === 'cobra') {
            this.pivot.position.set(wx(this.base), GROUND_Y, 8);
            const face = this.look = (this.look || this.faceTo) + (this.faceTo - (this.look || this.faceTo)) * 0.15, high = 205 * this.up - 60;
            // y: from the ground. A lazy S down from the head
            const bow = (y) => { const q = Math.max(0, Math.min(1, y / Math.max(1, high))); return this.sway * q * q - Math.sin(q * Math.PI) * 24 * face * this.up; };
            this.body.bend((s, out) => {
                const y = high + 14 - s, a = bow(y - 4), b = bow(y + 4), l = Math.hypot(b - a, 8);
                out.x = (a + b) / 2; out.y = y; out.tx = (b - a) / l; out.ty = 8 / l;
            }, face < 0 ? -1 : 1);
            const hx = bow(high), hy = high;
            this.head.position.set(hx, hy, 0);
            this.head.rotation.set(0, face < 0 ? Math.PI + 0.55 : 0, Math.sin(this.t / 330 + 0.6) * 0.12);
            return;
        }
        this.pivot.position.set(wx(r.px(this.p.d0 - r.dist)), GROUND_Y, 8);
        if (this.body) this.body.bend((s, out) => this.at(this.nose - s, out), this.flip);
        else { const h = this.at(this.nose, HEAD); this.plain.position.set(h.x, h.y, 0); }
    }
    remove() {
        G.actors.remove(this.pivot);
        if (this.body) this.body.dispose(); else disposeModel(this.pivot);
    }
}
const HEAD = {}, MID = {}, AWAY = { x: -9999, y: -9999, w: 1, h: 1 };
