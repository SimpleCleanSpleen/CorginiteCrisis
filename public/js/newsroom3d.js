// The story before level 1: the newsroom of The Weekly Galaxy after hours, the phone
// booth Bark Kent changes in, and the close-up of a mailman who blinks the wrong way.
import * as THREE from 'three';
import { toon, noOutline, G, S, B, Cy, Co, Rod, Tor, Decal, addOutlines, basic } from './toon.js';
import { meshy } from './meshy.js';
import { pictureCanvas } from './lite.js';

const DARK = 0x3E3236, WOOD = 0x9B5A4E, CREAM = 0xF6E3AA, TEAL = 0x5E8C7C, SAL = 0xD9735E, GOLD = 0xE0B25E;

function tex(w, h, draw) {
    const [c, g] = pictureCanvas(w, h);
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}
function words(g, str, x, y, size, fill, maxW) {
    do { g.font = `${size}px "Lilita One"`; size -= 2; } while (maxW && g.measureText(str).width > maxW && size > 8);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fill; g.fillText(str, x, y);
}
const sheet = (parent, w, h, map, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), noOutline(new THREE.MeshBasicMaterial({ map })));
    m.position.set(x, y, z); parent.add(m);
    return m;
};

// The city outside, past midnight.
const nightTex = () => tex(1024, 512, (g, W, H) => {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1C1B3E'); sky.addColorStop(1, '#4A3F78');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#FFF6DC';
    for (let i = 0; i < 70; i++) g.fillRect((i * 397) % W, (i * 173) % (H * 0.6), i % 5 ? 2 : 4, i % 5 ? 2 : 4);
    g.fillStyle = '#FFE9B0'; g.beginPath(); g.arc(W * 0.77, H * 0.24, 42, 0, 7); g.fill();
    for (const [n, col, low, tall] of [[13, '#35315F', 0.35, 0.3], [10, '#26234A', 0.18, 0.28]]) {
        for (let i = 0; i < n; i++) {
            const w = W / n, h = H * (low + tall * (((i * 37) % 10) / 10)), x = i * w;
            g.fillStyle = col; g.fillRect(x, H - h, w + 1, h);
            g.fillStyle = '#F2C66B';
            for (let yy = H - h + 14; yy < H - 10; yy += 24) for (let xx = x + 12; xx < x + w - 14; xx += 22) if ((xx * 7 + yy * 13 + i * 5 | 0) % 7 < 2) g.fillRect(xx, yy, 9, 12);
        }
    }
});
const paperTex = (head, seed) => tex(192, 256, (g, W, H) => {
    g.fillStyle = '#F8EED2'; g.fillRect(0, 0, W, H);
    words(g, 'THE WEEKLY GALAXY', W / 2, 22, 20, '#8D4645', W - 20);
    g.fillStyle = '#8D4645'; g.fillRect(10, 36, W - 20, 3);
    head.forEach((l, i) => words(g, l, W / 2, 64 + i * 32, 32, '#3E3236', W - 20));
    g.fillStyle = seed % 2 ? '#5E8C7C' : '#D9735E'; g.fillRect(14, 126, 78, 68);
    g.fillStyle = '#B9A98C'; for (let y = 128; y < 244; y += 12) g.fillRect(y < 198 ? 102 : 14, y, y < 198 ? 76 : 164, 5);
});

