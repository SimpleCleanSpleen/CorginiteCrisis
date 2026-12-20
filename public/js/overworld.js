// The overworld: a board-game map of the story for picking missions, in the
// spirit of the old platformer world maps. The pack (every dog unlocked so far,
// and Squiggly once he has joined) walks a dotted path from node to node in story
// order: the city's four districts, the broken river bridge, The Weekly Galaxy,
// then the desert, the cave and hell (greyed out until they're built).
// Ships sail round the islands, the banner plane flies over, and the Weekly
// Galaxy news chopper circles its tower once you've seen it in level 12.
//
// It has its own scene and camera; game.js renders it while gameState is 'MAP'.
// game.js passes hooks:
//   info(id)   -> { open, cleared, medal, soon, num, name, sub, tag, best }
//   unlocks()  -> { bella, herc, allie, ferret, chopper, bridgeFixed }
//   play(id)   start that node's level or drills
//   back()     back to the main menu
// Node ids: 'train', 1-12, the drills 'bella' 'herc' 'allie' 'throw', and the
// coming-soon biomes 'desert' 'cave' 'hell'.
import * as THREE from 'three';
import { toon, noOutline, basic, G, S, B, Cy, Co, Rod, addOutlines, disposeModel } from './toon.js';
import { buildCorgi, buildBella, buildHercules, buildAllie, buildTree, buildMailTruck } from './models.js';
import { buildFerret } from './bridge3d.js';
import { LANDMARKS, BACKDROP_MID, buildWeeklyGalaxy } from './buildings3d.js';
import { buildCruiseShip, buildContainerShip, buildBannerPlane, pickBannerLine, buildNewsChopper } from './vehicles3d.js';
import { buildGiza, buildSphinx, buildObelisk, buildPalm, buildDune } from './desert3d.js';
import { buildCrystalCluster, buildZiggurat, buildRockSpire, buildBrazierPillar, buildRitualCircle } from './underworld3d.js';
import { sfx } from './sfx.js';

const LAND_Y = 40;          // top of the land (the sea is at 0)
const DECK_Y = 130;         // the bridge deck
const WATER = 0x6FA6B4;
const SPEED = 560;          // how fast the pack walks, units a second
const GAP = 150;            // spacing between dogs in the line

function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- the land
// Coastlines in map coordinates (x east, z south), smoothed into curves.
const COASTS = {
    main: [[-5600, -3900], [900, -3900], [1000, -2600], [720, -1800], [900, -1000], [1000, -300], [800, 300], [520, 900], [320, 1600], [220, 2300],
        [-300, 2750], [-900, 2650], [-1220, 2000], [-1320, 1200], [-1600, 720], [-2100, 700], [-2500, 1100], [-2700, 1800], [-3300, 2250], [-5600, 2500]],
    desert: [[2000, -150], [2700, -620], [3600, -420], [4300, 200], [4650, 1300], [4350, 2450], [3300, 2980], [2100, 2880], [1500, 2300], [1400, 1300], [1700, 500]],
    hell: [[2250, -2400], [2650, -3150], [3600, -3350], [4450, -2850], [4550, -1900], [3950, -1320], [2950, -1300], [2350, -1700]],
};
function coast(points, seed, n) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
    const r = rng(seed);
    return curve.getSpacedPoints(n).slice(0, -1).map(p => [p.x + (r() - 0.5) * 40, p.z + (r() - 0.5) * 40]);
}
function inPoly(x, z, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, zi] = poly[i], [xj, zj] = poly[j];
        if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
}

// The bridge runs from the city's east shore to the desert's west tip.
const BR_A = new THREE.Vector2(940, -290), BR_B = new THREE.Vector2(1960, -200);
const BR_GAP = [0.6, 0.68];     // the hole blown in it (planked over once level 11 is beaten)
function bridgeT(x, z) {
    const ab = BR_B.clone().sub(BR_A), L = ab.length();
    const t = ((x - BR_A.x) * ab.x + (z - BR_A.y) * ab.y) / (L * L);
    const px = BR_A.x + ab.x * t, pz = BR_A.y + ab.y * t;
    return { t, d: Math.hypot(x - px, z - pz) };
}

// ---------------------------------------------------------------- the nodes
// In story order. via: corners the path goes round on the way from the node before.
const NODES = [
    { id: 'train', p: [-4050, -2550], area: 'THE STREET' },
    { id: 1, p: [-3350, -2650], area: 'THE STREET' },
    { id: 2, p: [-2650, -2250], area: 'THE STREET' },
    { id: 3, p: [-1950, -2650], area: 'THE STREET' },
    { id: 'bella', p: [-1250, -2250], area: 'THE STREET' },
    { id: 4, p: [-1800, -1500], via: [[-1250, -1800]], area: 'SORTING DISTRICT' },
    { id: 5, p: [-2700, -1250], area: 'SORTING DISTRICT' },
    { id: 6, p: [-3650, -1050], area: 'SORTING DISTRICT' },
    { id: 'herc', p: [-3950, -250], area: 'OLD TOWN' },
    { id: 7, p: [-3650, 650], area: 'OLD TOWN' },
    { id: 8, p: [-3150, 1450], area: 'OLD TOWN' },
    { id: 'allie', p: [-2000, 250], via: [[-2850, 650]], area: 'THE LONG NIGHT' },
    { id: 9, p: [-700, 1750], via: [[-1050, 850]], area: 'THE LONG NIGHT' },
    { id: 10, p: [-150, 700], area: 'THE LONG NIGHT' },
    { id: 11, p: [1348, -253], via: [[620, -60], [940, -290]], area: 'THE RIVER BRIDGE' },
    { id: 'throw', p: [330, -780], via: [[940, -290], [640, -440]], area: 'THE WEEKLY GALAXY' },
    { id: 12, p: [480, -1330], area: 'THE WEEKLY GALAXY' },
    { id: 'desert', p: [2700, 420], via: [[640, -460], [940, -290], [1960, -200], [2250, 60]], area: 'THE DESERT' },
    { id: 'cave', p: [3950, 2050], via: [[2850, 1850], [3550, 2350]], area: 'THE CAVE' },
    { id: 'hell', p: [3250, -2050], via: [[4350, 900], [4150, -900], [3550, -1600]], under: true, area: 'HELL' },
];
const DRILL_IDS = ['train', 'bella', 'herc', 'allie', 'throw'];
const SOON_IDS = ['desert', 'cave', 'hell'];

