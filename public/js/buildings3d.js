// Hand-built 3D versions of the landmark buildings from the background art.
// All sign text is redrawn with real fonts so it stays crisp and readable.
// Each builder returns a Group: origin at bottom-center of the facade, front at z = 0.
import * as THREE from 'three';
import { toon, noOutline, G, S, B, Cy, Co, Rod, Tor, Decal, addOutlines, shade } from './toon.js';
import { buildTruck, buildCat, buildVan, buildPlantPot, buildCafeSet } from './props3d.js';
import { meshy } from './meshy.js';
import { pictureCanvas } from './lite.js';

const OUT = '#8D4645';
const CREAM = 0xF6E3AA, TEAL = 0x3F8A78, BROWN = 0x8D4645;
export const glowMats = [];      // materials that glow at night (shop windows)
export const animated = [];      // per-frame animation callbacks (flags)

// ------------------------------------------------------------ canvas helpers
function canvasTex(cw, ch, draw) {
    const [c, g] = pictureCanvas(cw, ch);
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
    // too wide: down in steps of 2 till it fits (jumping most of the way, as measuring is slow)
    const wide = () => { g.font = f(); return g.measureText(str).width > maxW; }, w = g.measureText(str).width;
    if (w > maxW) {
        s = Math.max(6, size - 2 * Math.ceil((size - size * maxW / w) / 2));
        while (s > 6 && wide()) s -= 2;
        while (s + 2 < size) { s += 2; if (wide()) { s -= 2; break; } }
        g.font = f();
    }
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
    flag.userData.keep = true;      // it waves (see mergeStill)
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
    const made = newGym();
    if (made) return made;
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
// Victorian corner shop: shingled turret with a weathervane, a gable with a
// pointed window, chimney, captain's-hat sign, striped awning, gothic shop windows.
const PLUM = 0x9A6578, PLUM_ROOF = 0x7A4A5E, SAGE_TRIM = 0x5E9A7E, STONE = 0xF1DDB4;
// a warm, pointed (gothic) or round-topped window that glows at night
function archGlow(parent, w, h, x, y, z, opts) {
    const o = opts || {};
    const tex = canvasTex(128, 256, (c, W, H) => {
        const r = W / 2 - 10, top = o.round ? r + 10 : r * 1.25 + 10;
        const path = () => {
            c.beginPath(); c.moveTo(10, H - 8); c.lineTo(10, top);
            if (o.round) c.arc(W / 2, top, r, Math.PI, 0);
            else { c.quadraticCurveTo(10, 14, W / 2, 6); c.quadraticCurveTo(W - 10, 14, W - 10, top); }
            c.lineTo(W - 10, H - 8); c.closePath();
        };
        path();
        const grd = c.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#FFE9AE'); grd.addColorStop(1, '#F4C477');
        c.fillStyle = grd; c.fill();
        c.save(); c.clip();
        c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.moveTo(18, H * 0.8); c.lineTo(70, H * 0.2); c.lineTo(84, H * 0.2); c.lineTo(32, H * 0.8); c.fill();
        c.restore();
        c.strokeStyle = '#' + new THREE.Color(o.frame || SAGE_TRIM).getHexString(); c.lineWidth = 7;
        c.beginPath(); c.moveTo(W / 2, 10); c.lineTo(W / 2, H - 8); c.moveTo(10, H * 0.62); c.lineTo(W - 10, H * 0.62); c.stroke();
        path(); c.strokeStyle = '#' + new THREE.Color(o.stone || STONE).getHexString(); c.lineWidth = 16; c.stroke();
        path(); c.strokeStyle = OUT; c.lineWidth = 5; c.stroke();
    });
    const mat = noOutline(ttoon(tex, { transparent: true, alphaTest: 0.5, emissive: 0x000000, emissiveMap: tex }));
    glowMats.push({ mat, intensity: 0.85 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); parent.add(m);
    if (o.sill !== false) B(parent, STONE, w + 8, 6, 8, x, y - h / 2 - 2, z + 2).rotation.copy(m.rotation);
    return m;
}
// a cone roof covered in fish-scale shingles
function shingleCone(parent, r, h, x, y, z, color, seg) {
    const col = '#' + new THREE.Color(color).getHexString();
    const tex = canvasTex(128, 128, (c, W, H) => {
        c.fillStyle = col; c.fillRect(0, 0, W, H);
        c.strokeStyle = 'rgba(40,10,20,0.55)'; c.lineWidth = 4;
        for (let row = 0; row < 4; row++) for (let i = -1; i < 5; i++) {
            const cx = i * 32 + (row % 2 ? 16 : 0), cy = row * 32 + 8;
            c.beginPath(); c.arc(cx, cy, 16, 0, Math.PI); c.stroke();
        }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(seg || 8, 6);
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg || 8, 1), [ttoon(tex), toon(color)]);
    m.position.set(x, y + h / 2, z);
    m.rotation.y = Math.PI / (seg || 8);
    parent.add(m);
    return m;
}
function weathervane(parent, x, y, z) {
    const g = G(parent, x, y, z);
    const K = 0x3E5A5E;
    Rod(g, K, 2, [0, 0, 0], [0, 78, 0]);
    S(g, K, 5, 5, 5, 0, 0, 0);
    // N/E/S/W arms with little ball ends
    Rod(g, K, 1.4, [-22, 22, 0], [22, 22, 0]); Rod(g, K, 1.4, [0, 22, -22], [0, 22, 22]);
    for (const [px, pz] of [[-22, 0], [22, 0], [0, 22], [0, -22]]) S(g, K, 2.5, 2.5, 2.5, px, 22, pz);
    // the arrow
    Rod(g, K, 1.8, [-34, 46, 0], [34, 46, 0]);
    const head = Co(g, K, 6, 12, 38, 46, 0, 4); head.rotation.z = -Math.PI / 2;
    B(g, K, 14, 12, 2, -34, 46, 0);
    // the anchor on top
    const a = G(g, 0, 86, 0);
    Rod(a, K, 2, [0, -6, 0], [0, 18, 0]);
    Rod(a, K, 1.6, [-8, 10, 0], [8, 10, 0]);
    Tor(a, K, 3.5, 1.4, 0, 21, 0);
    const curve = Tor(a, K, 11, 1.8, 0, 2, 0, Math.PI); curve.rotation.z = Math.PI;
    return g;
}
export function buildUthoff() {
    const W = 380, H = 430, D = 210;
    const g = new THREE.Group();
    // main body, roof behind the front, chimney
    B(g, PLUM, W, H, D, 0, H / 2, -D / 2);
    const roof = B(g, PLUM_ROOF, W - 30, 12, 150, 20, H + 46, -62); roof.rotation.x = -0.72;
    B(g, 0x3E3440, W - 120, 4, 4, 20, H + 92, -118);
    for (let i = 0; i < 9; i++) {           // iron cresting along the ridge
        Rod(g, 0x3E3440, 1.2, [-90 + i * 26, H + 92, -118], [-90 + i * 26, H + 110, -118]);
        Co(g, 0x3E3440, 3, 7, -90 + i * 26, H + 113, -118, 6);
    }
    const ch = G(g, 128, H + 20, -70);
    B(ch, 0xB5574A, 40, 130, 40, 0, 50, 0);
    for (let i = 0; i < 6; i++) B(ch, 0x93463C, 14, 6, 3, -8 + (i % 2) * 14, 10 + i * 18, 21);
    B(ch, STONE, 48, 10, 48, 0, 118, 0);
    Cy(ch, 0xB5574A, 6, 7, 22, -9, 132, 0); Cy(ch, 0xB5574A, 6, 7, 22, 9, 132, 0);
    // stone quoins down the right corner
    for (let i = 0; i < 12; i++) B(g, STONE, i % 2 ? 22 : 32, 20, 10, W / 2 - (i % 2 ? 11 : 16), 196 + i * 21, 4);
    B(g, STONE, 26, H - 160, 6, W / 2 - 13, 160 + (H - 160) / 2, 1);
    // front gable with green bargeboards, a finial and a pointed window
    const gx = 75, gw = 200, gh = 150;
    gable(g, PLUM, gw, gh, 40, gx, H, 6);
    const sl = Math.atan2(gh, gw / 2), len = Math.hypot(gw / 2, gh);
    for (const s of [-1, 1]) {
        const b = B(g, SAGE_TRIM, len + 16, 9, 10, gx + s * gw / 4, H + gh / 2, 10); b.rotation.z = -s * sl;
    }
    Rod(g, SAGE_TRIM, 2, [gx, H + gh - 30, 10], [gx, H + gh + 26, 10]);
    Co(g, SAGE_TRIM, 5, 18, gx, H + gh + 30, 10, 6);
    archGlow(g, 50, 92, gx, H + 52, 8);
    for (const s of [-1, 1]) { B(g, SAGE_TRIM, 60, 8, 22, gx + s * 92, H - 4, 10); B(g, STONE, 8, 18, 12, gx + s * 76, H - 18, 12); B(g, STONE, 8, 18, 12, gx + s * 108, H - 18, 12); }
    // the turret: octagonal tower, two floors of pointed windows, shingled cone, weathervane
    const tx = -112, tz = 16, TR = 74, base = 186, top = H + 6;
    const tw = Cy(g, PLUM, TR, TR, top - base, tx, base + (top - base) / 2, tz, 8); tw.rotation.y = Math.PI / 8;
    const corbel = Cy(g, STONE, TR + 6, TR - 12, 26, tx, base - 2, tz, 8); corbel.rotation.y = Math.PI / 8;
    for (const yy of [306, top]) { const r = Cy(g, STONE, TR + 7, TR + 7, 12, tx, yy, tz, 8); r.rotation.y = Math.PI / 8; }
    const eave = Cy(g, SAGE_TRIM, TR + 14, TR + 14, 10, tx, top + 10, tz, 8); eave.rotation.y = Math.PI / 8;
    shingleCone(g, TR + 18, 200, tx, top + 14, tz, PLUM_ROOF);
    Co(g, SAGE_TRIM, 9, 18, tx, top + 220, tz, 8);
    weathervane(g, tx, top + 226, tz);
    const ap = TR * Math.cos(Math.PI / 8);
    for (const [fy, sy] of [[246, 300], [370, 424]]) {
        for (const a of [-Math.PI / 4, 0, Math.PI / 4]) {
            const wx = tx + Math.sin(a) * (ap + 1), wz = tz + Math.cos(a) * (ap + 1);
            const win = archGlow(g, a ? 30 : 38, 84, wx, fy, wz, { sill: false });
            win.rotation.y = a;
            if (!a) flowerBox(g, 48, wx, fy - 48, wz, 0xE98A7A);
        }
    }
    // the sign, with a captain's hat perched on top
    const sign = canvasTex(1024, 560, (c, w, h) => {
        frame(c, w, h, '#FBEFD2', '#C9524A', 26);
        c.strokeStyle = OUT; c.lineWidth = 6; c.strokeRect(36, 36, w - 72, h - 72);
        ['CAP UTHOFF’S', 'MAGIC AND', 'GAME DEPO'].forEach((l, i) => text(c, l, w / 2, 132 + i * 150, w - 140, 140, '800 {s}px Rubik', '#D2584D', OUT, 6));
    });
    panel(g, 236, 128, 12, 0xC9524A, sign, 72, 262, 8);
    const hat = G(g, 72, 326, 20);
    const crown = S(hat, 0xFFF8EA, 46, 20, 30, 0, 20, -2); crown.rotation.x = -0.15;
    Cy(hat, 0x2A2626, 34, 36, 14, 0, 6, 0);
    B(hat, 0xE3B458, 60, 3, 2, 0, 9, 30);
    const brim = S(hat, 0x2A2626, 30, 4, 16, 0, -2, 22); brim.rotation.x = 0.25;
    S(hat, 0xE3B458, 6, 6, 3, 0, 24, 30);
    // storefront: green fascia, striped awning, gothic shop windows and the door
    B(g, SAGE_TRIM, W - 10, 18, 14, 0, 182, 8);
    B(g, STONE, 36, 34, 40, tx + 40, 194, 18);
    scallopAwning(g, W - 40, 46, 172, 14, ['#8E4A63', '#F6E3AA'], null, 14, 0.5);
    // the BANE BOMBS and MAGIC TRICKS posters hang inside the shop windows
    const bomb = canvasTex(256, 384, (c, w, h) => {
        frame(c, w, h, '#F6E3AA', '#B5574A', 14);
        text(c, 'BANE', w / 2, 60, w - 40, 76, '{s}px "Lilita One"', '#2A1E1E');
        c.fillStyle = '#2A2626'; c.beginPath(); c.arc(w / 2 - 6, 220, 62, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.arc(w / 2 - 28, 196, 16, 0, Math.PI * 2); c.fill();
        c.strokeStyle = OUT; c.lineWidth = 8; c.beginPath(); c.moveTo(w / 2 + 22, 166); c.quadraticCurveTo(w / 2 + 40, 130, w / 2 + 20, 112); c.stroke();
        c.fillStyle = '#E99467'; c.beginPath();
        for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 8 : 20; c.lineTo(w / 2 + 20 + Math.cos(a) * r, 106 + Math.sin(a) * r); }
        c.fill();
        text(c, 'BOMBS', w / 2, 334, w - 40, 72, '{s}px "Lilita One"', '#2A1E1E');
    });
    const magic = canvasTex(256, 384, (c, w, h) => {
        frame(c, w, h, '#F6E3AA', '#B5574A', 14);
        text(c, 'MAGIC', w / 2, 58, w - 40, 74, '{s}px "Lilita One"', '#2A1E1E');
        c.fillStyle = '#2A2626'; c.fillRect(70, 110, 84, 70); c.fillRect(46, 176, 132, 16);
        c.fillStyle = '#C9524A'; c.fillRect(70, 160, 84, 12);
        c.strokeStyle = '#2A2626'; c.lineWidth = 8; c.beginPath(); c.moveTo(196, 170); c.lineTo(214, 104); c.stroke();
        c.lineWidth = 9; c.beginPath(); c.arc(84, 250, 22, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(116, 250, 22, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = '#6E8FC9'; c.beginPath(); c.arc(160, 244, 20, 0, Math.PI * 2); c.stroke();
        text(c, 'TRICKS', w / 2, 334, w - 40, 70, '{s}px "Lilita One"', '#2A1E1E');
    });
    const shop = (side) => shopWindow(256, 256, (c, w, h) => {
        // shelves of games and magic kit
        c.fillStyle = '#B57A54'; c.fillRect(20, 92, w - 40, 8); c.fillRect(20, 168, w - 40, 8);
        const box = (x, y, bw, bh, col) => { c.fillStyle = col; c.fillRect(x, y - bh, bw, bh); c.strokeStyle = OUT; c.lineWidth = 3; c.strokeRect(x, y - bh, bw, bh); };
        if (side < 0) {
            box(36, 92, 30, 42, '#C9524A'); box(72, 92, 36, 20, '#5E9A7E'); box(114, 92, 26, 34, '#E3B458');
            box(30, 168, 24, 28, '#C9524A'); box(60, 168, 24, 28, '#5E9A7E');
            for (const [x, r, col] of [[110, -0.2, '#FFF8EA'], [138, 0.15, '#FFF8EA']]) { c.save(); c.translate(x, 214); c.rotate(r); box(-14, 20, 28, 40, col); c.fillStyle = col === '#FFF8EA' ? '#C9524A' : '#fff'; c.font = '24px serif'; c.fillText('♥', -9, 8); c.restore(); }
            box(40, 236, 70, 24, '#4F7F70');
        } else {
            box(40, 92, 22, 22, '#FFF8EA'); c.fillStyle = OUT; c.fillRect(48, 78, 5, 5);
            box(80, 92, 26, 34, '#C9645A');
            c.fillStyle = '#B48AC9'; c.beginPath(); c.arc(140, 76, 14, 0, 7); c.fill(); c.fillRect(135, 50, 10, 16); c.strokeStyle = OUT; c.lineWidth = 3; c.stroke();
            box(160, 236, 54, 30, '#E3B458'); box(150, 206, 44, 50, '#7A3B3B');
            c.save(); c.translate(90, 214); c.rotate(-0.1); box(-16, 20, 32, 44, '#FFF8EA'); c.fillStyle = '#2A1E1E'; c.font = '28px serif'; c.fillText('♠', -9, 8); c.restore();
        }
        c.save(); c.translate(side < 0 ? 146 : 34, 96); c.rotate(side < 0 ? -0.04 : 0.04);
        c.drawImage((side < 0 ? bomb : magic).image, 0, 0, 76, 114); c.restore();
        // gothic tracery over the glass
        c.strokeStyle = '#5E9A7E'; c.lineWidth = 12;
        c.beginPath(); c.moveTo(4, 90); c.quadraticCurveTo(w * 0.25, 10, w / 2, 70); c.quadraticCurveTo(w * 0.75, 10, w - 4, 90); c.stroke();
        c.lineWidth = 8; c.beginPath(); c.moveTo(w / 2, 70); c.lineTo(w / 2, h); c.stroke();
    });
    for (const s of [-1, 1]) {
        B(g, SAGE_TRIM, 132, 136, 6, s * 104, 76, 2);
        panel(g, 120, 116, 2, SAGE_TRIM, shop(s), s * 104, 80, 5.5, 0.75);
        B(g, SAGE_TRIM, 132, 18, 12, s * 104, 9, 6);
        wallLamp(g, s * 178, 112, 0);
    }
    shopDoor(g, 54, 132, 0, 1, SAGE_TRIM, 0xF4D894);
    for (const s of [-1, 1]) B(g, STONE, 22, 30, 22, s * (W / 2 - 4), 15, 8);
    // hanging sign and the two street posters either side
    const hs = canvasTex(160, 220, (c, w, h) => {
        frame(c, w, h, '#F6E3AA', OUT, 10);
        text(c, 'MAGIC', w / 2, 52, w - 24, 46, 'bold {s}px "Patrick Hand"', OUT);
        text(c, '&', w / 2, 110, w - 24, 46, 'bold {s}px "Patrick Hand"', OUT);
        text(c, 'GAMES', w / 2, 170, w - 24, 46, 'bold {s}px "Patrick Hand"', OUT);
    });
    hangSign(g, -W / 2, 166, -1, hs, 40, 56);
    g.userData.width = W + 50;
    return addOutlines(g);
}

// ------------------------------------------------------------ KOPPIES + TRUCK + OZZY'S LOFT / HONEY B DINER
let boardImg = null;
export function preloadImages() {
    return new Promise((res) => {
        boardImg = new Image();
        boardImg.onload = () => res(); boardImg.onerror = () => res();
        boardImg.src = 'assets/uncag-billboard.webp';
    });
}
// a louvred vent
function vent(parent, w, h, x, y, z) {
    const tex = canvasTex(128, 96, (c, W, H) => {
        c.fillStyle = '#8A8E8C'; c.fillRect(0, 0, W, H);
        for (let i = 0; i < 6; i++) { c.fillStyle = '#4A4E4E'; c.fillRect(12, 12 + i * 13, W - 24, 6); c.fillStyle = '#B5B9B5'; c.fillRect(12, 18 + i * 13, W - 24, 3); }
        c.strokeStyle = OUT; c.lineWidth = 6; c.strokeRect(3, 3, W - 6, H - 6);
    });
    return panel(parent, w, h, 6, 0x6E7270, tex, x, y, z);
}
// grey pit bull face for the Koppies sign
function drawPittie(c, cx, cy, s) {
    c.save(); c.translate(cx, cy); c.scale(s, s);
    c.lineWidth = 5; c.strokeStyle = '#2A2222';
    const ear = (dir) => { c.fillStyle = '#4E5257'; c.beginPath(); c.moveTo(dir * 34, -40); c.quadraticCurveTo(dir * 78, -58, dir * 74, -16); c.quadraticCurveTo(dir * 58, -24, dir * 44, -14); c.closePath(); c.fill(); c.stroke(); };
    ear(-1); ear(1);
    c.fillStyle = '#6E7378'; c.beginPath(); c.ellipse(0, 0, 52, 50, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#F2EEE6'; c.beginPath(); c.moveTo(-14, 52); c.quadraticCurveTo(0, 66, 14, 52); c.lineTo(8, 38); c.lineTo(-8, 38); c.closePath(); c.fill();
    c.fillStyle = '#8A8F94'; c.beginPath(); c.ellipse(0, 22, 30, 22, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#2A2222'; c.beginPath(); c.ellipse(0, 12, 11, 8, 0, 0, Math.PI * 2); c.fill();
    c.lineWidth = 4; c.beginPath(); c.moveTo(0, 20); c.lineTo(0, 28); c.moveTo(-14, 30); c.quadraticCurveTo(0, 40, 14, 30); c.stroke();
    for (const d of [-1, 1]) { c.fillStyle = '#2A2222'; c.beginPath(); c.arc(d * 20, -10, 6, 0, Math.PI * 2); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(d * 20 + 2, -12, 2, 0, Math.PI * 2); c.fill(); }
    c.restore();
}
function buildKoppies() {
    const W = 330, D = 200, LE = 318, PX = 70, PY = 476, RE = 332;   // left eave, peak, right eave
    const g = new THREE.Group();
    const GREEN = 0x8DAA8A, CREAM_W = 0xEADBB6, RED = 0xA4513E;
    // front wall: siding below, corrugated green gable above, the odd rust streak
    const s = new THREE.Shape();
    s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, RE); s.lineTo(PX, PY); s.lineTo(-W / 2, LE); s.closePath();
    const wallTex = canvasTex(660, 960, (c, w, h) => {
        const X = (x) => (x + W / 2) / W * w, Y = (y) => h - y / PY * h;
        c.fillStyle = '#8DAA8A'; c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(40,60,40,0.35)'; c.lineWidth = 3;
        for (let x = 0; x < w; x += 14) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, Y(170)); c.stroke(); }
        c.fillStyle = '#EADBB6'; c.fillRect(X(-W / 2), Y(285), X(40) - X(-W / 2), Y(170) - Y(285));
        c.strokeStyle = 'rgba(120,90,60,0.35)';
        for (let y = 175; y < 285; y += 11) { c.beginPath(); c.moveTo(X(-W / 2), Y(y)); c.lineTo(X(40), Y(y)); c.stroke(); }
        c.fillStyle = 'rgba(160,80,50,0.25)';
        for (const [x, y, l] of [[-120, 300, 40], [10, 420, 50], [120, 290, 34], [-40, 260, 30]]) c.fillRect(X(x), Y(y), 6, l * h / PY);
        c.fillStyle = '#EADBB6'; c.fillRect(0, Y(170), w, h - Y(170));
    });
    wallTex.repeat.set(1 / W, 1 / PY); wallTex.offset.set(0.5, 0);
    const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: false }), [ttoon(wallTex), toon(GREEN)]);
    wall.position.z = -D; g.add(wall);
    // roof slabs and red bargeboards along both slopes
    for (const [x0, y0, x1, y1] of [[-W / 2 - 12, LE - 6, PX, PY], [PX, PY, W / 2 + 10, RE - 4]]) {
        const len = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
        const r = B(g, 0x7E8486, len + 6, 8, D + 10, (x0 + x1) / 2, (y0 + y1) / 2 + 6, -D / 2 + 4); r.rotation.z = ang;
        const b = B(g, RED, len + 6, 12, 8, (x0 + x1) / 2, (y0 + y1) / 2 + 2, 8); b.rotation.z = ang;
    }
    // red timber frame with bolts and corner braces
    for (const px of [-W / 2 + 10, W / 2 - 10]) {
        B(g, RED, 20, RE - 10, 12, px, (RE - 10) / 2, 6);
        for (let y = 30; y < 300; y += 60) { S(g, 0x3A2E2E, 2.5, 2.5, 2, px - 5, y, 13); S(g, 0x3A2E2E, 2.5, 2.5, 2, px + 5, y, 13); }
    }
    for (const by of [170, 285]) B(g, RED, W - 20, 14, 12, 0, by, 7);
    for (const sx of [-1, 1]) { const br = B(g, RED, 56, 9, 10, sx * (W / 2 - 40), 258, 8); br.rotation.z = sx * 0.6; }
    // upper gable window and the vents
    const uw = G(g, 50, 392, 4);
    B(uw, CREAM_W, 70, 66, 6, 0, 0, 0);
    glass(uw, 58, 54, 0, 0, 3, 0x6E9AA8, 0.4);
    B(uw, 0x6B4B3A, 58, 5, 3, 0, 0, 6); B(uw, 0x6B4B3A, 5, 54, 3, 0, 0, 6);
    vent(g, 64, 40, -100, 236, 3);
    vent(g, 36, 34, 118, 236, 3);
    vent(g, 34, 28, 110, 330, 3);
    // the big sign: pit bull, KOPPIES, games & crap
    const sign = canvasTex(320, 380, (c, w, h) => {
        frame(c, w, h, '#F8EBD0', '#7A4A3A', 18);
        drawPittie(c, w / 2, 104, 1.05);
        text(c, 'KOPPIES', w / 2, 226, w - 46, 66, 'bold {s}px Rubik', '#3A2222');
        text(c, 'games &', w / 2, 280, w - 40, 64, 'bold {s}px VT323', '#3A2222');
        text(c, 'crap', w / 2, 332, w - 40, 64, 'bold {s}px VT323', '#3A2222');
    });
    panel(g, 112, 134, 10, 0x7A4A3A, sign, -6, 252, 12);
    // roll-up garage window full of consoles and cartridges
    const garage = shopWindow(320, 300, (c, w, h) => {
        c.fillStyle = '#5E8A7E'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#B57A54'; for (const y of [96, 192, 286]) c.fillRect(0, y, w, 8);
        const item = (x, y, bw, bh, col) => { c.fillStyle = col; c.fillRect(x, y - bh, bw, bh); c.strokeStyle = OUT; c.lineWidth = 3; c.strokeRect(x, y - bh, bw, bh); };
        const cols = ['#C9524A', '#6E8FC9', '#E3B458', '#B5B9B5', '#7FB878'];
        for (let i = 0; i < 9; i++) item(14 + i * 34, 96, 22, 30 + (i % 3) * 8, cols[i % 5]);
        item(20, 192, 60, 24, '#D9D4CC'); item(100, 192, 46, 20, '#5A5A5A'); item(170, 192, 40, 16, '#D9D4CC'); item(236, 192, 56, 42, '#6E8FC9');
        item(22, 286, 50, 56, '#E3B458'); item(96, 286, 34, 50, '#B5B9B5'); item(150, 286, 64, 14, '#7FB878'); item(240, 286, 40, 52, '#C9524A');
        c.strokeStyle = '#6E7270'; c.lineWidth = 12;
        for (const x of [w / 3, 2 * w / 3]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
        for (const y of [h / 3, 2 * h / 3]) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    });
    B(g, 0x6E7270, 140, 150, 6, -84, 76, 2);
    panel(g, 128, 138, 2, 0x6E7270, garage, -84, 76, 5.5, 0.7);
    const drum = Cy(g, 0x9A9E9C, 12, 12, 146, -84, 158, 14); drum.rotation.z = Math.PI / 2;
    // door with the NO WOOKS poster, side window, striped awning
    const dg = G(g, 22, 0, 1);
    B(dg, 0x3F7D69, 54, 126, 6, 0, 63, 0);
    glass(dg, 40, 110, 0, 62, 3.5, 0x4F8A80, 0.3);
    B(dg, 0xC9A04A, 3, 18, 3, 16, 58, 8);
    const nw = canvasTex(160, 220, (c, w, h) => {
        c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#2A2222'; c.beginPath(); c.ellipse(w / 2, 86, 22, 28, 0, 0, Math.PI * 2); c.fill(); c.fillRect(w / 2 - 30, 104, 60, 40);
        c.strokeStyle = '#D2463C'; c.lineWidth = 12; c.beginPath(); c.arc(w / 2, 90, 56, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.moveTo(w / 2 - 40, 130); c.lineTo(w / 2 + 40, 50); c.stroke();
        text(c, 'NO', w / 2, 170, w - 20, 34, 'bold {s}px Rubik', '#2A2222');
        text(c, 'WOOKS', w / 2, 202, w - 20, 34, 'bold {s}px Rubik', '#2A2222');
        c.strokeStyle = '#999'; c.lineWidth = 3; c.strokeRect(2, 2, w - 4, h - 4);
    });
    panel(dg, 32, 44, 2, 0xFFFFFF, nw, 0, 74, 7);
    const sideWin = shopWindow(256, 220, (c, w, h) => {
        c.fillStyle = '#5E8A7E'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#B57A54'; c.fillRect(0, 92, w, 8); c.fillRect(0, 196, w, 8);
        const item = (x, y, bw, bh, col) => { c.fillStyle = col; c.fillRect(x, y - bh, bw, bh); c.strokeStyle = OUT; c.lineWidth = 3; c.strokeRect(x, y - bh, bw, bh); };
        item(20, 92, 30, 44, '#B5B9B5'); item(64, 92, 34, 30, '#D9D4CC'); item(120, 92, 36, 48, '#C9524A'); item(176, 92, 34, 40, '#7FB878');
        item(24, 196, 60, 34, '#B5B9B5'); item(100, 196, 60, 40, '#E3B458'); item(176, 196, 56, 48, '#6E8FC9');
        c.fillStyle = '#FFF8EA'; for (const [x, y] of [[96, 150], [150, 160]]) { c.fillRect(x, y, 16, 16); c.strokeRect(x, y, 16, 16); }
    });
    B(g, 0x3F7D69, 104, 104, 6, 104, 74, 2);
    panel(g, 94, 94, 2, 0x3F7D69, sideWin, 104, 74, 5.5, 0.7);
    B(g, 0xB5574A, 104, 22, 14, 104, 11, 5);
    scallopAwning(g, 176, 48, 156, 10, ['#C9524A', '#F6E3AA', '#3F8A78', '#F6E3AA'], null, 12, 0.45).position.x = 66;
    // hanging game-controller sign
    const pad = canvasTex(160, 140, (c, w, h) => {
        frame(c, w, h, '#F6E3AA', OUT, 10);
        c.fillStyle = '#DCD6CC'; c.strokeStyle = '#3A2222'; c.lineWidth = 5;
        c.beginPath(); c.ellipse(52, 74, 30, 26, 0, 0, Math.PI * 2); c.ellipse(108, 74, 30, 26, 0, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillRect(52, 50, 56, 48);
        c.fillStyle = '#3A2222'; c.fillRect(38, 70, 26, 8); c.fillRect(47, 61, 8, 26);
        c.beginPath(); c.arc(108, 66, 5, 0, 7); c.arc(120, 78, 5, 0, 7); c.fill();
    });
    hangSign(g, -W / 2, 166, -1, pad, 40, 36);
    // rooftop: rainbow flag, turbine vent, chimneys and a run of pipes
    const roofY = (x) => LE + (x + W / 2) / (PX + W / 2) * (PY - LE);
    makeFlag(g, 'rainbow', -100, roofY(-100) - 4, -40);
    const tv = G(g, -30, roofY(-30), -70);
    Cy(tv, 0x9A9E9C, 9, 9, 30, 0, 15, 0); S(tv, 0xB5B9B5, 20, 16, 20, 0, 36, 0);
    for (let i = 0; i < 5; i++) B(tv, 0x6E7270, 2, 18, 22, -10 + i * 5, 36, 0);
    const cx = G(g, -130, roofY(-130), -40);
    Cy(cx, 0x9A9E9C, 7, 7, 40, 0, 20, 0); Co(cx, 0x6E7270, 13, 10, 0, 44, 0, 8);
    const rc = G(g, 150, RE - 20, -60);
    B(rc, 0x9A9E9C, 64, 50, 50, 0, 25, 0);
    Cy(rc, 0x7E8486, 5, 5, 60, -14, 70, 0); Cy(rc, 0x7E8486, 6, 6, 80, 10, 80, 0);
    Rod(g, 0x9A9E9C, 5, [-W / 2 - 10, 60, 10], [-W / 2 - 10, 320, 10]);
    Rod(g, 0x9A9E9C, 5, [-W / 2 - 10, 320, 10], [-W / 2 + 30, 340, -20]);
    B(g, 0x9A9E9C, 14, 8, 14, -W / 2 - 10, 60, 10);
    // pots by the door and an A-frame GAME sign on the pavement
    buildPlantPot(g, -W / 2 - 4, 0, 24); buildPlantPot(g, -30, 0, 30);
    const af = G(g, 150, 0, 48);
    const aTex = canvasTex(160, 200, (c, w, h) => {
        frame(c, w, h, '#F6E3AA', OUT, 10);
        text(c, 'GAME', w / 2, 44, w - 24, 46, '{s}px "Lilita One"', OUT);
        c.fillStyle = '#6E8FC9'; c.fillRect(30, 80, 46, 36); c.fillStyle = '#E3B458'; c.fillRect(84, 96, 44, 30); c.fillStyle = '#C9524A'; c.fillRect(46, 130, 60, 34);
    });
    const fp = panel(af, 40, 52, 3, 0x7A4A3A, aTex, 0, 26, 4); fp.rotation.x = -0.2;
    const bp = B(af, 0x7A4A3A, 40, 52, 3, 0, 26, -6); bp.rotation.x = 0.2;
    g.userData.width = W + 30;
    return g;
}
function buildDinerBlock() {
    const W = 470, DH = 256, R = 76, DD = 170;
    const g = new THREE.Group();
    const CR = 0xF2DDB0, SAGE2 = 0x8DB09A, RED = 0xD2584D, SALMON = 0xD9735E;
    // the upper block behind, with chimney and vent
    B(g, SALMON, W - 120, 140, 120, 0, DH + 40, -110);
    for (const s of [-1, 1]) B(g, CR, 120, 16, 130, s * (W / 2 - 64), DH + 6, -100);
    const chm = G(g, -150, DH + 100, -100);
    B(chm, 0xC9645A, 40, 46, 30, 0, 0, 0); B(chm, CR, 48, 8, 36, 0, 26, 0);
    Cy(chm, 0xC9645A, 6, 6, 20, -8, 38, 0); Cy(chm, 0xC9645A, 6, 6, 26, 8, 42, 0);
    const vn = G(g, 150, DH + 100, -100);
    B(vn, 0x9A9E9C, 34, 34, 34, 0, 0, 0); Co(vn, 0x7E8486, 30, 20, 0, 28, 0, 4).rotation.y = Math.PI / 4;
    // OZZY'S LOFT sign on posts, the tilted coffee cup above it
    const oz = canvasTex(1024, 220, (c, w, h) => {
        frame(c, w, h, '#FBEFD2', '#5E9A7E', 22);
        c.strokeStyle = OUT; c.lineWidth = 6; c.strokeRect(30, 30, w - 60, h - 60);
        text(c, "OZZY'S LOFT", w / 2, h / 2 + 6, w - 120, 150, '{s}px "Lilita One"', '#D2584D', OUT, 10);
    });
    for (const s of [-1, 1]) B(g, 0x7E8486, 8, 60, 8, s * 110, DH + 160, -44);
    panel(g, 300, 66, 12, 0x5E9A7E, oz, 0, DH + 166, -36);
    const pole = Cy(g, 0x7E8486, 7, 7, 70, 0, DH + 230, -60);
    Rod(g, 0x7E8486, 2.5, [-60, DH + 199, -50], [0, DH + 250, -60]); Rod(g, 0x7E8486, 2.5, [60, DH + 199, -50], [0, DH + 250, -60]);
    const cup = G(g, 0, DH + 282, -60); cup.rotation.z = 0.4;
    Cy(cup, 0xEFDDBE, 38, 30, 64, 0, 0, 0, 18);
    Cy(cup, 0x6B3E2E, 33, 33, 3, 0, 31, 0, 18);
    const handle = Tor(cup, 0xEFDDBE, 18, 6, 40, 2, 0); handle.rotation.y = 0;
    const steam = G(g, -8, DH + 340, -60);
    for (let i = 0; i < 3; i++) {
        const st = G(steam, -22 + i * 22, 0, 0);
        st.userData.keep = true;        // it drifts
        const w1 = Tor(st, 0xE8E2DA, 8, 2.2, 0, 0, 0, Math.PI); w1.rotation.z = Math.PI / 2;
        const w2 = Tor(st, 0xE8E2DA, 8, 2.2, 0, 16, 0, Math.PI); w2.rotation.z = -Math.PI / 2;
        animated.push((t) => { st.position.y = Math.sin(t * 2 + i) * 4; });
    }
    // the diner: rounded streamline body
    const sh = new THREE.Shape();
    sh.moveTo(-W / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(W / 2, DH - R);
    sh.quadraticCurveTo(W / 2, DH, W / 2 - R, DH); sh.lineTo(-W / 2 + R, DH);
    sh.quadraticCurveTo(-W / 2, DH, -W / 2, DH - R); sh.closePath();
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: DD, bevelEnabled: true, bevelThickness: 6, bevelSize: 6, bevelSegments: 3 }), toon(CR));
    body.position.z = -DD + 22; g.add(body);   // front (with bevel) at z = 28
    // bands that follow the rounded corners
    const inset = (y) => y <= DH - R ? 0 : R - Math.sqrt(Math.max(0, R * R - (y - (DH - R)) ** 2));
    for (const [y, h, col] of [[186, 14, SAGE2], [202, 6, CR], [214, 10, RED], [230, 7, CR], [242, 8, RED]]) {
        const wv = W + 10 - 2 * inset(y + h / 2) * 1.05;
        B(g, col, wv, h, 8, 0, y, 34);
    }
    B(g, SAGE2, W + 14, 40, 14, 0, 20, 34);
    B(g, CR, W + 16, 8, 16, 0, 42, 35);
    // arched HONEY B DINER sign with its bee
    const hb = canvasTex(400, 220, (c, w, h) => {
        const path = () => { c.beginPath(); c.moveTo(12, h - 12); c.lineTo(12, 80); c.quadraticCurveTo(w / 2, -10, w - 12, 80); c.lineTo(w - 12, h - 12); c.closePath(); };
        path(); c.fillStyle = '#D2584D'; c.fill(); c.strokeStyle = OUT; c.lineWidth = 8; c.stroke();
        c.save(); c.translate(w / 2, h / 2); c.scale(0.9, 0.86); c.translate(-w / 2, -h / 2 + 8); path(); c.fillStyle = '#FBEFD2'; c.fill(); c.restore();
        text(c, 'HONEY B', w / 2, 96, w - 130, 54, 'bold {s}px Rubik', '#3A2222');
        text(c, 'DINER', w / 2, 158, w - 170, 58, 'bold {s}px Rubik', '#3A2222');
        c.strokeStyle = '#E3B458'; c.lineWidth = 5; for (const y of [146, 160, 174]) { c.beginPath(); c.moveTo(56, y); c.lineTo(96, y); c.stroke(); }
        const bx = 336, by = 150;
        c.fillStyle = 'rgba(200,225,240,0.9)'; c.beginPath(); c.ellipse(bx - 4, by - 26, 12, 16, -0.4, 0, 7); c.ellipse(bx + 12, by - 24, 12, 16, 0.4, 0, 7); c.fill();
        c.fillStyle = '#E3B458'; c.beginPath(); c.ellipse(bx, by, 22, 16, 0, 0, 7); c.fill(); c.strokeStyle = '#3A2222'; c.lineWidth = 3; c.stroke();
        c.fillStyle = '#3A2222'; c.fillRect(bx - 6, by - 15, 6, 30); c.fillRect(bx + 6, by - 13, 5, 26);
        c.beginPath(); c.arc(bx - 14, by - 3, 2.5, 0, 7); c.fill();
    });
    const hbm = noOutline(ttoon(hb, { transparent: true, alphaTest: 0.5 }));
    const hbp = new THREE.Mesh(new THREE.PlaneGeometry(170, 94), hbm);
    hbp.position.set(0, 214, 40); g.add(hbp);
    B(g, 0xB5574A, 150, 70, 6, 0, 206, 35);
    // striped awning over the windows
    scallopAwning(g, W - 50, 44, 178, 38, ['#D2584D', '#FBEFD2'], null, 18, 0.45);
    // windows: booths, pendant lamps, pie stand / coffee machine, the puzzle ribbon
    const dinerWin = (side) => shopWindow(320, 240, (c, w, h) => {
        c.fillStyle = '#F7D9A0'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#E8B878'; c.fillRect(0, 150, w, 12);
        for (const lx of [w * 0.3, w * 0.7]) { c.strokeStyle = '#3A2222'; c.lineWidth = 2; c.beginPath(); c.moveTo(lx, 0); c.lineTo(lx, 34); c.stroke(); c.fillStyle = '#C9645A'; c.beginPath(); c.moveTo(lx - 16, 46); c.lineTo(lx, 30); c.lineTo(lx + 16, 46); c.fill(); }
        c.fillStyle = '#B5574A'; c.fillRect(20, 150, 70, 70); c.fillRect(w - 90, 150, 70, 70);
        c.fillStyle = '#C9A27A'; c.fillRect(70, 166, w - 140, 10); c.fillRect(w / 2 - 4, 176, 8, 50);
        c.fillStyle = '#FFFFFF'; c.fillRect(w / 2 - 20, 150, 10, 16); c.fillRect(w / 2 + 6, 152, 8, 14);
        if (side < 0) {
            c.fillStyle = '#E8DCCB'; c.beginPath(); c.ellipse(110, 92, 30, 18, 0, Math.PI, 0); c.fill(); c.fillRect(106, 92, 8, 26);
            c.fillStyle = '#D9A066'; c.beginPath(); c.ellipse(160, 140, 26, 9, 0, 0, 7); c.fill();
            c.fillStyle = '#C9C2B6'; c.fillRect(20, 60, 44, 82);
        } else {
            c.fillStyle = '#9A9E9C'; c.fillRect(40, 78, 46, 60);
            // the puzzle-piece awareness ribbon
            c.save(); c.translate(220, 104); c.lineWidth = 16; c.lineCap = 'round';
            const cols = ['#D2463C', '#3D7CC9', '#E3B458', '#5E9A5E'];
            // one looped ribbon, drawn in four puzzle colours along its length
            const seg = [
                (p) => { p.moveTo(-26, 64); p.lineTo(6, 8); },
                (p) => { p.moveTo(6, 8); p.quadraticCurveTo(34, -36, 0, -46); },
                (p) => { p.moveTo(0, -46); p.quadraticCurveTo(-34, -36, -6, 8); },
                (p) => { p.moveTo(-6, 8); p.lineTo(26, 64); },
            ];
            seg.forEach((f, i) => { c.strokeStyle = cols[i]; c.beginPath(); f(c); c.stroke(); });
            c.restore();
        }
        // a pot plant in the corner window
        c.fillStyle = '#C9645A'; c.fillRect(side < 0 ? 6 : w - 34, 196, 28, 26);
        c.fillStyle = '#6E9A55'; c.beginPath(); c.ellipse(side < 0 ? 20 : w - 20, 186, 16, 20, 0, 0, 7); c.fill();
    });
    for (const s of [-1, 1]) {
        B(g, SAGE2, 168, 128, 6, s * 128, 106, 30);
        panel(g, 156, 116, 2, SAGE2, dinerWin(s), s * 128, 106, 33.5, 0.75);
        B(g, SAGE2, 40, 116, 6, s * (W / 2 - 10), 106, 26);
        glass(g, 30, 104, s * (W / 2 - 10), 106, 30, 0xF2C680, 0.6);
    }
    shopDoor(g, 60, 134, 0, 30, SAGE2, 0xF4D894);
    // hanging coffee sign and a red bench out front
    const cupSign = canvasTex(140, 140, (c, w, h) => {
        frame(c, w, h, '#FBEFD2', OUT, 10);
        c.fillStyle = '#FFF8EA'; c.strokeStyle = '#3A2222'; c.lineWidth = 5;
        c.beginPath(); c.moveTo(36, 56); c.lineTo(96, 56); c.lineTo(90, 104); c.lineTo(42, 104); c.closePath(); c.fill(); c.stroke();
        c.beginPath(); c.arc(100, 76, 12, -1.2, 1.2); c.stroke();
        c.beginPath(); c.ellipse(66, 110, 42, 6, 0, 0, 7); c.stroke();
        c.lineWidth = 3; for (const x of [56, 70, 84]) { c.beginPath(); c.moveTo(x, 46); c.quadraticCurveTo(x - 6, 36, x, 26); c.stroke(); }
    });
    const hs = hangSign(g, W / 2 + 4, 184, 1, cupSign, 36, 36); hs.position.z = 40;
    const bench = G(g, 130, 0, 70);
    for (const y of [26, 34]) B(bench, 0xC9524A, 120, 5, 10, 0, y, y === 26 ? 4 : -4);
    for (const y of [46, 56]) B(bench, 0xC9524A, 120, 6, 4, 0, y, -10);
    for (const s of [-1, 1]) { B(bench, 0x6B3A32, 5, 30, 5, s * 50, 14, 4); B(bench, 0x6B3A32, 5, 58, 5, s * 50, 29, -10); }
    g.userData.width = W + 30;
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
    const made = newChurch();
    if (made) return made;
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
    const made = newMegs();
    if (made) return made;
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
    // sidewalk seating on the left
    buildCafeSet(g, -250, 0, 40); buildCafeSet(g, -190, 0, 50);
    // artist signature
    const sig = canvasTex(256, 64, (c, w, h) => { text(c, 'UNCA G', w / 2, h / 2, w - 20, 44, '{s}px VT323', '#3A2222'); });
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(40, 10), noOutline(ttoon(sig, { transparent: true, alphaTest: 0.4 })));
    sp.rotation.x = -Math.PI / 2; sp.position.set(0, 1, 46); g.add(sp);
    g.userData.width = W + 40;
    return addOutlines(g);
}

