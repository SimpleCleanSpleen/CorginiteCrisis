// The desert (levels 13 to 18): the road out past the
// river bridge into an ancient-Egypt desert.
//
//  buildPyramid(size, opts)   block-course pyramid; opts.cap: casing cap,
//  buildGiza(scale)           the three Giza pyramids on a sand mound,
//                             opts.gold: gold capstone
//  buildSphinx()              the great Sphinx, lying in its pit
//  buildObelisk(h)            with carved glyphs (a corgi and a lizard among them)
//  buildPalm(h, lean)         date palm
//  buildColumn(h, broken)     lotus column, optionally snapped off
//  buildTempleRuin()          two columns and a carved lintel, plus rubble
//  buildMonument(id, k, ry)   one of the Meshy models by name: also steppyramid, ruins, pylon,
//                             colossus, cattemple, cliff, mudhouse, market, domes, tents
//  buildDune(w, h)            a soft sand dune
//  buildBrazier()             a bowl of fire on a stand
//  DesertRun                  the whole scene, scrolling by (theme: day, dusk or night)
//  buildDesertPreview()       dev preview (?viewer=1&solo=desert)
//
// Units are world units like the street: ground at GROUND_Y, z toward camera.
import * as THREE from 'three';
import { toon, noOutline, G as Grp, S, B, Cy, Co, Tor, addOutlines, shade, disposeModel } from './toon.js';
import { meshy, desertReady } from './meshy.js';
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
function texMat(key, tex, color, vcol) {
    if (matCache[key]) return matCache[key];
    const m = toon(color || 0xffffff, { map: tex, unique: true });
    if (vcol) m.vertexColors = true;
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
const SKIES = { day: ['#9FD0D8', '#F2E0B0', '#F6C98E'], dusk: ['#6A4A78', '#E2856A', '#F7C078'], night: ['#141433', '#2C2F66', '#5A4E86'] };
function skyTex(theme) {
    return canvasTex('dsky' + theme, 4, 256, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        SKIES[theme].forEach((c, i) => g.addColorStop([0, 0.55, 1][i], c));
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }, false);
}

