// LEVEL 18 BOSS: Sobek Snaps, god of the river. A giant crowned reptile who swims under the desert
// road as if it were water, with only his crown showing. Any of the four dogs can take him on.
//
// He's too tough to hurt while he's got his wits (and his teeth) about him. The chance is the SNAP:
// he rears up out of the road, picks his spot and strikes at it. Be somewhere else and his teeth stick
// fast in the stone: STOMP his head, twice if you're quick, before he pulls himself loose.
// A bird or a scarab splooted down on him hurts him at any time he's up. (Hercules' bite counts as a
// stomp, so he has to be stuck for that too.)
// His attacks, each with a tell:
//   burst  - his crown stops under you and the sand boils: he comes straight up, jaws first, and over
//   snap   - rears up, a ring marks the spot, strikes. Misses: stuck
//   flood  - (phase 2+) dives in at one side and a wave runs out along the road: jump it. The water stays
//            for a while; it's slow going on foot
//   cruise - (while it's flooded) swims across with his back out of the water: jump his jaws, and ride him
//   gulp   - (phase 3) lies there with his mouth open and breathes in. Run, or knock something into his mouth
// Phases at 6 and 3 health.
//
// Every way he moves is a line his nose goes along, with the rest of him behind it (bendy.js):
// play-field px across, and px up from the road.
import * as THREE from 'three';
import { G, wx } from './state.js';
import { SCREEN_HEIGHT, colliderect } from './config.js';
import { toon, disposeModel, noOutline, S, addOutlines, GEO } from './toon.js';
import { meshy } from './meshy.js';
import { Bendy } from './bendy.js';
import { GROUND_Y } from './world.js';
import { sfx } from './sfx.js';
import { spawnParticles } from './fx.js';
import { Obstacle, spawnWord } from './entities.js';

export const SOBEK_NAME = 'SOBEK SNAPS, GOD OF THE RIVER';
const MAX_HP = 9, FLOOR = SCREEN_HEIGHT - 30;
// the model: where its mouth hinges; how far its back is above the middle of it and its belly under it;
// how far down his crown is from the nose, and how high over the middle
const JAW = { s: 125, y: 0.52, up: 0.1, down: 0.6 };
const BACK = 20, BELLY = 175, CROWN = 215, TOP = 178;
const SAND = ['#E8D3A8', '#D9B583', '#CF9579', '#F7E3A9'], WET = ['#7CC8C4', '#4FA9A4', '#E9FBF6'];
const DEEP = -520;

export function buildSobek() {
    const m = meshy('sobek');
    if (m) return new Bendy(m, JAW);
    // plain, if the file isn't there: a green torpedo with a gold hat
    const g = new THREE.Group();
    S(g, 0x5E8F6E, 520, 80, 90, 0, 90, 0); S(g, 0xE8B84A, 40, 60, 40, 310, 220, 0);
    addOutlines(g); g.userData.size = [1050, 350, 180];
    return new Bendy(bake(g));
}
// (one that's made of scaled balls: into plain geometry, for bending)
function bake(g) {
    const out = new THREE.Group(); out.userData.size = g.userData.size;
    g.updateMatrixWorld(true);
    g.traverse(o => { if (o.isMesh && !o.userData.isHull) { const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); out.add(new THREE.Mesh(geo, o.material)); } });
    return out;
}

// a line made of points { x, y }, with how far along each one is
class Line {
    constructor(pts) {
        this.p = pts; this.d = [0];
        for (let i = 1; i < pts.length; i++) this.d.push(this.d[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
        this.length = this.d[pts.length - 1];
    }
    // u along it; before the start and after the end it goes straight on
    at(u, out) {
        const { p, d } = this, n = p.length - 1;
        let lo = 0, hi = n;
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (d[m] <= u) lo = m; else hi = m; }
        const a = p[lo], b = p[lo + 1], l = d[lo + 1] - d[lo] || 1, k = (u - d[lo]) / l;
        // the way it goes: eased from one piece into the next, or it creases at every point
        const t = (i) => { const q = p[Math.max(0, i - 1)], r = p[Math.min(n, i + 1)], h = Math.hypot(r.x - q.x, r.y - q.y) || 1; return [(r.x - q.x) / h, (r.y - q.y) / h]; };
        const [ax, ay] = t(lo), [bx, by] = t(lo + 1), f = Math.max(0, Math.min(1, k)), tx = ax + (bx - ax) * f, ty = ay + (by - ay) * f, h = Math.hypot(tx, ty) || 1;
        out.tx = tx / h; out.ty = ty / h;
        if (k < 0) { out.x = a.x + out.tx * k * l; out.y = a.y + out.ty * k * l; }
        else if (k > 1) { out.x = b.x + out.tx * (k - 1) * l; out.y = b.y + out.ty * (k - 1) * l; }
        else { out.x = a.x + (b.x - a.x) * k; out.y = a.y + (b.y - a.y) * k; }
        return out;
    }
}
const bezier = (a, b, c, d, n = 36) => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t, A = u * u * u, B = 3 * u * u * t, C = 3 * u * t * t, E = t * t * t;
    return { x: A * a[0] + B * b[0] + C * c[0] + E * d[0], y: A * a[1] + B * b[1] + C * c[1] + E * d[1] };
});