// ------------------------------------------------------------ shared storefront pieces
const SALMON = 0xD9765F, SAGE = 0x86B096, AWN_TEAL = 0x5E9C96;
// striped awning sloping out from the wall, with a scalloped valance along the front
function scallopAwning(parent, w, depth, y, z, c1, c2, n, tilt) {
    const g = G(parent, 0, y, z);
    const a = tilt || 0.5;
    const cols = Array.isArray(c1) ? c1 : [c1, c2];
    const stripes = (c, W, H) => { for (let i = 0; i < n; i++) { c.fillStyle = cols[i % cols.length]; c.fillRect(i * W / n, 0, W / n + 1, H); } };
    const topTex = canvasTex(512, 64, stripes);
    const side = toon(new THREE.Color(cols[0]).getHex());
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, 4, depth), [side, side, ttoon(topTex), side, side, side]);
    top.rotation.x = a;
    top.position.set(0, -Math.sin(a) * depth / 2, Math.cos(a) * depth / 2);
    g.add(top);
    const fy = -Math.sin(a) * depth, fz = Math.cos(a) * depth;
    const vh = 26;
    const val = canvasTex(1024, 96, (c, W, H) => {
        const sw = W / n;
        for (let i = 0; i < n; i++) {
            c.fillStyle = cols[i % cols.length];
            c.beginPath(); c.moveTo(i * sw, 0); c.lineTo((i + 1) * sw, 0); c.lineTo((i + 1) * sw, H * 0.45);
            c.arc((i + 0.5) * sw, H * 0.45, sw / 2, 0, Math.PI); c.closePath(); c.fill();
            c.strokeStyle = OUT; c.lineWidth = 5; c.stroke();
        }
    });
    const vm = new THREE.Mesh(new THREE.PlaneGeometry(w, vh), noOutline(ttoon(val, { transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })));
    vm.position.set(0, fy - vh / 2 + 2, fz + 0.5);
    g.add(vm);
    return g;
}
// little wall lantern that lights up at night
function wallLamp(parent, x, y, z) {
    const g = G(parent, x, y, z);
    B(g, 0x3A2E2E, 4, 4, 14, 0, 10, 7);
    Cy(g, 0x3A2E2E, 3, 9, 8, 0, 8, 14);
    const bulb = new THREE.MeshToonMaterial({ color: 0xF7D48A, emissive: 0x000000 });
    glowMats.push({ mat: bulb, intensity: 1 });
    S(g, noOutline(bulb), 6, 7, 6, 0, -1, 14);
    return g;
}
// planter box with bushy greens and a few flowers
function flowerBox(parent, w, x, y, z, flower) {
    const g = G(parent, x, y, z);
    B(g, 0xC9645A, w, 12, 14, 0, 0, 7);
    for (let i = 0; i < Math.round(w / 12); i++) S(g, i % 2 ? 0x6E9A55 : 0x8DB06A, 9, 8, 7, -w / 2 + 6 + i * 12, 9, 7 + (i % 3) - 1);
    for (let i = 0; i < Math.round(w / 22); i++) S(g, flower || 0xF2A08A, 3.5, 3.5, 3.5, -w / 2 + 12 + i * 22, 14, 12);
    return g;
}
// a sign hanging from a curly bracket sticking out of the wall
function hangSign(parent, x, y, dir, tex, w, h) {
    const g = G(parent, x, y, 14);
    Rod(g, 0x3A2E2E, 2, [0, 0, 0], [dir * (w + 14), 0, 0]);
    Rod(g, 0x3A2E2E, 1.5, [0, -16, 0], [dir * (w * 0.6), 0, 0]);
    S(g, 0x3A2E2E, 3, 3, 3, dir * (w + 14), 0, 0);
    const px = dir * (w / 2 + 10);
    Rod(g, 0x3A2E2E, 0.8, [px - w * 0.3, 0, 0], [px - w * 0.3, -8, 0]);
    Rod(g, 0x3A2E2E, 0.8, [px + w * 0.3, 0, 0], [px + w * 0.3, -8, 0]);
    if (tex) panel(g, w, h, 4, BROWN, tex, px, -8 - h / 2, 0);
    g.userData.hangX = px;
    return g;
}
// triangular gable / pediment, base at y, front at z, going back by d
function gable(parent, color, w, h, d, x, y, z) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), toon(color));
    m.position.set(x, y, z - d);
    parent.add(m);
    return m;
}
// a few protruding bricks for texture
function brickBits(parent, color, spots) {
    for (const [x, y] of spots) { B(parent, color, 22, 8, 3, x, y, 1.5); B(parent, color, 10, 8, 3, x + 18, y + 10, 1.5); }
}
// canvas drawings for shop windows
function drawGuitar(c, x, y, s, kind, col) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.lineWidth = 3; c.strokeStyle = OUT;
    c.fillStyle = '#7A4A3A'; c.fillRect(-3, -92, 6, 70); c.strokeRect(-3, -92, 6, 70);
    c.fillStyle = '#5E3A30'; c.fillRect(-5, -108, 10, 18); c.strokeRect(-5, -108, 10, 18);
    c.fillStyle = col;
    c.beginPath();
    if (kind === 'acoustic') { c.ellipse(0, -16, 19, 18, 0, 0, 7); c.moveTo(27, 12); c.ellipse(0, 12, 27, 25, 0, 0, 7); }
    else { c.scale(1.3, 1.3); c.moveTo(-8, -26); c.quadraticCurveTo(-22, -24, -16, -6); c.quadraticCurveTo(-26, 14, -12, 26); c.quadraticCurveTo(0, 32, 14, 24); c.quadraticCurveTo(24, 8, 14, -4); c.quadraticCurveTo(22, -22, 14, -30); c.quadraticCurveTo(6, -22, 8, -26); c.closePath(); c.scale(1 / 1.3, 1 / 1.3); }
    c.fill(); c.stroke();
    if (kind === 'acoustic') { c.fillStyle = '#3A2222'; c.beginPath(); c.arc(0, -2, 6, 0, 7); c.fill(); c.fillRect(-7, 18, 14, 3); }
    else { c.fillStyle = '#F6E3AA'; c.fillRect(-7, -4, 14, 12); c.fillStyle = '#3A2222'; c.fillRect(-8, 14, 16, 3); }
    // stand
    c.strokeStyle = '#3A2222'; c.lineWidth = 3; c.beginPath(); c.moveTo(-14, 40); c.lineTo(0, 28); c.lineTo(14, 40); c.stroke();
    c.restore();
}
function shopWindow(cw, ch, draw) {
    return canvasTex(cw, ch, (c, w, h) => {
        const grd = c.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#FBE3A8'); grd.addColorStop(1, '#F2C680');
        c.fillStyle = grd; c.fillRect(0, 0, w, h);
        draw(c, w, h);
        c.fillStyle = 'rgba(255,255,255,0.28)';
        c.beginPath(); c.moveTo(w * 0.1, h); c.lineTo(w * 0.45, 0); c.lineTo(w * 0.55, 0); c.lineTo(w * 0.2, h); c.fill();
        c.strokeStyle = OUT; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
    });
}
function openSign(c, x, y) {
    c.strokeStyle = '#3A2222'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 14, y - 12); c.lineTo(x, y - 24); c.lineTo(x + 14, y - 12); c.stroke();
    c.fillStyle = '#FFF8EA'; c.fillRect(x - 26, y - 12, 52, 24); c.strokeStyle = OUT; c.lineWidth = 3; c.strokeRect(x - 26, y - 12, 52, 24);
    text(c, 'OPEN', x, y + 1, 44, 18, '{s}px VT323', '#3A2222');
}
function shopDoor(parent, w, h, x, z, frameCol, glassCol) {
    const tex = canvasTex(128, 256, (c, W, H) => {
        c.fillStyle = '#' + new THREE.Color(glassCol).getHexString(); c.fillRect(0, 0, W, H);
        c.fillStyle = 'rgba(255,255,255,0.3)'; c.beginPath(); c.moveTo(20, 120); c.lineTo(70, 40); c.lineTo(84, 40); c.lineTo(34, 120); c.fill();
        c.fillStyle = '#' + new THREE.Color(frameCol).getHexString(); c.fillRect(0, H * 0.62, W, 10);
        c.strokeStyle = '#' + new THREE.Color(frameCol).getHexString(); c.lineWidth = 14; c.strokeRect(7, 7, W - 14, H - 14);
        openSign(c, W / 2, 84);
        c.fillStyle = '#D9A840'; c.fillRect(W - 26, H * 0.5, 6, 30);
    });
    B(parent, frameCol, w + 10, h + 8, 6, x, (h + 8) / 2, z);
    return panel(parent, w, h, 2, frameCol, tex, x, h / 2, z + 3.5, 0.7);
}

