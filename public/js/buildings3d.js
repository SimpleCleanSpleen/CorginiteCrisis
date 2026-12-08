// Hand-built 3D versions of the landmark buildings from the background art.
// All sign text is redrawn with real fonts so it stays crisp and readable.
// Each builder returns a Group: origin at bottom-center of the facade, front at z = 0.
import * as THREE from 'three';
import { toon, noOutline, G, S, B, Cy, Co, Rod, addOutlines, shade } from './toon.js';
import { buildTruck, buildCat, buildDog, buildVan, buildPlantPot, buildCafeSet } from './props3d.js';

const OUT = '#8D4645';
const CREAM = 0xF6E3AA, TEAL = 0x3F8A78, BROWN = 0x8D4645;
export const glowMats = [];      // materials that glow at night (shop windows)
export const animated = [];      // per-frame animation callbacks (flags)

// ------------------------------------------------------------ canvas helpers
function canvasTex(cw, ch, draw) {
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const g = c.getContext('2d');
    draw(g, cw, ch);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
}
function text(g, str, cx, cy, maxW, size, font, fill, stroke, sw) {
    let s = size;
    const f = () => font.replace('{s}', s);
    g.font = f();
    while (g.measureText(str).width > maxW && s > 6) { s -= 2; g.font = f(); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (stroke) { g.lineJoin = 'round'; g.lineWidth = sw; g.strokeStyle = stroke; g.strokeText(str, cx, cy); }
    g.fillStyle = fill; g.fillText(str, cx, cy);
}
function frame(g, w, h, bg, border, bw) {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = border; g.lineWidth = bw; g.strokeRect(bw / 2, bw / 2, w - bw, h - bw);
}
const ttoon = (map, extra) => new THREE.MeshToonMaterial(Object.assign({ map }, extra || {}));
// A box whose front face carries a texture.
function panel(parent, w, h, d, sideColor, tex, x, y, z, glow) {
    const side = toon(sideColor);
    const front = ttoon(tex, glow ? { emissive: 0x000000, emissiveMap: tex } : null);
    if (glow) glowMats.push({ mat: front, intensity: glow });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, side, side, front, side]);
    m.position.set(x || 0, y || 0, z || 0);
    parent.add(m);
    return m;
}
function glass(parent, w, h, x, y, z, color, glow) {
    const c = color || TEAL;
    const tex = canvasTex(128, 128, (g, W, H) => {
        g.fillStyle = '#' + new THREE.Color(c).getHexString(); g.fillRect(0, 0, W, H);
        g.fillStyle = 'rgba(255,255,255,0.22)';
        g.beginPath(); g.moveTo(W * 0.15, H); g.lineTo(W * 0.45, 0); g.lineTo(W * 0.6, 0); g.lineTo(W * 0.3, H); g.fill();
        g.beginPath(); g.moveTo(W * 0.55, H); g.lineTo(W * 0.8, 0); g.lineTo(W * 0.86, 0); g.lineTo(W * 0.61, H); g.fill();
    });
    return panel(parent, w, h, 4, shade(c, 0.8), tex, x, y, z, glow);
}
function makeFlag(parent, kind, x, y, z) {
    const pole = G(parent, x, y, z);
    Cy(pole, 0x6B4B44, 2.2, 2.2, 90, 0, 45, 0);
    S(pole, 0xE8D8C0, 4, 4, 4, 0, 92, 0);
    const tex = canvasTex(192, 120, (g, W, H) => {
        const rb = ['#E86A5A', '#F0A050', '#F4D86A', '#7FB878', '#6E8FC9', '#9A6EB8'];
        rb.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * H / 6, W, H / 6 + 1); });
        if (kind === 'progress') {
            const ch = [['#2A1E1E', 0.42], ['#8B5A3C', 0.34], ['#78C8E8', 0.26], ['#F4A8C0', 0.18], ['#FFFFFF', 0.1]];
            ch.forEach(([c, d]) => {
                g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.lineTo(W * d, H / 2); g.lineTo(0, H); g.fill();
            });
        }
    });
    const geo = new THREE.PlaneGeometry(64, 40, 10, 4);
    const mat = noOutline(ttoon(tex, { side: THREE.DoubleSide }));
    const flag = new THREE.Mesh(geo, mat);
    flag.position.set(32, 72, 0);
    pole.add(flag);
    const base = geo.attributes.position.array.slice();
    animated.push((t) => {
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
            const bx = base[i * 3], u = (bx + 32) / 64;
            p.setZ(i, Math.sin(t * 5 - u * 4) * 6 * u);
            p.setY(i, base[i * 3 + 1] + Math.sin(t * 4 - u * 3) * 2 * u);
        }
        p.needsUpdate = true;
        geo.computeVertexNormals();
    });
    return pole;
}
function roofCornice(parent, w, d, y, color) {
    B(parent, color, w + 16, 14, d + 16, 0, y + 7, -d / 2 + 8);
}
function doubleDoor(parent, w, h, x, z) {
    const g = G(parent, x, 0, z || 1);
    B(g, BROWN, w + 8, h + 6, 4, 0, (h + 6) / 2, 0);
    glass(g, w / 2 - 3, h, -w / 4, h / 2, 2.5);
    glass(g, w / 2 - 3, h, w / 4, h / 2, 2.5);
    B(g, BROWN, 2, 14, 2, -4, h * 0.5, 5); B(g, BROWN, 2, 14, 2, 4, h * 0.5, 5);
    return g;
}

