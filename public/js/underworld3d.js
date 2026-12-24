// Assets for the last stretch of the game (not wired into levels yet):
//
//  CAVE: an upside-down city hanging from the cave roof in dark blues and
//  purples, glowing crystals, stalactites.
//    buildHangingBuilding(w, h, seed)   a building hanging roof-down
//    buildCrystalCluster(size, hue)     glowing crystal shards
//    buildStalactite(h) / buildStalagmite(h)
//    buildCrystalBoss()                 the crystal boss (poses idle / attack / hurt)
//    buildCavePreview()                 dev preview (?viewer=1&solo=cave)
//
//  HELL: a basalt road over a lava lake, obsidian pillars with braziers,
//  glowing pentagram circles, a ziggurat burning on the horizon.
//    buildBrazierPillar(h), buildRockSpire(h), buildZiggurat(), buildRitualCircle(r)
//    buildAnunnaki()                    the final boss, Luna's demon lizard (poses idle / attack / roar)
//    buildAnunnakiClassic()             the first design, kept (poses idle / cast / roar)
//    buildHellPreview()                 dev preview (?viewer=1&solo=hell)
//
// Units are world units like the street: ground at GROUND_Y, z toward camera.
import * as THREE from 'three';
import { toon, noOutline, G as Grp, S, B, Cy, Co, Cap, Tor, Rod, addOutlines, shade } from './toon.js';
import { GROUND_Y } from './world.js';
import { buildWalker, pentagramTex } from './models.js';

function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const texCache = {};
function canvasTex(key, w, h, draw, repeat) {
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    if (repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return (texCache[key] = t);
}
const glow = (c, k) => toon(c, { emissive: c, emissiveIntensity: k == null ? 0.9 : k });
// a faceted shard: a stretched octahedron, flat shaded
const shardGeo = (() => { const g = new THREE.OctahedronGeometry(1, 0).toNonIndexed(); g.computeVertexNormals(); g.userData.shared = true; return g; })();
function shard(p, mat, rx, ry, rz, x, y, z) {
    const m = new THREE.Mesh(shardGeo, mat);
    m.scale.set(rx, ry, rz); m.position.set(x || 0, y || 0, z || 0);
    p.add(m);
    return m;
}

// a generic scrolling preview: rows of items that wrap around as the street moves
function scroller(group, rowsSpec, seed) {
    const D = 1679, half = (z) => 800 * (D - z) / D + 600;
    const r = rng(seed || 1);
    const rows = [];
    for (const { z, y, makers, gap, jitter } of rowsSpec) {
        const W = half(z) * 2, items = [];
        let x = -W / 2;
        while (x < W / 2) {
            const m = makers[Math.floor(r() * makers.length)](r);
            x += m.userData.width / 2 + gap[0] + r() * (gap[1] - gap[0]);
            m.position.set(x, y == null ? GROUND_Y : y, z + (r() - 0.5) * (jitter || 100));
            x += m.userData.width / 2;
            group.add(m); items.push(m);
        }
        rows.push({ items, W: Math.max(W, x + W / 2) });
    }
    return (dx, dt) => {
        for (const rw of rows) for (const m of rw.items) {
            m.position.x -= dx;
            if (m.position.x < -rw.W / 2) m.position.x += rw.W;
            if (m.userData.update) m.userData.update(dt);
        }
    };
}
function groundPlane(group, tex, repeatX, y, z, depth, color) {
    tex.repeat.set(repeatX, 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(9000, depth), noOutline(toon(color || 0xffffff, { map: tex, unique: true })));
    m.rotation.x = -Math.PI / 2; m.position.set(0, y, z);
    group.add(m);
    return m;
}
function motes(group, n, color, area, size) {
    const pts = [], r = rng(9);
    for (let i = 0; i < n; i++) pts.push((r() - 0.5) * area[0], area[1] + r() * area[2], -200 - r() * area[3]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size: size || 5, sizeAttenuation: false, transparent: true, opacity: 0.8, depthWrite: false }));
    group.add(p);
    return p;
}

// ================================================================== CAVE
const CAVE = { roof: 620 };          // world y of the cave roof the city hangs from
const NEON = [0x6FE3FF, 0xC77DFF, 0x7C8CFF, 0xFF7AD9, 0x8FFFE0];