// ------------------------------------------------------------ BIG JACK'S GUITARS
function buildGuitar3D(parent, x, y, z, rot) {
    const g = G(parent, x, y, z); g.rotation.z = rot || 0;
    S(g, 0xE9B868, 15, 15, 5, 0, -14, 0);
    S(g, 0xE9B868, 11, 11, 5, 0, 6, 0);
    Cy(g, 0x3A2222, 4, 4, 2, 0, -4, 5).rotation.x = Math.PI / 2;
    B(g, 0x8D5A48, 4, 34, 3, 0, 28, 2);
    B(g, 0x6E4A3A, 7, 10, 3, 0, 49, 2);
    return g;
}
export function buildBigJacks() {
    const W = 360, H = 400, D = 200;
    const g = new THREE.Group();
    const BRICK = 0xCC7460, DBRICK = 0xB45F4E, TRIM = 0xEFD9B2, GREEN = 0x7FAE8E;
    B(g, BRICK, W, H, D, 0, H / 2, -D / 2);
    brickBits(g, DBRICK, [[-150, 330], [-160, 220], [140, 270], [150, 170], [-150, 120], [146, 90], [-60, 370], [60, 362]]);
    // corner piers + cream plinths
    for (const s of [-1, 1]) {
        B(g, BRICK, 22, H, 8, s * (W / 2 - 11), H / 2, 4);
        B(g, TRIM, 30, 34, 12, s * (W / 2 - 11), 17, 4);
        B(g, TRIM, 30, 30, 12, s * (W / 2 - 11), 210, 4);
    }
    // cornice with brackets, then a parapet with an arched middle
    B(g, TRIM, W + 26, 12, D + 20, 0, H + 6, -D / 2 + 10);
    for (let i = -3; i <= 3; i++) if (Math.abs(i) > 1) B(g, TRIM, 12, 12, 8, i * 48, H - 8, 6);
    B(g, BRICK, W - 20, 36, 30, 0, H + 30, -16);
    B(g, TRIM, W - 10, 8, 36, 0, H + 50, -16);
    const arch = Cy(g, BRICK, 70, 70, 30, 0, H + 48, -16, 24); arch.rotation.x = Math.PI / 2;
    const archCap = Tor(g, TRIM, 72, 4, 0, H + 48, -1, Math.PI); archCap.position.z = -1;
    for (const s of [-1, 1]) { B(g, TRIM, 24, 46, 34, s * (W / 2 - 12), H + 34, -16); B(g, TRIM, 30, 6, 40, s * (W / 2 - 12), H + 58, -16); }
    // chimney and water tower
    B(g, BRICK, 40, 44, 30, -120, H + 70, -60); B(g, TRIM, 48, 8, 36, -120, H + 94, -60);
    Cy(g, 0x8D8A8A, 5, 5, 16, -128, H + 104, -60); Cy(g, 0x8D8A8A, 5, 5, 12, -112, H + 102, -60);
    waterTower(g, 130, H + 12, -80, 0.8);
    // upper windows with lintels, the right one with a flower box
    for (const s of [-1, 1]) {
        const wx = s * 130;
        B(g, GREEN, 54, 96, 6, wx, 298, 2);
        glass(g, 42, 40, wx, 318, 5, 0xF7D48A, 0.8);
        glass(g, 42, 40, wx, 274, 5, 0xF7D48A, 0.8);
        B(g, TRIM, 66, 10, 12, wx, 246, 5);
        B(g, TRIM, 64, 12, 8, wx, 354, 4); B(g, TRIM, 16, 16, 10, wx, 362, 5);
    }
    flowerBox(g, 64, 130, 236, 6);
    // the big sign
    const sign = canvasTex(640, 560, (c, w, h) => {
        frame(c, w, h, '#FBEBC8', '#7FAE8E', 28);
        c.strokeStyle = OUT; c.lineWidth = 6; c.strokeRect(30, 30, w - 60, h - 60);
        text(c, "BIG JACK'S", w / 2, 116, w - 110, 120, '{s}px "Lilita One"', '#D9765F', OUT, 10);
        text(c, 'GUITARS', w / 2, 456, w - 110, 120, '{s}px "Lilita One"', '#D9765F', OUT, 10);
        c.save(); c.translate(w / 2 - 64, 330); c.rotate(-0.7); drawGuitar(c, 0, 0, 1.75, 'acoustic', '#E9B868'); c.restore();
        c.save(); c.translate(w / 2 + 64, 330); c.rotate(0.7); drawGuitar(c, 0, 0, 1.75, 'electric', '#D9765F'); c.restore();
    });
    panel(g, 170, 150, 12, GREEN, sign, 0, 300, 8);
    // green fascia band over the shopfront
    B(g, GREEN, W - 44, 26, 10, 0, 206, 4);
    scallopAwning(g, W - 40, 56, 190, 6, '#5E9C96', '#F6E3AA', 15, 0.55);
    // storefront: two display windows full of guitars and a glass door
    B(g, GREEN, W - 60, 150, 6, 0, 75, 2);
    const win = (flip) => shopWindow(256, 256, (c, w, h) => {
        c.fillStyle = '#C99868'; c.fillRect(0, h - 40, w, 40);
        const ks = flip ? ['acoustic', 'electric'] : ['acoustic', 'electric'];
        drawGuitar(c, 72, 196, 1.3, ks[0], '#E9B868');
        drawGuitar(c, 166, 196, 1.3, ks[1], flip ? '#E08A72' : '#D9765F');
        if (!flip) { c.fillStyle = '#8D6A52'; c.fillRect(216, 150, 30, 70); }
    });
    panel(g, 108, 104, 4, GREEN, win(false), -100, 80, 5, 0.9);
    panel(g, 108, 104, 4, GREEN, win(true), 100, 80, 5, 0.9);
    for (const s of [-1, 1]) B(g, GREEN, 104, 20, 8, s * 100, 14, 6);
    // recessed entrance with angled side windows
    shopDoor(g, 50, 118, 0, 5, GREEN, 0xF7D48A);
    wallLamp(g, -164, 118, 4); wallLamp(g, 164, 118, 4);
    // hanging guitar sign on the left
    const hs = hangSign(g, -W / 2, 178, -1, null, 34, 0);
    buildGuitar3D(hs, hs.userData.hangX, -42, 0, 0.15);
    g.userData.width = W + 60;
    return addOutlines(g);
}

