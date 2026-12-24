// The overworld: a board-game map of the story for picking missions, in the
// spirit of the old platformer world maps. The pack (every dog unlocked so far,
// and Squiggly once he has joined) roams freely over it, from mailbox to mailbox, one
// for each level: the city's four districts, the broken river bridge, The Weekly Galaxy,
// then the desert and the cave, which leads to the maps under the ground: the
// crystal cave, and hell below it (undermaps.js, which builds on this class). Out
// in the north-east sea is a bonus island: a cave, a lighthouse and one grey
// stop, not joined to the paths yet (an easter egg for later).
// Ships sail round the islands, the banner plane flies over, and the Weekly
// Galaxy news chopper circles its tower once you've seen it in level 12.
// Squiggly rides on Bella's back. Before level 3 is beaten Bella is locked in a
// cage beside the path (between 3 and her drills), complaining. Between levels
// 10 and 12 Super Corg is off at the Weekly Galaxy on his own while the rest of
// the team crosses the bridge: the map shows them apart, and whichever node you
// pick, the group it belongs to walks there. Once 12 is beaten Super Corg flies
// over to the team on the desert side.
// Parts of the map you haven't got to in the story are shut off (BARRIERS, and the hole in
// the bridge), and open before your eyes when you come back from the level that clears them.
// Controls: the arrows or WASD, a stick, or the on-screen joystick walk; tap a mailbox or any
// spot to walk there. Next to a mailbox, its card comes up. The wheel or a pinch zooms.
//
// It has its own scene and camera; game.js renders it while gameState is 'MAP'.
// game.js passes hooks:
//   info(id)   -> { open, cleared, medal, soon, num, name, sub, tag, best, go (words for the button, if not PLAY) }
//   unlocks()  -> { progress (levels beaten), bella, herc, allie, ferret, chopper, bridgeFixed }
//   play(id)   start that node's level or drills
//   back()     back to the main menu
// Node ids: 'train', 1-18, the drills 'bella' 'herc' 'allie' 'throw', and the
// way down, 'cave'.
import * as THREE from 'three';
import { toon, noOutline, basic, G, S, B, Cy, Co, Rod, Tor, addOutlines, disposeModel } from './toon.js';
import { buildCorgi, buildBella, buildHercules, buildAllie, buildTree, buildMailTruck, bubbleTexture } from './models.js';
import { facadeTex, FACADE_COUNT } from './textures.js';
import { buildFerret } from './bridge3d.js';
import { desertReady, hasMeshy, MESHY_DESERT } from './meshy.js';
import { glowMats, animated, nightOnly, LANDMARKS, BACKDROP_MID, MESHY_FRONT, MESHY_MID, buildWeeklyGalaxy, buildCorgiHouse, buildMailDepot } from './buildings3d.js';
import { buildLiner, buildFreighter, buildTugboat, buildBannerPlane, pickBannerLine, buildNewsChopper } from './vehicles3d.js';
import { buildGiza, buildSphinx, buildObelisk, buildPalm, buildDune, buildMonument } from './desert3d.js';
import { buildCrystalCluster } from './underworld3d.js';
import { Roam, Barrier, MapStick, buildStop, seeThrough, peek } from './roam.js';
import { sfx } from './sfx.js';

export const LAND_Y = 40;          // top of the land (the sea is at 0)
const DECK_Y = 130;         // the bridge deck
const WATER = 0x6FA6B4;
const SPEED = 640;          // how fast the pack walks, units a second
const GAP = 150;            // spacing between dogs in the line
const REACH = 190;          // this close to a mailbox, its card comes up

