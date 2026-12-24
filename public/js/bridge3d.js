// Assets for the river-bridge mission (not wired into a level yet).
//
//  buildBridgeSpan(opts)  one 800-unit span of a steel camelback truss bridge.
//                         Spans butt end to end, so a row of them tiles forever.
//                         opts.gap = [x0, x1] (span-local x) breaks the deck
//                         there: jagged concrete, rebar, a hanging slab, the
//                         truss's bottom chord snapped and drooping.
//  buildRiver()           the water far below, the far bank, boats and buoys.
//  buildFerret()          the assist ferret, with poses idle / run / stretch.
//                         In 'stretch' the model's origin is the near edge of
//                         a gap and his back is just above the deck, reaching
//                         userData.span units across: a dog can walk on him.
//  makeAssistHUD()        the corner portrait with a cooldown ring.
//  buildBridgePreview()   dev preview (?viewer=1&solo=bridge): scrolls spans,
//                         gaps, the river and a ferret bridging the gaps.
//
// All coordinates are world units, the same as the street: the deck top sits at
// GROUND_Y, play-field x maps 1:1, and z runs toward the camera.
import * as THREE from 'three';
import { toon, noOutline, G as Grp, S, B, Cy, Co, Cap, Rod, addOutlines, mergeStill, shade } from './toon.js';
import { GROUND_Y } from './world.js';
import { sfx } from './sfx.js';
import { rig as meshyRig } from './rigged.js';
import { buildCruiseShip, buildContainerShip, buildBannerPlane, pickBannerLine } from './vehicles3d.js';

export const BRIDGE = {
    span: 800,                 // length of one tile
    deckThick: 46,
    roadZ: [-262, 320],        // the road (where everyone walks)
    walkZ: [-520, -262],       // raised footway along the back
    trussZ: -505,
    water: GROUND_Y - 560,     // river surface
};
const STEEL = 0x4E8C7E, STEEL_DK = 0x3C6E63, CONCRETE = 0xC2A592, CONCRETE_DK = 0x9C8072, RUST = 0x8D4A35;

// deterministic randomness so a given gap always breaks the same way
function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ------------------------------------------------------------------ textures
const texCache = {};
function canvasTex(key, w, h, draw) {
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    texCache[key] = t;
    return t;
}
// one texture across a whole span: worn asphalt with a steel expansion joint at the span ends
function deckTex() {
    return canvasTex('deck', 512, 512, (ctx, w, h) => {
        ctx.fillStyle = '#BC8C7C'; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 2200; i++) { ctx.fillStyle = `rgba(120,70,70,${Math.random() * 0.13})`; ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
        // texture x=0 lands mid-span, so the joint at the canvas middle lands on the span ends
        ctx.fillStyle = '#8C7A78'; ctx.fillRect(w / 2 - 14, 0, 28, h);
        ctx.fillStyle = '#6E5E5E'; for (let y = 0; y < h; y += 12) ctx.fillRect(w / 2 - 14, y, 28, 4);
    });
}
function walkTex() {
    return canvasTex('walk', 512, 256, (ctx, w, h) => {
        ctx.fillStyle = '#DDBB9F'; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 900; i++) { ctx.fillStyle = `rgba(150,95,85,${Math.random() * 0.12})`; ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
        ctx.strokeStyle = 'rgba(160,98,89,0.5)'; ctx.lineWidth = 3;
        for (let x = 0; x <= w; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    });
}
function waterTex() {
    return canvasTex('water', 256, 256, (ctx, w, h) => {
        ctx.fillStyle = '#5E9EA6'; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 60; i++) {
            const y = Math.random() * h, x = Math.random() * w, len = 20 + Math.random() * 50;
            ctx.strokeStyle = Math.random() < 0.6 ? 'rgba(200,236,230,0.55)' : 'rgba(60,110,130,0.5)';
            ctx.lineWidth = 2 + Math.random() * 2; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + len / 2, y - 4, x + len, y); ctx.stroke();
            if (x + len > w) { ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x - w + len / 2, y - 4, x - w + len, y); ctx.stroke(); }
        }
    });
}

// ------------------------------------------------------------------ pieces
// a box beam between two points in the x/y plane
function beam(p, color, x1, y1, x2, y2, w, d, z) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const m = B(p, color, len, w, d, (x1 + x2) / 2, (y1 + y2) / 2, z);
    m.rotation.z = Math.atan2(y2 - y1, x2 - x1);
    return m;
}
// a flat slab from a top-view outline [[x, z], ...], top face at y=top, extending `depth` down
function slab(p, outline, top, depth, topMat, sideMat) {
    const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, z)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    geo.rotateX(Math.PI / 2);          // shape y -> world z, extrusion -> downward
    const m = new THREE.Mesh(geo, [topMat, sideMat]);
    m.position.y = top;
    p.add(m);
    return m;
}
// a jagged break line running along z, centred on x, sampled on a fixed z grid
function breakLine(r, x, zA, zB) {
    const pts = [];
    for (let z = zA; z < zB; z += 34) pts.push([x + (r() - 0.5) * 46 + (r() < 0.15 ? (r() - 0.5) * 70 : 0), z]);
    pts.push([x + (r() - 0.5) * 40, zB]);
    return pts;
}
function cone(p, x, z) {
    const g = Grp(p, x, GROUND_Y, z);
    B(g, 0xE97A4A, 30, 5, 30, 0, 2.5, 0);
    Co(g, 0xE97A4A, 11, 42, 0, 26, 0, 14);
    Cy(g, 0xF7EFE0, 7.4, 9.2, 8, 0, 24, 0, 14);
    return g;
}
function sawhorse(p, x, z) {
    const g = Grp(p, x, GROUND_Y, z);
    for (const s of [-1, 1]) { beam(g, 0x8E6A55, s * 34, 0, s * 26, 40, 6, 6, 8); beam(g, 0x8E6A55, s * 34, 0, s * 26, 40, 6, 6, -8); }
    const board = B(g, 0xF7EFE0, 84, 16, 5, 0, 44, 0);
    for (let i = -3; i <= 3; i += 2) { const st = B(g, 0xE0574A, 9, 17, 5.4, i * 12, 44, 0); st.rotation.z = 0.6; }
    return board;
}