// Origin on the floor at the middle of the room; the back wall is at z = -250.
// userData: phone (group), receiver, ring(on), update(dt)
export function buildNewsroom() {
    const root = new THREE.Group(), Z = -250;
    // floor, wall, skirting
    B(root, 0xB98A62, 3200, 10, 900, 0, -5, 100);
    for (let i = -8; i < 9; i++) B(root, 0xA97A55, 4, 1, 900, i * 180, 0.6, 100);
    const WX = -120, WW = 520, WB = 118, WH = 270, wall = 0x7FA596, low = 0x5E8272;
    B(root, wall, 1600 + WX - WW / 2, 760, 12, (-1600 + WX - WW / 2) / 2, 380, Z);
    B(root, wall, 1600 - WX - WW / 2, 760, 12, (1600 + WX + WW / 2) / 2, 380, Z);
    B(root, wall, WW, 760 - WB - WH, 12, WX, (760 + WB + WH) / 2, Z);
    B(root, wall, WW, WB, 12, WX, WB / 2, Z);
    B(root, low, 3200, 84, 8, 0, 42, Z + 8); B(root, WOOD, 3200, 9, 14, 0, 88, Z + 9);
    // the big window
    sheet(root, WW + 160, (WW + 160) / 2, nightTex(), WX, WB + WH / 2 + 20, Z - 60);
    for (const y of [WB, WB + WH]) B(root, CREAM, WW + 30, 14, 22, WX, y, Z + 4);
    for (const x of [-0.5, -0.167, 0.167, 0.5]) B(root, CREAM, 11, WH, 18, WX + x * WW, WB + WH / 2, Z + 4);
    B(root, CREAM, WW, 8, 14, WX, WB + WH * 0.62, Z + 4);
    // front pages in frames, and the clock
    [[['CORGI', 'SAVES CAT'], 250, 0], [['TUNA', 'SHORTAGE'], 720, 1], [['MAIL IS', 'LATE AGAIN'], -500, 2]].forEach(([h, x, i]) => {
        B(root, WOOD, 98, 126, 8, x, 268, Z + 10); sheet(root, 86, 114, paperTex(h, i), x, 268, Z + 15);
    });
    const clock = G(root, 372, 300, Z + 10);
    Cy(clock, WOOD, 40, 40, 8, 0, 0, 0, 28).rotation.x = Math.PI / 2;
    Cy(clock, 0xFFF8E4, 34, 34, 10, 0, 0, 0, 28).rotation.x = Math.PI / 2;
    B(clock, DARK, 4, 20, 2, -4, 8, 7).rotation.z = 0.42; B(clock, DARK, 3, 28, 2, -2, 13, 7).rotation.z = 0.15;
    // the Chief's door
    const door = G(root, 520, 0, Z + 8);
    B(door, WOOD, 136, 262, 8, 0, 131, 0); B(door, 0xB97A5C, 116, 246, 10, 0, 124, 0); B(door, 0xFFE9B8, 90, 104, 4, 0, 180, 5);
    sheet(door, 84, 32, tex(256, 96, (g, W, H) => { g.fillStyle = '#FFE9B8'; g.fillRect(0, 0, W, H); words(g, 'THE CHIEF', W / 2, H / 2, 52, '#3E3236', W - 12); }), 0, 184, 8);
    S(door, GOLD, 6, 6, 6, 44, 112, 10);
    // filing cabinets, papers on top
    for (const [x, c] of [[-560, 0x6F7F86], [-480, 0x7E8E94]]) {
        const f = G(root, x, 0, Z + 48);
        B(f, c, 74, 176, 66, 0, 88, 0);
        for (let i = 0; i < 4; i++) { B(f, 0x91A1A6, 64, 36, 4, 0, 24 + i * 42, 33); B(f, DARK, 22, 4, 4, 0, 28 + i * 42, 37); }
        B(f, CREAM, 50, 16, 40, 0, 184, 0).rotation.y = 0.2;
    }
    // the desk
    const d = G(root, -110, 0, -110), TOP = 88;
    B(d, WOOD, 330, 11, 116, 0, TOP - 5, 0);
    for (const s of [-1, 1]) { B(d, 0xB97A5C, 86, TOP - 10, 102, s * 114, (TOP - 10) / 2, 0); for (let i = 0; i < 3; i++) { B(d, 0xC98C6A, 72, 20, 3, s * 114, 16 + i * 24, 52); S(d, GOLD, 4, 4, 4, s * 114, 16 + i * 24, 56); } }
    B(d, 0xA0664F, 150, 50, 6, 0, 50, 30);
    B(d, DARK, 104, 20, 6, 8, TOP + 11, 46);
    sheet(d, 98, 15, tex(320, 50, (g, W, H) => { g.fillStyle = '#E0B25E'; g.fillRect(0, 0, W, H); words(g, 'BARK KENT', W / 2, H / 2 + 2, 42, '#3E3236', W - 10); }), 8, TOP + 11, 50);
    // typewriter, lamp, mug, too much paper
    const ty = G(d, 20, TOP, -6);
    B(ty, TEAL, 74, 20, 52, 0, 11, 0); B(ty, TEAL, 70, 18, 22, 0, 26, -14); Cap2(ty, DARK, 7, 78, 0, 38, -14);
    for (let i = 0; i < 12; i++) Cy(ty, CREAM, 3.6, 3.6, 5, -25 + (i % 6) * 10, 23, 6 + (i / 6 | 0) * 11, 8);
    B(ty, 0xFFFFFF, 46, 44, 1.5, 0, 58, -16).rotation.x = -0.15;
    const lamp = G(d, 126, TOP, -10);
    Cy(lamp, GOLD, 18, 21, 7, 0, 4, 0, 16); Rod(lamp, GOLD, 3, [0, 5, 0], [0, 52, 0]);
    const hood = Cy(lamp, 0x3F8A78, 12, 32, 24, 0, 60, 0, 18); hood.scale.z = 0.8;
    const pool = new THREE.Mesh(new THREE.ConeGeometry(62, 52, 20, 1, true), noOutline(new THREE.MeshBasicMaterial({ color: 0xFFE6A0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })));
    pool.position.set(0, 26, 0); lamp.add(pool);
    Cy(d, SAL, 9, 8, 20, 74, TOP + 10, 24, 14); Tor(d, SAL, 6, 2, 84, TOP + 10, 24);
    for (let i = 0; i < 5; i++) B(d, i % 2 ? 0xFFF8E4 : CREAM, 50, 6, 38, -58, TOP + 3 + i * 6, -20).rotation.y = (i * 1.7 % 1 - 0.5) * 0.5;
    // the phone
    const ph = G(d, -126, TOP, 10);
    Co(ph, DARK, 30, 32, 0, 16, 0, 4).rotation.y = Math.PI / 4;
    const dial = Cy(ph, 0xFFF8E4, 11, 11, 4, 0, 17, 14, 16); dial.rotation.x = 1.0;
    for (const s of [-1, 1]) B(ph, DARK, 5, 14, 14, s * 11, 30, 0);
    const rec = G(ph, 0, 40, 0);
    Cap2(rec, DARK, 5, 40, 0, 0, 0); for (const s of [-1, 1]) S(rec, DARK, 10, 8, 10, s * 24, -4, 0);
    // a globe for the front-page planet
    const gl = G(root, 150, 0, Z + 70);
    Cy(gl, WOOD, 6, 24, 90, 0, 45, 0, 12); S(gl, 0x5E9DB0, 38, 38, 38, 0, 132, 0); S(gl, 0x8DB06A, 24, 20, 20, -10, 140, 22); S(gl, 0x8DB06A, 16, 20, 14, 20, 122, 22);
    Tor(gl, GOLD, 44, 3, 0, 132, 0);
    addOutlines(root);
    let t = 0;
    root.userData = {
        phone: ph, receiver: rec, ringing: false,
        update(dt) {
            t += dt;
            const r = root.userData.ringing;
            rec.position.y += ((root.userData.up ? 104 : 40 + (r ? 5 + Math.abs(Math.sin(t * 34)) * 6 : 0)) - rec.position.y) * Math.min(1, dt * 16);
            ph.rotation.z = r ? Math.sin(t * 52) * 0.09 : 0;
        },
    };
    return root;
}
function Cap2(p, c, r, len, x, y, z) { const m = Cy(p, c, r, r, len, x, y, z, 12); m.rotation.z = Math.PI / 2; return m; }