// ------------------------------------------------------------ LUNA'S BIRB SHOP
function birdhouse(parent, x, y, z, s, col) {
    const g = G(parent, x, y, z); g.scale.setScalar(s || 1);
    B(g, col || 0xE9B868, 16, 16, 14, 0, 0, 0);
    const r1 = B(g, 0xC9645A, 13, 3, 16, -5, 11, 0); r1.rotation.z = 0.7;
    const r2 = B(g, 0xC9645A, 13, 3, 16, 5, 11, 0); r2.rotation.z = -0.7;
    Cy(g, 0x3A2222, 3.5, 3.5, 2, 0, 1, 7).rotation.x = Math.PI / 2;
    return g;
}
export function buildLunasBirbShop() {
    const W = 300, H = 360, D = 190;
    const g = new THREE.Group();
    const CLAP = 0xA9C49A, CLAP_D = 0x93B086, TRIM = 0xF3E4C2, ROOF = 0x5E8F8A, WOOD = 0xC98E5E;
    B(g, CLAP, W, H, D, 0, H / 2, -D / 2);
    for (let y = 120; y < H; y += 22) B(g, CLAP_D, W - 30, 2.5, 2, 0, y, 1);
    for (const s of [-1, 1]) B(g, TRIM, 14, H - 110, 6, s * (W / 2 - 7), H / 2 + 55, 3);
    // gable wall, roof slabs, brackets and the cupola
    const GH = 150;
    gable(g, CLAP, W, GH, D, 0, H, 0);
    for (let y = H + 18; y < H + GH - 20; y += 22) { const t = 1 - (y - H) / GH; B(g, CLAP_D, W * t - 20, 2.5, 2, 0, y, 1); }
    const slope = Math.atan2(GH, W / 2), len = Math.hypot(GH, W / 2) + 30;
    for (const s of [-1, 1]) {
        const r = B(g, ROOF, len, 10, D + 30, s * (W / 4 + 4), H + GH / 2 + 6, -D / 2 + 6);
        r.rotation.z = -s * slope;
        const t = B(g, TRIM, len - 10, 8, 6, s * (W / 4), H + GH / 2 - 2, 5); t.rotation.z = -s * slope;
        const tr = B(g, 0xC9645A, len - 14, 5, 6, s * (W / 4 - 2), H + GH / 2 - 9, 6); tr.rotation.z = -s * slope;
        for (const k of [0.25, 0.65]) B(g, WOOD, 8, 22, 10, s * (W / 2) * (1 - k) * 0.95, H + GH * k - 8, 8);
        B(g, WOOD, 12, 30, 12, s * (W / 2 - 6), H - 4, 6);
    }
    const cup = G(g, 0, H + GH - 6, -D / 2 + 10);
    B(cup, CLAP, 46, 50, 46, 0, 25, 0);
    B(cup, TRIM, 54, 6, 54, 0, 52, 0);
    const pr = Co(cup, ROOF, 42, 34, 0, 72, 0, 4); pr.rotation.y = Math.PI / 4;
    B(cup, TRIM, 4, 44, 48, -18, 25, 0); B(cup, TRIM, 4, 44, 48, 18, 25, 0);
    // chimney
    B(g, 0xC9645A, 34, 70, 34, 100, H + 110, -80); B(g, 0xE0A890, 40, 8, 40, 100, H + 148, -80);
    // four windows with cream frames and flower boxes
    for (const [wx, wy] of [[-74, 300], [74, 300], [-74, 196], [74, 196]]) {
        B(g, TRIM, 56, 78, 6, wx, wy, 2);
        glass(g, 20, 30, wx - 11, wy + 16, 5, 0x5E8C7C, 0);
        glass(g, 20, 30, wx + 11, wy + 16, 5, 0x5E8C7C, 0);
        glass(g, 42, 30, wx, wy - 18, 5, 0x5E8C7C, 0);
        B(g, TRIM, 66, 10, 10, wx, wy + 44, 4);
        if (wy > 200) flowerBox(g, 64, wx, wy - 46, 4, 0xF2A08A);
    }
    flowerBox(g, 50, -96, 152, 4, 0xF2A08A); flowerBox(g, 50, 96, 152, 4, 0xF2A08A);
    // arched sign with the bird, over a cream name board
    const top = canvasTex(256, 200, (c, w, h) => {
        c.fillStyle = '#FBEBC8'; c.strokeStyle = '#B07A4E'; c.lineWidth = 14;
        c.beginPath(); c.moveTo(20, h); c.lineTo(20, 110); c.arc(w / 2, 110, w / 2 - 20, Math.PI, 0); c.lineTo(w - 20, h); c.fill(); c.stroke();
        // the bird
        c.lineWidth = 5; c.strokeStyle = OUT;
        c.fillStyle = '#7FA8B8'; c.beginPath(); c.ellipse(130, 120, 50, 40, -0.2, 0, 7); c.fill(); c.stroke();
        c.beginPath(); c.arc(160, 76, 28, 0, 7); c.fill(); c.stroke();
        c.fillStyle = '#5E8C9C'; c.beginPath(); c.ellipse(112, 118, 30, 18, 0.3, 0, 7); c.fill(); c.stroke();
        c.fillStyle = '#F4A040'; c.beginPath(); c.moveTo(184, 70); c.lineTo(206, 64); c.lineTo(186, 84); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(166, 70, 9, 0, 7); c.fill(); c.stroke();
        c.fillStyle = '#2A1E1E'; c.beginPath(); c.arc(168, 70, 4, 0, 7); c.fill();
        c.strokeStyle = '#7A4A3A'; c.lineWidth = 4; c.beginPath(); c.moveTo(120, 158); c.lineTo(114, 180); c.moveTo(142, 158); c.lineTo(146, 180); c.stroke();
    });
    const tp = new THREE.Mesh(new THREE.PlaneGeometry(84, 66), noOutline(ttoon(top, { transparent: true, alphaTest: 0.5 })));
    tp.position.set(0, 180, 12); g.add(tp);
    B(g, 0xB07A4E, 70, 50, 6, 0, 172, 8);
    const name = canvasTex(768, 128, (c, w, h) => { frame(c, w, h, '#FBEBC8', '#B07A4E', 14); text(c, "LUNA'S BIRB SHOP", w / 2, h / 2 + 4, w - 60, 84, '800 {s}px Rubik', '#4A2626'); });
    panel(g, 220, 36, 10, 0xB07A4E, name, 0, 134, 12);
    // porch: deck, posts with braces, striped tin roof
    const PZ = 64;
    B(g, WOOD, W + 50, 10, PZ + 20, 0, 5, PZ / 2 - 6);
    B(g, 0xA8744E, 70, 6, 16, 0, -1, PZ + 10);
    for (const px of [-W / 2 - 16, -70, 70, W / 2 + 16]) {
        B(g, WOOD, 10, 86, 10, px, 52, PZ);
        B(g, 0xA8744E, 14, 10, 14, px, 14, PZ);
        for (const s of [-1, 1]) if (Math.abs(px + s * 20) < W / 2 + 20) { const br = B(g, WOOD, 4, 26, 4, px + s * 9, 84, PZ); br.rotation.z = s * 0.8; }
    }
    B(g, WOOD, W + 46, 8, 8, 0, 96, PZ);
    const tin = canvasTex(512, 64, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#7FB0A8' : '#5E9C96'; c.fillRect(i * w / 16, 0, w / 16 + 1, h); } });
    const side = toon(ROOF);
    const pr2 = new THREE.Mesh(new THREE.BoxGeometry(W + 64, 5, PZ + 20), [side, side, ttoon(tin), side, side, side]);
    pr2.rotation.x = 0.3; pr2.position.set(0, 110, PZ / 2); g.add(pr2);
    // storefront behind the porch
    const winL = shopWindow(256, 256, (c, w, h) => {
        for (const [x, y] of [[60, 70], [70, 170]]) { c.fillStyle = '#E9B868'; c.strokeStyle = OUT; c.lineWidth = 4; c.fillRect(x - 22, y - 10, 44, 40); c.strokeRect(x - 22, y - 10, 44, 40); c.fillStyle = '#C9645A'; c.beginPath(); c.moveTo(x - 30, y - 6); c.lineTo(x, y - 34); c.lineTo(x + 30, y - 6); c.fill(); c.stroke(); c.fillStyle = '#3A2222'; c.beginPath(); c.arc(x, y + 8, 7, 0, 7); c.fill(); }
        c.strokeStyle = '#7A4A3A'; c.lineWidth = 7; c.beginPath(); c.moveTo(170, 230); c.lineTo(170, 120); c.lineTo(140, 90); c.moveTo(170, 150); c.lineTo(204, 116); c.stroke();
        c.fillStyle = '#E9B868'; c.fillRect(180, 200, 50, 8);
    });
    const winR = shopWindow(256, 256, (c, w, h) => {
        c.strokeStyle = '#3A2222'; c.lineWidth = 3;
        c.beginPath(); c.arc(170, 110, 44, Math.PI, 0); c.lineTo(214, 170); c.lineTo(126, 170); c.closePath(); c.stroke();
        for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(132 + i * 15, 76 + Math.abs(i - 2.5) * 6); c.lineTo(132 + i * 15, 170); c.stroke(); }
        c.fillStyle = '#E9B868'; c.fillRect(120, 170, 100, 8);
        for (const [x, col] of [[60, '#E9C878'], [130, '#E0B868']]) { c.fillStyle = col; c.strokeStyle = OUT; c.lineWidth = 4; c.fillRect(x - 28, 190, 56, 58); c.strokeRect(x - 28, 190, 56, 58); text(c, 'SEED', x, 210, 48, 22, '{s}px "Lilita One"', OUT); }
        c.strokeStyle = '#7A4A3A'; c.lineWidth = 3; c.beginPath(); c.moveTo(40, 0); c.lineTo(40, 90); c.stroke();
        ['#C9645A', '#F4D86A', '#7FA8B8', '#8DB06A'].forEach((cc, i) => { c.fillStyle = cc; c.fillRect(30, 20 + i * 18, 20, 12); });
    });
    B(g, 0xE8DCC0, W - 20, 104, 4, 0, 56, 1);
    panel(g, 96, 84, 4, TRIM, winL, -88, 58, 4, 0.9);
    panel(g, 96, 84, 4, TRIM, winR, 88, 58, 4, 0.9);
    shopDoor(g, 44, 92, 0, 4, 0x5E9C96, 0x6E9A9A);
    buildPlantPot(g, -130, 10, PZ - 10); buildPlantPot(g, 130, 10, PZ - 10);
    // hanging birdhouses and the BIRBS & SEED sign
    birdhouse(g, 136, 76, PZ, 0.9, 0xFFF8EA);
    const hs1 = hangSign(g, W / 2, 252, 1, null, 26, 0); birdhouse(hs1, hs1.userData.hangX, -24, 0, 0.9);
    const bs = canvasTex(160, 192, (c, w, h) => { frame(c, w, h, '#E9B868', OUT, 10); ['BIRBS', '&', 'SEED'].forEach((l, i) => text(c, l, w / 2, 42 + i * 56, w - 30, 48, '800 {s}px Rubik', '#4A2626')); });
    hangSign(g, W / 2, 196, 1, bs, 40, 48);
    g.userData.width = W + 120;
    return addOutlines(g);
}

