// Desert biome assets (not wired into a level yet): the road out past the
// river bridge into an ancient-Egypt desert.
//
//  buildPyramid(size, opts)   stepped-course pyramid; opts.cap: white casing cap,
//                             opts.gold: gold capstone
//  buildSphinx()              the great Sphinx, lying in its pit
//  buildObelisk(h)            with carved glyphs (a corgi and a lizard among them)
//  buildPalm(h, lean)         date palm
//  buildColumn(h, broken)     lotus column, optionally snapped off
//  buildTempleRuin()          two columns and a carved lintel, plus rubble
//  buildDune(w, h)            a soft sand dune
//  buildDesertPreview()       dev preview (?viewer=1&solo=desert)
//
// Units are world units like the street: ground at GROUND_Y, z toward camera.
import * as THREE from 'three';
import { toon, noOutline, G as Grp, S, B, Cy, Co, Tor, addOutlines, shade } from './toon.js';
import { GROUND_Y } from './world.js';
import { buildWalker, buildChariot, buildCamelRider } from './models.js';

const SAND = 0xE6C58E, SAND_DK = 0xCFA56C, STONE = 0xD9B583, STONE_DK = 0xB98E5E, GOLD = 0xE8B84A, LAPIS = 0x2F5DA8;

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
const matCache = {};
function texMat(key, tex, color) {
    if (matCache[key]) return matCache[key];
    const m = toon(color || 0xffffff, { map: tex, unique: true });
    m.userData.cached = true;
    return (matCache[key] = m);
}