function windowTex(seed) {
    return canvasTex('cavewin' + seed, 128, 256, (ctx, w, h) => {
        const r = rng(seed);
        ctx.fillStyle = '#2A2650'; ctx.fillRect(0, 0, w, h);
        for (let y = 12; y < h - 10; y += 30) for (let x = 10; x < w - 10; x += 28) {
            const lit = r() < 0.55;
            ctx.fillStyle = lit ? ['#8FE8FF', '#D7A6FF', '#9AA8FF', '#FFB0E8'][Math.floor(r() * 4)] : '#1A1838';
            ctx.fillRect(x, y, 16, 18);
        }
    });
}
// A building hanging from the roof: its "roof" (water tower, antenna) points down.
// Origin is at the top (where it meets the cave roof); it extends down by h.
export function buildHangingBuilding(w, h, seed) {
    seed = seed || 1;
    const r = rng(seed);
    const root = new THREE.Group();
    const body = new THREE.Group(); root.add(body);
    const wall = [0x3A3470, 0x2E3A6E, 0x46306A, 0x2A2E5A][seed % 4];
    const tex = windowTex(seed % 6).clone(); tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, Math.round(w / 128)), Math.max(1, Math.round(h / 256)));
    const front = toon(0xffffff, { map: tex, unique: true, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 160), [toon(wall), toon(wall), toon(wall), toon(wall), front, toon(wall)]);
    m.position.y = -h / 2;
    body.add(m);
    // cornice ledges and the upside-down rooftop clutter at the bottom
    B(body, shade(wall, 0.8), w + 16, 14, 172, 0, -h + 7, 0);
    B(body, shade(wall, 1.2), w + 10, 8, 168, 0, -h * 0.5, 0);
    const k = r();
    if (k < 0.45) {   // water tower hanging upside down
        const t = Grp(body, -w * 0.2, -h - 14, 0);
        for (const [x, z] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) Cy(t, 0x1E1A38, 2.5, 2.5, 40, x, -20, z, 6);
        Cy(t, 0x4A3A6A, 30, 30, 50, 0, -64, 0, 14);
        Co(t, 0x2E2850, 34, 26, 0, -101, 0, 14).rotation.x = Math.PI;
    } else if (k < 0.75) {   // antenna with a blinking tip
        Cy(body, 0x1E1A38, 2, 2, 120, w * 0.25, -h - 60, 0, 6);
        const tip = S(body, glow(0xFF5AA0, 1.2), 5, 5, 5, w * 0.25, -h - 122, 0);
        root.userData.blink = tip;
    } else {   // a neon sign, upside down
        const sc = NEON[seed % NEON.length];
        const sign = B(body, glow(sc, 1), w * 0.6, 30, 6, 0, -h * 0.3, 84);
        sign.userData.noHull = true;
        B(body, 0x1A1830, w * 0.64, 36, 4, 0, -h * 0.3, 82);
    }
    // crystals growing over the joint with the roof
    const c = buildCrystalCluster(40 + r() * 30, seed);
    c.rotation.z = Math.PI; c.position.set((r() - 0.5) * w, 0, 70);
    root.add(c);
    addOutlines(root);
    root.userData.width = w;
    let t = r() * 5;
    root.userData.update = (dt) => { t += dt || 0.016; if (root.userData.blink) root.userData.blink.visible = Math.sin(t * 4) > 0; root.rotation.z = Math.sin(t * 0.4) * 0.006; };
    return root;
}
export function buildCrystalCluster(size, hue) {
    const root = new THREE.Group();
    const r = rng(hue * 7 + 3);
    const c1 = NEON[(hue || 0) % NEON.length], c2 = NEON[((hue || 0) + 1) % NEON.length];
    const n = 4 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
        const big = i === 0;
        const h = size * (big ? 1 : 0.4 + r() * 0.5), wd = h * (0.18 + r() * 0.08);
        const s = shard(root, glow(i % 3 ? c1 : c2, 0.7 + r() * 0.4), wd, h, wd, (r() - 0.5) * size * 0.7, h * 0.7, (r() - 0.5) * size * 0.5);
        s.rotation.z = big ? 0 : (r() - 0.5) * 1.2; s.rotation.x = (r() - 0.5) * 0.6;
    }
    root.userData.width = size;
    return root;
}
export function buildStalactite(h) {
    const root = new THREE.Group();
    const c = Co(root, 0x2A2448, h * 0.16, h, 0, -h / 2, 0, 7); c.rotation.x = Math.PI;
    Co(root, 0x352E58, h * 0.08, h * 0.5, h * 0.12, -h * 0.25, 10, 6).rotation.x = Math.PI;
    shard(root, glow(0x8FE8FF, 0.8), 4, 10, 4, 0, -h + 2, 0);     // a drip of light at the tip
    addOutlines(root);
    root.userData.width = h * 0.4;
    return root;
}
export function buildStalagmite(h) {
    const root = new THREE.Group();
    Co(root, 0x2E2850, h * 0.2, h, 0, h / 2, 0, 7);
    Co(root, 0x3A3264, h * 0.1, h * 0.5, h * 0.18, h * 0.25, 0, 6);
    if (h > 120) { const c = buildCrystalCluster(h * 0.45, Math.round(h)); c.position.set(-h * 0.2, 0, 30); root.add(c); }
    addOutlines(root);
    root.userData.width = h * 0.5;
    return root;
}
export function caveFloorTex() {
    return canvasTex('cavefloor', 512, 512, (ctx, w, h) => {
        ctx.fillStyle = '#3A3462'; ctx.fillRect(0, 0, w, h);
        const r = rng(4);
        for (let i = 0; i < 1800; i++) { ctx.fillStyle = `rgba(20,16,50,${r() * 0.3})`; ctx.fillRect(r() * w, r() * h, 4, 4); }
        // glowing crystal veins through the rock
        for (let i = 0; i < 6; i++) {
            ctx.strokeStyle = i % 2 ? 'rgba(143,232,255,0.7)' : 'rgba(215,166,255,0.7)'; ctx.lineWidth = 2 + r() * 2;
            ctx.beginPath(); let x = r() * w, y = 0; ctx.moveTo(x, y);
            while (y < h) { y += 15 + r() * 30; x += (r() - 0.5) * 40; ctx.lineTo(x, y); }
            ctx.stroke();
        }
    });
}

// ------------------------------------------------------------------ CRYSTAL BOSS
// A hulking crystal lizard grown out of the cave: faceted violet body, a
// glowing heart that pulses, shard claws and a crown, with crystals orbiting.
// Faces +x; feet at y=0. userData.update(dt, 'idle' | 'attack' | 'hurt').
export function buildCrystalBoss() {
    const root = new THREE.Group();
    const rig = Grp(root);
    const VIO = glow(0x9B6CFF, 0.35), VIO2 = glow(0x7C5CE0, 0.3), CY = glow(0x6FE3FF, 0.8), PINK = glow(0xFF7AD9, 0.9);
    const ROCK = 0x2E2850;
    // the rock it grows from
    for (let i = 0; i < 6; i++) S(rig, ROCK, 70 - i * 6, 30, 60, -60 + i * 24, 16, (i % 2 ? 20 : -20));
    const body = Grp(rig, 0, 170, 0);
    // torso of stacked facets
    shard(body, VIO, 90, 110, 70, 0, 0, 0);
    shard(body, VIO2, 70, 80, 74, -30, -40, 0);
    shard(body, VIO2, 60, 70, 80, 20, 50, 0);
    // the glowing heart, set in the chest
    const heart = shard(body, PINK, 22, 30, 22, 64, 10, 0);
    // back spines
    for (let i = 0; i < 6; i++) { const sp = shard(body, CY, 10, 44 - i * 4, 10, -50 - i * 20, 70 - i * 18, 0); sp.rotation.z = 0.5 + i * 0.12; }
    // neck and head: a long faceted snout, crystal crown
    const head = Grp(body, 80, 130, 0);
    shard(head, VIO, 46, 34, 36, 0, 0, 0);
    shard(head, VIO2, 50, 18, 26, 44, -6, 0);             // snout
    const jaw = Grp(head, 20, -16, 0);
    shard(jaw, VIO2, 44, 10, 22, 26, -4, 0);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) shard(jaw, glow(0xFFFFFF, 0.3), 3, 7, 3, 14 + i * 12, 4, s * 12);
    for (const s of [-1, 1]) {
        S(head, glow(0x8FFFE0, 1.4), 7, 6, 5, 22, 10, s * 22);
        B(head, 0x1A1030, 2, 10, 2, 26, 10, s * 26);
    }
    for (let i = 0; i < 5; i++) { const c = shard(head, CY, 7, 24 + (i % 2) * 10, 7, -20 + i * 10, 34, (i - 2) * 9); c.rotation.x = (i - 2) * 0.25; }
    // arms with shard claws
    const arms = [];
    for (const s of [-1, 1]) {
        const sh = Grp(body, 30, 60, s * 80);
        shard(sh, VIO2, 26, 60, 26, 0, -50, 0);
        const el = Grp(sh, 0, -100, 0);
        shard(el, VIO, 22, 56, 22, 10, -44, 0);
        for (let i = 0; i < 3; i++) { const cl = shard(el, CY, 5, 22, 5, 22 + i * 4, -100, (i - 1) * 10); cl.rotation.z = 0.7; }
        arms.push({ sh, el, s });
    }
    // legs
    for (const s of [-1, 1]) { shard(body, VIO2, 36, 60, 34, -10, -110, s * 46); shard(body, VIO, 40, 14, 30, 16, -160, s * 46); }
    // orbiting crystals
    const orbit = Grp(body, 0, 40, 0);
    const orbs = [];
    for (let i = 0; i < 6; i++) orbs.push(shard(orbit, i % 2 ? CY : PINK, 9, 20, 9, 0, 0, 0));
    addOutlines(root);
    const st = { t: 0, atk: 0, hurt: 0 };
    root.userData.update = (dt, state) => {
        st.t += dt; const t = st.t;
        st.atk += ((state === 'attack' ? 1 : 0) - st.atk) * Math.min(1, dt * 6);
        st.hurt = state === 'hurt' ? 1 : Math.max(0, st.hurt - dt * 3);
        body.position.y = 170 + Math.sin(t * 1.6) * 6;
        body.rotation.z = Math.sin(t * 1.1) * 0.03 - st.atk * 0.12;
        head.rotation.z = Math.sin(t * 1.3) * 0.06 + st.atk * 0.25;
        jaw.rotation.z = -0.1 - st.atk * 0.5 - Math.max(0, Math.sin(t * 2)) * 0.08;
        for (const { sh, el, s } of arms) {
            sh.rotation.z = 0.2 + Math.sin(t * 1.4 + s) * 0.08 + st.atk * 2.2;
            el.rotation.z = 0.5 + st.atk * 0.6;
        }
        const pulse = 0.7 + Math.sin(t * 4) * 0.3 + st.atk * 0.8;
        heart.material.emissiveIntensity = pulse;
        heart.scale.setScalar(1).multiply(new THREE.Vector3(22, 30, 22)).multiplyScalar(1 + Math.sin(t * 4) * 0.06);
        orbs.forEach((o, i) => {
            const a = t * (0.8 + st.atk * 2) + i * Math.PI / 3;
            o.position.set(Math.cos(a) * 170, Math.sin(a * 2) * 40 + 20, Math.sin(a) * 120);
            o.rotation.y = t * 2 + i;
        });
        rig.position.x = st.hurt ? Math.sin(t * 60) * 6 * st.hurt : 0;
    };
    root.userData.update(0.016, 'idle');
    root.userData.width = 520;
    return root;
}

