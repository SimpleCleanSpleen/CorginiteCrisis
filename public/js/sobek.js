// LEVEL 18 BOSS: Sobek Snaps, god of the river. A giant reptile on two legs who swims under the
// desert road as if it were water, with only his crown showing. Any of the four dogs can take him on.
//
// He's too tough to hurt while he's got his wits (and his teeth) about him. The chance is the SNAP:
// he climbs out of the road, picks his spot and dives at it, jaws first. Be somewhere else and he's
// head down in the stone, STUCK, legs kicking: STOMP him, twice if you're quick, before he's loose.
// A bird or a scarab splooted down on him hurts him at any time he's up. (Hercules' bite counts as a
// stomp, so he has to be stuck for that too.)
// His attacks, each with a tell:
//   burst  - the sand boils under you: he comes straight up, jaws first, and down again
//   snap   - climbs out, leans back while a ring marks the spot, and dives. Misses: stuck
//   flood  - (phase 2+) pounds the road and a wave runs out along it: jump it. The water stays for a
//            while; it's slow going on foot
//   cruise - (while it's flooded) swims across with his back out of the water: jump his jaws, and ride him
//   gulp   - (phase 3) breathes everything in. Run, or knock something into his mouth
// Phases at 8 and 4 health.
//
// Where he is: x (play-field px) and y (px up from the road) of his feet; pitch: how far he has
// tipped over forwards (0 upright, 1.57 flat on his face); dir: which way he's facing.
import * as THREE from 'three';
import { G, wx } from './state.js';
import { SCREEN_HEIGHT } from './config.js';
import { toon, disposeModel, noOutline, S, addOutlines, GEO } from './toon.js';
import { buildSobek } from './models.js';
import { GROUND_Y } from './world.js';
import { sfx } from './sfx.js';
import { spawnParticles, overGround } from './fx.js';
import { Obstacle, spawnWord } from './entities.js';