// ------------------------------------------------------------------ pieces
// A Meshy model (meshy.js, MESHY_DESERT) k times its usual size and turned by ry, or null
// if it hasn't loaded: the first builders below then make their own.
export function buildMonument(id, k, ry) {
    const m = meshy(id);
    if (!m) return null;
    const [w, , d] = m.userData.size, c = Math.abs(Math.cos(ry || 0)), s = Math.abs(Math.sin(ry || 0)), root = new THREE.Group();
    k = k || 1;
    m.scale.setScalar(k); m.rotation.y = ry || 0;
    root.add(m);
    root.userData.width = (w * c + d * s) * k;
    return root;
}
function flatGeo(geo) { const g = geo.toNonIndexed(); g.computeVertexNormals(); return g; }
// Big cartoon blocks in horizontal courses, outlined in the game's brown.
function blockTex() {
    return canvasTex('blocks', 256, 256, (ctx, w, h) => {
        const r = rng(11);
        ctx.fillStyle = '#A0614E'; ctx.fillRect(0, 0, w, h);
        const rows = 6, rh = h / rows;
        for (let i = 0; i < rows; i++) {
            const y = i * rh, off = i % 2 ? 0 : 0.5;
            for (let k = -1; k < 3; k++) {
                const bw = w / 2.4, x = (k + off) * bw + (r() - 0.5) * 18;
                const c = 212 + r() * 22;
                ctx.fillStyle = `rgb(${c},${c * 0.79 | 0},${c * 0.55 | 0})`;
                ctx.beginPath(); ctx.roundRect(x + 1.5, y + 1.5, bw - 3, rh - 3, 5); ctx.fill();
                ctx.fillStyle = 'rgba(255,245,220,0.35)';               // sunlit top edge
                ctx.fillRect(x + 8, y + 5, bw - 16, 4);
                ctx.fillStyle = 'rgba(141,70,69,0.18)';                  // a chip or two
                for (let j = 0; j < 2; j++) { ctx.beginPath(); ctx.ellipse(x + 15 + r() * (bw - 30), y + 12 + r() * (rh - 24), 5, 3, 0, 0, 7); ctx.fill(); }
            }
        }
    });
}
// The smooth casing still clinging to the top of the big one, with a broken lower edge.
function casingTex() {
    return canvasTex('casing', 256, 256, (ctx, w, h) => {
        const r = rng(3);
        ctx.clearRect(0, 0, w, h);
        // canvas y=0 is the top of the texture = the apex end (v=1)
        const pts = [];
        for (let x = 0; x <= w; x += 16) pts.push([x, h * 0.78 + (r() - 0.5) * 34]);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 0);
        for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
        ctx.fillStyle = '#F2DDB0'; ctx.fill();
        ctx.strokeStyle = '#8D4645'; ctx.lineWidth = 5; ctx.beginPath();
        pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
        ctx.fillStyle = '#D9BE8C'; ctx.beginPath();                        // a broken ledge under the edge
        pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y + 9) : ctx.moveTo(x, y + 9));
        for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i][0], pts[i][1] + 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(141,70,69,0.35)'; ctx.lineWidth = 2;           // a few faint joints
        for (let i = 0; i < 10; i++) { const x = r() * w, y = r() * h * 0.6 + 20; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 18, y); ctx.lineTo(x + 18, y + 8); ctx.stroke(); }
    }, false);
}
// Four triangular faces with flat UVs: u runs along the base, v up the face,
// so courses stay level. uRep/vRep are texture repeats across a face.
function pyramidGeo(base, h, uRep, vRep) {
    const pos = [], uv = [], col = [];
    const b = base / 2;
    for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
        const rot = (x, z) => [x * c + z * s, -x * s + z * c];
        const [ax, az] = rot(-b, b), [bx, bz] = rot(b, b);
        pos.push(ax, 0, az, bx, 0, bz, 0, h, 0);
        uv.push(0, 0, uRep, 0, uRep / 2, vRep);
        const k = [1, 0.8, 0.8, 0.8][i];                  // the faces turned from the sun are shadier
        col.push(k, k, k, k, k, k, k, k, k);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
}
export function buildPyramid(size, opts) {
    opts = opts || {};
    const made = buildMonument('pyramid', size / 1000, 0.5);
    if (made) return made;
    const root = new THREE.Group();
    const h = size * 0.64;
    const body = Grp(root);
    body.rotation.y = Math.PI / 4 - 0.22;              // a corner toward us: one sunny face, one shady
    const blk = blockTex();
    const rows = Math.max(6, Math.round(h / 42));
    body.add(new THREE.Mesh(pyramidGeo(size, h, size / 110, rows / 6), texMat('pyrblock', blk, 0xffffff, true)));
    if (opts.cap) {   // the polished casing left near the top
        const k = 0.36;
        const cap = new THREE.Mesh(pyramidGeo(size * k * 1.012, h * k * 1.012, 1, 1),
            noOutline(toon(0xffffff, { map: casingTex(), transparent: true, alphaTest: 0.5, unique: true })));
        cap.material.vertexColors = true;
        cap.position.y = h * (1 - k) - h * k * 0.006;
        cap.userData.noHull = true;
        body.add(cap);
    }
    if (opts.gold) {
        const k = 0.07;
        const c = new THREE.Mesh(pyramidGeo(size * k * 1.02, h * k * 1.02, 1, 1), toon(GOLD, { emissive: GOLD, emissiveIntensity: 0.25 }));
        c.position.y = h * (1 - k) - 1;
        body.add(c);
    }
    // sand piled around the base
    const drift = S(root, SAND, size * 0.66, size * 0.05, size * 0.5, 0, 0, size * 0.05);
    drift.userData.noHull = true;
    addOutlines(root);
    root.userData.width = size * 1.2;
    return root;
}
// The three pyramids of Giza on one sand mound: the big one in the middle
// still wears its casing cap.
export function buildGiza(scale) {
    scale = scale || 1;
    const root = new THREE.Group();
    const p = (size, x, z, o) => { const m = buildPyramid(size * scale, o); m.position.set(x * scale, 0, z * scale); root.add(m); };
    p(1500, 0, -500, { cap: true });
    p(1000, 820, -900);
    p(1050, -700, 0);
    const mound = S(root, SAND, 1500 * scale, 50 * scale, 700 * scale, 0, 0, -350 * scale);
    mound.userData.noHull = true;
    root.userData.width = 3000 * scale;
    return root;
}