export function buildCavePreview(dog, scene) {
    const group = new THREE.Group();
    const keep = { bg: scene.background, fog: scene.fog };
    scene.background = new THREE.Color(0x14122E);
    scene.fog = new THREE.Fog(0x1E1A40, 1800, 8000);
    const ft = caveFloorTex().clone(); ft.needsUpdate = true;
    const road = groundPlane(group, ft, 9000 / 420, GROUND_Y, 20, 560);
    const ft2 = caveFloorTex().clone(); ft2.needsUpdate = true; ft2.repeat.set(30, 12);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(30000, 9000), noOutline(toon(0x8A84B8, { map: ft2, unique: true })));
    back.rotation.x = -Math.PI / 2; back.position.set(0, GROUND_Y - 1, -268 - 4500);
    group.add(back);
    // the cave roof
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(30000, 12000), noOutline(toon(0x221E44)));
    roof.rotation.x = Math.PI / 2; roof.position.set(0, CAVE.roof, -5000);
    group.add(roof);
    // the far wall of the cavern
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(30000, 3000), noOutline(toon(0x1C1838)));
    wall.position.set(0, 0, -9800);
    group.add(wall);
    const step = scroller(group, [
        { z: -4200, y: CAVE.roof, makers: [(r) => buildHangingBuilding(380 + r() * 300, 320 + r() * 380, Math.floor(r() * 50))], gap: [-40, 120] },
        { z: -2400, y: CAVE.roof, makers: [(r) => buildHangingBuilding(280 + r() * 220, 260 + r() * 320, Math.floor(r() * 50)), (r) => buildStalactite(300 + r() * 300)], gap: [0, 160] },
        { z: -1300, y: CAVE.roof, makers: [(r) => buildHangingBuilding(220 + r() * 160, 180 + r() * 200, Math.floor(r() * 50)), (r) => buildStalactite(200 + r() * 200), (r) => buildStalactite(140 + r() * 120)], gap: [40, 260] },
        { z: -2600, makers: [(r) => buildStalagmite(200 + r() * 300), (r) => buildCrystalCluster(160 + r() * 160, Math.floor(r() * 5))], gap: [200, 700] },
        { z: -420, makers: [(r) => buildCrystalCluster(60 + r() * 90, Math.floor(r() * 5)), (r) => buildStalagmite(80 + r() * 140)], gap: [160, 520] },
    ], 21);
    const dust = motes(group, 260, 0xB9E8FF, [5000, GROUND_Y, 1600, 5000], 4);
    const walkers = [];
    for (let i = 0; i < 3; i++) { const w = buildWalker(i + 1, i + 2); w.position.set(-100 + i * 600, GROUND_Y, 0); w.rotation.y = Math.PI + 0.35; group.add(w); walkers.push(w); }
    dog.position.set(-560, GROUND_Y, 0); dog.rotation.y = -0.3; group.add(dog);
    const speed = 210;
    let t = 0;
    return {
        group,
        update(dt) {
            t += dt;
            const dx = speed * dt;
            ft.offset.x += dx / 420;
            step(dx, dt);
            dust.position.y = Math.sin(t * 0.3) * 20; dust.position.x = -((t * 40) % 400);
            for (const w of walkers) { w.position.x -= dx + 90 * dt; if (w.position.x < -1100) w.position.x += 2200; w.userData.update(dt, 'stalk'); }
            if (dog.userData.update) dog.userData.update(dt, 'walk');
        },
        dispose() { scene.background = keep.bg; scene.fog = keep.fog; },
    };
}