export const SOBEK_NAME = 'SOBEK SNAPS, GOD OF THE RIVER';
const MAX_HP = 12, FLOOR = SCREEN_HEIGHT - 30;
// up from his feet: the top of his crown, the middle of his head; and his mouth, that far out in front
const TOP = 560, HEAD = 385, MOUTH = 75;
const UNDER = -TOP - 60, FIN = -TOP + 150;         // right down under the road, and with his crown and eyes out of it
const STUCK = 2.45;                                // how far over he goes when he's head down in the road
const SAND = ['#E8D3A8', '#D9B583', '#CF9579', '#F7E3A9'], WET = ['#7CC8C4', '#4FA9A4', '#E9FBF6'];
// how high up him, how big, how far in front
const BALLS = [[60, 52, 0], [165, 74, 0], [275, 92, 0], [385, 78, 34]];
const ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;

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
        this.model = buildSobek();
        this.tip = new THREE.Group(); this.tip.add(this.model);
        G.actors.add(this.tip);
        this.river = new River();
        // the ring where he's going to come down (or up)
        this.mark = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), noOutline(new THREE.MeshBasicMaterial({ color: 0xC9445A, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })));
        this.mark.rotation.x = -Math.PI / 2; this.mark.visible = false; this.mark.renderOrder = 8;
        G.actors.add(this.mark);
        this.stars = new THREE.Group();
        for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(14), toon(0xF5D547, { emissive: 0xF5D547, emissiveIntensity: 0.4 })); s.userData.a = i * Math.PI / 2; this.stars.add(s); }
        addOutlines(this.stars); this.stars.visible = false;
        G.actors.add(this.stars);
        // the sand thrown up where he breaks through the road
        this.heap = new THREE.Group();
        S(this.heap, 0xDDB57E, 165, 44, 110, 0, 0, 0); S(this.heap, 0xCFA56C, 66, 34, 50, -120, 0, 44); S(this.heap, 0xCFA56C, 56, 28, 46, 112, 0, 54);
        addOutlines(this.heap); this.heap.visible = false; this.heapK = 0; this.heapX = 0;
        G.actors.add(this.heap);
        this.puffs = [];
        this.invuln = 0; this.flash = 0; this.turn = 0; this.stomps = 0;
        this.droneT = 4000; this.boneT = 15000; this.hintT = 20000; this.waterT = 0;
        this.dir = -1; this.yaw = -Math.PI + 0.3;
        this.x = G.SCREEN_WIDTH + 200; this.y = FIN; this.pitch = 0;
        this.go('intro');
    }
    go(state) { this.state = state; this.t = 0; this.did = false; }
    get dead() { return this.state === 'dying'; }
    get fast() { return this.phase === 3 ? 1.3 : this.phase === 2 ? 1.14 : 1; }
    get wet() { return this.river.level > 0.3; }
    get dust() { return this.wet ? WET : SAND; }
    get heroX() { return G.corg ? G.corg.x + G.corg.w / 2 : 400; }
    get up() { return this.y > UNDER + 200; }
    // a place on him, h up from his feet and f out in front: { x (px), y (px up from the road) }
    at(h, f = 0) {
        const s = Math.sin(this.pitch), c = Math.cos(this.pitch);
        return { x: this.x + (s * h + c * f) * this.dir, y: this.y + c * h - s * f };
    }
    dig(x, n) { this.heapX = x; spawnParticles(x, FLOOR - 16, this.dust, n || 34); }

    // ---- hits
    damage(n, px, py) {
        if (this.invuln > 0 || this.dead || this.state === 'intro') return false;
        this.hp = Math.max(0, this.hp - n);
        this.invuln = 450; this.flash = 0.35; this.hintT = 25000;
        sfx.bossHit(); G.shake(12); this.hooks.hitStop(110);
        spawnParticles(px, py, ['#F7E3A9', '#E8B84A', '#2F5DA8', '#FFFFFF'], 34);
        if (this.hp <= 0) { this.die(); return true; }
        const p = this.hp <= 4 ? 3 : this.hp <= 8 ? 2 : 1;
        if (p !== this.phase) {
            this.phase = p; this.turn = 0; this.stomps = 0;
            this.hooks.banner(p === 2 ? 'HE\'S CALLING THE RIVER!' : 'NOW HE\'S HUNGRY!');
            this.hooks.spawnBone();
        } else this.stomps--;
        if (this.helpless) { if (this.stomps <= 0) this.pullOut(); else this.t = Math.min(this.t, this.stuckFor - 1500); }      // (always time to try for the second)
        return true;
    }
    die() {
        this.mark.visible = false; this.waterT = 0; this.wave = null; G.surfaceAt = null;
        this.from = { x: this.x, y: this.y, pitch: this.pitch };
        sfx.bossRoar(); this.go('dying');
    }
    get helpless() { return this.state === 'stuck' || this.state === 'choke'; }
    get stuckFor() { return this.phase === 1 ? 3400 : this.phase === 2 ? 3000 : 2700; }
    pullOut() { this.from = { x: this.x, y: this.y, pitch: this.pitch }; const h = this.at(HEAD); this.go('out'); sfx.thwack(); this.dig(h.x, 20); }

    nextAttack() {
        const menu = this.phase === 1 ? ['snap', 'burst', 'snap', 'burst', 'burst'] : this.phase === 2 ? ['flood', 'cruise', 'snap', 'burst', 'snap', 'snap'] : ['gulp', 'snap', 'burst', 'snap', 'flood', 'cruise', 'snap'];
        const a = menu[this.turn++ % menu.length], SW = G.SCREEN_WIDTH, hx = this.heroX;
        if (a === 'cruise' && !this.wet) return this.nextAttack();
        this.pitch = 0; this.y = UNDER;
        // the side with more room for him
        const side = hx > SW / 2 ? 1 : -1;
        if (a === 'burst') { this.again = this.phase === 3 ? 1 : 0; this.boil(); }
        else if (a === 'snap') {
            this.dir = side; this.spot = hx;
            this.x = Math.max(110, Math.min(SW - 110, hx - side * 620));
            this.go('climb'); sfx.rumble(); this.dig(this.x);
        } else if (a === 'flood') {
            this.dir = side; this.x = side > 0 ? 210 : SW - 210;
            this.go('flood'); sfx.rumble(); this.dig(this.x);
        } else if (a === 'cruise') {
            this.dir = side; this.x = side > 0 ? -TOP - 120 : SW + TOP + 120; this.pitch = Math.PI / 2 - 0.06; this.y = 34;
            this.go('cruise'); sfx.bossWarn(); this.hooks.banner('HERE HE COMES! JUMP ON HIS BACK!');
        } else {
            this.dir = side; this.x = side > 0 ? 180 : SW - 180;
            this.go('gulp'); sfx.rumble(); this.dig(this.x);
            // two things to knock into his mouth
            for (let i = 0; i < 2; i++) { const o = new Obstacle('drone', 1); o.x = side > 0 ? SW + 40 + i * 260 : -o.w - 40 - i * 260; o.movingRight = side < 0; o.speedMult = 0.45; G.obstacles.push(o); }
        }
    }
    boil() { this.spot = this.heroX; this.y = UNDER; this.go('boil'); sfx.rumble(); }
    prowl() { this.y = UNDER; this.pitch = 0; this.x = Math.max(-60, Math.min(G.SCREEN_WIDTH + 60, this.x)); this.dir = this.heroX > this.x ? 1 : -1; this.go('prowl'); }

    update(frameTime) {
        const dt = G.dt, ds = frameTime / 1000, SW = G.SCREEN_WIDTH, c = G.corg, st = this.state;
        this.t += frameTime;
        if (this.invuln > 0) this.invuln -= frameTime;
        if (this.flash > 0) this.flash -= ds;
        const t = this.t, fighting = G.gameState === 'PLAY' && !this.dead, hx = this.heroX;
        if (st === 'intro') this.intro(dt);
        else if (!fighting && (st === 'prowl' || st === 'boil')) {           // game over: round and round he goes
            this.mark.visible = false; this.swim(5 * dt);
            if (this.x > SW + 300) this.dir = -1; else if (this.x < -300) this.dir = 1;
        } else if (st === 'prowl') {
            // his crown comes along the road like a fin, and goes under when it's close
            const d = hx - this.x;
            if (!this.did) this.swim(Math.min(10, 5 + t / 300) * this.fast * dt);
            else this.y = mix(this.y, UNDER, 0.12 * dt);
            if (!this.did && t > 650 && (Math.abs(d) < 270 || Math.sign(d) !== this.dir || t > 3000)) { this.did = true; this.t = 0; }
            else if (this.did && t > (this.phase === 1 ? 650 : 400)) this.nextAttack();
        } else if (st === 'boil') {
            const lead = 920 / this.fast;
            if (t < lead - 355) this.spot += Math.max(-9, Math.min(9, hx - this.spot)) * dt;
            this.spot = Math.max(120, Math.min(SW - 120, this.spot));
            this.ring(this.spot);
            if (Math.random() < 0.8) spawnParticles(this.spot + (Math.random() - 0.5) * 150, FLOOR - 8, this.dust, 2);
            if (t > lead) {
                this.mark.visible = false; this.x = this.spot; this.y = -TOP + 40; this.vy = 29.5; this.dir = hx > this.x ? 1 : -1;
                this.go('burst'); sfx.boom(); G.shake(10); this.dig(this.x, 44);
            }
        } else if (st === 'burst') {
            const top = this.vy > 0;
            this.vy -= 0.72 * dt; this.y += this.vy * dt; this.pitch = Math.sin(t / 260) * 0.12;
            if (top && this.vy <= 0) sfx.snap();
            if (this.vy < 0 && this.y < -90 && !this.did) { this.did = true; G.shake(8); if (this.wet) sfx.splash(); else sfx.thwack(); this.dig(this.x, 30); }
            if (this.y < UNDER) { if (this.again-- > 0) this.boil(); else this.prowl(); }
        } else if (st === 'climb') {
            // up out of the road, leans back, and picks his spot
            const lead = 1530 / this.fast, k = ease(t / 560);
            this.y = mix(UNDER, 0, k);
            if (t < lead - 260) this.spot += Math.max(-9, Math.min(9, Math.max(160, Math.min(SW - 160, hx)) - this.spot)) * dt;
            // (not so close that he'd fold up)
            if ((this.spot - this.x) * this.dir < 430) this.spot = this.x + this.dir * 430;
            this.pitch = -0.3 * ease((t - lead + 620) / 420);
            if (t > 420) { this.ring(this.spot); if (!this.did) { this.did = true; sfx.bossRoar(); } }
            if (t > lead) { this.mark.visible = false; this.from = { x: this.x, y: 0, pitch: this.pitch }; this.go('dive'); sfx.lunge(); }
        } else if (st === 'dive') {
            const k = Math.min(1, t / (430 / this.fast ** 0.5)), f = this.from, tx = this.spot - this.dir * Math.sin(STUCK) * HEAD, ty = -58 - Math.cos(STUCK) * HEAD;
            this.x = mix(f.x, tx, k); this.y = mix(f.y, ty, k) + Math.sin(k * Math.PI) * 120; this.pitch = mix(f.pitch, STUCK, k ** 1.4);
            if (k >= 1) {
                G.shake(13); sfx.snap(); sfx.boom(); this.dig(this.spot, 40);
                if (this.bit) { this.bit = false; this.pullOut(); }              // he got what he came for
                else {
                    this.stomps = 2; this.go('stuck'); spawnWord('STUCK!', this.spot, FLOOR - 400, 'boss');
                    if (!this.told) { this.told = true; this.hooks.banner('HE\'S STUCK! STOMP HIM!'); }
                }
            }
        } else if (st === 'stuck') {
            this.pitch = STUCK + Math.sin(t / 70) * 0.035;              // tugging at it
            if (Math.random() < 0.25) spawnParticles(this.spot, FLOOR - 10, this.dust, 1);
            if (t > this.stuckFor) this.pullOut();
        } else if (st === 'out') {
            // gets his head out, and lets himself down
            const f = this.from, k = ease(t / 420);
            this.pitch = mix(f.pitch, 0.1, k); this.y = t < 420 ? mix(f.y, -20, k) : mix(-20, UNDER, ((t - 420) / 420) ** 2);
            if (t > 420 && !this.did) { this.did = true; this.dig(this.x, 26); }
            if (t > 840) this.prowl();
        } else if (st === 'flood') {
            const slam = 1450;
            this.y = t < slam + 900 ? mix(UNDER, 0, ease(t / 520)) : mix(0, UNDER, ((t - slam - 900) / 500) ** 2);
            if (t > slam && !this.did) {
                this.did = true; G.shake(15); sfx.boom(); sfx.splash();
                const fx = this.at(0, 120).x; spawnParticles(fx, FLOOR - 20, WET, 60);
                this.wave = { x: fx, v: this.dir * 8.6, h: 165 };
                this.waterT = this.phase === 3 ? 17000 : 21000;
            }
            if (t > slam + 1400 && !this.wave) this.prowl();
        } else if (st === 'cruise') {
            this.x += this.dir * this.cruising * dt; this.y = 34 + Math.sin(t / 260) * 8;
            const b = Math.floor(t / 620); if (b !== this.beat) { this.beat = b; const m = this.at(HEAD); if (m.x > 0 && m.x < SW) sfx.snap(); }
            if (Math.random() < 0.8) spawnParticles(this.at(HEAD + 40).x, FLOOR - 40, WET, 2);
            if (this.dir > 0 ? this.x > SW + 160 : this.x < -160) this.prowl();
        } else if (st === 'gulp') {
            const end = 4600;
            this.y = t < end ? mix(UNDER, 0, ease(t / 520)) : mix(0, UNDER, ((t - end) / 500) ** 2);
            this.pitch = 0.34 * ease((t - 700) / 400) * (1 - ease((t - end + 300) / 300));
            if (t > 900 && !this.did) { this.did = true; sfx.gulp(); this.hooks.banner('HE\'S BREATHING IN! RUN!'); }
            if (t > 1000 && t < end - 300) this.gulp(fighting, c, dt);
            if (t > end + 500) this.prowl();
        } else if (st === 'choke') {
            const f = this.from, k = ease(t / 380);          // flat on his face
            this.pitch = mix(f.pitch, Math.PI / 2, k); this.y = mix(f.y, 62, k) + Math.sin(t / 45) * 3 * k;
            if (t > this.stuckFor + 400) this.pullOut();
        } else if (st === 'dying') {
            const f = this.from, k = ease(t / 900);
            this.pitch = mix(f.pitch, Math.PI / 2, k); this.x = mix(f.x, Math.max(330, Math.min(SW - 330, f.x)), k);
            this.y = mix(f.y, 58, k) - (t > 3300 ? (t - 3300) * 0.13 : 0);
            if (t > 850 && !this.did) { this.did = true; G.shake(16); sfx.boom(); spawnParticles(this.at(HEAD).x, FLOOR, SAND, 50); spawnParticles(this.x, FLOOR, SAND, 40); }
            if (t > 1900 && !this.said) { this.said = true; spawnWord('Aw, snap.', this.at(HEAD).x, FLOOR - 330, 'boss'); }
            if (t > 3300 && Math.random() < 0.7) spawnParticles(this.at(Math.random() * TOP).x, FLOOR - 6, SAND, 2);
            if (t > 4700 && !this.reported) { this.reported = true; this.hooks.onDefeated(); }
        }
        this.updateWater(frameTime, dt, fighting);
        if (!fighting || st === 'intro') { G.surfaceAt = null; return; }
        this.collide(c, dt);
        this.droneT -= frameTime;
        if (this.droneT <= 0) { this.droneT = 5600; this.launchDrone(); }
        this.boneT -= frameTime;
        if (this.boneT <= 0) { this.boneT = 17000; this.hooks.spawnBone(); }
        this.hintT -= frameTime;
        if (this.hintT <= 0) { this.hintT = 25000; this.hooks.banner('DODGE HIS DIVE, THEN STOMP HIM WHILE HE\'S STUCK!'); }
    }
    get cruising() { return 8 * this.fast ** 0.5; }
    swim(d) {
        this.x += this.dir * d; this.y = mix(this.y, FIN, Math.min(1, 0.09 * G.dt));
        if (Math.random() < 0.6) spawnParticles(this.x - this.dir * 30, FLOOR - 6, this.dust, 1);
    }
    ring(x) { this.mark.visible = true; this.mark.position.set(wx(x), GROUND_Y + 5 + this.river.level * 40, 30); this.mark.scale.setScalar(120 + Math.sin(this.t / 50) * 9); }
    // his crown comes along the road like a fin; then up he climbs and has a good roar
    intro(dt) {
        const home = G.SCREEN_WIDTH - 330;
        if (!this.roared) {
            this.swim(6.2 * dt);
            if (this.x < home) { this.roared = true; this.t = 0; sfx.boom(); G.shake(8); this.dig(this.x, 44); }
            return;
        }
        if (this.gone) { this.y = mix(0, UNDER, (this.t / 500) ** 2); if (this.t > 500) this.prowl(); return; }
        this.y = mix(FIN, 0, ease(this.t / 520));
        if (this.t > 650 && !this.did) { this.did = true; sfx.bossRoar(); G.shake(14); }
        if (G.gameState === 'PLAY' && this.t > 2900) { this.gone = true; this.t = 0; this.dig(this.x, 24); this.hooks.banner('DODGE HIS DIVE, THEN STOMP HIM!'); }
    }
    // everything goes toward his mouth
    gulp(fighting, c, dt) {
        const m = this.at(HEAD, MOUTH), mx = m.x, my = FLOOR - m.y;
        if (this.puffs.length < 26) for (let i = 0; i < 2; i++) {
            const p = new THREE.Mesh(GEO.sphereLo, PUFF), a = (Math.random() - 0.5) * 1.3, r = 420 + Math.random() * 600;
            p.position.set(wx(mx + this.dir * Math.cos(a) * r), Math.max(GROUND_Y + 10, GROUND_Y + m.y + Math.sin(a) * r * 0.7), 40);
            p.scale.set(26 + Math.random() * 26, 4, 4); G.actors.add(p); this.puffs.push(p);
        }
        if (fighting && !c.ghosting && (c.x + c.w / 2 - mx) * this.dir > 0) {
            const v = -this.dir * 4.5 * dt;
            c.x += v; if (c.drawnX != null) c.drawnX += v;
        }
        for (const o of G.obstacles) {
            if (o.type !== 'drone' || o.markedForDeletion) continue;
            const dx = mx - o.x - o.w / 2, dy = my - o.y - o.h / 2, d = Math.hypot(dx, dy) || 1, v = (o.isFalling ? 15 : 3) * dt;
            if (dx * this.dir > 60) continue;
            o.x += dx / d * v; o.y += dy / d * v; if (o.isFalling) o.fallVy = Math.min(o.fallVy || 0, 1);
            if (d > 100) continue;
            o.markedForDeletion = true; sfx.snap();
            if (o.isFalling) {                      // that one went down the wrong way
                spawnWord('HURK!', mx, my - 190, 'boss');
                this.from = { x: this.x, y: this.y, pitch: this.pitch }; this.stomps = 3; this.go('choke'); this.damage(1, mx, my);
                if (this.state === 'choke') this.stomps = 2;
            } else spawnWord('Gulp.', mx, my - 190, 'boss');
            return;
        }
    }
    updateWater(frameTime, dt, fighting) {
        const r = this.river, c = G.corg;
        if (this.waterT > 0) this.waterT -= frameTime;
        r.level += Math.max(-0.006, Math.min(0.02, (this.waterT > 0 ? 1 : 0) - r.level)) * dt;
        const w = this.wave;
        if (w) {
            w.x += w.v * dt;
            if (Math.random() < 0.8) spawnParticles(w.x + Math.sign(w.v) * 30, FLOOR - 135, WET, 2);
            if (fighting && Math.abs(c.x + c.w / 2 - w.x) < 62 && c.y + c.h > FLOOR - 104 && this.canHurt()) { this.hooks.hurt(-9); c.knockVx = Math.sign(w.v) * 12; }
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
    // round places on him, for bumping into: y down the screen
    balls() {
        if (this.state === 'prowl' || this.state === 'boil') return [];
        return BALLS.map(([h, r, f]) => { const p = this.at(h, f); return { h, r, x: p.x, y: FLOOR - p.y, low: p.y < -r * 0.5 }; }).filter(b => !b.low);
    }
    collide(c, dt) {
        const st = this.state, cx = c.x + c.w / 2, cy = c.y + c.h / 2, feet = c.y + c.h, balls = this.balls();
        G.surfaceAt = null;
        if (!balls.length) return;
        const touch = (b, x, y, w, h) => { const dx = Math.max(x - b.x, 0, b.x - x - w), dy = Math.max(y - b.y, 0, b.y - y - h); return dx * dx + dy * dy < b.r * b.r; };
        // something brought down on him
        for (const o of G.obstacles) {
            if (o.type !== 'drone' || !o.isFalling || o.markedForDeletion || st === 'gulp' || !balls.some(b => touch(b, o.x, o.y, o.w, o.h))) continue;
            o.markedForDeletion = true; sfx.boom(); spawnParticles(o.x + o.w / 2, o.y + o.h / 2, ['#8D4645', '#DA6A5C', '#F7E3A9'], 40);
            if (this.helpless) this.stomps++;                       // (doesn't use one up)
            if (this.damage(1, o.x + o.w / 2, o.y + o.h)) spawnWord('BONK!', o.x + o.w / 2, o.y - 60, 'boss');
            return;
        }
        // standing on his back as he swims by
        if (st === 'cruise') {
            const back = (x) => { const s = (x - this.x) * this.dir; return s > -30 && s < 330 ? FLOOR - this.y - 74 : null; };
            G.surfaceAt = (x) => G.keys.down ? null : back(x);
            const by = back(cx);
            if (by != null && c.onTruck && Math.abs(feet - by) < 14) {
                const v = this.dir * this.cruising * dt;
                c.x = Math.max(0, Math.min(G.SCREEN_WIDTH - c.w, c.x + v)); if (c.drawnX != null) c.drawnX += v;
                this.lastX = c.x; return;
            }
        }
        if (c.ghosting) return;
        const cr = c.getRect(), hits = balls.filter(b => touch(b, cr.x, cr.y, cr.w, cr.h));
        if (!hits.length) return;
        const hit = hits[hits.length - 1], side = Math.sign(cx - hit.x) || 1;
        const above = c.velocity > 0 && !c.isDashing && cy < hit.y - hit.r * 0.2;
        if (this.helpless) {
            if (c.hero === 'hercules' && c.isDashing) { if (this.damage(1, cx, cy)) { sfx.bite(); c.isDashing = false; c.knockVx = side * 9; c.velocity = -7; } }
            else if (above) {
                if (this.damage(1, cx, feet)) { c.velocity = -14; G.invulnTimer = Math.max(G.invulnTimer, 700); sfx.sploot(); } else { c.velocity = -11; sfx.jump(); }
                c.airJumps = 1; c.ridingDrone = null;
            }
            return;                                                 // (otherwise you can walk right by him)
        }
        const bites = st === 'burst' ? this.vy > -8 : st === 'dive' || (st === 'gulp' && this.did && hit.h === HEAD) || (st === 'cruise' && hit.h === HEAD);
        if (bites) {
            if (!this.canHurt()) return;
            this.hooks.hurt(-10); c.ridingDrone = null; sfx.snap();
            spawnWord('CHOMP!', cx, c.y - 50, 'boss');
            c.knockVx = st === 'gulp' ? this.dir * 24 : side * 11;
            if (st === 'dive') this.bit = true;
            return;
        }
        if (st === 'cruise') return;
        // the rest of the time he only shoves
        if (above || (c.isDashing && c.hero === 'hercules')) { c.isDashing = false; c.velocity = -10; c.knockVx = side * 10; c.airJumps = 1; c.ridingDrone = null; sfx.thwack(); if (!(this.nopeT > performance.now())) { this.nopeT = performance.now() + 500; spawnWord('Nope!', cx, c.y - 60, 'boss'); } }
        else if (!c.isDashing) c.knockVx = side * 7;
    }
    draw(dtSec) {
        const m = this.model, st = this.state, t = this.t;
        this.yaw += ((this.dir > 0 ? -0.3 : -Math.PI + 0.3) - this.yaw) * (this.y < UNDER + 30 ? 1 : Math.min(1, dtSec * 9));
        // lying down (or upside down) he's seen square from the side
        const flat = Math.min(1, Math.abs(this.pitch) / 1.2), yaw = this.dir > 0 ? this.yaw * (1 - flat) : -Math.PI + (this.yaw + Math.PI) * (1 - flat);
        this.tip.position.set(wx(this.x), GROUND_Y + this.y, -30);
        this.tip.rotation.z = -this.pitch * this.dir;
        m.rotation.y = yaw;
        const [pose, rate] = st === 'prowl' || st === 'boil' ? ['idle', 1]
            : st === 'burst' ? ['swim', 2.2] : st === 'dive' ? ['swim', 1.6] : st === 'cruise' ? ['swim', 1.3]
            : st === 'stuck' ? ['swim', 3] : st === 'choke' ? ['swim', 1.1]
            : st === 'flood' ? (t > 300 ? ['slam', 1.17] : ['idle', 1])
            : (st === 'climb' && t > 300) || (st === 'intro' && this.roared && t > 450 && !this.gone) ? ['roar', 1.15]
            : ['idle', st === 'dying' ? 0.2 : 1];
        m.userData.look = st === 'burst' || st === 'dive' || st === 'cruise' ? 1.1 : st === 'dying' || st === 'choke' ? 0.7 : 0;
        m.userData.stepped = overGround(this, wx(this.x)) * this.dir;
        m.userData.update(dtSec, pose, rate, st + (st === 'boil' ? this.again : ''));
        m.visible = !(this.flash > 0 && Math.floor(this.flash * 20) % 2);
        this.river.draw(this.wave);
        // the heap of sand where he comes through
        const out = this.up && st !== 'cruise' && st !== 'prowl' && st !== 'dying' && st !== 'choke';
        this.heapK += ((out ? 1 : 0) - this.heapK) * Math.min(1, dtSec * 6);
        this.heap.visible = this.heapK > 0.03;
        this.heap.position.set(wx(this.heapX), GROUND_Y - 6, 0); this.heap.scale.set(1, this.heapK, 1);
        const h = this.at(HEAD, MOUTH), hx = wx(h.x), hy = GROUND_Y + h.y;
        this.puffs = this.puffs.filter(p => {
            const dx = hx - p.position.x, dy = hy - p.position.y, d = Math.hypot(dx, dy) || 1, v = 900 * dtSec;
            if (d < 60 || st !== 'gulp') { G.actors.remove(p); return false; }
            p.position.x += dx / d * v; p.position.y += dy / d * v; p.rotation.z = Math.atan2(dy, dx);
            return true;
        });
        const dizzy = this.helpless || (st === 'dying' && t < 3300);
        this.stars.visible = dizzy;
        if (dizzy) {
            const a = performance.now() / 260, p = this.at(st === 'stuck' ? 90 : HEAD);
            for (const s of this.stars.children) if (s.userData.a != null) { s.position.set(Math.cos(a + s.userData.a) * 105, Math.sin(a * 1.7 + s.userData.a) * 8, Math.sin(a + s.userData.a) * 50); s.rotation.y = a; }
            this.stars.position.set(wx(p.x), GROUND_Y + p.y + 150, 0);
        }
    }
    remove() {
        G.surfaceAt = null;
        for (const p of this.puffs) G.actors.remove(p);
        this.river.remove();
        for (const o of [this.tip, this.stars, this.heap]) { G.actors.remove(o); disposeModel(o); }
        G.actors.remove(this.mark); this.mark.geometry.dispose(); this.mark.material.dispose();
    }
}
const PUFF = noOutline(new THREE.MeshBasicMaterial({ color: 0xFFF6E0, transparent: true, opacity: 0.75 }));
PUFF.userData.cached = true;