export function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- the land
// Coastlines in map coordinates (x east, z south), smoothed into curves.
const COASTS = {
    main: [[-5600, -3900], [900, -3900], [1000, -2600], [720, -1800], [900, -1000], [1000, -300], [800, 300], [520, 900], [320, 1600], [220, 2300],
        [-300, 2750], [-900, 2650], [-1220, 2000], [-1320, 1200], [-1600, 720], [-2100, 700], [-2500, 1100], [-2700, 1800], [-3300, 2250], [-5600, 2500]],
    desert: [[2000, -150], [2700, -620], [3700, -560], [4800, -430], [5800, -150], [6500, 600], [6750, 1700], [6450, 2800], [5600, 3500], [4400, 3850], [3200, 3800], [2200, 3400], [1550, 2600], [1400, 1500], [1700, 500]],
    isle: [[2250, -2400], [2650, -3150], [3600, -3350], [4450, -2850], [4550, -1900], [3950, -1320], [2950, -1300], [2350, -1700]],
};
export function coast(points, seed, n) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
    const r = rng(seed);
    return curve.getSpacedPoints(n).slice(0, -1).map(p => [p.x + (r() - 0.5) * 40, p.z + (r() - 0.5) * 40]);
}
// Is (x, z) inside the outline? Asked hundreds of thousands of times while a map is built, so each
// outline's edges are sorted into strips from north to south the first time, and only those in the
// point's own strip are looked at.
const STRIPS = 128, strips = new WeakMap();
function stripsOf(poly) {
    let z0 = Infinity, z1 = -Infinity;
    for (const [, z] of poly) { if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const k = STRIPS / (z1 - z0 || 1), rows = Array.from({ length: STRIPS + 1 }, () => []);
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, zi] = poly[i], [xj, zj] = poly[j];
        for (let r = Math.floor((Math.min(zi, zj) - z0) * k), last = Math.floor((Math.max(zi, zj) - z0) * k); r <= last; r++) rows[r].push(xi, zi, xj, zj);
    }
    const s = { z0, z1, k, rows };
    strips.set(poly, s);
    return s;
}
export function inPoly(x, z, poly) {
    const s = strips.get(poly) || stripsOf(poly);
    if (z < s.z0 || z > s.z1) return false;
    const e = s.rows[Math.floor((z - s.z0) * s.k)];
    let inside = false;
    for (let i = 0; i < e.length; i += 4) {
        const xi = e[i], zi = e[i + 1], zj = e[i + 3];
        if ((zi > z) !== (zj > z) && x < (e[i + 2] - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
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
// The stops, in story order (the order the arrows step through them).
const NODES = [
    { id: 'train', p: [-4050, -2550], area: 'THE STREET' },
    { id: 1, p: [-3350, -2650], area: 'THE STREET' },
    { id: 2, p: [-2650, -2250], area: 'THE STREET' },
    { id: 3, p: [-1950, -2650], area: 'THE STREET' },
    { id: 'bella', p: [-1250, -2250], area: 'THE STREET' },
    { id: 4, p: [-1800, -1500], area: 'SORTING DISTRICT' },
    { id: 5, p: [-2700, -1250], area: 'SORTING DISTRICT' },
    { id: 6, p: [-3650, -1050], area: 'SORTING DISTRICT' },
    { id: 'herc', p: [-3950, -250], area: 'OLD TOWN' },
    { id: 7, p: [-3650, 650], area: 'OLD TOWN' },
    { id: 8, p: [-3150, 1450], area: 'OLD TOWN' },
    { id: 'allie', p: [-2000, 250], area: 'THE LONG NIGHT' },
    { id: 9, p: [-700, 1750], area: 'THE LONG NIGHT' },
    { id: 10, p: [-150, 700], area: 'THE LONG NIGHT' },
    { id: 11, p: [1348, -253], area: 'THE RIVER BRIDGE' },
    { id: 'throw', p: [330, -780], area: 'THE WEEKLY GALAXY' },
    { id: 12, p: [480, -1330], area: 'THE WEEKLY GALAXY' },
    { id: 13, p: [2700, 400], area: 'THE DESERT' },
    { id: 14, p: [2800, 1650], area: 'THE DESERT' },
    // room for the rest of the desert's levels: grey 'coming soon' stops until game.js has a level for them
    { id: 15, p: [3000, 2880], area: 'THE DESERT' },
    { id: 16, p: [4250, 3080], area: 'THE DESERT' },
    { id: 17, p: [4950, 2020], area: 'THE DESERT' },
    { id: 18, p: [4900, 700], area: 'THE DESERT' },
    { id: 'cave', p: [5950, 1700], area: 'THE CAVE', label: '▼' },
];
// Corners where the paths meet, with no stop of their own: the city end of the
// bridge, and its far end on the edge of the desert (where the team waits for
// Super Corg after level 11).
const JUNCTIONS = { J: [940, -290], E: [1960, -200] };
// The paths: [from, to, corners on the way]. They form a tree: the tower is a
// spur off the bridgehead, so the team crosses straight over to the desert.
const EDGES = [
    ['train', '1'], ['1', '2'], ['2', '3'], ['3', 'bella'], ['bella', '4', [[-1250, -1800]]], ['4', '5'], ['5', '6'],
    ['6', 'herc'], ['herc', '7'], ['7', '8'], ['8', 'allie', [[-2850, 650]]], ['allie', '9', [[-1050, 850]]], ['9', '10'],
    ['10', 'J', [[620, -60]]], ['J', '11'], ['11', 'E'],
    ['J', 'throw', [[640, -440]]], ['throw', '12'],
    ['E', '13', [[2250, 60]]], ['13', '14'], ['14', '15', [[2780, 2300]]], ['15', '16', [[3600, 3130]]], ['16', '17', [[4850, 2750]]], ['17', '18'], ['18', 'cave', [[5350, 720], [5800, 1100]]],
];
// What shuts off the parts of the map you haven't reached (roam.js). after: the level that opens it,
// needs: the first stop behind it.
// line: right across the land, from water to water or to another line; gate: where the road goes through.
const BARRIERS = [
    { id: 'sorting', after: 3, needs: 4, kind: 'post', gate: [-1235, -1900], line: [[-6300, -1800], [-4300, -2090], [-3300, -2010], [-2500, -1980], [-700, -1900]] },
    { id: 'oldtown', after: 6, needs: 'herc', kind: 'post', gate: [-3810, -650], line: [[-6300, -740], [-2450, -650]] },
    { id: 'longnight', after: 8, needs: 'allie', kind: 'post', gate: [-2450, 440], line: [[-700, -650], [-2450, -650], [-2450, 1400]] },
    { id: 'river', after: 10, needs: 11, kind: 'post', gate: [430, 100], line: [[-700, -4700], [-700, -650], [-100, -250], [430, 100], [1250, 620]] },
    { id: 'tombs', after: 14, needs: 15, kind: 'cat', gate: [2785, 2260], line: [[900, 2260], [3400, 2260], [3560, 1720], [4260, 620], [4260, -1000]] },
    { id: 'cave', after: 18, needs: 'cave', kind: 'tomb', gate: [5520, 850], line: [[5520, -900], [5520, 1300], [5640, 2300], [7500, 2420]] },
];
// the bonus island: its cave, the grey stop you come out to, and the lighthouse
const ISLE = { cave: [3350, -2700], out: [3335, -2530], stop: [3100, -1850], light: [4250, -2000] };
const CORG_NODES = ['throw', '12'];     // Super Corg's own stops while he's away from the team
const BELLA_LINES = ['Help! What\'s going on?!', 'I need a snack. Like, NOW.', 'This cage is SO not my aesthetic.', 'Somebody call my groomer!',
    'These bars are giving prison.', 'Corg? Bestie? Anyone??', 'I did NOT sign up for this. Periodt.', 'Is that a treat? Gimme!', 'Let me OUT, I have a brunch!'];
const DRILL_IDS = ['train', 'bella', 'herc', 'allie', 'throw'];
const CAVE = [6200, 1380];             // the cave mouth
// parks: [x, z, radius] (trees, no buildings)
const PARKS = [[-4750, -500, 420], [-2350, 300, 300], [-500, 1250, 300], [-3700, 2000, 360], [-4800, -3250, 380]];

export function textTex(str, size, fill, stroke) {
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
export function fit(obj, w, h) {
    const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3());
    const k = h ? h / size.y : w / Math.max(size.x, 1);
    obj.scale.multiplyScalar(k);
    const wrap = new THREE.Group();
    wrap.add(obj);
    obj.position.y -= box.min.y * k;
    return wrap;
}

// Merge every mesh under root (which must sit at the origin, unparented) into one
// mesh per material, in root's own space. Things that can't be merged (sprites,
// instanced meshes) and anything marked userData.keep (with its children) are
// moved across as they are. Returns a group holding the lot.
function dropArray() { this.array = null; }
function noRay() {}      // (out here: made inside bake, it would keep all of bake's working data in memory)
// the ball round a list of corners
function ballRound(p) {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { const v = p[i + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    const [x, y, z] = lo.map((v, k) => (v + hi[k]) / 2);
    let r = 0;
    for (let i = 0; i < p.length; i += 3) r = Math.max(r, (p[i] - x) ** 2 + (p[i + 1] - y) ** 2 + (p[i + 2] - z) ** 2);
    return new THREE.Sphere(new THREE.Vector3(x, y, z), Math.sqrt(r));
}
const NM = new THREE.Matrix3();
let corners = new Float32Array(6 * 4096);      // a shape's corners once they're moved into place: x, y, z and which way each faces
// writes one shape (or one material's share of it) into the merged arrays, from corner number `at` on
function bakePart({ g, mw, start, count }, pos, nrm, uv, at) {
    const P = g.attributes.position, N = g.attributes.normal, U = uv && g.attributes.uv, ix = g.index && g.index.array, e = mw.elements, n = NM.getNormalMatrix(mw).elements;
    if (corners.length < P.count * 6) corners = new Float32Array(P.count * 6);
    const c = corners;
    // (each corner is moved once, however many triangles share it)
    for (let i = 0, k = 0; i < P.count; i++, k += 6) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
        c[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; c[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; c[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        if (!N) { c[k + 3] = 0; c[k + 4] = 1; c[k + 5] = 0; continue; }
        const a = N.getX(i), b = N.getY(i), d = N.getZ(i);
        const nx = n[0] * a + n[3] * b + n[6] * d, ny = n[1] * a + n[4] * b + n[7] * d, nz = n[2] * a + n[5] * b + n[8] * d, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        c[k + 3] = nx / l; c[k + 4] = ny / l; c[k + 5] = nz / l;
    }
    for (let i = 0, o = at * 3; i < count; i++, o += 3) {
        const v = ix ? ix[start + i] : start + i, k = v * 6;
        pos[o] = c[k]; pos[o + 1] = c[k + 1]; pos[o + 2] = c[k + 2];
        nrm[o] = c[k + 3]; nrm[o + 1] = c[k + 4]; nrm[o + 2] = c[k + 5];
        if (U) { uv[(at + i) * 2] = U.getX(v); uv[(at + i) * 2 + 1] = U.getY(v); }
    }
}
export function bake(root) {
    const job = bakeSteps(root);
    for (;;) { const s = job.next(); if (s.done) return s.value; }
}
// (the same, a material at a time: `yield` lets something else have a go in between)
function* bakeSteps(root) {
    root.updateMatrixWorld(true);
    const out = new THREE.Group(), buckets = new Map(), keep = [];
    const walk = (o) => {
        if (!o.visible) return;
        const vc = o.isMesh && (o.geometry.attributes.color || [].concat(o.material).some(m => m.vertexColors));     // vertex colours aren't merged
        if (o !== root && (vc || o.userData.keep || o.isSprite || o.isInstancedMesh || o.isLine || o.isPoints || o.isSkinnedMesh)) { keep.push(o); return; }
        if (o.isMesh) {
            const g = o.geometry, mats = Array.isArray(o.material) ? o.material : null;
            const groups = mats && g.groups.length ? g.groups : [{ start: 0, count: Infinity, materialIndex: 0 }];
            const n = (g.index || g.attributes.position).count;
            for (const gr of groups) {
                const m = mats ? mats[gr.materialIndex] : o.material, count = Math.min(n, gr.start + gr.count) - gr.start;
                if (count <= 0 || !m) continue;
                let b = buckets.get(m);
                if (!b) buckets.set(m, b = { parts: [], n: 0, hull: !!o.userData.isHull });
                b.parts.push({ g, mw: o.matrixWorld, start: gr.start, count });
                b.n += count;
            }
        }
        for (const c of o.children) walk(c);
    };
    walk(root);
    for (const [m, b] of buckets) {
        const pos = new Float32Array(b.n * 3), nrm = new Float32Array(b.n * 3), uv = b.hull ? null : new Float32Array(b.n * 2);
        let at = 0;
        for (const p of b.parts) { bakePart(p, pos, nrm, uv, at); at += p.count; }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
        if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        geo.boundingSphere = ballRound(pos);
        // the graphics card has its own copy: let go of this one (if the card loses it, game.js builds a new map)
        for (const a of Object.values(geo.attributes)) a.onUpload(dropArray);
        const mesh = new THREE.Mesh(geo, m);
        if (b.hull) { mesh.userData.isHull = true; mesh.raycast = noRay; }
        out.add(mesh);
        yield;
    }
    for (const o of keep) { const mw = o.matrixWorld.clone(); out.add(o); mw.decompose(o.position, o.quaternion, o.scale); }
    return out;
}

export class Overworld {
    constructor(hooks) {
        this.hooks = hooks;
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(WATER);
        this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 150, 30000);
        this.camTarget = new THREE.Vector3();
        this.camLook = new THREE.Vector3();
        this.anim = [];             // things with userData.update(dt)
        this.t = 0;
        this.solids = [];           // what the dogs can't walk through: { x, z, hx, hz (half its size), h }
        this.initHud();
        // the rest is made a bit at a time by work(), so the page doesn't freeze meanwhile
        this.ready = false;
        this.steps = 0;             // how many bits are done
        this.warmed = false;
        this.job = this.make();
    }
    // get on with making the map, for about ms milliseconds (one bit at least). Returns true once it's ready.
    // renderer: to get its shaders made as well
    work(ms, renderer) {
        const until = performance.now() + ms, lists = [glowMats, animated, nightOnly];
        this.renderer = renderer;
        while (!this.ready) {
            const had = lists.map(l => l.length);
            const { done, value } = this.job.next();
            if (value !== 'wait') this.steps++;
            // the buildings signed up for the street's night lights and waving flags, which aren't for the
            // map: off those lists again, or they'd keep this whole map in memory after it's gone
            lists.forEach((l, i) => { l.length = had[i]; });
            if (done) { this.ready = true; this.job = null; }
            if (value === 'wait' || performance.now() >= until) break;
        }
        return this.ready;
    }
    *make() {
        yield* this.build();
        yield* this.buildRoam();
        yield;
        // (some phones can make the shaders in the background)
        const R = this.renderer;
        if (!R) return;
        const mats = [...R.compile(this.scene, this.camera)], making = (m) => { const p = R.properties.get(m).currentProgram; return p && !p.isReady(); };
        for (const end = performance.now() + 4000; mats.some(making) && performance.now() < end;) yield 'wait';
    }
    // Once it's ready, and nobody is looking at it yet: sends everything to the graphics card, a few things
    // each call, so the first look at it doesn't stutter. They're drawn into one corner pixel, and the
    // caller draws the real picture over that in the same frame.
    warmUp(renderer) {
        this.renderer = renderer;
        if (!this.warming) this.warming = this.warm();
        this.warmed = this.warming.next().done;
    }
    *warm() {
        const LAYER = 7, all = [], lights = [], cam = new THREE.PerspectiveCamera(34, 1, 150, 30000);
        this.scene.updateMatrixWorld(true);
        this.scene.traverse(o => { if (o.isLight) lights.push(o); else if (o.isMesh || o.isSprite || o.isPoints || o.isLine) all.push(o); });
        cam.position.set(0, 1750, 2150);
        cam.lookAt(0, 0, 0);
        cam.layers.set(LAYER);
        for (let i = 0; i < all.length;) {
            const some = [];
            for (let n = 0; i < all.length && some.length < 40 && n < 60000; i++) { some.push(all[i]); n += all[i].geometry.attributes.position.count; }
            const shown = [...this.scene.children, ...some].map(o => [o, o.visible, o.frustumCulled]);
            for (const o of [...lights, ...some]) o.layers.enable(LAYER);
            for (const [o] of shown) { o.visible = true; o.frustumCulled = false; }
            const r = this.renderer, size = r.getSize(new THREE.Vector2());
            this.scene.matrixWorldAutoUpdate = false;       // (nothing has moved)
            r.setViewport(0, 0, 1, 1);
            r.render(this.scene, cam);
            this.scene.matrixWorldAutoUpdate = true;
            r.setViewport(0, 0, size.x, size.y);
            for (const [o, v, f] of shown) { o.visible = v; o.frustumCulled = f; }
            for (const o of [...lights, ...some]) o.layers.disable(LAYER);
            yield;
        }
    }
    get backLabel() { return '◀ MENU'; }
    // what this map is made of (undermaps.js has its own for the cave and hell)
    get nodes() { return NODES; }
    get paths() {
        return { junctions: { ...JUNCTIONS, isleOut: ISLE.out, isleStop: ISLE.stop }, edges: EDGES.concat([['isleOut', 'isleStop']]),
            loose: ['isleOut'],         // the island's path isn't joined to the rest (yet)
            branches: [], road: 0xF4E4BE, dash: 0x6B4B44 };
    }
    // (a generator, like the other steps with a * here: each `yield` is a place to stop for a moment)
    *build() {
        this.fullDesert = desertReady();        // (if not, game.js builds the map again once it's all in)
        this.coasts = {};
        for (const k of Object.keys(COASTS)) this.coasts[k] = coast(COASTS[k], k.length * 31, k === 'main' ? 220 : 120);
        this.lights();
        this.buildSea();
        this.buildLand();
        this.buildBridge();
        this.foot = [];             // footprints of everything placed on the land: {x, z, r}
        this.statics = this.statics || new THREE.Group();   // still things, merged into a few meshes once built (bakeStatic)
        yield;
        this.buildPath();
        yield;
        this.buildPads();
        yield;
        yield* this.buildCity();
        this.buildCage();
        yield;
        yield* this.buildShops();
        this.buildCityFill();
        yield;
        yield* this.buildDesert();
        this.buildCave();
        this.buildIsle();
        yield;
        this.buildTrees();
        yield;
        yield* this.bakeStatic();
        yield* this.buildBoats();
        yield* this.buildPack();
    }
    // the card, the buttons, and taps
    initHud() {
        this.near = -1;             // the mailbox the pack is standing at
        this.hud = {
            root: document.getElementById('map-hud'), area: document.getElementById('map-area'), card: document.getElementById('map-card'),
            num: document.getElementById('mc-num'), name: document.getElementById('mc-name'), sub: document.getElementById('mc-sub'),
            best: document.getElementById('mc-best'), play: document.getElementById('mc-play'), back: document.getElementById('map-back-btn'),
        };
        this.gone = new AbortController();      // takes the button handlers away again (dispose)
        const until = { signal: this.gone.signal };
        if (this.hud.play) this.hud.play.addEventListener('click', () => this.confirm(), until);
        this.hud.next = document.getElementById('map-next');
        if (this.hud.next) this.hud.next.addEventListener('click', () => { if (this.active && this.nextStop >= 0) this.walkTo(this.nextStop); }, until);
        this.stick = new MapStick(document.getElementById('map-stick'));
        this.padStick = { x: 0, y: 0 };         // a controller's (game.js keeps it up to date)
        this.held = new Set();                  // the arrow keys that are down
        const WALK = { ArrowRight: 'r', KeyD: 'r', ArrowLeft: 'l', KeyA: 'l', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
        this.onKey = (e) => { const k = WALK[e.code]; if (k) { if (e.type === 'keydown') this.held.add(e.code); else this.held.delete(e.code); } };
        this.onBlur = () => this.held.clear();
        if (this.hud.root && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) this.hud.root.classList.add('touch');
        const back = this.hud.back;
        if (back) back.addEventListener('click', () => { if (this.active) this.hooks.back(); }, until);
        this.ray = new THREE.Raycaster();
        this.userZoom = 1;
        // taps walk, the wheel and a pinch zoom
        this.touches = new Map();
        this.onDown = (e) => { this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); if (this.touches.size > 1) this.pinched = true; };
        this.onMove = (e) => {
            const t = this.touches.get(e.pointerId);
            if (!t) return;
            if (this.touches.size === 2) {
                const [a, b] = [...this.touches.values()];
                const d0 = Math.hypot(a.x - b.x, a.y - b.y);
                t.x = e.clientX; t.y = e.clientY;
                const d1 = Math.hypot(a.x - b.x, a.y - b.y);
                if (d0 > 0 && d1 > 0) this.zoomBy(d0 / d1);
            } else { t.x = e.clientX; t.y = e.clientY; }
        };
        this.onUp = (e) => {
            const t = this.touches.get(e.pointerId);
            this.touches.delete(e.pointerId);
            if (!t) return;
            if (!this.pinched && Math.hypot(t.x - t.x0, t.y - t.y0) < 14) this.pointer(e);
            if (this.touches.size === 0) this.pinched = false;
        };
        this.onWheel = (e) => { if (!this.active) return; this.zoomBy(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004)); e.preventDefault(); };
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
        // each mark is two little arcs, all drawn as one instanced mesh
        const geo = new THREE.TorusGeometry(26, 3, 4, 12, Math.PI).rotateX(-Math.PI / 2);
        for (let i = 0; i < 200; i++) {
            const x = -5600 + r() * 13600, z = -3800 + r() * 8800;
            if (this.onLand(x, z, 120)) continue;
            this.waves.push({ x, z, ph: r() * 6 });
        }
        this.waveMesh = new THREE.InstancedMesh(geo, this.waveMat, this.waves.length * 2);
        this.waveMesh.frustumCulled = false;
        this.scene.add(this.waveMesh);
        this.waveObj = new THREE.Object3D();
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
        const looks = { main: [0x9DC47B, 0x8C6A4C], desert: [0xEACB89, 0xB98A57], isle: [0xB3AE8C, 0x7A6A5E] };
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
        this.planks.userData.keep = true;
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
        (this.statics = this.statics || new THREE.Group()).add(g);
    }

    // ------------------------------------------------------------ the paths
    buildPath() {
        this.pos = {};              // map position of every stop and junction, by key
        this.nodes.forEach(n => { n.key = String(n.id); n.v = new THREE.Vector3(n.p[0], this.groundY(n.p[0], n.p[1]), n.p[1]); this.pos[n.key] = n.v; });
        const plan = this.paths;
        for (const [k, [x, z]] of Object.entries(plan.junctions)) this.pos[k] = new THREE.Vector3(x, this.groundY(x, z), z);
        this.edges = [];
        this.allPts = [];
        for (const [a, b, via, under] of plan.edges) {
            const ctrl = [this.pos[a], ...(via || []).map(([x, z]) => new THREE.Vector3(x, 0, z)), this.pos[b]].map(v => new THREE.Vector3(v.x, 0, v.z));
            const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal', 0.3);
            const k = Math.max(2, Math.ceil(curve.getLength() / 20));
            const pts = curve.getSpacedPoints(k).map(p => { p.y = under ? 6 : this.groundY(p.x, p.z) + 3; return p; });
            const e = { a, b, pts, under: !!under, branch: plan.branches.includes(a + '-' + b) };
            this.edges.push(e);
            if (!under) this.allPts.push(...pts);
        }
        // draw them: a cream road with dark dashes (glowing embers underground)
        const road = [], dashes = [], dots = [];
        for (const e of this.edges) {
            const P = e.pts;
            for (let j = 0; j < P.length - 1; j++) {
                const a = P[j], b = P[j + 1];
                if (e.under) { if (j % 3 === 0) dots.push(a); continue; }
                road.push([a, b]);
                if (j % 3 === 0) dashes.push([a, b]);
            }
        }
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
        const roadMat = noOutline(toon(plan.road, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
        this.scene.add(new THREE.Mesh(rg, roadMat));
        const dashGeo = new THREE.BoxGeometry(26, 3, 9);
        const dm = new THREE.InstancedMesh(dashGeo, noOutline(toon(plan.dash, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 })), dashes.length);
        const o = new THREE.Object3D();
        dashes.forEach(([a, b], i) => {
            o.position.copy(a).add(b).multiplyScalar(0.5); o.position.y += 4;
            o.rotation.set(0, -Math.atan2(b.z - a.z, b.x - a.x), 0);
            o.updateMatrix(); dm.setMatrixAt(i, o.matrix);
        });
        this.scene.add(dm);
        this.dotMat = noOutline(basic(0xFF6A3A, { transparent: true, opacity: 0.7 }));
        const em = new THREE.InstancedMesh(new THREE.SphereGeometry(11, 8, 6), this.dotMat, dots.length);
        dots.forEach((p, i) => { o.position.copy(p); o.rotation.set(0, 0, 0); o.scale.set(1, 0.4, 1); o.updateMatrix(); em.setMatrixAt(i, o.matrix); });
        this.scene.add(em);
    }
    makeRoute(pts, from, to) {
        const cum = [0];
        for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
        return { pts, cum, len: cum[cum.length - 1], s: 0, from, to };
    }
    routeAt(r, s) {
        s = Math.max(0, Math.min(r.len, s));
        let lo = 0, hi = r.cum.length - 1;
        if (hi === 0) return r.pts[0].clone();
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.cum[m] <= s) lo = m; else hi = m; }
        const span = r.cum[hi] - r.cum[lo] || 1;
        return r.pts[lo].clone().lerp(r.pts[hi], (s - r.cum[lo]) / span);
    }

    // ------------------------------------------------------------ where you can walk
    get barriers() { return BARRIERS; }
    merge(root) { return bake(root); }
    *buildRoam() {
        this.roam = new Roam(this);
        yield;
        this.gates = this.barriers.map(d => new Barrier(this, d));
        for (const g of this.gates) { g.build(); this.roam.barriers.push(g); yield; }
        // the bridge, till the hole is planked over
        this.roam.holes.push((x, z) => { const b = bridgeT(x, z); return this.planks && !this.planks.visible && b.d < 120 && b.t > BR_GAP[0] - 0.05 && b.t < BR_GAP[1] + 0.05; });
        // and Bella's cage, while she's in it
        this.roam.holes.push((x, z) => !!this.cage && this.cage.g.visible && Math.hypot(x - this.cageAt[0], z - this.cageAt[1]) < 165);
        this.roam.refresh();
    }
    buildPads() {
        this.pads = this.nodes.map((n, i) => {
            const drill = DRILL_IDS.includes(n.id), soon = !!this.hooks.info(n.id).soon;
            const g = G(this.scene, n.v.x, n.v.y, n.v.z);
            const r = drill ? 54 : 78;
            const label = n.label ? n.label : n.id === 'train' ? '★' : drill ? { bella: '3.5', herc: '6.5', allie: '8.5', throw: '11.5' }[n.id] : String(n.id);
            const tex = textTex(label, 256, '#FFF8EA', '#5E2C2C');
            const way = !!n.label;       // (a way to another map: a round stone in the ground, not a mailbox)
            if (way) {
                const mat = toon(0xA49A92, { unique: true });
                const base = Cy(g, toon(0x6B4B44), r + 8, r + 12, 14, 0, 7, 0, 28), top = Cy(g, mat, r, r + 4, 16, 0, 20, 0, 28);
                const dec = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.6, r * 1.6), noOutline(basic(0xffffff, { map: tex, transparent: true, depthWrite: false })));
                dec.rotation.x = -Math.PI / 2;
                dec.position.y = 29;
                g.add(dec);
                addOutlines(g);
                top.userData.node = base.userData.node = i;
                return { g, r, drill, soon, way, hits: [top, base], mat, box: null };
            }
            // beside the road, on whichever side has the most room (further north, so the dogs don't stand in front of it)
            const deck = this.bridgeAt && this.bridgeAt(n.v.x, n.v.z);
            let at = [0, -104], most = -1;
            if (deck) at = [0, -40];
            else for (const a of [0, 0.5, -0.5, 1, -1, 1.4, -1.4]) {
                const x = Math.sin(a) * 112, z = -Math.cos(a) * 104;
                let room = 90 - Math.abs(a) * 8;
                for (const p of this.allPts) room = Math.min(room, Math.hypot(p.x - n.v.x - x, p.z - n.v.z - z) - Math.abs(a) * 8);
                if (room > most) { most = room; at = [x, z]; }
            }
            const box = buildStop(tex, drill);
            box.g.position.set(at[0], 0, at[1]);
            g.add(box.g);
            const spot = new THREE.Mesh(new THREE.CircleGeometry(r, 32), noOutline(basic(0xFFF3C8, { transparent: true, opacity: 0.4, depthWrite: false })));
            spot.rotation.x = -Math.PI / 2; spot.position.y = 6;
            g.add(spot);
            if (!deck) this.solids.push({ x: n.v.x + at[0], z: n.v.z + at[1], hx: 14, hz: 14, h: 150 });
            const hits = [];
            box.g.traverse(o => { if (o.isMesh && !o.userData.isHull) { o.userData.node = i; hits.push(o); } });
            return { g, r, drill, soon, way, hits, box, spot };
        });
        // a ring that pulses round the node the pack is standing on
        this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 6, 40), noOutline(basic(0xFFF3C8, { transparent: true, opacity: 0.9 })));
        this.ring.rotation.x = -Math.PI / 2;
        this.scene.add(this.ring);
        // and an arrow bobbing over the next one to do
        this.arrow = new THREE.Group();
        const pt = Co(this.arrow, 0xE8B84A, 34, 58, 0, 0, 0, 4); pt.rotation.x = Math.PI;
        B(this.arrow, 0xE8B84A, 26, 40, 26, 0, 44, 0);
        addOutlines(this.arrow);
        this.scene.add(this.arrow);
    }
    bridgeAt(x, z) { const b = bridgeT(x, z); return b.d < 90 && b.t > 0.05 && b.t < 0.95; }
    refreshPads() {
        const MEDAL = { gold: 0xE8B84A, silver: 0xCBD0D6, bronze: 0xC98A5A };
        this.nodes.forEach((n, i) => {
            const st = this.hooks.info(n.id), pad = this.pads[i];
            pad.st = st;
            const c = pad.soon ? 0x8E8290 : !st.open ? 0xA49A92 : st.cleared ? (pad.drill ? 0x7FB09D : (MEDAL[st.medal] || 0xE8B84A)) : pad.drill ? 0x5E9C8A : 0xD9646B;
            if (pad.box) { pad.box.set(st, c); pad.spot.visible = !!st.open; } else pad.mat.color.setHex(c);
        });
    }

    // ------------------------------------------------------------ buildings
    place(obj, x, z, opts) {
        opts = opts || {};
        if (opts.clear) [x, z] = this.nudge(x, z, opts.clear);
        const w = fit(obj, opts.w, opts.h);
        if (opts.ry) w.rotation.y = opts.ry;
        const sz = new THREE.Box3().setFromObject(w).getSize(new THREE.Vector3());
        const hw = Math.max(sz.x, sz.z) / 2;
        // too tall to stand between the camera and a stop or the path? find a spot nearby where it isn't
        if (opts.y == null && this.maxHeightAt(x, z, hw) < sz.y) [x, z] = this.findSpot(x, z, hw, sz.y);
        w.position.set(x, opts.y != null ? opts.y : this.groundY(x, z) - (opts.sink || 0), z);
        // still things get merged with the rest of the scenery; moving ones stay as they are
        (obj.userData.update || opts.live ? this.scene : this.statics).add(w);
        this.foot.push({ x, z, r: hw });
        if (obj.userData.update) this.anim.push(obj);
        const k = opts.solid;       // (how much of it is in the way: a palm is only its trunk)
        if (k !== 0) this.solids.push({ x, z, hx: k ? k : sz.x * 0.46, hz: k ? k : sz.z * 0.46, h: sz.y });
        return w;
    }
    // the tallest a thing hw wide can be at x, z without hiding the path behind it
    // (the camera looks north, down at about 40 degrees: it rises 1 for every 1.23 south)
    maxHeightAt(x, z, hw) {
        let h = Infinity;
        for (let i = 0; i < this.allPts.length; i += 2) {
            const p = this.allPts[i];
            if (p.z >= z || Math.abs(p.x - x) > hw + 70) continue;
            h = Math.min(h, (z - p.z - hw - 60) / 1.23);
        }
        return h;
    }
    findSpot(x, z, hw, h, from = 120) {
        const home = this.onLand(x, z);
        for (let rad = from; rad < 2400; rad += 120) for (let k = 0; k < 16; k++) {
            const a = k / 16 * Math.PI * 2, cx = x + Math.cos(a) * rad, cz = z + Math.sin(a) * rad;
            if (this.onLand(cx, cz) !== home || [[hw, 0], [-hw, 0], [0, hw], [0, -hw]].some(([dx, dz]) => this.onLand(cx + dx, cz + dz) !== home)) continue;
            if (this.nearPath(cx, cz, hw + 70) || this.nodes.some(n => Math.hypot(n.p[0] - cx, n.p[1] - cz) < hw + 150)) continue;
            if (this.foot.some(f => Math.hypot(f.x - cx, f.z - cz) < f.r + hw)) continue;
            if (this.maxHeightAt(cx, cz, hw) >= h) return [cx, cz];
        }
        return [x, z];
    }
    landmark(id, x, z, w) {
        const L = LANDMARKS.find(l => l.id === id) || BACKDROP_MID.find(l => l.id === id);
        if (L) this.place(L.build(), x, z, { w: w || 380, clear: (w || 380) * 0.55 + 70 });
    }
    // slide a spot away from the path (and the nodes) until it's r clear of them
    nudge(x, z, r) {
        for (let k = 0; k < 40; k++) {
            let best = null, bd = r;
            for (let i = 0; i < this.allPts.length; i += 2) { const p = this.allPts[i], d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
            if (!best) break;
            const dx = x - best.x, dz = z - best.z, d = Math.hypot(dx, dz) || 1;
            x += dx / d * 40; z += dz / d * 40;
        }
        return [x, z];
    }
    *buildCity() {
        // the street (Super Corg): home, the diner block, Meg's and the gym
        this.place(buildCorgiHouse() || this.buildHouse(), -4450, -2900, { w: 260 });
        yield;
        for (const l of [['koppies_diner', -2950, -3150, 598], ['megs', -2300, -2900, 494], ['gym', -3700, -1950, 442]]) { this.landmark(...l); yield; }
        // the sorting district (Bella): Cap Uthoff's, Big Jack's, Charlotte's, and the mail depot
        for (const l of [['uthoff', -750, -1450, 468], ['bigjacks', -2250, -800, 442], ['charlottes', -2850, -1850, 442]]) { this.landmark(...l); yield; }
        this.place((BACKDROP_MID.find(l => l.id === 'gotmilk')).build(), -1600, -3150, { h: 400, clear: 220 });
        this.place(buildMailDepot() || this.buildDepot(), -4250, -1450, { w: 380, clear: 280 });
        for (const [x, z, ry] of [[-3900, -1250, 0.3], [-4500, -1000, -0.4]]) { const t = buildMailTruck(false); delete t.userData.update; this.place(t, x, z, { w: 190, ry }); yield; }   // parked: no need to animate
        // old town (Hercules): the church, the antique shop, Sugar & Sash
        for (const l of [['church', -4650, 250, 442], ['antiques', -3050, 900, 442], ['sugarsash', -4300, 1500, 442], ['latte', -3500, 1900, 400]]) { this.landmark(...l); yield; }
        // the long night (Allie), out on the point: Luna's Birb Shop and a tall block
        this.landmark('lunasbirb', -500, 2350, 442);
        yield;
        this.place((BACKDROP_MID.find(l => l.id === 'redstriped')).build(), 120, 1300, { h: 380, clear: 220 });
        // The Weekly Galaxy, on the shore by the bridge
        yield;
        this.galaxy = this.place(buildWeeklyGalaxy(), 120, -1800, { h: 1000 });
        yield;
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
    *buildDesert() {
        this.place(buildGiza(0.5), 3800, 1150, { w: 1150 });
        this.place(buildSphinx(), 2260, 1420, { w: 400, ry: 0.3 });
        for (const [x, z] of [[2420, 640], [3010, 160], [5290, 300], [5560, 2020]]) this.place(buildObelisk(260), x, z, { h: 260 });
        yield;
        // the towns and the temples (Meshy models: they may still be loading, and then the map is built again later)
        if (this.fullDesert) for (const [id, x, z, h] of [
            // the old capital, round levels 13 and 14
            ['steppyramid', 2010, 900, 340], ['cliff', 4300, 170, 400], ['ruins', 3270, 520, 200], ['cattemple', 3290, 1900, 320], ['colossus', 2480, 1900, 240],
            // the market town in the south-west
            ['mudhouse', 1900, 1800, 190], ['mudhouse', 2140, 2180, 170], ['domes', 1960, 2560, 190], ['market', 2560, 2380, 130], ['mudhouse', 2420, 2800, 180],
            // the temple road, along the south
            ['temple', 3960, 2500, 180], ['column', 3720, 2740, 170], ['column', 4200, 2740, 170], ['colossus', 4520, 2480, 240], ['mudhouse', 4260, 1840, 180], ['market', 4560, 1800, 120], ['tents', 3640, 3400, 150], ['domes', 5150, 3150, 190],
            // the far side, up to the cave
            ['pylon', 5480, 960, 260], ['ruins', 4560, 1330, 190], ['steppyramid', 5820, 2560, 280], ['market', 5960, 2060, 120], ['mudhouse', 5400, 2720, 180], ['tents', 6260, 2130, 140]]) {
            this.place(buildMonument(id), x, z, { h, clear: 170, sink: (MESHY_DESERT[id].sink || 0) * h });
            yield;
        }
        const r = rng(44);
        for (let i = 0, n = 0; i < 400 && n < 34; i++) {
            const x = 1450 + r() * 5200, z = -500 + r() * 4200, d = n % 3 === 0, R = d ? 160 : 70;
            if ([[0, 0], [R, 0], [-R, 0], [0, R], [0, -R]].some(([dx, dz]) => this.onLand(x + dx, z + dz) !== 'desert') || this.nearPath(x, z, R + 80)) continue;
            if (this.nodes.some(k => Math.hypot(k.p[0] - x, k.p[1] - z) < R + 130) || this.foot.some(f => Math.hypot(f.x - x, f.z - z) < f.r + R)) continue;
            if (Math.hypot(x - CAVE[0], z - CAVE[1]) < 420) continue;
            if (d) this.place(buildDune(300, 60), x, z, { w: 300, y: LAND_Y - 20, solid: 90 });
            else this.place(buildPalm(200 + r() * 80, (r() - 0.5) * 0.3), x, z, { h: 200 + r() * 50, solid: 14 });
            if (++n % 8 === 0) yield;
        }
    }
    // the rest of the street's shops and towers, each district getting a few
    *buildShops() {
        for (const [id, x, z, h] of [
            ['brownstone', -4550, -2250, 290], ['walkup', -3300, -2300, 300], ['grocery', -3650, -3150, 230], ['pizzeria', -1950, -2150, 250], ['theater', -1050, -2850, 290],
            ['laundromat', -3300, -1600, 220], ['hardware', -2300, -1750, 240], ['factory', -3250, -550, 300], ['loft', -1400, -950, 380],
            ['firestation', -4300, -550, 270], ['bank', -4200, 850, 270], ['barbershop', -4850, 900, 240], ['garden', -2700, 250, 330],
            ['hotel', -400, -900, 440], ['artdeco', -300, -2550, 560], ['flatiron', -350, 50, 420]]) {
            const def = MESHY_FRONT.find(d => d.id === id) || MESHY_MID.find(d => d.id === id), m = def && def.build();
            if (!m) continue;               // not loaded yet: the map is built again once everything is in
            const sz = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()), k = h / sz.y, hw = Math.max(sz.x, sz.z) * k / 2;
            const [px, pz] = this.findSpot(x, z, hw, h, 0);
            this.place(m, px, pz, { h });
            yield;
        }
    }
    buildCave() {
        // the cave mouth at the far end of the desert, crystals glowing inside (the way down to hell, some day)
        this.place(this.caveMouth(), CAVE[0], CAVE[1], { w: 600 });
    }
    // ---- the bonus island: a cave in the hill, a grey stop where you come out, and a lighthouse
    buildIsle() {
        this.place(this.caveMouth(), ISLE.cave[0], ISLE.cave[1], { w: 620 });
        // the stop (grey, coming some day): a pad like the others, not on the paths
        const g = G(this.scene, ISLE.stop[0], LAND_Y, ISLE.stop[1]);
        Cy(g, toon(0x6B4B44), 66, 70, 14, 0, 7, 0, 28);
        Cy(g, toon(0x8E8290), 58, 62, 16, 0, 20, 0, 28);
        const dec = new THREE.Mesh(new THREE.PlaneGeometry(92, 92), noOutline(basic(0xffffff, { map: textTex('?', 256, '#FFF8EA', '#5E2C2C'), transparent: true, depthWrite: false })));
        dec.rotation.x = -Math.PI / 2; dec.position.y = 29; g.add(dec);
        addOutlines(g);
        this.foot.push({ x: ISLE.stop[0], z: ISLE.stop[1], r: 90 });
        // the lighthouse on the point, its beam sweeping round
        const lh = new THREE.Group();
        const RED = 0xC9645A, WHITE = 0xF6EAD2;
        Cy(lh, 0x9A8F84, 92, 104, 40, 0, 20, 0, 18);
        const bands = 6;
        for (let i = 0; i < bands; i++) { const r0 = 70 - i * 6, r1 = 70 - (i + 1) * 6; Cy(lh, i % 2 ? RED : WHITE, r1, r0, 70, 0, 40 + 35 + i * 70, 0, 18); }
        const top = 40 + bands * 70;
        Cy(lh, 0x4A3A3A, 52, 52, 10, 0, top + 5, 0, 18);
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; Cy(lh, 0x4A3A3A, 1.6, 1.6, 22, Math.cos(a) * 50, top + 21, Math.sin(a) * 50, 6); }
        Tor(lh, 0x4A3A3A, 50, 2, 0, top + 32, 0).rotation.x = Math.PI / 2;
        this.lamp = noOutline(basic(0xFFE9A0));
        Cy(lh, this.lamp, 28, 28, 50, 0, top + 35, 0, 14);
        Co(lh, RED, 38, 40, 0, top + 80, 0, 14);
        S(lh, 0x4A3A3A, 6, 6, 6, 0, top + 102, 0);
        addOutlines(lh);
        // the beam: two soft cones sweeping round the lamp
        this.beam = new THREE.Group();
        this.beam.position.y = top + 35;
        const bm = new THREE.MeshBasicMaterial({ color: 0xFFE7A0, transparent: true, opacity: 0.11, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
        for (const s of [-1, 1]) {
            const c = new THREE.Mesh(new THREE.ConeGeometry(110, 900, 16, 1, true), bm);
            c.userData.noHull = true;
            c.rotation.z = s * Math.PI / 2; c.position.x = s * 450;      // the narrow end at the lamp
            this.beam.add(c);
        }
        this.place(lh, ISLE.light[0], ISLE.light[1], { h: top + 110, live: true });
        lh.add(this.beam);
        // the keeper's cottage
        const ck = new THREE.Group();
        B(ck, WHITE, 130, 80, 100, 0, 40, 0);
        const roof = G(ck, 0, 80, 0);
        for (const sd of [-1, 1]) { const r = B(roof, RED, 80, 10, 112, sd * 32, 22, 0); r.rotation.z = -sd * 0.6; }
        B(ck, 0x8D5A48, 26, 46, 4, 20, 23, 51);
        addOutlines(ck);
        this.place(ck, ISLE.light[0] - 260, ISLE.light[1] - 120, { w: 150 });
        // rocks, grass and a few pines
        const r = rng(303);
        for (let i = 0; i < 40; i++) {
            const x = 2350 + r() * 2200, z = -3300 + r() * 1950;
            if (this.onLand(x, z, 90) !== 'isle' || this.nearPath(x, z, 110)) continue;
            if (this.foot.some(f => Math.hypot(f.x - x, f.z - z) < f.r + 60)) continue;
            if (i % 3 === 0) {
                const p = new THREE.Group();
                Cy(p, 0x8D5A48, 7, 9, 40, 0, 20, 0, 8);
                Co(p, 0x5E8F62, 46, 90, 0, 80, 0, 10);
                Co(p, 0x6E9F6C, 36, 70, 0, 120, 0, 10);
                addOutlines(p);
                p.position.set(x, LAND_Y, z);
                this.statics.add(p);
            } else if (i % 3 === 1) {
                const g2 = new THREE.Group();
                S(g2, 0x8C8278, 50 + r() * 40, 30 + r() * 30, 40 + r() * 30, 0, 0, 0);
                S(g2, 0x7A7068, 30, 22, 28, 40, 0, 20);
                addOutlines(g2);
                g2.position.set(x, LAND_Y, z);
                this.statics.add(g2);
            } else {
                const gr = S(this.statics, noOutline(toon(0x93B072)), 90 + r() * 60, 3, 60 + r() * 40, x, LAND_Y + 1, z);
                gr.rotation.y = r() * 3;
            }
            this.foot.push({ x, z, r: 50 });
        }
    }
    caveMouth() {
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
        return addOutlines(g);
    }
    // merge everything in this.statics (the city blocks, landmarks, trees, rocks) into
    // a few big meshes, one per material, so the map costs dozens of draw calls, not thousands
    *bakeStatic() {
        const all = yield* bakeSteps(this.statics);
        // (with a hole in it round the leader when it's in front of them)
        for (const m of all.children) if (m.isMesh && !m.isSkinnedMesh) m.material = Array.isArray(m.material) ? m.material.map(seeThrough) : seeThrough(m.material);
        this.scene.add(all);
        this.statics = null;
    }
    nearPath(x, z, d) {
        for (let i = 0; i < this.allPts.length; i += 3) { const p = this.allPts[i]; if (Math.abs(p.x - x) < d && Math.abs(p.z - z) < d && Math.hypot(p.x - x, p.z - z) < d) return true; }
        return false;
    }
    buildTrees() {
        const r = rng(77);
        const pine = () => {
            const g = new THREE.Group();
            Cy(g, 0x8D5A48, 7, 9, 40, 0, 20, 0, 8);
            Co(g, 0x5E8F62, 46, 90, 0, 80, 0, 10);
            Co(g, 0x6E9F6C, 36, 70, 0, 120, 0, 10);
            return addOutlines(g);
        };
        let n = 0;
        for (let i = 0; i < 2500 && n < 110; i++) {
            // most of them in the parks, a few dotted along the streets
            const park = PARKS[i % PARKS.length], inPark = r() < 0.8;
            const x = inPark ? park[0] + (r() - 0.5) * park[2] * 2 : -5400 + r() * 6200;
            const z = inPark ? park[1] + (r() - 0.5) * park[2] * 2 : -3700 + r() * 6200;
            if (inPark && Math.hypot(x - park[0], z - park[1]) > park[2]) continue;
            if ([[0, 0], [120, 0], [-120, 0], [0, 120], [0, -120]].some(([dx, dz]) => !inPoly(x + dx, z + dz, this.coasts.main))) continue;
            if (this.nearPath(x, z, 120)) continue;
            if (this.nodes.some(nd => Math.hypot(nd.p[0] - x, nd.p[1] - z) < 170)) continue;
            if (this.foot.some(f => Math.hypot(f.x - x, f.z - z) < f.r + 45)) continue;
            const th = 130 + r() * 60;
            if (this.maxHeightAt(x, z, 45) < th) continue;
            const t = r() < 0.55 ? pine() : buildTree(true);
            const w = fit(t, null, th);
            w.position.set(x, LAND_Y, z);
            this.statics.add(w);
            this.solids.push({ x, z, hx: 10, hz: 10, h: th });
            this.foot.push({ x, z, r: 40 });
            n++;
        }
    }

    // ---- the city: blocks of plain buildings packed in round the landmarks,
    // tallest downtown by The Weekly Galaxy, with a few parks left green
    buildCityFill() {
        const r = rng(2024);
        this.facadeMats = new Map();
        this.unitBox = new THREE.BoxGeometry(1, 1, 1);
        const GAL = [120, -1800];
        const STEP = 235;
        for (let gz = -3650, row = 0; gz < 2700; gz += STEP, row++) for (let gx = -5450, col = 0; gx < 950; gx += STEP, col++) {
            if (row % 3 === 2 || col % 4 === 3) continue;       // (streets, to walk down)
            const x = gx + (r() - 0.5) * 60, z = gz + (r() - 0.5) * 60;
            const w = [150, 190, 230][Math.floor(r() * 3)];
            if ([[0, 0], [w, 0], [-w, 0], [0, w], [0, -w]].some(([dx, dz]) => !inPoly(x + dx, z + dz, this.coasts.main))) continue;
            if (PARKS.some(([px, pz, pr]) => Math.hypot(x - px, z - pz) < pr + 40)) continue;
            // distance to the nearest path: buildings near it stay low so they don't hide the pack
            let dp = 1e9;
            for (let i = 0; i < this.allPts.length; i += 2) { const p = this.allPts[i]; const d = Math.hypot(p.x - x, p.z - z); if (d < dp) dp = d; }
            if (dp < 150 + w * 0.55) continue;
            if (this.nodes.some(nd => Math.hypot(nd.p[0] - x, nd.p[1] - z) < 240 + w * 0.5)) continue;
            if (this.foot.some(f => Math.hypot(f.x - x, f.z - z) < f.r + w * 0.55 + 20)) continue;
            const dd = Math.hypot(x - GAL[0], z - GAL[1]);
            const downtown = Math.max(0, 1 - dd / 2800);
            let hmax = 190 + 520 * downtown * downtown;
            hmax = Math.min(hmax, this.maxHeightAt(x, z, w * 0.55));
            // nothing tall right in front of the tower
            if (Math.abs(x - GAL[0]) < 450 && z > GAL[1] && z < GAL[1] + 1000) hmax = Math.min(hmax, 200);
            // and low round Bella's cage
            if (this.cageAt && Math.hypot(x - this.cageAt[0], z - this.cageAt[1]) < 520) hmax = Math.min(hmax, 160);
            if (hmax < 120) continue;
            const H = [150, 220, 300, 400, 520, 640].filter(h => h <= hmax);
            const h = H[Math.floor(Math.pow(r(), 0.7) * H.length)] || 120;       // (room for only a very low one)
            const g = this.genericBuilding(w, h, w * 0.85, r);
            g.position.set(x, LAND_Y, z);
            this.statics.add(g);
            this.solids.push({ x, z, hx: w / 2 + 4, hz: w * 0.425 + 4, h });
            this.foot.push({ x, z, r: w * 0.6 });
        }
    }
    genericBuilding(w, h, d, r) {
        const idx = Math.floor(r() * FACADE_COUNT), cols = Math.max(2, Math.round(w / 64)), rows = Math.max(3, Math.round(h / 72));
        const key = idx + '_' + cols + '_' + rows;
        let mats = this.facadeMats.get(key);
        if (!mats) {
            const f = facadeTex(idx, cols, rows, 0);
            const front = toon(0xffffff, { map: f.map, unique: true });
            const side = toon(new THREE.Color(f.wall).multiplyScalar(0.82).getHex());
            const roof = toon(new THREE.Color(f.trim).getHex());
            mats = [side, side, roof, roof, front, side];
            this.facadeMats.set(key, mats);
        }
        const g = new THREE.Group();
        const box = new THREE.Mesh(this.unitBox, mats);
        box.scale.set(w, h, d);
        box.position.y = h / 2;
        g.add(box);
        B(g, mats[2], w + 12, 12, d + 12, 0, h + 6, 0);
        const k = r();
        if (k < 0.25) {
            const wt = G(g, (r() - 0.5) * w * 0.5, h + 12, 0);
            for (const [lx, lz] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) B(wt, 0x6B4B44, 4, 30, 4, lx, 15, lz);
            Cy(wt, 0xA8746A, 24, 24, 40, 0, 50, 0, 10);
            Co(wt, 0x8D4645, 27, 20, 0, 80, 0, 10);
        } else if (k < 0.5) B(g, 0xC9C0A8, 36, 20, 28, (r() - 0.5) * w * 0.5, h + 22, 0);
        return addOutlines(g);
    }

    // ---- Bella's cage, beside the path between level 3 and her drills (until she's freed)
    buildCage() {
        const a = this.pos['3'], b = this.pos['bella'];
        const mid = a.clone().lerp(b, 0.5), d = b.clone().sub(a).normalize();
        let px = -d.z, pz = d.x;
        if (pz > 0) { px = -px; pz = -pz; }         // the far side of the path, so nothing stands in front of her
        const x = mid.x + px * 200, z = mid.z + pz * 200;
        const g = G(this.scene, x, LAND_Y, z);
        // a big gold birdcage: open-topped bars on a base, so you can see her inside
        const BAR = 0xD9A85A, BASE = 0x8D4645;
        Cy(g, BASE, 118, 124, 18, 0, 9, 0, 24);
        Tor(g, BAR, 108, 5, 0, 175, 0).rotation.x = Math.PI / 2;
        Tor(g, BAR, 108, 4, 0, 95, 0).rotation.x = Math.PI / 2;
        for (let i = 0; i < 14; i++) { const t = i / 14 * Math.PI * 2; Cy(g, BAR, 3.5, 3.5, 160, Math.cos(t) * 108, 98, Math.sin(t) * 108, 6); }
        // the hoop on top
        for (const t of [0, Math.PI / 2]) { const hp = Tor(g, BAR, 108, 4, 0, 175, 0, Math.PI); hp.rotation.y = t; }
        const lock = G(g, 0, 92, 112);
        B(lock, 0xE0B25E, 30, 26, 10, 0, 0, 0);
        Tor(lock, 0xC99A3A, 10, 3, 0, 15, 0, Math.PI);
        addOutlines(g);
        const bella = buildBella();
        bella.scale.setScalar(1.15);
        const holder = G(g, 0, 16, 0);
        holder.add(bella);
        const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture(BELLA_LINES[0]), transparent: true, depthWrite: false }));
        bubble.scale.set(300, 188, 1);
        bubble.position.set(150, 400, 0);
        g.add(bubble);
        this.cage = { g, bella, holder, bubble, line: 0, t: 0, lineT: 3.5 };
        this.foot.push({ x, z, r: 220 });
        this.cageAt = [x, z];
    }

    // ------------------------------------------------------------ things that move
    *buildBoats() {
        this.boats = [];
        const route = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
        // the cruise liner goes round the bonus island; the container ships ply the channels
        const north = route([[1600, -1000], [1500, -2500], [2200, -3750], [4000, -3850], [5200, -2600], [5200, -1150], [3600, -930], [2400, -950]]);
        const south = route([[1250, 2200], [1300, 950], [1130, 520], [880, 900], [800, 1800], [650, 2950], [900, 3700], [1350, 3300]]);
        const add = (m, curve, speed, u, scale, bob) => {
            const w = new THREE.Group();
            m.scale.setScalar(scale);
            const tmp = new THREE.Group(); tmp.add(m);
            w.add(bake(tmp));
            this.scene.add(w);
            this.boats.push({ w, curve, len: curve.getLength(), speed, u, bob: bob || 2 });
        };
        add(buildLiner(), north, 120, 0, 0.3);
        yield;
        add(buildFreighter(), south, 100, 0.3, 0.26);
        yield;
        add(buildFreighter(), north, 95, 0.55, 0.22);
        yield;
        // little boats potter about in small loops
        const loop = (x, z, rx, rz) => route([0, 1, 2, 3, 4, 5].map(i => [x + Math.cos(i / 6 * Math.PI * 2) * rx, z + Math.sin(i / 6 * Math.PI * 2) * rz]));
        add(buildTugboat(), loop(-1900, 1650, 220, 160), 90, 0, 1, 3);
        add(this.buildSailboat(), loop(-700, 3200, 380, 200), 70, 0.3, 1, 5);
        add(buildTugboat(), loop(7250, 900, 220, 380), 80, 0.6, 1, 3);
        add(this.buildSailboat(), loop(1700, -2000, 220, 330), 60, 0.1, 1, 5);
        yield;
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

    *buildPack() {
        this.buildDogs();
        yield;
        this.addChopper();
        yield;
        this.plane = buildBannerPlane(pickBannerLine());
        this.plane.scale.setScalar(0.7);
        this.plane.visible = false;
        this.scene.add(this.plane);
        this.planeWait = 6;
    }
    buildDogs() {
        const mk = (model, scale) => {
            const w = new THREE.Group();
            model.scale.setScalar(scale);
            w.add(model);
            w.visible = false;
            this.scene.add(w);
            return { w, m: model, prev: new THREE.Vector3() };
        };
        this.dogs = {
            corgi: mk(buildCorgi(), 1.2),
            bella: mk(buildBella(), 1.1),
            hercules: mk(buildHercules(), 1.3),
            allie: mk(buildAllie(), 1.1),
        };
        // Squiggly, small, perched on Bella's back (like in the bridge mission)
        const bb = new THREE.Box3().setFromObject(this.dogs.bella.m), bs = bb.getSize(new THREE.Vector3());
        this.ferret = buildFerret();
        this.ferret.scale.setScalar(0.7);
        this.ferret.position.set(-bs.x * 0.08, bb.max.y * 0.74, 0);
        this.ferret.rotation.y = -0.3;
        this.dogs.bella.w.add(this.ferret);
    }

    addChopper() {
        if (this.chopper) this.scene.remove(this.chopper);
        const seen = this.chopper && this.chopper.visible;
        this.chopper = buildNewsChopper();
        this.chopper.scale.setScalar(0.55);
        this.chopper.visible = !!seen;
        this.scene.add(this.chopper);
    }

    // ------------------------------------------------------------ entering and leaving
    // at: node id to stand on; walkTo: node id to walk to straight away (after a level)
    enter(opts) {
        opts = opts || {};
        this.active = true;
        this.refreshPads();
        const u = this.hooks.unlocks(), p = u.progress || 0;
        this.progress = p;
        this.planks.visible = !!u.bridgeFixed;
        this.chopper.visible = !!u.chopper;
        this.cage.g.visible = p < 3;
        this.ferret.visible = !!u.ferret;
        // the groups: everyone together, except between levels 10 and 12 when Super Corg is away
        this.split = p === 10 || p === 11;
        const team = this.team(u);
        this.pack = { members: this.split ? team : [this.dogs.corgi, ...team], route: null };
        this.corg = { members: this.split ? [this.dogs.corgi] : [], route: null };
        this.groups = this.split ? [this.pack, this.corg] : [this.pack];
        for (const d of Object.values(this.dogs)) d.w.visible = this.groups.some(g => g.members.includes(d));
        this.setGates(opts);
        const home = (g) => g === this.corg ? 'throw' : p === 11 ? 'E' : '11';
        const idx = (id) => this.nodes.findIndex(n => n.id === id);
        const at = Math.max(0, idx(opts.at)), to = idx(opts.walkTo), atKey = this.nodes[at].key;
        this.near = -1;
        // you're the group that the next level belongs to; the other one waits where it is
        this.activeGroup = this.ownerOf(this.nodes[to >= 0 ? to : at].id);
        if (!this.split) this.placeGroup(this.pack, atKey);
        else {
            const own = this.ownerOf(this.nodes[at].id), other = own === this.pack ? this.corg : this.pack;
            this.placeGroup(own, atKey);
            // just back from level 10, Super Corg was still with the team: he sets off from here
            const wasTogether = to >= 0 && p === 10;
            this.placeGroup(other, wasTogether ? atKey : home(other));
            for (const g of [own, other]) if (g !== this.activeGroup && g.at !== home(g)) this.send(g, this.pos[home(g)]);
        }
        this.wake();
        // just after level 12: Super Corg flies over from the tower to join the team
        this.fly = null;
        if (opts.flyIn && !this.split && p >= 12) {
            const d = this.dogs.corgi;
            d.flying = true;
            this.fly = { t: 0, dog: d, from: this.pos['12'].clone() };
        }
    }
    // the dogs you've met, in the order they walk
    team(u) {
        const team = [];
        if (u.bella) team.push(this.dogs.bella);
        if (u.herc) team.push(this.dogs.hercules);
        if (u.allie) team.push(this.dogs.allie);
        return team;
    }
    // which barriers are open. Back from the level that opens one, you see it happen
    setGates(opts) {
        this.show = null;
        for (const g of this.gates) {
            const st = this.hooks.info(g.needs), open = st.open || this.progress >= g.after;
            const show = open && opts.walkTo != null && opts.at === g.after && this.progress === g.after;
            g.set(open, show ? 'show' : '');
            if (show) { this.show = { g, t: -0.7 }; g.t = -1; g.pose(0); }
        }
        this.roam.refresh();
    }
    // the card, the camera and the controls, once everyone is in place
    wake() {
        this.snapCamera = true;
        // the next one to do: the first open level that isn't beaten
        const todo = (i) => { const n = this.nodes[i], st = this.pads[i].st; return st && st.open && !st.cleared && !st.soon && !this.pads[i].way && (!this.pads[i].drill || n.id === 'train'); };
        this.nextStop = this.nodes.findIndex((n, i) => todo(i));
        this.hideCard();
        this.lookAround();
        this.held.clear();
        if (this.hud.root) this.hud.root.style.display = 'block';
        if (this.hud.back) this.hud.back.textContent = this.backLabel;
        window.addEventListener('keydown', this.onKey);
        window.addEventListener('keyup', this.onKey);
        window.addEventListener('blur', this.onBlur);
        window.addEventListener('pointerdown', this.onDown);
        window.addEventListener('pointermove', this.onMove);
        window.addEventListener('pointerup', this.onUp);
        window.addEventListener('pointercancel', this.onUp);
        window.addEventListener('wheel', this.onWheel, { passive: false });
    }
    leave() {
        this.active = false;
        if (this.hud.root) this.hud.root.style.display = 'none';
        window.removeEventListener('keydown', this.onKey);
        window.removeEventListener('keyup', this.onKey);
        window.removeEventListener('blur', this.onBlur);
        this.held.clear();
        this.stick.rest();
        peek.value.w = 0;
        window.removeEventListener('pointerdown', this.onDown);
        window.removeEventListener('pointermove', this.onMove);
        window.removeEventListener('pointerup', this.onUp);
        window.removeEventListener('pointercancel', this.onUp);
        window.removeEventListener('wheel', this.onWheel);
        this.touches.clear();
    }
    ownerOf(id) { return this.split && CORG_NODES.includes(String(id)) ? this.corg : this.pack; }
    // stand a group at a stop, the rest of the line trailing back the way they'd have come
    placeGroup(g, key) {
        const p = this.pos[key], [x, z] = this.roam.settle(p.x, p.z);
        g.at = key; g.route = null;
        g.pos = new THREE.Vector3(x, this.footing(x, z), z);
        const ni = this.idxOf(key), back = this.pos[key === 'E' ? '11' : this.nodes[ni > 0 ? ni - 1 : 1].key];
        const way = this.roam.way([x, z], [back.x, back.z], true) || [[x, z]];
        const r = this.makeRoute(this.ground(way), 0, 0);
        g.trail = [];
        for (let j = 0; j < 200; j++) g.trail.push(this.routeAt(r, j * 8));
        for (const d of g.members) d.prev.set(0, 0, 0);
    }
    // (dogs stand a little above the ground, on the road's surface)
    footing(x, z) { return this.groundY(x, z) + 3; }
    // corners of a way, as points every 20 or so, at the height of the ground
    ground(way) {
        const out = [];
        for (let i = 0; i < way.length; i++) {
            const [x, z] = way[i], [px, pz] = way[Math.max(0, i - 1)], n = Math.max(1, Math.ceil(Math.hypot(x - px, z - pz) / 20));
            for (let k = i ? 1 : n; k <= n; k++) { const qx = px + (x - px) * k / n, qz = pz + (z - pz) * k / n; out.push(new THREE.Vector3(qx, this.footing(qx, qz), qz)); }
        }
        return out;
    }
    // walk a group to a place, round whatever's in the way (or as near as it can get)
    send(g, v) {
        const way = this.roam.way([g.pos.x, g.pos.z], [v.x, v.z], true);
        if (!way || way.length < 2) return false;
        g.route = this.makeRoute(this.ground(way), 0, 0);
        return true;
    }

    // ------------------------------------------------------------ moving about
    open(i) { const p = this.pads[i]; return !!(p && p.st && p.st.open); }
    idxOf(key) { return this.nodes.findIndex(n => n.key === key); }
    // walk to stop j (tapped, or picked with the NEXT button)
    walkTo(j) {
        const n = this.nodes[j];
        if (!n || this.show) return false;
        return this.send(this.activeGroup, n.v);
    }
    // what the player is steering with, if anything: { x, z }, no longer than 1
    steer() {
        const h = this.held, on = (a, b) => h.has(a) || h.has(b);
        let x = (on('ArrowRight', 'KeyD') ? 1 : 0) - (on('ArrowLeft', 'KeyA') ? 1 : 0), z = (on('ArrowDown', 'KeyS') ? 1 : 0) - (on('ArrowUp', 'KeyW') ? 1 : 0);
        if (!x && !z) for (const s of [this.stick.value, this.padStick]) if (Math.hypot(s.x, s.y) > 0.15) { x = s.x; z = s.y; break; }
        const d = Math.hypot(x, z);
        return d < 0.15 ? null : d > 1 ? { x: x / d, z: z / d } : { x, z };
    }
    // which mailbox you're at, and what part of the map this is
    lookAround() {
        const p = this.activeGroup.pos;
        let near = -1, nd = REACH, area = null, ad = Infinity;
        this.nodes.forEach((n, i) => {
            const d = Math.hypot(n.v.x - p.x, n.v.z - p.z);
            if (d < nd) { nd = d; near = i; }
            if (d < ad) { ad = d; area = n.area; }
        });
        if (this.hud.area && this.hud.area.textContent !== area) this.hud.area.textContent = area;
        if (this.show) near = -1;           // (looking at something else just now)
        if (near === this.near) return;
        this.near = near;
        if (near >= 0) { this.showCard(); if (!this.snapCamera && sfx.click) sfx.click(); } else this.hideCard();
    }
    zoomBy(k) { this.userZoom = Math.max(0.4, Math.min(2.6, this.userZoom * k)); }
    confirm() {
        if (!this.active || this.near < 0 || this.show) return;
        const n = this.nodes[this.near], st = this.pads[this.near].st;
        if (!st || !st.open || st.soon) { this.bump = 0.3; return; }
        this.hooks.play(n.id);
    }
    // (walking is in steer: it goes by which keys are down)
    key(code) {
        if (code === 'Equal' || code === 'NumpadAdd') this.zoomBy(1 / 1.2);
        else if (code === 'Minus' || code === 'NumpadSubtract') this.zoomBy(1.2);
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
        const hits = this.ray.intersectObjects(this.pads.flatMap(p => p.hits), false);
        if (hits.length) {
            const i = hits[0].object.userData.node;
            if (i === this.near) this.confirm(); else this.walkTo(i);
            return;
        }
        // anywhere else: walk there
        const at = this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -LAND_Y), new THREE.Vector3());
        if (at && !this.show) this.send(this.activeGroup, at);
    }

    // ------------------------------------------------------------ the card at the bottom
    showCard() {
        const h = this.hud;
        if (!h.card) return;
        const n = this.nodes[this.near], st = this.pads[this.near].st || this.hooks.info(n.id);
        h.num.textContent = st.num;
        h.num.className = 'mc-num' + (st.tag === 'BOSS' ? ' boss' : DRILL_IDS.includes(n.id) ? ' drill' : '');
        h.name.textContent = st.open || st.soon ? st.name : '???';
        h.sub.textContent = st.soon ? 'Coming soon' : st.open ? st.sub + (st.tag ? ' · ' + st.tag : '') : 'Locked';
        h.best.innerHTML = st.open && !st.soon ? st.best : '';
        h.play.textContent = st.go || 'PLAY ▶';
        h.play.style.display = st.open && !st.soon ? '' : 'none';
        h.card.classList.remove('hidden');
    }
    hideCard() { if (this.hud.card) this.hud.card.classList.add('hidden'); }

    // ------------------------------------------------------------ every frame
    updateGroup(g, dt) {
        const go = g === this.activeGroup && !this.show && !this.fly ? this.steer() : null;
        if (go) {
            g.route = null;
            const [x, z] = this.roam.step(g.pos.x, g.pos.z, go.x * SPEED * dt, go.z * SPEED * dt);
            g.pos = new THREE.Vector3(x, this.footing(x, z), z);
        } else if (g.route) {
            const r = g.route;
            // long trips speed up, so even walking the whole map takes a few seconds
            r.s = Math.min(r.len, r.s + Math.min(1900, Math.max(SPEED, (r.len - r.s) * 1.2)) * dt);
            g.pos = this.routeAt(r, r.s);
            if (r.s >= r.len) g.route = null;
        }
        // the trail behind the leader, a point every 8 (filled in when it moves fast)
        for (let n = 0; n < 60 && g.pos.distanceTo(g.trail[0]) > 8; n++) g.trail.unshift(g.trail[0].clone().lerp(g.pos, 8 / g.pos.distanceTo(g.trail[0])));
        if (g.pos.distanceTo(g.trail[0]) > 8) g.trail.unshift(g.pos.clone());
        if (g.trail.length > 400) g.trail.length = 400;
        g.members.forEach((dog, k) => {
            if (dog.flying) return;
            const p = k === 0 ? g.pos.clone() : g.trail[Math.min(g.trail.length - 1, Math.round(k * GAP / 8))].clone();
            if (dog.prev.lengthSq() === 0) dog.prev.copy(p).x -= 1;
            const dx = p.x - dog.prev.x, dz = p.z - dog.prev.z, walking = Math.hypot(dx, dz) > 0.4;
            if (walking) {
                let diff = Math.atan2(-dz, dx) - dog.w.rotation.y;
                diff = Math.atan2(Math.sin(diff), Math.cos(diff));
                dog.w.rotation.y += diff * Math.min(1, dt * 12);
            } else if (k === 0) {
                // standing still: turn three-quarters to the camera
                let diff = -0.5 - dog.w.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
                dog.w.rotation.y += diff * Math.min(1, dt * 4);
            }
            dog.w.position.copy(p);
            dog.prev.copy(p);
            dog.m.userData.stepped = walking ? Math.hypot(dx, dz) : null;
            if (dog.m.userData.update) dog.m.userData.update(dt, walking ? 'walk' : 'stand');
        });
    }
    update(dt) {
        this.t += dt;
        const t = this.t;
        for (const g of this.groups) this.updateGroup(g, dt);
        this.lookAround();
        if (this.ferret.visible && this.ferret.userData.update) this.ferret.userData.update(dt, 'idle');
        let lead = this.activeGroup.pos;
        // Super Corg's flight over to the team
        if (this.fly) {
            const f = this.fly, d = f.dog;
            f.t = Math.min(1, f.t + dt / 3);
            const e = f.t * f.t * (3 - 2 * f.t), to = this.pack.pos;
            const p = f.from.clone().lerp(to, e);
            p.y += Math.sin(Math.PI * e) * 650;
            const dx = p.x - d.w.position.x, dz = p.z - d.w.position.z;
            if (Math.hypot(dx, dz) > 0.5) d.w.rotation.y = Math.atan2(-dz, dx);
            d.w.position.copy(p);
            d.w.rotation.z = f.t < 0.9 ? -0.25 : 0;
            if (d.m.userData.update) d.m.userData.update(dt, f.t < 0.95 ? 'jump' : 'stand');
            lead = p;
            if (f.t >= 1) { d.flying = false; d.prev.set(0, 0, 0); d.w.rotation.z = 0; this.fly = null; }
        }
        // Bella in her cage: pacing, and complaining
        const c = this.cage;
        if (c.g.visible) {
            c.t += dt; c.lineT -= dt;
            const pace = Math.sin(c.t * 0.9);
            c.holder.rotation.y = pace * 1.3 - 0.5;
            c.bella.userData.update(dt, Math.abs(Math.cos(c.t * 0.9)) > 0.3 ? 'walk' : 'stand');
            if (c.lineT <= 0) {
                c.line = (c.line + 1) % BELLA_LINES.length;
                c.bubble.material.map = bubbleTexture(BELLA_LINES[c.line]);
                c.lineT = 3.5;
            }
            const pop = Math.min(1, (3.5 - c.lineT) * 6);
            c.bubble.scale.set(300 * pop, 188 * pop, 1);
        }
        this.updateStops();
        // waves, lava, boats
        this.waveMat.opacity = 0.55 + Math.sin(t * 1.4) * 0.25;
        const wo = this.waveObj;
        this.waves.forEach((w, i) => {
            const k = Math.sin(t * 1.6 + w.ph), sc = 0.8 + k * 0.25;
            for (const s of [0, 1]) {
                wo.position.set(w.x + (s ? 26 : -26) * sc, 2 + k * 2, w.z);
                wo.scale.setScalar(sc);
                wo.updateMatrix();
                this.waveMesh.setMatrixAt(i * 2 + s, wo.matrix);
            }
        });
        this.waveMesh.instanceMatrix.needsUpdate = true;
        this.dotMat.opacity = 0.45 + Math.sin(t * 3) * 0.3;
        // the lighthouse beam goes round
        this.beam.rotation.y = t * 0.9;
        this.lamp.color.setHSL(0.13, 1, 0.75 + Math.sin(t * 3) * 0.08);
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
            if (!this.chopper.userData.made && hasMeshy('chopper')) this.addChopper();      // its model arrives after the map is built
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
        this.follow(lead, dt, [-4700, 6000, -3150, 3150]);
    }
    updateStops() {
        const t = this.t;
        // the ring round the stop you're at, and the arrow over the next one
        const pad = this.pads[this.near];
        this.ring.visible = !!pad;
        if (pad) {
            const v = this.nodes[this.near].v;
            this.ring.position.set(v.x, v.y + (pad.way ? 26 : 8), v.z);
            this.ring.scale.setScalar(pad.r + 18 + Math.sin(t * 5) * 6);
        }
        const nx = this.nodes[this.nextStop];
        this.arrow.visible = !!nx && this.near !== this.nextStop;
        if (nx) {
            const b = this.pads[this.nextStop].box.g.position;
            this.arrow.position.set(nx.v.x + b.x, nx.v.y + 300 + Math.abs(Math.sin(t * 3.2)) * 40, nx.v.z + b.z);
            this.arrow.rotation.y = t * 1.6;
        }
        this.pads.forEach((p, i) => { if (p.box) p.box.update(t, i === this.near); });
    }
    // the camera follows the pack from up high, behind and to the south, inside [west, east, north, south]
    follow(lead, dt, [x0, x1, z0, z1]) {
        const t = this.t;
        for (const g of this.gates) g.update(dt);
        lead = this.watchGate(lead, dt);
        if (this.bump > 0) this.bump -= dt;
        const look = new THREE.Vector3(Math.max(x0, Math.min(x1, lead.x)), 0, Math.max(z0, Math.min(z1, lead.z - 60)));
        this.camLook.lerp(look, this.snapCamera ? 1 : 1 - Math.exp(-dt * 3));
        this.snapCamera = false;
        const shake = this.bump > 0 ? Math.sin(t * 60) * 6 : 0, z = (this.hooks.zoom || 1) * this.userZoom;
        this.camera.position.set(this.camLook.x + shake, 1750 * z, this.camLook.z + 2150 * z);
        this.camera.lookAt(this.camLook);
    }
    // a barrier opening: over there, wait for it to go, and back
    watchGate(lead, dt) {
        const w = this.show;
        if (!w) return lead;
        w.t += dt;
        if (w.t > 0.8 && w.g.t < 0) { w.g.t = 0; if (sfx.dash) sfx.dash(); }
        if (w.t > 4) { this.show = null; return lead; }
        return w.t < 0 ? lead : new THREE.Vector3(w.g.gate[0], 0, w.g.gate[1] + 40);
    }
    // what's in front of the leader gets a hole in it (roam.js), so you can always see where you are
    peep(renderer) {
        const p = this.activeGroup.pos, eye = this.camera.position, v = peek.value;
        const to = eye.clone().sub(p).normalize();
        let hid = false;
        for (let s = 30; s < 1500 && !hid; s += 25) {
            const x = p.x + to.x * s, y = p.y + 45 + to.y * s, z = p.z + to.z * s;
            for (const o of this.solids) if (y - LAND_Y < o.h && Math.abs(x - o.x) < o.hx + 40 && Math.abs(z - o.z) < o.hz + 8) { hid = true; break; }
        }
        const size = renderer.getDrawingBufferSize(new THREE.Vector2());
        this.peepR = (this.peepR || 0) + ((hid ? 1 : 0) - (this.peepR || 0)) * 0.14;
        const c = p.clone(); c.y += 40;
        const front = c.clone().addScaledVector(to, 90).project(this.camera), at = c.project(this.camera);
        const up = p.clone(); up.y += 190; up.project(this.camera);
        v.set((at.x * 0.5 + 0.5) * size.x, (at.y * 0.5 + 0.5) * size.y, front.z * 0.5 + 0.5, this.peepR * Math.abs(up.y - at.y) * size.y * 0.62);
    }
    // the button at the edge of the screen that points at the next level while it's out of sight
    point() {
        const el = this.hud.next, n = this.nodes[this.nextStop];
        if (!el) return;
        let out = null;
        if (n && this.near !== this.nextStop && !this.show) {
            const p = n.v.clone(); p.y += 100; p.project(this.camera);
            if (Math.abs(p.x) > 0.97 || Math.abs(p.y) > 0.95) out = p;
        }
        el.classList.toggle('hidden', !out);
        if (!out) return;
        const k = Math.max(Math.abs(out.x) / 0.88, Math.abs(out.y) / 0.74);
        el.style.left = (out.x / k * 50 + 50) + '%'; el.style.top = (50 - out.y / k * 50) + '%';
        const turn = Math.round(Math.atan2(-out.y, out.x * this.camera.aspect) * 180 / Math.PI);
        el.querySelector('i').style.transform = `rotate(${turn}deg)`;
        const label = this.pads[this.nextStop].st.num;
        if (el.dataset.n !== label) { el.dataset.n = label; el.querySelector('b').textContent = label; }
    }
    render(renderer) {
        this.canvas = renderer.domElement;
        const sz = renderer.getSize(new THREE.Vector2());
        const aspect = sz.x / Math.max(1, sz.y);
        if (Math.abs(this.camera.aspect - aspect) > 1e-3) { this.camera.aspect = aspect; this.camera.updateProjectionMatrix(); }
        this.camera.updateMatrixWorld();
        this.peep(renderer);
        this.point();
        renderer.render(this.scene, this.camera);
    }
    dispose() {
        this.leave();
        this.gone.abort();
        this.stick.dispose();
        // (a picture that something else still uses is simply sent to the graphics card again)
        this.scene.traverse(o => { for (const m of [].concat(o.material || [])) if (!m.userData.cached && m.map) m.map.dispose(); });
        disposeModel(this.scene);
    }
}