// ================================================================== HELL
export function basaltTex() {
    return canvasTex('basalt', 512, 512, (ctx, w, h) => {
        ctx.fillStyle = '#3A2A2E'; ctx.fillRect(0, 0, w, h);
        const r = rng(8);
        // hexagonal basalt columns seen from above
        ctx.strokeStyle = 'rgba(20,10,12,0.6)'; ctx.lineWidth = 4;
        for (let y = 0; y < h + 60; y += 52) for (let x = (y / 52) % 2 ? 30 : 0; x < w + 60; x += 60) {
            ctx.beginPath();
            for (let i = 0; i <= 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; const px = x + Math.cos(a) * 30, py = y + Math.sin(a) * 30; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
            ctx.stroke();
        }
        // glowing cracks
        for (let i = 0; i < 5; i++) {
            ctx.strokeStyle = 'rgba(255,120,40,0.85)'; ctx.lineWidth = 2 + r() * 3;
            ctx.beginPath(); let x = r() * w, y = 0; ctx.moveTo(x, y);
            while (y < h) { y += 12 + r() * 26; x += (r() - 0.5) * 36; ctx.lineTo(x, y); }
            ctx.stroke();
        }
    });
}
function lavaTex() {
    return canvasTex('lava', 256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#E2541E'; ctx.fillRect(0, 0, w, h);
        const r = rng(2);
        for (let i = 0; i < 40; i++) { ctx.fillStyle = r() < 0.5 ? 'rgba(255,200,80,0.7)' : 'rgba(120,20,10,0.6)'; ctx.beginPath(); ctx.ellipse(r() * w, r() * h, 10 + r() * 40, 4 + r() * 12, 0, 0, Math.PI * 2); ctx.fill(); }
        // dark crust plates drifting on it
        for (let i = 0; i < 12; i++) { ctx.fillStyle = 'rgba(40,14,14,0.75)'; ctx.beginPath(); ctx.ellipse(r() * w, r() * h, 14 + r() * 24, 8 + r() * 10, r() * 3, 0, Math.PI * 2); ctx.fill(); }
    });
}
function hellSkyTex() {
    return canvasTex('hellsky', 4, 256, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#12040A'); g.addColorStop(0.55, '#4A0E12'); g.addColorStop(1, '#C8401A');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }, false);
}
export function buildBrazierPillar(h) {
    h = h || 300;
    const root = new THREE.Group();
    const OBS = 0x1E1418;
    B(root, 0x2A1E22, 90, 26, 90, 0, 13, 0);
    const p = Cy(root, OBS, 26, 32, h, 0, 26 + h / 2, 0, 6);
    p.rotation.y = 0.3;
    for (let y = 60; y < h - 20; y += 80) Cy(root, 0x4A1A1A, 30, 30, 6, 0, 26 + y, 0, 6);
    // brazier bowl with a living fire
    Cy(root, 0x3A2A2A, 44, 24, 28, 0, 26 + h + 14, 0, 10);
    Tor(root, 0x6A4A3A, 44, 4, 0, 26 + h + 28, 0).rotation.x = Math.PI / 2;
    const fire = Grp(root, 0, 26 + h + 28, 0);
    const flames = [];
    for (let i = 0; i < 5; i++) {
        const f = Co(fire, glow(i % 2 ? 0xFFB347 : 0xFF6A2A, 1.3), 14 + (i % 3) * 5, 50 + (i % 2) * 24, Math.cos(i * 1.3) * 16, 25, Math.sin(i * 1.3) * 16, 8);
        f.userData.noHull = true; flames.push(f);
    }
    addOutlines(root);
    let t = Math.random() * 6;
    root.userData.update = (dt) => { t += dt; flames.forEach((f, i) => { f.scale.y = 0.8 + Math.sin(t * 11 + i * 2) * 0.25; f.scale.x = f.scale.z = 1 + Math.sin(t * 7 + i) * 0.1; }); };
    root.userData.width = 120;
    return root;
}
export function buildRockSpire(h) {
    const root = new THREE.Group();
    Co(root, 0x2A1A1E, h * 0.22, h, 0, h / 2, 0, 6);
    const s2 = Co(root, 0x3A2226, h * 0.12, h * 0.6, h * 0.14, h * 0.3, 0, 5); s2.rotation.z = -0.2;
    const s3 = Co(root, 0x24161A, h * 0.1, h * 0.45, -h * 0.13, h * 0.22, 0, 5); s3.rotation.z = 0.25;
    // lava glow licking the base
    const g = S(root, glow(0xFF6A2A, 0.8), h * 0.25, h * 0.04, h * 0.25, 0, 2, 0); g.userData.noHull = true;
    addOutlines(root);
    root.userData.width = h * 0.5;
    return root;
}
// a stepped ziggurat with a fire burning on top: the final boss's temple
export function buildZiggurat() {
    const root = new THREE.Group();
    const tiers = [[1400, 180], [1060, 170], [740, 160], [460, 150]];
    let y = 0;
    tiers.forEach(([w, h], i) => {
        B(root, i % 2 ? 0x3A2226 : 0x2E1C20, w, h, w * 0.6, 0, y + h / 2, 0);
        B(root, glow(0xFF5A2A, 0.5), w * 0.9, 6, 4, 0, y + h - 10, w * 0.3 + 2).userData.noHull = true;
        y += h;
    });
    // the great stair up the front
    for (let i = 0; i < 12; i++) B(root, 0x24161A, 180, 20, 30, 0, i * 44 + 10, 420 - i * 30);
    const fire = Grp(root, 0, y, 0);
    for (let i = 0; i < 6; i++) { const f = Co(fire, glow(i % 2 ? 0xFFB347 : 0xFF4A1A, 1.4), 60 + (i % 3) * 20, 200 + (i % 2) * 120, Math.cos(i) * 60, 100, Math.sin(i) * 40, 8); f.userData.noHull = true; }
    addOutlines(root);
    root.userData.width = 1500;
    let t = 0;
    root.userData.update = (dt) => { t += dt; fire.children.forEach((f, i) => { f.scale.y = 0.85 + Math.sin(t * 6 + i) * 0.2; }); };
    return root;
}
// a glowing summoning circle on the ground
export function buildRitualCircle(radius) {
    const root = new THREE.Group();
    const mat = noOutline(new THREE.MeshBasicMaterial({ map: pentagramTex('#FF4A2A', true), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
    m.rotation.x = -Math.PI / 2; m.position.y = 2;
    root.add(m);
    // candles around the rim
    for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
        const c = Grp(root, Math.cos(a) * radius * 0.95, 0, Math.sin(a) * radius * 0.95);
        Cy(c, 0x1E1A1E, 6, 7, 30, 0, 15, 0, 8);
        const f = S(c, glow(0xFFB347, 1.4), 4, 9, 4, 0, 36, 0); f.userData.noHull = true;
    }
    addOutlines(root);
    let t = 0;
    root.userData.update = (dt) => { t += dt; mat.opacity = 0.7 + Math.sin(t * 2.4) * 0.25; };
    root.userData.width = radius * 2;
    return root;
}

// ------------------------------------------------------------------ THE ANUNNAKI
// The final boss: what looks like the Devil is really an ancient Anunnaki god,
// a towering reptilian alien. Crimson scales, a tiered horned crown, a long
// braided beard, great feathered wings, a glowing third eye, and in his hands
// the god's pine cone and bucket from the old carvings.
// Faces +x; feet at y=0. userData.update(dt, 'idle' | 'cast' | 'roar').
// The first Anunnaki design (crimson, feathered wings, the horned crown), kept
// for reference now that Luna's design is the boss. Preview solo=anunnakiclassic.
export function buildAnunnakiClassic() {
    const root = new THREE.Group();
    const rig = Grp(root);
    const SC = 0x7A1E22, SC2 = 0x5A1418, BELLY = 0xC98A4A, GOLD = 0xE8B84A, LAPIS = 0x2F5DA8, DARK = 0x1A0E10, KILT = 0x2A1A2A;
    const EYE = glow(0xFFD23A, 1.6), THIRD = glow(0x6FE3FF, 1.5);
    const hips = Grp(rig, 0, 250, 0);
    // legs: digitigrade, clawed
    const legs = [];
    for (const s of [-1, 1]) {
        const hip = Grp(hips, 0, 0, s * 34);
        Cap(hip, SC, 24, 70, 0, -50, 0);
        const knee = Grp(hip, 0, -110, 0);
        Cap(knee, SC2, 18, 70, -6, -48, 0).rotation.z = -0.15;
        const foot = Grp(knee, -10, -110, 0);
        S(foot, SC2, 34, 14, 22, 16, 6, 0);
        for (const z of [-12, 0, 12]) { const c = Co(foot, 0xEDE2C8, 4, 16, 50, 4, z, 6); c.rotation.z = -Math.PI / 2; }
        legs.push({ hip, knee, s });
    }
    // fringed kilt with a gold belt, the old Mesopotamian way
    Cy(hips, KILT, 56, 74, 110, 0, -40, 0, 18);
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; B(hips, GOLD, 4, 16, 3, Math.cos(a) * 74, -100, Math.sin(a) * 74).rotation.y = -a; }
    Cy(hips, GOLD, 58, 58, 12, 0, 14, 0, 18);
    // torso
    const torso = Grp(hips, 0, 20, 0);
    S(torso, SC, 66, 90, 56, 0, 80, 0);
    S(torso, BELLY, 40, 70, 46, 26, 70, 0);
    for (let i = 0; i < 4; i++) B(torso, shade(BELLY, 0.8), 3, 3, 60, 60, 30 + i * 26, 0);   // belly plates
    // broad collar
    [GOLD, LAPIS, GOLD].forEach((c, i) => Cy(torso, c, 40 + i * 14, 54 + i * 14, 10, 0, 160 - i * 10, 0, 20));
    // wings: layered feathers, dark with gold edges
    const wings = [];
    for (const s of [-1, 1]) {
        // a fan of long feathers raised up and back from the shoulder blade,
        // with shorter gold-tipped coverts layered over their roots
        const w = Grp(torso, -30, 150, s * 46);
        for (let row = 0; row < 2; row++) for (let i = 0; i < 7; i++) {
            const a = (75 + i * 19) * Math.PI / 180;          // from nearly straight up, sweeping back and down
            const L = (row ? 120 : 250) - Math.abs(i - 2) * (row ? 8 : 22);
            const f = S(w, row ? (i % 2 ? GOLD : 0xC99A3A) : (i % 2 ? DARK : 0x3A1A22), row ? 16 : 20, L / 2, 5, Math.cos(a) * L / 2, Math.sin(a) * L / 2, s * (row ? 8 : 0));
            f.rotation.z = a - Math.PI / 2;
        }
        wings.push({ w, s });
    }
    // arms
    const arms = [];
    for (const s of [-1, 1]) {
        const sh = Grp(torso, 4, 140, s * 78);
        S(sh, SC, 30, 30, 30, 0, 0, 0);
        Cap(sh, SC, 20, 60, 0, -46, 0);
        Cy(sh, GOLD, 22, 22, 12, 0, -30, 0, 14);
        const el = Grp(sh, 0, -96, 0);
        Cap(el, SC2, 17, 56, 0, -40, 0);
        Cy(el, GOLD, 19, 19, 16, 0, -60, 0, 14);
        const hand = Grp(el, 0, -88, 0);
        S(hand, SC2, 18, 16, 18, 0, 0, 0);
        for (let i = 0; i < 3; i++) { const c = Co(hand, 0xEDE2C8, 3.5, 14, 14, -10, (i - 1) * 9, 6); c.rotation.z = -2.4; }
        arms.push({ sh, el, hand, s });
    }
    // the pine cone (near hand) and the bucket (far hand)
    const cone = Grp(arms[1].hand, 18, -6, 0);
    S(cone, 0x8A5A2E, 14, 22, 14, 0, 0, 0);
    for (let i = 0; i < 4; i++) Tor(cone, 0x6A4022, 12 - Math.abs(i - 1.5) * 2.5, 2.5, 0, -12 + i * 8, 0).rotation.x = Math.PI / 2;
    const bucket = Grp(arms[0].hand, 0, -30, 0);
    Cy(bucket, GOLD, 18, 14, 34, 0, -10, 0, 12);
    Tor(bucket, GOLD, 16, 2, 0, 16, 0, Math.PI).rotation.z = 0;
    // head: a long reptile snout, glowing eyes, a third eye, beard and horned crown
    const head = Grp(torso, 30, 210, 0);
    S(head, SC, 44, 42, 40, 0, 0, 0);
    S(head, SC, 52, 24, 30, 42, -6, 0);
    const jaw = Grp(head, 24, -18, 0);
    S(jaw, BELLY, 44, 10, 26, 22, -4, 0);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) Co(jaw, 0xFFFFFF, 2.6, 9, 10 + i * 10, 6, s * 18, 5);
    for (const s of [-1, 1]) {
        S(head, SC2, 16, 10, 14, 22, 18, s * 26);           // heavy brow ridges
        S(head, EYE, 9, 8, 6, 28, 10, s * 30);
        B(head, DARK, 2.5, 12, 2, 33, 10, s * 34);          // slit pupils
    }
    S(head, THIRD, 7, 9, 5, 38, 28, 0);
    // braided beard: stacked rings hanging under the jaw
    const beard = Grp(head, 20, -36, 0);
    for (let i = 0; i < 7; i++) { Cy(beard, i % 2 ? DARK : 0x2A1A2A, 24 - i * 2, 22 - i * 2, 14, 0, -i * 13, 0, 12); }
    B(beard, GOLD, 4, 90, 50, 14, -40, 0);
    // the tiered horned crown of the old gods
    const crown = Grp(head, -6, 34, 0);
    for (let i = 0; i < 4; i++) {
        Cy(crown, i % 2 ? LAPIS : GOLD, 34 - i * 3, 36 - i * 3, 18, 0, i * 18, 0, 18);
        for (const s of [-1, 1]) { const hr = Tor(crown, 0xEDE2C8, 22 - i * 2, 3.4, 0, i * 18 + 4, s * 30, Math.PI * 0.9); hr.rotation.y = Math.PI / 2; hr.rotation.z = s * 0.3; }
    }
    S(crown, GOLD, 12, 10, 12, 0, 78, 0);
    // and the devil's horns, curling out of his skull
    for (const s of [-1, 1]) {
        const hn = Grp(head, -10, 22, s * 38);
        hn.rotation.x = s * -1.0;                           // out to the side, then curling up
        let p = hn;
        for (let i = 0; i < 6; i++) { const seg = Grp(p, 0, i ? 20 : 0, 0); Cy(seg, i < 4 ? 0x2A1A1A : 0x6A5A5A, 15 - i * 2.2, 16 - i * 2.2, 22, 0, 11, 0, 10); seg.rotation.x = s * 0.32; seg.rotation.z = -0.12; p = seg; }
    }
    // tail
    const tail = Grp(hips, -50, -60, 0);
    let tp = tail; const tsegs = [];
    for (let i = 0; i < 6; i++) { const seg = Grp(tp, i ? -40 : 0, 0, 0); const c = Co(seg, SC, 22 - i * 3, 50, -20, 0, 0, 10); c.rotation.z = Math.PI / 2; tsegs.push(seg); tp = seg; }
    Co(tp, DARK, 14, 30, -60, 0, 0, 4).rotation.z = Math.PI / 2;    // the arrowhead tip
    // a halo of fire glyphs behind his head when he casts
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), noOutline(new THREE.MeshBasicMaterial({ map: pentagramTex('#FFB347', true), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })));
    halo.position.set(-40, 220, -60);
    torso.add(halo);
    addOutlines(root);
    const st = { t: 0, cast: 0, roar: 0 };
    root.userData.update = (dt, state) => {
        st.t += dt; const t = st.t;
        st.cast += ((state === 'cast' ? 1 : 0) - st.cast) * Math.min(1, dt * 5);
        st.roar += ((state === 'roar' ? 1 : 0) - st.roar) * Math.min(1, dt * 8);
        rig.position.y = 40 + Math.sin(t * 1.4) * 14;               // he hovers
        for (const { w, s } of wings) { w.rotation.x = s * (0.25 + Math.sin(t * 2.6) * 0.3 + st.cast * 0.3); w.rotation.y = s * -0.25; }
        for (const { hip, knee, s } of legs) { hip.rotation.z = 0.15 + Math.sin(t * 1.4 + s) * 0.06; knee.rotation.z = -0.35; }
        arms.forEach(({ sh, el, s }) => {
            sh.rotation.z = 0.3 + Math.sin(t * 1.2 + s) * 0.08 + st.cast * 2.4 + st.roar * 0.8;
            sh.rotation.x = s * (0.2 + st.cast * 0.3);
            el.rotation.z = 0.6 + st.cast * -0.4;
        });
        head.rotation.z = Math.sin(t * 0.9) * 0.05 + st.roar * 0.35 - st.cast * 0.1;
        jaw.rotation.z = -0.08 - st.roar * 0.6 - st.cast * 0.15;
        THIRD.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.3 + st.cast * 2;
        halo.material.opacity = st.cast * (0.7 + Math.sin(t * 6) * 0.2);
        halo.rotation.z = t * 0.6;
        tsegs.forEach((sg, i) => { sg.rotation.z = Math.sin(t * 1.8 - i * 0.6) * 0.15 - 0.05; sg.rotation.y = Math.sin(t * 1.2 - i * 0.5) * 0.2; });
    };
    root.userData.update(0.016, 'idle');
    root.userData.width = 600;
    return root;
}