export function buildSphinx() {
    const made = buildMonument('sphinx', 1, 0.95);
    if (made) return made;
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
    const made = buildMonument('obelisk', h / 460, 0.3);
    if (made) return made;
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
    const made = buildMonument('palm', h / 290, lean * 0.08);         // (each turned its own way)
    if (made) return made;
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
    const made = broken ? null : buildMonument('column', h / 290);
    if (made) return made;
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
    const made = buildMonument('ruins');
    if (made) return made;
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

// a bronze bowl of fire on a stone stand, for the night
let glowMat = null;
export function buildBrazier() {
    const root = new THREE.Group();
    B(root, STONE_DK, 74, 22, 74, 0, 11, 0); Cy(root, STONE, 16, 24, 120, 0, 80, 0, 10); B(root, LAPIS, 40, 8, 40, 0, 120, 0);
    Cy(root, 0xB5793A, 52, 26, 34, 0, 158, 0, 14);
    addOutlines(root);
    const flames = [[0xE8683A, 34, 78, 0], [0xF6A93C, 24, 58, 6], [0xFFE58A, 13, 36, 12]].map(([c, w, h, z]) => {
        const m = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 9), noOutline(new THREE.MeshBasicMaterial({ color: c })));
        m.geometry.translate(0, 0.5, 0); m.scale.set(w, h, w); m.position.set(0, 168, z); root.add(m);
        return { m, h };
    });
    if (!glowMat) {
        const c = document.createElement('canvas'); c.width = c.height = 128;
        const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
        g.addColorStop(0, 'rgba(255,190,90,0.65)'); g.addColorStop(1, 'rgba(255,140,60,0)');
        x.fillStyle = g; x.fillRect(0, 0, 128, 128);
        glowMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        glowMat.userData.cached = true;
    }
    const glow = new THREE.Sprite(glowMat);
    glow.position.set(0, 200, 30); root.add(glow);
    root.userData.width = 110;
    root.userData.flicker = (t) => {
        flames.forEach(({ m, h }, i) => { m.scale.y = h * (1 + 0.16 * Math.sin(t * (9 + i * 3) + i) + 0.08 * Math.sin(t * 23)); m.rotation.z = Math.sin(t * (5 + i)) * 0.09; });
        const s = 470 + Math.sin(t * 7) * 18; glow.scale.set(s, s, 1);
    };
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