function textTex(str, size, fill, stroke) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d');
    let fs = size * 0.62;
    x.font = `${fs}px "Lilita One", sans-serif`;
    while (x.measureText(str).width > size * 0.86 && fs > 10) { fs -= 4; x.font = `${fs}px "Lilita One", sans-serif`; }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.lineWidth = fs * 0.2; x.strokeStyle = stroke; x.strokeText(str, size / 2, size / 2 + fs * 0.05);
    x.fillStyle = fill; x.fillText(str, size / 2, size / 2 + fs * 0.05);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}
// scale a model so its bounding box is w wide (or h tall), standing on y = 0
function fit(obj, w, h) {
    const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3());
    const k = h ? h / size.y : w / Math.max(size.x, 1);
    obj.scale.multiplyScalar(k);
    const wrap = new THREE.Group();
    wrap.add(obj);
    obj.position.y -= box.min.y * k;
    return wrap;
}

export class Overworld {
    constructor(hooks) {
        this.hooks = hooks;
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(WATER);
        this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 20, 30000);
        this.camTarget = new THREE.Vector3();
        this.camLook = new THREE.Vector3();
        this.anim = [];             // things with userData.update(dt)
        this.t = 0;
        this.coasts = {};
        for (const k of Object.keys(COASTS)) this.coasts[k] = coast(COASTS[k], k.length * 31, k === 'main' ? 220 : 120);
        this.lights();
        this.buildSea();
        this.buildLand();
        this.buildBridge();
        this.buildPath();
        this.buildPads();
        this.buildCity();
        this.buildDesert();
        this.buildCave();
        this.buildHell();
        this.buildTrees();
        this.buildBoats();
        this.buildPack();
        this.cur = 0; this.s = 0; this.goal = 0;
        this.hud = {
            root: document.getElementById('map-hud'), area: document.getElementById('map-area'), card: document.getElementById('map-card'),
            num: document.getElementById('mc-num'), name: document.getElementById('mc-name'), sub: document.getElementById('mc-sub'),
            best: document.getElementById('mc-best'), play: document.getElementById('mc-play'),
        };
        if (this.hud.play) this.hud.play.addEventListener('click', () => this.confirm());
        const back = document.getElementById('map-back-btn');
        if (back) back.addEventListener('click', () => { if (this.active) this.hooks.back(); });
        this.onPointer = (e) => this.pointer(e);
        this.ray = new THREE.Raycaster();
    }

    // ------------------------------------------------------------ scenery
    lights() {
        this.scene.add(new THREE.AmbientLight(0xffffff, 1.0));
        this.scene.add(new THREE.HemisphereLight(0xFFF3DA, 0xC98C74, 0.8));
        const sun = new THREE.DirectionalLight(0xFFF1D8, 2.0);
        sun.position.set(-0.6, 1.4, 0.9);
        this.scene.add(sun);
    }
    buildSea() {
        const sea = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000), noOutline(toon(WATER)));
        sea.rotation.x = -Math.PI / 2;
        this.scene.add(sea);
        // little white wave marks that bob and fade
        this.waves = [];
        const r = rng(9);
        this.waveMat = noOutline(basic(0xEAF4F2, { transparent: true, opacity: 0.8 }));
        const geo = new THREE.TorusGeometry(26, 3, 4, 12, Math.PI);
        for (let i = 0; i < 140; i++) {
            const x = -5600 + r() * 11400, z = -3800 + r() * 7600;
            if (this.onLand(x, z, 120)) continue;
            const w = new THREE.Group();
            for (const dx of [-26, 26]) { const m = new THREE.Mesh(geo, this.waveMat); m.position.x = dx; m.rotation.x = -Math.PI / 2; w.add(m); }
            w.position.set(x, 2, z);
            w.userData.ph = r() * 6;
            this.scene.add(w);
            this.waves.push(w);
        }
    }
    onLand(x, z, pad) {
        for (const k of Object.keys(this.coasts)) {
            if (inPoly(x, z, this.coasts[k])) return k;
            if (pad) for (const [dx, dz] of [[pad, 0], [-pad, 0], [0, pad], [0, -pad]]) if (inPoly(x + dx, z + dz, this.coasts[k])) return k;
        }
        return null;
    }
    groundY(x, z) {
        const b = bridgeT(x, z);
        if (b.d < 90 && b.t > -0.02 && b.t < 1.02) {
            const ramp = 0.1;
            const e = b.t < ramp ? b.t / ramp : b.t > 1 - ramp ? (1 - b.t) / ramp : 1;
            const k = Math.max(0, Math.min(1, e));
            return LAND_Y + (DECK_Y - LAND_Y) * (k * k * (3 - 2 * k));
        }
        return this.onLand(x, z) ? LAND_Y : 0;
    }
    buildLand() {
        const looks = { main: [0x9DC47B, 0x8C6A4C], desert: [0xEACB89, 0xB98A57], hell: [0x5A4248, 0x33262B] };
        for (const k of Object.keys(this.coasts)) {
            const shape = new THREE.Shape(this.coasts[k].map(([x, z]) => new THREE.Vector2(x, -z)));
            const geo = new THREE.ExtrudeGeometry(shape, { depth: 160, bevelEnabled: false, curveSegments: 1 });
            const m = new THREE.Mesh(geo, [toon(looks[k][0]), toon(looks[k][1])]);
            m.rotation.x = -Math.PI / 2;
            m.position.y = LAND_Y - 160;
            addOutlines(m);
            this.scene.add(m);
            // a lighter rim of shallow water round each island
            const rim = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(coast(COASTS[k], 5, 120).map(([x, z]) => {
                const c = this.centroid(k), dx = x - c[0], dz = z - c[1], d = Math.hypot(dx, dz);
                return new THREE.Vector2(x + dx / d * 70, -(z + dz / d * 70));
            }))), noOutline(toon(0x8FC0C4)));
            rim.rotation.x = -Math.PI / 2;
            rim.position.y = 1;
            this.scene.add(rim);
        }
    }
    centroid(k) {
        const p = this.coasts[k];
        return [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
    }

    // the old red suspension bridge, with a hole blown in it
    buildBridge() {
        const g = new THREE.Group();
        const ab = BR_B.clone().sub(BR_A), L = ab.length();
        g.position.set(BR_A.x, 0, BR_A.y);
        g.rotation.y = -Math.atan2(ab.y, ab.x);
        const RED = 0xB9553F, RED_DK = 0x8E3F31, DECK = 0x9A8C84, STEEL = 0x6B5B5E;
        const ramp = L * 0.1;
        // deck: ramps at the ends, the flat middle split at the hole
        for (const [a, b] of [[ramp, L * BR_GAP[0]], [L * BR_GAP[1], L - ramp]]) {
            B(g, DECK, b - a, 14, 120, (a + b) / 2, DECK_Y - 7, 0);
            B(g, RED_DK, b - a, 26, 12, (a + b) / 2, DECK_Y + 10, 58);
            B(g, RED_DK, b - a, 26, 12, (a + b) / 2, DECK_Y + 10, -58);
        }
        for (const s of [1, -1]) {
            const r = B(g, DECK, Math.hypot(ramp, DECK_Y - LAND_Y), 14, 120, s > 0 ? ramp / 2 : L - ramp / 2, (DECK_Y + LAND_Y) / 2 - 7, 0);
            r.rotation.z = s * Math.atan2(DECK_Y - LAND_Y, ramp);
        }
        // the torn ends hanging into the hole
        const h1 = B(g, DECK, 80, 12, 110, L * BR_GAP[0] + 26, DECK_Y - 34, 0); h1.rotation.z = -0.9;
        const h2 = B(g, DECK, 60, 12, 110, L * BR_GAP[1] - 20, DECK_Y - 30, 0); h2.rotation.z = 0.8;
        // planks Squiggly's friends laid over the hole (shown once level 11 is beaten)
        this.planks = G(g);
        for (let i = 0; i < 7; i++) B(this.planks, 0xB98A5E, L * (BR_GAP[1] - BR_GAP[0]) + 50, 8, 14, L * (BR_GAP[0] + BR_GAP[1]) / 2, DECK_Y + 1, -48 + i * 16);
        // two towers and their piers
        const towers = [L * 0.24, L * 0.8];
        for (const x of towers) {
            for (const z of [-62, 62]) Cy(g, RED, 11, 14, DECK_Y + 250, x, (DECK_Y + 250) / 2, z, 8);
            for (const y of [DECK_Y + 120, DECK_Y + 230]) B(g, RED, 16, 18, 130, x, y, 0);
            B(g, 0xA89A90, 60, 40, 170, x, 10, 0);
        }
        // main cables sagging between the tower tops, down to the deck at each end, with hangers
        for (const z of [-62, 62]) {
            const top = DECK_Y + 250, pts = [];
            pts.push([0, DECK_Y + 12]);
            for (let i = 0; i <= 12; i++) { const u = i / 12, x = towers[0] + (towers[1] - towers[0]) * u; pts.push([x, top - Math.sin(u * Math.PI) * 200]); }
            pts.push([L, DECK_Y + 12]);
            for (let i = 0; i < pts.length - 1; i++) {
                const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
                // the cable over the hole snapped
                if (x0 > L * BR_GAP[0] && x0 < L * BR_GAP[1] + 40) continue;
                Rod(g, RED_DK, 3.5, [x0, y0, z], [x1, y1, z]);
                if (i > 0 && i < pts.length - 2 && (x0 < L * BR_GAP[0] || x0 > L * BR_GAP[1])) Rod(g, STEEL, 1.4, [x0, y0, z], [x0, DECK_Y + 4, z]);
            }
        }
        addOutlines(g);
        this.scene.add(g);
    }

    // ------------------------------------------------------------ the path
    buildPath() {
        this.segs = [];
        this.pts = [];          // the whole route as one line, in story order (Vector3)
        this.cum = [];          // distance along it
        this.nodeS = [];
        const push = (v) => {
            const prev = this.pts[this.pts.length - 1];
            this.cum.push(prev ? this.cum[this.cum.length - 1] + prev.distanceTo(v) : 0);
            this.pts.push(v);
        };
        NODES.forEach((n, i) => {
            n.v = new THREE.Vector3(n.p[0], this.groundY(n.p[0], n.p[1]), n.p[1]);
            if (i === 0) { push(n.v.clone()); this.nodeS.push(0); return; }
            const prev = NODES[i - 1];
            const ctrl = [prev.p, ...(n.via || []), n.p].map(([x, z]) => new THREE.Vector3(x, 0, z));
            const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal', 0.3);
            const len = curve.getLength(), k = Math.max(2, Math.ceil(len / 20));
            const seg = { from: i - 1, to: i, under: !!n.under, pts: [] };
            curve.getSpacedPoints(k).forEach((p, j) => {
                p.y = n.under ? 6 : this.groundY(p.x, p.z) + 3;
                seg.pts.push(p);
                if (j > 0) push(p.clone());
            });
            this.segs.push(seg);
            this.nodeS.push(this.cum[this.cum.length - 1]);
        });
        // draw it: a cream road with dark dashes (dots underground). A stretch the
        // route goes back over (the spur to the tower) is only drawn once.
        const seen = new Set(), key = (p) => Math.round(p.x / 30) + ',' + Math.round(p.z / 30);
        const road = [], dashes = [], dots = [];
        for (const seg of this.segs) {
            const P = seg.pts;
            for (let j = 0; j < P.length - 1; j++) {
                const a = P[j], b = P[j + 1], kk = key(a.clone().add(b).multiplyScalar(0.5));
                if (seen.has(kk)) continue;
                seen.add(kk);
                if (seg.under) { if (j % 3 === 0) dots.push(a); continue; }
                road.push([a, b]);
                if (j % 3 === 0) dashes.push([a, b]);
            }
        }
        // the road as quads
        const pos = [];
        const W = 34;
        for (const [a, b] of road) {
            const d = b.clone().sub(a); d.y = 0; d.normalize();
            const n = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(W);
            const ext = d.clone().multiplyScalar(3);
            const a0 = a.clone().sub(ext), b0 = b.clone().add(ext);
            const q = [a0.clone().add(n), a0.clone().sub(n), b0.clone().add(n), b0.clone().sub(n)];
            for (const v of [q[0], q[1], q[2], q[2], q[1], q[3]]) pos.push(v.x, v.y, v.z);
        }
        const rg = new THREE.BufferGeometry();
        rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        rg.computeVertexNormals();
        const roadMat = noOutline(toon(0xF4E4BE, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
        this.scene.add(new THREE.Mesh(rg, roadMat));
        const dashGeo = new THREE.BoxGeometry(26, 3, 9);
        const dm = new THREE.InstancedMesh(dashGeo, noOutline(toon(0x6B4B44)), dashes.length);
        const o = new THREE.Object3D();
        dashes.forEach(([a, b], i) => {
            o.position.copy(a).add(b).multiplyScalar(0.5); o.position.y += 1;
            o.rotation.set(0, -Math.atan2(b.z - a.z, b.x - a.x), 0);
            o.updateMatrix(); dm.setMatrixAt(i, o.matrix);
        });
        this.scene.add(dm);
        // the way down to hell runs underground: glowing embers under the sea
        this.dotMat = noOutline(basic(0xFF6A3A, { transparent: true, opacity: 0.7 }));
        const dotGeo = new THREE.SphereGeometry(11, 8, 6);
        const em = new THREE.InstancedMesh(dotGeo, this.dotMat, dots.length);
        dots.forEach((p, i) => { o.position.copy(p); o.rotation.set(0, 0, 0); o.scale.set(1, 0.4, 1); o.updateMatrix(); em.setMatrixAt(i, o.matrix); });
        this.scene.add(em);
    }
    posAt(s) {
        s = Math.max(0, Math.min(this.cum[this.cum.length - 1], s));
        let lo = 0, hi = this.cum.length - 1;
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.cum[m] <= s) lo = m; else hi = m; }
        const span = this.cum[hi] - this.cum[lo] || 1;
        return this.pts[lo].clone().lerp(this.pts[hi], (s - this.cum[lo]) / span);
    }

    buildPads() {
        this.pads = NODES.map((n, i) => {
            const drill = DRILL_IDS.includes(n.id), soon = SOON_IDS.includes(n.id);
            const g = G(this.scene, n.v.x, n.v.y, n.v.z);
            const r = drill ? 54 : 78;
            const mat = toon(0xA49A92, { unique: true });
            const base = Cy(g, toon(0x6B4B44), r + 8, r + 12, 14, 0, 7, 0, 28);
            const top = Cy(g, mat, r, r + 4, 16, 0, 20, 0, 28);
            const label = soon ? '?' : n.id === 'train' ? '★' : drill ? { bella: '3.5', herc: '6.5', allie: '8.5', throw: '11.5' }[n.id] : String(n.id);
            const tex = textTex(label, 256, '#FFF8EA', '#5E2C2C');
            const dec = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.6, r * 1.6), noOutline(basic(0xffffff, { map: tex, transparent: true, depthWrite: false })));
            dec.rotation.x = -Math.PI / 2;
            dec.position.y = 29;
            g.add(dec);
            addOutlines(g);
            top.userData.node = i; base.userData.node = i;
            return { g, mat, r, top, base, drill, soon };
        });
        // a ring that pulses round the node the pack is standing on
        this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 6, 40), noOutline(basic(0xFFF3C8, { transparent: true, opacity: 0.9 })));
        this.ring.rotation.x = -Math.PI / 2;
        this.scene.add(this.ring);
    }
    refreshPads() {
        const MEDAL = { gold: 0xE8B84A, silver: 0xCBD0D6, bronze: 0xC98A5A };
        NODES.forEach((n, i) => {
            const st = this.hooks.info(n.id), pad = this.pads[i];
            pad.st = st;
            const c = pad.soon ? 0x8E8290 : !st.open ? 0xA49A92 : st.cleared ? (pad.drill ? 0x7FB09D : (MEDAL[st.medal] || 0xE8B84A)) : pad.drill ? 0x5E9C8A : 0xD9646B;
            pad.mat.color.setHex(c);
        });
    }

    // ------------------------------------------------------------ buildings
    place(obj, x, z, opts) {
        opts = opts || {};
        if (opts.clear) [x, z] = this.nudge(x, z, opts.clear);
        const w = fit(obj, opts.w, opts.h);
        w.position.set(x, opts.y != null ? opts.y : this.groundY(x, z), z);
        if (opts.ry) w.rotation.y = opts.ry;
        this.scene.add(w);
        if (obj.userData.update) this.anim.push(obj);
        return w;
    }
    landmark(id, x, z, w) {
        const L = LANDMARKS.find(l => l.id === id) || BACKDROP_MID.find(l => l.id === id);
        if (L) this.place(L.build(), x, z, { w: w || 380, clear: (w || 380) * 0.55 + 70 });
    }
    // slide a spot away from the path (and the nodes) until it's r clear of them
    nudge(x, z, r) {
        for (let k = 0; k < 40; k++) {
            let best = null, bd = r;
            for (let i = 0; i < this.pts.length; i += 2) { const p = this.pts[i], d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
            if (!best) break;
            const dx = x - best.x, dz = z - best.z, d = Math.hypot(dx, dz) || 1;
            x += dx / d * 40; z += dz / d * 40;
        }
        return [x, z];
    }
    buildCity() {
        // the street (Super Corg): home, the diner block, Meg's and the gym
        this.place(this.buildHouse(), -4450, -2900, { w: 260 });
        this.landmark('koppies_diner', -2950, -3150, 598);
        this.landmark('megs', -2300, -2900, 494);
        this.landmark('gym', -3700, -1950, 442);
        // the sorting district (Bella): Cap Uthoff's, Big Jack's, Charlotte's, and the mail depot
        this.landmark('uthoff', -750, -1450, 468);
        this.landmark('bigjacks', -2250, -800, 442);
        this.landmark('charlottes', -2850, -1850, 442);
        this.place((BACKDROP_MID.find(l => l.id === 'gotmilk')).build(), -1600, -3150, { h: 400, clear: 220 });
        this.place(this.buildDepot(), -4250, -1450, { w: 380, clear: 280 });
        for (const [x, z, ry] of [[-3900, -1250, 0.3], [-4500, -1000, -0.4]]) this.place(buildMailTruck(false), x, z, { w: 190, ry });
        // old town (Hercules): the church, the antique shop, Sugar & Sash
        this.landmark('church', -4650, 250, 442);
        this.landmark('antiques', -3050, 900, 442);
        this.landmark('sugarsash', -4300, 1500, 442);
        // the long night (Allie), out on the point: Luna's Birb Shop and a tall block
        this.landmark('lunasbirb', -500, 2350, 442);
        this.place((BACKDROP_MID.find(l => l.id === 'redstriped')).build(), 120, 1300, { h: 380, clear: 220 });
        // The Weekly Galaxy, on the shore by the bridge
        this.galaxy = this.place(buildWeeklyGalaxy(), 120, -1800, { h: 1000 });
    }
    buildHouse() {
        const g = new THREE.Group();
        B(g, 0xF4E6C8, 200, 130, 150, 0, 65, 0);
        const roof = G(g, 0, 130, 0);
        for (const s of [-1, 1]) { const r = B(roof, 0xC9645A, 130, 14, 170, s * 52, 38, 0); r.rotation.z = -s * 0.62; }
        B(g, 0x8D5A48, 40, 70, 6, 0, 35, 76);
        for (const x of [-60, 60]) B(g, 0x9FD0D0, 40, 36, 6, x, 80, 76);
        B(g, 0x8D5A48, 26, 70, 26, 60, 190, -30);
        return addOutlines(g);
    }
    buildDepot() {
        // the mail sorting depot (the Postmaster General's lair), no logos
        const g = new THREE.Group();
        B(g, 0xE9D6B4, 380, 150, 200, 0, 75, 0);
        B(g, 0x5E8C7C, 390, 24, 210, 0, 160, 0);
        for (const x of [-120, 0, 120]) B(g, 0x6B5B5E, 80, 90, 6, x, 45, 101);
        const flag = G(g, 160, 172, 60);
        Cy(flag, 0x6B5B5E, 2, 2, 110, 0, 55, 0, 6);
        B(flag, 0xC9645A, 50, 30, 2, 25, 95, 0);
        return addOutlines(g);
    }
    buildDesert() {
        this.place(buildGiza(0.5), 3450, 1150, { w: 1100 });
        this.place(buildSphinx(), 2550, 1200, { w: 380, ry: -0.3 });
        this.place(buildObelisk(260), 2400, 500, { h: 260 });
        this.place(buildObelisk(260), 3000, 300, { h: 260 });
        const r = rng(44);
        for (let i = 0; i < 16; i++) {
            const x = 1700 + r() * 2700, z = -300 + r() * 3000;
            if (this.onLand(x, z) !== 'desert' || this.nearPath(x, z, 150) || Math.hypot(x - 3450, z - 1150) < 650) continue;
            if (i % 2) this.place(buildPalm(200 + r() * 80, (r() - 0.5) * 0.3), x, z, { h: 220 });
            else this.place(buildDune(300, 60), x, z, { w: 300, y: LAND_Y - 20 });
        }
    }
    buildCave() {
        // the cave mouth at the far end of the desert, crystals glowing inside
        const g = new THREE.Group();
        const ROCK = 0x8C7A6A, ROCK_DK = 0x6E5E52;
        S(g, ROCK, 300, 210, 210, 0, 0, -40);
        S(g, ROCK_DK, 170, 150, 150, -220, 0, 0);
        S(g, ROCK, 150, 120, 130, 230, 0, 20);
        S(g, noOutline(basic(0x1E1424)), 120, 120, 30, 0, 30, 150);
        for (const [x, s, hue] of [[-70, 70, 0], [60, 50, 1], [0, 40, 2]]) {
            const c = buildCrystalCluster(s, hue);
            c.position.set(x, 10, 175);
            g.add(c);
        }
        addOutlines(g);
        this.place(g, 4250, 1750, { w: 600 });
    }
    buildHell() {
        // lava pools, rock spires, braziers and a ritual circle round the burning ziggurat
        this.place(buildZiggurat(), 3500, -2650, { w: 700 });
        this.lava = [];
        const lavaMat = noOutline(basic(0xFF7A2E));
        for (const [x, z, r] of [[2700, -2000, 150], [4000, -1900, 190], [2900, -2850, 120], [3950, -2700, 110]]) {
            const m = Cy(this.scene, lavaMat, r, r, 4, x, LAND_Y + 2, z, 24);
            m.scale.z = 0.7;
            this.lava.push(m);
        }
        for (const [x, z, h] of [[2500, -2500, 260], [4250, -2350, 300], [2800, -1550, 200], [3800, -3050, 240]]) this.place(buildRockSpire(h), x, z, { h });
        for (const [x, z] of [[3000, -2350], [3550, -1700]]) this.place(buildBrazierPillar(180), x, z, { h: 200 });
        this.place(buildRitualCircle(200), 3250, -2050, { w: 420, y: LAND_Y + 1 });
    }
    nearPath(x, z, d) {
        for (let i = 0; i < this.pts.length; i += 3) { const p = this.pts[i]; if (Math.abs(p.x - x) < d && Math.abs(p.z - z) < d && Math.hypot(p.x - x, p.z - z) < d) return true; }
        return false;
    }
    buildTrees() {
        const r = rng(77);
        const spots = [];
        this.scene.traverse(o => { if (o.parent === this.scene && o.isGroup && o.children.length === 1) spots.push(o); });
        const pine = () => {
            const g = new THREE.Group();
            Cy(g, 0x8D5A48, 7, 9, 40, 0, 20, 0, 8);
            Co(g, 0x5E8F62, 46, 90, 0, 80, 0, 10);
            Co(g, 0x6E9F6C, 36, 70, 0, 120, 0, 10);
            return addOutlines(g);
        };
        let n = 0;
        for (let i = 0; i < 900 && n < 95; i++) {
            const x = -5400 + r() * 6200, z = -3700 + r() * 6200;
            // well inside the mainland, not on the shore
            if ([[0, 0], [140, 0], [-140, 0], [0, 140], [0, -140]].some(([dx, dz]) => !inPoly(x + dx, z + dz, this.coasts.main))) continue;
            if (this.nearPath(x, z, 150)) continue;
            if (NODES.some(nd => Math.hypot(nd.p[0] - x, nd.p[1] - z) < 200)) continue;
            if (spots.some(s => Math.hypot(s.position.x - x, s.position.z - z) < 290)) continue;
            const t = r() < 0.55 ? pine() : buildTree();
            const w = fit(t, null, 150 + r() * 70);
            w.position.set(x, LAND_Y, z);
            this.scene.add(w);
            n++;
        }
    }

    // ------------------------------------------------------------ things that move
    buildBoats() {
        this.boats = [];
        const route = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
        // the cruise liner goes round the burning island; the container ship plies the south channel
        const north = route([[1600, -1000], [1500, -2500], [2200, -3750], [4000, -3850], [5000, -2600], [5000, -1150], [3600, -930], [2400, -950]]);
        const south = route([[1250, 2200], [1300, 950], [1130, 520], [880, 900], [800, 1800], [650, 2950], [1000, 3600], [1600, 3350]]);
        const add = (m, curve, speed, u, scale, bob) => {
            const w = new THREE.Group();
            m.scale.setScalar(scale);
            w.add(m);
            this.scene.add(w);
            this.boats.push({ w, curve, len: curve.getLength(), speed, u, bob: bob || 2 });
        };
        add(buildCruiseShip(), north, 120, 0, 0.3);
        add(buildContainerShip(), south, 100, 0.3, 0.28);
        add(buildContainerShip(), north, 95, 0.55, 0.24);
        // little boats potter about in small loops
        const loop = (x, z, rx, rz) => route([0, 1, 2, 3, 4, 5].map(i => [x + Math.cos(i / 6 * Math.PI * 2) * rx, z + Math.sin(i / 6 * Math.PI * 2) * rz]));
        add(this.buildTug(), loop(-1900, 1650, 220, 160), 90, 0, 1, 4);
        add(this.buildSailboat(), loop(-700, 3200, 380, 200), 70, 0.3, 1, 5);
        add(this.buildTug(), loop(5000, 600, 220, 380), 80, 0.6, 1, 4);
        add(this.buildSailboat(), loop(1700, -2000, 220, 330), 60, 0.1, 1, 5);
    }
    buildTug() {
        const g = new THREE.Group();
        S(g, 0xC9645A, 70, 18, 30, 0, 2, 0);
        B(g, 0xF4E6C8, 50, 36, 40, -10, 34, 0);
        B(g, 0x9FD0D0, 52, 10, 42, -10, 40, 0);
        Cy(g, 0x3E3236, 8, 9, 34, -26, 64, 0, 8);
        B(g, 0x5E8C7C, 54, 6, 44, -10, 54, 0);
        return addOutlines(g);
    }
    buildSailboat() {
        const g = new THREE.Group();
        S(g, 0xF4E6C8, 60, 14, 22, 0, 2, 0);
        Cy(g, 0x8D5A48, 2.5, 2.5, 130, 0, 70, 0, 6);
        const sail = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(4, 16, 0), new THREE.Vector3(4, 130, 0), new THREE.Vector3(60, 18, 0)]), toon(0xF6EAD2, { side: THREE.DoubleSide }));
        sail.geometry.computeVertexNormals();
        g.add(sail);
        const jib = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-4, 18, 0), new THREE.Vector3(-4, 110, 0), new THREE.Vector3(-50, 18, 0)]), toon(0xD9735E, { side: THREE.DoubleSide }));
        jib.geometry.computeVertexNormals();
        g.add(jib);
        return addOutlines(g);
    }

    buildPack() {
        const mk = (model, scale, kind) => {
            const w = new THREE.Group();
            model.scale.setScalar(scale);
            w.add(model);
            w.visible = false;
            this.scene.add(w);
            return { w, m: model, kind, prev: new THREE.Vector3() };
        };
        this.dogs = {
            corgi: mk(buildCorgi(), 1.2, 'dog'),
            bella: mk(buildBella(), 1.1, 'dog'),
            hercules: mk(buildHercules(), 1.3, 'dog'),
            allie: mk(buildAllie(), 1.1, 'dog'),
            ferret: mk(buildFerret(), 1.45, 'ferret'),
        };
        this.chopper = buildNewsChopper();
        this.chopper.scale.setScalar(0.55);
        this.chopper.visible = false;
        this.scene.add(this.chopper);
        this.plane = buildBannerPlane(pickBannerLine());
        this.plane.scale.setScalar(0.7);
        this.plane.visible = false;
        this.scene.add(this.plane);
        this.planeWait = 6;
    }

    // ------------------------------------------------------------ entering and leaving
    // at: node id to stand on; walkTo: node id to walk to straight away (after a level)
    enter(opts) {
        opts = opts || {};
        this.active = true;
        this.refreshPads();
        const u = this.hooks.unlocks();
        this.planks.visible = !!u.bridgeFixed;
        this.chopper.visible = !!u.chopper;
        this.line = [this.dogs.corgi];
        if (u.bella) this.line.push(this.dogs.bella);
        if (u.herc) this.line.push(this.dogs.hercules);
        if (u.allie) this.line.push(this.dogs.allie);
        if (u.ferret) this.line.push(this.dogs.ferret);
        for (const d of Object.values(this.dogs)) d.w.visible = this.line.includes(d);
        const idx = (id) => NODES.findIndex(n => n.id === id);
        const at = idx(opts.at);
        this.cur = at >= 0 ? at : 0;
        this.s = this.goal = this.nodeS[this.cur];
        this.target = this.cur;
        this.resetTrail();
        const to = idx(opts.walkTo);
        if (to >= 0 && to !== this.cur) this.walkTo(to, true);
        this.snapCamera = true;
        this.showCard();
        if (this.hud.root) this.hud.root.style.display = 'block';
        window.addEventListener('pointerdown', this.onPointer);
    }
    leave() {
        this.active = false;
        if (this.hud.root) this.hud.root.style.display = 'none';
        window.removeEventListener('pointerdown', this.onPointer);
    }
    resetTrail() {
        this.trail = [];
        for (let j = 0; j < 200; j++) this.trail.push(this.posAt(this.s - j * 8));
        for (const d of this.line) d.prev.set(0, 0, 0);
    }

    // ------------------------------------------------------------ moving about
    open(i) { const p = this.pads[i]; return !!(p && p.st && p.st.open); }
    // walk to node j if every node on the way is open
    walkTo(j, force) {
        if (j < 0 || j >= NODES.length) return false;
        const step = j > this.target ? 1 : -1;
        if (!force) for (let k = this.target + step; step > 0 ? k <= j : k >= j; k += step) if (!this.open(k)) { j = k - step; break; }
        if (j === this.target) return false;
        this.target = j;
        this.goal = this.nodeS[j];
        this.hideCard();
        return true;
    }
    step(dir) {
        if (!this.active) return;
        const j = this.target + dir;
        if (j < 0 || j >= NODES.length) return;
        if (dir > 0 && !this.open(j)) { sfx.click && sfx.click(); this.bump = 0.3; return; }
        this.walkTo(j);
    }
    confirm() {
        if (!this.active || this.s !== this.goal) return;
        const n = NODES[this.cur], st = this.pads[this.cur].st;
        if (!st || !st.open || st.soon) { this.bump = 0.3; return; }
        this.hooks.play(n.id);
    }
    key(code) {
        if (code === 'ArrowRight' || code === 'KeyD' || code === 'ArrowDown' || code === 'KeyS') this.step(1);
        else if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowUp' || code === 'KeyW') this.step(-1);
        else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') this.confirm();
        else if (code === 'Escape' || code === 'Backspace') this.hooks.back();
    }
    pointer(e) {
        if (!this.active || e.target.closest && e.target.closest('button, .ui-box')) return;
        const canvas = this.canvas;
        if (!canvas) return;
        const r = canvas.getBoundingClientRect();
        // on phones held upright the whole game is turned 90 degrees
        let u, v, W, H;
        if (window.isPortraitDevice) { u = e.clientY - r.top; v = r.right - e.clientX; W = r.height; H = r.width; }
        else { u = e.clientX - r.left; v = e.clientY - r.top; W = r.width; H = r.height; }
        this.ray.setFromCamera(new THREE.Vector2(u / W * 2 - 1, -(v / H) * 2 + 1), this.camera);
        const hits = this.ray.intersectObjects(this.pads.flatMap(p => [p.top, p.base]), false);
        if (!hits.length) return;
        const i = hits[0].object.userData.node;
        if (i === this.cur && this.s === this.goal) this.confirm();
        else this.walkTo(i);
    }

    // ------------------------------------------------------------ the card at the bottom
    showCard() {
        const h = this.hud;
        if (!h.card) return;
        const n = NODES[this.cur], st = this.pads[this.cur].st || this.hooks.info(n.id);
        h.area.textContent = n.area;
        h.num.textContent = st.num;
        h.num.className = 'mc-num' + (st.tag === 'BOSS' ? ' boss' : DRILL_IDS.includes(n.id) ? ' drill' : '');
        h.name.textContent = st.open || st.soon ? st.name : '???';
        h.sub.textContent = st.soon ? 'Coming soon' : st.open ? st.sub + (st.tag ? ' · ' + st.tag : '') : 'Locked';
        h.best.innerHTML = st.open && !st.soon ? st.best : '';
        h.play.style.display = st.open && !st.soon ? '' : 'none';
        h.card.classList.remove('hidden');
    }
    hideCard() { if (this.hud.card) this.hud.card.classList.add('hidden'); }

    // ------------------------------------------------------------ every frame
    update(dt) {
        this.t += dt;
        const t = this.t;
        // the pack's leader walks along the route toward the goal
        const moving = this.s !== this.goal;
        if (moving) {
            const d = this.goal - this.s, stepLen = Math.min(Math.abs(d), SPEED * dt);
            this.s += Math.sign(d) * stepLen;
            // passing a node on the way updates which one we're at
            for (let i = 0; i < this.nodeS.length; i++) if (Math.abs(this.nodeS[i] - this.s) < 1) this.cur = i;
            if (Math.abs(this.goal - this.s) < 0.5) {
                this.s = this.goal; this.cur = this.target;
                this.showCard();
                if (sfx.click) sfx.click();
            }
        }
        const lead = this.posAt(this.s);
        if (lead.distanceTo(this.trail[0]) > 8) { this.trail.unshift(lead.clone()); if (this.trail.length > 400) this.trail.pop(); }
        this.line.forEach((dog, k) => {
            const p = k === 0 ? lead : this.trail[Math.min(this.trail.length - 1, Math.round(k * GAP / 8))].clone();
            if (dog.prev.lengthSq() === 0) dog.prev.copy(p).x -= 1;
            const dx = p.x - dog.prev.x, dz = p.z - dog.prev.z, walking = Math.hypot(dx, dz) > 0.4;
            if (walking) {
                const want = Math.atan2(-dz, dx);
                let diff = want - dog.w.rotation.y;
                diff = Math.atan2(Math.sin(diff), Math.cos(diff));
                dog.w.rotation.y += diff * Math.min(1, dt * 12);
            } else if (k === 0) {
                // standing still: turn three-quarters to the camera
                let diff = -0.5 - dog.w.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
                dog.w.rotation.y += diff * Math.min(1, dt * 4);
            }
            dog.w.position.copy(p);
            dog.prev.copy(p);
            const state = dog.kind === 'ferret' ? (walking ? 'run' : 'idle') : (walking ? 'walk' : 'stand');
            if (dog.m.userData.update) dog.m.userData.update(dt, state);
        });
        // the ring under the node we're on
        const n = NODES[this.cur], pad = this.pads[this.cur];
        this.ring.visible = !moving;
        this.ring.position.set(n.v.x, n.v.y + 26, n.v.z);
        this.ring.scale.setScalar(pad.r + 18 + Math.sin(t * 5) * 6);
        // a red open node pulses
        for (let i = 0; i < this.pads.length; i++) {
            const p = this.pads[i];
            if (p.st && p.st.open && !p.st.cleared && !p.soon) p.top.position.y = 20 + Math.abs(Math.sin(t * 3 + i)) * 8;
            else p.top.position.y = 20;
        }
        // waves, lava, boats
        this.waveMat.opacity = 0.55 + Math.sin(t * 1.4) * 0.25;
        for (const w of this.waves) { const k = Math.sin(t * 1.6 + w.userData.ph); w.scale.setScalar(0.8 + k * 0.25); w.position.y = 2 + k * 2; }
        this.dotMat.opacity = 0.45 + Math.sin(t * 3) * 0.3;
        for (const [i, l] of this.lava.entries()) l.material.color.setHSL(0.06 + Math.sin(t * 2 + i) * 0.015, 1, 0.58);
        for (const b of this.boats) {
            b.u = (b.u + b.speed * dt / b.len) % 1;
            const p = b.curve.getPointAt(b.u), tg = b.curve.getTangentAt(b.u);
            b.w.position.set(p.x, Math.sin(t * 1.8 + b.u * 40) * b.bob, p.z);
            b.w.rotation.y = Math.atan2(-tg.z, tg.x);
            b.w.rotation.z = Math.sin(t * 1.3 + b.u * 20) * 0.03;
        }
        for (const a of this.anim) a.userData.update(dt);
        // the news chopper circles its tower
        if (this.chopper.visible) {
            const a = t * 0.35, R = 520;
            const g = this.galaxy.position;
            this.chopper.position.set(g.x + Math.cos(a) * R, 820 + Math.sin(t * 0.9) * 20, g.z + Math.sin(a) * R * 0.8);
            this.chopper.rotation.y = -a - Math.PI / 2;     // nose along the circle
            this.chopper.rotation.z = -0.12;
            this.chopper.userData.update(dt);
            if (Math.random() < dt * 0.25) this.chopper.userData.flash();
        }
        // now and then the banner plane flies over, with a new line each time
        if (!this.plane.visible) {
            this.planeWait -= dt;
            if (this.planeWait <= 0) {
                this.plane.visible = true;
                this.plane.userData.setLine(pickBannerLine());
                this.plane.position.set(this.camLook.x - 4200, 950, this.camLook.z - 300 + Math.random() * 500);
            }
        } else {
            this.plane.position.x += 620 * dt;
            this.plane.rotation.set(0, 0, Math.sin(t * 0.8) * 0.05);
            this.plane.userData.update(dt);
            if (this.plane.position.x > this.camLook.x + 4600) { this.plane.visible = false; this.planeWait = 16 + Math.random() * 12; }
        }
        // the camera follows the pack from up high, behind and to the south
        if (this.bump > 0) this.bump -= dt;
        const look = new THREE.Vector3(Math.max(-3700, Math.min(3800, lead.x)), 0, Math.max(-2900, Math.min(2500, lead.z - 60)));
        this.camLook.lerp(look, this.snapCamera ? 1 : 1 - Math.exp(-dt * 3));
        this.snapCamera = false;
        const shake = this.bump > 0 ? Math.sin(t * 60) * 6 : 0, z = this.hooks.zoom || 1;
        this.camera.position.set(this.camLook.x + shake, 1750 * z, this.camLook.z + 2150 * z);
        this.camera.lookAt(this.camLook);
    }
    render(renderer) {
        this.canvas = renderer.domElement;
        const sz = renderer.getSize(new THREE.Vector2());
        const aspect = sz.x / Math.max(1, sz.y);
        if (Math.abs(this.camera.aspect - aspect) > 1e-3) { this.camera.aspect = aspect; this.camera.updateProjectionMatrix(); }
        renderer.render(this.scene, this.camera);
    }
    dispose() { this.leave(); disposeModel(this.scene); }
}