// ---------------------------------------------------------------- the phone booth
// Origin on the ground, at the middle. userData.swing(k): the door, 0 shut to 1 wide open.
// userData.edge: where the shut door closes, for a cape to get caught in.
export function buildPhoneBooth() {
    const root = new THREE.Group(), H = 250, body = meshy('phonebooth'), leaf = meshy('phonedoor'), hinge = new THREE.Group();
    const RED = 0xD9505A;
    let front = 60, w = 101, signY = 217.5;
    if (body && leaf) {
        // (it stands under a streetlight at night: a little warmth of its own, so the red stays red)
        for (const o of [body, leaf]) o.traverse(m => { if (m.isMesh && m.material.emissive && !m.userData.isHull) m.material.emissive.setHex(0x3A1216); });
        root.add(body);
        const [bw, , bd] = body.userData.size, [lw, , ld] = leaf.userData.size;
        w = bw; front = bd / 2;
        hinge.position.set(33.5 - lw / 2 + 2, 7.8, front - 1);
        leaf.position.set(0, 0, ld / 2);
        hinge.add(leaf);
    } else {
        for (const x of [-46, 46]) for (const z of [-46, 46]) B(root, RED, 10, 236, 10, x, 118, z);
        B(root, RED, 104, 26, 104, 0, 226, 0); B(root, RED, 88, 14, 88, 0, 245, 0); B(root, RED, 104, 8, 104, 0, 4, 0);
        B(root, 0x7A3A3A, 84, 96, 5, 0, 54, -46);
        for (const s of [-1, 1]) B(root, RED, 5, 96, 84, s * 46, 54, 0);
        B(root, DARK, 26, 40, 14, 0, 140, -38);
        front = 50;
        hinge.position.set(40, 8, front);
        B(hinge, RED, 5, 96, 80, 0, 48, 40); for (const z of [3, 77]) B(hinge, RED, 5, 202, 6, 0, 101, z); B(hinge, RED, 5, 6, 80, 0, 200, 40);
        addOutlines(root); addOutlines(hinge);
    }
    root.add(hinge);
    Decal(root, tex(512, 96, (g, W, h) => { g.clearRect(0, 0, W, h); words(g, 'TELEPHONE', W / 2, h / 2 + 4, 78, '#8D4645', W - 30); }), 84, 15.5, 0, signY, front + 3);
    // the light inside, for when things get going in there
    const glow = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, H * 0.72, w * 0.6), noOutline(new THREE.MeshBasicMaterial({ color: 0xFFF2B8, transparent: true, opacity: 0, depthWrite: false })));
    glow.position.set(0, H * 0.45, 0); root.add(glow);
    root.userData.glow = glow;
    root.userData.edge = new THREE.Vector3(-18, 66, front + 4);
    root.userData.swing = (k) => { hinge.rotation.y = -(1 - k) * Math.PI / 2; };
    root.userData.swing(1);
    return root;
}