// ------------------------------------------------------------ CHARLOTTE'S SPORTS EMPORIUM
function ballTex(kind) {
    return canvasTex(256, 128, (c, w, h) => {
        c.fillStyle = '#FBF0D8'; c.fillRect(0, 0, w, h);
        c.strokeStyle = kind === 'base' ? '#C9645A' : OUT; c.lineWidth = kind === 'base' ? 4 : 5;
        if (kind === 'base') {
            for (const off of [0, w / 2]) {
                c.beginPath(); for (let x = 0; x <= w / 2; x += 4) { const y = h / 2 + Math.sin(x / (w / 2) * Math.PI * 2) * h * 0.28; c.lineTo(off + x, y); } c.stroke();
                for (let x = 6; x < w / 2; x += 10) { const y = h / 2 + Math.sin(x / (w / 2) * Math.PI * 2) * h * 0.28; c.beginPath(); c.moveTo(off + x - 4, y - 5); c.lineTo(off + x + 4, y + 5); c.stroke(); }
            }
        } else {
            for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(0, h * (0.25 + i * 0.25)); c.bezierCurveTo(w * 0.3, h * (0.1 + i * 0.3), w * 0.7, h * (0.4 + i * 0.2), w, h * (0.25 + i * 0.25)); c.stroke(); }
            for (const x of [w * 0.25, w * 0.75]) { c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 30, h / 2, x, h); c.stroke(); }
        }
    });
}
export function buildCharlottesSports() {
    const W = 470, H = 300, D = 200;
    const g = new THREE.Group();
    const TEALW = 0x86B3AA, TEAL_D = 0x6E9C94, CREAMT = 0xF1DDB4, SAL = 0xD9765F;
    B(g, TEALW, W, H, D, 0, H / 2, -D / 2);
    // pilasters with panels
    for (const s of [-1, 1]) {
        B(g, CREAMT, 34, H, 10, s * (W / 2 - 17), H / 2, 4);
        B(g, TEALW, 18, 70, 4, s * (W / 2 - 17), 236, 9);
        B(g, TEALW, 18, 110, 4, s * (W / 2 - 17), 100, 9);
        B(g, CREAMT, 42, 34, 14, s * (W / 2 - 17), 17, 5);
    }
    // cornices with brackets on each wing
    const CW = 230;
    for (const s of [-1, 1]) {
        const ww = W / 2 - CW / 2 + 12, cx = s * (CW / 2 + ww / 2 - 6);
        B(g, CREAMT, ww, 14, 34, cx, H + 4, -6);
        B(g, SAL, ww - 4, 8, 30, cx, H - 7, -6);
        B(g, CREAMT, ww + 4, 8, 40, cx, H + 15, -8);
        for (let i = 0; i < 3; i++) B(g, CREAMT, 12, 22, 12, cx - 40 + i * 40, H - 20, 6);
    }
    // raised centre with a pediment
    const CH = 120;
    B(g, TEALW, CW, CH, 40, 0, H + CH / 2 - 20, -14);
    B(g, CREAMT, CW + 16, 10, 46, 0, H + CH - 20, -12);
    gable(g, CREAMT, CW + 30, 56, 40, 0, H + CH - 15, 8);
    gable(g, SAL, CW + 6, 44, 6, 0, H + CH - 11, 12);
    gable(g, TEALW, CW - 20, 32, 6, 0, H + CH - 7, 14);
    // roof vents and a skylight
    Cy(g, 0x8D8A8A, 7, 7, 26, -200, H + 30, -80); Co(g, 0x6E6A6A, 12, 10, -200, H + 48, -80);
    Cy(g, 0x8D8A8A, 6, 6, 16, -172, H + 24, -80);
    const sky = glass(g, 70, 30, 190, H + 26, -70, 0x8DB6C9); sky.rotation.x = -0.7;
    // emblem: crossed bats behind a volleyball and a baseball, in an arch
    const em = G(g, 0, H + 30, 14);
    Tor(em, SAL, 58, 5, 0, 0, 0, Math.PI);
    for (const s of [-1, 1]) {
        const bat = G(em, 0, 0, 0); bat.rotation.z = s * 0.8;
        Cy(bat, 0xE6B07A, 7, 3, 150, 0, 10, 0);
        S(bat, 0x3A2222, 5, 3, 5, 0, -66, 0);
    }
    S(em, ttoon(ballTex('volley')), 26, 26, 14, -16, 0, 12);
    S(em, ttoon(ballTex('base')), 20, 20, 12, 22, -4, 18);
    for (const [x, y] of [[-50, 40], [50, 40], [-56, -10], [56, -10], [0, -50]]) {
        const st = canvasTex(64, 64, (c, w, h) => { c.fillStyle = '#F6E3AA'; c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 12 : 28; c.lineTo(32 + Math.cos(a) * r, 34 + Math.sin(a) * r); } c.closePath(); c.fill(); c.stroke(); });
        Decal(em, st, 12, 12, x, y, 2);
    }
    // name band across the front
    B(g, SAL, W - 60, 6, 8, 0, 270, 4);
    const name = canvasTex(1536, 160, (c, w, h) => {
        c.fillStyle = '#86B3AA'; c.fillRect(0, 0, w, h);
        text(c, "CHARLOTTE'S SPORTS EMPORIUM", w / 2 + 6, h / 2 + 10, w - 80, 120, '800 {s}px Rubik', '#D9765F');
        text(c, "CHARLOTTE'S SPORTS EMPORIUM", w / 2, h / 2 + 4, w - 80, 120, '800 {s}px Rubik', '#FBEBC8', OUT, 8);
    });
    panel(g, W - 80, 44, 6, TEALW, name, 0, 232, 4);
    B(g, SAL, W - 60, 6, 8, 0, 204, 4);
    scallopAwning(g, W - 50, 52, 196, 6, '#5E9C96', '#F6E3AA', 21, 0.5);
    // storefront: two display windows each side of a double glass door
    B(g, CREAMT, W - 80, 150, 6, 0, 75, 2);
    const winL = shopWindow(384, 256, (c, w, h) => {
        c.fillStyle = '#B07A4E'; c.fillRect(20, 90, 140, 8); c.fillRect(20, 160, 140, 8);
        for (const [x, y, col] of [[44, 70, '#FBF0D8'], [96, 70, '#FBF0D8'], [44, 140, '#FBF0D8'], [96, 140, '#E08A5A']]) { c.fillStyle = col; c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 20, 0, 7); c.fill(); c.stroke(); }
        for (const x of [190, 214]) { c.fillStyle = '#E6B07A'; c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 3, 210); c.lineTo(x - 8, 50); c.lineTo(x + 8, 50); c.lineTo(x + 3, 210); c.closePath(); c.fill(); c.stroke(); }
        for (const x of [276, 336]) { c.fillStyle = '#B0703E'; c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.ellipse(x, 60, 26, 30, 0, 0, 7); c.fill(); c.stroke(); }
        c.fillStyle = '#C9645A'; c.fillRect(250, 180, 80, 44); c.strokeRect(250, 180, 80, 44);
        c.fillStyle = '#5E7A9A'; c.fillRect(260, 216, 90, 30); c.strokeRect(260, 216, 90, 30);
        c.fillStyle = '#C9645A'; c.fillRect(30, 190, 60, 16); c.fillStyle = '#5E7A9A'; c.fillRect(30, 206, 60, 16);
    });
    const winR = shopWindow(384, 256, (c, w, h) => {
        c.strokeStyle = '#7A4A3A'; c.lineWidth = 4; c.beginPath(); c.moveTo(20, 40); c.lineTo(170, 40); c.stroke();
        for (const [x, col] of [[60, '#FBF0D8'], [120, '#E08A72']]) { c.fillStyle = col; c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 20, 46); c.lineTo(x - 34, 70); c.lineTo(x - 24, 76); c.lineTo(x - 22, 120); c.lineTo(x + 22, 120); c.lineTo(x + 24, 76); c.lineTo(x + 34, 70); c.lineTo(x + 20, 46); c.closePath(); c.fill(); c.stroke(); }
        c.strokeStyle = '#3A2222'; c.lineWidth = 2;
        for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(220 + i * 16, 30); c.lineTo(224 + i * 15, 100); c.stroke(); }
        for (let j = 0; j <= 4; j++) { c.beginPath(); c.moveTo(220, 30 + j * 17); c.lineTo(350, 30 + j * 17); c.stroke(); }
        c.fillStyle = '#B07A4E'; c.fillRect(30, 200, 140, 8); c.fillRect(30, 160, 140, 6);
        for (let i = 0; i < 4; i++) { c.fillStyle = '#E4D86A'; c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.arc(48 + i * 34, 146, 13, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#E08A5A'; c.beginPath(); c.arc(48 + i * 34, 186, 13, 0, 7); c.fill(); c.stroke(); }
        c.fillStyle = '#C9645A'; c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.ellipse(250, 160, 22, 28, 0, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(250, 188); c.lineTo(250, 240); c.stroke();
        c.fillStyle = '#E9B868'; c.fillRect(300, 150, 56, 80); c.strokeRect(300, 150, 56, 80);
        ['#C9645A', '#5E9C96', '#F4D86A'].forEach((cc, i) => { for (let k = 0; k < 2; k++) { c.fillStyle = cc; c.beginPath(); c.arc(316 + k * 24, 170 + i * 22, 7, 0, 7); c.fill(); } });
    });
    panel(g, 150, 108, 4, CREAMT, winL, -132, 84, 5, 0.9);
    panel(g, 150, 108, 4, CREAMT, winR, 132, 84, 5, 0.9);
    for (const s of [-1, 1]) B(g, TEALW, 146, 22, 8, s * 132, 15, 6);
    shopDoor(g, 38, 118, -21, 5, CREAMT, 0x7FA8A0);
    shopDoor(g, 38, 118, 21, 5, CREAMT, 0x7FA8A0);
    B(g, CREAMT, 92, 14, 10, 0, 132, 6);
    wallLamp(g, -210, 140, 4); wallLamp(g, 210, 140, 4);
    // potted plant, a bin of bats, and the SPORTS pennant
    buildPlantPot(g, -76, 0, 30);
    const bin = G(g, 74, 0, 30);
    B(bin, 0xB07A4E, 22, 26, 16, 0, 13, 0);
    for (let i = 0; i < 4; i++) { const bt = Cy(bin, 0xE6B07A, 2.5, 1.5, 44, -6 + i * 4, 34, (i % 2) * 4 - 2); bt.rotation.z = -0.15 + i * 0.1; }
    const pen = canvasTex(160, 200, (c, w, h) => {
        c.fillStyle = '#D9765F'; c.strokeStyle = OUT; c.lineWidth = 8;
        c.beginPath(); c.moveTo(8, 8); c.lineTo(w - 8, 8); c.lineTo(w - 8, h - 50); c.lineTo(w / 2, h - 8); c.lineTo(8, h - 50); c.closePath(); c.fill(); c.stroke();
        c.save(); c.translate(w / 2, 90); c.rotate(-0.2); c.fillStyle = '#FBEBC8'; c.fillRect(-64, -22, 128, 44); text(c, 'SPORTS', 0, 2, 116, 38, '800 {s}px Rubik', '#4A2626'); c.restore();
    });
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(46, 58), noOutline(ttoon(pen, { transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })));
    const hs = hangSign(g, -W / 2, 236, -1, null, 46, 0);
    pm.position.set(hs.userData.hangX, -38, 0); hs.add(pm);
    g.userData.width = W + 80;
    return addOutlines(g);
}

// ------------------------------------------------------------ SUGAR & SASH (corner bakery cafe)
// arched window: glass with mullions, a brick arch over it and a cream sill
function archWindow(parent, x, y, z, w, h) {
    const tex = canvasTex(128, 224, (c, W, H) => {
        const r = W / 2 - 8;
        c.beginPath(); c.moveTo(8, H - 6); c.lineTo(8, r + 8); c.arc(W / 2, r + 8, r, Math.PI, 0); c.lineTo(W - 8, H - 6); c.closePath();
        c.fillStyle = '#6E9A9A'; c.fill();
        c.save(); c.clip();
        c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.moveTo(20, H); c.lineTo(80, 30); c.lineTo(96, 30); c.lineTo(36, H); c.fill();
        c.restore();
        c.beginPath(); c.moveTo(8, H - 6); c.lineTo(8, r + 8); c.arc(W / 2, r + 8, r, Math.PI, 0); c.lineTo(W - 8, H - 6); c.closePath();
        c.strokeStyle = '#8D4645'; c.lineWidth = 8; c.stroke();
        c.lineWidth = 6; c.beginPath(); c.moveTo(W / 2, 12); c.lineTo(W / 2, H - 6); c.moveTo(8, H * 0.55); c.lineTo(W - 8, H * 0.55); c.stroke();
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), noOutline(ttoon(tex, { transparent: true, alphaTest: 0.5 })));
    m.position.set(x, y, z + 1); parent.add(m);
    const arch = Tor(parent, 0xCC7A64, w / 2 + 3, 5, x, y + h / 2 - w / 2, z + 2, Math.PI);
    B(parent, 0xCC7A64, 10, 12, 6, x, y + h / 2 + 6, z + 3);
    B(parent, 0xF1DDB4, w + 12, 6, 10, x, y - h / 2 - 2, z + 3);
    return m;
}
function pastryWindow(side) {
    return shopWindow(320, 256, (c, w, h) => {
        // pendant lamps
        for (const lx of side ? [110, 230] : [180]) {
            c.strokeStyle = '#3A2222'; c.lineWidth = 2; c.beginPath(); c.moveTo(lx, 0); c.lineTo(lx, 34); c.stroke();
            c.fillStyle = '#5E5050'; c.beginPath(); c.moveTo(lx - 20, 50); c.quadraticCurveTo(lx, 24, lx + 20, 50); c.fill();
            c.fillStyle = '#FFF2B0'; c.beginPath(); c.arc(lx, 52, 6, 0, 7); c.fill();
        }
        c.lineWidth = 3; c.strokeStyle = OUT;
        if (!side) {
            // cake stand with cupcakes, and two cookie jars
            c.strokeStyle = '#8D6A52'; c.beginPath(); c.moveTo(70, 70); c.lineTo(70, 220); c.stroke();
            for (const [y, r] of [[110, 34], [160, 42], [210, 50]]) {
                c.fillStyle = '#F6E3AA'; c.fillRect(70 - r, y, r * 2, 6);
                for (let k = -r + 12; k < r - 6; k += 18) { c.fillStyle = '#C98A5E'; c.fillRect(70 + k - 7, y - 12, 14, 12); c.fillStyle = '#FBE4E0'; c.beginPath(); c.arc(70 + k, y - 13, 8, Math.PI, 0); c.fill(); c.fillStyle = '#D9465F'; c.beginPath(); c.arc(70 + k, y - 20, 2.5, 0, 7); c.fill(); }
            }
            for (const jx of [190, 266]) {
                c.fillStyle = 'rgba(220,235,235,0.75)'; c.strokeStyle = OUT; c.fillRect(jx - 32, 130, 64, 96); c.strokeRect(jx - 32, 130, 64, 96);
                c.fillStyle = '#B0B8B8'; c.fillRect(jx - 26, 116, 52, 14); c.strokeRect(jx - 26, 116, 52, 14);
                for (let i = 0; i < 9; i++) { c.fillStyle = '#C98A5E'; c.beginPath(); c.arc(jx - 18 + (i % 3) * 18, 150 + Math.floor(i / 3) * 26, 9, 0, 7); c.fill(); c.fillStyle = '#4A2626'; c.fillRect(jx - 20 + (i % 3) * 18, 148 + Math.floor(i / 3) * 26, 3, 3); }
            }
        } else {
            // shelves of bread, a cake dome and coffee cups
            c.fillStyle = '#B07A4E'; c.fillRect(20, 150, w - 40, 8); c.fillRect(20, 226, w - 40, 8);
            for (let i = 0; i < 5; i++) { c.fillStyle = '#D9A060'; c.strokeStyle = OUT; c.beginPath(); c.ellipse(46 + i * 56, 136, 24, 13, 0, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(36 + i * 56, 130); c.lineTo(44 + i * 56, 140); c.moveTo(48 + i * 56, 128); c.lineTo(56 + i * 56, 138); c.stroke(); }
            for (let i = 0; i < 4; i++) { c.fillStyle = i === 3 ? '#F4D0C0' : '#C98A5E'; c.beginPath(); c.ellipse(60 + i * 64, 212, 26, 14, 0, 0, 7); c.fill(); c.stroke(); }
            c.fillStyle = 'rgba(220,235,235,0.7)'; c.beginPath(); c.arc(120, 96, 26, Math.PI, 0); c.fill(); c.stroke();
            for (const cx of [210, 252]) { c.fillStyle = '#FFF8EA'; c.fillRect(cx - 12, 86, 24, 22); c.strokeRect(cx - 12, 86, 24, 22); }
        }
    });
}
export function buildSugarAndSash() {
    const CW = 150, SW = 128, ANG = 0.55, D = 170;
    const CREAMW = 0xF3E2C0, BRK = 0xD98A72, SAGE_T = 0x8DB29A, SAL = 0xD9765F, TRIM = 0xF1DDB4, WOOD = 0xB8705A, TILE = 0xC9705E;
    const GF = 150, UF = 160, TOP = GF + 20 + UF;   // ground floor, upper floor, cornice line
    const g = new THREE.Group();
    const tileTex = canvasTex(256, 128, (c, w, h) => {
        c.fillStyle = '#C9705E'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#8D4645'; c.lineWidth = 3;
        for (let r = 0; r < 5; r++) for (let k = -1; k < 9; k++) { c.beginPath(); c.arc(k * 32 + (r % 2) * 16 + 16, r * 26 + 14, 16, 0, Math.PI); c.stroke(); }
    });
    // three faces: the centre, and two wings angled back
    const faces = [
        { grp: G(g, 0, 0, 0), w: CW, kind: 'centre' },
        { grp: G(g, -CW / 2, 0, 0), w: SW, kind: 'left', ry: -ANG },
        { grp: G(g, CW / 2, 0, 0), w: SW, kind: 'right', ry: ANG },
    ];
    for (const f of faces) {
        const p = f.grp;
        if (f.ry) p.rotation.y = f.ry;
        const cx = f.kind === 'left' ? -f.w / 2 : f.kind === 'right' ? f.w / 2 : 0;
        const w = f.w;
        // body
        B(p, CREAMW, w + 2, TOP, D, cx, TOP / 2, -D / 2);
        // ground floor: wooden shopfront with sage pilasters
        B(p, WOOD, w - 4, GF, 6, cx, GF / 2, 2);
        B(p, SAGE_T, w + 4, 22, 10, cx, GF + 11, 4);
        B(p, TRIM, w + 6, 6, 12, cx, GF + 24, 4);
        // cornice: brick frieze, brackets, sage and cream trims
        B(p, BRK, w + 4, 26, 8, cx, TOP - 18, 3);
        B(p, TRIM, w + 14, 8, 20, cx, TOP - 2, 4);
        B(p, SAGE_T, w + 18, 6, 22, cx, TOP + 4, 4);
        for (const bx of [-w / 2 + 10, w / 2 - 10, ...(w > 140 ? [-24, 24] : [0])]) B(p, TRIM, 10, 22, 12, cx + bx, TOP - 16, 8);
        // mansard roof sloping back
        const side = toon(TILE);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 20, 8, 96), [side, side, ttoon(tileTex), side, side, side]);
        roof.rotation.x = 0.62; roof.position.set(cx, TOP + 30, -30); p.add(roof);
        // brick quoins at the corners
        brickBits(p, BRK, [[cx - w / 2 + 6, GF + 60], [cx + w / 2 - 26, GF + 110]]);
        if (f.kind === 'centre') {
            shopDoor(p, 52, 118, 0, 5, WOOD, 0x6E9A9A);
            glass(p, 70, 18, 0, 134, 6, 0x6E9A9A, 0.6);
            B(p, 0xC9A47A, 58, 2, 18, 0, 1, 22);   // doormat
            // oval sign with the coffee cup, cookie and ribbon
            const sign = canvasTex(400, 320, (c, W, H) => {
                c.fillStyle = '#F4C8B8'; c.strokeStyle = '#7FAE8E'; c.lineWidth = 16;
                c.beginPath(); c.ellipse(W / 2, 140, 170, 120, 0, 0, 7); c.fill(); c.stroke();
                c.strokeStyle = OUT; c.lineWidth = 4; c.beginPath(); c.ellipse(W / 2, 140, 180, 130, 0, 0, 7); c.stroke();
                // steam
                c.strokeStyle = '#FFF8EA'; c.lineWidth = 6; for (const sx of [180, 210]) { c.beginPath(); c.moveTo(sx, 90); c.bezierCurveTo(sx - 16, 70, sx + 16, 56, sx, 30); c.stroke(); }
                // saucer, cup, coffee, handle
                c.fillStyle = '#FFF8EA'; c.strokeStyle = OUT; c.lineWidth = 5;
                c.beginPath(); c.ellipse(195, 186, 80, 18, 0, 0, 7); c.fill(); c.stroke();
                c.beginPath(); c.moveTo(135, 110); c.lineTo(255, 110); c.quadraticCurveTo(250, 180, 195, 182); c.quadraticCurveTo(140, 180, 135, 110); c.fill(); c.stroke();
                c.beginPath(); c.arc(262, 136, 18, -1.4, 1.4); c.stroke();
                c.fillStyle = '#5E3A30'; c.beginPath(); c.ellipse(195, 112, 58, 10, 0, 0, 7); c.fill();
                // cookie
                c.fillStyle = '#D9604F'; c.beginPath(); c.arc(278, 186, 36, 0, 7); c.fill(); c.stroke();
                c.fillStyle = '#FBE4E0'; for (const [a, b] of [[266, 172], [290, 180], [272, 200], [294, 200], [282, 160]]) { c.beginPath(); c.arc(a, b, 5, 0, 7); c.fill(); }
                // ribbon banner
                c.fillStyle = '#FBEBC8'; c.strokeStyle = OUT; c.lineWidth = 5;
                c.beginPath(); c.moveTo(16, 214); c.lineTo(60, 230); c.lineTo(24, 262); c.lineTo(76, 262); c.closePath(); c.fill(); c.stroke();
                c.beginPath(); c.moveTo(W - 16, 214); c.lineTo(W - 60, 230); c.lineTo(W - 24, 262); c.lineTo(W - 76, 262); c.closePath(); c.fill(); c.stroke();
                c.beginPath(); c.moveTo(50, 210); c.quadraticCurveTo(W / 2, 280, W - 50, 210); c.lineTo(W - 56, 262); c.quadraticCurveTo(W / 2, 330, 56, 262); c.closePath(); c.fill(); c.stroke();
                c.save(); c.translate(W / 2, 262); text(c, 'SUGAR & SASH', 0, 0, 260, 46, '800 {s}px Rubik', '#4A2626'); c.restore();
            });
            const sm = new THREE.Mesh(new THREE.PlaneGeometry(132, 106), noOutline(ttoon(sign, { transparent: true, alphaTest: 0.5 })));
            sm.position.set(0, GF + 26 + UF / 2, 4); p.add(sm);
            // dormer with the arched window, scrolls and a finial
            const dm = G(p, 0, TOP, -6);
            B(dm, CREAMW, 110, 80, 50, 0, 40, -20);
            const top = Cy(dm, CREAMW, 55, 55, 50, 0, 80, -20, 24); top.rotation.x = Math.PI / 2;
            Tor(dm, SAL, 58, 6, 0, 80, 6, Math.PI);
            Tor(dm, TRIM, 64, 4, 0, 80, 4, Math.PI);
            for (const s of [-1, 1]) { const sc = Tor(dm, TRIM, 10, 3, s * 62, 14, 8, Math.PI * 1.5); sc.rotation.z = s > 0 ? Math.PI : -Math.PI / 2; B(dm, TRIM, 12, 70, 10, s * 58, 44, 6); }
            archWindow(dm, 0, 60, 6, 40, 66);
            Cy(dm, TRIM, 6, 8, 14, 0, 142, -20); S(dm, SAL, 9, 9, 9, 0, 154, -20); Co(dm, SAL, 5, 16, 0, 168, -20);
        } else {
            // display window with pastries, glowing at night
            panel(p, w - 20, 104, 4, WOOD, pastryWindow(f.kind === 'right'), cx, 84, 6, 0.9);
            B(p, WOOD, w - 10, 24, 10, cx, 16, 6);
            for (const k of [-0.25, 0.25]) B(p, WOOD, w * 0.3, 14, 4, cx + k * w, 16, 11.5);
            // upper floor: two arched windows with flower boxes
            for (const k of [-0.25, 0.25]) {
                archWindow(p, cx + k * w, GF + 106, 3, 36, 76);
                flowerBox(p, 46, cx + k * w, GF + 58, 5, 0xF2A08A);
            }
            // awning brace
            Rod(p, 0x3A2E2E, 1.5, [cx + (f.kind === 'left' ? -w / 2 + 8 : w / 2 - 8), GF - 30, 4], [cx + (f.kind === 'left' ? -w / 2 + 8 : w / 2 - 8), GF - 6, 30]);
        }
        scallopAwning(p, w + 4, 50, GF + 2, 8, ['#D9765F', '#FBEBC8', '#8DB29A', '#FBEBC8'], null, f.kind === 'centre' ? 12 : 10, 0.5).position.x = cx;
        f.cx = cx;
    }
    // chimney on the left roof
    B(g, BRK, 40, 76, 36, -150, TOP + 50, -90); B(g, TRIM, 48, 10, 44, -150, TOP + 90, -90);
    Cy(g, 0x8D8A8A, 6, 6, 18, -160, TOP + 102, -90); Cy(g, 0x8D8A8A, 6, 6, 14, -140, TOP + 100, -90);
    // hanging oval sign off the right wing
    const right = faces[2].grp;
    const hs = canvasTex(160, 224, (c, w, h) => {
        c.fillStyle = '#FBEBC8'; c.strokeStyle = '#B07A4E'; c.lineWidth = 12;
        c.beginPath(); c.moveTo(20, 40); c.quadraticCurveTo(w / 2, -6, w - 20, 40); c.lineTo(w - 20, h - 40); c.quadraticCurveTo(w / 2, h + 6, 20, h - 40); c.closePath(); c.fill(); c.stroke();
        ['SUGAR', '&', 'SASH'].forEach((l, i) => text(c, l, w / 2, 62 + i * 42, w - 50, 38, '800 {s}px Rubik', '#4A2626'));
        c.fillStyle = '#FFF8EA'; c.strokeStyle = OUT; c.lineWidth = 3; c.fillRect(64, 176, 28, 18); c.strokeRect(64, 176, 28, 18); c.beginPath(); c.arc(94, 184, 6, -1.4, 1.4); c.stroke();
    });
    const hsg = hangSign(right, SW, GF + 120, 1, null, 40, 0);
    const hm = new THREE.Mesh(new THREE.PlaneGeometry(40, 56), noOutline(ttoon(hs, { transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })));
    hm.position.set(hsg.userData.hangX, -36, 0); hsg.add(hm);
    // sidewalk: cafe table, chalkboard A-frame, flower pot
    buildCafeSet(g, -190, 0, 50);
    const ab = G(g, -100, 0, 50); ab.rotation.y = 0.3;
    const chalk = canvasTex(128, 160, (c, w, h) => {
        c.fillStyle = '#2E3A36'; c.fillRect(0, 0, w, h); c.strokeStyle = '#B07A4E'; c.lineWidth = 12; c.strokeRect(6, 6, w - 12, h - 12);
        text(c, 'BAKERY', w / 2, 42, w - 30, 26, 'bold {s}px "Patrick Hand"', '#F6F0E0');
        text(c, '•', w / 2, 66, 40, 20, '{s}px "Patrick Hand"', '#F6F0E0');
        text(c, 'CAFE', w / 2, 90, w - 30, 26, 'bold {s}px "Patrick Hand"', '#F6F0E0');
        c.strokeStyle = '#F6F0E0'; c.lineWidth = 2; c.beginPath(); c.moveTo(30, 118); c.lineTo(70, 118); c.moveTo(30, 130); c.lineTo(60, 130); c.stroke();
    });
    const board = panel(ab, 30, 40, 3, 0xB07A4E, chalk, 0, 24, 4); board.rotation.x = -0.18;
    const back = B(ab, 0xB07A4E, 30, 40, 3, 0, 24, -6); back.rotation.x = 0.18;
    const fp = G(g, 150, 0, 40);
    Cy(fp, 0xC9645A, 12, 9, 18, 0, 9, 0);
    S(fp, 0x6E9A55, 16, 13, 14, 0, 26, 0);
    for (let i = 0; i < 5; i++) S(fp, 0xF2A08A, 3.5, 3.5, 3.5, Math.cos(i * 1.3) * 10, 30 + (i % 2) * 4, Math.sin(i * 1.3) * 8 + 6);
    g.userData.width = 420;
    return addOutlines(g);
}