// ------------------------------------------------------------ LOGURT'S GYM
export function buildGym() {
    const W = 270, H = 470, D = 200;
    const g = new THREE.Group();
    const WALL = 0xCCD3B2;
    B(g, WALL, W, H, D, 0, H / 2, -D / 2);
    roofCornice(g, W - 10, D, H - 6, 0xB8C09A);
    // teal facade bands
    B(g, TEAL, W - 40, 120, 6, 0, H - 80, 2);
    B(g, TEAL, W - 40, 190, 6, 0, H - 250, 2);
    B(g, TEAL, W - 40, 40, 6, 0, 152, 2);
    B(g, BROWN, W - 34, 6, 10, 0, 175, 3); B(g, BROWN, W - 34, 6, 10, 0, 128, 3);
    // sign: LOGURT'S on top, GYM below
    const top = canvasTex(512, 128, (c, w, h) => { frame(c, w, h, '#F6E3AA', OUT, 12); text(c, "LOGURT'S", w / 2, h / 2 + 4, w - 40, 100, '{s}px "Lilita One"', OUT); });
    panel(g, 240, 62, 16, CREAM, top, 0, H + 6, 10);
    const gym = canvasTex(256, 128, (c, w, h) => { frame(c, w, h, '#F6E3AA', OUT, 12); text(c, 'GYM', w / 2, h / 2 + 4, w - 40, 96, '{s}px "Lilita One"', OUT); });
    panel(g, 120, 58, 14, CREAM, gym, 0, H - 58, 10);
    // mural: flexed arms holding a log and a yogurt cup, as a 3D relief
    const mural = G(g, 0, H - 250, 8);
    const SK = 0xF2C29A;
    for (const s of [-1, 1]) {
        const a = G(mural, s * 10, -40, 6);
        const up = S(a, SK, 42, 26, 22, s * 42, 0, 0); up.rotation.z = s * -0.15;
        S(a, SK, 20, 20, 20, s * 18, -8, 4);
        const fore = G(a, s * 78, 0, 0);
        const f = Cy(fore, SK, 15, 18, 80, 0, 40, 0); f.rotation.z = s * 0.18;
        S(fore, SK, 19, 17, 18, -s * 6, 82, 4);
        if (s < 0) {
            const log = G(fore, -6, 104, 4); log.rotation.z = 0.35;
            const l = Cy(log, 0x9B5A4E, 26, 26, 92, 0, 0, 0); l.rotation.z = Math.PI / 2;
            const end = Cy(log, 0xE0A57E, 22, 22, 2, -47, 0, 0); end.rotation.z = Math.PI / 2;
        } else {
            const cup = G(fore, 6, 112, 4);
            Cy(cup, 0xFFF8EA, 24, 18, 58, 0, 0, 0);
            Cy(cup, BROWN, 26, 26, 8, 0, 31, 0);
            const lbl = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#C9645A'; c.fillRect(0, 0, w, h); text(c, 'YOGURT', w / 2, h / 2 + 2, w - 20, 48, '{s}px "Lilita One"', '#FFF8EA'); });
            const band = new THREE.Mesh(new THREE.PlaneGeometry(34, 11), noOutline(ttoon(lbl)));
            band.position.set(0, 2, 22.5);
            cup.add(band);
        }
    }
    // ground floor glass storefront
    for (let i = 0; i < 4; i++) glass(g, 52, 118, -87 + i * 58, 62, 3);
    B(g, BROWN, W - 34, 6, 10, 0, 124, 3);
    B(g, BROWN, 2, 16, 2, -6, 60, 7); B(g, BROWN, 2, 16, 2, 6, 60, 7);
    g.userData.width = W;
    return addOutlines(g);
}