// ---------------------------------------------------------------- THE ANUNNAKI (Luna's design)
// The final boss, in hell: a demon lizard from Luna's drawing (minus the hat,
// plus horns). A bone-pale reptile skull with sunken red eyes, curling black
// ram horns and her bony crest; a tapered body with a V collar and a great eye
// in the chest; black scythe-claw arms edged with spines and cracked with
// embers; and no legs: below the waist he trails off into a spiked mass of
// shadow full of blinking eyes. He hovers.
// The body faces the camera (+z) and the head turns in profile toward +x, like
// the drawing (mirror with scale.x = -1 to face left). Bottom of the shadow at
// y = 0, about 640 tall and 760 across the claws.
// userData.update(dt, 'idle' | 'attack' | 'roar').
export function buildAnunnaki() {
    const root = new THREE.Group();
    const rig = Grp(root);
    const BONE = 0xD8CDB8, BONE_DK = 0xA99B86, ASH = 0x2E2428, BODY = 0x2B151B, BODY2 = 0x4A1E28, SHADOW = 0x140B10, HORN = 0x1E1418, HORN_TIP = 0x8E7E6C;
    // its own glow materials (they pulse, so they can't be the shared cached ones)
    const RED = toon(0xFF2A1A, { emissive: 0xFF2A1A, emissiveIntensity: 1.6, unique: true });
    const EMBER = noOutline(toon(0xFF6A1A, { emissive: 0xFF6A1A, emissiveIntensity: 1.2, unique: true }));
    const WHITE = toon(0xF4EDE0), BLACK = toon(0x0A0608);
    const r = rng(666);
    // an eye: dark socket, white ball, glowing iris, slit pupil. The ball blinks.
    const eyes = [];
    const eye = (parent, rad, x, y, z, ry, sx) => {
        const g = Grp(parent, x, y, z);
        g.rotation.y = ry || 0;
        S(g, BLACK, rad * 1.3 * (sx || 1), rad * 1.05, rad * 0.5, 0, 0, 0);
        const ball = Grp(g, 0, 0, rad * 0.2);
        S(ball, WHITE, rad * (sx || 1), rad * 0.8, rad * 0.45, 0, 0, 0);
        S(ball, RED, rad * 0.52, rad * 0.52, rad * 0.22, 0, 0, rad * 0.32);
        B(ball, BLACK, rad * 0.16, rad * 0.78, rad * 0.06, 0, 0, rad * 0.54);
        eyes.push({ ball, next: 1 + r() * 4, shut: 0 });
        return g;
    };

    // ---- the shadow below the waist: a spiked mass, eyes peering out of it
    const mass = Grp(rig, 0, 0, 0);
    S(mass, SHADOW, 150, 105, 115, 0, 130, 0);
    S(mass, SHADOW, 110, 70, 90, 0, 60, 0);
    const spikes = [];
    for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2 + r() * 0.25;
        const front = Math.sin(a) > 0.55;           // the ones in front stay short, so the eyes show
        const h = front ? 70 + r() * 40 : 120 + r() * 130;
        const sp = Grp(mass, Math.cos(a) * 105, 110 + r() * 50, Math.sin(a) * 85);
        Co(sp, SHADOW, 30 + r() * 16, h, 0, h / 2, 0, 6);
        const rx = Math.sin(a) * 0.65, rz = -Math.cos(a) * 0.65;
        sp.rotation.set(rx, 0, rz);
        spikes.push({ sp, rx, rz, ph: r() * 6 });
    }
    // wisps trailing off underneath
    const wisps = [];
    for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2;
        const w = Grp(mass, Math.cos(a) * 70, 40, Math.sin(a) * 55);
        const L = 70 + r() * 60;
        Co(w, SHADOW, 22, L, 0, -L / 2, 0, 6).rotation.x = Math.PI;
        wisps.push({ w, ph: r() * 6 });
    }
    // five eyes in the front of the shadow, like the drawing
    for (const [x, y, z, rad] of [[-100, 150, 100, 20], [-38, 92, 116, 23], [40, 168, 112, 19], [100, 108, 100, 22], [0, 205, 104, 16]]) eye(mass, rad, x, y, z, Math.atan2(x, 220));

    // ---- the body: tapered, wider at the shoulders, with the V collar and the chest eye
    const torso = Grp(rig, 0, 215, 0);
    const flat = Grp(torso); flat.scale.z = 0.62;
    Cy(flat, BODY, 150, 95, 220, 0, 110, 0, 4).rotation.y = Math.PI / 4;
    // crimson seams down the body and ridged shoulders
    for (const x of [-46, 46]) B(torso, BODY2, 8, 200, 4, x, 108, 50 + (x > 0 ? 0 : 0)).rotation.x = -0.11;
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const c = Co(torso, BODY2, 10, 40 - i * 6, s * (60 + i * 18), 222, 0, 5); c.rotation.z = -s * 0.4; }
    const vPlate = Co(torso, BONE, 52, 90, 0, 176, 64, 3); vPlate.rotation.x = Math.PI; vPlate.scale.z = 0.12;
    const vIn = Co(torso, ASH, 34, 60, 0, 186, 67, 3); vIn.rotation.x = Math.PI; vIn.scale.z = 0.12;
    eye(torso, 34, 0, 92, 52, 0, 1.6);
    const chestIris = eyes[eyes.length - 1];

    // ---- the neck and head: a long reptile skull in profile, facing +x
    Cy(torso, BODY2, 36, 48, 80, 14, 240, 0, 12).rotation.z = -0.2;
    const head = Grp(torso, 34, 300, 0);
    head.scale.setScalar(1.4);
    S(head, BONE, 64, 54, 52, 0, 0, 0);
    S(head, BONE, 92, 30, 37, 74, -14, 0);
    for (let i = 0; i < 5; i++) S(head, BONE_DK, 8 - i, 6, 10, 40 + i * 22, 14 - i * 3, 0);         // knobbly ridge down the snout
    for (let i = 0; i < 14; i++) { const a = r() * Math.PI * 2; S(head, BONE_DK, 6 + r() * 5, 4 + r() * 3, 6, -20 + r() * 60, 10 + r() * 30, Math.cos(a) * 48); }   // scales
    for (const s of [-1, 1]) S(head, BLACK, 6, 4, 4, 156, -6, s * 13);                                // nostrils
    // jaws full of teeth, and two long fangs
    const jaw = Grp(head, 14, -34, 0);
    S(jaw, BONE_DK, 82, 14, 31, 64, -4, 0);
    S(jaw, BLACK, 70, 6, 26, 66, 8, 0);                    // the dark inside of the mouth
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
        Co(head, WHITE, 3.6, 15, 36 + i * 17, -46, s * 24, 5).rotation.x = Math.PI;
        Co(jaw, WHITE, 3, 12, 30 + i * 16, 10, s * 22, 5);
    }
    for (const s of [-1, 1]) Co(head, WHITE, 6, 34, 120, -54, s * 27, 6).rotation.x = Math.PI;
    // sunken eyes under a heavy, angry brow
    for (const s of [-1, 1]) {
        eye(head, 15, 36, 10, s * 44, s * Math.PI / 2);
        const brow = S(head, ASH, 28, 9, 15, 38, 27, s * 42);
        brow.rotation.z = -0.38;
    }
    // her crest: three bony spikes fanning back off the skull, crimson webbing between
    for (const [a, L] of [[0.75, 80], [1.15, 96], [1.55, 74]]) {
        const sp = Grp(head, -40, 20, 0);
        sp.rotation.z = a;
        Co(sp, BONE_DK, 11, L, 0, L / 2 + 20, 0, 6);
    }
    const web = S(head, BODY2, 48, 40, 5, -78, 40, 0); web.rotation.z = 0.5;
    // the horns: thick ram's horns curling up, back and down
    const horns = [];
    for (const s of [-1, 1]) {
        const hn = Grp(head, -8, 38, s * 30);
        hn.rotation.set(s * 0.55, 0, 0.35);
        let p = hn;
        for (let i = 0; i < 9; i++) {
            const seg = Grp(p, 0, i ? 24 : 0, 0);
            Cy(seg, i < 6 ? HORN : HORN_TIP, Math.max(4, 21 - i * 2.1), Math.max(5, 23 - i * 2.1), 26, 0, 12, 0, 10);
            if (i < 6) Tor(seg, ASH, 21 - i * 2.1, 1.6, 0, 6, 0).rotation.x = Math.PI / 2;   // growth rings
            seg.rotation.set(s * 0.12, 0, i ? 0.33 : 0);
            p = seg;
        }
        horns.push(hn);
    }

    // ---- the arms: black scythe claws curving down from the shoulders, spined along the back, embers in the cracks
    const arms = [];
    for (const s of [-1, 1]) {
        const sh = Grp(torso, s * 104, 196, 0);
        S(sh, BODY, 42, 42, 40, 0, 0, 0);
        const segs = [];
        let p = sh;
        for (let i = 0; i < 5; i++) {
            const L = 66 - i * 6, th = 46 - i * 6;
            const seg = Grp(p, i ? s * (66 - (i - 1) * 6) : 0, 0, 0);
            S(seg, SHADOW, L * 0.56, th, th * 0.75, s * L / 2, 0, 0);
            S(seg, EMBER, L * 0.42, 2.6, 2.6, s * L / 2, -th * 0.55, th * 0.45);     // a glowing crack on the inside edge
            for (const f of [0.25, 0.75]) { const spn = Co(seg, SHADOW, 9, 30 + (4 - i) * 6, s * L * f, th * 0.9, 0, 5); spn.rotation.z = -s * 0.5; }
            segs.push(seg);
            p = seg;
        }
        // talons at the tip
        const tip = Grp(p, s * 38, 0, 0);
        for (const [a, z] of [[-0.6, -12], [0, 0], [0.6, 12]]) { const c = Co(tip, BLACK, 8, 58, s * 26, 0, z, 6); c.rotation.z = -s * (Math.PI / 2) + a * s - s * 0.5; }
        arms.push({ sh, segs, s });
    }

    // embers drifting up around him
    const embers = [];
    for (let i = 0; i < 14; i++) {
        const e = S(rig, EMBER, 5, 5, 5, 0, 0, 0);
        embers.push({ e, a: r() * Math.PI * 2, rad: 140 + r() * 160, ph: r(), sp: 0.15 + r() * 0.2 });
    }
    addOutlines(root);

    const st = { t: 0, atk: 0, roar: 0 };
    root.userData.update = (dt, state) => {
        st.t += dt; const t = st.t;
        st.atk += ((state === 'attack' ? 1 : 0) - st.atk) * Math.min(1, dt * 6);
        st.roar += ((state === 'roar' ? 1 : 0) - st.roar) * Math.min(1, dt * 6);
        const atk = st.atk, roar = st.roar;
        rig.position.y = 60 + Math.sin(t * 1.3) * 16;                    // he hovers
        torso.rotation.z = -atk * 0.14 + Math.sin(t * 0.9) * 0.02;
        torso.rotation.x = roar * -0.08;
        // the shadow seethes: spikes flex and flare, wisps sway
        const flare = 1 + roar * 0.45 + atk * 0.15;
        for (const k of spikes) k.sp.rotation.set(k.rx * flare + Math.sin(t * 2.2 + k.ph) * 0.07, 0, k.rz * flare + Math.cos(t * 1.9 + k.ph) * 0.07);
        for (const k of wisps) { k.w.rotation.z = Math.sin(t * 1.6 + k.ph) * 0.25; k.w.rotation.x = Math.cos(t * 1.3 + k.ph) * 0.2; }
        // arms: a slow menacing sway; attack raises them and swipes; roar throws them wide
        for (const { sh, segs, s } of arms) {
            const swipe = atk * (1.1 + Math.sin(t * 7) * 0.35);
            sh.rotation.z = s * (0.1 + Math.sin(t * 1.5 + s) * 0.08 + swipe * 0.8 + roar * 0.35);
            sh.rotation.y = -s * atk * 0.5;
            // a crescent: out and up from the shoulder, hooking down to the talons (curling tighter on attack)
            const bend = 0.5 + atk * 0.12 - roar * 0.2;
            segs.forEach((g, i) => { if (i) g.rotation.z = -s * (bend + Math.sin(t * 1.7 - i * 0.5) * 0.06); else g.rotation.z = s * (0.5 + roar * 0.2); });
        }
        // head: bob, lunge on attack, rear back on roar; jaw opens
        head.position.x = 34 + atk * 50;
        head.rotation.z = Math.sin(t * 0.8) * 0.05 - atk * 0.12 + roar * 0.5;
        jaw.rotation.z = -0.05 - atk * 0.45 - roar * 0.75 - Math.max(0, Math.sin(t * 0.7)) * 0.06;
        // eyes blink now and then (all at once when he roars, they burn brighter instead)
        for (const e of eyes) {
            e.next -= dt;
            if (e.next <= 0 && e.shut <= 0) { e.shut = 0.16; e.next = 2 + Math.random() * 5; }
            if (e.shut > 0) e.shut -= dt;
            e.ball.scale.y = e.shut > 0 && roar < 0.5 ? 0.12 : 1;
        }
        chestIris.ball.scale.x = 1 + atk * 0.25 + roar * 0.35;
        RED.emissiveIntensity = 1.4 + Math.sin(t * 3) * 0.25 + roar * 1.6 + atk * 0.6;
        EMBER.emissiveIntensity = 1.0 + Math.sin(t * 5) * 0.3 + roar;
        for (const k of embers) {
            const u = (k.ph + t * k.sp) % 1;
            k.e.position.set(Math.cos(k.a + t * 0.3) * k.rad, 40 + u * 520, Math.sin(k.a + t * 0.3) * k.rad * 0.6);
            k.e.scale.setScalar(5 * (1 - u) + 1);
        }
    };
    root.userData.update(0.016, 'idle');
    root.userData.width = 760;
    return root;
}