// ------------------------------------------------------------ OLDE WILLOW ANTIQUES
// A dusty bottle-green antique shop. In its window hangs the portrait of Lady
// Alison Fair Paw - an English springer spaniel - which glows after dark.
export function portraitTex() {
    return canvasTex(256, 320, (c, W, H) => {
        const bg = c.createRadialGradient(W / 2, H * 0.45, 20, W / 2, H / 2, W * 0.8);
        bg.addColorStop(0, '#4C6B58'); bg.addColorStop(1, '#1E2E26');
        c.fillStyle = bg; c.fillRect(0, 0, W, H);
        const K = '#2A262C', Wt = '#F4F0E8';
        // shoulders and the white bib
        c.fillStyle = K; c.beginPath(); c.ellipse(W / 2, H + 10, 120, 90, 0, 0, 7); c.fill();
        c.fillStyle = Wt; c.beginPath(); c.ellipse(W / 2, H + 20, 62, 80, 0, 0, 7); c.fill();
        // pearls
        for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.15 + 0.7 * i / 10); c.fillStyle = '#FFF6EE'; c.strokeStyle = '#B8A890'; c.lineWidth = 1.5; c.beginPath(); c.arc(W / 2 + Math.cos(a) * 64, 246 + Math.sin(a) * 26, 6, 0, 7); c.fill(); c.stroke(); }
        // long feathered ears
        for (const s of [-1, 1]) {
            c.fillStyle = K; c.beginPath();
            c.moveTo(W / 2 + s * 40, 100);
            c.bezierCurveTo(W / 2 + s * 100, 110, W / 2 + s * 104, 200, W / 2 + s * 86, 262);
            for (let k = 0; k < 4; k++) c.quadraticCurveTo(W / 2 + s * (78 - k * 8), 274 - (k % 2) * 6, W / 2 + s * (70 - k * 8), 262);
            c.bezierCurveTo(W / 2 + s * 50, 220, W / 2 + s * 40, 160, W / 2 + s * 30, 120);
            c.fill();
        }
        // head, the white blaze and muzzle, freckles
        c.fillStyle = K; c.beginPath(); c.ellipse(W / 2, 140, 58, 64, 0, 0, 7); c.fill();
        c.fillStyle = Wt; c.beginPath(); c.moveTo(W / 2 - 6, 80); c.lineTo(W / 2 + 6, 80); c.lineTo(W / 2 + 18, 160); c.lineTo(W / 2 - 18, 160); c.fill();
        c.beginPath(); c.ellipse(W / 2, 182, 40, 32, 0, 0, 7); c.fill();
        c.fillStyle = K; for (const [fx, fy] of [[-24, 186], [-16, 196], [-28, 198], [20, 188], [28, 196], [14, 200], [-8, 206], [8, 208]]) { c.beginPath(); c.arc(W / 2 + fx, fy, 2.6, 0, 7); c.fill(); }
        c.fillStyle = '#161418'; c.beginPath(); c.ellipse(W / 2, 170, 15, 11, 0, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.ellipse(W / 2 - 5, 166, 5, 3, 0, 0, 7); c.fill();
        for (const s of [-1, 1]) {
            c.fillStyle = '#4A2A1A'; c.beginPath(); c.ellipse(W / 2 + s * 26, 136, 9, 10, 0, 0, 7); c.fill();
            c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(W / 2 + s * 26 - 3, 132, 3, 0, 7); c.fill();
        }
        // a dusty varnish
        c.fillStyle = 'rgba(255,230,170,0.08)'; c.fillRect(0, 0, W, H);
    });
}
// the framed portrait: origin at the centre of the canvas; glows at night
export function buildPortrait(glow) {
    const g = new THREE.Group();
    const GOLD = 0xD9B25A, GOLD2 = 0xB8903E;
    const tex = portraitTex();
    const mat = noOutline(new THREE.MeshToonMaterial({ map: tex, emissive: 0x000000, emissiveMap: tex }));
    if (glow) glowMats.push({ mat, intensity: 0.85 });
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(64, 80), mat);
    pic.position.z = 2;
    g.add(pic);
    B(g, GOLD, 80, 8, 6, 0, 44, 1); B(g, GOLD, 80, 8, 6, 0, -44, 1);
    B(g, GOLD, 8, 96, 6, -40, 0, 1); B(g, GOLD, 8, 96, 6, 40, 0, 1);
    for (const [x, y] of [[-40, 44], [40, 44], [-40, -44], [40, -44]]) S(g, GOLD2, 6, 6, 4, x, y, 3);
    S(g, GOLD2, 10, 6, 4, 0, 50, 3);
    const plq = canvasTex(256, 48, (c, w, h) => { frame(c, w, h, '#D9B25A', '#8A6A2E', 6); text(c, 'LADY ALISON FAIR PAW', w / 2, h / 2 + 2, w - 24, 26, 'bold {s}px Georgia', '#3A2A1A'); });
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(52, 10), noOutline(ttoon(plq)));
    pm.position.set(0, -54, 3); g.add(pm);
    return g;
}
export function buildAntiqueShop() {
    const W = 300, GF = 170, UF = 150, D = 180;
    const GREEN = 0x2F5A4A, GREEN2 = 0x24483B, GOLD = 0xD9B25A, CREAM_W = 0xE2D3B4, BRK = 0xA8604E;
    const g = new THREE.Group();
    // brick body and a cream upper storey
    B(g, BRK, W, GF + UF + 20, D, 0, (GF + UF + 20) / 2, -D / 2);
    B(g, CREAM_W, W - 6, UF, 6, 0, GF + 20 + UF / 2, 2);
    roofCornice(g, W - 8, D, GF + UF + 20, GREEN2);
    // bottle-green shopfront with gold trim, built round the display window
    const winW = 172, winH = 104, wx0 = -40, wy0 = 72, FZ = 8;
    const wl = wx0 - winW / 2, wr = wx0 + winW / 2, wb = wy0 - winH / 2, wt = wy0 + winH / 2, dl = 98 - 27, dr = 98 + 27;
    B(g, GREEN, W - 10, wb, 8, 0, wb / 2, FZ);
    B(g, GREEN, W - 10, GF - wt, 8, 0, (wt + GF) / 2, FZ);
    B(g, GREEN, wl + (W / 2 - 5), winH, 8, (-(W / 2 - 5) + wl) / 2, wy0, FZ);
    B(g, GREEN, dl - wr, winH, 8, (wr + dl) / 2, wy0, FZ);
    B(g, GREEN, (W / 2 - 5) - dr, winH, 8, (dr + W / 2 - 5) / 2, wy0, FZ);
    B(g, GOLD, W - 6, 6, 12, 0, GF + 2, 10);
    for (const px of [-W / 2 + 12, W / 2 - 12]) { B(g, GREEN2, 16, GF, 12, px, GF / 2, 10); B(g, GOLD, 20, 8, 14, px, GF - 8, 11); }
    // fascia sign
    const sign = canvasTex(512, 96, (c, w, h) => {
        c.fillStyle = '#24483B'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#D9B25A'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
        text(c, 'OLDE WILLOW ANTIQUES', w / 2, h / 2 + 3, w - 50, 54, 'bold {s}px Georgia', '#F0D48A', '#3A2A1A', 4);
    });
    panel(g, W - 20, 42, 8, GREEN2, sign, 0, GF - 26, 14);
    // the display window: a dim, cluttered room behind glass
    const room = canvasTex(256, 160, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3A3028'); gr.addColorStop(1, '#1E1814');
        c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(255,220,150,0.12)'; for (let i = 0; i < 5; i++) c.fillRect(i * 52 + 8, 10, 30, h - 20);
    });
    panel(g, winW, winH, 2, GREEN2, room, wx0, wy0, 1, 0.35);
    B(g, GOLD, winW + 12, 6, 10, wx0, wy0 + winH / 2 + 3, 12); B(g, GOLD, winW + 12, 6, 10, wx0, wy0 - winH / 2 - 3, 12);
    B(g, GREEN2, 6, winH, 10, wx0 - winW / 2 - 3, wy0, 12); B(g, GREEN2, 6, winH, 10, wx0 + winW / 2 + 3, wy0, 12);
    B(g, 0x6B4B3A, winW, 8, 8, wx0, wy0 - winH / 2 + 4, 6);          // display shelf
    const pt = buildPortrait(true); pt.scale.setScalar(0.92); pt.position.set(wx0 + 6, wy0 + 8, 3); g.add(pt);
    g.userData.portrait = pt;
    // a faint ghostly halo round the painting, only after dark
    // (black + additive by day = invisible; the night glow lights up its blue map)
    const haloTex = canvasTex(128, 128, (c, w, h) => {
        const gr = c.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
        gr.addColorStop(0, 'rgba(160,215,255,0.9)'); gr.addColorStop(1, 'rgba(160,215,255,0)');
        c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    });
    const haloMat = noOutline(new THREE.MeshToonMaterial({ color: 0x000000, emissive: 0x000000, emissiveMap: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    glowMats.push({ mat: haloMat, intensity: 0.7 });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(150, 170), haloMat);
    halo.position.set(wx0 + 6, wy0 + 8, 2); g.add(halo);
    // gramophone and grandfather clock in the window
    const gram = G(g, wx0 - 62, wy0 - winH / 2 + 8, 4);
    B(gram, 0x6B4B3A, 22, 12, 18, 0, 6, 0); const horn = Co(gram, GOLD, 14, 30, 6, 26, 0, 16); horn.rotation.z = -0.9;
    const clk = G(g, wx0 + 66, wy0 - winH / 2 + 8, 4);
    B(clk, 0x5A3A2A, 20, 84, 14, 0, 42, 0); const face = Cy(clk, 0xF2E6C8, 8, 8, 3, 0, 70, 8, 16); face.rotation.x = Math.PI / 2;
    // glass over the window
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), noOutline(new THREE.MeshBasicMaterial({ color: 0xBFD8D0, transparent: true, opacity: 0.12, depthWrite: false })));
    gl.position.set(wx0, wy0, 11); g.add(gl);
    // the door, with a little bell
    shopDoor(g, 54, 124, 98, 9, GREEN2, 0x6E8A80);
    S(g, GOLD, 4, 5, 4, 98, 136, 14);
    // upper floor: two tall sash windows with flower boxes
    for (const k of [-0.25, 0.25]) {
        glass(g, 56, 86, k * W, GF + 20 + UF / 2 + 6, 4, 0x6E8A80, 0.4);
        B(g, CREAM_W, 66, 6, 10, k * W, GF + 20 + UF / 2 + 52, 6);
        flowerBox(g, 64, k * W, GF + 20 + UF / 2 - 40, 5, 0xC9A0E0);
    }
    // a hanging sign: EST. 1891
    const hs = canvasTex(160, 120, (c, w, h) => { frame(c, w, h, '#24483B', '#D9B25A', 8); text(c, 'EST.', w / 2, 40, w - 40, 28, 'bold {s}px Georgia', '#F0D48A'); text(c, '1891', w / 2, 80, w - 40, 40, 'bold {s}px Georgia', '#F0D48A'); });
    const hsg = hangSign(g, W / 2 - 4, GF + 70, 1, null, 44, 0);
    const hm = new THREE.Mesh(new THREE.PlaneGeometry(44, 33), noOutline(ttoon(hs, { side: THREE.DoubleSide })));
    hm.position.set(hsg.userData.hangX, -30, 0); hsg.add(hm);
    // a chair out front
    const ch = G(g, -110, 0, 46);
    B(ch, 0x6B4B3A, 26, 4, 24, 0, 22, 0); B(ch, 0x6B4B3A, 26, 30, 4, 0, 38, -11);
    for (const [x, z] of [[-11, -10], [11, -10], [-11, 10], [11, 10]]) B(ch, 0x6B4B3A, 3, 22, 3, x, 11, z);
    g.userData.width = W + 20;
    return addOutlines(g);
}