// ------------------------------------------------------------ CAP UTHOFF'S
export function buildUthoff() {
    const W = 430, H = 440, D = 220;
    const g = new THREE.Group();
    const PURPLE = 0x9A72A6;
    B(g, PURPLE, W, H, D, 0, H / 2, -D / 2);
    roofCornice(g, W, D, H, 0xA8574F);
    const sign = canvasTex(1024, 560, (c, w, h) => {
        frame(c, w, h, '#F6E3AA', OUT, 18);
        ['CAP UTHOFF’S', 'MAGIC AND', 'GAME DEPO'].forEach((l, i) => text(c, l, w / 2, 120 + i * 160, w - 110, 150, '800 {s}px Rubik', OUT));
    });
    panel(g, 300, 164, 12, CREAM, sign, 0, H - 132, 7);
    // captain's hat perched on the sign
    const hat = G(g, -128, H - 40, 18); hat.rotation.z = 0.12;
    Cy(hat, 0xFFF8EA, 30, 23, 14, 0, 16, 0);
    Cy(hat, 0x3A2A2A, 23.5, 23.5, 7, 0, 5, 0);
    const brim = S(hat, 0x2A1E1E, 20, 3, 13, 0, 1, 18);
    S(hat, 0xEBD188, 5, 5, 2, 0, 9, 23.5);
    // posters
    const bomb = canvasTex(256, 384, (c, w, h) => {
        frame(c, w, h, '#F6E3AA', OUT, 12);
        text(c, 'BANE', w / 2, 58, w - 40, 76, '{s}px "Lilita One"', OUT);
        c.fillStyle = '#7A3B3B'; c.beginPath(); c.arc(w / 2 - 6, 220, 62, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.arc(w / 2 - 28, 196, 16, 0, Math.PI * 2); c.fill();
        c.strokeStyle = OUT; c.lineWidth = 8; c.beginPath(); c.moveTo(w / 2 + 22, 166); c.quadraticCurveTo(w / 2 + 40, 130, w / 2 + 20, 112); c.stroke();
        c.fillStyle = '#E99467'; c.beginPath();
        for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 8 : 20; c.lineTo(w / 2 + 20 + Math.cos(a) * r, 106 + Math.sin(a) * r); }
        c.fill();
        text(c, 'BOMBS', w / 2, 334, w - 40, 72, '{s}px "Lilita One"', OUT);
    });
    panel(g, 84, 126, 6, CREAM, bomb, -132, 140, 4);
    const magic = canvasTex(256, 384, (c, w, h) => {
        frame(c, w, h, '#F6E3AA', OUT, 12);
        text(c, 'MAGIC', w / 2, 56, w - 40, 74, 'bold {s}px "Patrick Hand"', OUT);
        c.fillStyle = '#7A3B3B'; c.fillRect(70, 110, 84, 70); c.fillRect(46, 176, 132, 16);
        c.fillStyle = '#C9645A'; c.fillRect(70, 160, 84, 12);
        c.strokeStyle = OUT; c.lineWidth = 8; c.beginPath(); c.moveTo(196, 170); c.lineTo(214, 104); c.stroke();
        c.fillStyle = '#FFFFFF'; for (const [sx, sy] of [[214, 96], [228, 112], [204, 84]]) { c.beginPath(); c.arc(sx, sy, 6, 0, Math.PI * 2); c.fill(); }
        c.lineWidth = 9; c.beginPath(); c.arc(84, 250, 22, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(116, 250, 22, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#FFFFFF'; c.strokeStyle = OUT; c.lineWidth = 5;
        c.beginPath(); c.ellipse(178, 246, 30, 18, -0.4, 0, Math.PI * 2); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(170, 236); c.lineTo(150, 206); c.lineTo(186, 228); c.closePath(); c.fill(); c.stroke();
        text(c, 'TRICKS', w / 2, 334, w - 40, 70, 'bold {s}px "Patrick Hand"', OUT);
    });
    panel(g, 84, 126, 6, CREAM, magic, 132, 140, 4);
    doubleDoor(g, 84, 112, 0, 1);
    g.userData.width = W;
    return addOutlines(g);
}

// ------------------------------------------------------------ KOPPIES + TRUCK + OZZY'S LOFT / HUNY B DINER
let faceImg = null;
export function preloadImages() {
    return new Promise((res) => {
        faceImg = new Image();
        faceImg.onload = () => res(); faceImg.onerror = () => res();
        faceImg.src = 'assets/icon.png';
    });
}
function buildKoppies() {
    const W = 300, H = 330, D = 200;
    const g = new THREE.Group();
    const PEACH = 0xF2BB7E;
    B(g, PEACH, W, H, D, 0, H / 2, -D / 2);
    roofCornice(g, W, D, H, 0xC98A5E);
    makeFlag(g, 'rainbow', -110, H + 14, -40);
    // art-deco speed stripes either side of the sign
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        const bar = Cy(g, i === 1 ? 0xE4A082 : BROWN, 4, 4, 62, s * 92, H - 108 - i * 16, 4);
        bar.rotation.z = Math.PI / 2;
    }
    const sign = canvasTex(320, 400, (c, w, h) => {
        frame(c, w, h, '#F6E3AA', OUT, 20);
        if (faceImg && faceImg.complete && faceImg.naturalWidth) {
            c.save(); c.beginPath(); c.arc(w / 2, 108, 62, 0, Math.PI * 2); c.clip();
            c.drawImage(faceImg, w / 2 - 70, 40, 140, 140); c.restore();
        }
        text(c, 'KOPPIES', w / 2, 232, w - 50, 76, '{s}px VT323', OUT);
        text(c, 'games &', w / 2, 290, w - 50, 60, '{s}px VT323', OUT);
        text(c, 'crap', w / 2, 340, w - 50, 60, '{s}px VT323', OUT);
    });
    panel(g, 104, 130, 10, BROWN, sign, 0, H - 124, 6);
    // window with the "no wooks" sign
    const winL = G(g, -104, 70, 2);
    B(winL, BROWN, 68, 116, 4, 0, 0, 0);
    glass(winL, 58, 106, 0, 0, 2.5);
    const nw = canvasTex(160, 220, (c, w, h) => {
        frame(c, w, h, '#F6E3AA', OUT, 8);
        c.strokeStyle = '#C9645A'; c.lineWidth = 12;
        c.beginPath(); c.arc(w / 2, 82, 50, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#9B5A4E'; c.beginPath(); c.ellipse(w / 2, 86, 26, 32, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.moveTo(w / 2 - 36, 118); c.lineTo(w / 2 + 36, 46); c.stroke();
        text(c, 'NO WOOKS', w / 2, 160, w - 20, 30, '{s}px "Lilita One"', OUT);
        text(c, 'ALLOWED', w / 2, 192, w - 20, 30, '{s}px "Lilita One"', OUT);
    });
    panel(winL, 40, 54, 2, CREAM, nw, 0, 14, 5);
    doubleDoor(g, 44, 104, -36, 1);
    // window with a game poster
    const winR = G(g, 66, 72, 2);
    B(winR, BROWN, 92, 118, 4, 0, 0, 0);
    glass(winR, 82, 108, 0, 0, 2.5, 0x6E9486);
    const poster = canvasTex(200, 260, (c, w, h) => {
        frame(c, w, h, '#8FA8C9', '#7A3B3B', 10);
        text(c, 'MAIL', w / 2, 40, w - 30, 40, '{s}px "Lilita One"', '#C9645A', OUT, 4);
        text(c, 'RAMPAGE', w / 2, 78, w - 30, 40, '{s}px "Lilita One"', '#C9645A', OUT, 4);
        c.fillStyle = '#C97062';
        c.beginPath(); c.ellipse(w / 2 - 14, 168, 36, 52, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(w / 2 - 14, 112, 24, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(w / 2 + 40, 200, 26, 30, 0, 0, Math.PI * 2); c.fill();
    });
    panel(winR, 56, 74, 2, 0x8FA8C9, poster, -8, 6, 5);
    const cat = buildCat(); cat.position.set(-70, 0, 26); cat.rotation.y = 0.4; g.add(cat);
    g.userData.width = W;
    return g;
}
function buildDinerBlock() {
    const W = 480;
    const g = new THREE.Group();
    // Ozzy's Loft (upper building, set back)
    const LW = 380, LH = 440, LD = 200;
    const TAN = 0xC98A6A;
    B(g, TAN, LW, LH, LD, 0, LH / 2, -LD / 2 - 40);
    roofCornice(g, LW, LD, LH, 0xA8574F);
    const oz = canvasTex(768, 128, (c, w, h) => { frame(c, w, h, '#F6E3AA', OUT, 12); text(c, "OZZY'S LOFT", w / 2, h / 2 + 4, w - 60, 98, '{s}px Bungee', '#F6E3AA', OUT, 10); });
    panel(g, 250, 44, 10, CREAM, oz, 0, LH - 40, -34);
    glass(g, 96, 84, -110, LH - 130, -38, TEAL, 0.0);
    glass(g, 96, 84, 110, LH - 130, -38, TEAL, 0.0);
    // Huny B Diner (front)
    const DH = 190, DD = 130, SAGE = 0xC9CFAE;
    B(g, SAGE, W, DH, DD, 0, DH / 2, -DD / 2 + 30);
    // retro stripe band + slanted awning roof
    B(g, 0xF6E3AA, W + 20, 34, 10, 0, DH + 4, 36);
    B(g, 0xE99467, W + 22, 7, 11, 0, DH + 4, 37);
    B(g, 0xF4D07A, W + 22, 5, 11, 0, DH + 14, 37);
    const roof = B(g, 0xA8574F, W + 30, 14, 110, 0, DH + 36, -10); roof.rotation.x = 0.35;
    // windows (warm glow at night)
    glass(g, 132, 76, -150, 96, 31, TEAL, 0.0);
    glass(g, 132, 76, 150, 96, 31, TEAL, 0.0);
    // round entrance
    const ent = Cy(g, 0x3F8A78, 54, 54, 150, 0, 75, 34, 24);
    ent.scale.z = 0.55;
    for (let i = -1; i <= 1; i++) B(g, BROWN, 3, 150, 3, i * 24, 75, 64);
    B(g, BROWN, 120, 10, 70, 0, 155, 34);
    // arched HUNY B DINER sign standing on the awning
    const dsign = canvasTex(320, 420, (c, w, h) => {
        c.fillStyle = '#C9CFAE'; c.strokeStyle = OUT; c.lineWidth = 16;
        c.beginPath(); c.moveTo(16, h - 10); c.lineTo(16, 200); c.quadraticCurveTo(16, 70, w / 2, 40); c.quadraticCurveTo(w - 16, 70, w - 16, 200); c.lineTo(w - 16, h - 10); c.closePath();
        c.fill(); c.stroke();
        text(c, 'HUNY', w / 2, 170, w - 80, 86, 'bold {s}px "Patrick Hand"', OUT);
        text(c, 'B', w / 2, 248, w - 80, 76, 'bold {s}px "Patrick Hand"', OUT);
        text(c, 'DINER', w / 2, 330, w - 70, 86, 'bold {s}px "Patrick Hand"', OUT);
    });
    const sm = noOutline(ttoon(dsign, { transparent: true, alphaTest: 0.5 }));
    const dPlane = new THREE.Mesh(new THREE.PlaneGeometry(96, 126), sm);
    dPlane.position.set(0, DH + 96, 30);
    g.add(dPlane);
    B(g, BROWN, 90, 108, 6, 0, DH + 90, 26);
    g.userData.width = W;
    return g;
}
export function buildKoppiesBlock() {
    const g = new THREE.Group();
    const k = buildKoppies(), d = buildDinerBlock();
    const kw = k.userData.width, dw = d.userData.width, gap = 34;
    const total = kw + gap + dw;
    k.position.x = -total / 2 + kw / 2;
    d.position.x = total / 2 - dw / 2;
    g.add(k, d);
    // the truck stays parked right by the diner
    const truck = buildTruck();
    truck.position.set(d.position.x - dw / 2 - 30, 0, 80);
    g.add(truck);
    g.userData.width = total;
    return addOutlines(g);
}

// ------------------------------------------------------------ CHURCH OF JIMINISM
export function buildChurch() {
    const W = 400, H = 470, D = 220;
    const g = new THREE.Group();
    const TAN = 0xDDA488;
    B(g, TAN, W, H, D, 0, H / 2, -D / 2);
    // big sign
    const sign = canvasTex(1024, 440, (c, w, h) => {
        frame(c, w, h, '#F6E3AA', OUT, 16);
        text(c, 'CHURCH OF', w / 2, 128, w - 90, 190, '{s}px Bungee', '#E08A72', OUT, 14);
        text(c, 'JIMINISM', w / 2, 320, w - 90, 200, '{s}px Bungee', '#E08A72', OUT, 14);
    });
    panel(g, 360, 152, 14, CREAM, sign, 0, H + 8, 10);
    // spire with arched window and the square-and-compass "J" emblem
    const spire = G(g, 0, H + 84, -30);
    const py = Co(spire, 0xD39478, 70, 170, 0, 85, 0, 4); py.rotation.y = Math.PI / 4;
    const arch = canvasTex(64, 128, (c, w, h) => { c.fillStyle = '#6E9486'; c.beginPath(); c.moveTo(6, h); c.lineTo(6, 34); c.arc(w / 2, 34, w / 2 - 6, Math.PI, 0); c.lineTo(w - 6, h); c.fill(); c.strokeStyle = OUT; c.lineWidth = 6; c.stroke(); });
    const am = noOutline(ttoon(arch, { transparent: true, alphaTest: 0.5 }));
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(24, 48), am); aw.position.set(0, 40, 36); spire.add(aw);
    const emb = G(spire, 0, 186, 10);
    const sq1 = B(emb, 0xDDA488, 10, 110, 6, -26, -10, 0); sq1.rotation.z = -0.62;
    const sq2 = B(emb, 0xDDA488, 10, 110, 6, 26, -10, 0); sq2.rotation.z = 0.62;
    S(emb, 0xDDA488, 10, 10, 5, 0, 38, 0);
    const c1 = B(emb, 0xDDA488, 10, 84, 6, -22, -36, 3); c1.rotation.z = 0.95;
    const c2 = B(emb, 0xDDA488, 10, 84, 6, 22, -36, 3); c2.rotation.z = -0.95;
    const jt = canvasTex(128, 128, (c, w, h) => {
        c.fillStyle = '#F6E3AA'; c.strokeStyle = OUT; c.lineWidth = 8;
        c.beginPath(); c.moveTo(w / 2, 6); c.lineTo(w - 6, h / 2); c.lineTo(w / 2, h - 6); c.lineTo(6, h / 2); c.closePath(); c.fill(); c.stroke();
        text(c, 'J', w / 2, h / 2 + 4, 60, 64, '{s}px Bungee', '#E08A72', OUT, 6);
    });
    const jm = noOutline(ttoon(jt, { transparent: true, alphaTest: 0.5 }));
    const jp = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), jm); jp.position.set(0, -4, 6); emb.add(jp);
    // glass curtain wall
    for (let r = 0; r < 3; r++) for (let cc = 0; cc < 5; cc++) glass(g, 64, 70, -142 + cc * 71, H - 132 - r * 78, 3, 0x8DAE98);
    B(g, 0xE6B496, W - 10, 10, 10, 0, 148, 5);
    // banner across the glass
    const ban = canvasTex(640, 300, (c, w, h) => {
        c.fillStyle = '#D9B48E'; c.strokeStyle = OUT; c.lineWidth = 10;
        c.beginPath(); c.moveTo(14, 20); c.lineTo(w - 14, 30); c.lineTo(w - 24, h - 20); c.lineTo(20, h - 14); c.closePath(); c.fill(); c.stroke();
        text(c, 'Tithe only 5%!!!', w / 2, 100, w - 80, 104, 'bold {s}px "Patrick Hand"', OUT);
        text(c, 'Convert Now!!!', w / 2, 204, w - 80, 104, 'bold {s}px "Patrick Hand"', OUT);
    });
    const bgeo = new THREE.PlaneGeometry(260, 118, 8, 2);
    const bp = bgeo.attributes.position;
    for (let i = 0; i < bp.count; i++) { const x = bp.getX(i); bp.setZ(i, 4 - Math.pow(x / 130, 2) * 4); bp.setY(i, bp.getY(i) - (1 - Math.pow(x / 130, 2)) * 6); }
    bgeo.computeVertexNormals();
    const banner = new THREE.Mesh(bgeo, noOutline(ttoon(ban, { transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })));
    banner.position.set(0, H - 210, 16);
    banner.rotation.z = -0.03;
    g.add(banner);
    Rod(g, BROWN, 1.6, [-196, H - 150, 6], [-130, H - 160, 16]);
    Rod(g, BROWN, 1.6, [196, H - 150, 6], [130, H - 156, 16]);
    // ground floor
    glass(g, 120, 100, -120, 64, 3, 0x8DAE98);
    glass(g, 120, 100, 120, 64, 3, 0x8DAE98);
    doubleDoor(g, 60, 104, 0, 1);
    // little brick neighbour on the right
    const nb = G(g, W / 2 + 56, 0, -30);
    B(nb, 0xC97062, 110, 260, 160, 0, 130, -80);
    B(nb, 0xA8574F, 122, 12, 172, 0, 266, -80);
    for (const yy of [210, 150]) for (const xx of [-28, 28]) glass(nb, 30, 38, xx, yy, 1);
    B(nb, 0xF6E3AA, 70, 26, 4, 0, 96, 1);
    g.userData.width = W + 112;
    return addOutlines(g);
}

// ------------------------------------------------------------ MEG'S GREEN PARKING + MOCHA MATT'S
export function buildMegs() {
    const W = 600, H = 470, D = 240, floors = 5;
    const g = new THREE.Group();
    const SLAB = 0xC9A08A, DARK = 0x5E3E3A, COL = 0xA0705E;
    const fh = H / floors;
    B(g, DARK, W - 20, H, D - 30, 0, H / 2, -D / 2 - 10); // dark interior
    for (let f = 1; f <= floors; f++) B(g, SLAB, W, 14, D, 0, f * fh, -D / 2);
    for (const x of [-W / 2 + 10, -W / 6, W / 6, W / 2 - 10]) B(g, COL, 18, H, 18, x, H / 2, -4);
    // central stair tower with vertical fins
    B(g, 0x9E6A5A, 100, H + 40, 60, 0, (H + 40) / 2, -10);
    for (const x of [-30, 0, 30]) B(g, 0x8A5A4C, 10, H + 20, 64, x, (H + 20) / 2, -10);
    // parked vehicles inside
    const v1 = buildVan(0xE8D8B0, 0x6E6A6A); v1.position.set(-170, fh * 1 + 7, -60); g.add(v1);
    const v2 = buildVan(0xE8D8B0, 0xC9645A); v2.position.set(190, fh * 3 + 7, -60); g.add(v2);
    const v3 = buildVan(0xE8D8B0, 0xC9645A); v3.position.set(-150, 0, -40); g.add(v3);
    // greenery: bushes along every slab edge and hanging vines
    const greens = [0x6E9A55, 0x4E7A45, 0x8DB06A, 0x5E8A4E];
    let seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    for (let f = 1; f <= floors; f++) {
        for (let x = -W / 2 + 20; x < W / 2 - 10; x += 26 + rnd() * 16) {
            if (Math.abs(x) < 55) continue;
            if (f === 1 && x > 20) continue; // keep Mocha Matt's sign + windows clear
            S(g, greens[Math.floor(rnd() * 4)], 16 + rnd() * 10, 12 + rnd() * 8, 14, x, f * fh + 10, 8);
            if (rnd() < 0.55) {
                const len = 20 + rnd() * (fh - 30);
                const v = Cy(g, greens[Math.floor(rnd() * 4)], 4 + rnd() * 3, 1.5, len, x + rnd() * 8, f * fh - len / 2, 10);
            }
        }
    }
    // roof: little hut with the progress pride flag, trees, potted plants
    B(g, 0xC9A08A, 80, 50, 70, -200, H + 32, -60);
    makeFlag(g, 'progress', -200, H + 56, -60);
    S(g, 0x6E9A55, 44, 40, 40, 240, H + 50, -60); S(g, 0x8DB06A, 30, 28, 28, 220, H + 76, -50);
    Cy(g, 0x8D5A48, 5, 6, 30, 240, H + 18, -60);
    for (const x of [-120, 120, 170]) buildPlantPot(g, x, H + 7, -10);
    // billboard
    const bb = G(g, 20, H + 40, -40);
    for (const x of [-60, 60]) Rod(bb, 0x6B4B44, 3, [x, 0, 0], [x, 46, 0]);
    Rod(bb, 0x6B4B44, 2, [-60, 0, 0], [60, 46, 0]); Rod(bb, 0x6B4B44, 2, [60, 0, 0], [-60, 46, 0]);
    const bt = canvasTex(640, 400, (c, w, h) => {
        frame(c, w, h, '#F6E3AA', OUT, 16);
        ["MEG'S", 'GREEN', 'PARKING'].forEach((l, i) => text(c, l, w / 2, 86 + i * 116, w - 80, 110, '800 {s}px Rubik', OUT));
    });
    panel(bb, 200, 125, 10, BROWN, bt, 0, 108, 0);
    // Mocha Matt's cafe on the ground floor, right side (windows glow at night)
    const cafe = G(g, 150, 0, 6);
    B(cafe, 0x7A4A3E, 250, fh - 6, 10, 0, (fh - 6) / 2, 0);
    const win = canvasTex(256, 192, (c, w, h) => {
        c.fillStyle = '#F7D48A'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#E9B868'; c.fillRect(0, h * 0.62, w, h * 0.38);
        c.strokeStyle = '#6E4A3A'; c.lineWidth = 4;
        for (let i = 0; i < 3; i++) { const x = 40 + i * 88; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 34); c.stroke(); c.fillStyle = '#4E7A45'; c.beginPath(); c.arc(x, 48, 16, 0, Math.PI * 2); c.fill(); }
        c.fillStyle = '#6E4A3A'; c.fillRect(30, 112, 200, 6);
        for (let i = 0; i < 6; i++) { c.fillStyle = ['#C97062', '#F6E3AA', '#8D4645'][i % 3]; c.fillRect(44 + i * 30, 90, 16, 22); }
    });
    panel(cafe, 98, 62, 4, 0x7A4A3E, win, -60, 40, 5, 1.0);
    panel(cafe, 98, 62, 4, 0x7A4A3E, win, 66, 40, 5, 1.0);
    const doorTex = canvasTex(64, 128, (c, w, h) => { c.fillStyle = '#F4C878'; c.fillRect(0, 0, w, h); c.strokeStyle = '#6E4A3A'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); c.fillRect(12, 60, 40, 3); });
    panel(cafe, 30, 70, 4, 0x7A4A3E, doorTex, 4, 36, 5, 0.9);
    const mm = canvasTex(640, 128, (c, w, h) => { frame(c, w, h, '#F6E3AA', '#6E4A3A', 12); text(c, "MOCHA MATT'S", w / 2, h / 2 + 4, w - 50, 86, '800 {s}px Rubik', '#6E4A3A'); });
    panel(cafe, 170, 32, 8, 0x6E4A3A, mm, 0, fh + 12, 8);
    const board = G(cafe, -116, 0, 30);
    const b1 = B(board, 0x2E2A2A, 26, 40, 3, 0, 20, 0); b1.rotation.x = -0.15;
    // sidewalk seating on the left, and the black dog by the cafe
    buildCafeSet(g, -250, 0, 40); buildCafeSet(g, -190, 0, 50);
    const dog = buildDog(); dog.position.set(40, 0, 40); dog.rotation.y = 0.3; g.add(dog);
    // artist signature
    const sig = canvasTex(256, 64, (c, w, h) => { text(c, 'UNCA G', w / 2, h / 2, w - 20, 44, '{s}px VT323', '#3A2222'); });
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(40, 10), noOutline(ttoon(sig, { transparent: true, alphaTest: 0.4 })));
    sp.rotation.x = -Math.PI / 2; sp.position.set(0, 1, 46); g.add(sp);
    g.userData.width = W + 40;
    return addOutlines(g);
}

