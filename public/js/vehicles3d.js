// Ships for the river behind the bridge, and a banner plane for any sky.
// The side-view ships sail behind the bridge (level 11); the plan-built ones
// (buildLiner, buildFreighter, buildTugboat) sail round the overworld map.
//
//  buildCruiseShip()          cream liner: portholes, cabin balconies, lifeboats,
//                             twin funnels and a string of signal flags
//  buildContainerShip()       red hull stacked with colorful containers
//  buildBannerPlane(line)     a biplane towing a banner; the propeller spins.
//                             userData.setLine(text) swaps the banner's words.
//
// All face +x (bow / nose), with the waterline (ships) or the plane's center at
// y=0 after placement. Units are world units like the street.
import * as THREE from 'three';
import { toon, noOutline, G, S, B, Cy, Co, Tor, Rod, Cap, addOutlines, mergeStill, shade } from './toon.js';
import { meshy } from './meshy.js';

const OUT = '#8D4645';
function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
}
function fitText(ctx, str, cx, cy, maxW, size, fill) {
    let s = size;
    ctx.font = `${s}px "Lilita One"`;
    while (ctx.measureText(str).width > maxW && s > 8) { s -= 2; ctx.font = `${s}px "Lilita One"`; }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = fill; ctx.fillText(str, cx, cy);
}
// A box whose +z face carries a texture (the side facing the camera).
function facePanel(parent, w, h, d, side, tex, x, y, z) {
    const sm = toon(side), fm = toon(0xffffff, { map: tex, unique: true });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [sm, sm, sm, sm, fm, sm]);
    m.position.set(x, y, z); parent.add(m);
    return m;
}
// A hull from a side profile (x along the ship, y up), extruded across the beam.
// The near side gets a painted texture mapped straight from profile coordinates.
function hull(parent, pts, beam, tex, x0, x1, h, sideColor) {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: beam, bevelEnabled: false, curveSegments: 10 });
    geo.translate(0, 0, -beam / 2);
    tex.repeat.set(1 / (x1 - x0), 1 / h); tex.offset.set(-x0 / (x1 - x0), 0);
    const m = new THREE.Mesh(geo, [toon(0xffffff, { map: tex, unique: true }), toon(sideColor)]);
    parent.add(m);
    return m;
}
function curve(a, b, c, n) {      // quadratic bezier points from a via control b to c
    n = n || 10;
    const out = [];
    for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]); }
    return out;
}

