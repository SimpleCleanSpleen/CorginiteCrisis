// LEVEL 6 BOSS: the Postmaster General's flying saucer. Played as Barky Bella.
//
// The saucer hovers too high to reach from the street. Small drones keep
// floating past: hop onto one, then jump off it and STOMP the saucer's roof
// (1 damage). When it slams down into the street (phase 2+) it's stunned for a
// moment, so you can jump straight onto it. Touching the saucer never hurts:
// get on top without stomping and the pilot pops the dome, grabs you and
// throws you back down; bump it from below and you just bonk off.
// The pilot, a lizard in a Postmaster's uniform, turns his shoulders, head and
// eyes to follow you. Attacks: packages (Bella's shouts knock them down):
//   box     - plain cardboard box, thrown straight at you
//   tube    - a long mailing tube, fast and spinning
//   heavy   - a wooden crate lobbed in an arc that smashes on the street
//   fragile - a FRAGILE box that shatters into shards when it lands
// Phase 1: boxes and tubes. Phase 2: + crates, fragile boxes, stamp slam.
// Phase 3: everything faster, and it drops lizards out of the hatch.
import * as THREE from 'three';
import { G, wx, wy } from './state.js';
import { SCREEN_HEIGHT, colliderect } from './config.js';
import { toon, noOutline, disposeModel, G as Grp, S, B, Cy, Tor, Decal, addOutlines, PAL } from './toon.js';
import { buildHuman } from './models.js';
import { meshy } from './meshy.js';
import { hasRig } from './rigged.js';
import { lizardLogoTex } from './textures.js';
import { sfx } from './sfx.js';
import { spawnParticles, makeShadow, placeShadow, groundBlast } from './fx.js';
import { Obstacle, Lizard, popBubbleAt } from './entities.js';

export const BOSS_NAME = 'THE POSTMASTER GENERAL';
const MAX_HP = 10;
const STREET_Y = SCREEN_HEIGHT - 30;   // where things land

// ------------------------------------------------------------------ textures
const texCache = {};
function canvasTex(key, w, h, draw) {
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return (texCache[key] = t);
}
const labelTex = () => canvasTex('label', 128, 96, (g, w, h) => {
    g.fillStyle = '#FFF8EA'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8D4645'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#3A2222';
    for (let i = 0; i < 4; i++) g.fillRect(14, 16 + i * 16, i === 0 ? 70 : 96 - i * 12, 7);
    for (let i = 0; i < 12; i++) g.fillRect(14 + i * 8, 80, i % 3 ? 3 : 5, 10); // barcode
});
const stampTex = (word, col) => canvasTex('stamp' + word, 256, 96, (g, w, h) => {
    g.strokeStyle = col; g.lineWidth = 9; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = col; g.font = 'bold 62px "Lilita One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(word, w / 2, h / 2 + 4);
});
const glassTex = () => canvasTex('glass', 96, 96, (g) => {
    g.strokeStyle = '#C9445A'; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(28, 14); g.lineTo(68, 14); g.quadraticCurveTo(68, 52, 48, 54); g.quadraticCurveTo(28, 52, 28, 14); g.stroke();
    g.beginPath(); g.moveTo(48, 54); g.lineTo(48, 80); g.moveTo(32, 82); g.lineTo(64, 82); g.stroke();
});

// ------------------------------------------------------------------ packages
const PKG = {
    box: { w: 58, h: 48, speed: 7.2 },
    tube: { w: 86, h: 26, speed: 10.5 },
    heavy: { w: 70, h: 62, speed: 0 },
    fragile: { w: 54, h: 54, speed: 6.2 },
    shard: { w: 22, h: 22, speed: 0 },
};
export function buildPackage(kind) {
    const root = new THREE.Group();
    const g = Grp(root);
    const tape = 0xE8D8A8;
    if (kind === 'box') {
        B(g, 0xC9A06A, 58, 46, 46, 0, 0, 0);
        B(g, tape, 59, 46.5, 10, 0, 0, 0);
        B(g, tape, 10, 46.5, 47, 0, 0, 0);
        Decal(g, labelTex(), 22, 17, 15, -8, 23.6);
    } else if (kind === 'tube') {
        const c = Cy(g, 0xE0C090, 12, 12, 84, 0, 0, 0, 16); c.rotation.z = Math.PI / 2;
        for (const x of [-42, 42]) { const e = Cy(g, PAL.droneRed, 13.5, 13.5, 8, x, 0, 0, 16); e.rotation.z = Math.PI / 2; }
        const b = Cy(g, 0xFFF8EA, 12.4, 12.4, 22, 0, 0, 0, 16); b.rotation.z = Math.PI / 2;
    } else if (kind === 'heavy') {
        B(g, 0xA8744A, 68, 60, 56, 0, 0, 0);
        for (const y of [-26, 26]) B(g, 0x7E5233, 70, 8, 58, 0, y, 0);
        for (const x of [-30, 30]) B(g, 0x7E5233, 8, 60, 58, x, 0, 0);
        const d = B(g, 0x7E5233, 80, 7, 57, 0, 0, 0); d.rotation.z = 0.72;
        Decal(g, stampTex('HEAVY', '#5E2C2C'), 52, 20, 0, 12, 28.6);
    } else if (kind === 'fragile') {
        B(g, 0xD9B27C, 52, 52, 52, 0, 0, 0);
        B(g, 0xC9445A, 53, 52.5, 9, 0, 0, 0);
        Decal(g, stampTex('FRAGILE', '#C9445A'), 46, 17, 0, 14, 26.6);
        Decal(g, glassTex(), 22, 22, 0, -11, 26.6);
    } else { // shard of a broken fragile box
        B(g, 0xD9B27C, 22, 18, 6, 0, 0, 0);
    }
    addOutlines(root);
    root.userData.spinner = g;
    return root;
}