// ------------------------------------------------------------------ the river, all over the road
const COLS = 90, WIDE = 2700;
class River {
    constructor() {
        this.level = 0; this.group = new THREE.Group(); this.group.visible = false;
        const strip = (color, opacity, order) => {
            const g = new THREE.BufferGeometry(), ix = [];
            g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((COLS + 1) * 6), 3));
            for (let i = 0; i < COLS; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
            g.setIndex(ix);
            const m = new THREE.Mesh(g, noOutline(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })));
            m.frustumCulled = false; m.renderOrder = order; this.group.add(m);
            return g.attributes.position;
        };
        this.top = strip(0x6FC3BE, 0.75, 2); this.front = strip(0x3F9A9C, 0.55, 6); this.foam = strip(0xF2FFFB, 0.9, 7);
        this.back = strip(0xF2FFFB, 0.8, 1);
        G.actors.add(this.group);
    }
    // the height of the water at x (px)
    height(x, t, wave) {
        let h = this.level * (34 + Math.sin(x / 95 + t * 2.4) * 5 + Math.sin(x / 41 - t * 3.3) * 2.5);
        if (wave) { const d = (x - wave.x) / 105; h += wave.h * Math.exp(-d * d); }
        return h;
    }
    draw(wave) {
        const on = this.group.visible = this.level > 0.01 || !!wave;
        if (!on) return;
        const t = performance.now() / 1000, F = 170, B = -252;
        for (let i = 0; i <= COLS; i++) {
            const X = (i / COLS - 0.5) * WIDE, h = this.height(X + G.SCREEN_WIDTH / 2, t, wave), y = GROUND_Y + h, hb = GROUND_Y + h * 0.8 + 4, o = i * 2;
            this.top.setXYZ(o, X, y, F); this.top.setXYZ(o + 1, X, hb, B);
            this.front.setXYZ(o, X, GROUND_Y - 60, F); this.front.setXYZ(o + 1, X, y, F);
            this.foam.setXYZ(o, X, y - 2, F + 1); this.foam.setXYZ(o + 1, X, y + 3 + Math.min(16, h * 0.09), F + 1);
            this.back.setXYZ(o, X, hb - 3, B); this.back.setXYZ(o + 1, X, hb + 3, B);
        }
        for (const a of [this.top, this.front, this.foam, this.back]) a.needsUpdate = true;
    }
    remove() { G.actors.remove(this.group); this.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
}