// A streetlight with a pool of light under it
export function buildStreetlight() {
    const r = new THREE.Group(), glow = (o, op) => { const m = noOutline(new THREE.MeshBasicMaterial({ color: 0xFFE6A0, transparent: true, opacity: op, depthWrite: false })); const x = new THREE.Mesh(o, m); r.add(x); return x; };
    Cy(r, DARK, 5, 7, 330, 0, 165, 0, 10); Cy(r, DARK, 14, 18, 16, 0, 8, 0, 12); Rod(r, DARK, 4, [0, 326, 0], [74, 340, 0]);
    Cy(r, DARK, 10, 26, 16, 78, 334, 0, 14);
    addOutlines(r);
    glow(new THREE.SphereGeometry(15, 14, 10), 1).position.set(78, 324, 0);
    glow(new THREE.ConeGeometry(120, 322, 24, 1, true), 0.13).position.set(78, 163, 0);
    const pool = glow(new THREE.CircleGeometry(122, 28), 0.26); pool.rotation.x = -Math.PI / 2; pool.position.set(78, 3, 0);
    return r;
}

// ---------------------------------------------------------------- the blink
// A comic panel of the mailman's eyes. userData.blink(k): 0 open to 1 shut, from the sides.
export function buildEyePanel() {
    const [c, g] = pictureCanvas(1024, 448), W = c.width, H = c.height, k = W / 1024;
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 448 / 1024), noOutline(new THREE.MeshBasicMaterial({ map, depthTest: false, depthWrite: false, transparent: true, fog: false })));
    m.renderOrder = 60;
    const eye = (x, y, q, flip) => {
        g.save(); g.translate(x, y); if (flip) g.scale(-1, 1);
        g.beginPath(); g.ellipse(0, 0, 122, 82, 0, 0, 7); g.fillStyle = '#FFFBEA'; g.fill(); g.save(); g.clip();
        g.fillStyle = q > 0.02 ? '#D8C23A' : '#6B8E5A'; g.beginPath(); g.arc(0, -26, 52, 0, 7); g.fill();
        g.fillStyle = '#2A2226'; g.beginPath(); if (q > 0.02) g.ellipse(0, -26, 9, 47, 0, 0, 7); else g.arc(0, -26, 24, 0, 7); g.fill();
        g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(18, -46, 10, 0, 7); g.fill();
        // the lids come in from left and right
        if (q > 0) for (const s of [-1, 1]) {
            g.fillStyle = '#7FAE62'; g.beginPath(); const e = 126 * (1 - q);
            g.moveTo(s * 140, -100); g.lineTo(s * (e + 14 * (1 - q)), -100); g.quadraticCurveTo(s * (e - 16 * (1 - q)), 0, s * (e + 14 * (1 - q)), 100); g.lineTo(s * 140, 100); g.closePath(); g.fill();
            g.strokeStyle = '#4F7A3E'; g.lineWidth = 7; g.stroke();
        }
        if (q > 0.93) { g.fillStyle = '#4F7A3E'; g.fillRect(-3, -90, 6, 180); }
        g.restore(); g.beginPath(); g.ellipse(0, 0, 122, 82, 0, 0, 7); g.strokeStyle = '#5A3A34'; g.lineWidth = 10; g.stroke();
        g.restore();
    };
    m.userData.blink = (q) => {
        g.setTransform(k, 0, 0, k, 0, 0);
        g.fillStyle = '#E8B48A'; g.fillRect(0, 0, 1024, 448);
        g.fillStyle = '#D89A72'; g.beginPath(); g.ellipse(512, 430, 74, 130, 0, 0, 7); g.fill();
        eye(300, 262, q, false); eye(724, 262, q, true);
        g.strokeStyle = '#8A5A44'; g.lineWidth = 22; g.lineCap = 'round';
        for (const s of [-1, 1]) { g.beginPath(); g.moveTo(512 + s * 100, 158); g.lineTo(512 + s * 320, 146); g.stroke(); }
        // the brim of the cap
        g.fillStyle = '#2F5570'; g.beginPath(); g.moveTo(0, 0); g.lineTo(1024, 0); g.lineTo(1024, 92); g.quadraticCurveTo(512, 150, 0, 92); g.closePath(); g.fill();
        g.strokeStyle = '#8D4645'; g.lineWidth = 10; g.stroke();
        g.lineWidth = 22; g.strokeStyle = '#FFF8E4'; g.strokeRect(11, 11, 1002, 426); g.lineWidth = 8; g.strokeStyle = '#8D4645'; g.strokeRect(4, 4, 1016, 440);
        map.needsUpdate = true;
    };
    m.userData.blink(0);
    return m;
}