// ------------------------------------------------------------------ CRUISE SHIP
export function buildCruiseShip() {
    const root = new THREE.Group();
    const g = G(root, 0, -34, 0);                 // hull bottom sits 34 below the waterline
    const CREAM = 0xF6EAD2, TEALC = '#6E9C94', BEAM = 170;
    const hullTex = canvasTex(2048, 256, (c, w, h) => {
        const X = (x) => (x + 680) / 1380 * w, Y = (y) => h - y / 190 * h;
        c.fillStyle = '#F6EAD2'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#E8D7B8'; c.fillRect(0, Y(70), w, Y(0) - Y(70));          // shadowed lower hull
        c.fillStyle = '#D9735E'; c.fillRect(0, Y(30), w, h);                     // red boot-top
        c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(0, Y(30)); c.lineTo(w, Y(30)); c.stroke();
        c.fillStyle = TEALC; c.fillRect(0, Y(150), w, 8);                        // teal stripe
        for (let x = -470; x < 470; x += 46) {                                  // portholes
            if (Math.abs(x + 60) < 30 || Math.abs(x - 240) < 20) continue;
            c.fillStyle = TEALC; c.beginPath(); c.arc(X(x), Y(112), 9, 0, 7); c.fill(); c.lineWidth = 2.5; c.stroke();
            if (Math.abs(x) < 400 && x % 92 === 0) { c.beginPath(); c.arc(X(x), Y(80), 5, 0, 7); c.fill(); c.stroke(); }
        }
        c.fillStyle = '#A0614E'; c.fillRect(X(560), Y(120), 20, 16); c.strokeRect(X(560), Y(120), 20, 16);   // anchor pocket
    });
    tex2(hullTex);
    hull(g, [[-640, 0], [540, 0], ...curve([540, 0], [640, 10], [700, 190]), [-660, 190], ...curve([-660, 190], [-680, 120], [-640, 0]).slice(0, -1)], BEAM, hullTex, -680, 700, 190, CREAM);
    // ---- superstructure decks
    const deckTex = (w, kind) => canvasTex(1024, 128, (c, W, H) => {
        c.fillStyle = '#F6EAD2'; c.fillRect(0, 0, W, H);
        if (kind === 'balcony') {
            c.fillStyle = '#F1D9A8'; c.fillRect(0, 20, W, 90);
            for (let x = 20; x < W - 20; x += 44) {
                const door = (x / 44 | 0) % 3 === 0;
                c.fillStyle = door ? '#D9735E' : TEALC; c.fillRect(x, door ? 40 : 46, 18, door ? 52 : 26);
                c.strokeStyle = OUT; c.lineWidth = 2; c.strokeRect(x, door ? 40 : 46, 18, door ? 52 : 26);
            }
            c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 74); c.lineTo(W, 74); c.stroke();
            c.lineWidth = 1.5; for (let x = 0; x < W; x += 12) { c.beginPath(); c.moveTo(x, 74); c.lineTo(x, 110); c.stroke(); }
            c.lineWidth = 3; c.beginPath(); c.moveTo(0, 110); c.lineTo(W, 110); c.stroke();
        } else {
            for (let x = 30; x < W - 20; x += 56) { c.fillStyle = TEALC; c.beginPath(); c.arc(x, 64, 14, 0, 7); c.fill(); c.strokeStyle = OUT; c.lineWidth = 2.5; c.stroke(); }
        }
        c.strokeStyle = OUT; c.lineWidth = 4; c.strokeRect(2, 2, W - 4, H - 4);
    });
    const deck = (x0, x1, y0, y1, d, kind) => {
        facePanel(g, x1 - x0, y1 - y0, d, CREAM, deckTex(x1 - x0, kind), (x0 + x1) / 2, (y0 + y1) / 2, 0);
        B(g, 0xE8D7B8, x1 - x0 + 16, 5, d + 12, (x0 + x1) / 2, y1 + 2, 0);
    };
    deck(-600, 300, 190, 250, BEAM - 30, 'port');
    deck(-560, 280, 250, 310, BEAM - 40, 'balcony');
    deck(-520, 250, 310, 370, BEAM - 50, 'balcony');
    // lifeboats tucked along the lower deck
    for (const x of [-360, -180, 0, 160]) {
        const lb = G(g, x, 222, BEAM / 2 - 8);
        B(lb, 0xE8D7B8, 120, 56, 6, 0, 2, -8);
        S(lb, 0xE8865E, 50, 14, 12, 0, 0, 6);
        S(lb, 0xF6EAD2, 44, 8, 10, 0, 10, 6);
    }
    // the bridge at the bow end, stepped back in tiers with big windows
    const winTex = canvasTex(512, 128, (c, W, H) => {
        c.fillStyle = '#F6EAD2'; c.fillRect(0, 0, W, H);
        for (let x = 16; x < W - 16; x += 64) { c.fillStyle = '#8FBFB4'; c.fillRect(x, 30, 52, 60); c.strokeStyle = OUT; c.lineWidth = 3; c.strokeRect(x, 30, 52, 60); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(x + 8, 34, 8, 52); }
        c.strokeStyle = OUT; c.lineWidth = 4; c.strokeRect(2, 2, W - 4, H - 4);
    });
    facePanel(g, 170, 60, BEAM - 30, CREAM, winTex, 390, 220, 0);
    facePanel(g, 150, 62, BEAM - 40, CREAM, winTex, 380, 281, 0);
    facePanel(g, 170, 56, BEAM - 30, CREAM, winTex, 360, 340, 0);   // the wheelhouse with its wings
    B(g, 0xE8D7B8, 190, 6, BEAM - 10, 360, 371, 0);
    // sun deck rails and lounge chairs
    for (let x = -500; x < 240; x += 20) Rod(g, 0xB89070, 1.2, [x, 372, BEAM / 2 - 30], [x, 388, BEAM / 2 - 30]);
    Rod(g, 0xB89070, 1.6, [-500, 388, BEAM / 2 - 30], [240, 388, BEAM / 2 - 30]);
    for (const x of [-120, -60, 60]) { const ch = B(g, 0xD9735E, 26, 5, 14, x, 380, 20); ch.rotation.z = 0.3; }
    // twin funnels near the stern
    for (const x of [-420, -270]) {
        const f = G(g, x, 372, 0); f.rotation.z = 0.12;
        Cy(f, 0xF3DDB0, 34, 44, 120, 0, 60, 0, 18);
        Cy(f, 0xD9735E, 35.5, 36.5, 14, 0, 98, 0, 18);
        Cy(f, 0x6E9C94, 34, 35, 16, 0, 113, 0, 18);
        Cy(f, 0x4A3A3A, 30, 30, 3, 0, 121, 0, 18);
    }
    B(g, CREAM, 260, 44, BEAM - 60, -345, 392, 0);     // funnel casing deck
    // mast, radar and radome
    const mast = G(g, 300, 372, 0);
    Rod(mast, 0xF3DDB0, 5, [0, 0, 0], [-16, 130, 0]);
    Rod(mast, 0xF3DDB0, 3, [-12, 96, -30], [-12, 96, 30]);
    Rod(mast, 0xF3DDB0, 2.5, [-14, 116, -20], [-14, 116, 20]);
    S(g, 0xFFFFFF, 18, 18, 18, 220, 392, 0);
    B(g, 0xF3DDB0, 40, 6, 6, 260, 386, 0);
    // a string of signal flags: bow → mast top → stern
    const top = [284, 502, 0], bow = [690, 200, 0], stern = [-650, 240, 0];
    Rod(g, 0x6B4B44, 1.2, bow, top); Rod(g, 0x6B4B44, 1.2, top, stern);
    Cy(g, 0x6B4B44, 2, 2, 50, 690, 215, 0, 6); Cy(g, 0x6B4B44, 2, 2, 60, -650, 220, 0, 6);
    const FLAGS = [0xD9735E, 0xF3C46A, 0x6E9C94, 0xF6EAD2];
    const flagShape = new THREE.Shape([new THREE.Vector2(-7, 0), new THREE.Vector2(7, 0), new THREE.Vector2(0, -16)]);
    const flagGeo = new THREE.ShapeGeometry(flagShape);
    const line = (a, b, n) => { for (let i = 1; i < n; i++) { const t = i / n; const f = new THREE.Mesh(flagGeo, toon(FLAGS[i % 4], { side: THREE.DoubleSide })); f.position.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 1); g.add(f); } };
    line(bow, top, 9); line(top, stern, 20);
    for (const [x, y] of [[690, 240], [-650, 250]]) { const pf = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-30, 8), new THREE.Vector2(0, 16)])), toon(0xD9735E, { side: THREE.DoubleSide })); pf.position.set(x, y, 0); g.add(pf); }
    addOutlines(root);
    root.userData.width = 1400;
    return root;
}
function tex2(t) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }

