// THE MUMMY LIZARDS (levels 15 and 17).
// One shuffles in from the right with the rest of the post. When he's near enough he stops and
// spins round (that's the warning), shoots a bandage out at whoever else is about, reels them
// in over his head and flings them at the hero. With nobody in reach the bandage goes for the
// hero instead. Whoever has been flung can be knocked out of the air like anything else.
import * as THREE from 'three';
import { G, wx, wy } from './state.js';
import { SCREEN_HEIGHT, GRAVITY } from './config.js';
import { buildWalker, LIZARD_SKINS } from './models.js';
import { disposeModel, toon, noOutline, GEO } from './toon.js';
import { sfx } from './sfx.js';
import { spawnParticles, makeShadow, placeShadow, overGround } from './fx.js';
import { spawnWord } from './entities.js';

const LINEN = 0xF3EBD6, LINEN_DK = 0x8D4645, SCRAPS = ['#F3EBD6', '#E6D8B4', '#CDB98E', '#FFFFFF'];
const SPIN = 850, CAST = 430, REEL = 420, FLING = 420;       // ms: the warning, the arm going out, hauling in, the throw
const REACH = 640, LASH = 560;       // how far his bandages go, for somebody else and for the hero
const FLING_G = 0.22;
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ------------------------------------------------------------------ a strip of bandage between two places
const SEGS = 18;
class Bandage {
    constructor() {
        this.group = new THREE.Group();
        // a dark one a little wider behind the linen, for an outline
        this.strips = [[13, LINEN_DK, 0], [9, LINEN, 1.5]].map(([half, color, z]) => {
            const geo = new THREE.BufferGeometry(), ix = [];
            geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((SEGS + 1) * 6), 3));
            for (let i = 0; i < SEGS; i++) { const a = i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); }
            geo.setIndex(ix);
            const m = new THREE.Mesh(geo, noOutline(new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })));
            m.frustumCulled = false;
            this.group.add(m);
            return { m, half, z };
        });
        G.actors.add(this.group);
        this.hide();
    }
    hide() { this.group.visible = false; }
    // from (x0, y0) to (x1, y1) in the play field, rippling by `wave` px
    show(x0, y0, x1, y1, wave, t) {
        this.group.visible = true;
        const ax = wx(x0), ay = wy(y0), bx = wx(x1), by = wy(y1), len = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / len, ny = (bx - ax) / len;
        for (const { m, half, z } of this.strips) {
            const p = m.geometry.attributes.position;
            for (let i = 0; i <= SEGS; i++) {
                const k = i / SEGS, off = Math.sin(k * 11 - t * 14) * wave * Math.sin(k * Math.PI), tw = half * (0.75 + 0.25 * Math.cos(k * 15 - t * 9));
                const x = ax + (bx - ax) * k + nx * off, y = ay + (by - ay) * k + ny * off;
                p.setXYZ(i * 2, x + nx * tw, y + ny * tw, 62 + z); p.setXYZ(i * 2 + 1, x - nx * tw, y - ny * tw, 62 + z);
            }
            p.needsUpdate = true;
        }
    }
    dispose() { G.actors.remove(this.group); for (const { m } of this.strips) { m.geometry.dispose(); m.material.dispose(); } }
}
// a few turns of linen round somebody
function wrapUp(o) {
    const g = new THREE.Group(), r = Math.min(o.w, o.h) * 0.5, mat = toon(LINEN);
    for (let i = 0; i < 4; i++) {
        const t = new THREE.Mesh(GEO.cyl, mat);
        t.scale.set(r * (0.92 + (i % 2) * 0.1), 9, r * 0.9);
        t.position.y = (i - 1.5) * r * 0.36; t.rotation.z = (i % 2 ? 1 : -1) * 0.22;
        g.add(t);
    }
    if (o.type !== 'drone') g.scale.z = 1 / (o.pivot.scale.z || 1);
    o.pivot.add(g);
}