// what comes flying out of the phone booth
export function buildGlasses() {
    const r = new THREE.Group();
    for (const s of [-1, 1]) Tor(r, 0x241E22, 10, 2.6, s * 13, 0, 0);
    Rod(r, 0x241E22, 2, [-4, 2, 0], [4, 2, 0]);
    addOutlines(r); return r;
}
export function buildTie() {
    const r = new THREE.Group();
    B(r, 0xC92A3A, 9, 9, 5, 0, 22, 0); const t = Co(r, 0xC92A3A, 10, 44, 0, -4, 0, 4); t.scale.z = 0.35;
    addOutlines(r); return r;
}
export function buildJacket() {
    const r = new THREE.Group();
    B(r, 0x24507A, 40, 34, 8, 0, 0, 0); for (const s of [-1, 1]) B(r, 0x24507A, 12, 32, 9, s * 24, -2, 0).rotation.z = s * 0.5;
    B(r, 0xFFFFFF, 9, 20, 9, 0, 7, 0.6);
    addOutlines(r); return r;
}

// The caller's picture: nobody's there, just a shape in the static
export function mysteryPortrait() {
    const [c, g] = pictureCanvas(360, 360);
    const k = c.width / 360; g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = '#0E1A12'; g.fillRect(0, 0, 360, 360);
    for (let y = 0; y < 360; y += 6) { g.fillStyle = `rgba(126,190,150,${0.05 + ((y * 7) % 5) * 0.025})`; g.fillRect(0, y, 360, 2); }
    g.fillStyle = '#050906';
    g.beginPath(); g.ellipse(180, 380, 150, 130, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(180, 196, 88, 94, 0, 0, 7); g.fill();
    // (folded ears and jowls: look closely and it's a pug)
    g.beginPath(); g.ellipse(180, 236, 102, 66, 0, 0, 7); g.fill();
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(180 + s * 34, 106); g.quadraticCurveTo(180 + s * 92, 84, 180 + s * 122, 172); g.quadraticCurveTo(180 + s * 104, 190, 180 + s * 78, 170); g.closePath(); g.fill(); }
    words(g, '?', 180, 210, 150, '#7EBE96');
    return c.toDataURL();
}