// ------------------------------------------------------------------ THE LIPS OF A HOLE
// The road buckles up toward a break on either side, into a ramp the bikes launch off.
export const LIP = { w: 270, h: 74 };
export const lipRise = (d, w) => { const k = 1 - d / (w || LIP.w); return k <= 0 ? 0 : k >= 1 ? LIP.h : LIP.h * k * k; };     // d: how far from the edge
// Bends what's been built so far: every triangle in a lip is cut into strips, and the strips follow the curve.
// lips: [{ x, s, w }], s: which side the hole is on (1 right, -1 left)
function bendUp(root, lips) {
    const rise = (x) => { let y = 0; for (const l of lips) { const d = (l.x - x) * l.s; if (d > -170) y = Math.max(y, lipRise(d, l.w)); } return y; };
    const cuts = [];
    for (const l of lips) for (let i = 0; i <= 9; i++) cuts.push(l.x - l.s * l.w * i / 9);
    cuts.sort((p, q) => p - q);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3(), meshes = [];
    root.traverse(o => { if (o.isMesh) meshes.push(o); });
    for (const o of meshes) {
        box.setFromObject(o);
        if (box.max.z < BRIDGE.trussZ + 30 || box.min.y < GROUND_Y - 300 || box.min.y > GROUND_Y + 280) continue;       // the truss, its bracing and the piers stay put
        if (!lips.some(l => l.s > 0 ? box.max.x > l.x - l.w && box.min.x < l.x + 170 : box.min.x < l.x + l.w && box.max.x > l.x - 170)) continue;
        const src = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
        const P = src.attributes.position, N = src.attributes.normal, U = src.attributes.uv, out = [], groups = [];
        const lerp = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k);
        const put = (v) => { const y = rise(v[0]), slope = (rise(v[0] + 4) - rise(v[0] - 4)) / 8, n = new THREE.Vector3(v[3] - v[4] * slope, v[4], v[5]).normalize(); out.push([v[0], v[1] + y, v[2], n.x, n.y, n.z, v[6], v[7]]); };
        const fan = (poly) => { for (let i = 2; i < poly.length; i++) { put(poly[0]); put(poly[i - 1]); put(poly[i]); } };
        const list = Array.isArray(o.material) && src.groups.length ? src.groups : [{ start: 0, count: P.count, materialIndex: 0 }];
        for (const g of list) {
            const from = out.length;
            for (let i = g.start; i < g.start + g.count; i += 3) {
                let poly = [0, 1, 2].map(j => [P.getX(i + j), P.getY(i + j), P.getZ(i + j), N.getX(i + j), N.getY(i + j), N.getZ(i + j), U ? U.getX(i + j) : 0, U ? U.getY(i + j) : 0]);
                for (const c of cuts) {         // slice off what's left of each cut in turn
                    if (!poly.some(v => v[0] < c - 0.01) || !poly.some(v => v[0] > c + 0.01)) continue;
                    const L = [], R = [];
                    poly.forEach((v, k) => {
                        const q = poly[(k + 1) % poly.length];
                        if (v[0] <= c) L.push(v);
                        if (v[0] >= c) R.push(v);
                        if ((v[0] < c && q[0] > c) || (v[0] > c && q[0] < c)) { const m = lerp(v, q, (c - v[0]) / (q[0] - v[0])); L.push(m); R.push(m); }
                    });
                    fan(L); poly = R;
                }
                fan(poly);
            }
            groups.push([from, out.length - from, g.materialIndex || 0]);
        }
        src.dispose();
        const geo = new THREE.BufferGeometry(), col = (a, n) => new THREE.Float32BufferAttribute(out.flatMap(v => v.slice(a, a + n)), n);
        geo.setAttribute('position', col(0, 3)); geo.setAttribute('normal', col(3, 3)); geo.setAttribute('uv', col(6, 2));
        if (Array.isArray(o.material)) for (const g of groups) geo.addGroup(...g);
        const m = new THREE.Mesh(geo, o.material);
        Object.assign(m.userData, o.userData);
        o.removeFromParent();
        if (!o.geometry.userData.shared) o.geometry.dispose();
        root.add(m);
    }
}