export const LANDMARKS = [
    { id: 'gym', build: buildGym },
    { id: 'uthoff', build: buildUthoff },
    { id: 'koppies_diner', build: buildKoppiesBlock },
    { id: 'church', build: buildChurch },
    { id: 'megs', build: buildMegs },
];
export const FONTS = ['100px "Lilita One"', '800 100px Rubik', '100px Bungee', 'bold 100px "Patrick Hand"', '100px VT323'];

// ============================================================ BACKGROUND CITY (from the original 2D layers)
export const nightOnly = [];   // objects shown only after dark (searchlight beam)
function windowGrid(g, cols, rows, x0, y0, dx, dy, w, h, color, glowEvery) {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const lit = glowEvery && ((r * 7 + c * 3) % glowEvery === 0);
        glass(g, w, h, x0 + c * dx, y0 + r * dy, 2, color || 0x6E9A8C, lit ? 0.55 : 0);
    }
}
function waterTower(g, x, y, z, s) {
    const wt = G(g, x, y, z); wt.scale.setScalar(s || 1);
    for (const [lx, lz] of [[-20, -20], [20, -20], [-20, 20], [20, 20]]) B(wt, 0x6B4B44, 5, 44, 5, lx, 22, lz);
    Rod(wt, 0x6B4B44, 2, [-20, 6, 20], [20, 40, 20]); Rod(wt, 0x6B4B44, 2, [20, 6, 20], [-20, 40, 20]);
    Cy(wt, 0xA8746A, 30, 30, 52, 0, 70, 0);
    for (let i = 0; i < 3; i++) Cy(wt, 0x8D5A4E, 31, 31, 2, 0, 54 + i * 14, 0);
    Co(wt, 0x8D4645, 34, 26, 0, 109, 0);
    return wt;
}
function vertSign(parent, word, x, y, z, w, h, opts) {
    opts = opts || {};
    const tex = canvasTex(160, 160 * h / w | 0, (c, cw, ch) => {
        frame(c, cw, ch, opts.bg || '#F6E3AA', OUT, 12);
        let y0 = 40;
        if (opts.icon) { opts.icon(c, cw / 2, 46); y0 = 110; }
        const step = (ch - y0 - 20) / word.length;
        [...word].forEach((L, i) => text(c, L, cw / 2, y0 + step * (i + 0.5), cw - 40, Math.min(step * 0.95, 110), opts.font || '{s}px "Lilita One"', opts.color || OUT));
    });
    return panel(parent, w, h, 8, BROWN, tex, x, y, z);
}