export function buildHellPreview(dog, scene) {
    const group = new THREE.Group();
    const keep = { bg: scene.background, fog: scene.fog };
    scene.background = hellSkyTex();
    scene.fog = new THREE.Fog(0x6A1A12, 2200, 9500);
    const bt = basaltTex().clone(); bt.needsUpdate = true;
    groundPlane(group, bt, 9000 / 420, GROUND_Y, 20, 560);
    const bt2 = basaltTex().clone(); bt2.needsUpdate = true; bt2.repeat.set(9000 / 420, 2);
    const ledge = new THREE.Mesh(new THREE.PlaneGeometry(9000, 900), noOutline(toon(0xffffff, { map: bt2, unique: true })));
    ledge.rotation.x = -Math.PI / 2; ledge.position.set(0, GROUND_Y + 1, -262 - 450);
    group.add(ledge);
    B(group, 0x24161A, 9000, 120, 40, 0, GROUND_Y - 58, -1180).userData.noHull = true;    // the cliff edge
    const lt = lavaTex().clone(); lt.needsUpdate = true; lt.repeat.set(60, 20);
    const lava = new THREE.Mesh(new THREE.PlaneGeometry(30000, 9000), noOutline(toon(0xffffff, { map: lt, unique: true, emissive: 0xffffff, emissiveMap: lt, emissiveIntensity: 0.9 })));
    lava.rotation.x = -Math.PI / 2; lava.position.set(0, GROUND_Y - 120, -1200 - 4500);
    group.add(lava);
    const zig = buildZiggurat(); zig.position.set(1400, GROUND_Y - 120, -7600); group.add(zig);
    const step = scroller(group, [
        { z: -4200, y: GROUND_Y - 120, makers: [(r) => buildRockSpire(500 + r() * 700)], gap: [200, 900] },
        { z: -2200, y: GROUND_Y - 120, makers: [(r) => buildRockSpire(300 + r() * 400)], gap: [300, 1100] },
        { z: -700, makers: [(r) => buildRitualCircle(220 + r() * 60), () => buildBrazierPillar(260), () => buildBrazierPillar(320)], gap: [180, 520], jitter: 40 },
        { z: -360, makers: [() => buildBrazierPillar(200)], gap: [900, 1500], jitter: 20 },
    ], 13);
    const embers = motes(group, 320, 0xFFA040, [5000, GROUND_Y, 1800, 6000], 4);
    // hooded cultists walking the road
    const walkers = [];
    for (let i = 0; i < 5; i++) { const w = buildWalker(i, i, 'hooded'); w.position.set(-200 + i * 420, GROUND_Y, 0); w.rotation.y = Math.PI + 0.35; group.add(w); walkers.push(w); }
    dog.position.set(-560, GROUND_Y, 0); dog.rotation.y = -0.3; group.add(dog);
    const speed = 210;
    let t = 0;
    return {
        group,
        update(dt) {
            t += dt;
            const dx = speed * dt;
            bt.offset.x += dx / 420; bt2.offset.x += dx / 420;
            lt.offset.x += dx / 300 + dt * 0.01; lt.offset.y = Math.sin(t * 0.3) * 0.02;
            step(dx, dt);
            zig.userData.update(dt);
            embers.position.y = (t * 60) % 600 - 300;
            for (const w of walkers) { w.position.x -= dx + 70 * dt; if (w.position.x < -1100) w.position.x += 2200; w.userData.update(dt, 'walk'); }
            if (dog.userData.update) dog.userData.update(dt, 'walk');
        },
        dispose() { scene.background = keep.bg; scene.fog = keep.fog; },
    };
}