// ------------------------------------------------------------------ CONTAINER SHIP
const BOX_COLORS = ['#C9624A', '#4F8A8C', '#E0A94E', '#6E9F7A', '#EFE3C8', '#D9735E', '#5E7FA0'];
const boxMats = {};
function boxMat(col) {
    if (boxMats[col]) return boxMats[col];
    const t = canvasTex(128, 64, (c, w, h) => {
        c.fillStyle = col; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(0,0,0,0.16)'; for (let x = 8; x < w - 6; x += 8) c.fillRect(x, 6, 3, h - 12);
        c.strokeStyle = OUT; c.lineWidth = 5; c.strokeRect(2.5, 2.5, w - 5, h - 5);
    });
    const m = toon(0xffffff, { map: t, unique: true }); m.userData.cached = true;
    return (boxMats[col] = m);
}
export function buildContainerShip() {
    const root = new THREE.Group();
    const g = G(root, 0, -40, 0);
    const RED = 0xC9705A, BEAM = 190;
    const hullTex = canvasTex(2048, 256, (c, w, h) => {
        const Y = (y) => h - y / 170 * h;
        c.fillStyle = '#C9705A'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#A85A4A'; c.fillRect(0, Y(48), w, h);
        c.fillStyle = 'rgba(255,230,200,0.25)'; c.fillRect(0, Y(150), w, 6);
        c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(0, Y(48)); c.lineTo(w, Y(48)); c.stroke();
    });
    tex2(hullTex);
    hull(g, [[-720, 0], [640, 0], ...curve([640, 0], [740, 20], [790, 170]), [640, 170], [620, 136], [-700, 136], [-735, 150], ...curve([-735, 150], [-740, 60], [-720, 0]).slice(0, -1)], BEAM, hullTex, -740, 790, 170, RED);
    B(g, 0x8D4E44, 1300, 6, BEAM - 10, -40, 136, 0);
    // forecastle breakwater at the bow
    const bw = B(g, 0xE8DCC8, 60, 26, BEAM - 50, 650, 183, 0); bw.rotation.z = 0.2;
    // the containers, stacked in bays of uneven height
    const rnd = (() => { let a = 7; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
    for (let bay = 0; bay < 14; bay++) {
        const x = -500 + bay * 80;
        const tiers = bay === 13 ? 2 : 3 + (rnd() < 0.5 ? 1 : 0);
        for (let t = 0; t < tiers; t++) {
            const col = BOX_COLORS[Math.floor(rnd() * BOX_COLORS.length)];
            const m = new THREE.Mesh(new THREE.BoxGeometry(77, 36, BEAM - 30), boxMat(col));
            m.position.set(x, 156 + t * 37, 0); g.add(m);
        }
    }
    // white superstructure at the stern
    const winTex = canvasTex(256, 512, (c, w, h) => {
        c.fillStyle = '#F3E9D6'; c.fillRect(0, 0, w, h);
        for (let y = 60; y < h - 40; y += 70) for (let x = 40; x < w - 30; x += 56) { c.fillStyle = '#6E9C94'; c.fillRect(x, y, 20, 26); c.strokeStyle = OUT; c.lineWidth = 3; c.strokeRect(x, y, 20, 26); }
        c.strokeStyle = OUT; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
    });
    facePanel(g, 130, 240, BEAM - 30, 0xF3E9D6, winTex, -610, 256, 0);
    const bridgeTex = canvasTex(512, 96, (c, w, h) => {
        c.fillStyle = '#F3E9D6'; c.fillRect(0, 0, w, h);
        for (let x = 30; x < w - 30; x += 60) { c.fillStyle = '#8FBFB4'; c.fillRect(x, 26, 44, 44); c.strokeStyle = OUT; c.lineWidth = 3; c.strokeRect(x, 26, 44, 44); }
        c.strokeStyle = OUT; c.lineWidth = 5; c.strokeRect(2, 2, w - 4, h - 4);
    });
    facePanel(g, 200, 50, BEAM - 20, 0xF3E9D6, bridgeTex, -590, 400, 0);   // the bridge, wider than the block
    B(g, 0xE8DCC8, 210, 6, BEAM, -590, 428, 0);
    for (let i = 0; i < 3; i++) { B(g, 0xE8DCC8, 40 - i * 4, 4, BEAM + 10, -690 - i * 4, 190 + i * 46, 0); for (let x = -705; x < -670; x += 10) Rod(g, 0xB89070, 1, [x - i * 4, 192 + i * 46, BEAM / 2 + 4], [x - i * 4, 206 + i * 46, BEAM / 2 + 4]); }
    // funnel and mast
    const fn = G(g, -660, 430, 0);
    B(fn, RED, 40, 70, 60, 0, 35, 0);
    B(fn, 0x4A3A3A, 42, 10, 62, 0, 74, 0);
    for (const z of [-14, 14]) Cy(fn, 0x4A3A3A, 6, 6, 16, 0, 84, z, 8);
    Rod(g, 0xF3E9D6, 4, [-580, 428, 0], [-580, 530, 0]);
    Rod(g, 0xF3E9D6, 2.5, [-580, 500, -30], [-580, 500, 30]);
    B(g, 0xF3E9D6, 50, 5, 8, -580, 512, 0);
    S(g, 0xFFFFFF, 10, 10, 10, -540, 440, 0);
    Cy(g, 0x6B4B44, 1.5, 1.5, 50, -520, 455, 0, 6);
    addOutlines(root);
    root.userData.width = 1550;
    return root;
}

// ------------------------------------------------------------------ BANNER PLANE
// a random line each pass, never one of the last few shown (like the landmark rotation)
const recentLines = [];
export function pickBannerLine() {
    const pool = BANNER_LINES.filter(l => !recentLines.includes(l));
    const line = pool[Math.floor(Math.random() * pool.length)];
    recentLines.push(line);
    if (recentLines.length > 3) recentLines.shift();
    return line;
}
export const BANNER_LINES = ['SEND MORE SNACKS', 'SPLOOT RESPONSIBLY', 'LIZARD PEOPLE ARE NOT REAL', 'MARRY ME, CORGI LANE?', 'DRONES ARE NOT BIRDS', 'HONK IF YOU LIKE MAIL'];
function bannerTex(line) {
    return canvasTex(1024, 200, (c, w, h) => {
        c.fillStyle = '#F6EAD2'; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(200,160,120,0.25)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(80 + i * 170, i % 2 ? 30 : h - 30, 60, 10, 0.1, 0, 7); c.fill(); }
        c.strokeStyle = OUT; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8);
        fitText(c, line, w / 2, h / 2 + 6, w - 90, 130, OUT);
    });
}
export function buildBannerPlane(line) {
    const root = new THREE.Group();
    const p = G(root);
    const TEALP = 0x6E9C94, SAL = 0xD9735E, CREAM = 0xF6EAD2;
    // fuselage: a tapered tube from the cowling back to the tail
    const fus = Cy(p, TEALP, 24, 9, 170, -10, 0, 0, 16); fus.rotation.z = Math.PI / 2;
    const stripe = Cy(p, CREAM, 24.5, 9.5, 120, -20, 0, 0, 16); stripe.rotation.z = Math.PI / 2; stripe.scale.set(1, 1, 0.3); stripe.position.y = 3;
    const cowl = Cy(p, SAL, 27, 25, 30, 86, 0, 0, 18); cowl.rotation.z = Math.PI / 2;
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; S(p, 0x5E4A44, 6, 6, 6, 100, Math.cos(a) * 15, Math.sin(a) * 15); }
    const spin = Co(p, CREAM, 9, 16, 108, 0, 0, 12); spin.rotation.z = -Math.PI / 2;
    // propeller (spins)
    const prop = G(p, 104, 0, 0);
    for (const s of [-1, 1]) { const bl = S(prop, 0xE8C99A, 3, 38, 8, 0, s * 36, 0); bl.rotation.x = s * 0.3; }
    const blur = new THREE.Mesh(new THREE.CircleGeometry(74, 32), noOutline(new THREE.MeshBasicMaterial({ color: 0xF6EAD2, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })));
    blur.rotation.y = Math.PI / 2; blur.position.x = 106; p.add(blur);
    // wings: upper and lower, salmon, with struts and bracing wires
    B(p, SAL, 66, 6, 330, 14, 52, 0);
    B(p, SAL, 60, 6, 290, 6, -20, 0);
    for (const z of [-120, 120]) {
        Rod(p, SAL, 2.2, [30, -18, z], [30, 50, z]); Rod(p, SAL, 2.2, [-10, -18, z], [-10, 50, z]);
        Rod(p, 0x6B4B44, 0.8, [30, -18, z], [-10, 50, z]); Rod(p, 0x6B4B44, 0.8, [-10, -18, z], [30, 50, z]);
    }
    for (const z of [-18, 18]) { Rod(p, SAL, 2, [30, 20, z * 0.6], [24, 50, z]); Rod(p, SAL, 2, [-4, 20, z * 0.6], [-4, 50, z]); }
    // tail: fin and stabilizer
    const fin = B(p, SAL, 34, 44, 4, -92, 26, 0); fin.rotation.z = -0.35;
    B(p, TEALP, 32, 4, 100, -92, 4, 0);
    // landing gear
    for (const z of [-26, 26]) { Rod(p, TEALP, 2.4, [40, -18, z * 0.5], [36, -50, z]); Rod(p, TEALP, 2, [10, -18, z * 0.5], [36, -50, z]); const wh = Tor(p, 0x4A3A3A, 12, 4, 36, -50, z); S(p, 0xE8C99A, 5, 5, 3, 36, -50, z); wh.userData.wheel = true; }
    S(p, 0x4A3A3A, 5, 5, 5, -96, -12, 0);
    // the pilot: a dog in a leather cap, goggles and a scarf
    const pilot = G(p, -58, 22, 0); pilot.scale.setScalar(1.35); pilot.rotation.y = -0.6;   // he looks out at us
    S(pilot, 0xD98A4A, 13, 13, 12, 0, 6, 0);
    S(pilot, 0xF6EAD2, 9, 6, 7, 11, 2, 0);
    S(pilot, 0x2A1E1E, 3, 2.4, 3, 19, 4, 0);
    S(pilot, 0x7A4A2E, 14, 9, 13, -1, 12, 0);              // leather cap
    for (const z of [-11, 11]) { const ear = S(pilot, 0x7A4A2E, 4, 9, 3, -4, 6, z); ear.rotation.x = z > 0 ? 0.4 : -0.4; }
    for (const z of [-5, 5]) { const gg = Tor(pilot, 0x6B4B44, 4, 1.4, 9, 13, z); gg.rotation.y = Math.PI / 2; S(pilot, 0xBFE0E0, 3.2, 3.2, 1, 9.5, 13, z); }
    const scarf = B(pilot, CREAM, 30, 6, 5, -20, -2, 6); scarf.rotation.z = 0.2;
    S(pilot, CREAM, 10, 4, 10, 0, -4, 0);
    const shield = B(p, 0xBFE0E0, 3, 9, 16, -26, 19, 0); shield.rotation.z = -0.4;
    Tor(p, 0x5E4A44, 14, 3, -58, 16, 0).rotation.x = Math.PI / 2;      // cockpit rim
    // tow line and banner, two-sided so the words read from either side
    const bx0 = -300, bw = 520, bh = 100;
    Rod(p, 0x6B4B44, 1, [-104, 4, 0], [bx0, bh / 2 - 4, 0]);
    Rod(p, 0x6B4B44, 1, [-104, 4, 0], [bx0, -bh / 2 + 4, 0]);
    Cy(p, 0x7A4A2E, 2.5, 2.5, bh + 10, bx0, 0, 0, 8);
    const geo = new THREE.PlaneGeometry(bw, bh, 24, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, Math.sin((x + bw / 2) / bw * Math.PI * 2.2) * 9 * ((x + bw / 2) / bw)); }
    geo.computeVertexNormals();
    const front = new THREE.Mesh(geo, noOutline(toon(0xffffff, { map: bannerTex(line || BANNER_LINES[0]), unique: true })));
    front.position.x = bx0 - bw / 2;
    p.add(front);
    const back = new THREE.Mesh(geo, front.material.clone());
    back.material.side = THREE.BackSide;
    back.material.map = bannerTex(line || BANNER_LINES[0]); back.material.map.wrapS = THREE.RepeatWrapping; back.material.map.repeat.x = -1;
    back.position.copy(front.position); p.add(back);
    root.userData.setLine = (str) => {
        for (const m of [front, back]) { const old = m.material.map; m.material.map = bannerTex(str); if (m === back) { m.material.map.wrapS = THREE.RepeatWrapping; m.material.map.repeat.x = -1; } m.material.needsUpdate = true; old.dispose(); }
    };
    addOutlines(root);
    front.userData.keep = back.userData.keep = true;      // their words change
    mergeStill(prop); mergeStill(p, [prop]);
    root.userData.width = 960;
    root.userData.update = (dt) => { prop.rotation.x += dt * 40; };
    return root;
}