// ------------------------------------------------------------------ textures
function courseTex() {             // stone courses for pyramids
    return canvasTex('courses', 256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#E2BF88'; ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 16) {
            ctx.fillStyle = 'rgba(150,100,60,0.45)'; ctx.fillRect(0, y, w, 3);
            const off = (y / 16) % 2 ? 0 : 24;
            for (let x = off; x < w; x += 48) { ctx.fillStyle = 'rgba(150,100,60,0.25)'; ctx.fillRect(x, y, 2, 16); }
        }
        for (let i = 0; i < 500; i++) { ctx.fillStyle = `rgba(255,240,210,${Math.random() * 0.25})`; ctx.fillRect(Math.random() * w, Math.random() * h, 3, 2); }
    });
}
function roadTex() {               // big sandstone flags dusted with sand
    return canvasTex('droad', 512, 512, (ctx, w, h) => {
        ctx.fillStyle = '#DDB57E'; ctx.fillRect(0, 0, w, h);
        const r = rng(5);
        for (let y = 0; y < h; y += 128) for (let x = (y / 128) % 2 ? 0 : 96; x < w + 192; x += 192) {
            ctx.fillStyle = `rgb(${210 + r() * 20},${170 + r() * 18},${115 + r() * 15})`;
            ctx.fillRect(x - 192 + 4, y + 4, 184, 120);
        }
        ctx.strokeStyle = 'rgba(140,90,60,0.5)'; ctx.lineWidth = 3;
        for (let y = 0; y <= h; y += 128) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
        for (let i = 0; i < 40; i++) {      // sand drifted over the stones
            ctx.fillStyle = 'rgba(240,210,150,0.55)';
            ctx.beginPath(); ctx.ellipse(r() * w, r() * h, 30 + r() * 60, 6 + r() * 10, 0, 0, Math.PI * 2); ctx.fill();
        }
    });
}
function sandTex() {
    return canvasTex('sand', 256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#E8C891'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(190,140,90,0.35)'; ctx.lineWidth = 2;
        for (let y = 6; y < h; y += 14) { ctx.beginPath(); ctx.moveTo(0, y); for (let x = 0; x <= w; x += 16) ctx.lineTo(x, y + Math.sin(x / 20 + y) * 3); ctx.stroke(); }
    });
}
// a strip of made-up glyphs: eyes, birds, waves, ankhs, a corgi and a lizard
function glyphTex() {
    return canvasTex('glyphs', 64, 512, (ctx, w, h) => {
        ctx.fillStyle = '#D9B583'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#7A4F34'; ctx.strokeStyle = '#7A4F34'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        const glyphs = [
            (y) => { ctx.beginPath(); ctx.ellipse(32, y, 18, 9, 0, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(32, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(24, y + 9); ctx.lineTo(20, y + 20); ctx.stroke(); },
            (y) => { for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(10, y - 10 + k * 10); for (let x = 10; x <= 54; x += 8) ctx.lineTo(x, y - 10 + k * 10 + ((x / 8) % 2 ? -4 : 4)); ctx.stroke(); } },
            (y) => { ctx.beginPath(); ctx.ellipse(32, y - 12, 8, 10, 0, 0, Math.PI * 2); ctx.stroke(); ctx.fillRect(30, y - 2, 4, 24); ctx.fillRect(18, y, 28, 4); },
            (y) => { ctx.beginPath(); ctx.ellipse(28, y + 2, 16, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(44, y - 8, 6, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(48, y - 8); ctx.lineTo(56, y - 6); ctx.stroke(); ctx.fillRect(22, y + 8, 3, 12); ctx.fillRect(32, y + 8, 3, 12); },   // bird
            (y) => {   // corgi: long body, short legs, big ears
                ctx.beginPath(); ctx.ellipse(30, y + 2, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.arc(50, y - 6, 7, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.moveTo(46, y - 10); ctx.lineTo(47, y - 22); ctx.lineTo(52, y - 12); ctx.moveTo(52, y - 11); ctx.lineTo(56, y - 21); ctx.lineTo(57, y - 8); ctx.fill();
                for (const x of [16, 24, 36, 44]) ctx.fillRect(x, y + 6, 4, 8);
            },
            (y) => {   // lizard on two legs
                ctx.beginPath(); ctx.ellipse(32, y, 7, 14, 0, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.ellipse(38, y - 16, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
                ctx.beginPath(); ctx.moveTo(28, y + 10); ctx.quadraticCurveTo(10, y + 20, 8, y + 4); ctx.stroke();
                ctx.fillRect(28, y + 12, 3, 10); ctx.fillRect(34, y + 12, 3, 10);
            },
            (y) => { ctx.beginPath(); ctx.arc(32, y, 14, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(32, y, 4, 0, Math.PI * 2); ctx.fill(); },   // sun
        ];
        glyphs.forEach((g, i) => g(36 + i * 70));
        ctx.fillStyle = 'rgba(120,80,50,0.4)'; ctx.fillRect(0, 0, 3, h); ctx.fillRect(w - 3, 0, 3, h);
    });
}
function skyTex() {
    return canvasTex('dsky', 4, 256, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#9FD0D8'); g.addColorStop(0.55, '#F2E0B0'); g.addColorStop(1, '#F6C98E');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }, false);
}

// ------------------------------------------------------------------ pieces
function flatGeo(geo) { const g = geo.toNonIndexed(); g.computeVertexNormals(); return g; }
export function buildPyramid(size, opts) {
    opts = opts || {};
    const root = new THREE.Group();
    const h = size * 0.64;
    const tex = courseTex().clone(); tex.needsUpdate = true;
    tex.repeat.set(4, Math.round(h / 40));
    const mat = toon(0xffffff, { map: tex, unique: true });
    const body = new THREE.Mesh(flatGeo(new THREE.ConeGeometry(size / Math.SQRT2, h, 4, 1)), mat);
    body.rotation.y = Math.PI / 4; body.position.y = h / 2;
    root.add(body);
    if (opts.cap) {   // the polished white casing that's left near the top
        const c = new THREE.Mesh(flatGeo(new THREE.ConeGeometry(size / Math.SQRT2 * 0.2, h * 0.2, 4, 1)), toon(0xF4E7C8));
        c.rotation.y = Math.PI / 4; c.position.y = h * 0.9 + 1; c.scale.setScalar(1.01);
        root.add(c);
    }
    if (opts.gold) {
        const c = new THREE.Mesh(flatGeo(new THREE.ConeGeometry(size / Math.SQRT2 * 0.07, h * 0.07, 4, 1)), toon(GOLD, { emissive: GOLD, emissiveIntensity: 0.25 }));
        c.rotation.y = Math.PI / 4; c.position.y = h * 0.965 + 2;
        root.add(c);
    }
    // sand piled around the base
    const drift = S(root, SAND, size * 0.62, size * 0.05, size * 0.62, 0, 0, 0);
    drift.userData.noHull = true;
    addOutlines(root);
    root.userData.width = size * 1.2;
    return root;
}

export function buildSphinx() {
    const root = new THREE.Group();
    const rig = Grp(root);
    const SK = 0xDDB27A, SKD = 0xC79A62;
    // the pit walls it lies in
    B(rig, STONE_DK, 760, 40, 260, 0, 20, -40);
    // lion body lying down, facing +x
    S(rig, SK, 190, 70, 90, -40, 100, 0);
    S(rig, SK, 90, 80, 92, -190, 100, 0);             // haunch
    for (const z of [-48, 48]) {
        S(rig, SKD, 70, 40, 30, -180, 60, z);          // back leg tucked
        B(rig, SK, 220, 36, 46, 190, 50, z);           // long front paws
        S(rig, SK, 30, 22, 26, 300, 46, z);
    }
    // tail curling along the side
    const tail = Cy(rig, SKD, 9, 9, 160, -150, 40, 92, 8); tail.rotation.z = Math.PI / 2;
    // chest and neck
    S(rig, SK, 84, 120, 86, 110, 160, 0);
    const head = Grp(rig, 150, 300, 0);
    head.rotation.y = -0.55;                     // turned a little toward the street
    head.scale.setScalar(1.3);
    const nm = toon(0xffffff, { map: canvasTex('nemes', 64, 64, (ctx) => { for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#B98A58' : '#E6C48E'; ctx.fillRect(0, i * 8, 64, 8); } }), unique: true });
    nm.userData.cached = true;
    // the nemes: a striped cap, the big side flaps flaring out, lappets on the chest
    S(head, nm, 56, 44, 60, -10, 22, 0);
    for (const s of [-1, 1]) {
        const flap = B(head, nm, 36, 130, 18, -8, -30, s * 60); flap.rotation.x = s * -0.22;
        B(head, nm, 22, 80, 16, 26, -96, s * 34);
    }
    B(head, nm, 40, 90, 70, -40, -40, 0);         // the back fold
    // the face
    S(head, SK, 46, 56, 46, 6, -6, 0);
    B(head, SKD, 10, 12, 104, 34, 22, 0);         // brow band
    for (const s of [-1, 1]) {
        const eye = S(head, 0x5E3E2C, 3.4, 5, 11, 47, 2, s * 18); eye.rotation.x = s * 0.2;
        B(head, SKD, 8, 4, 22, 46, 12, s * 18);     // heavy lids
        S(head, SK, 8, 16, 8, 0, -4, s * 47);       // ears
    }
    B(head, SKD, 12, 22, 16, 50, -14, 0);         // where the nose broke off
    B(head, 0x8E5E44, 5, 3, 24, 49, -34, 0);
    B(head, SKD, 22, 34, 22, 40, -70, 0);         // a stub of the beard
    // a few cracks and missing chunks
    B(rig, 0x9C7448, 2, 60, 3, 40, 110, 91).rotation.z = 0.4;
    B(rig, 0x9C7448, 2, 40, 3, -150, 120, 93).rotation.z = -0.3;
    addOutlines(root);
    root.scale.setScalar(1.25);
    root.userData.width = 980;
    return root;
}

export function buildObelisk(h) {
    h = h || 520;
    const root = new THREE.Group();
    const gt = glyphTex();
    const sideMat = texMat('obelisk', gt);
    const shaft = new THREE.Mesh(flatGeo(new THREE.CylinderGeometry(24 / Math.SQRT2 * 1.4, 40 / Math.SQRT2 * 1.4, h, 4, 1)), sideMat);
    shaft.rotation.y = Math.PI / 4; shaft.position.y = h / 2 + 30;
    root.add(shaft);
    const top = new THREE.Mesh(flatGeo(new THREE.ConeGeometry(24, 40, 4, 1)), toon(GOLD, { emissive: GOLD, emissiveIntensity: 0.2 }));
    top.rotation.y = Math.PI / 4; top.position.y = h + 30 + 20;
    root.add(top);
    B(root, STONE_DK, 110, 30, 110, 0, 15, 0);
    addOutlines(root);
    root.userData.width = 140;
    return root;
}

export function buildPalm(h, lean) {
    h = h || 300; lean = lean || 0;
    const root = new THREE.Group();
    const trunk = Grp(root);
    const n = 9;
    let x = 0;
    for (let i = 0; i < n; i++) {
        const y = i * h / n;
        x = Math.sin((i / n) * 1.2) * lean;
        const seg = Cy(trunk, i % 2 ? 0x9B6E4A : 0x8A5F3F, 11 - i * 0.4, 13 - i * 0.4, h / n + 4, x, y + h / n / 2, 0, 8);
        seg.rotation.z = -lean / h * 1.2;
    }
    const crown = Grp(root, x, h, 0);
    const fr = 0x6E9F5A, fr2 = 0x5A8A4C;
    for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2;
        const leaf = Grp(crown);
        leaf.rotation.y = a;
        const l1 = S(leaf, i % 2 ? fr : fr2, 50, 4, 13, 44, 6, 0); l1.rotation.z = 0.15;
        const l2 = S(leaf, i % 2 ? fr : fr2, 40, 3.5, 10, 100, -18, 0); l2.rotation.z = -0.5;
    }
    for (let i = 0; i < 5; i++) S(crown, 0xB8562E, 6, 7, 6, Math.cos(i) * 10, -10, Math.sin(i) * 10);   // dates
    addOutlines(root);
    root.userData.width = 180;
    return root;
}

export function buildColumn(h, broken) {
    h = h || 300;
    const root = new THREE.Group();
    const r = 30;
    const shaftH = broken ? h * 0.55 : h;
    Cy(root, STONE_DK, r + 14, r + 16, 18, 0, 9, 0, 16);
    Cy(root, STONE, r, r + 3, shaftH, 0, 18 + shaftH / 2, 0, 16);
    for (let y = 50; y < shaftH - 20; y += 70) Cy(root, LAPIS, r + 1.5, r + 1.5, 6, 0, 18 + y, 0, 16);   // painted bands
    if (broken) {
        // a jagged break and the piece that fell off
        for (let i = 0; i < 5; i++) { const c = Co(root, STONE, 9 + (i % 2) * 6, 16 + (i % 3) * 8, Math.cos(i * 1.3) * 16, 18 + shaftH + 4, Math.sin(i * 1.3) * 16, 6); c.rotation.z = (i - 2) * 0.2; }
        const fallen = Grp(root, 80, 30, 40); fallen.rotation.z = Math.PI / 2; fallen.rotation.y = 0.4;
        Cy(fallen, STONE, r, r, 120, 0, 0, 0, 16);
    } else {
        // lotus capital and abacus block
        Co(root, STONE, r + 20, 40, 0, 18 + h + 20, 0, 16).rotation.x = Math.PI;
        for (let i = 0; i < 8; i++) { const p = S(root, 0x6E9F8A, 10, 18, 6, Math.cos(i * Math.PI / 4) * (r + 12), 18 + h + 18, Math.sin(i * Math.PI / 4) * (r + 12)); p.rotation.y = -i * Math.PI / 4; }
        B(root, STONE_DK, r * 2.4, 18, r * 2.4, 0, 18 + h + 49, 0);
    }
    addOutlines(root);
    root.userData.width = broken ? 200 : 110;
    return root;
}

export function buildTempleRuin() {
    const root = new THREE.Group();
    const H = 320;
    for (const x of [-150, 150]) { const c = buildColumn(H, false); c.position.x = x; root.add(c); }
    const lintel = Grp(root, 0, H + 18 + 58 + 30, 0);
    B(lintel, STONE, 440, 60, 80, 0, 0, 0);
    // a carved, painted frieze on its face
    const fz = new THREE.Mesh(new THREE.PlaneGeometry(400, 40), texMat('frieze', canvasTex('frieze', 512, 64, (ctx, w, h) => {
        ctx.fillStyle = '#D9B583'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#2F5DA8'; ctx.fillRect(0, 0, w, 8); ctx.fillRect(0, h - 8, w, 8);
        ctx.fillStyle = '#C9524A';
        for (let x = 20; x < w; x += 60) { ctx.beginPath(); ctx.arc(x, h / 2, 10, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#3FB8A8'; ctx.fillRect(x + 20, h / 2 - 12, 14, 24); ctx.fillStyle = '#C9524A'; }
    }, false)));
    noOutline(fz.material);
    fz.position.set(0, 0, 40.5);
    lintel.add(fz);
    // winged sun disc over the middle
    S(lintel, GOLD, 14, 14, 6, 0, 0, 44);
    for (const s of [-1, 1]) { const w = S(lintel, LAPIS, 40, 8, 4, s * 50, 2, 43); w.rotation.z = s * 0.1; }
    // rubble
    const r = rng(11);
    for (let i = 0; i < 7; i++) { const b = B(root, i % 2 ? STONE : STONE_DK, 30 + r() * 40, 20 + r() * 20, 30 + r() * 30, -220 + r() * 440, 12, 40 + r() * 60); b.rotation.y = r() * 3; }
    addOutlines(root);
    root.userData.width = 520;
    return root;
}

export function buildDune(w, h) {
    const root = new THREE.Group();
    const m = toon(SAND);
    S(root, m, w / 2, h, w / 4, 0, 0, 0);
    S(root, shade(SAND, 0.94), w / 3, h * 0.8, w / 5, w * 0.25, -h * 0.1, -w * 0.05);
    root.userData.width = w;
    return root;
}

// ------------------------------------------------------------------ dev preview
// The desert street scrolling by: layered dunes, pyramids, the Sphinx, palms,
// obelisks and ruins, with Egyptian-dressed lizards walking the road.
export function buildDesertPreview(dog, scene) {
    const group = new THREE.Group();
    const keep = { bg: scene.background, fog: scene.fog };
    scene.background = skyTex();
    scene.fog = new THREE.Fog(0xF2DDB0, 2600, 9500);
    // ground: stone road, a low kerb, sand beyond
    const rt = roadTex().clone(); rt.needsUpdate = true; rt.repeat.set(9000 / 420, 1);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(9000, 560), noOutline(toon(0xffffff, { map: rt, unique: true })));
    road.rotation.x = -Math.PI / 2; road.position.set(0, GROUND_Y, 20);
    group.add(road);
    B(group, 0xC79A62, 9000, 12, 14, 0, GROUND_Y + 5, -262).userData.noHull = true;
    const st = sandTex().clone(); st.needsUpdate = true; st.repeat.set(30000 / 400, 9000 / 400);
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(30000, 9000), noOutline(toon(0xffffff, { map: st, unique: true })));
    sand.rotation.x = -Math.PI / 2; sand.position.set(0, GROUND_Y + 2, -268 - 4500);
    group.add(sand);
    // a hot sun
    const sun = new THREE.Mesh(new THREE.SphereGeometry(220, 24, 16), noOutline(new THREE.MeshBasicMaterial({ color: 0xFFF4D0, fog: false })));
    sun.position.set(-2600, 2300, -7600);
    group.add(sun);

    const D = 1679;
    const half = (z) => 800 * (D - z) / D + 600;
    const r = rng(3);
    const rows = [];
    // `first` makers are placed first, and the row is then rotated so they start on screen
    const row = (z, makers, gap, first) => {
        const items = [];
        const W = half(z) * 2;
        let x = -W / 2, n = 0;
        while (x < W / 2) {
            const m = first && n < first.length ? first[n]() : makers[Math.floor(r() * makers.length)]();
            n++;
            x += m.userData.width / 2 + gap[0] + r() * (gap[1] - gap[0]);
            m.position.set(x, GROUND_Y, z + (r() - 0.5) * 120);
            x += m.userData.width / 2;
            group.add(m); items.push(m);
        }
        const Wt = Math.max(W, x + W / 2);
        if (first) { const shift = W / 2 - 500; for (const m of items) m.position.x = ((m.position.x + W / 2 + shift) % Wt + Wt) % Wt - W / 2; }
        rows.push({ items, W: Wt });
    };
    row(-6200, [() => buildPyramid(1500, { cap: true }), () => buildPyramid(1100, { gold: true }), () => buildDune(2400, 260)], [100, 900], [() => buildPyramid(1500, { cap: true }), () => buildPyramid(1100, { gold: true }), () => buildPyramid(800)]);
    row(-3600, [() => buildPyramid(700), () => buildDune(1400, 180), () => buildDune(1000, 140), () => buildPalm(320, 30)], [80, 500]);
    row(-1700, [() => buildTempleRuin(), () => buildDune(900, 110), () => buildPalm(340, -40), () => buildObelisk(600)], [150, 600], [() => buildSphinx(), () => buildPalm(340, -30), () => buildTempleRuin()]);
    row(-480, [() => buildPalm(280 + r() * 80, (r() - 0.5) * 80), () => buildObelisk(440), () => buildColumn(260, true), () => buildColumn(300, false)], [180, 520]);
    // lizards in Egyptian dress walking the road
    const walkers = [];
    for (let i = 0; i < 5; i++) {
        const w = buildWalker(i, i, 'egypt');
        w.position.set(-200 + i * 420, GROUND_Y, 0);
        w.rotation.y = Math.PI + 0.35;
        group.add(w); walkers.push(w);
    }
    // chariots race past; camels plod along a little slower than the dog
    const riders = [
        { m: buildChariot(0, 1), v: 420, x: 300 },
        { m: buildCamelRider(0, 3), v: 40, x: 900 },
        { m: buildChariot(1, 4), v: 380, x: 1700 },
        { m: buildCamelRider(1, 0), v: 30, x: 2300 },
    ];
    for (const rd of riders) { rd.m.position.set(rd.x - 1100, GROUND_Y, 60); rd.m.rotation.y = Math.PI + 0.35; group.add(rd.m); }
    dog.position.set(-560, GROUND_Y, 0); dog.rotation.y = -0.3;
    group.add(dog);
    const speed = 210;
    return {
        group,
        update(dtSec) {
            const dx = speed * dtSec;
            rt.offset.x += dx / 420;
            for (const rw of rows) for (const m of rw.items) {
                m.position.x -= dx;
                if (m.position.x < -rw.W / 2) m.position.x += rw.W;
            }
            for (const w of walkers) {
                w.position.x -= dx + 90 * dtSec;
                if (w.position.x < -1100) w.position.x += 2200;
                w.userData.update(dtSec, 'walk');
            }
            for (const rd of riders) {
                rd.m.position.x -= dx + rd.v * dtSec;
                if (rd.m.position.x < -1400) rd.m.position.x += 2800;
                rd.m.userData.update(dtSec);
            }
            dog.userData.update && dog.userData.update(dtSec, 'walk');
        },
        dispose() { scene.background = keep.bg; scene.fog = keep.fog; },
    };
}