export class Mummy {
    constructor(kind, opts) {
        opts = opts || {};
        this.type = 'mailman'; this.isMummy = true;
        this.kind = kind == null ? Math.floor(Math.random() * 2) : kind;
        this.look = { v: this.kind, look: 'mummy' + this.kind };
        const round = this.kind === 1;
        this.w = 104 * G.MAILMAN_SCALE; this.h = 156 * G.MAILMAN_SCALE;
        this.x = opts.x != null ? opts.x : G.SCREEN_WIDTH + 20;
        this.y = this.groundY = SCREEN_HEIGHT - (this.h + 10);
        this.top = round ? 0.24 : 0.02;           // the round one is a good deal shorter
        this.speedMult = 1; this.movingRight = false;
        this.markedForDeletion = false; this.currentWobble = 0;
        this.state = 'walk'; this.t = 0; this.wait = 500 + Math.random() * 900;
        this.face = -1; this.yaw = -Math.PI + 0.3; this.spin = 0;
        this.throws = 2; this.time = Math.random() * 9;
        this.pivot = new THREE.Group();
        this.inner = buildWalker(this.kind, Math.floor(Math.random() * LIZARD_SKINS.length), 'mummy');
        this.inner.scale.setScalar(this.h / 187);
        this.inner.position.y = -this.h / 2 + 20;
        this.pivot.add(this.inner);
        this.pivot.scale.z = 0.5;
        this.track = 44;
        G.actors.add(this.pivot);
        this.shadow = makeShadow();
        this.bandage = new Bandage();
    }
    get cx() { return this.x + this.w / 2; }
    // where the bandage comes from: his outstretched hand
    get hand() { return [this.cx + this.face * this.w * 0.42, this.y + this.h * (0.3 + this.top * 0.6)]; }
    go(s) { this.state = s; this.t = 0; }
    act(clip, ms) { this.inner.userData.act = clip ? { clip, rate: 1000 / ms } : null; }
    // who's near enough to grab: fliers first, then anyone on foot
    prey() {
        let best = null, bs = Infinity;
        const [hx, hy] = this.hand;
        for (const o of G.obstacles) {
            if (o === this || o.markedForDeletion || o.isFalling || o.isGuidedDescending || o.isMummy || o.isLizard || o.isCat || o.isSnake || o.rides || o.wrapped || o.fly) continue;
            if (o.type !== 'drone' && o.type !== 'mailman' || o.passenger || o.cat || o.step || (G.corg && G.corg.ridingDrone === o)) continue;
            const x = o.x + o.w / 2, y = o.y + o.h / 2, d = Math.hypot(x - hx, y - hy);
            if (d > REACH || x < 60 || x > G.SCREEN_WIDTH - 40) continue;
            const s = d + (o.type === 'drone' ? 0 : 260);
            if (s < bs) { bs = s; best = o; }
        }
        return best;
    }
    // the victim stops doing anything of its own and goes where the bandage takes it
    wrap(o) {
        this.held = o; o.wrapped = this;
        o.update = () => {};
        o.speedMult = o.type === 'drone' ? 1 : 0.001;
        this.from = [o.x + o.w / 2, o.y + o.h / 2 + (o.currentWobble || 0)];
        wrapUp(o);
        spawnParticles(this.from[0], this.from[1], SCRAPS, 12);
        sfx.thwack();
    }
    drop() {
        const o = this.held;
        this.held = null;
        if (o && !o.markedForDeletion) fling(o, 0, -3);
    }
    update(obs, frameTime) {
        const dt = G.dt, c = G.corg, playing = G.gameState === 'PLAY' && c;
        this.t += frameTime; this.time += frameTime / 1000;
        if (this.fly) return;               // hopping over a hole (game.js moves him)
        const S = G.scroll;
        if (this.state === 'walk') {
            this.x -= (S + 1.15) * dt;
            this.face = -1;
            if (playing && this.t > this.wait && this.throws > 0 && this.cx < G.SCREEN_WIDTH - 110 && this.cx > 250 && Math.abs(c.x + c.w / 2 - this.cx) > 190) {
                this.throws--; this.go('spin'); sfx.wraps();
            }
            return;
        }
        this.x -= S * dt;                   // standing still, the road takes him along
        if (c && this.state !== 'fling') this.face = c.x + c.w / 2 > this.cx ? 1 : -1;
        if (this.state === 'spin') {
            if (this.t < SPIN) return;
            this.target = playing ? this.prey() : null;
            if (this.target) { this.act('cast', 1100); this.go('cast'); }
            else if (playing) {             // nobody about: at the hero then, where they are now
                const [hx, hy] = this.hand, tx = c.x + c.w / 2 - hx, ty = c.y + c.h / 2 - hy, d = Math.hypot(tx, ty) || 1, k = Math.min(LASH, d + 90) / d;
                this.aim = [tx * k, ty * k];
                this.act('cast', 1100); this.go('lash');
            } else this.done();
            sfx.toss();
        } else if (this.state === 'cast') {
            const o = this.target;
            if (!o || o.markedForDeletion || o.isFalling || (c && c.ridingDrone === o)) { this.done(); return; }
            if (this.t > CAST) { this.wrap(o); this.go('reel'); }
        } else if (this.state === 'reel') {
            const o = this.held, k = Math.min(1, this.t / REEL), e = k * k * (3 - 2 * k);
            if (!o || o.markedForDeletion) { this.held = null; this.done(); return; }
            // up and over his head
            const tx = this.cx - this.face * 60, ty = this.y - 70 + this.h * this.top;
            o.x = this.from[0] + (tx - this.from[0]) * e - o.w / 2;
            o.y = this.from[1] + (ty - this.from[1]) * e - Math.sin(k * Math.PI) * 60 - o.h / 2;
            o.currentWobble = 0; o.rotation = (o.rotation || 0) + 0.12 * dt;
            if (k >= 1) { this.act('fling', 900); this.go('fling'); }
        } else if (this.state === 'fling') {
            const o = this.held;
            if (o) {
                if (o.markedForDeletion) { this.held = null; this.done(); return; }
                const k = Math.min(1, this.t / FLING), a = -Math.PI / 2 - this.face * (0.5 + 5.6 * k * k);      // once round, faster and faster
                o.x = this.cx + Math.cos(a) * 95 - o.w / 2;
                o.y = this.y + this.h * (0.1 + this.top) + Math.sin(a) * 95 - o.h / 2;
                o.rotation += 0.2 * dt;
                if (k >= 1) {
                    this.held = null;
                    if (playing) {
                        const ox = o.x + o.w / 2, oy = o.y + o.h / 2, tx = c.x + c.w / 2 - ox, ty = c.y + c.h / 2 - oy, T = Math.max(24, Math.abs(tx) / 17);
                        fling(o, tx / T, Math.max(-15, Math.min(12, (ty - 0.5 * FLING_G * T * T) / T)));
                    } else fling(o, 0, -3);
                    sfx.toss();
                    if (Math.random() < 0.5) spawnWord(pick(['Air mail!', 'Catch!', 'Wrapped to go!', 'Handle with care!']), this.x, this.y - 60 + this.h * this.top, 'boss');
                }
            } else if (this.t > FLING + 350) this.done();
        } else if (this.state === 'lash') {
            if (this.t > 900) this.done();
        }
    }
    done() { this.act(null); this.bandage.hide(); this.target = null; this.wait = 1300 + Math.random() * 900; this.go('walk'); }
    // how far out the lash is: there and back
    get lashK() { return this.state !== 'lash' ? 0 : this.t < CAST - 130 ? 0 : Math.max(0, Math.sin(Math.min(1, (this.t - CAST + 130) / 520) * Math.PI)); }
    get tip() { const k = this.lashK, [hx, hy] = this.hand; return [hx + this.aim[0] * k, hy + this.aim[1] * k]; }
    get cartRect() {
        if (this.lashK < 0.15) return null;
        const [x, y] = this.tip;
        return () => ({ x: x - 24, y: y - 22, w: 48, h: 44 });
    }
    kill() {
        if (this.markedForDeletion) return;
        this.drop();
        this.markedForDeletion = true;
        spawnParticles(this.cx, this.y + this.h / 2, [...SCRAPS, this.kind ? '#C9683F' : '#3F7D78'], 46);
        if (Math.random() < 0.4) spawnWord(pick(['UNWRAPPED!', 'Unravelled!', 'Mummy!']), this.x, this.y - 40, 'boss');
        sfx.rip();
    }
    draw(dtSec) {
        const m = this.cx, near = 1 - this.track / 1679;
        this.pivot.position.set(wx(m) * near, wy(this.y + this.h / 2) * near, this.track);
        this.pivot.rotation.z = this.fly ? -(this.pitch || 0) : 0;
        const want = this.face > 0 ? -0.3 : -Math.PI + 0.3;
        this.yaw += (want - this.yaw) * Math.min(1, dtSec * 10);
        // three times round, slowing down as he comes to face the hero
        const k = this.state === 'spin' ? Math.min(1, this.t / SPIN) : 0;
        this.inner.rotation.y = this.yaw + (k ? (1 - (1 - k) * (1 - k)) * Math.PI * 6 : 0);
        const over = overGround(this, this.pivot.position.x / near);
        this.inner.userData.stepped = -over;
        this.inner.userData.update(dtSec, 'walk');
        if (k && Math.random() < dtSec * 26) spawnParticles(m + (Math.random() - 0.5) * this.w, this.y + this.h * (0.2 + Math.random() * 0.5), SCRAPS, 1);
        // the bandage: out to whoever it is, or back with them
        const [hx, hy] = this.hand, o = this.held || this.target;
        if (this.state === 'cast' && o) {
            const f = Math.max(0, (this.t - 160) / (CAST - 160));
            if (f > 0) this.bandage.show(hx, hy, hx + (o.x + o.w / 2 - hx) * f, hy + (o.y + o.h / 2 - hy) * f, 16, this.time);
        } else if (this.held) this.bandage.show(hx, hy, o.x + o.w / 2, o.y + o.h / 2, this.state === 'reel' ? 8 : 3, this.time);
        else if (this.lashK > 0.02) { const [x, y] = this.tip; this.bandage.show(hx, hy, x, y, 12, this.time); }
        else this.bandage.hide();
        placeShadow(this.shadow, m, this.y + this.h, this.w);
    }
    getRect() { return { x: this.x + this.w * 0.3, y: this.y + this.h * (0.1 + this.top), w: this.w * 0.4, h: this.h * (0.85 - this.top) }; }
    remove() {
        if (this.held) { const o = this.held; this.held = null; if (!o.markedForDeletion) fling(o, 0, -3); }
        G.actors.remove(this.pivot); disposeModel(this.pivot); G.actors.remove(this.shadow); this.bandage.dispose();
    }
}
// Sends somebody flying. From here on they hurt whoever they hit, till they come down.
function fling(o, vx, vy) {
    o.flung = o.isFalling = o.harmful = true;          // (isFalling: it can't be landed on or ridden)
    o.movingRight = vx > 0;
    o.update = () => {
        vy += FLING_G * G.dt;
        o.x += vx * G.dt; o.y += vy * G.dt;
        o.rotation = (o.rotation || 0) + (vx < 0 ? -0.16 : 0.16) * G.dt;
        if (o.type !== 'drone') o.pivot.rotation.z = -o.rotation;
        if (o.y + o.h * 0.8 > SCREEN_HEIGHT - 26) o.kill();
        else if (o.x > G.SCREEN_WIDTH + 90 || o.x < -o.w - 90) o.markedForDeletion = true;
    };
    o.kill = () => {
        if (o.markedForDeletion) return;
        o.markedForDeletion = true;
        spawnParticles(o.x + o.w / 2, o.y + o.h / 2, [...SCRAPS, '#CF9579', '#8D4645'], 30);
        sfx.thwack();
    };
}