// ------------------------------------------------------------------ him
export class SobekBoss {
    constructor(hooks) {
        this.hooks = hooks;
        this.maxHp = this.hp = MAX_HP;
        this.phase = 1;
        this.body = buildSobek();
        this.long = this.body.length;
        G.actors.add(this.body.root);
        this.river = new River();
        // the ring where he's going to strike
        this.mark = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), noOutline(new THREE.MeshBasicMaterial({ color: 0xC9445A, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })));
        this.mark.rotation.x = -Math.PI / 2; this.mark.visible = false; this.mark.renderOrder = 8;
        G.actors.add(this.mark);
        this.stars = new THREE.Group();
        for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(14), toon(0xF5D547, { emissive: 0xF5D547, emissiveIntensity: 0.4 })); s.userData.a = i * Math.PI / 2; this.stars.add(s); }
        addOutlines(this.stars); this.stars.visible = false;
        G.actors.add(this.stars);
        // the sand he throws up where he breaks through the road
        this.heaps = [0, 1].map(() => { const g = new THREE.Group(); S(g, 0xDDB57E, 150, 40, 110, 0, 0, 0); S(g, 0xCFA56C, 60, 30, 50, -110, 0, 40); S(g, 0xCFA56C, 50, 26, 46, 105, 0, 50); addOutlines(g); g.visible = false; g.userData.k = 0; G.actors.add(g); return g; });
        this.invuln = 0; this.flash = 0; this.turn = 0; this.stomps = 0; this.gape = 0.2; this.wantGape = 0.2;
        this.droneT = 4000; this.boneT = 15000; this.hintT = 20000; this.waterT = 0; this.bubbles = 0;
        this.nose = 0; this.speed = 0; this.dir = -1;
        this.x = G.SCREEN_WIDTH + 500;               // where he is under the road
        this.swim(-1, DEEP);
        this.go('intro');
    }
    go(state) { this.state = state; this.t = 0; this.did = false; }
    get dead() { return this.state === 'dying'; }
    get fast() { return this.phase === 3 ? 1.3 : this.phase === 2 ? 1.14 : 1; }
    get wet() { return this.river.level > 0.3; }
    get dust() { return this.wet ? WET : SAND; }
    get heroX() { return G.corg ? G.corg.x + G.corg.w / 2 : 400; }
    // a place s back from his nose
    at(s, out = {}) { return this.line.at(this.nose - s, out); }

    // ---- under the road: along a level line, his crown out of it like a fin
    swim(dir, y) { this.dir = dir; this.depth = y; this.line = new Line([{ x: this.x - dir * 10, y }, { x: this.x, y }]); this.nose = this.line.length; }
    swimBy(d, y) {
        this.x += d; this.depth += (y - this.depth) * 0.08 * G.dt;
        this.line = new Line([{ x: this.x - this.dir * 10, y: this.depth }, { x: this.x, y: this.depth }]); this.nose = this.line.length;
    }
    startProwl() {
        const SW = G.SCREEN_WIDTH, from = this.x;
        // comes back up on whichever side he went down, headed for the hero
        this.x = Math.max(-300, Math.min(SW + 300, from));
        this.swim(this.heroX > this.x ? 1 : -1, DEEP);
        this.go('prowl');
    }

    // ---- hits
    damage(n, px, py) {
        if (this.invuln > 0 || this.dead || this.state === 'intro') return false;
        this.hp = Math.max(0, this.hp - n);
        this.invuln = 450; this.flash = 0.35; this.hintT = 25000;
        sfx.bossHit(); G.shake(12); this.hooks.hitStop(110);
        spawnParticles(px, py, ['#F7E3A9', '#E8B84A', '#2F5DA8', '#FFFFFF'], 34);
        if (this.hp <= 0) { this.die(); return true; }
        const p = this.hp <= 3 ? 3 : this.hp <= 6 ? 2 : 1;
        if (p !== this.phase) {
            this.phase = p; this.turn = 0;
            this.hooks.banner(p === 2 ? 'HE\'S CALLING THE RIVER!' : 'NOW HE\'S HUNGRY!');
            this.hooks.spawnBone();
            this.stomps = 0;
        } else this.stomps--;
        if (this.state === 'stuck') { if (this.stomps <= 0) this.pullOut(); else this.t = Math.min(this.t, this.stuckFor - 1500); }   // (always time to try for the second)
        return true;
    }
    die() {
        this.mark.visible = false; this.waterT = 0; this.wave = null;
        // the life goes out of him: whatever shape he's in sinks down flat along the road
        this.from = []; const o = {};
        for (let s = -20; s <= this.long + 60; s += 30) { this.at(s, o); this.from.push({ x: o.x, y: o.y }); }
        this.from.reverse();
        sfx.bossRoar(); this.go('dying');
    }
    get stuckFor() { return this.phase === 1 ? 3400 : this.phase === 2 ? 3000 : 2700; }
    pullOut() { this.go('out'); this.wantGape = 0.7; sfx.thwack(); spawnParticles(this.at(0).x, FLOOR - 10, this.dust, 20); }

    nextAttack() {
        const wet = this.wet, menu = this.phase === 1 ? ['snap', 'burst', 'snap', 'burst', 'burst'] : this.phase === 2 ? ['flood', 'cruise', 'snap', 'burst', 'snap', 'snap'] : ['gulp', 'snap', 'burst', 'burst', 'snap', 'flood', 'cruise', 'snap'];
        const a = menu[this.turn++ % menu.length];
        if (a === 'cruise' && !wet) return this.nextAttack();
        if (a === 'burst') this.startBurst(this.phase === 3 ? 2 : 1);
        else if (a === 'snap') this.startSnap();
        else if (a === 'flood') this.startFlood();
        else if (a === 'cruise') this.startCruise();
        else this.startGulp();
    }
    // ---- burst: up from right under the hero, over, and back in
    startBurst(n) { this.again = n - 1; this.spot = this.heroX; this.go('boil'); sfx.rumble(); }
    burst() {
        const SW = G.SCREEN_WIDTH, x = this.spot, dir = x < SW * 0.3 ? 1 : x > SW * 0.7 ? -1 : (Math.random() < 0.5 ? 1 : -1), R = 205, H = 470;
        const pts = [];
        for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI; pts.push({ x: x + dir * R * (1 - Math.cos(a)), y: Math.sin(a) * H }); }
        this.dir = dir; this.line = new Line(pts); this.nose = -60; this.ends = [x, x + dir * R * 2];
        this.wantGape = 1; this.go('burst');
        sfx.boom(); G.shake(10); spawnParticles(x, FLOOR - 20, this.dust, 40);
    }
    // ---- snap: rears up at a distance, and strikes
    startSnap() {
        const SW = G.SCREEN_WIDTH, hx = this.heroX, dir = hx > SW / 2 ? 1 : -1;
        this.dir = dir; this.spot = hx; this.base = Math.max(70, Math.min(SW - 70, hx - dir * 640));
        this.aim(); this.nose = -60; this.ends = [this.base, null];
        this.wantGape = 0.25; this.go('rear'); sfx.bossWarn(); sfx.rumble();
        spawnParticles(this.base, FLOOR - 20, this.dust, 30);
    }
    aim() {
        const b = this.base, d = this.dir, x = this.spot, far = Math.abs(x - b);
        this.line = new Line(bezier([b, -60], [b - d * 60, 430], [b + d * Math.max(120, far * 0.72), 560], [x, -10]));
    }
    // ---- flood: dives in at one side, and the wave goes out to the other
    startFlood() {
        const SW = G.SCREEN_WIDTH, dir = this.heroX > SW / 2 ? 1 : -1;       // (from the far side)
        this.dir = -dir; this.base = dir > 0 ? 400 : SW - 400; this.spot = this.base - dir * 270;
        this.line = new Line(bezier([this.base, -60], [this.base + dir * 40, 600], [this.spot + dir * 10, 600], [this.spot, -40]));
        this.nose = -60; this.ends = [this.base, this.spot]; this.wantGape = 1;
        this.go('flood'); sfx.bossRoar(); spawnParticles(this.base, FLOOR - 20, this.dust, 30);
    }
    startCruise() {
        const SW = G.SCREEN_WIDTH, dir = this.heroX > SW / 2 ? 1 : -1;
        this.dir = dir; this.x = dir > 0 ? -60 : SW + 60; this.wantGape = 1;
        this.go('cruise'); sfx.bossWarn(); this.hooks.banner('HERE HE COMES! JUMP ON HIS BACK!');
        this.swim(dir, 42);
    }
    startGulp() {
        const SW = G.SCREEN_WIDTH, dir = this.heroX > SW / 2 ? 1 : -1;
        this.dir = dir; this.x = dir > 0 ? -120 : SW + 120; this.swim(dir, BELLY - 10); this.wantGape = 0.3;
        this.go('slide'); sfx.rumble();
        // two things to knock into his mouth
        for (let i = 0; i < 2; i++) { const o = new Obstacle('drone', 1); o.x = dir > 0 ? SW + 40 + i * 260 : -o.w - 40 - i * 260; if (dir < 0) o.movingRight = true; o.speedMult = 0.45; G.obstacles.push(o); }
    }

    update(frameTime) {
        const dt = G.dt, ds = frameTime / 1000, SW = G.SCREEN_WIDTH, c = G.corg, st = this.state;
        this.t += frameTime;
        if (this.invuln > 0) this.invuln -= frameTime;
        if (this.flash > 0) this.flash -= ds;
        const fighting = G.gameState === 'PLAY' && !this.dead, hx = this.heroX;
        this.gape += (this.wantGape - this.gape) * Math.min(1, 0.22 * dt);
        if (st === 'intro') this.intro(dt);
        else if (!fighting && !this.dead && st !== 'burst' && st !== 'out') {
            if (st === 'prowl') this.swimBy(this.dir * 5 * dt, -112);          /* game over: round and round */
            if (this.x > SW + 1500 || this.x < -1500) this.startProwl();
        } else if (st === 'prowl') {
            const near = Math.abs(hx - this.x), v = Math.min(9, 5 + this.t / 300) * this.fast;
            this.swimBy(this.dir * v * dt, this.did ? DEEP : -108);
            if (Math.random() < 0.6) spawnParticles(this.at(CROWN).x, FLOOR - 6, this.dust, 1);
            if ((near < 260 || Math.sign(hx - this.x) !== this.dir) && this.t > 700 && !this.did) { this.did = true; this.t = 0; }
            if (this.did ? this.t > (this.phase === 1 ? 700 : 420) : this.t > 3200) this.nextAttack();
        } else if (st === 'boil') {
            const lead = 1050 / this.fast;
            if (this.t < lead - 380) this.spot += Math.max(-9, Math.min(9, hx - this.spot)) * dt;
            this.spot = Math.max(110, Math.min(SW - 110, this.spot));
            this.ring(this.spot);
            if (Math.random() < 0.8) spawnParticles(this.spot + (Math.random() - 0.5) * 150, FLOOR - 8, this.dust, 2);
            if (this.t > lead) { this.mark.visible = false; this.burst(); }
        } else if (st === 'burst') {
            this.nose += 19 * this.fast ** 0.5 * dt;
            if (this.nose > this.line.length * 0.47 && !this.did) { this.did = true; this.wantGape = 0; sfx.snap(); }
            if (this.nose > this.line.length && !this.down) { this.down = true; G.shake(8); sfx.splash(); spawnParticles(this.ends[1], FLOOR - 10, this.dust, 34); }
            if (this.nose > this.line.length + this.long + 60) {
                this.down = false; this.x = this.ends[1];
                if (this.again-- > 0) { const n = this.again + 1; this.startBurst(n); } else this.startProwl();
            }
        } else if (st === 'rear') {
            const up = this.line.length * 0.5, lead = 1500 / this.fast, k = Math.min(1, this.t / 620), e = 1 - (1 - k) ** 3;
            if (this.t < lead - 260) this.spot += Math.max(-8, Math.min(8, Math.max(150, Math.min(SW - 150, hx)) - this.spot)) * dt;
            // never folded up on himself: he backs off if the hero gets in close
            const d = this.dir; if ((this.spot - this.base) * d < 330) this.spot = this.base + d * 330;
            this.aim();
            this.nose = -60 + (up + 60) * e + Math.sin(this.t / 130) * 8;
            if (this.t > 500) { this.ring(this.spot); this.wantGape = 1; }
            if (this.t > lead) { this.mark.visible = false; this.go('strike'); sfx.lunge(); }
        } else if (st === 'strike') {
            this.nose += 27 * this.fast ** 0.5 * dt;
            if (this.nose >= this.line.length + 34) {
                this.nose = this.line.length + 34; this.wantGape = 0.35; this.gape = Math.min(this.gape, 0.5);
                G.shake(12); sfx.snap(); sfx.boom(); spawnParticles(this.spot, FLOOR - 14, this.dust, 34);
                if (this.bit) { this.bit = false; this.pullOut(); }              // he got what he came for
                else {
                    this.stomps = 2; this.go('stuck'); spawnWord('STUCK!', this.spot, FLOOR - 380, 'boss');
                    if (!this.told) { this.told = true; this.hooks.banner('HIS TEETH ARE STUCK! STOMP HIM!'); }
                }
            }
        } else if (st === 'stuck') {
            // tugging at it
            this.nose = this.line.length + 34 - Math.max(0, Math.sin(this.t / 90)) * 7;
            if (Math.random() < 0.25) spawnParticles(this.spot, FLOOR - 10, this.dust, 1);
            if (this.t > this.stuckFor) this.pullOut();
        } else if (st === 'out') {
            this.nose -= 21 * dt;
            if (this.nose < -140) { this.x = this.ends[0] == null ? this.spot : this.ends[0]; this.startProwl(); }
        } else if (st === 'flood') {
            const hold = this.line.length * 0.36;
            if (this.t < 1300) this.nose += (hold - this.nose) * 0.09 * dt;
            else this.nose += 26 * dt;
            if (this.t > 1000) this.wantGape = 0.2;
            if (this.nose > this.line.length && !this.did) {
                this.did = true; G.shake(14); sfx.boom(); sfx.splash();
                spawnParticles(this.spot, FLOOR - 20, WET, 60);
                this.wave = { x: this.spot, v: -this.dir * 8.6, h: 135 };
                this.waterT = this.phase === 3 ? 17000 : 21000;
            }
            if (this.nose > this.line.length + this.long + 60 && !this.wave) { this.x = this.spot; this.startProwl(); }
        } else if (st === 'cruise') {
            this.x += this.dir * 8.4 * this.fast ** 0.5 * dt;
            const pts = []; for (let i = 0; i <= 14; i++) { const x = this.x - this.dir * (14 - i) * 80; pts.push({ x, y: 42 + Math.sin(x / 150 + this.t / 260) * 9 }); }
            this.line = new Line(pts); this.nose = this.line.length;
            this.wantGape = Math.sin(this.t / 170) > 0 ? 1 : 0.1;
            if (this.wantGape < 0.5 !== this.shut) { this.shut = this.wantGape < 0.5; if (this.shut) sfx.snap(); }
            if (Math.random() < 0.7) spawnParticles(this.x - this.dir * 40, FLOOR - 40, WET, 2);
            if (this.dir > 0 ? this.x > SW + this.long + 80 : this.x < -this.long - 80) { this.x = this.dir > 0 ? SW + 200 : -200; this.startProwl(); }
        } else if (st === 'slide') {
            // onto the road from the side
            const home = this.dir > 0 ? 470 : SW - 470;
            this.x += (home - this.x) * 0.06 * dt; this.rest();
            if (this.t > 1000) { this.go('gulp'); this.wantGape = 1; sfx.gulp(); this.hooks.banner('HE\'S BREATHING IN! RUN!'); }
        } else if (st === 'gulp') {
            this.rest();
            this.gulp(fighting, c, dt);
            if (this.t > 3300) { this.wantGape = 0; if (!this.did) { this.did = true; sfx.snap(); } if (this.t > 3700) this.go('leave'); }
        } else if (st === 'choke') {
            this.rest(Math.sin(this.t / 45) * 5);
            if (this.t > 3600 || this.stomps <= 0) this.go('leave');
        } else if (st === 'leave') {
            this.x -= this.dir * 13 * dt; this.rest();
            if (this.dir > 0 ? this.x < -150 : this.x > SW + 150) this.startProwl();
        } else if (st === 'dying') {
            const k = Math.min(1, this.t / 1300), e = k * k, sag = this.t > 3000 ? (this.t - 3000) * 0.09 : 0;
            const f = this.from, n = f.length - 1;
            // the head end stays where it is, and the rest lies down behind it
            const X = Math.max(330, Math.min(SW - 330, f[n].x));
            this.line = new Line(f.map((p, i) => ({ x: p.x + (X - this.dir * (n - i) * 30 - p.x) * e, y: p.y + (BELLY - 14 - p.y) * e - sag })));
            this.nose = this.line.length - 20 * k; this.wantGape = this.t < 1300 ? 1 : 0.12;
            if (this.t > 1300 && !this.did) { this.did = true; G.shake(16); sfx.boom(); spawnParticles(X, FLOOR, SAND, 60); spawnParticles(X - this.dir * 500, FLOOR, SAND, 40); }
            if (this.t > 2300 && !this.said) { this.said = true; spawnWord('In a while...', X, FLOOR - 430, 'boss'); }
            if (sag && Math.random() < 0.7) spawnParticles(X - this.dir * Math.random() * 800, FLOOR - 6, SAND, 2);
            if (this.t > 4300 && !this.reported) { this.reported = true; this.hooks.onDefeated(); }
        }
        this.updateWater(frameTime, dt, fighting);
        if (!fighting || st === 'intro') { G.surfaceAt = null; return; }
        this.collide(c, dt);
        this.droneT -= frameTime;
        if (this.droneT <= 0) { this.droneT = 5600; this.launchDrone(); }
        this.boneT -= frameTime;
        if (this.boneT <= 0) { this.boneT = 17000; this.hooks.spawnBone(); }
        this.hintT -= frameTime;
        if (this.hintT <= 0) { this.hintT = 25000; this.hooks.banner('DODGE HIS BITE, THEN STOMP HIM WHILE HE\'S STUCK!'); }
    }
    rest(shake) { const y = BELLY - 10 + (shake || 0); this.line = new Line([{ x: this.x - this.dir * 10, y }, { x: this.x, y }]); this.nose = this.line.length; }
    ring(x) { this.mark.visible = true; this.mark.position.set(wx(x), GROUND_Y + 5 + this.river.level * 40, 30); this.mark.scale.setScalar(120 + Math.sin(this.t / 50) * 9); }
    // his crown comes along the road like a fin; then up he comes and has a good roar
    intro(dt) {
        const SW = G.SCREEN_WIDTH;
        if (!this.roared) {
            this.swimBy(-7.5 * dt, -108);
            if (Math.random() < 0.6) spawnParticles(this.at(CROWN).x, FLOOR - 6, SAND, 1);
            if (this.x < SW - 420) {
                this.roared = true; this.t = 0; this.dir = -1; this.base = SW - 210; this.spot = SW - 900; this.aim(); this.nose = -60; this.ends = [this.base, null];
                sfx.boom(); spawnParticles(this.base, FLOOR - 20, SAND, 40);
            }
            return;
        }
        this.nose += (this.line.length * 0.47 - this.nose) * 0.07 * dt;
        this.wantGape = this.t > 500 ? 1 : 0.2;
        if (this.t > 600 && !this.did) { this.did = true; sfx.bossRoar(); G.shake(14); }
        if (G.gameState === 'PLAY' && this.t > 2000) { this.go('out'); this.hooks.banner('DODGE HIS BITE, THEN STOMP HIM!'); }
    }
    // everything goes toward his mouth
    gulp(fighting, c, dt) {
        if (this.t > 3200) return;
        const m = this.at(40), mx = m.x, my = FLOOR - m.y;
        for (let i = 0; i < 2; i++) this.suck(mx, my);
        if (fighting && !c.ghosting) {
            const d = mx - (c.x + c.w / 2);
            if (d * this.dir < 0) { const v = Math.sign(d) * (c.y + c.h > FLOOR - 4 ? 4.4 : 5) * dt; c.x += v; if (c.drawnX != null) c.drawnX += v; }
        }
        for (const o of G.obstacles) {
            if (o.type !== 'drone' || o.markedForDeletion) continue;
            const ox = o.x + o.w / 2, oy = o.y + o.h / 2, d = Math.hypot(mx - ox, my - oy) || 1;
            if ((mx - ox) * this.dir > 40) continue;
            const v = (o.isFalling ? 15 : 3) * dt;
            o.x += (mx - ox) / d * v; if (o.isFalling) { o.y += (my - oy) / d * v; o.fallVy = Math.min(o.fallVy || 0, 2); }
            if (d > 90) continue;
            o.markedForDeletion = true; this.wantGape = 0.1; sfx.snap();
            if (o.isFalling) {                      // that one wasn't chewed
                spawnWord('HURK!', mx, my - 260, 'boss');
                this.stomps = 3; this.go('choke'); this.damage(1, mx, my); this.wantGape = 0.5; this.stomps = 2;
            } else spawnWord('Gulp.', mx, my - 260, 'boss');
            return;
        }
    }
    suck(mx, my) {
        this.puffs = this.puffs || [];
        if (this.puffs.length > 26) return;
        const p = new THREE.Mesh(GEO.sphereLo, PUFF), a = (Math.random() - 0.5) * 1.1, r = 500 + Math.random() * 500;
        p.position.set(wx(mx + this.dir * Math.cos(a) * r), Math.max(GROUND_Y + 10, 450 - my + Math.sin(a) * r * 0.6), 40);
        p.scale.set(26 + Math.random() * 26, 4, 4); G.actors.add(p); this.puffs.push(p);
    }
    updateWater(frameTime, dt, fighting) {
        const r = this.river, c = G.corg;
        if (this.waterT > 0) this.waterT -= frameTime;
        r.level += Math.max(-0.006, Math.min(0.02, (this.waterT > 0 ? 1 : 0) - r.level)) * dt;
        const w = this.wave;
        if (w) {
            w.x += w.v * dt;
            if (Math.random() < 0.8) spawnParticles(w.x + Math.sign(w.v) * 30, FLOOR - 100, WET, 2);
            const hx = c.x + c.w / 2;
            if (fighting && Math.abs(hx - w.x) < 62 && c.y + c.h > FLOOR - 88 && this.canHurt()) { this.hooks.hurt(-9); c.knockVx = Math.sign(w.v) * 12; }
            if (w.x < -200 || w.x > G.SCREEN_WIDTH + 200) this.wave = null;
        }
        // wading
        if (fighting && r.level > 0.5 && c.y + c.h > FLOOR - 6 && !c.isDashing && !c.ghosting) {
            const v = c.x - (this.lastX == null ? c.x : this.lastX);
            if (Math.abs(v) < 40) c.x -= v * 0.32;
            if (Math.abs(v) > 2 && Math.random() < 0.3) spawnParticles(c.x + c.w / 2, FLOOR - 34, WET, 1);
        }
        this.lastX = c ? c.x : null;
    }
    canHurt() { const c = G.corg; return G.invulnTimer <= 0 && !c.isDashing && !c.ghosting; }
    launchDrone() {
        if (G.obstacles.filter(o => o.type === 'drone' && !o.markedForDeletion).length >= 2) return;
        const d = new Obstacle('drone', 1);        // a falcon, an ibis or a scarab
        d.speedMult = 0.6;
        G.obstacles.push(d);
    }
    // round places along him, for bumping into: { x, y, r, s }, y down the screen
    balls() {
        if (this.state === 'prowl' || this.state === 'boil') return [];
        const out = [];
        for (const [s, r, up] of BALLS) {
            const p = this.at(s), y = p.y - up * Math.abs(p.tx);
            if (y < -r * 0.6) continue;
            out.push({ s, r, x: p.x + up * p.ty * this.dir * (p.tx * this.dir > 0 ? 1 : -1) * 0, y: FLOOR - y });
        }
        return out;
    }
    collide(c, dt) {
        const st = this.state, cx = c.x + c.w / 2, cy = c.y + c.h / 2, feet = c.y + c.h, balls = this.balls();
        G.surfaceAt = null;
        const touch = (b, x, y, w, h) => { const dx = Math.max(x - b.x, 0, b.x - x - w), dy = Math.max(y - b.y, 0, b.y - y - h); return dx * dx + dy * dy < b.r * b.r; };
        // something brought down on him
        for (const o of G.obstacles) {
            if (o.type !== 'drone' || !o.isFalling || o.markedForDeletion || st === 'gulp') continue;
            if (!balls.some(b => touch(b, o.x, o.y, o.w, o.h))) continue;
            o.markedForDeletion = true; sfx.boom(); spawnParticles(o.x + o.w / 2, o.y + o.h / 2, ['#8D4645', '#DA6A5C', '#F7E3A9'], 40);
            const s = this.stomps; if (st === 'stuck' || st === 'choke') this.stomps = s + 1;     // (doesn't use up a stomp)
            if (this.damage(1, o.x + o.w / 2, o.y + o.h)) spawnWord('BONK!', o.x + o.w / 2, o.y - 60, 'boss');
            return;
        }
        if (!balls.length) return;
        const helpless = st === 'stuck' || st === 'choke';
        // standing on his back as he swims by
        if (st === 'cruise') {
            const back = (x) => { const s = (this.x - x) * this.dir; return s > 330 && s < this.long - 60 ? FLOOR - 42 - BACK - Math.max(0, 1 - Math.abs(s - 560) / 420) * 22 : null; };
            G.surfaceAt = (x) => G.keys.down ? null : back(x);
            const by = back(cx);
            if (by != null && c.onTruck && Math.abs(feet - by) < 3) { const v = this.dir * 8.4 * this.fast ** 0.5 * dt; c.x = Math.max(0, Math.min(G.SCREEN_WIDTH - c.w, c.x + v)); if (c.drawnX != null) c.drawnX += v; this.lastX = c.x; return; }
        }
        if (c.ghosting) return;
        const cr = c.getRect(), hit = balls.find(b => touch(b, cr.x, cr.y, cr.w, cr.h));
        if (!hit) return;
        const above = c.velocity > 0 && !c.isDashing && cy < hit.y - hit.r * 0.25;
        if (helpless) {
            if (c.hero === 'hercules' && c.isDashing) { if (this.damage(1, cx, cy)) { sfx.bite(); c.isDashing = false; c.knockVx = Math.sign(cx - hit.x) * 9 || 9; c.velocity = -7; } return; }
            if (above) {
                if (this.damage(1, cx, feet)) { c.velocity = -14; G.invulnTimer = Math.max(G.invulnTimer, 700); sfx.sploot(); } else { c.velocity = -11; sfx.jump(); }
                c.airJumps = 1; c.ridingDrone = null;
            } 
            return;                                    // (otherwise you can walk right by him)
        }
        const bites = hit.s < 300 && (st === 'burst' || st === 'strike' || st === 'gulp' || (st === 'flood' && this.t > 1300) || (st === 'cruise' && hit.s < 200));
        if (bites && !(above && hit.s > 200)) {
            if (!this.canHurt()) return;
            this.hooks.hurt(-10); c.ridingDrone = null; sfx.snap();
            spawnWord('CHOMP!', cx, c.y - 50, 'boss');
            c.knockVx = (st === 'gulp' ? this.dir * 24 : (Math.sign(cx - hit.x) || 1) * 11);
            if (st === 'strike') this.bit = true;
            return;
        }
        // the rest of him only shoves
        if (above) { c.velocity = -11; c.knockVx = (Math.sign(cx - hit.x) || 1) * 9; c.airJumps = 1; c.ridingDrone = null; sfx.thwack(); spawnWord('Nope!', cx, c.y - 60, 'boss'); }
        else if (!c.isDashing && st !== 'cruise') c.knockVx = (Math.sign(cx - hit.x) || 1) * 7;
        else if (c.isDashing && c.hero === 'hercules') { c.isDashing = false; c.knockVx = (Math.sign(cx - hit.x) || 1) * 12; c.velocity = -6; sfx.thwack(); spawnWord('Nope!', cx, c.y - 60, 'boss'); }
    }
    draw(dtSec) {
        const half = G.SCREEN_WIDTH / 2, b = this.body;
        b.open(Math.round(this.gape * 50) / 50);
        b.bend((s, out) => { this.at(s, out); out.x -= half; }, this.dir);
        b.root.position.set(0, GROUND_Y, -30);
        b.root.visible = !(this.flash > 0 && Math.floor(this.flash * 20) % 2);
        this.river.draw(this.wave);
        // heaps of sand where he comes through
        const st = this.state, on = ['burst', 'rear', 'strike', 'stuck', 'out', 'flood'].includes(st) || (st === 'intro' && this.roared);
        const spots = on && this.ends ? [this.ends[0], st === 'stuck' || st === 'strike' ? (this.nose > this.line.length ? this.spot : null) : this.ends[1]] : [null, null];
        this.heaps.forEach((h, i) => {
            const x = spots[i], show = x != null && (i === 0 ? true : this.nose > this.line.length - 40);
            h.userData.k += ((show ? 1 : 0) - h.userData.k) * Math.min(1, dtSec * 7);
            if (x != null) h.position.set(wx(x), GROUND_Y - 6, 10);
            h.visible = h.userData.k > 0.03; h.scale.set(1, h.userData.k, 1);
        });
        if (this.puffs) this.puffs = this.puffs.filter(p => {
            const m = this.at(40), tx = wx(m.x), ty = GROUND_Y + m.y, dx = tx - p.position.x, dy = ty - p.position.y, d = Math.hypot(dx, dy) || 1, v = 900 * dtSec;
            if (d < 60 || st !== 'gulp') { G.actors.remove(p); return false; }
            p.position.x += dx / d * v; p.position.y += dy / d * v; p.rotation.z = Math.atan2(dy, dx);
            return true;
        });
        const dizzy = st === 'stuck' || st === 'choke' || (st === 'dying' && this.t < 3200);
        this.stars.visible = dizzy;
        if (dizzy) {
            const a = performance.now() / 260, p = this.at(CROWN - 40);
            for (const s of this.stars.children) if (s.userData.a != null) { s.position.set(Math.cos(a + s.userData.a) * 105, Math.sin(a * 1.7 + s.userData.a) * 8, Math.sin(a + s.userData.a) * 50); s.rotation.y = a; }
            this.stars.position.set(wx(p.x) - p.ty * this.dir * 0, GROUND_Y + p.y + TOP + 40, 0);
        }
    }
    remove() {
        G.surfaceAt = null;
        for (const p of this.puffs || []) G.actors.remove(p);
        G.actors.remove(this.body.root); this.body.dispose();
        this.river.remove();
        for (const o of [this.stars, ...this.heaps]) { G.actors.remove(o); disposeModel(o); }
        G.actors.remove(this.mark); this.mark.geometry.dispose(); this.mark.material.dispose();
    }
}
const PUFF = noOutline(new THREE.MeshBasicMaterial({ color: 0xFFF6E0, transparent: true, opacity: 0.75 }));
PUFF.userData.cached = true;
// how far back, how big, and how far under the middle
const BALLS = [[50, 62, 30], [150, 84, 30], [240, 92, 50], [360, 88, 78], [500, 88, 80], [640, 80, 84], [780, 60, 96], [910, 38, 110]];