// ------------------------------------------------------------ THANKS A LATTE
// The coffee shop: an easter egg for Charles (gamer tag ThanksALatte) and Christa,
// their three cats, and Finn, who gets his own drink on the chalkboard.
function latteWindow(arcade) {
    return shopWindow(384, 288, (c, w, h) => {
        c.lineWidth = 3; c.strokeStyle = OUT;
        for (const lx of [80, 300]) {   // pendant lamps
            c.strokeStyle = '#3A2222'; c.beginPath(); c.moveTo(lx, 0); c.lineTo(lx, 30); c.stroke();
            c.fillStyle = '#C9645A'; c.beginPath(); c.moveTo(lx - 22, 48); c.quadraticCurveTo(lx, 18, lx + 22, 48); c.fill(); c.stroke();
            c.fillStyle = '#FFF2B0'; c.beginPath(); c.arc(lx, 50, 7, 0, 7); c.fill();
        }
        c.strokeStyle = OUT;
        c.fillStyle = '#A86259'; c.fillRect(0, 226, w, h - 226); c.strokeRect(-4, 226, w + 8, h);   // counter
        const mug = (x, y, s, col) => {
            c.fillStyle = col; c.fillRect(x, y - 18 * s, 22 * s, 18 * s); c.strokeRect(x, y - 18 * s, 22 * s, 18 * s);
            c.beginPath(); c.arc(x + 24 * s, y - 9 * s, 6 * s, -1.5, 1.5); c.stroke();
        };
        if (!arcade) {
            // the espresso machine, a shelf of mugs and a jar of beans
            c.fillStyle = '#8D5A48'; c.fillRect(150, 104, 214, 8); c.strokeRect(150, 104, 214, 8);
            ['#F6E3AA', '#5E8C7C', '#C9645A', '#F4D86A', '#B4BE9C'].forEach((col, i) => mug(160 + i * 40, 104, 1, col));
            c.fillStyle = '#C9C4B4'; c.fillRect(30, 130, 150, 96); c.strokeRect(30, 130, 150, 96);
            c.fillStyle = '#5E8C7C'; c.fillRect(30, 130, 150, 26); c.strokeRect(30, 130, 150, 26);
            for (const x of [66, 128]) { c.fillStyle = '#3A2222'; c.fillRect(x, 164, 24, 10); c.fillRect(x + 9, 174, 6, 12); mug(x + 1, 224, 1, '#FFF8EA'); }
            c.fillStyle = 'rgba(220,235,235,0.75)'; c.fillRect(220, 150, 54, 76); c.strokeRect(220, 150, 54, 76);
            c.fillStyle = '#6E4A3A'; c.fillRect(224, 176, 46, 48); c.fillStyle = '#C9645A'; c.fillRect(216, 140, 62, 12); c.strokeRect(216, 140, 62, 12);
            for (let i = 0; i < 3; i++) { c.fillStyle = '#D9A060'; c.beginPath(); c.arc(312 + i * 22, 214, 12, Math.PI, 0); c.fill(); c.stroke(); }   // muffins
        } else {
            // the arcade cabinet, with a very familiar name on top of the table
            c.fillStyle = '#5E8C7C'; c.beginPath(); c.moveTo(56, 288); c.lineTo(56, 72); c.lineTo(300, 72); c.lineTo(300, 288); c.closePath(); c.fill(); c.stroke();
            c.fillStyle = '#C9645A'; c.fillRect(56, 62, 244, 34); c.strokeRect(56, 62, 244, 34);
            text(c, 'HIGH SCORES', 178, 80, 220, 26, '{s}px Bungee', '#F6E3AA');
            c.fillStyle = '#2A2238'; c.fillRect(72, 106, 212, 118); c.strokeRect(72, 106, 212, 118);
            text(c, '1. THANKSALATTE', 178, 130, 200, 36, '{s}px VT323', '#F4D86A');
            text(c, '2. CHRISTA', 178, 164, 200, 32, '{s}px VT323', '#F2A08A');
            text(c, '3. FINN', 178, 196, 200, 32, '{s}px VT323', '#9FD8B8');
            c.fillStyle = '#3A2222'; c.fillRect(64, 234, 228, 30);
            c.strokeStyle = '#C9C4B4'; c.lineWidth = 5; c.beginPath(); c.moveTo(112, 250); c.lineTo(112, 232); c.stroke();
            c.fillStyle = '#C9645A'; c.beginPath(); c.arc(112, 230, 8, 0, 7); c.fill();
            ['#F4D86A', '#C9645A', '#9FD8B8'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(190 + i * 28, 249, 8, 0, 7); c.fill(); });
            c.strokeStyle = OUT; c.lineWidth = 3; mug(320, 226, 1.4, '#FFF8EA');
        }
    });
}
export function buildThanksALatte() {
    const W = 340, H = 330, D = 200, GF = 158;
    const BRICK = 0xB86F5E, DBRICK = 0x9E5C4E, TRIM = 0xF3E2AE, WOOD = 0x6E4A3A, GREEN = 0x5E8C7C;
    const g = new THREE.Group();
    B(g, BRICK, W, H, D, 0, H / 2, -D / 2);
    brickBits(g, DBRICK, [[-150, 190], [-24, 214], [112, 186], [-140, 276], [16, 280], [120, 270]]);
    // cornice
    B(g, TRIM, W + 16, 14, D + 16, 0, H + 7, -D / 2);
    B(g, GREEN, W + 24, 10, D + 24, 0, H + 19, -D / 2);
    for (let x = -W / 2 + 14; x <= W / 2 - 14; x += 39) B(g, TRIM, 10, 18, 12, x, H - 8, 6);
    // the wooden shopfront
    B(g, WOOD, W + 4, GF, 8, 0, GF / 2, 2);
    for (const x of [-W / 2 + 6, -38, 38, W / 2 - 6]) { B(g, GREEN, 14, GF, 12, x, GF / 2, 4); B(g, TRIM, 18, 8, 16, x, 4, 5); }
    panel(g, 118, 92, 4, WOOD, latteWindow(false), -101, 84, 8, 0.9);
    panel(g, 118, 92, 4, WOOD, latteWindow(true), 101, 84, 8, 0.9);
    for (const x of [-101, 101]) B(g, WOOD, 124, 8, 14, x, 34, 8);
    shopDoor(g, 54, 116, 0, 6, WOOD, 0x6E9A8C);
    B(g, 0xC9A47A, 58, 2, 18, 0, 1, 24);   // doormat
    // the sign, and who runs the place
    const sign = canvasTex(1024, 224, (c, w, h) => {
        frame(c, w, h, '#F6E3AA', '#6E4A3A', 18);
        text(c, 'THANKS A LATTE', w / 2, 88, w - 110, 116, '{s}px "Lilita One"', '#8D4645');
        text(c, "CHARLES & CHRISTA'S COFFEE", w / 2, 176, w - 240, 46, '800 {s}px Rubik', '#3F7D69');
    });
    panel(g, 250, 55, 10, WOOD, sign, 0, GF + 30, 8, 0.7);
    for (const x of [-148, 148]) wallLamp(g, x, GF + 26, 4);
    scallopAwning(g, W + 6, 44, GF - 2, 10, ['#C9645A', '#F6E3AA'], null, 14, 0.5);
    // upstairs: arched windows with flower boxes
    for (const x of [-110, 0, 110]) { archWindow(g, x, 266, 3, 40, 62); flowerBox(g, 54, x, 226, 4, x ? 0xF2A08A : 0xF4D86A); }
    // a giant latte on the roof, heart in the foam, steam rising
    const cup = G(g, 0, H + 24, -50);
    Cy(cup, TRIM, 78, 60, 10, 0, 5, 0, 28);
    Cy(cup, 0xC9645A, 58, 38, 62, 0, 41, 0, 28);
    Cy(cup, TRIM, 59.5, 57, 10, 0, 70, 0, 28);
    Cy(cup, 0x9B6A4E, 53, 53, 3, 0, 75, 0, 28);
    const hd = Tor(cup, 0xC9645A, 19, 6, 62, 46, 0); hd.rotation.y = 0;
    const heart = new THREE.Shape();
    heart.moveTo(0, -22); heart.bezierCurveTo(-40, 4, -22, 30, 0, 12); heart.bezierCurveTo(22, 30, 40, 4, 0, -22);
    const face = new THREE.Mesh(new THREE.ExtrudeGeometry(heart, { depth: 4, bevelEnabled: false }), toon(0xFFF2D0));
    face.position.set(0, 38, 50); face.rotation.x = -0.3; cup.add(face);   // on the front, where the street can see it
    for (const [i, x] of [-24, 0, 24].entries()) {
        const curve = new THREE.CatmullRomCurve3([0, 1, 2, 3].map(k => new THREE.Vector3(x + (k % 2 ? 9 : -9), 84 + k * 19 + (i === 1 ? 10 : 0), 0)));
        const st = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 4.5, 7), toon(0xFFF8EA));
        cup.add(st);
    }
    // the three cats: one on the cornice, one on the pavement, one on the cafe chair
    const cat = (x, y, z, ry, col, patch) => { const k = buildCat(col, patch); k.position.set(x, y, z); k.rotation.y = ry; g.add(k); };
    cat(-124, H + 24, -10, -1.2, 0xE39A5C, 0xF6E3AA);
    cat(66, 0, 42, -1.0, 0x4A4048, 0xF3E9DC);
    buildCafeSet(g, -140, 0, 44);
    cat(-114, 21.5, 44, -1.9, 0xB8B4C0);
    // chalkboard
    const ab = G(g, 122, 0, 44); ab.rotation.y = -0.2;
    const chalk = canvasTex(256, 336, (c, w, h) => {
        c.fillStyle = '#2E3A36'; c.fillRect(0, 0, w, h); c.strokeStyle = '#B07A4E'; c.lineWidth = 18; c.strokeRect(9, 9, w - 18, h - 18);
        const L = (s, y, size, col) => text(c, s, w / 2, y, w - 46, size, 'bold {s}px "Patrick Hand"', col);
        L('TODAY', 48, 44, '#F4D86A');
        L("Charles's Latte", 104, 40, '#F6F0E0');
        L("Christa's Chai", 150, 40, '#F6F0E0');
        L("Finn's Cocoa", 196, 40, '#F2A08A');
        L('3 cats, free', 252, 38, '#9FD8B8');
        L('cuddles', 290, 38, '#9FD8B8');
    });
    const board = panel(ab, 48, 62, 3, 0xB07A4E, chalk, 0, 34, 6); board.rotation.x = -0.16;
    const back = B(ab, 0xB07A4E, 48, 62, 3, 0, 34, -8); back.rotation.x = 0.16;
    buildPlantPot(g, -42, 0, 34);
    g.userData.width = W + 30;
    return addOutlines(g);
}

// ------------------------------------------------------------ MESHY BUILDINGS
// Filler buildings modelled in Meshy (meshy.js), with the lettering drawn here so it
// stays crisp. Everything is measured in fractions of the model's own box: x from the
// left, y from the ground, z from the back.
//   wall: where the front wall stands, so steps and awnings reach out over the pavement
//   core: a plain block just inside the walls, to close gaps in the mesh
//   signs: [text, x, y, w, h, options]. The depth and angle come from the model itself;
//   side: true writes on both faces of a sign that sticks out (then x is z)
const washers = () => shopWindow(512, 288, (c, w, h) => {
    c.fillStyle = '#A9C4B4'; c.fillRect(0, 0, w, h); c.fillStyle = '#D9B68E'; c.fillRect(0, h - 34, w, 34);
    c.strokeStyle = OUT; c.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
        const x = 26 + i * 118;
        c.fillStyle = '#F6EEDC'; c.fillRect(x, 96, 106, 166); c.strokeRect(x, 96, 106, 166);
        c.fillStyle = '#C9645A'; c.fillRect(x, 96, 106, 30); c.strokeRect(x, 96, 106, 30);
        c.fillStyle = '#5E8C7C'; c.beginPath(); c.arc(x + 53, 190, 38, 0, 7); c.fill(); c.stroke();
        c.fillStyle = ['#F4D86A', '#F2A08A', '#F6E3AA', '#B4BE9C'][i]; c.beginPath(); c.arc(x + 50, 200, 22, 0.2, 3.4); c.fill();
    }
    text(c, 'WASH 25¢', w / 2, 52, 300, 52, '800 {s}px Rubik', '#8D4645');
});
const barberChair = () => shopWindow(384, 224, (c, w, h) => {
    c.strokeStyle = OUT; c.lineWidth = 4;
    c.fillStyle = '#CFE0D6'; c.fillRect(30, 30, 100, 96); c.strokeRect(30, 30, 100, 96);
    c.fillStyle = '#A86259'; c.fillRect(20, 134, 120, 10); c.strokeRect(20, 134, 120, 10);
    ['#5E8C7C', '#F4D86A', '#C9645A'].forEach((col, i) => { c.fillStyle = col; c.fillRect(36 + i * 28, 110, 14, 24); c.strokeRect(36 + i * 28, 110, 14, 24); });
    c.fillStyle = '#C9645A'; c.fillRect(214, 60, 74, 84); c.strokeRect(214, 60, 74, 84); c.fillRect(196, 140, 112, 26); c.strokeRect(196, 140, 112, 26);
    c.fillStyle = '#C9C4B4'; c.fillRect(242, 166, 20, 36); c.strokeRect(242, 166, 20, 36); c.fillRect(210, 200, 84, 12); c.strokeRect(210, 200, 84, 12);
});
const RED = '#A33E38', INK = '#5E2C2C', PINE = '#2F6B58', LILITA = '{s}px "Lilita One"', RUBIK = '800 {s}px Rubik';
const MESHY_SHOPS = {
    brownstone: { wall: 0.69 }, walkup: { wall: 0.83 },
    grocery: { wall: 0.8, signs: [['FETCH & CARRY GROCERY', 0.47, 0.42, 0.76, 0.068, { col: PINE }]] },
    laundromat: { wall: 0.93, signs: [['WASH & WAG', 0.5, 0.422, 0.64, 0.09, { col: PINE }], [washers, 0.366, 0.195, 0.44, 0.22, { glow: 0.9 }]] },
    barbershop: { wall: 0.72, signs: [['THE CLIP JOINT', 0.71, 0.356, 0.33, 0.045, { col: '#F6E3AA', font: RUBIK }], ['CLIP JOINT', 0.88, 0.345, 0.15, 0.07, { side: true, col: RED }], [barberChair, 0.685, 0.196, 0.345, 0.185, { glow: 0.9 }]] },
    pizzeria: { wall: 0.77, signs: [["PAW-PERONI'S PIZZA", 0.5, 0.42, 0.62, 0.066, { col: RED }]] },
    theater: { wall: 0.78, signs: [['BIJOU', 0.88, 0.715, 0.075, 0.44, { side: true, vertical: true, col: RED }], ['CITIZEN CANINE', 0.265, 0.294, 0.38, 0.07, { col: INK, font: RUBIK }], ['ALL SEATS FETCH', 0.735, 0.294, 0.38, 0.07, { col: INK, font: RUBIK }]] },
    firestation: { wall: 0.92, core: [0.06, 0.94, 0.02, 0.69, 0.05, 0.905, 0xC9645A], signs: [['K-9 FIRE COMPANY', 0.5, 0.372, 0.4, 0.05, { col: RED, font: RUBIK }]] },
    bank: { wall: 0.8, signs: [['FIRST NATIONAL BONE', 0.5, 0.695, 0.6, 0.048, { col: INK, font: RUBIK }]] },
    hardware: { wall: 0.82, signs: [['NUTS & BOLTS', 0.5, 0.75, 0.52, 0.09, { col: RED }]] },
    artdeco: { wall: 0.9 },
    hotel: { wall: 0.76, core: [0.06, 0.94, 0.17, 0.8, 0.05, 0.74, 0xEAD9B6], signs: [['HOTEL BARKINGTON', 0.5, 0.932, 0.45, 0.1, { col: RED, glow: 1 }]] },
    loft: { wall: 0.68, core: [0.045, 0.955, 0.2, 0.8, 0.05, 0.65, 0xB0625A] },
    garden: { wall: 0.85 }, factory: { wall: 0.95 }, flatiron: { wall: 0.9 },
};
function lettering(str, w, h, o) {
    const cw = o.vertical ? 160 : 768, ch = Math.round(o.vertical ? Math.min(cw * h / w, 1280) : cw * h / w);
    return canvasTex(cw, ch, (c) => {
        if (!o.vertical) return text(c, str, cw / 2, ch * 0.53, cw * 0.97, Math.floor(ch * 0.86), o.font || LILITA, o.col);
        [...str].forEach((k, i) => text(c, k, cw / 2, ch * (i + 0.55) / str.length, cw * 0.95, Math.min(cw, ch / str.length * 0.92), o.font || LILITA, o.col));
    });
}
const wallHits = new Map();
export function dressMeshy(id, shop) {
    const model = meshy(id);
    if (!model) return null;
    const g = new THREE.Group();
    g.add(model);
    model.updateMatrixWorld(true);
    const box = new THREE.Box3(), walls = [];
    model.traverse(o => { if (o.isMesh && !o.userData.isHull) { walls.push(o); box.expandByObject(o); } });
    const size = box.getSize(new THREE.Vector3());
    const at = (x, y, z) => new THREE.Vector3(box.min.x + x * size.x, box.min.y + y * size.y, box.min.z + z * size.z);
    // where the signs touch the walls: found once for each building, as every copy is the same
    const ray = new THREE.Raycaster(), found = wallHits.get(id), hits = found || [];
    let nth = 0;
    const hit = (from, dir) => {
        if (!found) { ray.set(from, dir); hits.push((ray.intersectObjects(walls, false)[0] || {}).point); }
        const p = hits[nth++];
        return p && p.clone();
    };
    for (const m of walls) if (m.material.emissiveMap && !glowMats.some(k => k.mat === m.material)) glowMats.push({ mat: m.material, intensity: 0.9 });
    const extra = new THREE.Group();
    if (shop.core) {
        const [x0, x1, y0, y1, z0, z1, col] = shop.core, a = at(x0, y0, z0), b = at(x1, y1, z1);
        const m = B(extra, noOutline(toon(col, { unique: true })), b.x - a.x, b.y - a.y, b.z - a.z, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
        m.userData.noHull = true;
    }
    for (const [what, x, y, w, h, o] of shop.signs || []) {
        const pw = w * (o.side ? size.z : size.x), ph = h * size.y;
        const tex = typeof what === 'string' ? lettering(what, pw, ph, o) : what();
        const mat = noOutline(ttoon(tex, { transparent: typeof what === 'string' || !!o.clear, alphaTest: typeof what === 'string' || o.clear ? 0.35 : 0, emissive: 0x000000, emissiveMap: tex }));
        // drawn over whatever is just behind it (Meg's billboard has its posts poking through)
        if (o.over) Object.assign(mat, { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -1200 });
        glowMats.push({ mat, intensity: o.glow || 0.6 });
        for (const s of o.side ? [-1, 1] : [0]) {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), mat);
            m.userData.noHull = true;
            if (s) {
                const p = hit(at(0.5 + s * 0.12, y, x), new THREE.Vector3(-s, 0, 0));
                if (!p) continue;
                m.position.set(p.x + s * 1.5, p.y, p.z); m.rotation.y = s * Math.PI / 2;
            } else {
                // the board's angle from its two ends, then far enough out to clear any bumps in it
                const pts = [-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45].flatMap(k => [-0.3, 0.3].map(j => hit(at(x + w * k, y + h * j, 3), new THREE.Vector3(0, 0, -1)))).filter(Boolean);
                if (pts.length < 10) continue;
                const l = pts[0], r = pts[pts.length - 2], slope = (r.z - l.z) / (r.x - l.x), mid = (l.x + r.x) / 2;
                const out = Math.max(...pts.map(q => q.z - slope * (q.x - mid)));
                m.position.set(mid, at(0, y, 0).y, out + (o.out || 1.5)); m.rotation.y = -Math.atan(slope);
            }
            extra.add(m);
        }
    }
    wallHits.set(id, hits);
    if (shop.more) { shop.more(extra, at); addOutlines(extra); }
    g.add(extra);
    for (const c of g.children) c.position.z -= at(0, 0, shop.wall === undefined ? 1 : shop.wall).z;
    g.userData.width = size.x + 12;
    return g;
}

// The three landmarks, remade in Meshy (buildGym and the rest fall back to their older versions)
const twoLines = (a, b, font, col, w = 1024, h = 440, line = 0) => canvasTex(w, h, (c) => {
    [a, b].forEach((l, i) => text(c, l, w / 2, h * (i ? 0.75 : 0.28), w * 0.96, h * 0.46, font, col, ...(line ? [OUT, line] : [])));
});
const newGym = () => dressMeshy('gym', { wall: 0.64, signs: [
    ["LOGURT'S", 0.515, 0.86, 0.56, 0.085, { col: OUT }], ['GYM', 0.517, 0.74, 0.26, 0.06, { col: OUT }],
    ['YOGURT', 0.9, 0.645, 0.15, 0.045, { col: '#FFF8EA' }],
] });
const newChurch = () => dressMeshy('church', { wall: 0.86, signs: [
    [() => twoLines('CHURCH OF', 'JIMINISM', '{s}px Bungee', '#E08A72', 1024, 420, 14), 0.415, 0.62, 0.64, 0.135, { clear: true }],
    [() => twoLines('Tithe only 5%!!!', 'Convert Now!!!', 'bold {s}px "Patrick Hand"', OUT, 640, 260), 0.395, 0.325, 0.42, 0.095, { clear: true }],
], more: (g, at) => {
    const t = canvasTex(96, 96, (c, w, h) => text(c, 'J', w / 2, h / 2 + 4, 80, 80, '{s}px Bungee', '#E08A72', OUT, 7));
    const j = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), noOutline(ttoon(t, { transparent: true, alphaTest: 0.4 })));
    j.position.copy(at(0.4, 0.945, 0.81)); j.userData.noHull = true; g.add(j);
} });
const newMegs = () => dressMeshy('megs', { wall: 0.966, signs: [
    [() => canvasTex(640, 392, (c, w, h) => { c.fillStyle = '#F9E6B4'; c.fillRect(0, 0, w, h); ["MEG'S", 'GREEN', 'PARKING'].forEach((l, i) => text(c, l, w / 2, 76 + i * 122, w - 60, 122, '800 {s}px Rubik', OUT)); }), 0.4903, 0.9065, 0.306, 0.176, { out: 3, over: true }],   // fills the billboard inside its frame
    ["MOCHA MATT'S", 0.72, 0.15, 0.25, 0.035, { col: '#6E4A3A', font: '800 {s}px Rubik' }],
], more: (g, at) => {
    const f = at(0, 0, 0.966).z;                // the pavement in front, as it always was
    const spot = (o, x, z) => { o.position.x += at(x, 0, 0).x; o.position.z += f + z; };
    for (const [x, z] of [[0.1, 40], [0.2, 50]]) { const c = G(g); buildCafeSet(c, 0, 0, 0); spot(c, x, z); }
    const sig = canvasTex(256, 64, (c, w, h) => { text(c, 'UNCA G', w / 2, h / 2, w - 20, 44, '{s}px VT323', '#3A2222'); });
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(40, 10), noOutline(ttoon(sig, { transparent: true, alphaTest: 0.4 })));
    sp.rotation.x = -Math.PI / 2; sp.position.y = 1; sp.userData.noHull = true; g.add(sp); spot(sp, 0.5, 46);
} });
const shopDefs = (ids) => ids.map(id => ({ id, build: () => dressMeshy(id, MESHY_SHOPS[id]) }));   // build() gives null until the model has loaded
export const MESHY_FRONT = shopDefs(['brownstone', 'walkup', 'grocery', 'laundromat', 'barbershop', 'pizzeria', 'theater', 'firestation', 'bank', 'hardware']);
export const MESHY_MID = shopDefs(['artdeco', 'hotel', 'loft', 'garden', 'factory', 'flatiron']);
// the map's two: the hero's house (with its gables closed in) and the mail depot
export function buildCorgiHouse() {
    const g = dressMeshy('corgihouse', { wall: 0.5 });
    if (!g) return null;
    const b = new THREE.Box3().setFromObject(g), s = b.getSize(new THREE.Vector3());
    const m = gable(g, 0xF0E6BE, s.x * 0.84, s.y * 0.42, s.z * 0.7, (b.min.x + b.max.x) / 2, b.min.y + s.y * 0.52, b.min.z + s.z * 0.765);
    m.userData.noHull = true;
    return g;
}
export const buildMailDepot = () => dressMeshy('depot', { wall: 0.5, signs: [['MAIL DEPOT', 0.514, 0.576, 0.27, 0.11, { col: PINE }]] });