// ------------------------------------------------------------------ BRIDGE SPAN
export function buildBridgeSpan(opts) {
    opts = opts || {};
    const L = BRIDGE.span, half = L / 2;
    const gap = opts.gap || null;
    const inGap = (x, pad) => gap && x > gap[0] - (pad || 0) && x < gap[1] + (pad || 0);
    // a long hole can run on past either end of this span: only an edge inside it gets the broken bits
    const edgeA = !!gap && gap[0] > -half, edgeB = !!gap && gap[1] < half;
    const r = rng(opts.seed || 7);
    const root = new THREE.Group();
    const deckTop = noOutline(toon(0xffffff, { map: deckTex(), unique: true }));
    deckTop.map.repeat.set(1 / L, 1 / L);
    const walkTop = noOutline(toon(0xffffff, { map: walkTex(), unique: true }));
    walkTop.map.repeat.set(1 / L, 1 / 400);
    const side = toon(CONCRETE);
    const T = BRIDGE.deckThick, [rz0, rz1] = BRIDGE.roadZ, [wz0, wz1] = BRIDGE.walkZ, WT = GROUND_Y + 8;

    // ---- deck: road slab + raised footway, cut by the gap if there is one
    const pieces = [];
    if (!gap) pieces.push([-half, null, half, null]);
    else {
        const left = breakLine(r, gap[0], wz0, rz1), right = breakLine(r, gap[1], wz0, rz1);
        if (gap[0] > -half + 20) pieces.push([-half, null, gap[0], left]);
        if (gap[1] < half - 20) pieces.push([gap[1], right, half, null]);
    }
    const sub = (line, zA, zB) => {     // the part of a break line between zA and zB (with end points)
        const at = (z) => { for (let i = 1; i < line.length; i++) if (line[i][1] >= z) { const a = line[i - 1], b = line[i], k = (z - a[1]) / (b[1] - a[1] || 1); return [a[0] + (b[0] - a[0]) * k, z]; } return [line[line.length - 1][0], z]; };
        return [at(zA), ...line.filter(p => p[1] > zA && p[1] < zB), at(zB)];
    };
    for (const [xa, la, xb, lb] of pieces) {
        for (const [zA, zB, top, mat] of [[rz0, rz1, GROUND_Y, deckTop], [wz0, wz1, WT, walkTop]]) {
            const leftEdge = la ? sub(la, zA, zB) : [[xa, zA], [xa, zB]];
            const rightEdge = lb ? sub(lb, zA, zB) : [[xb, zA], [xb, zB]];
            // walk the outline: up the left edge (z rising), back down the right edge
            const outline = [...leftEdge, ...rightEdge.slice().reverse()];
            slab(root, outline, top, top === GROUND_Y ? T : T + 8, mat, side);
        }
    }
    // the kerb between road and footway
    const kerb = (x0, x1) => B(root, 0xA86259, x1 - x0, 10, 12, (x0 + x1) / 2, GROUND_Y + 4, rz0);
    if (!gap) kerb(-half, half); else { if (gap[0] > -half + 30) kerb(-half, gap[0] - 20); if (gap[1] < half - 30) kerb(gap[1] + 20, half); }
    // lane dashes (period 400 so spans tile)
    for (const dx of [-300, 100]) if (!inGap(dx, 90)) B(root, 0xEDB58F, 160, 1.2, 14, dx, GROUND_Y + 0.6, 40).userData.noHull = true;

    // ---- footway railing along the back, and a low guard rail at the front edge
    const railZ = -455;
    for (let x = -half; x < half; x += 100) {
        if (inGap(x, 14)) continue;
        Cy(root, STEEL_DK, 3.4, 3.4, 74, x, WT + 37, railZ, 8);
        Cy(root, STEEL_DK, 3, 3, 36, x, GROUND_Y + 18, 316, 8);
    }
    const railRun = (x0, x1) => {
        for (const y of [44, 72]) B(root, STEEL, x1 - x0, 5, 5, (x0 + x1) / 2, WT + y, railZ);
        B(root, STEEL, x1 - x0, 5, 5, (x0 + x1) / 2, GROUND_Y + 34, 316);
    };
    if (!gap) railRun(-half, half);
    else {
        if (gap[0] > -half + 10) railRun(-half, gap[0] - 8);
        if (gap[1] < half - 10) railRun(gap[1] + 8, half);
        // the rails snapped at the break and bent down into the hole
        // (only at a break inside this span: a long hole runs on past the span's ends)
        for (const [x, s] of [[gap[0] - 8, 1], [gap[1] + 8, -1]].filter(([x]) => x > -half && x < half)) for (const y of [44, 72]) {
            const k = y === 72 ? 1 : 0.7;
            Rod(root, STEEL, 2.6, [x, WT + y, railZ], [x + s * 34 * k, WT + y - 26 * k, railZ + 6]);
            Rod(root, STEEL, 2.6, [x + s * 34 * k, WT + y - 26 * k, railZ + 6], [x + s * 46 * k, WT + y - 74 * k, railZ + 14]);
        }
    }
    // a street lamp mid-span on the footway
    if (!inGap(0, 40)) {
        const lp = Grp(root, 0, WT, -480);
        Cy(lp, STEEL_DK, 4, 6, 230, 0, 115, 0, 10);
        beam(lp, STEEL_DK, 0, 226, 34, 240, 5, 5, 0);
        const lamp = S(lp, 0xFFF1C0, 13, 9, 13, 40, 232, 0);
        lamp.userData.lampGlow = true;
        Co(lp, STEEL_DK, 16, 12, 40, 244, 0, 12);
    }

    // ---- the truss: a camelback (curved top chord) along the back of the deck
    const tz = BRIDGE.trussZ, yb = WT + 12;
    const top = (x) => yb + 320 + 200 * Math.cos(Math.PI * x / L);
    const xs = []; for (let x = -half; x <= half; x += 100) xs.push(x);
    // bottom chord (snapped and drooping at a gap)
    if (!gap) beam(root, STEEL, -half, yb, half, yb, 22, 22, tz);
    else {
        if (gap[0] > -half + 10) beam(root, STEEL, -half, yb, gap[0] - 6, yb, 22, 22, tz);
        if (gap[1] < half - 10) beam(root, STEEL, gap[1] + 6, yb, half, yb, 22, 22, tz);
        if (gap[0] > -half) beam(root, STEEL, gap[0] - 8, yb, gap[0] + 40, yb - 64, 20, 20, tz);
        if (gap[1] < half) beam(root, STEEL, gap[1] + 8, yb, gap[1] - 52, yb - 50, 20, 20, tz);
    }
    for (let i = 0; i < xs.length - 1; i++) {
        const xa = xs[i], xb = xs[i + 1];
        beam(root, STEEL, xa, top(xa), xb, top(xb), 24, 24, tz);           // top chord
        // vertical (the right end post comes from the next span); one hanging in the gap is torn off short
        if (inGap(xa, 6)) beam(root, STEEL, xa, top(xa), xa + 10, yb + (top(xa) - yb) * 0.42, 14, 16, tz);
        else beam(root, STEEL, xa, yb, xa, top(xa), i === 0 ? 26 : 14, 16, tz);
        // diagonals lean toward mid-span (Pratt pattern); skip any whose foot fell away
        const [bx, tx] = xa < 0 ? [xb, xa] : [xa, xb];
        if (!inGap(bx, 6)) beam(root, STEEL_DK, bx, yb, tx, top(tx), 10, 12, tz);
        // gusset plates at the joints
        B(root, STEEL_DK, 26, 26, 26, xa, top(xa), tz);
        if (!inGap(xa, 6)) B(root, STEEL_DK, 26, 22, 26, xa, yb, tz);
    }
    // overhead cross-bracing at the joints, angled back toward the (missing) front truss
    for (let x = -half + 100; x < half; x += 200) { const s = B(root, STEEL_DK, 10, 10, 80, x, top(x), tz + 40); s.rotation.x = 0.1; }

    // ---- under the deck: steel girders, cross beams, and a pier under the span joint
    const gy = GROUND_Y - T - 34;
    for (const z of [-420, -120, 180]) {
        if (!gap) B(root, STEEL_DK, L, 68, 16, 0, gy, z);
        else {
            if (gap[0] > -half + 10) B(root, STEEL_DK, gap[0] + half - 10, 68, 16, (-half + gap[0] - 10) / 2, gy, z);
            if (gap[1] < half - 10) B(root, STEEL_DK, half - gap[1] - 10, 68, 16, (half + gap[1] + 10) / 2, gy, z);
            // torn girder ends, bent down
            const k = r();
            if (edgeA) beam(root, STEEL_DK, gap[0] - 12, gy, gap[0] + 30 + k * 30, gy - 50 - k * 40, 50, 14, z);
            if (edgeB) beam(root, STEEL_DK, gap[1] + 12, gy, gap[1] - 24 - k * 30, gy - 40 - k * 30, 50, 14, z);
        }
    }
    for (let x = -half + 50; x < half; x += 200) if (!inGap(x, 30)) B(root, STEEL_DK, 14, 50, 620, x, gy, -120);
    const pier = Grp(root, -half, 0, -120);
    // a pier standing in the middle of a long hole is snapped off well below the deck (so it doesn't look like a step)
    const pierInHole = !!gap && gap[0] < -half + 80;
    const pierTop = pierInHole ? gy - 240 : gy - 40, pierBot = BRIDGE.water - 80;
    B(pier, CONCRETE_DK, 110, pierTop - pierBot, 640, 0, (pierTop + pierBot) / 2, 0);
    for (const s of [-1, 1]) Cy(pier, CONCRETE_DK, 55, 55, pierTop - pierBot, 0, (pierTop + pierBot) / 2, s * 320, 16);
    if (!pierInHole) B(pier, CONCRETE, 150, 26, 720, 0, pierTop, 0);

    // ---- the break itself: rebar, cracks, a slab hanging by its bars, cones and a barricade
    if (gap) {
        const bar = (x, s) => {
            for (let i = 0; i < 9; i++) {
                const z = rz0 - 200 + r() * 700, y = GROUND_Y - 10 - r() * 26, len = 22 + r() * 46;
                const ex = x + s * len, ey = y - r() * 30;
                Rod(root, RUST, 1.8, [x - s * 6, y, z], [ex, ey, z + (r() - 0.5) * 16]);
                if (r() < 0.5) Rod(root, RUST, 1.8, [ex, ey, z], [ex + s * 12, ey - 18 - r() * 20, z]);
            }
        };
        if (edgeA) bar(gap[0], 1);
        if (edgeB) bar(gap[1], -1);
        // hairline cracks running back from each edge
        for (const [x, s] of [[gap[0], -1], [gap[1], 1]].filter(([x]) => x > -half && x < half)) for (let i = 0; i < 4; i++) {
            let cx = x + s * 8, cz = -200 + r() * 460;
            for (let j = 0; j < 3; j++) {
                const len = 30 + r() * 40, ang = (r() - 0.5) * 1.2;
                const c = B(root, 0x6E3E3E, len, 1.2, 3, cx + s * len / 2 * Math.cos(ang), GROUND_Y + 0.7, cz + len / 2 * Math.sin(ang));
                c.rotation.y = -ang * s; c.userData.noHull = true;
                cx += s * len * Math.cos(ang); cz += len * Math.sin(ang);
            }
        }
        // a chunk of road hanging down off the far edge, still held by its bars
        if (edgeB) {
            const hang = Grp(root, gap[1] + 4, GROUND_Y - 6, -40);
            hang.rotation.z = 1.05;
            const chunk = B(hang, CONCRETE, 26 + T, 150, 200, -(T / 2 + 6), -80, 0);
            chunk.rotation.y = 0.05;
            B(hang, 0xBC8C7C, 4, 146, 196, -2, -80, 0);       // its old road surface
            for (const z of [-60, 10, 70]) Rod(root, RUST, 1.8, [gap[1] + 2, GROUND_Y - 14, -40 + z], [gap[1] - 18, GROUND_Y - 36, -40 + z]);
        }
        // and a smaller one dangling off the near edge
        if (edgeA) {
            const hang2 = Grp(root, gap[0] - 2, GROUND_Y - 10, 150);
            hang2.rotation.z = -1.35;
            B(hang2, CONCRETE, 90, T, 120, 40, 0, 0);
        }
        // warning cones and a barricade on the footway side of each edge
        if (edgeA) {
            cone(root, gap[0] - 46, -200); cone(root, gap[0] - 90, -230);
            const bh = sawhorse(root, gap[0] - 150, -228);
            bh.parent.rotation.y = 0.15;
        }
        if (edgeB) cone(root, gap[1] + 50, -205);
        root.userData.gap = gap.slice();
    }
    // lips: the edges near this span, also those just past its ends (the level says; otherwise, this span's own)
    const lips = opts.lips || [...(edgeA ? [{ x: gap[0], s: 1, w: Math.min(LIP.w, gap[0] + half) }] : []), ...(edgeB ? [{ x: gap[1], s: -1, w: Math.min(LIP.w, half - gap[1]) }] : [])];
    if (lips.length) bendUp(root, lips);
    addOutlines(root);
    mergeStill(root);
    root.userData.width = L;
    return root;
}