// ---------------------------------------------------------------- NEWS CHOPPER
// The Weekly Galaxy's news helicopter (level 12), about 560 px nose to tail,
// facing +x with its open side door toward the camera (+z). Passengers stand on
// the door sill: add them to userData.door (x along the door, facing +z).
// userData: update(dt), flash() (the camera flash), sign (un-mirror it when the
// chopper is flipped), setLadder(px) (rope ladder below the door; 0 = rolled up).
function signTex(str) {
    return canvasTex(768, 128, (c, w, h) => {
        c.lineJoin = 'round';
        let s = 100; c.font = `${s}px "Lilita One"`;
        while (c.measureText(str).width > w - 30 && s > 10) { s -= 2; c.font = `${s}px "Lilita One"`; }
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = s * 0.18; c.strokeStyle = OUT; c.strokeText(str, w / 2, h / 2 + 4);
        c.fillStyle = '#E8735A'; c.fillText(str, w / 2, h / 2 + 4);
    });
}
export function buildNewsChopper() {
    const root = new THREE.Group();
    const p = G(root);
    const CREAM = 0xF4E6C8, TEAL = 0x5E8C7C, SAL = 0xD9735E, GOLD = 0xE0B25E, DARK = 0x3E3236, GLASS = 0xBFE0E0, STEEL = 0x6B5B5E, BLADE = 0x5E4A44;
    // the body: a Meshy model with a real cabin to stand in, or one built from shapes
    const made = meshy('chopper');
    const at = made ? { rotor: [1, 200, 0], tail: [-353, 92, 12], beacon: [-379, 166, 0] } : { rotor: [-12, 120, 0], tail: [-356, 60, 12], beacon: [-366, 110, 0] };
    if (made) {
        made.position.set(-93, -134, 0); p.add(made);
        // a running board along the door, for the passengers to stand on
        B(p, TEAL, 190, 8, 40, -14, -36, 88);
    } else {
        // cabin: a fat teardrop, teal underneath, with a salmon stripe round it
        S(p, CREAM, 125, 78, 72, 0, 0, 0);
        S(p, TEAL, 118, 42, 70, -2, -36, 0);
        S(p, SAL, 127, 5, 73.5, 0, -4, 0);
        // the bubble nose, with a pilot in a headset
        S(p, GLASS, 64, 60, 60, 92, 14, 0);
        const pilot = G(p, 88, 12, 0);
        S(pilot, 0xDB8E5E, 15, 14, 14, 0, 0, 0);
        S(pilot, 0xF6E0AE, 10, 6, 8, 12, -4, 0);
        for (const z of [-1, 1]) Co(pilot, 0xDB8E5E, 6, 14, -3, 15, z * 7, 10);
        Tor(pilot, DARK, 15, 2, 0, 4, 0).rotation.y = Math.PI / 2;
        for (const z of [-1, 1]) S(pilot, DARK, 5, 6, 3, 0, 0, z * 15);
        // engine cowl and exhaust on top
        const cowl = Cap(p, CREAM, 26, 90, -24, 76, 0); cowl.rotation.z = Math.PI / 2;
        S(p, DARK, 8, 12, 18, 36, 78, 0);
        const ex = Cy(p, STEEL, 9, 11, 24, -88, 74, 0, 12); ex.rotation.z = Math.PI / 2;
        // main rotor: mast, hub and four blades with salmon tips (spins)
        Cy(p, DARK, 7, 9, 28, -12, 104, 0, 10);
        // tail boom, salmon band, fins and stabilizer
        const boom = Cy(p, CREAM, 12, 30, 250, -228, 22, 0, 16); boom.rotation.z = Math.PI / 2;
        const band = Cy(p, SAL, 13.6, 16.5, 30, -305, 22, 0, 16); band.rotation.z = Math.PI / 2;
        const fin = B(p, SAL, 54, 96, 7, -348, 62, 0); fin.rotation.z = -0.45;
        const vfin = B(p, SAL, 30, 42, 7, -346, 0, 0); vfin.rotation.z = 0.4;
        B(p, TEAL, 40, 6, 116, -326, 24, 0);
        for (const z of [-1, 1]) B(p, SAL, 28, 30, 4, -326, 30, z * 58);
        // skids, curled up at the front
        for (const z of [-1, 1]) {
            const sk = Cy(p, STEEL, 4, 4, 230, 0, -112, z * 54, 10); sk.rotation.z = Math.PI / 2;
            Rod(p, STEEL, 4, [115, -112, z * 54], [138, -96, z * 54]);
            Rod(p, STEEL, 3.5, [55, -66, z * 40], [58, -112, z * 54]);
            Rod(p, STEEL, 3.5, [-55, -66, z * 40], [-58, -112, z * 54]);
        }
        // searchlight and the news camera ball under the nose
        const light = Cy(p, DARK, 12, 15, 22, 74, -72, 24, 14); light.rotation.z = Math.PI / 2;
        S(p, 0xFFF3C4, 3, 11, 11, 86, -72, 24);
        S(p, DARK, 17, 17, 17, 96, -58, -26);
        S(p, GLASS, 6, 8, 8, 112, -58, -26);
        // the open door: a dark doorway in the side with a gold frame, the door
        // slid back behind it, and a sill for the passengers to stand on
        S(p, DARK, 84, 52, 30, -14, 8, 50);
        const frame = Tor(p, GOLD, 62, 3.4, -14, 8, 74); frame.scale.set(1.3, 0.82, 1);
        const door = B(p, CREAM, 92, 104, 6, -128, 4, 62); door.rotation.y = -0.35;
        S(door, GLASS, 0.25, 0.2, 0.6, 0.05, 0.18, 0.5);
        B(p, TEAL, 170, 8, 36, -14, -36, 84);
    }
    // main rotor: hub and four blades with salmon tips (spins)
    const rotor = G(p, ...at.rotor);
    S(rotor, STEEL, 15, 8, 15, 0, 0, 0);
    for (let i = 0; i < 4; i++) {
        const arm = G(rotor, 0, 0, 0); arm.rotation.y = i * Math.PI / 2;
        const bl = B(arm, BLADE, 280, 3, 18, 145, 0, 0); bl.rotation.x = 0.12;
        B(arm, SAL, 26, 3.6, 18.6, 272, 0, 0).rotation.x = 0.12;
    }
    const blur = new THREE.Mesh(new THREE.CircleGeometry(290, 48), noOutline(new THREE.MeshBasicMaterial({ color: 0xF6EAD2, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })));
    blur.rotation.x = -Math.PI / 2; blur.position.set(at.rotor[0], at.rotor[1] + 1, 0); p.add(blur);
    const beacon = S(p, 0xE04A4A, 6, 6, 6, ...at.beacon);
    // tail rotor (spins) with its blur
    const tailRotor = G(p, ...at.tail);
    S(tailRotor, STEEL, 6, 6, 4, 0, 0, 0);
    for (let i = 0; i < 3; i++) { const a = G(tailRotor, 0, 0, 0); a.rotation.z = i * Math.PI * 2 / 3; B(a, BLADE, 6, 50, 2, 0, 27, 0); }
    const tblur = new THREE.Mesh(new THREE.CircleGeometry(54, 28), noOutline(new THREE.MeshBasicMaterial({ color: 0xF6EAD2, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })));
    tblur.position.set(at.tail[0], at.tail[1], at.tail[2] + 2); p.add(tblur);
    // logo: WEEKLY GALAXY NEWS down the boom, and a ringed planet on the cowl
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(190, 32), noOutline(toon(0xffffff, { map: signTex('WEEKLY GALAXY NEWS'), unique: true })));
    sign.material.transparent = true;
    if (made) {         // on a cream plate along the tail boom, following its taper
        const plate = G(p, -205, 52, 52); plate.rotation.y = -0.13; plate.rotation.z = -0.03;
        B(plate, GOLD, 212, 46, 4, 0, 0, 0); B(plate, CREAM, 204, 38, 5, 0, 0, 1);
        sign.position.set(0, 0, 5); plate.add(sign);
    } else { sign.position.set(-210, 22, 27); p.add(sign); }
    const lx = made ? 1 : -10, ly = made ? 148 : 82, lz = made ? 50 : 27;
    S(p, TEAL, 12, 12, 4, lx, ly, lz);
    const ring = Tor(p, GOLD, 19, 2.4, lx, ly, lz + 1); ring.rotation.x = 0.55; ring.rotation.z = 0.25;
    // passengers stand here (their feet on the sill)
    const doorG = G(p, -14, -32, 66);
    // rope ladder below the door
    const ladder = G(p, -14, -40, 92); ladder.visible = false;
    const ropes = [-1, 1].map(s => B(ladder, 0x8A6A4A, 3, 1, 3, s * 20, 0, 0));
    const rungs = [];
    for (let i = 0; i < 16; i++) rungs.push(B(ladder, 0xB98A5A, 44, 4, 5, 0, -14 - i * 22, 0));
    // camera flash (sits by Timmy's camera; galaxyplay moves it)
    const flash = new THREE.Mesh(new THREE.SphereGeometry(16, 12, 10), noOutline(new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.95, depthWrite: false })));
    flash.visible = false; p.add(flash);

    let t = 0, flashT = 0;
    root.userData = {
        made: !!made, door: doorG, ladder, sign, flashMesh: flash,
        flash() { flashT = 0.12; },
        setLadder(len) {
            ladder.visible = len > 4;
            for (const r of ropes) { r.scale.y = Math.max(1, len); r.position.y = -len / 2; }
            rungs.forEach((r, i) => { r.visible = 14 + i * 22 < len; });
        },
        update(dt) {
            t += dt;
            rotor.rotation.y += dt * 24;
            tailRotor.rotation.z += dt * 32;
            p.rotation.z = Math.sin(t * 1.3) * 0.03;
            p.position.y = Math.sin(t * 2.1) * 4;
            beacon.visible = Math.floor(t * 2.5) % 2 === 0;
            ladder.rotation.z = Math.sin(t * 1.7) * 0.06;
            if (flashT > 0) { flashT -= dt; flash.visible = true; flash.scale.setScalar(1 + (0.12 - flashT) * 14); }
            else flash.visible = false;
        },
    };
    return addOutlines(root);
}