// ---- front row extras (small shops)
export function buildCharlotte() {
    const W = 220, H = 330, g = new THREE.Group();
    B(g, 0xD0624F, W, H, 180, 0, H / 2, -90);
    roofCornice(g, W, 180, H, 0x8D4645);
    windowGrid(g, 2, 3, -70, 120, 56, 70, 34, 48, 0x5E8C7C, 3);
    B(g, 0xE8D8C0, 60, 90, 4, -60, 45, 1); glass(g, 50, 80, -60, 45, 3, 0xD9B48E);
    vertSign(g, 'CHARLOTTE', 70, 175, 30, 40, 260, { icon: (c, x, y) => { c.fillStyle = '#F4D86A'; c.beginPath(); c.arc(x, y, 34, 0, 7); c.fill(); c.fillStyle = OUT; c.fillRect(x - 13, y - 10, 6, 10); c.fillRect(x + 7, y - 10, 6, 10); c.lineWidth = 5; c.strokeStyle = OUT; c.beginPath(); c.arc(x, y + 2, 18, 0.3, Math.PI - 0.3); c.stroke(); }, color: '#C9645A' });
    g.userData.width = W;
    return addOutlines(g);
}
export function buildSugarSash() {
    const W = 220, H = 230, g = new THREE.Group();
    B(g, 0xF2BB7E, W, H, 170, 0, H / 2, -85);
    roofCornice(g, W, 170, H, 0xC98A5E);
    const sign = canvasTex(512, 112, (c, w, h) => { frame(c, w, h, '#F6E3AA', OUT, 10); text(c, 'SUGAR + SASH', w / 2, h / 2 + 4, w - 40, 70, '{s}px "Lilita One"', OUT); });
    panel(g, 170, 36, 8, BROWN, sign, 0, H - 60, 6);
    // striped awning
    const aw = canvasTex(256, 64, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#F6E3AA' : '#8D4645'; c.fillRect(i * 32, 0, 32, h); } });
    const a = panel(g, 140, 10, 46, BROWN, aw, 0, 120, 24); a.rotation.x = 0.4;
    glass(g, 70, 80, -32, 62, 2, 0xD9B48E, 0.6);
    B(g, 0x8D4645, 40, 96, 4, 48, 48, 2);
    g.userData.width = W;
    return addOutlines(g);
}
export function buildCorgBlock() {
    const W = 260, H = 360, g = new THREE.Group();
    B(g, 0xB9C3A0, W, H, 180, 0, H / 2, -90);
    roofCornice(g, W, 180, H, 0x8D7A5E);
    windowGrid(g, 3, 3, -80, 130, 62, 72, 44, 52, 0x5E8C7C, 4);
    glass(g, 100, 90, -50, 50, 2, 0x5E8C7C);
    vertSign(g, 'CORG', -112, 200, 40, 50, 210, { bg: '#F4D86A' });
    // round coffee-cup sign on a bracket
    const cup = canvasTex(200, 200, (c, w, h) => {
        c.fillStyle = '#F6E3AA'; c.strokeStyle = OUT; c.lineWidth = 14; c.beginPath(); c.arc(100, 100, 88, 0, 7); c.fill(); c.stroke();
        c.lineWidth = 9; c.beginPath(); c.arc(100, 100, 66, 0, 7); c.stroke();
        c.fillStyle = OUT; c.fillRect(62, 90, 66, 44); c.beginPath(); c.arc(132, 106, 14, -1.4, 1.4); c.stroke();
        c.fillRect(54, 136, 92, 7); for (const x of [78, 96]) { c.beginPath(); c.moveTo(x, 80); c.quadraticCurveTo(x + 8, 66, x, 54); c.stroke(); }
    });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(34, 34, 6, 28), [toon(BROWN), ttoon(cup), toon(BROWN)]);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(110, 220, 46); g.add(disc);
    Rod(g, BROWN, 2.5, [110, 258, 0], [110, 258, 46]);
    g.userData.width = W;
    return addOutlines(g);
}
export function buildLunaBirb() {
    const W = 280, g = new THREE.Group();
    // yellow building behind with the BIRB sign
    B(g, 0xF0D088, W, 420, 160, 10, 210, -140);
    roofCornice(g, W, 160, 420, 0xA86259);
    const birb = canvasTex(320, 160, (c, w, h) => { frame(c, w, h, '#E99467', OUT, 10); text(c, 'BiRB', w / 2, h / 2 + 6, w - 40, 110, 'bold {s}px "Patrick Hand"', OUT); });
    panel(g, 110, 54, 6, BROWN, birb, 10, 350, -58);
    // red brick front with the LUNA graffiti
    const H = 300;
    B(g, 0xD96E5A, W - 30, H, 120, 0, H / 2, -60);
    roofCornice(g, W - 30, 120, H, 0x8D4645);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) { glass(g, 26, 56, -96 + c * 40, 200 - r * 76, 2, 0x5E8C7C, (r + c) % 3 === 0 ? 0.5 : 0); B(g, 0xE8D8C0, 34, 4, 6, -96 + c * 40, 230 - r * 76, 3); }
    const luna = canvasTex(256, 300, (c, w, h) => {
        c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, w, h);
        c.save(); c.translate(130, 70); c.rotate(-0.45);
        text(c, 'LUNA', 0, 0, 220, 86, 'bold {s}px "Patrick Hand"', '#3F7D69', '#2F5D4F', 3); c.restore();
        c.strokeStyle = '#3F7D69'; c.lineWidth = 6; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(170 + i * 12, 110); c.lineTo(200 + i * 12, 96); c.stroke(); }
        c.fillStyle = '#F4D86A'; c.strokeStyle = OUT; c.lineWidth = 5; c.beginPath(); c.ellipse(90, 210, 34, 40, 0, 0, 7); c.fill(); c.stroke();
        c.fillStyle = OUT; c.beginPath(); c.arc(80, 200, 5, 0, 7); c.fill();
        c.fillStyle = '#E99467'; c.beginPath(); c.moveTo(120, 206); c.lineTo(146, 196); c.lineTo(124, 222); c.fill();
    });
    const lp = new THREE.Mesh(new THREE.PlaneGeometry(110, 130), noOutline(ttoon(luna, { transparent: true, alphaTest: 0.3 })));
    lp.position.set(72, 120, 1); g.add(lp);
    B(g, 0xE8C8A0, 90, 70, 4, -60, 35, 1);
    g.userData.width = W;
    return addOutlines(g);
}