export const LANDMARKS = [
    { id: 'gym', build: buildGym },
    { id: 'uthoff', build: buildUthoff },
    { id: 'koppies_diner', build: buildKoppiesBlock },
    { id: 'church', build: buildChurch },
    { id: 'megs', build: buildMegs },
    { id: 'bigjacks', build: buildBigJacks },
    { id: 'lunasbirb', build: buildLunasBirbShop },
    { id: 'charlottes', build: buildCharlottesSports },
    { id: 'sugarsash', build: buildSugarAndSash },
    { id: 'antiques', build: buildAntiqueShop },
    { id: 'latte', build: buildThanksALatte },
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
    nightOnly.push(beam); beam.userData.keep = true;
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
    const tex = canvasTex(1024, 558, (c, w, h) => {
        if (boardImg && boardImg.complete && boardImg.naturalWidth) { c.drawImage(boardImg, 0, 0, w, h); return; }
        frame(c, w, h, '#E99467', OUT, 16);          // plain lettering if the picture didn't load
        text(c, 'UNCA G', w / 2, h / 2, w - 120, 300, 'bold {s}px "Patrick Hand"', OUT);
    });
    panel(bb, 380, 207, 12, BROWN, tex, 0, 163, 0, 0.5);
    for (const x of [-120, -40, 40, 120]) { B(bb, 0x6B4B44, 4, 14, 14, x, 272, 10); }
    g.userData.width = W;
    return addOutlines(g);
}

// ---- The Weekly Galaxy: Corgi Lane's newspaper, an art-deco tower with a
// ringed planet on top. Not placed in the skyline yet (story building for the
// bridge mission). Faces +z like the other buildings, ground at y=0.
const WG = { stone: '#F1E2C4', stoneDk: '#DCC6A0', lit: '#F2C46A', litDk: '#E0A94E', teal: '#7FA89A', tealDk: '#5E8A7E', salmon: '#C97A62', gold: '#D9A85A', out: OUT };
function wgEagle(c, cx, cy, s) {
    c.fillStyle = WG.gold; c.strokeStyle = WG.out; c.lineWidth = 2;
    c.beginPath(); c.moveTo(cx, cy - 6 * s);
    for (const d of [-1, 1]) { c.lineTo(cx + d * 26 * s, cy - 10 * s); c.lineTo(cx + d * 22 * s, cy - 2 * s); c.lineTo(cx + d * 30 * s, cy - 1 * s); c.lineTo(cx + d * 8 * s, cy + 8 * s); c.lineTo(cx, cy + 4 * s); }
    c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.arc(cx, cy - 8 * s, 4 * s, 0, 7); c.fill(); c.stroke();
}
function wgFrieze(c, x, y, w, h) {
    c.fillStyle = WG.salmon; c.fillRect(x, y, w, h);
    c.strokeStyle = WG.out; c.lineWidth = 3; c.strokeRect(x, y, w, h);
    wgEagle(c, x + w / 2, y + h / 2 + 2, h / 30);
}
// window bays: lit panes with teal spandrels between the floors
function wgWindows(c, x, y, w, h, cols, floors) {
    const bw = w / cols, fh = h / floors;
    for (let i = 0; i < cols; i++) for (let f = 0; f < floors; f++) {
        const wx = x + i * bw + bw * 0.14, wy = y + f * fh;
        c.fillStyle = WG.tealDk; c.fillRect(wx, wy + fh * 0.72, bw * 0.72, fh * 0.28);
        c.fillStyle = f % 4 === 1 && i % 2 ? WG.litDk : WG.lit; c.fillRect(wx, wy + fh * 0.06, bw * 0.72, fh * 0.62);
        c.strokeStyle = WG.out; c.lineWidth = 2.5; c.strokeRect(wx, wy + fh * 0.06, bw * 0.72, fh * 0.62);
        c.beginPath(); c.moveTo(wx + bw * 0.36, wy + fh * 0.06); c.lineTo(wx + bw * 0.36, wy + fh * 0.68); c.moveTo(wx, wy + fh * 0.37); c.lineTo(wx + bw * 0.72, wy + fh * 0.37); c.stroke();
    }
}
function wgStone(c, w, h) {
    c.fillStyle = WG.stone; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(141,70,69,0.25)'; c.lineWidth = 2;
    for (let i = 0; i < 18; i++) { const x = Math.random() * w, y = Math.random() * h; c.strokeRect(x, y, 22, 10); }
}
export function buildWeeklyGalaxy() {
    const g = new THREE.Group();
    const W = 420, D = 260, BASE = 200, WING = 600, TOWER = 780, CROWN = 860;
    const stone = toon(0xF1E2C4), stoneDk = toon(0xDCC6A0), gold = toon(0xD9A85A), teal = toon(0x7FA89A);
    // ---- base: shops either side of the arched entrance
    const baseTex = canvasTex(840, 400, (c, w, h) => {
        wgStone(c, w, h);
        for (const x0 of [20, 560]) {
            wgFrieze(c, x0, 20, 260, 50);
            wgWindows(c, x0 + 20, 84, 220, 80, 2, 1);
            c.fillStyle = WG.teal; c.fillRect(x0, 180, 260, 44); c.strokeStyle = WG.out; c.lineWidth = 3; c.strokeRect(x0, 180, 260, 44);
            c.fillStyle = WG.tealDk; for (let k = 0; k < 4; k++) { const dx = x0 + 32 + k * 64; c.beginPath(); c.moveTo(dx, 202); c.lineTo(dx + 14, 188); c.lineTo(dx + 28, 202); c.lineTo(dx + 14, 216); c.fill(); }
            c.fillStyle = WG.lit; c.fillRect(x0 + 10, 240, 240, 150); c.strokeRect(x0 + 10, 240, 240, 150);
            for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x0 + 10 + k * 60, 240); c.lineTo(x0 + 10 + k * 60, 390); c.stroke(); }
            c.beginPath(); c.moveTo(x0 + 10, 290); c.lineTo(x0 + 250, 290); c.stroke();
        }
        // the arch: gold sunburst glass over the doors
        c.fillStyle = WG.stoneDk; c.fillRect(300, 70, 240, 330);
        c.fillStyle = WG.lit; c.beginPath(); c.moveTo(330, 400); c.lineTo(330, 200); c.arc(420, 200, 90, Math.PI, 0); c.lineTo(510, 400); c.fill();
        c.strokeStyle = WG.out; c.lineWidth = 4; c.stroke();
        c.lineWidth = 2.5; for (let k = 0; k <= 8; k++) { const a = Math.PI + k * Math.PI / 8; c.beginPath(); c.moveTo(420, 230); c.lineTo(420 + Math.cos(a) * 90, 200 + Math.sin(a) * 90); c.stroke(); }
        c.fillStyle = '#9A5A48'; c.fillRect(350, 300, 140, 100); c.strokeRect(350, 300, 140, 100);
        c.fillStyle = WG.lit; for (const dx of [360, 425]) c.fillRect(dx, 312, 55, 80);
        c.beginPath(); c.moveTo(420, 300); c.lineTo(420, 400); c.stroke();
    });
    panel(g, W, BASE, D, 0xF1E2C4, baseTex, 0, BASE / 2, -D / 2);
    B(g, 0xDCC6A0, W + 14, 12, D + 14, 0, BASE + 6, -D / 2);
    // marquee sign and canopy
    const signTex = canvasTex(520, 90, (c, w, h) => { frame(c, w, h, '#F6EBD2', OUT, 8); text(c, 'THE WEEKLY GALAXY', w / 2, h / 2 + 3, w - 40, 60, '{s}px "Lilita One"', OUT); });
    panel(g, 160, 28, 6, 0xD9A85A, signTex, 0, BASE - 16, 4);
    const fan = Cy(g, gold, 24, 24, 5, 0, BASE + 10, 4, 12, ); fan.rotation.x = Math.PI / 2; fan.scale.set(1, 1, 1);
    B(g, 0x7FA89A, 190, 12, 50, 0, 118, 24);
    B(g, 0xD9A85A, 194, 4, 54, 0, 126, 24);
    Co(g, gold, 16, 22, 0, 136, 48, 4).rotation.y = Math.PI / 4;
    for (const s of [-1, 1]) Rod(g, 0x6B4B44, 1.5, [s * 80, 124, 48], [s * 70, 170, 2]);
    // steps, lamps, planters and a newspaper box
    for (let i = 0; i < 3; i++) B(g, 0xDCC6A0, 170 - i * 16, 6, 40 - i * 10, 0, 3 + i * 6, 22 - i * 5);
    for (const s of [-1, 1]) {
        const lamp = G(g, s * 92, 80, 6); B(lamp, 0x6B4B44, 4, 14, 8, 0, 0, 0); S(lamp, toon(0xFFE7A0, { emissive: 0xFFC860, emissiveIntensity: 0.5 }), 6, 9, 6, 0, -12, 6);
        const pot = G(g, s * 100, 0, 30); Cy(pot, 0xB86A4A, 12, 9, 18, 0, 9, 0, 10); S(pot, 0x6E9F5A, 16, 12, 14, 0, 24, 0);
    }
    const nb = G(g, -140, 0, 34); B(nb, 0x6E8C9A, 22, 34, 18, 0, 17, 0); B(nb, 0xF6EBD2, 16, 10, 1, 0, 26, 9.5);
    // ---- wings: window bays with eagle friezes, gold-tipped piers
    const wingTex = canvasTex(260, 800, (c, w, h) => {
        wgStone(c, w, h);
        wgFrieze(c, 10, 14, 240, 48);
        wgWindows(c, 30, 90, 200, 690, 2, 10);
    });
    for (const s of [-1, 1]) {
        panel(g, 130, WING - BASE, D - 40, 0xF1E2C4, wingTex, s * 145, (WING + BASE) / 2, -D / 2 - 10);
        B(g, 0xDCC6A0, 138, 10, D - 32, s * 145, WING + 5, -D / 2 - 10);
        // a little penthouse on each wing
        B(g, stone, 90, 60, 120, s * 150, WING + 40, -D / 2 - 30);
    }
    // ---- central tower with the big sign near the top
    const towerTex = canvasTex(300, 1000, (c, w, h) => {
        wgStone(c, w, h);
        for (let k = 0; k < 3; k++) {                // salmon fan tiles over each bay
            const x = 30 + k * 85;
            c.fillStyle = WG.salmon; c.fillRect(x, 300, 70, 40); c.strokeStyle = WG.out; c.lineWidth = 2.5; c.strokeRect(x, 300, 70, 40);
            for (let j = 0; j < 4; j++) { c.beginPath(); c.arc(x + 35, 340, 8 + j * 8, Math.PI, 0); c.stroke(); }
        }
        wgWindows(c, 20, 350, 260, 640, 3, 11);
    });
    panel(g, 190, TOWER - BASE, D - 60, 0xF1E2C4, towerTex, 0, (TOWER + BASE) / 2, -D / 2 + 6);
    const bigSign = canvasTex(360, 300, (c, w, h) => {
        frame(c, w, h, '#F6EBD2', '#D9A85A', 14);
        c.strokeStyle = OUT; c.lineWidth = 4; c.strokeRect(14, 14, w - 28, h - 28);
        text(c, 'THE', w / 2, 66, w - 120, 64, '{s}px "Lilita One"', '#C9624A', OUT, 5);
        text(c, 'WEEKLY', w / 2, 146, w - 50, 92, '{s}px "Lilita One"', '#C9624A', OUT, 6);
        text(c, 'GALAXY', w / 2, 236, w - 50, 92, '{s}px "Lilita One"', '#C9624A', OUT, 6);
    });
    panel(g, 150, 125, 8, 0xD9A85A, bigSign, 0, TOWER - 120, -20, 0.35);
    // art-deco piers: tall fins with pointed gold tips
    for (const [x, y0, y1, z] of [[-210, BASE, WING + 40, -26], [210, BASE, WING + 40, -26], [-95, BASE, TOWER + 30, -18], [95, BASE, TOWER + 30, -18], [-80, 0, BASE + 50, 8], [80, 0, BASE + 50, 8], [-205, 0, BASE + 24, 4], [205, 0, BASE + 24, 4]]) {
        B(g, stoneDk, 18, y1 - y0, 14, x, (y0 + y1) / 2, z);
        const tip = Co(g, gold, 11, 46, x, y1 + 23, z, 4); tip.rotation.y = Math.PI / 4;
        B(g, gold, 20, 8, 16, x, y1 - 30, z);
    }
    // ---- stepped crown, pedestal and the ringed planet
    B(g, stone, 150, CROWN - TOWER, 160, 0, (CROWN + TOWER) / 2, -D / 2 + 6);
    windowGridWG(g, 3, 1, -40, TOWER + 40, 40, 40, 22, 40);
    B(g, 0xDCC6A0, 160, 10, 170, 0, TOWER + 5, -D / 2 + 6);
    B(g, stone, 90, 50, 100, 0, CROWN + 25, -D / 2 + 6);
    B(g, teal, 60, 40, 60, 0, CROWN + 70, -D / 2 + 6);
    for (const s of [-1, 1]) { const f = Co(g, gold, 12, 60, s * 30, CROWN + 80, -D / 2 + 40, 4); f.rotation.y = Math.PI / 4; }
    Cy(g, gold, 22, 34, 30, 0, CROWN + 105, -D / 2 + 6, 16);
    const planet = G(g, 0, CROWN + 190, -D / 2 + 6);
    const globeTex = canvasTex(256, 128, (c, w, h) => {
        c.fillStyle = '#D9A85A'; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(141,70,69,0.18)'; for (let i = 0; i < 5; i++) c.fillRect(0, 18 + i * 22, w, 6);
    });
    planet.add(new THREE.Mesh(new THREE.SphereGeometry(70, 28, 18), toon(0xffffff, { map: globeTex, unique: true })));
    const ring = Tor(planet, 0xE8C27A, 116, 7, 0, 0, 0); ring.rotation.set(Math.PI / 2 - 0.28, 0, -0.22); ring.scale.set(1, 1, 1);
    const ring2 = Tor(planet, 0xC9924A, 102, 4, 0, 0, 0); ring2.rotation.copy(ring.rotation);
    // banner wrapped around the front of the planet
    const banTex = canvasTex(640, 96, (c, w, h) => { frame(c, w, h, '#E9E2D2', OUT, 6); text(c, 'THE WEEKLY GALAXY', w / 2, h / 2 + 3, w - 40, 64, '{s}px "Lilita One"', OUT); });
    const ban = new THREE.Mesh(new THREE.CylinderGeometry(74, 74, 32, 32, 1, true, -1.15, 2.3), noOutline(toon(0xffffff, { map: banTex, unique: true })));
    ban.rotation.z = 0.22; planet.add(ban);
    for (const s of [-1, 1]) { const tail = B(planet, 0xE9E2D2, 30, 26, 3, s * 80, s * 17, 30); tail.rotation.z = 0.22; tail.rotation.y = -s * 0.75; }
    // spire with an aircraft light
    Cy(planet, 0x6B4B44, 2.5, 4, 70, 0, 100, 0, 8);
    S(planet, toon(0xF26A5A, { emissive: 0xF24A3A, emissiveIntensity: 0.8 }), 5, 5, 5, 0, 138, 0);
    // ---- roof clutter: water tower, satellite dishes, antennas
    waterTower(g, 160, WING + 70, -D / 2 - 30, 1.1);
    const dish = G(g, -165, WING + 76, -D / 2 - 10); dish.rotation.set(0.5, 0.6, 0.3);
    Cy(dish, 0xC9C2B4, 28, 6, 10, 0, 16, 0, 16); Rod(dish, 0x6B4B44, 2, [0, 0, 0], [0, 16, 0]); Rod(dish, 0x6B4B44, 1.5, [0, 21, 0], [0, 40, 0]);
    const dish2 = G(g, 62, CROWN, -124); dish2.rotation.set(0.4, -0.5, -0.4); dish2.scale.setScalar(0.7);
    Cy(dish2, 0xC9C2B4, 28, 6, 10, 0, 16, 0, 16); Rod(dish2, 0x6B4B44, 2, [0, 0, 0], [0, 16, 0]);
    for (const [x, y, h, z] of [[-62, CROWN, 60, -110], [-55, CROWN, 40, -150], [120, WING + 60, 50, -160]]) { Rod(g, 0x6B4B44, 1.6, [x, y, z], [x, y + h, z]); Rod(g, 0x6B4B44, 1.2, [x - 10, y + h * 0.7, z], [x + 10, y + h * 0.7, z]); }
    g.userData.width = W + 40;
    return addOutlines(g);
}
function windowGridWG(g, cols, rows, x0, y0, dx, dy, w, h) {
    const tex = canvasTex(64, 128, (c, W, H) => { c.fillStyle = WG.lit; c.fillRect(0, 0, W, H); c.strokeStyle = WG.out; c.lineWidth = 6; c.strokeRect(3, 3, W - 6, H - 6); c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke(); });
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) panel(g, w, h, 3, 0xDCC6A0, tex, x0 + c * dx, y0 + r * dy, -43);
}

export const BACKDROP_FRONT = [];   // every front-row shop is now a full landmark
export const BACKDROP_MID = [
    { id: 'gotmilk', build: buildGotMilk },
    { id: 'dogsignal', build: buildDogSignal }, { id: 'redstriped', build: buildRedStriped },
];
export const BACKDROP_FAR = [{ id: 'uncag', build: buildUncaGTower }];