// ------------------------------------------------------------------ the saucer
// Model units: the disc is ~480 wide; origin at the disc's middle.
// opts.wreck: no glass dome and no pilot (for the cutscene after the fight).
export function buildMothership(opts) {
    opts = opts || {};
    const root = new THREE.Group();
    const flashMats = [];
    const U = (c) => { const m = toon(c, { unique: true, emissive: 0xffffff, emissiveIntensity: 0 }); flashMats.push(m); return m; };
    const saucer = meshy('saucer');
    if (saucer) { dressSaucer(root, saucer, flashMats, opts); return root; }
    const hullM = U(PAL.droneCream), redM = U(PAL.droneRed), tealM = U(PAL.postTeal), darkM = U(0x3A2A2A), deckM = U(0xE9D49A);
    // main disc, red rim band, upper deck, teal belly, emitter underneath
    S(root, hullM, 240, 44, 240, 0, 0, 0);
    const rim = Tor(root, redM, 230, 11, 0, 0, 0); rim.rotation.x = Math.PI / 2;
    S(root, deckM, 150, 34, 150, 0, 22, 0);
    S(root, tealM, 168, 46, 168, 0, -24, 0);
    Cy(root, darkM, 56, 40, 16, 0, -66, 0, 24);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 6, 24),
        noOutline(new THREE.MeshBasicMaterial({ color: 0xF4FFB0, transparent: true, opacity: 0.85 })));
    beam.position.y = -75; beam.userData.noHull = true; root.add(beam);
    // the one Postal Lizard logo, on the front of the belly
    // (a patch of the belly's own ellipsoid, so the logo hugs the curve)
    const logoGeo = new THREE.SphereGeometry(1, 16, 10, Math.PI / 2 - 0.32, 0.64, 1.22, 0.92);
    const logo = new THREE.Mesh(logoGeo, noOutline(new THREE.MeshToonMaterial({ map: lizardLogoTex(), transparent: true, alphaTest: 0.05, polygonOffset: true, polygonOffsetFactor: -2 })));
    logo.scale.set(169.5, 47, 169.5); logo.position.y = -24; logo.userData.noHull = true;
    root.add(logo);
    // running lights around the rim
    const lights = [];
    for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2;
        const l = new THREE.Mesh(new THREE.SphereGeometry(7, 10, 8), noOutline(new THREE.MeshBasicMaterial({ color: 0xFFE9A0 })));
        l.position.set(Math.cos(a) * 236, 2, Math.sin(a) * 236);
        l.userData.noHull = true;
        root.add(l); lights.push(l);
    }
    // cockpit
    const ring = Tor(root, darkM, 96, 7, 0, 42, 0); ring.rotation.x = Math.PI / 2;
    const { pilot, dome } = opts.wreck ? { pilot: null, dome: null } : cockpit(root, 40, 94, 120);
    addOutlines(root);
    Object.assign(root.userData, { flashMats, lights, pilot, dome, beam });
    return root;
}
// the pilot, hips level with the deck (his legs are hidden in the hull), under his glass dome
function cockpit(root, y, r, h) {
    const pilot = buildHuman({
        model: hasRig('postmaster') ? 'postmaster' : null,
        skin: 0x6E9F5A, shirt: 0x2E3E5C, sleeve: 'long', tie: 0xEBD188, collar: 0xFFFFFF,
        pants: 0x2E3E5C, shoes: PAL.dark, hat: 'peaked', hatColor: 0x2E3E5C, hair: 0x3A2222, hairStyle: 'short',
    }, { pose: 'sit', lizard: { model: 'postmaster', skin: 0x6E9F5A, belly: 0xD9E3A0, eye: 0xF5D547, spike: 0x4E7A45 }, keepHat: true });
    pilot.position.y = y - 84;
    pilot.rotation.y = -Math.PI / 2;     // faces the camera
    root.add(pilot);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        noOutline(new THREE.MeshToonMaterial({ color: 0xBFE8F0, transparent: true, opacity: 0.28, depthWrite: false })));
    dome.scale.set(r, h, r); dome.position.y = y; dome.renderOrder = 2; dome.userData.noHull = true;
    root.add(dome);
    Object.assign(root.userData, { seat: y - 84, glass: h });
    return { pilot, dome };
}
// the Postal Lizard logo's cloth: a patch laid over the front of the saucer's belly
let bellyGeo = null;
function bellyPatch(hull) {
    if (bellyGeo) return bellyGeo;
    hull.updateMatrixWorld(true);
    const N = 10, geo = new THREE.PlaneGeometry(1, 1, N, N), p = geo.attributes.position, ray = new THREE.Raycaster(), at = new THREE.Vector3(), dir = new THREE.Vector3();
    const skin = [];
    hull.traverse(o => { if (o.isMesh && !o.userData.isHull) skin.push(o); });
    let r = 180;
    for (let i = 0; i < p.count; i++) {
        const a = p.getX(i) * 0.66, y = -44 + p.getY(i) * 42;
        dir.set(-Math.sin(a), 0, -Math.cos(a));
        ray.set(at.set(0, y, 0).addScaledVector(dir, -300), dir);
        const hit = ray.intersectObjects(skin, false)[0];
        if (hit) r = 300 - hit.distance;
        p.setXYZ(i, Math.sin(a) * (r + 5), y - 2, Math.cos(a) * (r + 5));
    }
    geo.computeVertexNormals();
    geo.userData.shared = true;
    return bellyGeo = geo;
}
// Meshy's saucer: its hull, with the moving parts put on
function dressSaucer(root, hull, flashMats, opts) {
    hull.position.y = -84;          // its middle is the row of lamps round the rim
    root.add(hull);
    hull.traverse(o => {
        if (!o.isMesh || o.userData.isHull) return;
        o.material.emissive.setHex(0xffffff); o.material.emissiveIntensity = 0;     // (every saucer shares it)
        flashMats.push(o.material);
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(40, 40, 6, 24),
        noOutline(new THREE.MeshBasicMaterial({ color: 0xF4FFB0, transparent: true, opacity: 0.85 })));
    beam.position.y = -84; beam.userData.noHull = true; root.add(beam);
    const logo = new THREE.Mesh(bellyPatch(hull), noOutline(new THREE.MeshToonMaterial({ map: lizardLogoTex(), transparent: true, alphaTest: 0.05 })));
    logo.userData.noHull = true;
    root.add(logo);
    const lights = [];
    for (let i = 0; i < 14; i++) {
        const a = i / 14 * Math.PI * 2, l = new THREE.Mesh(new THREE.SphereGeometry(9, 10, 8), noOutline(new THREE.MeshBasicMaterial({ color: 0xFFE9A0 })));
        l.position.set(Math.cos(a) * 236, 0, Math.sin(a) * 236);
        l.userData.noHull = true;
        root.add(l); lights.push(l);
    }
    const { pilot, dome } = opts.wreck ? { pilot: null, dome: null } : cockpit(root, 54, 84, 128);
    if (pilot) addOutlines(pilot);
    Object.assign(root.userData, { flashMats, lights, pilot, dome, beam });
}

// gameplay box: 460 x 220 px. The model's origin sits ORIGIN px below the box top.
const W = 460, H = 220, ORIGIN = 142, MODEL_SCALE = W / 480;

export class Boss {
    // hooks: { hurt(knock), onDefeated(), spawnBone(), hitStop(ms), banner(text) }
    constructor(hooks) {
        this.hooks = hooks;
        this.w = W; this.h = H;
        this.x = G.SCREEN_WIDTH / 2 - W / 2;
        this.y = -H - 60;              // starts above the screen and flies down
        this.hp = MAX_HP; this.maxHp = MAX_HP;
        this.t = 0; this.state = 'intro'; this.stateT = 0;
        this.invuln = 0; this.flash = 0; this.hissT = 0;
        this.shotT = 2600; this.droneT = 300; this.slamT = 7000; this.lizardT = 5000; this.boneT = 14000; this.hintT = 18000;
        this.shots = [];
        this.phase = 1;
        this.look = { turn: 0, pitch: 0 };
        this.model = buildMothership();
        this.model.scale.setScalar(MODEL_SCALE);
        G.actors.add(this.model);
        this.shadow = makeShadow();
        this.roared = false; this.dead = false;
        this.shotCount = 0;
        this.pendingHeavy = 0;
        this.grab = null; this.grabCool = 0; this.grabHints = 0;
    }
    // is the hero up above the saucer's disc? (no throwing packages up at her)
    heroAbove() { const c = G.corg; return c && c.y + c.h * 0.6 < this.y + 150; }
    cx() { return this.x + W / 2; }
    homeY() { return 118 + Math.sin(this.t * 1.3) * 16; }
    // the roof you can land on at a given x (dome in the middle, deck around it)
    roofY(px) {
        const d = Math.abs(px - this.cx());
        if (d < 88) return this.y + 22 + (d / 88) * (d / 88) * 70;
        if (d < W * 0.46) return this.y + 96;
        return null;
    }
    bodyRects() {
        return [
            { x: this.x + W * 0.03, y: this.y + 104, w: W * 0.94, h: 50 },     // disc
            { x: this.cx() - 80, y: this.y + 150, w: 160, h: 62 },           // belly
            { x: this.cx() - 70, y: this.y + 30, w: 140, h: 70 },            // dome
        ];
    }
    updatePhase() {
        const p = this.hp > 6 ? 1 : this.hp > 3 ? 2 : 3;
        if (p !== this.phase) {
            this.phase = p;
            sfx.bossRoar(); G.shake(14); this.hissT = 1.2;
            this.hooks.spawnBone();
            this.hooks.banner(p === 2 ? 'IT\'S GETTING ANGRY!' : 'FINAL PHASE!');
            if (p === 2) this.slamT = 2500;
        }
    }
    damage(n, px, py) {
        if (this.invuln > 0 || this.state === 'dying' || this.state === 'intro') return false;
        this.hp = Math.max(0, this.hp - n);
        this.invuln = 700; this.flash = 0.35; this.hissT = 0.7;
        this.hintT = 30000;
        sfx.bossHit(); G.shake(12); this.hooks.hitStop(110);
        spawnParticles(px != null ? px : this.cx(), py != null ? py : this.y + 90, ['#F7E3A9', '#C9645A', '#6E9F5A', '#FFFFFF'], 34);
        if (this.hp <= 0) { this.state = 'dying'; this.stateT = 0; sfx.bossRoar(); return true; }
        this.updatePhase();
        // a stomp while it's down in the street sends it back up
        if (this.state === 'stunned') { this.state = 'rise'; this.stateT = 0; }
        return true;
    }

    // ---------------------------------------------------------- attacks
    throwPackage(kind, ang, speed) {
        const P = PKG[kind];
        const m = buildPackage(kind);
        G.actors.add(m);
        const sx = this.cx(), sy = this.y + 190;
        const s = { kind, m, x: sx - P.w / 2, y: sy - P.h / 2, w: P.w, h: P.h, vx: 0, vy: 0, grav: 0, spin: 0, spinV: (Math.random() - 0.5) * 0.25 };
        const c = G.corg;
        if (kind === 'heavy') {
            // lob it so it comes down where the hero is standing
            const T = 70 + Math.random() * 20;
            s.grav = 0.32;
            s.vx = ((c.x + c.w / 2) - sx) / T;
            s.vy = ((STREET_Y - P.h) - (sy - P.h / 2) - 0.5 * s.grav * T * T) / T;
            s.spinV = 0.06 * Math.sign(s.vx || 1);
        } else {
            const sp = speed || P.speed * (this.phase === 3 ? 1.15 : 1);
            s.vx = Math.cos(ang) * sp; s.vy = Math.sin(ang) * sp;
            if (kind === 'tube') s.spinV = 0.35;
            if (kind === 'fragile') s.grav = 0.08;
        }
        this.shots.push(s);
    }
    aimAngle() {
        const c = G.corg;
        let a = Math.atan2((c.y + c.h / 2) - (this.y + 190), (c.x + c.w / 2) - this.cx());
        // packages only ever fly out and down, never up through the saucer
        if (a < 0) a = a > -Math.PI / 2 ? 0.25 : Math.PI - 0.25;
        return Math.max(0.25, Math.min(Math.PI - 0.25, a));
    }
    attack() {
        const ang = this.aimAngle();
        const n = this.shotCount++;
        const menu = this.phase === 1 ? ['box', 'box', 'tube'] : this.phase === 2 ? ['box', 'heavy', 'fragile', 'tube'] : ['box', 'heavy', 'fragile', 'tube', 'heavy'];
        const kind = menu[n % menu.length];
        if (kind === 'box') {
            const k = this.phase === 1 ? 2 : 3;
            for (let i = 0; i < k; i++) this.throwPackage('box', ang + (i - (k - 1) / 2) * 0.24);
        } else if (kind === 'heavy') {
            this.throwPackage('heavy');
            if (this.phase === 3) this.pendingHeavy = 450;   // a second crate right after
        } else this.throwPackage(kind, ang);
        sfx.bossShot();
    }
    // small drones drift past: they're the stepping stones up to the saucer
    launchDrone() {
        const live = G.obstacles.filter(o => o.type === 'drone' && !o.markedForDeletion && !o.isFalling).length;
        if (live >= 4) return;
        const lane = Math.random() < 0.65 ? 2 : 1;
        const d = new Obstacle('drone', lane, false, false, 'drone1' + 'abcde'[Math.floor(Math.random() * 5)]);
        d.speedMult = 0.55;
        if (Math.random() < 0.35) { d.movingRight = true; d.x = -d.w; }
        G.obstacles.push(d);
    }
    dropLizards() {
        const live = G.obstacles.filter(o => o.isLizard && !o.markedForDeletion).length;
        for (let i = 0; i < Math.min(2, 3 - live); i++) {
            const lz = new Lizard(false, this.cx() - 60 + i * 80);
            lz.y = this.y + 200; lz.state = 'air'; lz.vx = (i ? 2 : -2); lz.vy = -2; lz.entered = true;
            G.obstacles.push(lz);
        }
        sfx.hiss(); this.hissT = 0.8;
    }

    // ---------------------------------------------------------- update
    update(frameTime) {
        const dt = G.dt, ds = frameTime / 1000;
        this.t += ds; this.stateT += frameTime;
        if (this.invuln > 0) this.invuln -= frameTime;
        if (this.flash > 0) this.flash -= ds;
        if (this.hissT > 0) this.hissT -= ds;
        const SW = G.SCREEN_WIDTH, homeY = this.homeY();
        const speedK = this.phase === 3 ? 1.45 : this.phase === 2 ? 1.2 : 1;
        const fighting = G.gameState === 'PLAY' && this.state !== 'dying' && !this.dead;
        if (this.grabCool > 0) this.grabCool -= frameTime;
        if (this.pendingHeavy > 0) { this.pendingHeavy -= frameTime; if (this.pendingHeavy <= 0 && fighting) this.throwPackage('heavy'); }
        if (this.state === 'intro') {
            this.y += (homeY - this.y) * Math.min(1, ds * 1.6);
            if (!this.roared && this.y > -40) { this.roared = true; sfx.bossRoar(); G.shake(10); this.hissT = 1; }
            if (G.gameState === 'PLAY' && this.stateT > 1200) {
                this.state = 'patrol'; this.stateT = 0;
                this.hooks.banner('HOP ON A DRONE, THEN JUMP ON THE SAUCER!');
            }
        } else if (this.state === 'patrol') {
            this.patrolT = (this.patrolT || 0) + ds * 0.38 * speedK;
            const tx = SW / 2 + Math.sin(this.patrolT) * (SW / 2 - W / 2 - 30) - W / 2;
            this.x += (tx - this.x) * Math.min(1, ds * 2.5);
            this.y += (homeY - this.y) * Math.min(1, ds * 3);
            this.shotT -= frameTime * speedK;
            if (this.shotT <= 0) {
                if (this.heroAbove()) this.shotT = 400;   // wait until she's below again
                else { this.shotT = this.phase === 1 ? 2500 : this.phase === 2 ? 2200 : 1800; this.attack(); }
            }
            if (this.phase >= 2) {
                this.slamT -= frameTime;
                if (this.slamT <= 0) { this.slamT = this.phase === 2 ? 9500 : 7000; this.state = 'windup'; this.stateT = 0; sfx.bossWarn(); this.slamX = G.corg.x + G.corg.w / 2; }
            }
            if (this.phase === 3) {
                this.lizardT -= frameTime;
                if (this.lizardT <= 0) { this.lizardT = 8000; this.dropLizards(); }
            }
        } else if (this.state === 'grab') {
            // hover in place while the pilot deals with her (positions are set in draw)
            this.y += (homeY - this.y) * Math.min(1, ds * 3);
            const g = this.grab, c = G.corg;
            g.t += frameTime;
            G.invulnTimer = Math.max(G.invulnTimer, 300);
            if (g.t >= 1050 && !g.thrown) {
                g.thrown = true;
                c.held = false;
                c.knockVx = g.side * 13;
                c.velocity = 5;
                c.airJumps = 0;
                G.invulnTimer = 1100;
                sfx.lunge(); this.hissT = 0.6;
            }
            if (g.t >= 1500) { this.state = 'patrol'; this.stateT = 0; this.grab = null; this.grabCool = 1200; }
        } else if (this.state === 'windup') {
            // line up over the hero, rattle, then drop like a rubber stamp
            this.x += ((this.slamX - W / 2) - this.x) * Math.min(1, ds * 4);
            this.x = Math.max(20, Math.min(SW - W - 20, this.x));
            this.y += ((homeY - 40) - this.y) * Math.min(1, ds * 4);
            if (this.stateT % 300 < frameTime) sfx.bossWarn();
            if (this.stateT > 1100) { this.state = 'slam'; this.stateT = 0; }
        } else if (this.state === 'slam') {
            this.y += 22 * dt;
            const floor = STREET_Y - 212;
            const c = G.corg;
            if (fighting && G.invulnTimer <= 0 && this.bodyRects().some(r => colliderect(c.getRect(), r))) this.hooks.hurt(-10);
            if (this.y >= floor) {
                this.y = floor;
                this.state = 'stunned'; this.stateT = 0;
                groundBlast(this.cx(), G.obstacles);
                this.hissT = 0.6;
                // the shockwave rolls along the street: be in the air when it lands
                if (fighting && c.isGrounded() && Math.abs((c.x + c.w / 2) - this.cx()) < W * 0.9 && G.invulnTimer <= 0) this.hooks.hurt(-12);
            }
        } else if (this.state === 'stunned') {
            if (this.stateT > 2600) { this.state = 'rise'; this.stateT = 0; }
        } else if (this.state === 'rise') {
            this.y += (homeY - this.y) * Math.min(1, ds * 2.2);
            if (Math.abs(this.y - homeY) < 6) { this.state = 'patrol'; this.stateT = 0; }
        } else if (this.state === 'dying') {
            if (this.dead) {
                this.deadT = (this.deadT || 0) + frameTime;
                if (this.deadT > 1100 && !this.reported) { this.reported = true; this.hooks.onDefeated(); }
                this.updateShots(dt);
                return;
            }
            this.y += Math.min(9, this.stateT / 200) * dt;
            if (this.stateT % 150 < frameTime) {
                spawnParticles(this.x + Math.random() * W, this.y + 40 + Math.random() * 150, ['#F7E3A9', '#E99467', '#C9645A', '#3A2A2A'], 26);
                sfx.boom(); G.shake(8);
            }
            if (this.y > STREET_Y - 190 || this.stateT > 2600) {
                this.dead = true; groundBlast(this.cx(), G.obstacles);
                this.model.visible = false; this.shadow.visible = false; sfx.boom(); G.shake(18);
            }
        }
        if (fighting && this.state !== 'intro') {
            this.droneT -= frameTime;
            if (this.droneT <= 0) { this.droneT = this.phase === 1 ? 1700 : 2000; this.launchDrone(); }
            this.collideHero();
            this.boneT -= frameTime;
            if (this.boneT <= 0) { this.boneT = 15000; this.hooks.spawnBone(); }
            this.hintT -= frameTime;
            if (this.hintT <= 0) { this.hintT = 25000; this.hooks.banner('JUMP OFF A DRONE ONTO ITS ROOF!'); }
        }
        this.updateShots(dt);
    }
    collideHero() {
        if (this.state === 'grab') return;
        const c = G.corg;
        const cr = c.getRect();
        const cx = c.x + c.w / 2;
        const feet = c.y + c.h;
        const roof = this.roofY(cx);
        // every trip up from the street or a drone earns at least one stomp
        // before the pilot is allowed to grab her
        if (c.isGrounded() || c.ridingDrone) this.stomped = false;
        // landing on the roof (falling, and the feet just crossed it): STOMP
        if (roof != null && c.velocity > 0 && feet >= roof && feet - c.velocity * G.dt - 4 <= roof) {
            this.stomp(c, cx, roof);
            return;
        }
        // touching the saucer never hurts
        if (this.state === 'stunned' || this.state === 'slam') return;
        if (!this.bodyRects().some(r => colliderect(cr, r))) return;
        const side = Math.sign(cx - this.cx()) || 1;
        const upper = cr.y + cr.h / 2 < this.y + 129;   // above the middle of the disc
        if (upper && !this.stomped && this.state !== 'grab') {
            // touched the top without a clean landing: it still counts as her stomp
            this.stomp(c, cx, roof != null ? roof : this.y + 96, true);
        } else if (upper && this.grabCool <= 0 && (this.state === 'patrol' || this.state === 'rise' || this.state === 'windup')) {
            this.startGrab(side);
        } else if (!upper) {
            // bonked the underside: knocked back down
            if (c.velocity < 2) c.velocity = 4;
            c.knockVx = side * 4;
        } else c.knockVx = side * 6;
    }
    stomp(c, cx, roof, force) {
        c.y = roof - c.h;
        c.ridingDrone = null;
        if (force) this.invuln = 0;   // her guaranteed stomp always lands
        if (this.damage(1, cx, roof)) {
            this.stomped = true;
            sfx.sploot();
            c.velocity = -15;
            G.invulnTimer = Math.max(G.invulnTimer, 600);
        } else { c.velocity = -11; sfx.jump(); }
        c.airJumps = 1;   // and she can double jump again
    }
    // the pilot pops the dome, grabs her and throws her back down to the street
    startGrab(side) {
        const c = G.corg;
        c.held = true; c.ridingDrone = null;
        this.grab = { t: 0, side, fromX: c.x, fromY: c.y, thrown: false };
        if (this.state === 'windup') this.slamT = 1500;
        this.state = 'grab'; this.stateT = 0;
        this.hissT = 1.2;
        sfx.hiss();
        if (this.grabHints < 2) { this.grabHints++; this.hooks.banner('LAND ON TOP OF IT TO STOMP IT!'); }
    }
    updateShots(dt) {
        const c = G.corg;
        const spawned = [];
        for (const s of this.shots) {
            s.vy += s.grav * dt;
            s.x += s.vx * dt; s.y += s.vy * dt;
            s.spin += s.spinV * dt;
            const playing = G.gameState === 'PLAY' && c && !s.dead;
            // Bella's shouts knock packages out of the air
            if (playing && s.kind !== 'shard' && popBubbleAt(s)) {
                s.dead = true; sfx.pop();
                spawnParticles(s.x + s.w / 2, s.y + s.h / 2, ['#C9A06A', '#E8D8A8', '#E86A9A'], 16);
                continue;
            }
            if (playing && colliderect(c.getRect(), s)) {
                s.dead = true;
                spawnParticles(s.x + s.w / 2, s.y + s.h / 2, ['#C9A06A', '#E8D8A8', '#8D4645'], 14);
                if (!c.isDashing && G.invulnTimer <= 0) this.hooks.hurt(-6); else sfx.pop();
                continue;
            }
            // hitting the street
            if (s.y + s.h >= STREET_Y) {
                s.dead = true;
                if (s.kind === 'heavy') {
                    spawnParticles(s.x + s.w / 2, STREET_Y - 10, ['#A8744A', '#7E5233', '#E8D3A8'], 30);
                    sfx.thwack(); G.shake(6);
                } else if (s.kind === 'fragile') {
                    sfx.crash();
                    for (const a of [-2.4, -1.9, -1.25, -0.7]) spawned.push({ a, x: s.x + s.w / 2, y: STREET_Y - 30 });
                } else spawnParticles(s.x + s.w / 2, STREET_Y - 10, ['#C9A06A', '#E8D8A8'], 10);
            }
            if (s.x < -150 || s.x > G.SCREEN_WIDTH + 150 || s.y < -200) s.dead = true;
        }
        for (const p of spawned) {
            const m = buildPackage('shard');
            G.actors.add(m);
            this.shots.push({ kind: 'shard', m, x: p.x - 11, y: p.y, w: 22, h: 22, vx: Math.cos(p.a) * 7, vy: Math.sin(p.a) * 9, grav: 0.4, spin: 0, spinV: 0.4 });
        }
        this.shots = this.shots.filter(s => {
            if (s.dead) { G.actors.remove(s.m); disposeModel(s.m); return false; }
            s.m.position.set(wx(s.x + s.w / 2), wy(s.y + s.h / 2), 30);
            const sp = s.m.userData.spinner;
            sp.rotation.z = s.spin;
            if (s.kind === 'box' || s.kind === 'fragile') sp.rotation.x = s.spin * 0.6;
            return true;
        });
    }

    // ---------------------------------------------------------- draw
    draw(dtSec) {
        const m = this.model, u = m.userData;
        const rattle = (this.state === 'windup' || this.state === 'dying') ? (Math.random() - 0.5) * 10 : 0;
        m.position.set(wx(this.cx()) + rattle, wy(this.y + ORIGIN), -20);
        const tilt = this.state === 'dying' ? Math.min(0.5, this.stateT / 3000)
            : this.state === 'stunned' ? 0.08 + Math.sin(this.t * 3) * 0.02
            : Math.sin(this.t * 1.1) * 0.05 + (this.state === 'patrol' ? Math.cos(this.patrolT || 0) * -0.06 : 0);
        m.rotation.set(0.12, -0.12, tilt);
        // running lights chase around the rim; red when it's angry, flashing when stunned
        const n = u.lights.length;
        for (let i = 0; i < n; i++) {
            const on = ((Math.floor(this.t * 10) + i) % 4) === 0;
            const col = this.state === 'stunned' ? (Math.sin(this.t * 12) > 0 ? 0xFFFFFF : 0x777777)
                : this.phase === 3 ? (on ? 0xFF6040 : 0x8A2A20) : (on ? 0xFFF4C0 : 0xC9A060);
            u.lights[i].material.color.setHex(col);
        }
        u.beam.material.opacity = this.state === 'stunned' ? 0.2 : 0.6 + Math.sin(this.t * 8) * 0.25;
        const fl = Math.max(0, this.flash) / 0.35;
        const rage = this.phase === 3 ? 0.1 + 0.07 * Math.sin(this.t * 8) : 0;
        for (const mat of u.flashMats) { mat.emissive.setHex(fl > 0 ? 0xffffff : 0xff3020); mat.emissiveIntensity = fl > 0 ? fl * 0.9 : rage; }
        // the pilot keeps his eyes on you: shoulders a little, head more, eyes most
        const p = u.pilot;
        if (p) {
            const c = G.corg;
            const parts = p.userData.parts;
            p.userData.update(dtSec, this.hissT > 0 ? 'hiss' : 'sit');
            let tTurn = 0, tPitch = 0;
            if (c) {
                const dx = (c.x + c.w / 2) - this.cx(), dy = (c.y + c.h / 2) - (this.y + 60);
                tTurn = Math.max(-1, Math.min(1, dx / 520));
                tPitch = Math.max(-1, Math.min(1, -dy / 420));
            }
            const k = Math.min(1, dtSec * 6);
            this.look.turn += (tTurn - this.look.turn) * k;
            this.look.pitch += (tPitch - this.look.pitch) * k;
            const L = this.look;
            parts.torso.rotation.y = L.turn * 0.45;
            parts.head.rotation.y = L.turn * 0.75;
            parts.head.rotation.z += L.pitch * 0.35;
            for (const pu of parts.pupils) {
                const side = Math.sign(pu.position.z) || 1;
                pu.position.set(13.5 + Math.abs(L.turn) * 1.2, 12 + L.pitch * 2.5, side * 14.5 - L.turn * 1.5);
            }
            if (this.state === 'stunned') parts.head.rotation.x = Math.sin(this.t * 9) * 0.25; // dizzy
            this.drawGrab(m, u, parts);
        }
        placeShadow(this.shadow, this.cx(), this.y + 205, W * 0.8);
        m.visible = !this.dead;
    }
    drawGrab(m, u, parts) {
        const g = this.grab;
        const t = g ? g.t : 0;
        // the dome slides down into its ring while he's out of his seat
        const open = !g ? 0 : t < 250 ? t / 250 : t < 1150 ? 1 : Math.max(0, 1 - (t - 1150) / 300);
        if (u.dome) u.dome.scale.y = u.glass * (1 - 0.93 * open);
        u.pilot.position.y = u.seat + 46 * open;
        if (!g) return;
        const ease = (k) => k * k * (3 - 2 * k);
        const reach = ease(Math.min(1, Math.max(0, (t - 200) / 250)));
        parts.torso.rotation.y = g.side * 1.15 * open;
        parts.torso.rotation.z = -0.5 * reach;
        parts.head.rotation.y = g.side * 0.25;
        // arms: reach out, hold, wind up over his head, then fling
        let arm = 0.2 + 1.7 * reach;
        if (t > 880 && t < 1050) arm = 1.9 + 1.0 * ((t - 880) / 170);
        else if (t >= 1050) arm = Math.max(0.6, 2.9 - (t - 1050) / 60);
        for (const a of parts.arms) { a.sh.rotation.z = arm; a.sh.rotation.x = a.s * 0.15; a.el.rotation.z = 0.25; }
        if (g.thrown) return;
        // hold her by the scruff, in his hand
        m.updateMatrixWorld(true);
        let hand = null, best = -Infinity;
        for (const a of parts.arms) {
            const v = a.el.localToWorld(new THREE.Vector3(0, -(a.sh.userData.hand || 24) - 4, 0));
            if (v.x * g.side > best) { best = v.x * g.side; hand = v; }
        }
        const c = G.corg;
        const hx = hand.x + G.SCREEN_WIDTH / 2, hy = 450 - hand.y;
        const pull = ease(Math.min(1, Math.max(0, (t - 200) / 300)));
        const wiggle = t > 500 ? Math.sin(t * 0.045) * 6 : 0;
        const tx = hx - c.w / 2 + g.side * c.w * 0.25 + wiggle, ty = hy - c.h * 0.25;
        c.x = g.fromX + (tx - g.fromX) * pull;
        c.y = g.fromY + (ty - g.fromY) * pull;
        c.facing = -g.side;
    }
    remove() {
        if (G.corg && G.corg.held) G.corg.held = false;
        for (const s of this.shots) { G.actors.remove(s.m); disposeModel(s.m); }
        this.shots = [];
        G.actors.remove(this.model);
        disposeModel(this.model);
        G.actors.remove(this.shadow);
    }
}