// ------------------------------------------------------------------ RIVER
// Water out to the horizon, the far bank with a little town, boats and buoys.
// userData.update(dtSec, scroll) drifts the ripples and slides the scenery
// (scroll = world units the deck moved this frame).
export function buildRiver() {
    const root = new THREE.Group();
    const wt = waterTex();
    const wm = noOutline(toon(0xffffff, { map: wt, unique: true }));
    wm.map.repeat.set(30000 / 300, 9500 / 300);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(30000, 9500), wm);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, BRIDGE.water, -4300);
    root.add(water);
    const scenery = Grp(root);
    const wrapW = 16000;
    const items = [];
    const place = (g, x) => { g.position.x = x; scenery.add(g); items.push(g); };
    // far bank: a grassy shore and a sea wall
    const bankZ = -6200, bankY = BRIDGE.water;
    const bank = B(root, 0xA8B27A, 30000, 120, 900, 0, bankY + 40, bankZ - 300);
    B(root, 0xC9A88C, 30000, 60, 40, 0, bankY + 30, bankZ + 150);
    bank.userData.noHull = true;
    const r = rng(42);
    const HOUSES = [0xE3A982, 0xD98B7B, 0xF1C98E, 0xB8C7A0, 0xE8D3B0, 0xC99AA8];
    let block = null;           // the town slides along a block at a time, each block one merged model
    for (let x = -wrapW / 2; x < wrapW / 2; x += 120 + r() * 220) {
        if (!block || x > block.position.x + 1600) place(block = Grp(null), x);
        const g = Grp(block, x - block.position.x, bankY + 100, bankZ - r() * 300);
        if (r() < 0.55) {
            const w = 90 + r() * 140, h = 80 + r() * 260, c = HOUSES[Math.floor(r() * HOUSES.length)];
            B(g, c, w, h, 80, 0, h / 2, 0);
            if (r() < 0.6) { const roof = Co(g, shade(c, 0.7), w * 0.72, 60, 0, h + 30, 0, 4); roof.rotation.y = Math.PI / 4; roof.scale.z = 0.5; }
            for (let wy2 = 30; wy2 < h - 20; wy2 += 46) for (let wx2 = -w / 2 + 22; wx2 < w / 2 - 10; wx2 += 34) B(g, 0xFFF1D0, 14, 18, 2, wx2, wy2, 41);
        } else {
            for (let k = 0; k < 3; k++) S(g, k === 1 ? 0x7FA06A : 0x6E9F5A, 50 + r() * 30, 60 + r() * 40, 50, (k - 1) * 50, 70 + r() * 30, 0);
            Cy(g, 0x8D6A55, 8, 10, 60, 0, 30, 0, 8);
        }
    }
    // a red-and-white lighthouse out on the far point
    const lh = Grp(null, 0, bankY + 100, bankZ + 50);
    for (let i = 0; i < 5; i++) Cy(lh, i % 2 ? 0xF7EFE0 : 0xD8584A, 46 - i * 4, 50 - i * 4, 80, 0, 40 + i * 80, 0, 16);
    Cy(lh, 0x3C6E63, 30, 30, 50, 0, 445, 0, 16);
    S(lh, 0xFFF1C0, 22, 22, 22, 0, 448, 0);
    Co(lh, 0xD8584A, 40, 50, 0, 495, 0, 16);
    place(lh, 2400);
    // boats and buoys out on the water
    const boat = (sail) => {
        const g = Grp(null, 0, BRIDGE.water, 0);
        const hull = B(g, sail ? 0xF7EFE0 : 0xD8584A, 160, 34, 54, 0, 14, 0);
        const bow = B(g, sail ? 0xF7EFE0 : 0xD8584A, 50, 34, 38, 92, 14, 0); bow.rotation.y = Math.PI / 4; bow.scale.z = 0.7;
        B(g, 0x8D4645, 164, 6, 56, 0, 30, 0);
        if (sail) {
            Cy(g, 0x8D6A55, 3, 3, 190, 0, 125, 0, 8);
            const s1 = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, 170), new THREE.Vector2(-90, 0)]);
            const sm = new THREE.Mesh(new THREE.ShapeGeometry(s1), toon(0xFFF6E4, { side: THREE.DoubleSide, unique: true }));
            sm.position.set(-4, 40, 0); g.add(sm);
        } else {
            B(g, 0xF7EFE0, 60, 40, 44, -20, 54, 0);
            Cy(g, 0x3F7D69, 8, 8, 40, -36, 90, 0, 10);
        }
        g.userData.bob = r() * 6;
        return g;
    };
    const buoy = () => {
        const g = Grp(null, 0, BRIDGE.water, 0);
        Cy(g, 0xD8584A, 14, 20, 40, 0, 14, 0, 12);
        Cy(g, 0xF7EFE0, 15, 15, 10, 0, 22, 0, 12);
        Co(g, 0xD8584A, 10, 22, 0, 44, 0, 12);
        g.userData.bob = r() * 6;
        return g;
    };
    for (let i = 0; i < 7; i++) { const b = boat(i % 2 === 0); b.position.z = -2600 - r() * 4000; b.rotation.y = r() < 0.5 ? 0 : Math.PI; place(b, -wrapW / 2 + r() * wrapW); }
    for (let i = 0; i < 9; i++) { const b = buoy(); b.position.z = -1400 - r() * 3000; place(b, -wrapW / 2 + r() * wrapW); }
    addOutlines(root);
    items.forEach(g => mergeStill(g));
    // big ships sailing past: a cruise liner heading left, a container ship heading right
    const cruise = buildCruiseShip(); cruise.position.set(0, BRIDGE.water, -3300); cruise.rotation.y = Math.PI; cruise.userData.sail = -70; place(cruise, 1500);
    const boxes = buildContainerShip(); boxes.position.set(0, BRIDGE.water, -4300); boxes.userData.sail = 50; place(boxes, -3500);
    mergeStill(cruise); mergeStill(boxes);
    let t = 0;
    root.userData.update = (dtSec, scroll) => {
        t += dtSec;
        wm.map.offset.x += (scroll || 0) / 300 + dtSec * 0.02;    // the current flows left too
        wm.map.offset.y = Math.sin(t * 0.6) * 0.03;
        for (const g of items) {
            g.position.x -= (scroll || 0) - (g.userData.sail || 0) * dtSec;
            if (g.position.x < -wrapW / 2) g.position.x += wrapW;
            if (g.position.x > wrapW / 2) g.position.x -= wrapW;
            if (g.userData.bob !== undefined) { g.position.y = BRIDGE.water + Math.sin(t * 1.6 + g.userData.bob) * 5; g.rotation.z = Math.sin(t * 1.3 + g.userData.bob) * 0.04; }
        }
    };
    return root;
}