// ------------------------------------------------------------------ the scene
// A stone road past layered dunes, pyramids, the Sphinx, palms, obelisks and ruins.
// theme 'dusk': sunset at the temple, where the queen of the cats holds court.
// 'night': the valley of the tombs, by moonlight and firelight.
export class DesertRun {
    constructor(scene, opts) {
        const theme = (opts && opts.theme) || 'day', dusk = theme === 'dusk', night = theme === 'night';
        this.scene = scene;
        this.keep = { bg: scene.background, fog: scene.fog };
        scene.background = skyTex(theme);
        scene.fog = new THREE.Fog(dusk ? 0xE59A78 : night ? 0x4A4478 : 0xF2DDB0, 2600, 9500);
        const group = this.group = new THREE.Group();
        scene.add(group);
        // ground: stone road, a low kerb, sand beyond
        const rt = this.road = roadTex().clone(); rt.needsUpdate = true; rt.repeat.set(9000 / 420, 1);
        const road = new THREE.Mesh(new THREE.PlaneGeometry(9000, 560), noOutline(toon(0xffffff, { map: rt, unique: true })));
        road.rotation.x = -Math.PI / 2; road.position.set(0, GROUND_Y, 20);
        group.add(road);
        B(group, 0xC79A62, 9000, 12, 14, 0, GROUND_Y + 5, -262).userData.noHull = true;
        const st = sandTex().clone(); st.needsUpdate = true; st.repeat.set(30000 / 400, 9000 / 400);
        const sand = new THREE.Mesh(new THREE.PlaneGeometry(30000, 9000), noOutline(toon(0xffffff, { map: st, unique: true })));
        sand.rotation.x = -Math.PI / 2; sand.position.set(0, GROUND_Y + 2, -268 - 4500);
        group.add(sand);
        // a hot sun, or a big low one
        const sun = new THREE.Mesh(new THREE.SphereGeometry(dusk ? 620 : 220, 24, 16), noOutline(new THREE.MeshBasicMaterial({ color: dusk ? 0xFFD08A : 0xFFF4D0, fog: false })));
        sun.position.set(dusk ? 900 : -2600, dusk ? 500 : 2300, -7600);
        group.add(sun);
        sun.visible = !night;       // (the moon and the stars are the city's: world.js)

        const D = 1679, half = (z) => 800 * (D - z) / D + 600, r = rng(dusk ? 9 : night ? 21 : 3);
        this.rows = []; this.fires = [];
        // `first` makers are placed first, and the row is then rotated so they start on screen
        const row = (z, makers, gap, first) => {
            const items = [], W = half(z) * 2;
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
            this.rows.push({ items, W: Wt });
        };
        const palm = () => buildPalm(280 + r() * 80, (r() - 0.5) * 80);
        // the town and the monuments; without the models, a plainer desert
        const has = desertReady(), M = (id, k, ry) => () => buildMonument(id, (k || 1) * (0.94 + r() * 0.12), ry != null ? ry : (r() - 0.5) * 0.7);
        const some = (list, plain) => has ? list : plain;
        row(-6200, some([() => buildPyramid(1500), () => buildPyramid(1100), M('steppyramid', 1.5), () => buildDune(2400, 260), M('cliff', 1.2)], [() => buildPyramid(1500, { cap: true }), () => buildPyramid(1100, { gold: true }), () => buildDune(2400, 260)]), [100, 900], [() => buildGiza(), () => buildPyramid(1100, { gold: true })]);
        row(-3600, some([M('steppyramid'), () => buildDune(1400, 180), M('cliff', 0.75), () => buildDune(1000, 140), M('pylon', 1.2), palm, M('domes', 1.2)], [() => buildPyramid(700), () => buildDune(1400, 180), () => buildDune(1000, 140), () => buildPalm(320, 30)]), [80, 500]);
        if (dusk) {
            row(-1700, some([M('temple'), M('colossus'), () => buildTempleRuin(), () => buildObelisk(600), M('pylon')], [() => buildTempleRuin(), () => buildObelisk(600), () => buildDune(900, 110)]), [150, 420],
                some([M('colossus', 1, 0.35), M('cattemple', 1.25, 0), M('colossus', 1, -0.35)], [() => buildTempleRuin(), () => buildSphinx(), () => buildTempleRuin()]));
            row(-480, [() => buildColumn(340, false), () => buildColumn(340, false), () => buildColumn(260, true), () => buildObelisk(440)], [150, 330]);
        } else if (night) {
            // the valley of the tombs: carved gates and guardians, and fires lit along the road
            row(-1700, some([M('pylon'), M('colossus', 1, 0.3), M('temple'), () => buildTempleRuin(), () => buildObelisk(600), M('cliff', 0.5), M('colossus', 1, -0.3)], [() => buildTempleRuin(), () => buildObelisk(600), () => buildDune(900, 110)]), [120, 380],
                some([M('pylon', 1, 0), () => buildSphinx(), M('colossus', 1, 0.3)], [() => buildTempleRuin(), () => buildSphinx()]));
            const fire = () => { const f = buildBrazier(); this.fires.push(f); return f; };
            row(-480, [fire, () => buildColumn(300, false), fire, () => buildColumn(260, true), fire, () => buildObelisk(400), palm], [190, 420]);
        } else {
            row(-1700, some([() => buildTempleRuin(), M('temple'), M('cattemple'), M('pylon'), M('colossus'), M('mudhouse', 1.1), M('mudhouse'), M('domes'), () => buildDune(900, 110), palm, () => buildObelisk(600)],
                [() => buildTempleRuin(), () => buildDune(900, 110), () => buildPalm(340, -40), () => buildObelisk(600)]), [120, 420], [() => buildSphinx(), palm, () => buildTempleRuin()]);
            row(-480, some([palm, palm, M('market', 0.95, 0), M('tents', 0.95), M('market', 0.95, 0.3), () => buildObelisk(400), () => buildColumn(280, false)], [palm, () => buildObelisk(440), () => buildColumn(260, true), () => buildColumn(300, false)]), [180, 480]);
        }
    }
    update(dx) {
        this.road.offset.x += dx / 420;
        const t = performance.now() / 1000;
        for (const [i, f] of this.fires.entries()) f.userData.flicker(t + i * 1.7);
        for (const rw of this.rows) for (const m of rw.items) {
            m.position.x -= dx;
            if (m.position.x < -rw.W / 2) m.position.x += rw.W;
        }
    }
    dispose() {
        this.scene.background = this.keep.bg; this.scene.fog = this.keep.fog;
        this.scene.remove(this.group);
        disposeModel(this.group);
    }
}

// ------------------------------------------------------------------ dev preview
// The same scene with Egyptian-dressed lizards walking the road, chariots and camels.
export function buildDesertPreview(dog, scene) {
    const run = new DesertRun(scene), group = new THREE.Group();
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
            run.update(dx);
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
        dispose() { run.dispose(); },
    };
}