// ------------------------------------------------------------------ SHIPS SEEN FROM ABOVE
// The overworld map looks down on its boats from every side, so these are built
// from their deck plan (pointed bow, round stern) rather than a side profile:
// each layer is the plan extruded upward. All face +x with the waterline at y=0.
//
//  buildLiner()       a cruise liner: tiers of cabins with windows all round,
//                     a pool and waterslide on top, lifeboats both sides, a funnel
//  buildFreighter()   a container ship, rows of boxes, the bridge at the stern
//  buildTugboat()     a little red tug with a black fender and a wheelhouse
function planShape(L, W, bow, stern, x) {
    x = x || 0;
    const s = new THREE.Shape(), h = W / 2, b = L / 2 - bow, a = -L / 2 + stern;
    // shape y is minus world z (the plan is laid flat by rotateX below)
    s.moveTo(x + a, -h);
    s.lineTo(x + b, -h);
    s.quadraticCurveTo(x + L / 2 - bow * 0.15, -h, x + L / 2, 0);
    s.quadraticCurveTo(x + L / 2 - bow * 0.15, h, x + b, h);
    s.lineTo(x + a, h);
    s.quadraticCurveTo(x - L / 2, h, x - L / 2, 0);
    s.quadraticCurveTo(x - L / 2, -h, x + a, -h);
    return s;
}
// one layer of the plan, from y0 up to y1: [top and bottom, sides]
function layer(parent, shape, y0, y1, top, side) {
    const geo = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 8 });
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, [asM(top), asM(side)]);
    m.position.y = y0;
    parent.add(m);
    return m;
}
const asM = (c) => (c && c.isMaterial) ? c : toon(c);
// a band of windows that repeats round an extruded layer (its side UVs are in world units)
function windowMat(period, height, draw) {
    const t = canvasTex(64, 64, draw);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / period, 1 / height);
    return toon(0xffffff, { map: t, unique: true });
}