// ------------------------------------------------------------------ FERRET (the assist)
// A sable ferret in a red bandana. Faces +x like the dogs. Standing, his feet
// are at y=0 under the middle of his body. userData.update(dt, pose):
//   'idle'    sniffing, breathing
//   'run'     the bounding ferret gallop (front pair, then back pair)
//   'stretch' reaching userData.span units: hind paws on the near edge at x=0,
//             front paws on the far edge, his back FERRET.backTop above the deck
// backTop: how high a dog walks while crossing on his back
export const FERRET = { r: 12, restLen: 92, legH: 15, backTop: 19 };
// The Meshy ferret (rigged.js), on the same strings: his spine is laid along the same curve,
// and to stretch, each joint of it slides out toward the far edge.
const FERRET_SPINE = ['hips', 'spine_02', 'spine2', 'spine_04', 'spine_05', 'chest'];
function dressFerret() {
    const r = meshyRig('ferret');
    if (!r) return null;
    const root = new THREE.Group(), L = FERRET.restLen, hipsAt = r.at('hips'), k = L / (r.at('head').x - r.at('rearUprR').x);
    r.obj.scale.setScalar(k);
    root.add(r.obj);
    const spine = FERRET_SPINE.map(n => ({ i: r.I(n), at: r.at(n), q: new THREE.Quaternion() }));
    const reach = spine[spine.length - 1].at.x - hipsAt.x, len0 = reach * k;            // hips to shoulders, at rest
    const headX = (r.at('head').x - spine[5].at.x) * k;
    const legs = ['R', 'L'].flatMap(s => [
        { bones: ['frontUpr' + s, 'frontLwr' + s], reach: 1.25 }, { bones: ['rearUpr' + s, 'rearLwr' + s, 'rearHorselink' + s], reach: -1.1 },
    ]).map(l => ({ reach: l.reach, bones: l.bones.map(n => ({ i: r.I(n), q: new THREE.Quaternion() })) }));
    const head = { i: r.I('head'), q: new THREE.Quaternion() }, tail = ['tail1', 'tail2', 'tail3', 'tail_04'].map(n => ({ i: r.I(n), q: new THREE.Quaternion() }));
    const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), look = new THREE.Quaternion();
    const turns = [], moves = [];
    for (const b of spine) moves[b.i] = new THREE.Vector3();
    const top = hipsAt.y * k + FERRET.r;                    // his back, at rest
    let t = 0, span = L, foot = 0;                          // foot: how far his paws are under the middle of him
    root.userData.span = L;
    root.userData.head = r.pin(new THREE.Group(), 'head');
    root.userData.head.position.copy(r.at('head')).add(new THREE.Vector3(0.04, 0.02, 0));
    root.userData.update = function (dt, pose) {
        t += dt;
        const target = pose === 'stretch' ? Math.max(L, root.userData.span) : L;
        span += (target - span) * Math.min(1, dt * 12);
        const K = Math.min(1, Math.max(0, (span - L) / 60)), len = len0 + (Math.max(0, span - headX * 0.4 - len0)) * K;
        // hind paws to the near edge (x = 0), and down until his back is level with the deck's walkway
        const x0 = -(hipsAt.x + reach / 2) * k;
        r.obj.position.set(x0 + (-hipsAt.x * k - x0) * K, foot * (1 - K) + (FERRET.backTop - 1 - top) * K + Math.sin(t * 40) * 0.4 * K, 0);
        spine.forEach((b, n) => {
            const u = n / 5;
            b.q.setFromAxisAngle(Z, (Math.cos(Math.PI * u) * -0.05 + Math.sin(t * 2.4 + u * 2) * 0.012) * (n ? 1 : 0));
            turns[b.i] = b.q;
            if (n) moves[b.i].set((len - len0) / 5 / k, 0, 0);
        });
        const sniff = pose === 'idle' || !pose ? Math.sin(t * 9) * 0.04 + Math.sin(t * 0.9) * 0.14 : 0;
        head.q.setFromAxisAngle(Y, -0.6 * K).multiply(look.setFromAxisAngle(Z, sniff - 0.1 * K));
        turns[head.i] = head.q;
        for (const l of legs) l.bones.forEach((b) => { b.q.setFromAxisAngle(Z, l.reach * K); turns[b.i] = K > 0.01 ? b.q : null; });
        tail.forEach((b, n) => { b.q.setFromAxisAngle(Y, Math.sin(t * 4 - n * 0.6) * (0.12 + n * 0.09)).multiply(look.setFromAxisAngle(Z, K * (0.5 + n * 0.25))); turns[b.i] = b.q; });
        const over = root.userData.stepped; root.userData.stepped = null;
        r.pose(dt, turns, pose === 'run' ? 'run' : null, over == null ? 1.1 : r.stride('run', over, dt, 2.6), null, moves);
    };
    root.userData.update(0.016, 'idle');
    root.updateMatrixWorld(true);
    foot = root.userData.foot = -new THREE.Box3().setFromObject(root, true).min.y;
    root.userData.update(0, 'idle');
    return root;
}
export function buildFerret() {
    const made = dressFerret();
    if (made) return made;
    const root = new THREE.Group();
    const rig = Grp(root);
    const CREAM = 0xF1DFB8, SABLE = 0x8C5E3E, DARK = 0x4E3226, MASK = 0x6A4532, PINK = 0xE79A97, EYE = 0x1E1414, BAND = 0xC9524A;
    const N = 16, R = FERRET.r;
    const segs = [];
    for (let i = 0; i < N; i++) {
        const g = Grp(rig);
        const belly = S(g, CREAM, 1, 1, 1, 0, 0, 0);
        const back = S(g, SABLE, 1, 1, 1, 0, 0, 0);
        segs.push({ g, belly, back });
    }
    // head
    const head = Grp(rig);
    const skull = Grp(head);
    S(skull, CREAM, 13, 11, 11.5, 0, 0, 0);
    S(skull, SABLE, 11, 8, 10.5, -3, 4.5, 0);                 // darker crown
    S(skull, CREAM, 9.5, 6.4, 7.6, 11, -2.4, 0);              // long snout
    S(skull, 0xFFF8EC, 6.6, 4.2, 6.2, 13, -4.6, 0);           // white chin
    S(skull, PINK, 2.6, 2.2, 3, 20, -1.6, 0);                 // nose
    S(skull, MASK, 6.5, 4.6, 11.9, 4.5, 1.8, 0);              // the bandit mask
    const eyes = [];
    for (const s of [-1, 1]) {
        const e = Grp(skull, 7.5, 2.6, s * 7.4);
        S(e, EYE, 2.8, 3, 2.2, 0, 0, 0);
        S(e, 0xFFFFFF, 0.9, 0.9, 0.6, 0.9, 1.2, s * 1.4);
        eyes.push(e);
        const ear = Grp(skull, -4, 8.5, s * 7.6);
        const er = S(ear, SABLE, 4.6, 4.2, 2.2, 0, 0, 0); er.rotation.x = s * 0.5;
        const ei = S(ear, PINK, 2.8, 2.6, 1.2, 0.6, 0, s * 0.9); ei.rotation.x = s * 0.5;
        // whiskers
        for (const k of [-1, 1]) Rod(skull, 0xFFF8EC, 0.35, [15, -2.5, s * 5], [19, -2.5 + k * 2.5, s * 14]).userData.noHull = true;
    }
    const grin = B(skull, 0x6A3A34, 6, 1, 6, 15, -6.6, 0);   // a determined little grin when he stretches
    grin.visible = false;
    // the red bandana at his neck
    const band = Grp(rig);
    const bandRing = Cy(band, BAND, 11.5, 13, 6, 0, 0, 0, 14); bandRing.rotation.z = Math.PI / 2;
    const knot = Co(band, BAND, 7, 12, 0, -10, 0, 10); knot.rotation.z = Math.PI;
    // legs: [segment index, z side, front?]
    const legs = [];
    for (const [front, side] of [[1, 1], [1, -1], [0, 1], [0, -1]]) {
        const p = Grp(rig);
        Cap(p, DARK, 3.4, FERRET.legH - 6, 0, -FERRET.legH / 2, 0);
        S(p, DARK, 4, 2.6, 4.4, 1.4, -FERRET.legH + 1, 0);
        p.userData = { front, side };
        legs.push(p);
    }
    // a bushy tail: a chain of tapering balls
    const tail = [];
    for (let i = 0; i < 5; i++) tail.push(S(rig, DARK, 6 - i * 0.7, 5.6 - i * 0.7, 5.6 - i * 0.7, 0, 0, 0));
    addOutlines(root);

    const st = { t: 0, span: FERRET.restLen, pose: 'idle' };
    root.userData.span = FERRET.restLen;
    root.userData.head = head;
    const P = [];                       // chain points, hind -> neck
    for (let i = 0; i < N; i++) P.push(new THREE.Vector3());
    root.userData.update = function (dt, pose) {
        st.t += dt;
        const t = st.t;
        pose = pose || 'idle';
        const target = pose === 'stretch' ? Math.max(FERRET.restLen, root.userData.span) : FERRET.restLen;
        st.span += (target - st.span) * Math.min(1, dt * 12);
        const len = st.span;
        const stretchK = Math.min(1, Math.max(0, (len - FERRET.restLen) / 60));   // 0 standing .. 1 fully a bridge
        // --- lay out the spine
        let runPh = 0;
        for (let i = 0; i < N; i++) {
            const u = i / (N - 1);
            let x, y;
            if (pose === 'run') {
                runPh = t * 15;
                const squash = 1 - 0.16 * Math.sin(runPh);
                x = (u - 0.5) * len * squash;
                y = FERRET.legH + R + Math.sin(Math.PI * u) * (6 + 12 * Math.max(0, Math.sin(runPh))) + Math.abs(Math.sin(runPh)) * 4;
            } else {
                // standing: a gentle hump; stretching: straight out from x=0 at deck level
                const sx = (u - 0.5) * len, sy = FERRET.legH + R + Math.sin(Math.PI * u) * 7 + (u > 0.8 ? (u - 0.8) * 30 : 0) + Math.sin(t * 2.4) * 0.8;
                const bx = u * len, by = R * 0.45 - Math.sin(Math.PI * u) * (2 + len * 0.008) + Math.sin(t * 40) * 0.5 * stretchK;
                x = sx + (bx - sx) * stretchK; y = sy + (by - sy) * stretchK;
            }
            P[i].set(x, y, 0);
        }
        // --- place the body segments along it, stretching each to keep him one long noodle
        const gapLen = len / (N - 1);
        for (let i = 0; i < N; i++) {
            const a = P[Math.max(0, i - 1)], b = P[Math.min(N - 1, i + 1)];
            const s = segs[i];
            s.g.position.copy(P[i]);
            s.g.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
            const taper = 1 - Math.pow(Math.abs(i / (N - 1) - 0.55) * 1.6, 3) * 0.35;
            const rx = Math.max(R * 0.95, gapLen * 0.78);
            const thin = 1 - stretchK * Math.min(0.25, (len - FERRET.restLen) / 2000);   // a long stretch thins him out
            s.belly.scale.set(rx, R * taper * thin, R * taper * thin * 0.95);
            s.back.scale.set(rx * 0.98, R * taper * thin * 0.72, R * taper * thin * 0.8);
            s.back.position.set(0, R * 0.36 * taper * thin, 0);
        }
        // --- head and bandana at the front
        const nk = P[N - 1], nk2 = P[N - 2];
        const dir = Math.atan2(nk.y - nk2.y, nk.x - nk2.x);
        head.position.set(nk.x + Math.cos(dir) * 13, nk.y + Math.sin(dir) * 13 + 4 * (1 - stretchK), 0);
        const sniff = pose === 'idle' ? Math.sin(t * 9) * 0.05 + Math.sin(t * 0.9) * 0.15 : 0;
        head.rotation.set(0, -0.75 * stretchK, dir * (1 - stretchK) * 0.6 + sniff + 0.18 * stretchK);
        skull.position.x = pose === 'idle' ? Math.sin(t * 9) * 0.5 : 0;
        grin.visible = stretchK > 0.6;
        for (const e of eyes) e.scale.y = stretchK > 0.6 ? 0.35 : (Math.sin(t * 1.7) > 0.985 ? 0.2 : 1);   // squints with effort, blinks otherwise
        band.position.set(nk.x + Math.cos(dir) * 2, nk.y + Math.sin(dir) * 2, 0);
        band.rotation.z = dir;
        // --- legs
        for (const p of legs) {
            const at = p.userData.front ? P[N - 3] : P[2];
            p.position.set(at.x, at.y - R * 0.55, p.userData.side * R * 0.6);
            let rz;
            if (pose === 'run') rz = Math.sin(runPh + (p.userData.front ? 0 : Math.PI)) * 0.9 + (p.userData.side > 0 ? 0.15 : 0);
            else rz = 0;
            // stretching: hind paws reach back to grip the near edge, front paws forward to the far one
            const reach = p.userData.front ? 0.95 : -0.95;
            p.rotation.z = rz + (reach - rz) * stretchK;
        }
        // --- tail: curls up behind him standing, hangs down into the gap when he's a bridge
        let tx = P[0].x, ty = P[0].y;
        for (let i = 0; i < tail.length; i++) {
            const wag = Math.sin(t * (pose === 'run' ? 16 : 4) - i * 0.6) * (0.25 + i * 0.05);
            const ang = (Math.PI + 0.35 + wag) * (1 - stretchK) + (-Math.PI / 2 - 0.25 + wag * 0.3) * stretchK;
            tx += Math.cos(ang) * 8; ty += Math.sin(ang) * 8;
            tail[i].position.set(tx, ty, 0);
        }
    };
    root.userData.update(0.016, 'idle');
    return root;
}