// ---- middle row
export function buildGotMilk() {
    const W = 260, H = 560, g = new THREE.Group();
    B(g, 0xF2BB7E, W, H, 220, 0, H / 2, -110);
    roofCornice(g, W, 220, H, 0x8D4645);
    const sign = canvasTex(300, 220, (c, w, h) => { frame(c, w, h, '#FFF8EA', OUT, 12); text(c, 'GOT', w / 2, 72, w - 50, 92, 'bold {s}px "Patrick Hand"', OUT); text(c, 'MILK', w / 2, 158, w - 50, 92, 'bold {s}px "Patrick Hand"', OUT); });
    panel(g, 120, 88, 8, BROWN, sign, -40, H - 110, 6);
    B(g, 0x6E9A8C, 50, 22, 40, 40, H + 22, -60);
    waterTower(g, 30, H + 14, -110, 1.2);
    windowGrid(g, 3, 4, -80, 60, 80, 80, 40, 44, 0xC98A5E, 3);
    g.userData.width = W;
    return addOutlines(g);
}
export function buildJack() {
    const W = 300, H = 500, g = new THREE.Group();
    B(g, 0xC98E70, W, H, 220, 0, H / 2, -110);
    roofCornice(g, W, 220, H, 0x8D4645);
    windowGrid(g, 3, 6, -110, 70, 46, 70, 24, 40, 0x5E8C7C, 4);
    const mural = canvasTex(256, 256, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.strokeStyle = '#F4D86A'; c.lineWidth = 8; c.beginPath(); c.ellipse(118, 40, 46, 14, -0.1, 0, 7); c.stroke();
        c.fillStyle = '#F4D86A'; c.strokeStyle = OUT; c.lineWidth = 5; c.beginPath(); c.ellipse(120, 96, 40, 44, 0, 0, 7); c.fill(); c.stroke();
        c.fillStyle = OUT; c.beginPath(); c.arc(106, 88, 5, 0, 7); c.arc(134, 88, 5, 0, 7); c.fill();
        c.lineWidth = 5; c.beginPath(); c.arc(120, 102, 16, 0.3, Math.PI - 0.3); c.stroke();
        c.save(); c.translate(130, 180); c.rotate(-0.15);
        c.fillStyle = '#F6E3AA'; c.fillRect(-100, -40, 200, 80);
        text(c, 'JACK', 0, 4, 190, 86, 'bold {s}px "Patrick Hand"', OUT); c.restore();
    });
    const mp = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), noOutline(ttoon(mural, { transparent: true, alphaTest: 0.3 })));
    mp.position.set(70, H - 210, 1); g.add(mp);
    B(g, 0x6E9A8C, 60, 24, 40, -90, H + 18, -60);
    g.userData.width = W;
    return addOutlines(g);
}
export function buildDogSignal() {
    const W = 300, H = 520, g = new THREE.Group();
    B(g, 0x8FB8A0, W, H, 220, 0, H / 2, -110);
    for (let r = 0; r < 7; r++) B(g, 0xD8E0B8, W + 2, 14, 222, 0, 40 + r * 70, -110);
    B(g, 0xE8E4C0, W + 16, 18, 236, 0, H + 9, -110);
    B(g, 0xE8E4C0, 200, 26, 160, 0, H + 31, -110);
    // the dog signal searchlight
    const sl = G(g, 40, H + 44, -90);
    Cy(sl, 0x6B4B44, 8, 10, 30, 0, 15, 0);
    const head = G(sl, 0, 40, 0); head.rotation.z = 0.5; head.rotation.x = -0.25;
    Cy(head, 0x8D4645, 34, 30, 44, 0, 0, 0);
    const lens = canvasTex(128, 128, (c, w, h) => {
        c.fillStyle = '#F4D86A'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill();
        c.fillStyle = '#7A3B3B';   // corgi-head silhouette with big ears
        c.beginPath(); c.moveTo(28, 92); c.lineTo(34, 30); c.lineTo(52, 56); c.lineTo(76, 56); c.lineTo(94, 30); c.lineTo(100, 92); c.quadraticCurveTo(64, 112, 28, 92); c.fill();
    });
    const lensM = new THREE.Mesh(new THREE.CircleGeometry(30, 28), noOutline(new THREE.MeshToonMaterial({ map: lens, emissive: 0xffffff, emissiveMap: lens, emissiveIntensity: 0 })));
    glowMats.push({ mat: lensM.material, intensity: 1 });
    lensM.rotation.x = -Math.PI / 2; lensM.position.y = 22.5; head.add(lensM);
    // night beam into the sky
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(130, 26, 1400, 24, 1, true),
        noOutline(new THREE.MeshBasicMaterial({ color: 0xFFE9A0, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
    beam.position.y = 720; head.add(beam);
    beam.visible = false;
    nightOnly.push(beam);
    g.userData.width = W;
    return addOutlines(g);
}
export function buildRedStriped() {
    const W = 300, H = 460, g = new THREE.Group();
    B(g, 0xC9645A, W, H, 220, 0, H / 2, -110);
    roofCornice(g, W, 220, H, 0x8D4645);
    for (let r = 0; r < 6; r++) glass(g, W - 50, 26, 0, 60 + r * 64, 2, 0x5E8C7C, r % 3 === 1 ? 0.45 : 0);
    waterTower(g, 0, H + 14, -110, 1.3);
    g.userData.width = W;
    return addOutlines(g);
}

// ---- far row: the Unca G billboard tower
export function buildUncaGTower() {
    const W = 320, H = 760, g = new THREE.Group();
    const Y = 0xF0D088;
    B(g, Y, W, H, 260, 0, H / 2, -130);
    for (let i = 0; i < 6; i++) B(g, 0xE0BC70, 14, H - 120, 8, -120 + i * 34, (H - 120) / 2 + 40, 2);
    B(g, Y, W - 50, 60, 220, 0, H + 30, -130);
    B(g, 0xE0BC70, W - 20, 12, 240, 0, H + 6, -130);
    const bb = G(g, 0, H + 60, -60);
    for (const x of [-120, -40, 40, 120]) Rod(bb, 0x6B4B44, 4, [x, 0, 0], [x, 60, 0]);
    for (let i = 0; i < 3; i++) { Rod(bb, 0x6B4B44, 2.5, [-120 + i * 80, 0, 0], [-40 + i * 80, 60, 0]); Rod(bb, 0x6B4B44, 2.5, [-40 + i * 80, 0, 0], [-120 + i * 80, 60, 0]); }
    const tex = canvasTex(800, 400, (c, w, h) => {
        frame(c, w, h, '#E99467', OUT, 16);
        if (faceImg && faceImg.complete && faceImg.naturalWidth) c.drawImage(faceImg, 40, 40, 340, 340);
        text(c, 'UNCA', 590, 110, 300, 130, 'bold {s}px "Patrick Hand"', OUT);
        c.fillStyle = '#F4D86A'; c.beginPath(); c.ellipse(590, 270, 110, 100, -0.2, 0, 7); c.fill();
        text(c, 'G', 590, 278, 150, 190, 'bold {s}px "Patrick Hand"', OUT);
    });
    panel(bb, 340, 170, 12, BROWN, tex, 0, 145, 0, 0.5);
    for (const x of [-120, -40, 40, 120]) { B(bb, 0x6B4B44, 4, 14, 14, x, 236, 10); }
    g.userData.width = W;
    return addOutlines(g);
}

export const BACKDROP_FRONT = [
    { id: 'charlotte', build: buildCharlotte }, { id: 'sugarsash', build: buildSugarSash },
    { id: 'corg', build: buildCorgBlock }, { id: 'lunabirb', build: buildLunaBirb },
];
export const BACKDROP_MID = [
    { id: 'gotmilk', build: buildGotMilk }, { id: 'jack', build: buildJack },
    { id: 'dogsignal', build: buildDogSignal }, { id: 'redstriped', build: buildRedStriped },
];
export const BACKDROP_FAR = [{ id: 'uncag', build: buildUncaGTower }];