export function buildLiner() {
    const root = new THREE.Group();
    const CREAM = 0xF6EAD2, TEAL = 0x6E9C94, RED = 0xD9735E, DECK = 0xE3C79A;
    const L = 1400, W = 210;
    // hull: red below the waterline band, cream above, a teal stripe, a row of portholes
    layer(root, planShape(L, W, 300, 80), -20, 26, RED, RED);
    const ports = windowMat(46, 120, (c, w, h) => {
        c.fillStyle = '#F6EAD2'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#E8D7B8'; c.fillRect(0, 44, w, 20);
        c.fillStyle = '#6E9C94'; c.beginPath(); c.arc(32, 26, 8, 0, 7); c.fill();
        c.strokeStyle = OUT; c.lineWidth = 2; c.stroke();
    });
    layer(root, planShape(L, W, 300, 80), 26, 146, DECK, ports);
    layer(root, planShape(L + 6, W + 6, 302, 82), 120, 132, TEAL, TEAL);
    // the cabin tiers, each a little shorter, windows and balconies all round
    const cabins = windowMat(40, 64, (c, w, h) => {
        c.fillStyle = '#F6EAD2'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#6E9C94'; c.fillRect(8, 14, 24, 26);
        c.fillStyle = '#F1D9A8'; c.fillRect(0, 44, w, 8);
        c.strokeStyle = OUT; c.lineWidth = 2; c.strokeRect(8, 14, 24, 26);
        c.beginPath(); c.moveTo(0, 44); c.lineTo(w, 44); c.stroke();
    });
    const tiers = [[1180, 180, 320, 70, -60], [1020, 160, 300, 60, -80], [840, 140, 260, 50, -110]];
    let y = 146;
    for (const [l, w, bow, stern, x] of tiers) { layer(root, planShape(l, w, bow, stern, x), y, y + 64, DECK, cabins); y += 64; }
    // the bridge across the front of the second tier, with wings out over the sides
    const bridge = windowMat(30, 40, (c, w, h) => { c.fillStyle = '#F6EAD2'; c.fillRect(0, 0, w, h); c.fillStyle = '#8FBFB4'; c.fillRect(6, 14, 52, 34); c.strokeStyle = OUT; c.lineWidth = 2; c.strokeRect(6, 14, 52, 34); });
    const br = new THREE.Mesh(new THREE.BoxGeometry(70, 40, W + 30), [bridge, bridge, toon(CREAM), toon(CREAM), bridge, bridge]);
    br.position.set(330, 256, 0); root.add(br);
    // lifeboats down both sides of the first tier
    for (const s of [-1, 1]) for (const x of [-420, -250, -80, 90, 260]) {
        const lb = G(root, x, 176, s * 98);
        S(lb, 0xE8865E, 54, 15, 15, 0, 0, 0);
        S(lb, CREAM, 48, 8, 11, 0, 9, 0);
    }
    // the sun deck: a pool, loungers, and a waterslide looping off the stern
    const top = y;      // 338
    B(root, 0xF1D9A8, 300, 8, 110, -40, top + 4, 0);
    B(root, 0x7FC6D6, 230, 4, 70, -40, top + 9, 0).userData.noHull = true;
    for (const x of [-180, -150, 80, 110]) for (const z of [-48, 48]) B(root, RED, 22, 6, 12, x, top + 11, z);
    const slide = G(root, -330, top, 0);
    Cy(slide, 0xF3DDB0, 8, 8, 120, 0, 60, 40, 8);
    for (let i = 0; i < 3; i++) { const t = Tor(slide, i % 2 ? 0xF3C46A : RED, 40, 9, 0, 110 - i * 34, 0, Math.PI * 1.5); t.rotation.set(Math.PI / 2, 0, i * 1.6); }
    // one big funnel at the back, in the line's colors
    const f = G(root, -260, top, 0);
    const fun = Cy(f, CREAM, 46, 58, 140, 0, 70, 0, 20); fun.scale.z = 0.7;
    const b1 = Cy(f, RED, 47.5, 49, 18, 0, 112, 0, 20); b1.scale.z = 0.7;
    const b2 = Cy(f, TEAL, 46.5, 47.5, 16, 0, 129, 0, 20); b2.scale.z = 0.7;
    const cap = Cy(f, 0x4A3A3A, 42, 42, 3, 0, 139, 0, 20); cap.scale.z = 0.7;
    // mast and radome over the bridge
    Rod(root, CREAM, 5, [280, top, 0], [270, top + 120, 0]);
    Rod(root, CREAM, 3, [272, top + 90, -40], [272, top + 90, 40]);
    S(root, 0xFFFFFF, 20, 20, 20, 200, top + 24, 0);
    // rails round the bow, and a flag at the stern
    Rod(root, 0xB89070, 1.6, [400, 156, -88], [640, 156, -20]);
    Rod(root, 0xB89070, 1.6, [400, 156, 88], [640, 156, 20]);
    Cy(root, 0x6B4B44, 2, 2, 60, -680, 176, 0, 6);
    B(root, RED, 36, 22, 2, -698, 196, 0);
    addOutlines(root);
    root.userData.width = 1400;
    return root;
}