// ------------------------------------------------------------------ assist HUD
// The ferret's face in the corner with a cooldown ring that fills back up.
// set(frac) 0..1 (1 = ready); it pulses and shows a key hint when ready.
export function makeAssistHUD(faceURL, keyLabel) {
    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;left:24px;bottom:24px;width:96px;height:96px;border-radius:50%;z-index:30;pointer-events:none;';
    el.innerHTML = `<div class="ring" style="position:absolute;inset:0;border-radius:50%;"></div>
        <img src="${faceURL || ''}" style="position:absolute;inset:8px;width:80px;height:80px;border-radius:50%;object-fit:cover;background:#F7E3A9;border:3px solid #5E2C2C;box-sizing:border-box;">
        <div class="key" style="position:absolute;right:-8px;bottom:-6px;padding:2px 8px;border-radius:8px;background:#5E2C2C;color:#F7E3A9;font:bold 15px 'Lilita One',sans-serif;">${keyLabel || 'F'}</div>`;
    const ring = el.querySelector('.ring'), img = el.querySelector('img'), key = el.querySelector('.key');
    let last = -1;
    el.set = (frac) => {
        frac = Math.max(0, Math.min(1, frac));
        const ready = frac >= 1;
        if (Math.abs(frac - last) < 0.002 && ready === (last >= 1)) return;
        last = frac;
        ring.style.background = ready ? '#F2C14E' : `conic-gradient(#7CC2A0 ${frac * 360}deg, rgba(94,44,44,0.55) 0)`;
        ring.style.boxShadow = ready ? '0 0 16px 4px rgba(242,193,78,0.8)' : 'none';
        img.style.filter = ready ? 'none' : 'grayscale(0.85) brightness(0.8)';
        key.style.opacity = ready ? 1 : 0.35;
    };
    el.setFace = (url) => { img.src = url; };
    el.set(1);
    return el;
}