export function buildFreighter() {
    const root = new THREE.Group();
    const RED = 0xC9705A, DARK = 0xA85A4A, WHITE = 0xF3E9D6;
    const L = 1500, W = 230;
    layer(root, planShape(L, W, 260, 60), -20, 40, DARK, DARK);
    layer(root, planShape(L, W, 260, 60), 40, 120, 0x8D4E44, RED);
    layer(root, planShape(L + 6, W + 6, 262, 62), 96, 104, WHITE, WHITE);
    // the bow breakwater
    const bw = B(root, 0xE8DCC8, 22, 30, W - 70, 520, 132, 0); bw.rotation.y = 0;
    // rows of containers, in bays across the beam, stacked unevenly
    const rnd = (() => { let a = 11; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
    for (let bay = 0; bay < 12; bay++) {
        const x = -420 + bay * 78;
        for (const z of [-62, 0, 62]) {
            const tiers = 2 + Math.floor(rnd() * 3);
            for (let t = 0; t < tiers; t++) {
                const m = new THREE.Mesh(new THREE.BoxGeometry(74, 34, 58), boxMat(BOX_COLORS[Math.floor(rnd() * BOX_COLORS.length)]));
                m.position.set(x, 138 + t * 35, z); root.add(m);
            }
        }
    }
    // the white block and bridge at the stern
    const win = windowMat(40, 48, (c, w, h) => { c.fillStyle = '#F3E9D6'; c.fillRect(0, 0, w, h); c.fillStyle = '#6E9C94'; c.fillRect(14, 16, 20, 24); c.strokeStyle = OUT; c.lineWidth = 2; c.strokeRect(14, 16, 20, 24); });
    const blk = new THREE.Mesh(new THREE.BoxGeometry(120, 220, W - 40), [win, win, toon(WHITE), toon(WHITE), win, win]);
    blk.position.set(-560, 230, 0); root.add(blk);
    const brg = new THREE.Mesh(new THREE.BoxGeometry(110, 40, W + 20), [win, win, toon(WHITE), toon(WHITE), win, win]);
    brg.position.set(-545, 360, 0); root.add(brg);
    const fn = G(root, -620, 340, 0);
    B(fn, RED, 44, 80, 64, 0, 40, 0);
    B(fn, 0x4A3A3A, 46, 10, 66, 0, 84, 0);
    Rod(root, WHITE, 4, [-520, 380, 0], [-520, 470, 0]);
    Rod(root, WHITE, 2.5, [-520, 450, -30], [-520, 450, 30]);
    addOutlines(root);
    root.userData.width = 1500;
    return root;
}

export function buildTugboat() {
    const root = new THREE.Group();
    const RED = 0xC9645A, CREAM = 0xF4E6C8;
    layer(root, planShape(150, 60, 50, 22), -8, 24, 0xB89070, RED);
    const fender = layer(root, planShape(160, 68, 54, 26), 4, 14, 0x3E3236, 0x3E3236);
    fender.userData.noHull = true;
    B(root, CREAM, 56, 30, 40, -12, 39, 0);
    const wh = windowMat(16, 22, (c, w, h) => { c.fillStyle = '#F4E6C8'; c.fillRect(0, 0, w, h); c.fillStyle = '#8FBFB4'; c.fillRect(8, 10, 48, 40); c.strokeStyle = OUT; c.lineWidth = 3; c.strokeRect(8, 10, 48, 40); });
    const w2 = new THREE.Mesh(new THREE.BoxGeometry(36, 22, 34), [wh, wh, toon(0x5E8C7C), toon(0x5E8C7C), wh, wh]);
    w2.position.set(-4, 65, 0); root.add(w2);
    Cy(root, 0x3E3236, 7, 8, 30, -34, 70, 0, 10);
    Cy(root, RED, 8.5, 8.5, 6, -34, 82, 0, 10);
    // a tyre on each side of the bow
    for (const s of [-1, 1]) { const t = Tor(root, 0x3E3236, 6, 2.5, 50, 12, s * 30); t.rotation.y = Math.PI / 2; }
    addOutlines(root);
    root.userData.width = 160;
    return root;
}