// Render the ferret's face to an image (for the HUD and codec dialogue).
export function ferretPortrait(renderer, size) {
    size = size || 256;
    const m = buildFerret();
    m.userData.update(0.016, 'idle');
    const ps = new THREE.Scene();
    ps.background = new THREE.Color(0xF7E3A9);
    ps.add(new THREE.AmbientLight(0xffffff, 1.2));
    const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(1, 1, 2); ps.add(dl);
    m.rotation.y = -1.1;
    ps.add(m);
    m.updateMatrixWorld(true);
    const headPos = new THREE.Vector3(); m.userData.head.getWorldPosition(headPos);
    const pc = new THREE.PerspectiveCamera(30, 1, 1, 2000);
    pc.position.set(headPos.x + 14, headPos.y + 6, headPos.z + 95); pc.lookAt(headPos.x + 2, headPos.y + 1, headPos.z);
    const rt = new THREE.WebGLRenderTarget(size, size);
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    renderer.setRenderTarget(rt);
    renderer.render(ps, pc);
    const px = new Uint8Array(size * size * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
    renderer.setRenderTarget(null);
    rt.dispose();
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d'), img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    ctx.putImageData(img, 0, 0);
    m.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
    return c.toDataURL();
}

// ------------------------------------------------------------------ dev preview
// Spans scroll by with a gap every few spans; the ferret hops off the dog,
// stretches across each gap, and the dog walks over him.
export function buildBridgePreview(dog, renderer) {
    const group = new THREE.Group();
    const river = buildRiver();
    group.add(river);
    // clouds
    for (let i = 0; i < 8; i++) {
        const c = Grp(group, -5000 + i * 1400, 700 + (i % 3) * 220, -7000);
        for (let j = 0; j < 4; j++) S(c, 0xF4ECCE, 120 + j * 10, 70, 60, j * 130 - 200, (j % 2) * 20, 0);
    }
    const seq = [null, null, [-180, 180], null, null, [-120, 330], null, [-260, 120], null];
    const spans = [];
    let k = 0, cursor = -BRIDGE.span * 2;
    const add = () => {
        const g = seq[k % seq.length];
        const s = buildBridgeSpan({ gap: g, seed: k + 3 });
        s.position.x = cursor + BRIDGE.span / 2;
        cursor += BRIDGE.span; k++;
        group.add(s); spans.push(s);
    };
    while (cursor < BRIDGE.span * 3) add();
    // a banner plane crossing the sky now and then, with a new line each pass
    const plane = buildBannerPlane(pickBannerLine());
    plane.rotation.set(0.12, -0.45, 0.04);
    group.add(plane);
    const fly = { x: -1700, n: 0 };
    const ferret = buildFerret();
    ferret.scale.setScalar(1);
    group.add(ferret);
    const dogX = -560;
    dog.position.set(dogX, GROUND_Y, 0);
    dog.rotation.y = -0.3;
    group.add(dog);
    const hud = makeAssistHUD(renderer ? ferretPortrait(renderer) : '', 'F');
    document.body.appendChild(hud);
    hud.style.pointerEvents = 'auto'; hud.style.cursor = 'pointer';
    hud.addEventListener('pointerdown', () => { sfx.unlock(); sfx.squiggly('chat'); });   // tap him to hear him chatter
    const COOL = 8;                          // preview only (the real one is ~15 s)
    const fs = { mode: 'ride', cool: COOL, span: null, x: dogX };
    const speed = 210;
    return {
        group,
        update(dtSec) {
            const dx = speed * dtSec;
            for (const s of spans) s.position.x -= dx;
            cursor -= dx;
            if (spans[0].position.x < -BRIDGE.span * 2.5) { const s = spans.shift(); group.remove(s); s.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); }
            while (cursor < BRIDGE.span * 3) add();
            river.userData.update(dtSec, dx);
            fly.x += 260 * dtSec;
            if (fly.x > 2600) { fly.x = -2000; fly.n++; plane.userData.setLine(pickBannerLine()); }
            plane.position.set(fly.x, 330 + Math.sin(fly.x / 300) * 20, -1500);
            plane.userData.update(dtSec);
            dog.userData.update && dog.userData.update(dtSec, 'walk');
            const onFerret = fs.mode === 'bridge' && dogX > ferret.position.x - 20 && dogX < ferret.position.x + ferret.userData.span + 20;
            dog.position.y += ((onFerret ? GROUND_Y + FERRET.backTop : GROUND_Y) - dog.position.y) * Math.min(1, dtSec * 20);
            // the next gap ahead of the dog
            let gap = null;
            for (const s of spans) if (s.userData.gap) { const g0 = s.position.x + s.userData.gap[0], g1 = s.position.x + s.userData.gap[1]; if (g1 > dogX - 60) { gap = { g0, g1, s }; break; } }
            if (fs.cool < COOL && fs.cool + dtSec >= COOL) sfx.squiggly('ready');
            fs.cool = Math.min(COOL, fs.cool + dtSec);
            if (fs.mode === 'ride') {
                ferret.position.set(dogX - 14, GROUND_Y + 84, 14); ferret.scale.setScalar(0.6); ferret.rotation.y = -0.3;
                ferret.userData.update(dtSec, 'idle');
                if (gap && fs.cool >= COOL && gap.g0 - dogX < 420) { fs.mode = 'dash'; fs.gap = gap; fs.cool = 0; fs.x = dogX; sfx.squiggly('go'); }
            } else if (fs.mode === 'dash') {
                ferret.scale.setScalar(1);
                fs.x += 900 * dtSec;
                const near = fs.gap.s.position.x + fs.gap.s.userData.gap[0] - 10;
                ferret.position.set(Math.min(fs.x, near), GROUND_Y, 6); ferret.rotation.y = 0;
                ferret.userData.update(dtSec, 'run');
                if (fs.x >= near) { fs.mode = 'bridge'; fs.held = 0; sfx.squiggly('stretch'); }
            } else if (fs.mode === 'bridge') {
                const g = fs.gap.s.userData.gap, sx = fs.gap.s.position.x;
                ferret.position.set(sx + g[0] - 10, GROUND_Y, 6);
                ferret.userData.span = g[1] - g[0] + 26;
                ferret.userData.update(dtSec, 'stretch');
                if (sx + g[1] < dogX - 140) fs.mode = 'home';
            } else if (fs.mode === 'home') {
                ferret.userData.update(dtSec, 'run');
                ferret.rotation.y = 0;
                ferret.position.x += 700 * dtSec - dx;
                if (ferret.position.x > dogX - 30) { fs.mode = 'ride'; sfx.squiggly('happy'); }
            }
            hud.set(fs.cool / COOL);
        },
        dispose() { hud.remove(); },
    };
}
