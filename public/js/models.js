// Procedural 3D versions of the Corginite Crisis cast, each with its own
// code-driven animation. Units are the game's pixel units (the 1600x900 play field).
import * as THREE from 'three';
import { PAL, toon, noOutline, G, S, B, Cy, Co, Cap, Tor, Rod, Decal, shade, addOutlines, mergeStill, skinnedOutlineMaterial } from './toon.js';
import { droneDecalTex, lizardLogoTex, logoBadgeTex, strapsTex, envelopeTex, tennisTex } from './textures.js';
import { meshy, meshySize } from './meshy.js';
import { rig as meshyRig, hasRig, strip, turned, patch, sash, patchMaterial } from './rigged.js';

const lerp = (a, b, k) => a + (b - a) * k;
function approach(obj, key, target, k) { obj[key] = lerp(obj[key], target, k); }

// Scale a model so its rest pose fits a target box; bottom-center origin.
function fitBottom(root, rig, maxW, maxH) {
    rig.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rig);
    const size = box.getSize(new THREE.Vector3());
    const s = Math.min(maxW / size.x, maxH / size.y);
    rig.scale.setScalar(s);
    rig.position.x = -((box.min.x + box.max.x) / 2) * s;
    rig.position.y = -box.min.y * s;
    rig.position.z = -((box.min.z + box.max.z) / 2) * s;
    root.userData.fitScale = s;
    return s;
}

// ---------------------------------------------------------------- CORGI
// opts.lane: Corgi Lane, star reporter for The Weekly Galaxy. Same corgi,
// no cape or mask, a big black wig, red lipstick and pearls.
// opts: lane (Corgi Lane: wig, lashes, no cape), or plain (an ordinary corgi:
// no mask or cape, for others to dress up through userData.head / body), with
// fur / cream colours. who: 'chief', 'timmy' or 'kent', the rest of the newsroom, who have
// Meshy models of their own (userData.made says it's there; if not, it's the plain corgi). userData.update(dt, state) also takes 'talk' (standing, chattering).
export function buildCorgi(opts) {
    opts = opts || {};
    const plain = !!opts.plain || !!opts.who;
    const lane = !!opts.lane || plain;          // plain corgis share Lane's build: no mask, no cape
    const root = new THREE.Group();
    const rig = G(root);
    const O = opts.fur || PAL.corgOrange, CR = opts.cream || PAL.corgCream;
    const body = G(rig, 0, 46, 0);
    S(body, O, 58, 30, 29, 0, 0, 0);
    S(body, CR, 48, 19, 25, 6, -12, 0);
    S(body, O, 30, 23, 27, -32, 5, 0);
    S(body, CR, 24, 25, 26, 42, 1, 0);
    S(body, CR, 20, 22, 25, -50, -3, 0);

    const head = G(body, 60, 26, 0);
    S(head, O, 22, 21, 21, 0, 0, 0);
    S(head, CR, 16, 13, 18, 8, -8, 0);
    S(head, CR, 7, 13, 5, 12, 4, 0).rotation.z = -0.5; // white blaze
    S(head, CR, 15, 9, 10, 23, -7, 0);
    S(head, PAL.nose, 4.5, 4, 4.5, 37, -4, 0);
    S(head, 0x7A3B3B, 10, 4, 7, 22, -13, 0);
    const tongue = S(head, PAL.tongue, 6, 2.4, 4.5, 24, -16, 0);
    const maskTails = [];
    if (!lane) {
        // superhero mask
        S(head, PAL.cape, 23.6, 8, 22.7, 3, 6, 0);
        for (const s of [-1, 1]) {
            S(head, 0xFFF6E0, 4.4, 4.4, 2.6, 15, 6, s * 17.6);
            S(head, PAL.dark, 2.4, 2.8, 1.6, 17.5, 6, s * 19.4);
            const tg = G(head, -22, 8, s * 3);
            B(tg, PAL.cape, 14, 4, 1.6, -7, 0, 0);
            maskTails.push(tg);
        }
        S(head, PAL.cape, 5, 5, 5, -21, 8, 0);
    } else if (plain) {
        for (const s of [-1, 1]) {
            S(head, 0xFFF6E0, 4.4, 4.4, 2.6, 15, 6, s * 17.6);
            S(head, PAL.dark, 2.4, 2.8, 1.6, 17.5, 6, s * 19.4);
        }
    } else {
        // eyes with big lashes and blue eyeshadow
        for (const s of [-1, 1]) {
            S(head, 0x8FC3E8, 5, 3.2, 2.4, 14, 8.8, s * 17.3);
            S(head, 0xFFF6E0, 4.4, 4.4, 2.6, 15, 6, s * 17.6);
            S(head, PAL.dark, 2.4, 2.8, 1.6, 17.5, 6, s * 19.4);
            for (let i = 0; i < 3; i++) {
                const l = B(head, PAL.dark, 1.2, 6, 1, 12 + i * 3.2, 11.5, s * 19.6);
                l.rotation.z = -0.5 + i * 0.35;
            }
        }
        // red lipstick, a bit overdone
        S(head, 0xD0283E, 12, 3.4, 8.4, 24, -11.4, 0);
        S(head, 0xE8435A, 9, 2.6, 7, 25, -14.6, 0);
        // the wig: a big black bouffant with a flip at the ends
        const WIG = 0x3B3236, WIG_DK = 0x272123;
        const wig = G(head, -4, 16, 0);
        S(wig, WIG, 26, 18, 25, 0, 6, 0);
        S(wig, WIG, 20, 15, 20, 5, 16, 0);
        S(wig, WIG_DK, 9, 7, 8, 18, 10, 0);
        for (const s of [-1, 1]) {
            S(wig, WIG, 13, 26, 10, -8, -12, s * 20);
            S(wig, WIG_DK, 10, 7, 9, -6, -34, s * 22).rotation.x = s * 0.5;
            S(wig, WIG, 12, 11, 10, 10, 4, s * 18);
        }
        S(wig, WIG, 18, 24, 16, -18, -6, 0);
        // a pink bow on top
        const bow = G(wig, 2, 26, 0);
        for (const s of [-1, 1]) { const lb = Co(bow, 0xF08AB0, 6, 13, 0, 0, s * 6, 8); lb.rotation.x = s * Math.PI / 2; }
        S(bow, 0xE06A98, 3.4, 3.4, 3.4, 0, 0, 0);
    }
    const ears = [];
    for (const s of [-1, 1]) {
        const eg = G(head, -2, 15, s * 10);
        eg.rotation.x = s * 0.28;
        const e = Co(eg, O, 10, 30, 0, 14, 0, 14); e.scale.z = 0.55;
        const ei = Co(eg, CR, 6, 19, 1.5, 11, 0, 12); ei.scale.z = 0.4;
        ears.push(eg);
        if (lane && !plain) eg.visible = false;   // tucked under the wig
    }
    // collar + tag
    const collar = Tor(body, lane ? 0xFFF8EE : PAL.cape, 15, lane ? 3.4 : 2.6, 44, 12, 0); collar.rotation.y = Math.PI / 2; collar.rotation.x = 0.35;
    const tag = Cy(body, 0xEBD188, 4.5, 4.5, 2, 52, -4, 0); tag.rotation.z = Math.PI / 2;
    if (lane) tag.visible = false;
    if (plain) collar.visible = false;

    const legs = [];
    for (const [lx, lz, front] of [[38, 13, 1], [38, -13, 1], [-38, 13, 0], [-38, -13, 0]]) {
        const p = G(body, lx, -16, lz);
        Cap(p, O, 7.5, 10, 0, -6, 0);
        Cap(p, CR, 6.5, 8, 0, -17, 0);
        S(p, CR, 8.5, 5, 8, 3, -26, 0);
        p.userData = { front, side: lz > 0 ? 1 : -1 };
        legs.push(p);
    }

    // Cape: a strip of geometry rebuilt each frame so it can drape and stream.
    const capeSegU = 12, capeSegV = 6;
    const capeGeo = new THREE.PlaneGeometry(1, 1, capeSegU, capeSegV);
    const capeMat = toon(PAL.cape, { side: THREE.DoubleSide, unique: true });
    capeMat.userData.outlineParameters = { thickness: 0.004 };
    const cape = new THREE.Mesh(capeGeo, capeMat);
    if (!lane) body.add(cape);
    const capeUV = capeGeo.attributes.uv;

    fitBottom(root, rig, 150, 106);

    const st = { t: 0, pitch: 0, bodyY: 46, stretch: 1, stream: 0.3, legFrontRot: 0, legBackRot: 0, swing: 0, headRot: 0, earBack: 0, capeAmp: 2 };
    let neck = [38, 40, 31];     // where the cape starts: x, height, half-width
    function updateCape(t) {
        const pos = capeGeo.attributes.position;
        const L = 104;
        for (let i = 0; i < pos.count; i++) {
            const u = capeUV.getX(i), v = 1 - capeUV.getY(i);
            const phi = (v * 2.5 - 0.75) * (1 - st.stream * 0.3);
            const R = neck[2] + 12 * u;
            const wave = Math.sin(t * (6 + st.stream * 10) - u * 5 + v * 1.3) * st.capeAmp * u;
            const lift = st.stream * u * 30;
            const x = neck[0] - u * L;
            const ridge = neck[1] - 4 * u + lift - (1 - st.stream) * u * u * 14;
            const y = ridge + (Math.cos(phi) - 1) * R + wave;
            const z = Math.sin(phi) * R + Math.sin(t * 9 - u * 4) * st.capeAmp * 0.4 * u;
            pos.setXYZ(i, x, y, z);
        }
        pos.needsUpdate = true;
        capeGeo.computeVertexNormals();
        capeGeo.computeBoundingSphere();
    }

    root.userData.update = function (dt, state) {
        st.t += dt;
        const t = st.t;
        const k = Math.min(1, dt * 12);
        let pitch = 0, bob = 0, stretch = 1, stream = 0.25, capeAmp = 2, earBack = 0;
        let fl = 0, bl = 0, swing = 0, swingAmp = 0, tail = 0;
        switch (state) {
            case 'walk':
                swingAmp = 0.75; bob = Math.abs(Math.sin(t * 14)) * 4; stream = 0.55; capeAmp = 4; earBack = 0.2;
                break;
            // in the air every leg trails back behind the corgi, superhero style
            case 'jump':
                pitch = 0.12; fl = -1.35; bl = -1.25; stream = 0.95; capeAmp = 6; earBack = 0.6;
                swingAmp = 0.08;
                break;
            case 'dive':
                pitch = -0.45; fl = -1.45; bl = -1.35; stream = 1.0; capeAmp = 7; earBack = 0.9;
                swingAmp = 0.06;
                break;
            case 'dash':
                pitch = 0; fl = -1.5; bl = -1.45; stretch = 1.15; stream = 1.0; capeAmp = 3; earBack = 1;
                break;
            case 'fall':
                pitch = -0.08; fl = -1.25; bl = -1.15; stream = 0.8; capeAmp = 5; earBack = 0.4;
                swingAmp = 0.1;
                break;
            case 'bite':
                pitch = -0.2; fl = -1.2; bl = -1.1; stream = 0.8; capeAmp = 6; earBack = 0.6;
                break;
            default: // stand / idle
                bob = Math.sin(t * 3) * 1.2; stream = 0.2; capeAmp = 2.5;
        }
        approach(st, 'pitch', pitch, k);
        approach(st, 'stretch', stretch, k);
        approach(st, 'stream', stream, k * 0.6);
        approach(st, 'capeAmp', capeAmp, k);
        approach(st, 'earBack', earBack, k);
        approach(st, 'legFrontRot', fl, k);
        approach(st, 'legBackRot', bl, k);
        approach(st, 'swing', swingAmp, k);
        body.rotation.z = st.pitch;
        body.position.y = 46 + bob;
        body.scale.x = st.stretch;
        for (const p of legs) {
            const ph = (p.userData.front ? 0 : Math.PI) + (p.userData.side > 0 ? 0 : Math.PI * 0.85);
            const base = p.userData.front ? st.legFrontRot : st.legBackRot;
            p.rotation.z = base + Math.sin(t * 14 + ph) * st.swing;
        }
        head.rotation.z = -st.pitch * 0.6 + Math.sin(t * 2.2) * 0.04 + (state === 'talk' ? Math.sin(t * 13) * 0.09 + Math.sin(t * 5.3) * 0.05 : 0);
        for (const e of ears) e.rotation.z = st.earBack * 0.9 + Math.sin(t * 7 + e.position.z) * 0.04;
        for (const m of maskTails) m.rotation.z = Math.sin(t * 15 + m.position.z) * 0.3 * (0.3 + st.stream);
        tongue.position.y = -16 + Math.sin(t * 16) * 0.8;
        tongue.rotation.z = Math.sin(t * 9) * 0.15;
        tag.rotation.x = Math.sin(t * 8) * 0.3;
        if (!lane) updateCape(t);
    };
    root.userData.head = head; root.userData.body = body; root.userData.cape = cape;
    if (!lane && dressDog('corgi', root, rig, 150, 106, { body, head, legs, ears, keep: [cape] })) neck = [30, 24, 27];
    const own = opts.who || (opts.lane ? 'lane' : null);
    if (own) root.userData.made = dressDog(own, root, rig, 150, 122, { body, head, legs, ears, rate: 1 });
    if (opts.who === 'kent' && !root.userData.made) {       // glasses and a tie will have to do
        for (const s of [-1, 1]) { const g = Tor(head, PAL.dark, 6, 1.4, 16.6, 6, s * 19.4); g.rotation.y = s > 0 ? 0.64 : Math.PI - 0.64; }
        B(body, 0xD0283E, 3.5, 22, 8, 65.5, -6, 0).rotation.z = 0.15;
    }
    root.userData.update(0.016, 'stand');
    addOutlines(root);
    return root;
}

// ---------------------------------------------------------------- DRONES
// Built in final pixel units with origin at the TOP-CENTER of its gameplay box.
// bodyTop: distance from box top to the deck the corgi stands on.
// Variants: a-e (original decals), f siren, g hexacopter, h claw, i spy-camera, j parcel hauler
const DRONE_STYLE = {
    f: { body: 0xEDE6D2, stripe: 0x3E4F7A },
    g: { body: 0xCFE0C8, stripe: 0x5E8C7C, arms: 6 },
    h: { body: 0xF3E2AE, stripe: 0x8D4645 },
    i: { body: 0xB8B4AC, stripe: 0x3A2222 },
    j: { body: 0xC9A06A, stripe: 0xE8D8A8 },
};
// where things are on the Meshy drone: its feet (y, from the deck the corgi stands on), and
// the four shafts its rotors spin on
const DRONE_SHELL = { y: -90, z: -7.6, rotors: [[-77, 57], [71, 59], [-80, -61], [79, -73]] };
const droneTints = new Map();
function droneTint(mat, body) {
    if (!droneTints.has(body)) {
        const c = new THREE.Color(body), base = new THREE.Color(PAL.droneCream), m = mat.clone();
        m.color.setRGB(Math.min(1.1, c.r / base.r), Math.min(1.1, c.g / base.g), Math.min(1.6, c.b / base.b));
        m.userData.cached = true;
        droneTints.set(body, m);
    }
    return droneTints.get(body);
}
// The logo laid on one side of the body, following its curve. (x, y): the middle of the
// picture, seen from that side; turn: 0 front, then on round to the left, back and right.
const logoGeo = new Map(), droneRay = new THREE.Raycaster();
function droneLogo(g, shell, tex, w, h, x, y, turn, lift = 1.2) {
    const k = [w, h, x, y, turn].join();
    if (!logoGeo.has(k)) {
        const geo = new THREE.PlaneGeometry(w, h, 8, 6), p = geo.attributes.position, holder = new THREE.Group(), v = new THREE.Vector3(), d = new THREE.Vector3(0, 0, -1);
        const at = shell.parent; if (at) at.remove(shell);
        holder.rotation.y = -turn * Math.PI / 2; holder.updateMatrixWorld(true); shell.updateMatrixWorld(true);
        d.applyQuaternion(holder.quaternion);
        const body = shell.children[0], z = [];
        for (let i = 0; i < p.count; i++) {
            droneRay.set(v.set(p.getX(i) + x, p.getY(i) + y, 150).applyMatrix4(holder.matrixWorld), d);
            // (the first thing hit can be an arm: take the body, which is never as far out)
            const hit = droneRay.intersectObject(body, false).map(q => 150 - q.distance).find(q => q < (turn % 2 ? 70 : 60));
            z.push(hit === undefined ? null : hit);
        }
        const far = Math.max(...z.filter(q => q !== null)), low = Math.min(...z.filter(q => q !== null && q > far - 9));
        for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + x, p.getY(i) + y, (z[i] === null || z[i] < low ? low : z[i]) + lift);
        geo.computeVertexNormals();
        geo.userData.shared = true;
        logoGeo.set(k, geo);
        if (at) at.add(shell);
    }
    const m = Decal(g, tex, w, h, 0, 0, 0);
    m.geometry = logoGeo.get(k);
    m.userData.noHull = true;
    m.rotation.y = -turn * Math.PI / 2;
    return m;
}
// a rotor like the drawing's: a hoop with three blades
let rotorMade = null;       // built once, then copied (every drone has four)
function rotor(parent, x, y, z) {
    if (!rotorMade) {
        rotorMade = mergeStill(addOutlines(makeRotor(null, 0, 0, 0)));
        rotorMade.traverse(o => { if (o.geometry) o.geometry.userData.shared = true; });
    }
    const p = rotorMade.clone();
    p.position.set(x, y, z);
    p.rotation.y = Math.random() * 6;
    parent.add(p);
    return p;
}
function makeRotor(parent, x, y, z) {
    const p = G(parent, x, y, z);
    const hoop = Tor(p, PAL.prop, 23, 1.6, 0, 0, 0); hoop.rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) { const b = G(p); b.rotation.y = i * Math.PI * 2 / 3; const f = Cy(b, PAL.prop, 6.5, 6.5, 22, 11, 0, 0, 3); f.rotation.z = Math.PI / 2; f.scale.set(0.12, 1, 0.8); }
    S(p, PAL.droneTeal, 3.4, 4.5, 3.4, 0, 1, 0);
    return p;
}
function buildDroneCore(parent, variant, bodyTop) {
    const g = G(parent, 0, -bodyTop, 0);
    const shell = meshy('drone');           // the original drawing of the drone, in the round
    const BW = shell ? 124 : 112, BH = shell ? 60 : 56, BD = shell ? 78 : 70;
    const sty = DRONE_STYLE[variant] || { body: PAL.droneCream, stripe: PAL.droneRed };
    const extras = { lights: [], claw: null, eye: null };
    if (shell) {
        if (DRONE_STYLE[variant]) shell.traverse(o => { if (o.isMesh && !o.userData.isHull) o.material = droneTint(o.material, sty.body); });
        shell.position.set(0, DRONE_SHELL.y, DRONE_SHELL.z);
        g.add(shell);
    } else {
        B(g, sty.body, BW, BH, BD, 0, -BH / 2, 0);
        B(g, sty.stripe, BW + 1.5, 7, BD + 1.5, 0, -BH + 14, 0);
    }
    const dt = droneDecalTex(DRONE_STYLE[variant] ? 'a' : variant);
    if (shell) {        // the logo on every side (over the straps, on the tied-up kind)
        if (variant === 'c') for (let t = 0; t < 4; t++) droneLogo(g, shell, strapsTex(), t % 2 ? 62 : 96, 46, 0, -BH / 2 + 3, t, 0.5);
        droneLogo(g, shell, dt, 54, 39.5, variant === 'i' ? 22 : 0, -BH / 2 + 5, 0);
        droneLogo(g, shell, dt, 46, 34, 0, -BH / 2 + 5, 1);
        droneLogo(g, shell, dt, 54, 39.5, 0, -BH / 2 + 5, 2);
        droneLogo(g, shell, dt, 46, 34, 0, -BH / 2 + 5, 3);
    } else if (variant !== 'i') Decal(g, dt, 58, 42, -22, -BH / 2 + 3, BD / 2 + 0.9);
    if (!shell) Decal(g, dt, 50, 37, -BW / 2 - 0.9, -BH / 2 + 3, 0).rotation.y = -Math.PI / 2;
    if (variant === 'c' && !shell) { // tied up with straps
        const strap = 0xA0554C;
        B(g, strap, 6, BH + 2, BD + 3, -18, -BH / 2, 0);
        B(g, strap, BW + 3, 6, BD + 3, 0, -BH / 2 - 4, 0);
        const x1 = B(g, strap, 6, 70, 2, -22, -BH / 2, BD / 2 + 1.5); x1.rotation.z = 0.7;
        const x2 = B(g, strap, 6, 70, 2, -22, -BH / 2, BD / 2 + 1.5); x2.rotation.z = -0.7;
    } else if (variant === 'f') { // siren light bar on the front edge
        B(g, 0x3A2A2A, 40, 5, 12, -30, 2, 22);
        const red = toon(0xE0453A, { emissive: 0xE0453A, emissiveIntensity: 0.2, unique: true });
        const blue = toon(0x4A7AD9, { emissive: 0x4A7AD9, emissiveIntensity: 0.2, unique: true });
        extras.lights.push(S(g, red, 8, 6, 6, -40, 8, 22).material, S(g, blue, 8, 6, 6, -20, 8, 22).material);
    } else if (variant === 'h') { // grabber claw
        const claw = G(g, 0, -BH - 2, 0);
        Rod(claw, 0x6B6B6B, 3, [0, 0, 0], [0, -26, 0]);
        Cy(claw, 0x6B6B6B, 8, 8, 6, 0, -28, 0);
        const fingers = [];
        for (let i = 0; i < 3; i++) {
            const f = G(claw, 0, -30, 0); f.rotation.y = i * Math.PI * 2 / 3;
            const seg = G(f, 6, 0, 0);
            Rod(seg, 0x8A8A8A, 2, [0, 0, 0], [6, -16, 0]);
            Rod(seg, 0x8A8A8A, 2, [6, -16, 0], [0, -26, 0]);
            fingers.push(seg);
        }
        extras.claw = fingers;
    } else if (variant === 'i') { // spy camera eye: creepy red pupil
        const cam = G(g, shell ? -16 : 0, 0, shell ? -3 : 0);
        Cy(cam, 0x2E2A2A, 20, 22, 14, -20, -BH / 2, BD / 2 + 6).rotation.x = Math.PI / 2;
        S(cam, 0xD9E6EE, 15, 15, 6, -20, -BH / 2, BD / 2 + 13);
        const pupil = toon(0xE0453A, { emissive: 0xE0453A, emissiveIntensity: 0.9, unique: true });
        extras.eye = S(cam, pupil, 6, 6, 3, -20, -BH / 2, BD / 2 + 18);
        if (!shell) B(g, 0x2E2A2A, 6, 6, 40, 30, 0, 0);
    } else if (variant === 'j') { // hauling a taped parcel
        if (!shell) { B(g, 0xE8D8A8, BW + 2, 10, BD + 2, 0, -BH / 2, 0); B(g, 0xE8D8A8, 10, BH + 1, BD + 2, 20, -BH / 2, 0); }
        const p = G(g, 0, -BH - 26, 0);
        B(p, 0xC9A06A, 70, 34, 50, 0, 0, 0);
        B(p, 0xE8D8A8, 71, 6, 51, 0, 0, 0);
        Rod(g, 0x6B4B44, 1.5, [-30, -BH, 20], [-30, -BH - 10, 20]);
        Rod(g, 0x6B4B44, 1.5, [30, -BH, -20], [30, -BH - 10, -20]);
    }
    // legs (the parcel and claw drones carry cargo instead)
    if (variant !== 'j' && !shell) {
        for (const [lx, lz] of [[-42, 24], [42, 24], [-42, -24], [42, -24]]) {
            const l = B(g, sty.body, 9, 22, 9, lx, -BH - 9, lz);
            l.rotation.z = lx > 0 ? -0.18 : 0.18;
        }
    }
    // arms + rotors
    const props = [];
    if (shell) for (const [x, z] of DRONE_SHELL.rotors) props.push(rotor(g, x, 6, z));
    const armSpots = shell ? [] : [[-1, 1], [1, 1], [-1, -1], [1, -1]];
    if (sty.arms === 6) armSpots.push([0, 1.6], [0, -1.6]);
    for (const [ax, az] of armSpots) {
        const sx = ax * 44, sz = az * 26, mx = ax * 80, mz = az * 30;
        if (shell) {        // the six-armed kind's extra pair
            const x = az * 88;
            Rod(g, PAL.droneTeal, 6, [az * 50, -10, -3], [x, -8, -3]); B(g, PAL.droneTeal, 14, 26, 14, x, -13, -3); Cy(g, PAL.prop, 9, 9, 6, x, 2, -3);
            props.push(rotor(g, x, 9, -3));
            continue;
        }
        Rod(g, PAL.droneTeal, 6, [sx, -6, sz], [mx, 14, mz]);
        B(g, PAL.droneTeal, 14, 26, 14, mx, 10, mz);
        Cy(g, PAL.droneTeal, 6, 6, 10, mx, 26, mz);
        const p = G(g, mx, 32, mz);
        S(p, PAL.prop, 4.5, 4.5, 4.5);
        for (const r of [0, Math.PI / 2]) {
            const blade = B(p, PAL.prop, 46, 2.2, 8.5, 0, 0, 0);
            blade.rotation.y = r;
        }
        p.rotation.y = Math.random() * 6;
        props.push(p);
    }
    return { core: g, props, extras };
}

export const DRONE_ASPECT = { a: 0.548, b: 0.548, c: 0.548, d: 0.548, e: 0.548, 3: 1.091, 4: 1.9, f: 0.548, g: 0.548, h: 0.548, i: 0.548, j: 0.548 };

// ------------------------------------------------------------------ THE DESERT'S FLIERS
// Horus falcons, a sacred ibis and scarabs, where the city has drones; w is the size of a drone, for scale.
export const FLIERS = ['falcon', 'falconnight', 'ibis', 'scarab', 'scarabgreen', 'scarabred'];
export const isScarab = (id) => String(id).startsWith('scarab');
for (const id of FLIERS) DRONE_ASPECT[id] = isScarab(id) ? 0.72 : 0.548;
let gauze = null;
function buildFlier(id, w) {
    const model = meshy(id);
    if (!model) return null;
    const root = new THREE.Group(), rig = G(root), bug = isScarab(id), k = w / (bug ? 153 : 213), h = w * DRONE_ASPECT[id];
    rig.scale.setScalar(k); rig.position.y = -h / 2;
    const body = G(rig); body.rotation.order = 'YXZ';
    body.rotation.set(0.3, -0.85, 0);       // three-quarters on, tipped a little so that the wings show
    const [, sy, sz] = meshySize(id);
    model.position.y = -sy / 2; body.add(model);
    const flaps = [], wings = [];
    model.traverse(o => { if (o.isMesh && o.morphTargetInfluences) flaps.push(o); });
    if (bug) {          // the thin wings under the shell, a blur
        gauze = gauze || noOutline(new THREE.MeshBasicMaterial({ color: 0xFFF3CF, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
        gauze.userData.cached = true;
        for (const s of [-1, 1]) {
            const hinge = G(body, s * 12, sy * 0.12, -sz * 0.08);
            const f = S(hinge, gauze, 44, 1.2, 17, s * 42, 0, -12); f.rotation.y = s * 0.35; f.userData.noHull = true;
            wings.push({ hinge, s });
        }
    }
    let t = Math.random() * 9;
    const rate = bug ? 1 : id === 'ibis' ? 7.5 : 8.5;
    root.userData.props = [];
    root.userData.update = (dt, state) => {
        const falling = state === 'falling';
        t += dt * (falling ? 2.4 : 1);
        // a few beats, then a glide
        const glide = falling || bug ? 0 : Math.max(0, Math.min(1, Math.sin(t * 1.3) * 3 - 1.6)), a = Math.sin(t * rate) * (1 - glide) + 0.12 * glide;
        for (const o of flaps) { o.morphTargetInfluences[0] = Math.max(0, a); o.morphTargetInfluences[1] = Math.max(0, -a); }
        for (const { hinge, s } of wings) hinge.rotation.z = s * (0.35 + Math.sin(t * 46) * 0.6);
        model.position.y = -sy / 2 - (bug ? Math.sin(t * 5) * 2 : a * 5);
        body.rotation.z = bug ? Math.sin(t * 3.1) * 0.08 : 0;
    };
    return root;
}

export function buildDrone(variant, opts) {
    opts = opts || {};
    const flier = FLIERS.includes(variant) && buildFlier(variant, opts.w || (isScarab(variant) ? 153 : 213));
    if (flier) return flier;
    const root = new THREE.Group();
    const w = opts.w || 213;
    const h = w * (DRONE_ASPECT[variant] || 0.548);
    const s = w / 213;
    const rig = G(root); rig.scale.setScalar(s);
    const H = h / s;
    const bodyTop = variant === 3 ? 0.35 * H - 10 : variant === 4 ? 65 : 0.45 * H - 10;
    const decal = (variant === 3 || variant === 4) ? 'a' : variant;
    const { core, props, extras } = buildDroneCore(rig, decal, bodyTop);
    let swinger = null, hanger = null;
    if (variant === 3) {
        swinger = G(rig, 0, -bodyTop - 70, 0);
        Rod(swinger, PAL.bagBrown, 2.5, [-26, 0, 18], [-14, -100, 14]);
        Rod(swinger, PAL.bagBrown, 2.5, [26, 0, 18], [14, -100, 14]);
        const bag = G(swinger, 0, -118, 0);
        B(bag, PAL.bagTan, 66, 44, 28, 0, 0, 0);
        const flap = B(bag, shade(PAL.bagTan, 0.85), 68, 24, 30, 0, 12, 1); flap.rotation.x = 0.05;
        S(bag, 0xEBD188, 3, 3, 2, 0, 0, 16);
        const env = Decal(bag, envelopeTex(), 26, 18, 14, 26, 2); env.rotation.z = 0.3;
    } else if (variant === 4) {
        swinger = G(rig, 0, -bodyTop - 74, 0);
        const lzSkin = opts.hangerLizard != null ? LIZARD_SKINS[opts.hangerLizard % LIZARD_SKINS.length] : null;
        hanger = buildHuman(opts.hanger || WALKERS[3], { pose: 'hang', lizard: lzSkin, keepHat: !!lzSkin });
        const hh = H - bodyTop - 74;
        const hs = hh / 175;
        hanger.scale.setScalar(hs);
        hanger.position.set(0, -hh, 6);
        hanger.rotation.y = -0.3;
        swinger.add(hanger);
    }
    root.userData.props = props;
    root.userData.hanger = hanger;
    root.userData.update = function (dt, state) {
        const spin = state === 'falling' ? 14 : 38;
        for (const p of props) p.rotation.y += spin * dt;
        const tt = (root.userData.tt = (root.userData.tt || 0) + dt);
        if (extras.lights.length) { const on = Math.floor(tt * 5) % 2; extras.lights[0].emissiveIntensity = on ? 1.2 : 0.1; extras.lights[1].emissiveIntensity = on ? 0.1 : 1.2; }
        if (extras.claw) extras.claw.forEach(f => { f.rotation.z = -0.3 + Math.sin(tt * 3) * 0.35; });
        if (extras.eye) { extras.eye.position.x = -20 + Math.sin(tt * 1.7) * 6; extras.eye.position.y = -28 + Math.sin(tt * 2.3) * 4; }
        if (swinger) {
            const t = (root.userData.t = (root.userData.t || 0) + dt);
            swinger.rotation.z = Math.sin(t * 2.6) * 0.12;
            if (hanger) hanger.userData.update(dt, 'hang');
        }
    };
    addOutlines(root);
    const moves = [...props, ...(extras.claw || []), ...(extras.eye ? [extras.eye] : []), ...(swinger ? [swinger] : [])];
    if (swinger) mergeStill(swinger, hanger ? [hanger] : []);
    mergeStill(rig, moves);
    return root;
}

// ---------------------------------------------------------------- HUMANS / LIZARDS
// Mail-carrier variants (4-5 per enemy type, as requested). Facing +x when built.
export const WALKERS = [
    { name: 'Old Pete', model: 'pete', skin: 0xF2C29A, hair: 0xF4F1EA, hairStyle: 'short', beard: 0xF4F1EA, hat: 'trucker', hatColor: PAL.postTeal,
      shirt: PAL.jacket, sleeve: 'long', tie: PAL.postTeal, collar: 0xFFFFFF, pants: PAL.pantsLight, shoes: PAL.boot, bag: PAL.bagTan, belly: 1.3 },
    { name: 'Clipboard Carla', model: 'carla', skin: 0xF4C39A, hair: 0xE8CF86, hairStyle: 'ponytail', hat: 'peaked', hatColor: PAL.capSage,
      shirt: PAL.sage, sleeve: 'short', pants: PAL.coral, shoes: 0x8E5248, bag: PAL.capBand, prop: 'clipboard', angry: true },
    { name: 'Shoving Sam', model: 'sam', skin: 0xE9B48C, hair: 0x8A5A3A, hairStyle: 'ponytail', hat: 'peaked', hatColor: PAL.capSage,
      shirt: PAL.sage, sleeve: 'short', pants: PAL.coral, shoes: 0x8E5248, bag: PAL.bagBrown, angry: true, prop: 'push' },
    { name: 'Red Rita', model: 'rita', skin: 0x6E4430, hair: 0xC9594A, hairStyle: 'long', hat: 'peaked', hatColor: 0x7A4A44,
      shirt: PAL.sage, sleeve: 'short', pants: PAL.pantsLight, shoes: 0x7A4A44, bag: PAL.bagTan, slim: true },
    { name: 'Parcel Pablo', model: 'pablo', skin: 0xC98E64, hair: 0x3A2A2A, hairStyle: 'curly', hat: 'trucker', hatColor: PAL.postTeal,
      shirt: PAL.sage, sleeve: 'short', pants: PAL.coral, shoes: PAL.boot, bag: PAL.bagBrown, prop: 'parcel' },
];
export const BIKERS = [
    { name: 'Specs Steve', model: 'sam', skin: 0xF2C29A, hair: 0xA0613E, hairStyle: 'short', hat: 'trucker', hatColor: PAL.postTeal, glasses: true,
      shirt: PAL.sage, sleeve: 'short', pants: PAL.pantsLight, shoes: 0x6E4038, bag: PAL.bagTan, letters: true, bike: { body: 0xF2DFA6, frame: PAL.postTeal } },
    { name: 'Breezy Bea', model: 'carla', skin: 0xF4C39A, hair: 0xE8CF86, hairStyle: 'ponytail', hat: 'peaked', hatColor: PAL.capSage,
      shirt: PAL.sage, sleeve: 'short', pants: PAL.coral, shoes: 0x8E5248, bag: PAL.capBand, bike: { body: 0xE9A08A, frame: PAL.postTeal } },
    { name: 'Grandpa Gus', model: 'pete', skin: 0xF0BE98, hair: 0xF4F1EA, hairStyle: 'bald', beard: 0xF4F1EA, hat: 'trucker', hatColor: 0x2F6A58,
      shirt: PAL.jacket, sleeve: 'long', pants: PAL.pantsLight, shoes: PAL.boot, bag: PAL.bagTan, belly: 1.2, bike: { body: 0xB9C3A0, frame: 0x8D4645 } },
    { name: 'Dash Dwayne', model: 'pablo', skin: 0x7A4B33, hair: 0x2A1E1E, hairStyle: 'bald', hat: 'trucker', hatColor: PAL.postTeal, glasses: true,
      shirt: PAL.sage, sleeve: 'short', pants: PAL.coral, shoes: 0x5E3A32, bag: PAL.bagBrown, letters: true, bike: { body: 0xF2DFA6, frame: 0x5E8C7C } },
    { name: 'Rosie Rush', model: 'rita', skin: 0xE0A57E, hair: 0xC9594A, hairStyle: 'long', hat: 'peaked', hatColor: PAL.capSage,
      shirt: PAL.sage, sleeve: 'short', pants: PAL.pantsLight, shoes: 0x8E5248, bag: PAL.bagTan, slim: true, bike: { body: 0xEBD188, frame: PAL.postTeal } },
];
// Reptilian skins for the level 2 "lizard attack" versions
export const LIZARD_SKINS = [
    { skin: 0x6E9F5A, belly: 0xD9E3A0, eye: 0xF5D547, spike: 0x4E7A45 },
    { skin: 0x4F8F84, belly: 0xCFE0C0, eye: 0xF7A23C, spike: 0x356B62 },
    { skin: 0x8E9B4E, belly: 0xEADFA0, eye: 0xE8553C, spike: 0x6B7538 },
    { skin: 0x7B6E9B, belly: 0xD9CFE6, eye: 0xC8F03C, spike: 0x564B75 },
    { skin: 0xC9794A, belly: 0xF2D49A, eye: 0x8FE3D0, spike: 0x96522E },
    // these turn up for work as they are: no disguise, just the uniform (a model of
    // their own each, see CARRIERS; the colours are for when it didn't load)
    { model: 'clerk', skin: 0x7DAE58, belly: 0xCFE0A0, eye: 0xE8B83C, spike: 0x5E8C45 },
    { model: 'bruiser', skin: 0xD1552F, belly: 0xEBCB8A, eye: 0xF5D547, spike: 0xF2DFA6 },
    { model: 'chameleon', skin: 0x9A6BA6, belly: 0xD9CFE6, eye: 0xF3E2AE, spike: 0x7B5088 },
    { model: 'bosslady', skin: 0x4F9AA0, belly: 0xCFE0C0, eye: 0xF7F0D0, spike: 0x3B6F78 },
];

// KING KOMODZILLA (level 12) and the Postmaster General (level 6) have models of their own
const KING_SKIN = { model: 'komodzilla', skin: 0x8E9B4E, belly: 0xEADFA0, eye: 0xE8553C, spike: 0x6B7538 };

// the parcel one of them carries: front to back, high, wide
const BOX = { x: 34, y: 28, z: 46 };
// how far these legs go for each radian of their swing: walking, and creeping along bent low
const STEP = 28, CREEP = 30;
export function buildHuman(o, opts) {
    opts = opts || {};
    const lz = opts.lizard || null;
    const root = new THREE.Group();
    const rig = G(root);
    const skin = lz ? lz.skin : o.skin;
    const torsoR = o.slim ? 19 : 22;
    const hips = G(rig, 0, 84, 0);
    // legs
    const legs = [];
    for (const s of [1, -1]) {
        const hip = G(hips, 0, 0, s * 10);
        Cap(hip, o.pants, 9, 22, 0, -20, 0);
        const knee = G(hip, 0, -40, 0);
        Cap(knee, o.pants, 8, 22, 0, -18, 0);
        if (lz) {
            S(knee, lz.skin, 12, 6, 9, 6, -39, 0);
            for (const cz of [-5, 0, 5]) { const c = Co(knee, 0xF4F1EA, 2, 7, 18, -40, cz, 6); c.rotation.z = -Math.PI / 2; }
        } else {
            S(knee, o.shoes, 13, 7, 8.5, 5, -39, 0);
        }
        legs.push({ hip, knee, s });
    }
    S(hips, o.pants, torsoR, 12, 17, 0, 2, 0);
    // torso
    const torso = G(hips, 0, 0, 0);
    const tm = Cap(torso, o.shirt, torsoR, 26, 0, 32, 0); tm.scale.z = 0.78;
    if (o.belly) S(torso, o.shirt, 20 * o.belly, 22, 17 * o.belly, 6, 24, 0);
    if (o.collar) { S(torso, o.collar, 10, 5, 10, 6, 64, 0); }
    if (o.tie) { const t = B(torso, o.tie, 3, 26, 6, torsoR - 0.5 + (o.belly ? 6 : 0), 48, 0); t.rotation.z = o.belly ? -0.2 : 0; }
    if (o.sleeve === 'long') { // jacket lapels
        for (const s of [-1, 1]) { const l = B(torso, shade(o.shirt, 0.88), 3, 30, 8, torsoR - 1, 52, s * 7); l.rotation.x = s * 0.3; }
    }
    if (lz) S(torso, lz.belly, torsoR * 0.55, 18, 12, torsoR * 0.55, 52, 0); // scaly chest through torn shirt
    // bag + strap (on the camera-facing side, local -z)
    if (o.bag) {
        const strap = B(torso, o.bag, 3, 76, 5, torsoR * 0.75, 38, 0); strap.rotation.x = -0.62;
        const bag = G(torso, -2, 14, -torsoR - 6);
        B(bag, o.bag, 30, 26, 10, 0, 0, 0);
        B(bag, shade(o.bag, 0.85), 31, 13, 11, 0, 7, -0.5);
        S(bag, 0xEBD188, 2.5, 2.5, 2, 0, 2, -6);
        if (o.letters) { const e = Decal(bag, envelopeTex(), 16, 11, -4, 16, 0); e.rotation.z = 0.25; Decal(bag, envelopeTex(), 16, 11, 5, 18, 1).rotation.z = -0.2; }
        torso.userData.bag = bag;
    }
    // arms
    const arms = [];
    for (const s of [1, -1]) {
        const sh = G(torso, 0, 56, s * (torsoR + 4));
        const sleeveCol = o.shirt;
        Cap(sh, sleeveCol, 8, 12, 0, -11, 0);
        const el = G(sh, 0, -25, 0);
        Cap(el, o.sleeve === 'long' ? sleeveCol : skin, 6.5, 13, 0, -10, 0);
        S(el, skin, 7, 7.5, 7, 0, -24, 0);
        if (lz) for (const cz of [-3, 0, 3]) { const c = Co(el, 0xF4F1EA, 1.6, 6, 3, -31, cz, 6); c.rotation.z = Math.PI; }
        arms.push({ sh, el, s });
    }
    // props
    let propObj = null;
    if (o.prop === 'clipboard') {
        propObj = G(torso, torsoR + 10, 44, 0);
        B(propObj, 0x9B5A4E, 3, 34, 26, 0, 0, 0);
        B(propObj, 0xFFF8EA, 1, 26, 20, 1.6, -2, 0);
        const pen = Cy(propObj, 0xDA6A5C, 1.4, 1.4, 22, 2.5, -2, 10); pen.rotation.x = 0.2;
    } else if (o.prop === 'parcel') {
        propObj = G(torso, torsoR + 21, 42, 0);
        B(propObj, 0xC9A06A, BOX.x, BOX.y, BOX.z, 0, 0, 0);
        B(propObj, 0xE8D8A8, 7, BOX.y + 0.6, BOX.z + 0.6, 0, 0, 0);          // tape, over the top and down the sides
        for (const s of [-1, 1]) B(propObj, 0xFFF8EA, 9, 8, 0.6, -10, 5, s * (BOX.z / 2 + 0.1));      // an address label
    }
    // head
    Cy(torso, skin, 7, 8, 12, 2, 70, 0);
    const head = G(torso, 2, 88, 0);
    let jaw = null;
    const pupils = [];
    if (lz) {
        S(head, skin, 17, 16, 16, 0, 2, 0);
        S(head, skin, 24, 11, 13, 16, 0, 0);
        jaw = G(head, 4, -6, 0);
        S(jaw, lz.belly, 22, 5.5, 11, 12, -3, 0);
        for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const tt = Co(jaw, 0xFFFFFF, 1.4, 4, 18 + i * 5, 2, s * 8, 5); }
        S(head, PAL.dark, 1.5, 1.5, 1.5, 38, 4, 4); S(head, PAL.dark, 1.5, 1.5, 1.5, 38, 4, -4);
        const eyeMat = toon(lz.eye, { emissive: lz.eye, emissiveIntensity: 0.9 });
        for (const s of [-1, 1]) {
            S(head, skin, 7, 6, 6, 8, 11, s * 10);
            S(head, eyeMat, 5, 5, 4, 10, 12, s * 12);
            pupils.push(B(head, PAL.dark, 1.6, 7, 2, 13.5, 12, s * 14.5));
        }
        for (let i = 0; i < 5; i++) { const sp = Co(head, lz.spike, 4, 11, -4 - i * 6, 17 - i * 4, 0, 6); sp.rotation.z = 0.5 + i * 0.15; }
        // forked tongue that flicks out
        const tongueG = G(head, 30, -6, 0);
        const tm = toon(0xC9445A);
        B(tongueG, tm, 16, 2, 3, 8, 0, 0);
        const f1 = B(tongueG, tm, 7, 1.6, 2.4, 18, 0, 1.8); f1.rotation.y = 0.5;
        const f2 = B(tongueG, tm, 7, 1.6, 2.4, 18, 0, -1.8); f2.rotation.y = -0.5;
        tongueG.scale.x = 0.01;
        head.userData.tongue = tongueG;
        if (o.hat && opts.keepHat) {
            Cy(head, o.hatColor, 19, 16, 9, -2, 18, 0);
        }
    } else {
        S(head, skin, 18, 19, 17, 0, 0, 0);
        S(head, shade(skin, 0.95), 4.5, 5, 4.5, 18, -2, 0);
        B(head, 0x7A3B3B, 1, 1.6, 7, 17.2, -10, 0);
        for (const s of [-1, 1]) {
            S(head, 0xFFF8EA, 3.6, 4.2, 2.2, 15.2, 3, s * 7.2);
            S(head, PAL.dark, 2.0, 2.8, 1.6, 16.9, 3, s * 7.4);
            const br = B(head, o.beard && !o.hair ? o.beard : o.hair, 2, 2.5, 8, 16.5, 9, s * 7);
            br.rotation.x = o.angry ? s * 0.45 : 0;
            S(head, skin, 4, 6, 3, -1, 0, s * 17);
        }
        const hc = o.hair;
        switch (o.hairStyle) {
            case 'short': S(head, hc, 18.5, 12, 18, -3, 8, 0); S(head, hc, 14, 15, 16.5, -7, 1, 0); break;
            case 'ponytail': {
                S(head, hc, 18.5, 12, 18, -3, 8, 0); S(head, hc, 14, 15, 16.5, -7, 1, 0);
                const pt = Cap(head, hc, 7.5, 20, -22, -10, 0); pt.rotation.z = -0.5;
                break;
            }
            case 'long': S(head, hc, 18.5, 12, 18, -3, 8, 0); S(head, hc, 15, 30, 18, -8, -12, 0); break;
            case 'curly': for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; S(head, hc, 8, 8, 8, -4 + Math.cos(a) * 12, 10 + Math.sin(a) * 4, Math.sin(a) * 13); } break;
            default: break;
        }
        if (o.beard) { S(head, o.beard, 15, 13, 16, 5, -10, 0); S(head, o.beard, 6, 3, 9, 18, -6, 0); }
        if (o.glasses) {
            for (const s of [-1, 1]) { const r = Tor(head, PAL.dark, 4.5, 0.9, 17.5, 3, s * 7); r.rotation.y = Math.PI / 2; }
            B(head, PAL.dark, 1, 1, 5, 18, 3, 0);
        }
    }
    if (!lz || opts.keepHat) {
        if (o.hat === 'peaked') {
            Cy(head, o.hatColor, 21, 18, 10, -1, 18, 0);
            Cy(head, PAL.capBand, 18.5, 18.5, 4.5, -1, 13, 0);
            S(head, PAL.capBand, 12, 2, 15, 15, 11, 0);
        } else if (o.hat === 'trucker') {
            S(head, o.hatColor, 19.5, 13, 18.5, -1, 11, 0);
            S(head, o.hatColor, 14, 2, 14, 19, 10, 0);
            const patch = Decal(head, lizardLogoTex(), 14, 10, 17.5, 16, 0);
            patch.rotation.y = Math.PI / 2;
        }
    }
    // tail
    let tail = null;
    if (lz) {
        tail = G(hips, -14, 6, 0);
        let p = tail;
        const segs = [];
        for (let i = 0; i < 4; i++) {
            const seg = G(p, i === 0 ? 0 : -16, 0, 0);
            const c = Co(seg, lz.skin, 9 - i * 2, 22, -8, 0, 0, 10); c.rotation.z = Math.PI / 2;
            segs.push(seg); p = seg;
        }
        tail.userData.segs = segs;
        tail.rotation.z = -0.6;
    }

    root.userData.parts = { hips, torso, head, legs, arms, jaw, tail, propObj, pupils };
    const st = { t: Math.random() * 10, phase: Math.random() * 6, step: Math.random() * 6 };
    const pose = opts.pose || 'walk';
    root.userData.update = function (dt, state) {
        st.t += dt;
        const t = st.t;
        state = state || pose;
        let bob = 0, lean = 0;
        // his steps: by the ground he covers, if that's known
        const over = stepped(root), sp = state === 'stalk' ? 5.5 : 9;
        st.step += over == null ? sp * dt : Math.max(-sp * 3 * dt, Math.min(sp * 3 * dt, over / root.getWorldScale(_ws).y / (state === 'stalk' ? CREEP : STEP)));
        const ws = st.step;
        // wall climbing: a full cycle is two moves. In each, one arm reaches up and
        // out to grab a hold (fast) while the opposite leg lifts to a foothold,
        // then that arm pulls down and the leg pushes, hauling the body up (slow).
        // reachK(i): 0 = pulled in, 1 = at full reach, for arm i (legs use the other side's)
        const cyc = (t * (root.userData.climbRate || 0.85)) % 1;
        const REACH = 0.32;
        const limbK = (ph) => ph < REACH ? 0.5 - 0.5 * Math.cos(ph / REACH * Math.PI) : 0.5 + 0.5 * Math.cos((ph - REACH) / (1 - REACH) * Math.PI);
        const armPh = (i) => (cyc + i * 0.5) % 1;
        if (state === 'wallclimb') {
            // how hard it's hauling itself up right now (0..1): strongest mid-pull
            let pull = 0;
            for (const i of [0, 1]) { const ph = armPh(i); if (ph >= REACH) pull = Math.max(pull, Math.sin((ph - REACH) / (1 - REACH) * Math.PI)); }
            root.userData.climbPull = pull;
            root.userData.climbSway = Math.sin(cyc * Math.PI * 2);
            root.userData.climbSurge = (0.3 + 1.4 * pull) / 1.4;
        }
        legs.forEach(({ hip, knee, s }, i) => {
            const ph = ws + (i ? Math.PI : 0);
            if (state === 'walk') {
                hip.rotation.z = Math.sin(ph) * 0.55;
                knee.rotation.z = -Math.max(0, Math.sin(ph + 1.7)) * 0.9;
            } else if (state === 'hang') {
                hip.rotation.z = Math.sin(t * 6 + (i ? Math.PI : 0)) * 0.5 + 0.2;
                knee.rotation.z = -0.6 - Math.sin(t * 6 + (i ? 0 : Math.PI)) * 0.4;
            } else if (state === 'sit') {
                const pp = t * 10 + (i ? Math.PI : 0);
                hip.rotation.z = 1.25 + Math.sin(pp) * 0.25;
                knee.rotation.z = -1.45 + Math.cos(pp) * 0.3;
            } else if (state === 'hiss' || state === 'shake' || state === 'grab') {
                hip.rotation.z = (i ? -0.25 : 0.25); knee.rotation.z = -0.3;
            } else if (state === 'struggle') {
                // kicking wildly
                const kp = t * 17 + (i ? Math.PI : 0);
                hip.rotation.z = 0.35 + Math.sin(kp) * 0.75;
                knee.rotation.z = -0.7 - Math.sin(kp + 1.2) * 0.55;
            } else if (state === 'stalk') {
                // slow, crouched creeping walk
                hip.rotation.z = 0.35 + Math.sin(ph) * 0.45;
                knee.rotation.z = -0.75 - Math.max(0, Math.sin(ph + 1.7)) * 0.7;
            } else if (state === 'leap') {
                hip.rotation.z = 1.1 + (i ? 0.25 : -0.1); knee.rotation.z = -1.6;
            } else if (state === 'wallclimb') {
                // legs splayed like a gecko: a knee comes up high and out to a new
                // foothold, then the leg straightens, pushing the body up
                const k = limbK(armPh(1 - i));
                hip.rotation.z = 0.15 + k * 1.15;
                knee.rotation.z = -0.25 - k * 1.55;
                hip.rotation.x = -s * (0.35 + k * 0.45);
            } else if (state === 'climb') {
                // alternating knee-up scramble
                const cp = t * 9 + (i ? Math.PI : 0);
                hip.rotation.z = 0.9 + Math.sin(cp) * 0.55;
                knee.rotation.z = -1.3 - Math.max(0, Math.cos(cp)) * 0.5;
            } else if (state === 'reach' || state === 'look') {
                hip.rotation.z = 0.25 + (i ? -0.1 : 0.1); knee.rotation.z = -0.45;
            } else {
                hip.rotation.z = lerp(hip.rotation.z, 0, 0.2); knee.rotation.z = lerp(knee.rotation.z, 0, 0.2);
            }
        });
        if (state === 'walk') { bob = Math.abs(Math.cos(ws)) * 3; lean = -0.06; }
        if (state === 'sit') lean = -0.18;
        if (state === 'stalk') { bob = -12 + Math.abs(Math.cos(ws)) * 3; lean = -0.42; }
        if (state === 'reach' || state === 'look') { bob = -8; lean = state === 'reach' ? 0.05 : -0.2; }
        if (state === 'leap') { bob = -6; lean = -0.5; }
        if (state === 'climb') { bob = -10; lean = -0.55 + Math.sin(t * 9) * 0.06; }
        // body kept upright against the wall, lifted by each pull
        if (state === 'wallclimb') { bob = -8 + (root.userData.climbPull || 0) * 8; lean = -0.12; }
        if (state === 'struggle') lean = Math.sin(t * 13) * 0.18;
        const gp = state === 'grab' ? root.userData.grabPose : null;
        if (gp && gp.lean != null) lean = gp.lean;
        if (state !== 'wallclimb') legs.forEach(({ hip }) => { hip.rotation.x = 0; });
        hips.position.y = 84 + bob;
        torso.rotation.z = lean;
        arms.forEach(({ sh, el, s }, i) => {
            if (state === 'hang') { sh.rotation.z = Math.PI * 0.92 + Math.sin(t * 3 + i) * 0.05; sh.rotation.x = s * 0.25; el.rotation.z = 0.15; return; }
            if (state === 'sit') { sh.rotation.z = 1.05; el.rotation.z = 0.35; sh.rotation.x = 0; return; }
            if (state === 'hiss') { sh.rotation.z = 1.6 + Math.sin(t * 20 + i) * 0.15; el.rotation.z = 0.9; sh.rotation.x = s * -0.2; return; }
            if (state === 'shake') { sh.rotation.z = 0.3 + Math.sin(t * 40 + i) * 0.3; el.rotation.z = 0.5; return; }
            // flailing: both arms waving over its head
            if (state === 'struggle') { const ap = t * 15 + (i ? Math.PI : 0); sh.rotation.z = 2.3 + Math.sin(ap) * 0.8; el.rotation.z = 0.6 + Math.sin(ap * 0.8 + i) * 0.5; sh.rotation.x = s * (0.35 + Math.sin(ap) * 0.2); return; }
            // the big lizard: one arm does the grabbing and throwing (grabPose), the other holds on
            if (state === 'grab') {
                if (gp && i === gp.arm) { sh.rotation.z = gp.sh; el.rotation.z = gp.el; sh.rotation.x = s * (gp.shx || 0.1); return; }
                sh.rotation.z = 2.5 + Math.sin(t * 3) * 0.05; el.rotation.z = 0.5; sh.rotation.x = s * 0.3; return;
            }
            if (state === 'stalk') { sh.rotation.z = 1.25 + Math.sin(t * 2.7 + i * 1.3) * 0.18; el.rotation.z = 0.75 + Math.sin(t * 3.1 + i) * 0.2; sh.rotation.x = s * -0.15; return; }
            if (state === 'reach') { sh.rotation.z = 2.5 + Math.sin(t * 4 + i * 2) * 0.25; el.rotation.z = 0.3 + Math.sin(t * 5 + i) * 0.2; sh.rotation.x = s * 0.2; return; }
            if (state === 'leap') { sh.rotation.z = 2.2; el.rotation.z = 0.4; sh.rotation.x = s * 0.35; return; }
            if (state === 'wallclimb') {
                // reach: arm straight up and out to grab a hold. Pull: the hand stays
                // put on the wall, so the elbow bends and drops down to the side
                const k = limbK(armPh(i));
                sh.rotation.z = 1.35 + k * 1.55;
                sh.rotation.x = s * (1.2 - k * 0.75);
                el.rotation.z = 1.7 - k * 1.55;
                return;
            }
            if (state === 'climb') { const cp = t * 9 + (i ? 0 : Math.PI); sh.rotation.z = 2.3 + Math.sin(cp) * 0.6; el.rotation.z = 0.5 + Math.max(0, Math.cos(cp)) * 0.9; sh.rotation.x = s * 0.15; return; }
            if (state === 'look') { sh.rotation.z = 0.9; el.rotation.z = 1.2; return; }
            if (o.prop === 'clipboard' || o.prop === 'parcel') { sh.rotation.z = 0.7; el.rotation.z = 1.2; sh.rotation.x = s * 0.25; return; }
            if (o.prop === 'push') { sh.rotation.z = 0.95; el.rotation.z = 0.5; return; }      // hands on the cart's handle
            if (o.belly && s < 0 && o.bag) { sh.rotation.z = 0.25; el.rotation.z = 0.9; return; } // holds bag strap
            sh.rotation.z = state === 'walk' ? -Math.sin(ws + (i ? Math.PI : 0)) * 0.5 : 0;
            el.rotation.z = state === 'walk' ? 0.35 : 0.1;
        });
        if (propObj) propObj.visible = !['hang', 'hiss', 'stalk', 'reach', 'leap', 'look', 'climb', 'wallclimb'].includes(state);
        head.rotation.z = state === 'shake' ? Math.sin(t * 50) * 0.15 : Math.sin(t * 4) * 0.03;
        head.rotation.x = 0; head.rotation.y = 0;
        if (lz && (state === 'stalk' || state === 'reach' || state === 'look')) {
            // twitchy, unnatural head jerks and a slow tilt
            const tw = Math.floor(t * 2.2 + st.phase);
            const r1 = Math.sin(tw * 12.9898) * 43758.5453 % 1;
            head.rotation.x = Math.sin(t * 0.9 + st.phase) * 0.35 + (r1 > 0.6 ? 0.3 : 0);
            head.rotation.z = 0.25 + Math.sin(t * 1.3) * 0.08 + (state === 'look' ? 0.2 : 0);
            if (state === 'look') head.rotation.y = 0.9;
        }
        if (head.userData.tongue) {
            const ph = (t * 1.3 + st.phase) % 2.2;
            head.userData.tongue.scale.x = ph < 0.35 ? Math.sin(ph / 0.35 * Math.PI) + 0.01 : 0.01;
        }
        if (state === 'struggle') { head.rotation.z = 0.3 + Math.sin(t * 19) * 0.15; head.rotation.y = Math.sin(t * 11) * 0.4; }
        // he looks (head and eyes) where grabPose says: at Super Corg, eyes narrowed
        if (gp && gp.headZ != null) head.rotation.z = gp.headZ;
        for (const p of pupils) {
            if (!p.userData.base) p.userData.base = p.position.clone();
            const b = p.userData.base, glare = gp ? gp.glare || 0 : 0;
            p.position.set(b.x + glare * 1.5, b.y + (gp ? gp.eyeY || 0 : 0) * 2.5, b.z);
            p.scale.y = 1 - glare * 0.5;
        }
        if (jaw) jaw.rotation.z = state === 'struggle' ? -0.75 - Math.sin(t * 22) * 0.12
            : state === 'grab' ? -0.25 - (gp ? gp.snarl || 0 : 0) * 0.35 - Math.sin(t * 25) * 0.05
            : state === 'hiss' ? -0.45 - Math.sin(t * 25) * 0.1
            : (state === 'reach' || state === 'leap' || state === 'climb' || state === 'wallclimb') ? -0.5 - Math.sin(t * 8) * 0.08
            : -0.1 - Math.max(0, Math.sin(t * 2)) * 0.15;
        if (state === 'wallclimb') { head.rotation.z = 0.35; head.rotation.y = (root.userData.climbSway || 0) * 0.25; }   // looking up the wall, toward the reaching hand
        if (tail) {
            const tw = state === 'wallclimb' ? 0.5 : 0.25;
            tail.userData.segs.forEach((sg, i) => { sg.rotation.y = Math.sin(t * 4 - i * 0.8) * tw; sg.rotation.z = (i ? 0.15 : 0) + Math.sin(t * 3 - i) * 0.05; });
        }
        if (torso.userData.bag) torso.userData.bag.rotation.z = state === 'walk' ? Math.sin(ws) * 0.08 : 0;
    };
    if (o.model) dressCarrier(root, o, lz, pose);
    root.userData.update(0.016, pose);
    return root;
}

// userData.stepped: how far something is moving over the ground this frame, forwards (backwards
// if it's less than 0), in the world's units. Whoever moves it sets it before each update, and
// its feet or wheels turn by just that much. Not set: they go at a speed of their own.
const _ws = new THREE.Vector3();
export function stepped(o) { const d = o.userData.stepped; o.userData.stepped = null; return d == null ? null : d; }
const TROT = 2.6, WALK = 5;           // the fastest a run and a walk are ever played
// ---------------------------------------------------------------- the Meshy cast on these joints (rigged.js)
// Each carrier's animation speed; what stays put while it plays (hold: 'arms'); where the
// logo goes on the cap (y up it, w x h, in the model's units) and, for the two whose bag
// is part of the model, on the bag. The rest get a strap and a bag of their own.
const CARRIERS = {
    pete: { rate: 1.3, cap: [0.874, 0.086, 0.058], bag: [0.02, 0.392, 0.105, 0.075] },
    carla: { rate: 1.3, hold: 'arms', cap: [0.899, 0.08, 0.056] },
    sam: { rate: 1.5, cap: [0.918, 0.07, 0.05] },
    rita: { rate: 1.2, cap: [0.91, 0.07, 0.05] },
    pablo: { rate: 1.6, hold: 'arms', cap: [0.856, 0.092, 0.065] },
    lizard: { rate: 1.3, hold: 'arms', cap: [0.924, 0.066, 0.047], bag: [0.025, 0.45, 0.085, 0.061], tongue: [0.1, 0.812] },
    clerk: { rate: 1.3, cap: [0.9, 0.09, 0.064], tongue: [0.16, 0.79] },
    bruiser: { rate: 1.4, cap: [0.472, 0.085, 0.061, -0.098], bare: true },
    chameleon: { rate: 1, cap: [0.853, 0.08, 0.057], tongue: [0.12, 0.735] },
    bosslady: { rate: 1.2, cap: [0.9, 0.08, 0.057], bare: true },
    // the bosses. logos: [at, thrown along, width, height, how far off the cloth] of each
    komodzilla: { bare: true, logos: [[[-0.35, 0.88, 0], [1, 0, 0], 0.34, 0.24, 0.02]] },
    // (his legs stay straight down, out of sight in the saucer: lifted, they'd drag his coat up)
    postmaster: { bare: true, legs: false, logos: [[[0.3, 1.7, 0], [-1, 0, 0], 0.3, 0.215, 0.05]] },
    // the Egyptians. arms: how far each is raised at the shoulder and bent at the elbow to
    // carry something (N: the near one, as they come at you; F: the far one)
    pharaoh: { rate: 1, arms: { F: [0.55, 1.0] }, bare: true },
    priest: { rate: 1.1, arms: { N: [0.6, 0.95] }, bare: true },
    guard: { rate: 1.2, arms: { F: [0.55, 1.0], N: [0.35, 1.2] }, bare: true },
    scribe: { rate: 1.2, arms: { N: [0.5, 1.1] }, bare: true },
    porter: { rate: 1.1, bare: true },
    mummytall: { rate: 1, bare: true }, mummyround: { rate: 1.1, bare: true },
};
// how tall each is, next to the others
const STATURE = { pete: 0.94, carla: 1, sam: 1, rita: 1.03, pablo: 0.9, lizard: 1, clerk: 0.93, bruiser: 0.95, chameleon: 1.06, bosslady: 1, pharaoh: 1.02, priest: 1, guard: 1.05, scribe: 0.95, porter: 0.95, mummytall: 1.1, mummyround: 0.86 };
let badgeMat = null, logoMat = null;
const MX = 'mixamorig';
function dressCarrier(root, o, lz, usual) {
    const id = lz ? o.outfit || lz.model || 'lizard' : o.model, def = CARRIERS[id], { hips, torso, head, legs, arms, tail, propObj } = root.userData.parts;
    const r = meshyRig(id, id === 'lizard' && lz !== LIZARD_SKINS[1] ? { key: lz.skin, paint: (map) => scaleTex(map, lz.skin) } : null);
    if (!r) return;
    const bag = torso.userData.bag, tongue = head.userData.tongue, pushing = !lz && o.prop === 'push';
    root.userData.rigged = r;
    root.userData.cast = id;
    strip(root, [bag, propObj, tongue].filter(Boolean));
    const k = 196 / r.box.max.y, inner = 1 / k;
    r.obj.scale.setScalar(k);
    r.obj.position.y = -84;
    hips.add(r.obj);
    // the joints move to where this model's are
    const at = (b) => r.at(MX + b).multiplyScalar(k).add(new THREE.Vector3(0, -84, 0));
    const spine = at('Spine'), drive = [];
    const turn = (bone, chain, rest) => drive.push({ i: r.I(MX + bone), chain, rest, q: new THREE.Quaternion() });
    torso.position.copy(spine);
    head.position.copy(at('Head')).sub(spine);
    turn('Spine', [torso]); turn('Head', [torso, head]);
    const held = new Set();
    for (const { sh, el, s } of arms) {
        const side = s > 0 ? 'Right' : 'Left', a = at(side + 'Arm'), e = at(side + 'ForeArm').sub(a);
        sh.userData.hand = r.at(MX + side + 'Hand').distanceTo(r.at(MX + side + 'ForeArm')) * k;     // elbow to wrist
        const down = new THREE.Quaternion().setFromUnitVectors(e.clone().normalize(), new THREE.Vector3(0, -Math.cos(0.14), s * Math.sin(0.14)));
        sh.position.copy(a).sub(spine);
        el.position.copy(e.applyQuaternion(down));
        turn(side + 'Arm', [torso, sh], down); turn(side + 'ForeArm', [torso, sh, el], down);
        const carry = def.arms && def.arms[s > 0 ? 'F' : 'N'];
        if (carry) {        // where things in that hand go: upright, once the arm is held out like that
            const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), carry[0] + carry[1]).multiply(down);
            const grip = new THREE.Group();
            grip.position.copy(r.at(MX + side + 'Hand')).add(new THREE.Vector3(0, 0, s * 0.035));
            grip.quaternion.copy(q.invert()); grip.scale.setScalar(inner);
            r.pin(grip, MX + side + 'ForeArm');
            (root.userData.grips = root.userData.grips || {})[s > 0 ? 'F' : 'N'] = grip;
        }
        if (def.hold || pushing || carry) { held.add(r.I(MX + side + 'Arm')); held.add(r.I(MX + side + 'ForeArm')); }
    }
    if (def.legs !== false) for (const { hip, knee, s } of legs) {
        const side = s > 0 ? 'Right' : 'Left', a = at(side + 'UpLeg');
        hip.position.copy(a);
        knee.position.copy(at(side + 'Leg')).sub(a);
        turn(side + 'UpLeg', [hip]); turn(side + 'Leg', [hip, knee]);
    }
    if (tail) hips.remove(tail);
    // the lizard logo, on the cap and on the bag
    badgeMat = badgeMat || patchMaterial(logoBadgeTex()); logoMat = logoMat || patchMaterial(lizardLogoTex());
    if (def.cap) r.wear(patch(id, 'cap', [0, def.cap[0], def.cap[3] || 0], [-1, 0, 0], def.cap[1], def.cap[2]), badgeMat);
    for (const [at, dir, w, h, lift] of def.logos || []) r.wear(patch(id, 'logo' + at, at, dir, w, h, lift), logoMat);
    if (def.bag) r.wear(patch(id, 'bag', [def.bag[0], def.bag[1], 0], [0, 0, 1], def.bag[2], def.bag[3]), logoMat);
    if (bag) {
        bag.parent.remove(bag);
        if (!def.bag && !def.bare) {
            const belt = sash(id, -1, 0.42, 0.655, 0.02);
            r.wear(belt.geo, toon(o.bag, { side: THREE.DoubleSide }));
            bag.position.copy(belt.bag).add(new THREE.Vector3(0, -0.03, -0.02)); bag.scale.setScalar(inner);
            Decal(bag, lizardLogoTex(), 25, 18, 0, -1, -7.2).rotation.y = Math.PI;
            r.pin(bag, MX + 'Hips');
        }
    }
    if (tongue && !def.tongue) tongue.parent.remove(tongue);
    else if (tongue) { tongue.position.set(def.tongue[0], def.tongue[1], 0); tongue.scale.set(0.01, inner, inner); r.pin(tongue, MX + 'Head'); }
    if (propObj) {
        propObj.parent.remove(propObj);
        if (!lz) { propObj.position.set(0.2, 0.56, 0); propObj.scale.setScalar(inner); r.pin(propObj, MX + 'Spine2'); }
    }
    const pose = root.userData.update, turns = [];
    root.userData.climbTravel = r.travel * k;
    root.userData.update = function (dt, state) {
        const walking = (state || usual) === 'walk', over = walking ? stepped(root) : null;
        pose(dt, state);
        if (tongue) tongue.scale.x *= inner;
        if (def.arms && walking) for (const { sh, el, s } of arms) { const c = def.arms[s > 0 ? 'F' : 'N']; if (c) { sh.rotation.set(0, 0, c[0]); el.rotation.z = c[1]; } }
        if (root.userData.tweak) root.userData.tweak();
        if (id === 'lizard' && walking) arms.forEach(({ sh, el, s }, i) => {       // arms out in front, groping
            const t = performance.now() / 1000 + i * 1.7;
            sh.rotation.set(s * 0.12, 0, 1.32 + Math.sin(t * 2.3) * 0.16); el.rotation.z = 0.22 + Math.sin(t * 3.1) * 0.14;
        });
        for (const d of drive) { turned(d.q, d.chain); if (d.rest) d.q.multiply(d.rest); turns[d.i] = d.q; }
        if (state === 'wallclimb' && r.travel) {        // up the tower, hand over hand (see galaxyplay.js)
            const u = root.userData;
            hips.position.y = 84;
            r.pose(dt, turns, 'climb', (u.climbRate == null ? 0.7 : u.climbRate) * r.length('climb'));
            u.climbSurge = r.surge(); u.climbSway = 0;      // (it sways by itself)
        } else if (root.userData.act) r.pose(dt, turns, root.userData.act.clip, root.userData.act.rate || 1, null, null, true);     // (one of its own moves, once through)
        else r.pose(dt, turns, walking ? 'walk' : null, over == null ? def.rate : r.stride('walk', over, dt, WALK), held);
    };
}
// the lizard's scales in another colour: only the light teal of the skin changes
function scaleTex(map, skin) {
    const img = map.image, c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height), p = d.data;
    const to = [skin >> 16, skin >> 8 & 255, skin & 255];
    for (let i = 0; i < p.length; i += 4) {
        const r = p[i], g = p[i + 1], b = p[i + 2];
        if (g < 92 || g - r < 13 || b - r < 3 || (g - r) / g < 0.1 || (g - r) / g > 0.32) continue;   // (the cap is a darker, bluer teal)
        const l = g / 158;
        for (let q = 0; q < 3; q++) p[i + q] = Math.min(255, to[q] * l);
    }
    ctx.putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = map.colorSpace; t.flipY = map.flipY; t.wrapS = map.wrapS; t.wrapT = map.wrapT;
    return t;
}
// The hero dogs. W x H: the size their builder fits them to. `more` adds to a frame.
const still = new THREE.Quaternion();
const DOG_LEGS = (front, back, fk, bk) => ({ front, back, fk, bk });
const DOGS = {
    corgi: Object.assign(DOG_LEGS('frontUpr', 'rearLwr'), { ear: { L: 'earL_01', R: 'earR_01' } }),
    bella: Object.assign(DOG_LEGS('frontLwr', 'rearUpr', 'frontHorselink', 'rearLwr'), { ear: { L: 'neck_05', R: 'neck_07' } }),
    allie: Object.assign(DOG_LEGS('frontUpr', 'rearUpr', 'frontLwr', 'rearLwr'), { ear: { L: 'earL_01', R: 'earR_01' } }),
    hercules: Object.assign(DOG_LEGS('frontUpr', 'rearUpr'), { ear: { L: 'earL_01', R: 'earR_01' } }),
    // the newsroom: they stand, walk and talk. (Lane's and Timmy's ears have no bones that go by that name.)
    lane: DOG_LEGS('frontLwr', 'rearUpr'), timmy: DOG_LEGS('frontUpr', 'rearUpr'),
    chief: Object.assign(DOG_LEGS('frontHorselink', 'rearUpr'), { ear: { L: 'earL_01', R: 'earR_01' } }),
    kent: Object.assign(DOG_LEGS('frontUpr', 'rearLwr'), { ear: { L: 'earL_01', R: 'earR_01' } }),
};
function dressDog(id, root, rig, W, H, { body, head, legs, ears, tail, keep, rate }) {
    const r = meshyRig(id);
    if (!r) return false;
    const def = DOGS[id], box = r.box, s = root.userData.fitScale, k = Math.min(W / (box.max.x - box.min.x), H / (box.max.y - box.min.y)) / s;
    strip(root, keep || []);
    r.obj.scale.setScalar(k);
    r.obj.position.set(-rig.position.x / s - body.position.x - (box.min.x + box.max.x) / 2 * k, -rig.position.y / s - body.position.y - box.min.y * k, -rig.position.z / s);
    body.add(r.obj);
    const drive = [];
    const turn = (bone, chain, ease) => {
        const last = chain[chain.length - 1];
        last.userData.restInv = last.quaternion.clone().invert();
        drive.push({ i: r.I(bone), chain, ease, q: new THREE.Quaternion() });
    };
    turn('head', [head]);
    if (def.ear) for (const e of ears) turn(def.ear[e.position.z > 0 ? 'R' : 'L'], [head, e]);
    for (const p of legs) {
        const side = p.userData.side > 0 ? 'R' : 'L', f = p.userData.front;
        turn((f ? def.front : def.back) + side, [p], f ? 0.72 : 0.9);       // (a leg with a real shoulder folds sooner)
        if (p.userData.knee) turn((f ? def.fk : def.bk) + side, [p, p.userData.knee]);
    }
    if (tail) turn(r.find('tail1', 'tail2'), [tail]);
    const pose = root.userData.update, turns = [], shift = [], headX = head.position.x, HEAD = r.I('head'), talker = new Set([HEAD]);
    shift[HEAD] = new THREE.Vector3();
    root.userData.update = function (dt, state) {
        const over = stepped(root);
        pose(dt, state);
        for (const d of drive) { turned(d.q, d.chain); if (d.ease) d.q.slerp(still, 1 - d.ease); turns[d.i] = d.q; }
        shift[HEAD].x = (head.position.x - headX) / k;
        const clip = state === 'walk' ? 'run' : root.userData.still ? null : !state || state === 'stand' || state === 'idle' || state === 'talk' ? 'idle' : null;
        r.pose(dt, turns, clip, clip !== 'run' ? 1 : over == null ? rate || 0.85 : r.stride('run', over, dt, TROT), state === 'talk' ? talker : null, shift);
    };
    // (userData.still: only the head moves, for tight spots like the chopper's door)
    // something to hang on one of its bones, in the game's units: at x, y, z in the model's own
    root.userData.pin = (o, bone, x, y, z) => { o.position.set(x, y, z); o.scale.setScalar(1 / (k * s)); return r.pin(o, bone); };
    return true;
}

// Keeps both hands on something, however he leans and bobs along: after his walk has been
// posed, each arm is bent at the elbow so that its wrist comes to where it's wanted.
// hold: for each hand (s: 1 the right, -1 the left), wrist(s, out) says where, in the root's
// space; fingers(s) and palm(s) which way those face; elbow: which way that points.
// Call what it gives back through unsquashed().
function holdOn(root, r, hold) {
    const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
    const arms = [], m = new THREE.Matrix4();
    // fingers along f, palm toward n (squared up to f)
    const facing = (f, n) => { const x = f.clone().normalize(), y = n.clone().addScaledVector(x, -n.dot(x)).normalize(); return Q().setFromRotationMatrix(m.makeBasis(x, y, x.clone().cross(y))); };
    for (const [side, s] of [['Right', 1], ['Left', -1]]) {
        const [up, fore, hand] = ['Arm', 'ForeArm', 'Hand'].map(n => r.obj.getObjectByName(MX + side + n));
        if (!up || !fore || !hand) continue;
        // (at rest the arms are held out, palms to the floor)
        const lies = facing(r.at(MX + side + 'Hand').sub(r.at(MX + side + 'ForeArm')), new THREE.Vector3(0, -1, 0));
        const grip = facing(hold.fingers(s), hold.palm(s)).multiply(lies.invert()).multiply(r.rest(MX + side + 'Hand'));
        arms.push({ up, fore, hand, s, grip });
    }
    const A = V(), E = V(), H = V(), T = V(), dir = V(), pole = V(), from = V(), to = V(), q = Q(), w = Q(), p = Q(), rootQ = Q();
    // turns a bone so that what lies along `from` lies along `to` (both in the world)
    const aim = (bone) => {
        q.setFromUnitVectors(from.normalize(), to.normalize());
        bone.getWorldQuaternion(w); bone.parent.getWorldQuaternion(p);
        bone.quaternion.copy(p.invert().multiply(q).multiply(w));
        bone.updateWorldMatrix(false, true);
    };
    return () => {
        root.getWorldQuaternion(rootQ);
        for (const { up, fore, hand, s, grip } of arms) {
            up.getWorldPosition(A); fore.getWorldPosition(E); hand.getWorldPosition(H);
            const a = A.distanceTo(E), b = E.distanceTo(H);
            root.localToWorld(hold.wrist(s, T));
            dir.copy(T).sub(A);
            const c = Math.min(dir.length(), (a + b) * 0.995), x = (a * a - b * b + c * c) / (2 * c), h = Math.sqrt(Math.max(0, a * a - x * x));
            dir.normalize();
            pole.set(hold.elbow[0], hold.elbow[1], s * hold.elbow[2]).applyQuaternion(rootQ).addScaledVector(dir, -pole.dot(dir)).normalize();
            to.copy(dir).multiplyScalar(x).addScaledVector(pole, h); from.copy(E).sub(A); aim(up);
            fore.getWorldPosition(E); hand.getWorldPosition(H);
            from.copy(H).sub(E); to.copy(T).sub(E); aim(fore);
            hand.quaternion.copy(fore.getWorldQuaternion(p).invert().multiply(rootQ).multiply(grip));
        }
    };
}
// Runs fn with root taken out of whatever it's in: on the street everyone is slimmed front to
// back (see entities.js), and turning bones inside that would send the hands astray.
function unsquashed(root, fn) {
    const parent = root.parent;
    root.parent = null;
    root.updateWorldMatrix(false, true);
    fn();
    root.parent = parent;
}
// Both hands on the cart's handle: each wrist just behind the bar and above it, palm down on top.
const HANDLE = { x: 69, y: 101, z: 17 };
const holdHandle = (root, r) => holdOn(root, r, {
    wrist: (s, out) => out.set(HANDLE.x - 9, HANDLE.y + 10.5, s * HANDLE.z),
    fingers: (s) => new THREE.Vector3(0.8, -0.6, -s * 0.12), palm: () => new THREE.Vector3(-0.6, -0.8, 0),
    elbow: [-0.2, -1, 0.35],
});
// A parcel in his arms: it rides against his belly, rising and falling with his chest, and
// his hands are flat under it, one toward each side. at: how far it is from his spine.
const CARRY = { x: 46, y: -4 };
function holdParcel(root, r, box) {
    const spine = r.obj.getObjectByName(MX + 'Spine2');
    if (!spine) return null;
    root.add(box);
    box.rotation.set(0, 0, 0);
    box.scale.setScalar(1);
    const hands = holdOn(root, r, {
        wrist: (s, out) => out.set(box.position.x - 8, box.position.y - BOX.y / 2 - 5, s * (BOX.z / 2 - 1)),
        fingers: (s) => new THREE.Vector3(1, 0.05, -s * 0.35), palm: () => new THREE.Vector3(0, 1, 0),
        elbow: [-0.6, -1, 0.5],
    });
    return () => {
        if (!box.visible) return;           // (dropped: his arms are busy with something else)
        root.worldToLocal(spine.getWorldPosition(box.position));
        box.position.x += CARRY.x; box.position.y += CARRY.y; box.position.z = 0;
        hands();
    };
}

// A walking mail carrier sized to the gameplay box (w x h), facing left.
// costume 'egypt' dresses a lizard for the desert levels (see dressEgyptian),
// 'hooded' for the descent into hell (see dressHooded).
// The cart he pushes: a Meshy hamper full of mail (or a plain one, if that didn't load),
// with the handle, the logo and the wheels made here so that they can roll.
// userData.cart: where it reaches in front of him (x0 to x1) and how high, for the game to bump into.
const CART = { x: 114, w: 88, d: 76, floor: 20, rim: 74, wheel: 8.5 };
function giveCart(root) {
    const c = G(root, CART.x, 0, 0), back = -CART.w / 2, wheels = [], RED = 0xDA6A5A;
    const made = meshy('mailcart');
    if (made) { made.position.y = CART.floor; c.add(made); }
    else {
        B(c, 0x7FA58F, CART.w - 4, CART.rim - CART.floor, CART.d - 4, 0, (CART.rim + CART.floor) / 2, 0);
        for (let i = 0; i < 6; i++) B(c, i % 2 ? 0xF3E2AE : 0xC9A98A, 24, 14, 26, -26 + (i % 3) * 26, CART.rim + 3, i < 3 ? -16 : 16).rotation.set(0.2, i * 1.3, 0.15);
    }
    for (const z of [-28, 28]) Rod(c, RED, 2.4, [back + 1, CART.rim - 12, z], [back - 1, 100, z]);
    Rod(c, 0x9B5A4E, 3.6, [back - 1, 101, -36], [back - 1, 101, 36]);
    for (const x of [-34, 34]) for (const z of [-30, 30]) {
        B(c, RED, 5, 13, 8, x, CART.floor - 4, z);
        const w = G(c, x, CART.wheel, z);
        Cy(w, 0x3A2A2A, CART.wheel, CART.wheel, 5, 0, 0, 0, 16).rotation.x = Math.PI / 2;
        Cy(w, 0xF3E2AE, 3.4, 3.4, 9, 0, 0, 0, 10).rotation.x = Math.PI / 2;
        B(w, 0xF3E2AE, 13, 2, 6, 0, 0, 0); B(w, 0xF3E2AE, 2, 13, 6, 0, 0, 0);
        wheels.push(w);
    }
    addOutlines(c);
    wheels.forEach(w => mergeStill(w)); mergeStill(c, wheels);
    for (const s of [-1, 1]) Decal(c, lizardLogoTex(), 48, 34, 0, 46, s * (CART.d / 2 + 0.6)).rotation.y = s < 0 ? Math.PI : 0;
    root.userData.cart = { x0: CART.x + back, x1: CART.x - back, top: CART.rim };
    return (dt, over) => { for (const w of wheels) w.rotation.z -= over == null ? dt * 11 : over / root.getWorldScale(_ws).y / CART.wheel; };
}

export function buildWalker(idx, lizardIdx, costume) {
    let o = WALKERS[idx % WALKERS.length];
    const root = new THREE.Group();
    let lz = lizardIdx != null ? LIZARD_SKINS[lizardIdx % LIZARD_SKINS.length] : null;
    const egypt = costume === 'egypt' && lz;
    const hooded = costume === 'hooded' && lz, mummy = costume === 'mummy' && lz;
    if (hooded) {
        const robe = HOOD_ROBES[idx % HOOD_ROBES.length];
        lz = Object.assign({}, lz, { eye: 0xFF4A2A });                     // eyes glow red under the hood
        o = Object.assign({}, o, { model: null, shirt: robe, pants: robe, sleeve: 'long', tie: null, collar: null, bag: null, hat: null, prop: null, belly: 0, slim: false });
    }
    if (costume === 'king' && hasRig('komodzilla')) { lz = KING_SKIN; o = Object.assign({}, o, { bag: null, hat: null, prop: null }); }
    const human = mummy ? mummyLizard(idx, lz) : egypt ? egyptLizard(idx, lz, EGYPT_OUTFITS[idx % EGYPT_OUTFITS.length], 'walk')
        : buildHuman(o, { pose: 'walk', lizard: lz, keepHat: lz && idx % 2 === 0 });
    if (hooded) { human.userData.skin = lz.skin; human.userData.blinkOff = idx * 1.3; }
    if (hooded) dressHooded(human, HOOD_ROLES[idx % HOOD_ROLES.length], o.shirt, 22);
    const holder = G(root);
    holder.add(human);
    if (human.userData.rigged) {        // everyone by their height, whatever their arms are doing
        holder.scale.setScalar(182 / 196 * (STATURE[human.userData.cast] || 1));
        human.position.y = 0;
        root.userData.fitScale = holder.scale.x;
    } else fitBottom(root, holder, 150, 182);
    const roll = o.prop === 'push' && !lz ? giveCart(root) : null;
    const grab = roll && human.userData.rigged ? holdHandle(root, human.userData.rigged) : null;
    const carry = o.prop === 'parcel' && !lz && human.userData.rigged ? holdParcel(root, human.userData.rigged, human.userData.parts.propObj) : null;
    if (carry) unsquashed(root, carry);
    root.userData.human = human;
    // climbing: climbRate in (rounds a second), climbSurge / climbSway out; climbTravel: how far a round goes
    const u = root.userData, hu = human.userData;
    u.climbTravel = (hu.climbTravel || 0) * holder.scale.x;
    u.update = (dt, state) => { const over = hu.stepped = stepped(root); hu.climbRate = u.climbRate; hu.act = u.act; hu.update(dt, state || 'walk'); u.climbSurge = hu.climbSurge; u.climbSway = hu.climbSway; if (roll && (!state || state === 'walk')) { roll(dt, over); if (grab) unsquashed(root, grab); } if (carry) unsquashed(root, carry); };
    addOutlines(root);
    return root;
}

// ---------------------------------------------------------------- EGYPTIAN COSTUMES
// The desert levels' lizards dress like ancient Egyptians. One outfit per walker:
//   pharaoh - striped nemes headdress with a cobra, broad collar, gold apron, crook
//   priest  - shaved head, leopard-skin sash, an ankh staff
//   guard   - blue-and-white headcloth, hide shield and spear
//   scribe  - black bob wig with a gold circlet, a papyrus scroll (the mail!)
//   porter  - plain headcloth and a clay pot balanced on the head
export const EGYPT_OUTFITS = ['pharaoh', 'priest', 'guard', 'scribe', 'porter'];
export const CHARIOT_RIDERS = ['pharaoh', 'guard'], CAMEL_RIDERS = ['scribe', 'priest', 'porter'];
const EG = { gold: 0xE8B84A, lapis: 0x2F5DA8, turq: 0x3FB8A8, carn: 0xC9524A, linen: 0xF3EBD6, wig: 0x2A1E2A, clay: 0xC0703F, hide: 0xE9D9BC };
const egMats = {};
function patternMat(key, draw) {
    if (egMats[key]) return egMats[key];
    const c = document.createElement('canvas'); c.width = c.height = 64;
    draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const m = toon(0xffffff, { map: t, unique: true });
    m.userData.cached = true;
    return (egMats[key] = m);
}
const stripes = (a, b) => patternMat('st' + a + b, (ctx) => { for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? b : a; ctx.fillRect(0, i * 8, 64, 8); } });
const spots = () => patternMat('leopard', (ctx) => {
    ctx.fillStyle = '#E2A85A'; ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#5A3A22';
    for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc((i * 37) % 64, (i * 23) % 64, 3 + (i % 3), 0, Math.PI * 2); ctx.fill(); }
});
// A lizard in one of those outfits: its Meshy model with something in its hands, or the
// built one in costume (bare scales underneath: no uniform, bag, tie or cap).
function egyptLizard(idx, lz, outfit, pose) {
    let o = WALKERS[idx % WALKERS.length];
    const made = hasRig(outfit);
    o = Object.assign({}, o, { model: made ? outfit : null, outfit: made ? outfit : null, shirt: lz.skin, pants: lz.skin, sleeve: 'short', tie: null, collar: null, bag: null, hat: null, prop: null, belly: 0 });
    const human = buildHuman(o, { pose, lizard: lz });
    if (made) giveProps(human, outfit); else dressEgyptian(human, outfit, o.slim ? 19 : 22);
    return human;
}
// The mummies: a tall one and a round one, in old bandages (mummies.js throws them about).
// Without the models they're bare lizards in a few linen bands. userData.act: { clip: 'cast' | 'fling', rate }
export const MUMMIES = ['mummytall', 'mummyround'];
function mummyLizard(idx, lz) {
    const id = MUMMIES[idx % MUMMIES.length], made = hasRig(id);
    const o = Object.assign({}, WALKERS[0], { model: made ? id : null, outfit: made ? id : null, shirt: EG.linen, pants: EG.linen, sleeve: 'long', tie: null, collar: null, bag: null, hat: null, prop: null, belly: 0, slim: idx % 2 === 0 });
    return buildHuman(o, { pose: 'walk', lizard: lz });
}
// what each of the Meshy Egyptians carries, all in the game's units with the hand at 0
function giveProps(human, kind) {
    const { N, F } = human.userData.grips || {};
    const staff = (p, h, up) => { Cy(p, 0x8D6A55, 2.2, 2.2, h, 0, up, 0, 8); return up + h / 2; };
    if (kind === 'pharaoh') {            // the crook
        Cy(F, EG.lapis, 2.4, 2.4, 74, 0, 6, 0, 8);
        for (let i = -4; i <= 4; i++) Cy(F, EG.gold, 2.8, 2.8, 3.4, 0, 6 + i * 8.4, 0, 8);
        Tor(F, EG.gold, 9, 2.6, 9, 43, 0, Math.PI * 1.2).rotation.z = -0.2;
    } else if (kind === 'priest') {      // a tall ankh
        const t = staff(N, 128, 18);
        Tor(N, EG.gold, 9, 3, 0, t + 18, 0).scale.y = 1.25;
        B(N, EG.gold, 30, 5.5, 5, 0, t + 5, 0); B(N, EG.gold, 5.5, 18, 5, 0, t - 2, 0);
    } else if (kind === 'guard') {       // spear and hide shield
        const t = staff(F, 150, 24);
        Co(F, 0xC9C2B4, 6, 22, 0, t + 9, 0, 8); Cy(F, EG.carn, 3.4, 3.4, 7, 0, t - 4, 0, 8);
        const sh = G(N, 2, 4, -9);
        for (const [m, k, z] of [[EG.gold, 1, 0], [EG.hide, 0.86, -1]]) {
            B(sh, m, 46 * k, 62 * k, 4, 0, -6, z);
            Cy(sh, m, 23 * k, 23 * k, 4, 0, -6 + 31 * k, z, 20).rotation.x = Math.PI / 2;
        }
        for (const [x, y, r] of [[-9, 14, 6], [8, 2, 8], [-6, -16, 7], [11, 24, 5]]) S(sh, 0x7A4A34, r, r * 0.8, 2, x, y, -2.6);
    } else if (kind === 'scribe') {      // the mail, on papyrus
        for (const y of [-14, 14]) { Cy(N, 0xE3CF9A, 4.6, 4.6, 30, 4, y, 0, 12).rotation.x = Math.PI / 2; for (const z of [-17, 17]) S(N, EG.gold, 3.4, 3.4, 3.4, 4, y, z); }
        B(N, 0xF2E6C2, 1.6, 28, 27, 4, 0, 0);
        for (let i = 0; i < 4; i++) for (const x of [2.9, 5.1]) B(N, 0x7A4A34, 0.8, 1.8, 18 - (i % 2) * 6, x, 8 - i * 5.4, 0);
    } else if (kind === 'porter') {      // a big jar of mail in his arms
        const r = human.userData.rigged, k = 196 / r.box.max.y, jar = new THREE.Group();
        S(jar, EG.clay, 23, 26, 23, 0, 0, 0);
        Cy(jar, EG.clay, 11, 14, 16, 0, 26, 0, 14);
        Tor(jar, shade(EG.clay, 0.8), 12, 2.8, 0, 34, 0).rotation.x = Math.PI / 2;
        Cy(jar, 0xE8D3A8, 23.4, 23.4, 6, 0, 0, 0, 18);
        for (let i = 0; i < 3; i++) B(jar, i % 2 ? 0xF3E2AE : EG.linen, 14, 18, 2, -3 + i * 3, 38, -5 + i * 5).rotation.set(0.15 * i, i * 0.8, 0.25 - i * 0.2);
        jar.position.set(0.27, 0.62, 0); jar.scale.setScalar(1 / k);
        r.pin(jar, MX + 'Spine2');
    }
}
function dressEgyptian(human, kind, torsoR) {
    const { hips, torso, head, arms } = human.userData.parts;
    // linen kilt (shendyt) with a gold belt
    Cy(hips, EG.linen, torsoR + 1, torsoR + 9, 34, 0, -14, 0, 16);
    Cy(hips, EG.gold, torsoR + 1.8, torsoR + 1.8, 5, 0, 3, 0, 16);
    if (kind === 'pharaoh') { const ap = B(hips, EG.gold, 3, 28, 13, torsoR + 6, -15, 0); ap.rotation.z = -0.22; B(hips, EG.lapis, 3.4, 4, 13.4, torsoR + 5.4, -10, 0).rotation.z = -0.22; }
    // broad collar (usekh): rings of gold, lapis, turquoise and carnelian
    if (kind !== 'porter') {
        const rings = kind === 'pharaoh' ? [EG.gold, EG.lapis, EG.turq, EG.carn, EG.gold] : [EG.gold, EG.turq, EG.gold];
        // sloped bands draping from the neck over the shoulders and chest
        rings.forEach((c, i) => { const r = Cy(torso, c, 9 + i * 3.4, 9 + (i + 1) * 3.4, 4.2, 1.5, 68 - i * 3.6, 0, 20); r.scale.z = 0.9; });
    }
    // gold arm and wrist bands
    for (const { sh, el } of arms) { Cy(sh, EG.gold, 8.8, 8.8, 3.5, 0, -14, 0, 12); Cy(el, EG.gold, 7.2, 7.2, 3, 0, -17, 0, 12); }
    // in game they walk left, so arms[0] is the arm nearest the camera
    const hand = (kind === 'guard' ? arms[1] : arms[0]).el;
    const prop = G(hand, 0, -24, 0);
    const headcloth = (mat, uraeus) => {
        const n = G(head);
        S(n, mat, 19.5, 13, 19, -3, 9, 0);
        for (const s of [-1, 1]) { const l = B(n, mat, 7, 28, 9, 5, -12, s * 15); l.rotation.x = s * 0.12; }
        const q = Cy(n, mat, 5, 7, 22, -17, -8, 0, 10); q.rotation.z = -0.25;
        if (uraeus) {
            B(n, EG.gold, 3, 4.5, 28, 14.5, 8, 0);
            const cobra = G(n, 17, 13, 0);
            Cy(cobra, EG.gold, 2, 2.6, 9, 0, 0, 0, 8);
            S(cobra, EG.gold, 3.4, 2.4, 2.6, 1.2, 5, 0);
            S(cobra, EG.carn, 1, 1, 1, 2.6, 2, 0);
        }
        return n;
    };
    if (kind === 'pharaoh') {
        headcloth(stripes('#E8B84A', '#2F5DA8'), true);
        // crook: a gold-and-blue shepherd's hook
        Cy(prop, EG.lapis, 2, 2, 60, 0, -4, 0, 8);
        for (let i = -3; i <= 3; i++) Cy(prop, EG.gold, 2.3, 2.3, 3, 0, -4 + i * 8, 0, 8);
        const hook = Tor(prop, EG.gold, 7, 2.1, 7, 26, 0, Math.PI * 1.2); hook.rotation.z = -0.2;
    } else if (kind === 'priest') {
        const sash = B(torso, spots(), torsoR * 2.1, 12, torsoR * 1.7, 2, 40, 0); sash.rotation.x = 0.55;
        // ankh staff
        Cy(prop, 0x8D6A55, 2, 2, 110, 0, 20, 0, 8);
        const loop = Tor(prop, EG.gold, 6, 2.2, 0, 86, 0); loop.rotation.y = Math.PI / 2;
        B(prop, EG.gold, 4, 4, 22, 0, 77, 0);
    } else if (kind === 'guard') {
        headcloth(stripes('#F3EBD6', '#3E73B8'), false);
        Cy(prop, 0x8D6A55, 1.8, 1.8, 130, 0, 30, 0, 8);
        Co(prop, 0xC9C2B4, 4.5, 16, 0, 103, 0, 8);
        // tall hide shield, rounded at the top, on the far arm
        const sh = G(arms[0].el, 4, -18, 10);   // shield on the near arm
        B(sh, EG.hide, 30, 44, 4, 0, 0, 0);
        const top = Cy(sh, EG.hide, 15, 15, 4, 0, 22, 0, 16); top.rotation.x = Math.PI / 2;
        for (const [x, y] of [[-6, 8], [7, -6], [-4, -14]]) S(sh, 0x7A4A34, 5, 4, 2.6, x, y, 2);
    } else if (kind === 'scribe') {
        S(head, EG.wig, 19.5, 14, 19.5, -4, 8, 0);
        for (const s of [-1, 1]) B(head, EG.wig, 18, 24, 5, -6, -6, s * 15.5);
        B(head, EG.wig, 8, 24, 26, -17, -6, 0);
        const c = Tor(head, EG.gold, 18.5, 1.4, -2, 10, 0); c.rotation.x = Math.PI / 2;
        // papyrus scroll
        const sc = Cy(prop, 0xEBDDB0, 4, 4, 26, 2, -2, 0, 10); sc.rotation.x = Math.PI / 2;
        B(prop, 0xF2E6C2, 18, 0.8, 22, 10, -6, 0).rotation.z = -0.4;
        Cy(prop, 0xC9524A, 4.4, 4.4, 2.5, 2, -2, 0, 10).rotation.x = Math.PI / 2;
    } else {
        S(head, EG.linen, 19, 12, 18.5, -3, 9, 0);
        const pot = G(head, -2, 24, 0);
        S(pot, EG.clay, 11, 13, 11, 0, 10, 0);
        Cy(pot, EG.clay, 4.5, 6, 7, 0, 24, 0, 10);
        Tor(pot, shade(EG.clay, 0.8), 5, 1.4, 0, 27, 0).rotation.x = Math.PI / 2;
        Cy(pot, 0xE8D3A8, 11.2, 11.2, 3, 0, 10, 0, 14);
        Tor(pot, EG.linen, 8, 2.5, 0, 0, 0).rotation.x = Math.PI / 2;    // the cloth pad
    }
}

// ---------------------------------------------------------------- HOODED CULTISTS
// The lizards of the descent into hell: long dark robes, deep pointed hoods with
// red eyes glowing inside, a rope belt and a pentagram amulet.
//   leader  - red-trimmed robe, horned hood, staff topped with a burning orb
//   candle  - carries a black candle
//   book    - carries a grimoire
//   censer  - swings a smoking incense burner
//   chanter - carries a candle too (hands busy, mouth going)
export const HOOD_ROLES = ['leader', 'candle', 'book', 'censer', 'chanter'];
const HOOD_ROBES = [0x2E1A2E, 0x3A1418, 0x22263A, 0x2A2022, 0x30183A];
let pentaMat = null;
// hood materials: a flat unlit black for the shadow, glowing red eyes, a soft halo
let hoodMats = null;
function hoodM() {
    if (hoodMats) return hoodMats;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,60,30,0.8)'); g.addColorStop(0.4, 'rgba(255,30,20,0.25)'); g.addColorStop(1, 'rgba(255,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    hoodMats = {
        shadow: noOutline(new THREE.MeshBasicMaterial({ color: 0x0A0608 })),
        eye: noOutline(new THREE.MeshBasicMaterial({ color: 0xFF3A22 })),
        glow: new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    };
    for (const m of Object.values(hoodMats)) m.userData.cached = true;
    return hoodMats;
}
const hoodShadow = () => hoodM().shadow, hoodEye = () => hoodM().eye, hoodGlow = () => hoodM().glow;
const planeGeo = new THREE.PlaneGeometry(1, 1); planeGeo.userData.shared = true;
export function pentagramTex(color, glow) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d');
    if (glow) { const g = ctx.createRadialGradient(128, 128, 60, 128, 128, 128); g.addColorStop(0, 'rgba(255,60,30,0.25)'); g.addColorStop(1, 'rgba(255,60,30,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256); }
    ctx.strokeStyle = color; ctx.lineWidth = 10; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.arc(128, 128, 110, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(128, 128, 96, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 9; ctx.beginPath();
    for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * (Math.PI * 4 / 5); const x = 128 + Math.cos(a) * 96, y = 128 + Math.sin(a) * 96; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
}
function dressHooded(human, role, robe, torsoR) {
    const { hips, torso, head, arms } = human.userData.parts;
    const trim = role === 'leader' ? 0xB8322A : shade(robe, 1.5);
    // the robe falls from the waist almost to the ground
    Cy(hips, robe, torsoR + 2, torsoR + 17, 76, 0, -30, 0, 18);
    Cy(hips, trim, torsoR + 17.4, torsoR + 17.4, 5, 0, -66, 0, 18);
    const belt = Tor(hips, 0x9B7A4E, torsoR + 2.5, 2, 0, 5, 0); belt.rotation.x = Math.PI / 2;
    const tie = B(hips, 0x9B7A4E, 3, 26, 3, torsoR + 2, -8, 6); tie.rotation.z = 0.1;
    // big sleeves flaring at the wrist
    for (const { el } of arms) Cy(el, robe, 7, 11, 16, 0, -18, 0, 12);
    // the face disappears into the hood: only the snout tip pokes out of the
    // shadow, with two glowing red eyes floating in the dark above it
    for (const c of head.children.slice()) c.visible = false;
    const skin = human.userData.skin;
    const tip = S(head, skin, 19, 7, 8.5, 41, -3, 0);
    S(head, shade(skin, 0.75), 12, 2.4, 7.5, 42, -9, 0);                     // the jaw line under it
    for (const s of [-1, 1]) S(head, PAL.dark, 1.5, 1.5, 1.5, 58, 0, s * 3.5);
    for (let i = 0; i < 2; i++) for (const s of [-1, 1]) Co(head, 0xF3EBD6, 1.3, 4, 50 - i * 7, -9, s * 6, 5).rotation.x = Math.PI;   // two fangs peek out
    tip.rotation.z = -0.08;
    S(head, robe, 25, 28, 24, -6, 9, 0);                                     // the cowl
    const dark = S(head, hoodShadow(), 10, 20, 16, 19, 6, 0);              // shadow filling the opening
    dark.userData.noHull = true;
    const eyes = [];
    for (const s of [-1, 1]) {
        const e = S(head, hoodEye(), 2.6, 2.2, 2.6, 27.5, 11, s * 5.5);
        e.userData.noHull = true; e.rotation.z = s * 0.25; eyes.push(e);
        const glow = new THREE.Sprite(hoodGlow()); glow.scale.set(16, 12, 1); glow.position.set(29, 11, s * 6); head.add(glow);
    }
    human.userData.hoodEyes = eyes;
    const point = Co(head, robe, 13, 34, -14, 38, 0, 10); point.rotation.z = 0.7;     // the peak, flopping back
    // a short cape over the shoulders that the hood falls onto
    Cy(torso, robe, 14, torsoR + 13, 30, 0, 60, 0, 18);
    Cy(torso, trim, torsoR + 13.4, torsoR + 13.4, 3, 0, 45.5, 0, 18);
    const rim = Tor(head, trim, 17, 2.4, 19, 7, 0); rim.rotation.y = Math.PI / 2; rim.scale.set(1, 1.25, 1);
    // the hood's brow juts forward over the shadow
    const brow = S(head, robe, 10, 5, 15, 19, 26, 0); brow.rotation.z = -0.25;
    if (role === 'leader') for (const s of [-1, 1]) { const h = Co(head, 0x1A1214, 4.5, 22, -6, 26, s * 12, 8); h.rotation.x = s * -0.5; h.rotation.z = 0.3; }
    // pentagram amulet on the chest
    if (!pentaMat) { pentaMat = noOutline(new THREE.MeshBasicMaterial({ map: pentagramTex('#E8B84A'), transparent: true, depthWrite: false })); pentaMat.userData.cached = true; }
    const am = new THREE.Mesh(planeGeo, pentaMat);
    am.scale.set(14, 14, 1); am.position.set(torsoR + 1.5, 46, 0); am.rotation.y = Math.PI / 2;
    torso.add(am);
    Rod(torso, 0x9B7A4E, 0.8, [torsoR - 2, 66, -7], [torsoR + 1, 53, 0]);
    Rod(torso, 0x9B7A4E, 0.8, [torsoR - 2, 66, 7], [torsoR + 1, 53, 0]);
    const prop = G(arms[0].el, 0, -24, 0);
    const flame = (p, x, y, z, k) => {
        const f = S(p, toon(0xFFB347, { emissive: 0xFF8A2A, emissiveIntensity: 1.2 }), 3 * k, 6 * k, 3 * k, x, y, z);
        f.userData.noHull = true; human.userData.flames = (human.userData.flames || []).concat(f);
    };
    if (role === 'leader') {
        Cy(prop, 0x1A1214, 2.2, 2.2, 140, 0, 30, 0, 8);
        for (let i = 0; i < 4; i++) { const c = Co(prop, 0x1A1214, 2, 12, Math.cos(i * 1.57) * 6, 104, Math.sin(i * 1.57) * 6, 6); c.rotation.z = Math.cos(i * 1.57) * -0.5; c.rotation.x = Math.sin(i * 1.57) * 0.5; }
        const orb = S(prop, toon(0xFF6A3A, { emissive: 0xFF3A1A, emissiveIntensity: 1.4 }), 8, 8, 8, 0, 112, 0);
        human.userData.orb = orb;
    } else if (role === 'candle' || role === 'chanter') {
        Cy(prop, 0x1E1A1E, 3, 3.4, 18, 4, 4, 0, 10);
        Cy(prop, 0x6E5A3A, 6, 6, 2, 4, -5, 0, 12);
        flame(prop, 4, 18, 0, 1);
    } else if (role === 'book') {
        const bk = G(prop, 6, 0, 0); bk.rotation.z = -0.4;
        B(bk, 0x4A1A1A, 22, 4, 30, 0, 0, 0);
        B(bk, 0xE8D8B0, 20, 3.2, 28, 0.8, 0, 0);
        const pm = new THREE.Mesh(planeGeo, pentaMat); pm.scale.set(14, 14, 1); pm.rotation.x = -Math.PI / 2; pm.position.y = 2.2; bk.add(pm);
    } else if (role === 'censer') {
        const ch = G(prop, 0, 0, 0); human.userData.censer = ch;
        Rod(ch, 0x9B7A4E, 0.6, [0, 0, 0], [0, -30, 0]);
        S(ch, 0x9B7A4E, 8, 7, 8, 0, -36, 0);
        Co(ch, 0x9B7A4E, 7, 8, 0, -28, 0, 10);
        for (let i = 0; i < 3; i++) { const sm = S(ch, 0x8E8296, 4 + i * 2, 4 + i * 2, 4 + i * 2, i * 3, -24 + i * 9, 0); sm.userData.noHull = true; sm.userData.smoke = i; }
    }
    // flicker / swing on top of the usual animation
    const base = human.userData.update;
    human.userData.update = function (dt, state) {
        base(dt, state);
        const t = (human.userData.ht = (human.userData.ht || 0) + dt);
        if (human.userData.flames) for (const f of human.userData.flames) f.scale.y = 6 * (0.85 + Math.sin(t * 23) * 0.1 + Math.sin(t * 37) * 0.08);
        if (human.userData.orb) human.userData.orb.material.emissiveIntensity = 1.2 + Math.sin(t * 5) * 0.4;
        if (human.userData.censer) human.userData.censer.rotation.z = Math.sin(t * 3) * 0.5;
        // a slow blink every few seconds
        const bl = (t + human.userData.blinkOff) % 4.2;
        for (const e of human.userData.hoodEyes) e.scale.y = bl < 0.16 ? 0.3 : 2.2;
    };
}

// ---------------------------------------------------------------- BIKE (moped)
// The bike by itself, built once for each colour scheme and copied after that. Its first three
// children are the two wheels and the pedals, which turn.
const bikesMade = new Map();
function makeBike(o) {
    if (!bikesMade.has(o)) {
        const bike = new THREE.Group();
        const BODY = o.bike.body, FRAME = o.bike.frame, TIRE = 0x8C4A45;
        const wheels = [];
        for (const wx of [-50, 50]) {
            const w = G(bike, wx, 24, 0);
            Tor(w, TIRE, 20, 5, 0, 0, 0);
            Tor(w, shade(TIRE, 1.25), 14, 1.6, 0, 0, 0);
            const spokes = G(w);
            for (let i = 0; i < 4; i++) { const sp = B(spokes, 0xE8D8C0, 1.6, 28, 1.6, 0, 0, 0); sp.rotation.z = i * Math.PI / 4; }
            Cy(w, FRAME, 4.5, 4.5, 12, 0, 0, 0).rotation.x = Math.PI / 2;
            wheels.push(w);
        }
        // rear body shell + fenders
        S(bike, BODY, 32, 17, 15, -44, 46, 0);
        S(bike, BODY, 24, 7, 9, 50, 45, 0);
        B(bike, PAL.droneRed, 50, 3, 30.5, -46, 40, 0);
        const lr = Decal(bike, lizardLogoTex(), 26, 18, -44, 48, -15.3); lr.rotation.y = Math.PI;
        // frame
        Rod(bike, FRAME, 4.5, [-30, 40, 0], [34, 52, 0]);
        Rod(bike, FRAME, 4, [-6, 30, 0], [34, 52, 0]);
        Rod(bike, FRAME, 4, [-34, 46, 0], [-26, 64, 0]);
        // leg shield with logo
        const shield = S(bike, BODY, 6, 26, 15, 28, 52, 0); shield.rotation.z = -0.35;
        const ls = Decal(bike, lizardLogoTex(), 18, 13, 26, 54, -15.5); ls.rotation.y = Math.PI;
        // fork, column, handlebar
        Rod(bike, FRAME, 3.5, [50, 24, 5], [38, 92, 5]);
        Rod(bike, FRAME, 3.5, [50, 24, -5], [38, 92, -5]);
        Rod(bike, FRAME, 3, [36, 94, -16], [36, 94, 16]);
        Rod(bike, FRAME, 3, [38, 92, 0], [30, 96, 0]);
        S(bike, PAL.dark, 3.4, 3.4, 5, 36, 94, 17); S(bike, PAL.dark, 3.4, 3.4, 5, 36, 94, -17);
        S(bike, 0xFFF1B0, 5, 5, 5, 52, 76, 0);
        // basket
        const bk = G(bike, 62, 74, 0);
        for (const [bx, bz] of [[-10, -12], [10, -12], [-10, 12], [10, 12]]) Rod(bk, 0xE8D8C0, 1, [bx, -9, bz], [bx, 9, bz]);
        for (const by of [-9, 0, 9]) { Rod(bk, 0xE8D8C0, 1, [-10, by, -12], [10, by, -12]); Rod(bk, 0xE8D8C0, 1, [-10, by, 12], [10, by, 12]); Rod(bk, 0xE8D8C0, 1, [10, by, -12], [10, by, 12]); Rod(bk, 0xE8D8C0, 1, [-10, by, -12], [-10, by, 12]); }
        B(bk, 0xE8D8C0, 20, 1, 24, 0, -9, 0);
        // seat
        B(bike, 0x6E3E3A, 30, 7, 14, -24, 66, 0);
        // pedals
        const crank = G(bike, -4, 28, 0);
        B(crank, PAL.dark, 3, 22, 3, 0, 0, 7); B(crank, PAL.dark, 3, 22, 3, 0, 0, -7).rotation.z = Math.PI;
        addOutlines(bike);
        const turning = [...wheels, crank];
        turning.forEach(w => mergeStill(w)); mergeStill(bike, turning);
        bike.children.sort((a, b) => (turning.includes(b) ? 1 : 0) - (turning.includes(a) ? 1 : 0));
        bike.traverse(m => { if (m.geometry) m.geometry.userData.shared = true; if (m.material) m.material.userData.cached = true; });
        bikesMade.set(o, bike);
    }
    return bikesMade.get(o).clone();
}
export function buildBiker(idx, lizardIdx) {
    const o = BIKERS[idx % BIKERS.length];
    const lz = lizardIdx != null ? LIZARD_SKINS[lizardIdx % LIZARD_SKINS.length] : null;
    const root = new THREE.Group();
    const rig = G(root);
    const bike = makeBike(o); rig.add(bike);
    const [back, front, crank] = bike.children, wheels = [back, front];
    // rider
    const rider = buildHuman(o, { pose: 'sit', lizard: lz, keepHat: !!lz });
    rider.position.set(-30, 66 - 84 + 2, 0);
    bike.add(rider);
    const holder = G(root); holder.add(rig);
    if (rider.userData.rigged) holder.scale.setScalar(182 / 196 * 0.97);       // the same size as on foot
    else fitBottom(root, holder, 210, 172);
    root.userData.update = function (dt) {
        const t = (root.userData.t = (root.userData.t || 0) + dt);
        // (any faster and the spokes would seem to turn backwards)
        const over = stepped(root), roll = over == null ? dt * 14 : Math.max(-dt * 18, Math.min(dt * 18, over / bike.getWorldScale(_ws).y / 25));
        for (const w of wheels) w.rotation.z -= roll;
        crank.rotation.z -= roll * 0.7;
        bike.position.y = Math.abs(Math.sin(t * 18)) * 1.2;
        rider.userData.update(dt, 'sit');
    };
    addOutlines(root);
    return root;
}

// ---------------------------------------------------------------- DESERT RIDERS
// In the desert the moped lizards trade up: Egyptian lizards race chariots
// pulled by a plumed horse, or plod along on camels with mail-stuffed
// saddlebags. Both face +x like the bikes and fit a similar box.
function quadLeg(parent, x, y, z, up, low, r, color, hoof) {
    const hip = G(parent, x, y, z);
    Cap(hip, color, r, up, 0, -up / 2, 0);
    const knee = G(hip, 0, -up, 0);
    Cap(knee, color, r * 0.72, low, 0, -low / 2, 0);
    Cy(knee, hoof, r * 0.8, r * 0.95, 7, 0, -low - r * 0.4, 0, 10);
    return { hip, knee };
}
// a lizard in Egyptian dress, for riding
function egyptRider(idx, lizardIdx, outfit, pose) {
    return egyptLizard(idx, LIZARD_SKINS[(lizardIdx == null ? idx : lizardIdx) % LIZARD_SKINS.length], outfit, pose);
}
// one of the desert's animals: the Meshy model, h tall, running through its own animation
function beast(id, parent, h) {
    const r = meshyRig(id), k = h / (r.box.max.y - r.box.min.y);
    r.obj.scale.setScalar(k); r.obj.position.y = -r.box.min.y * k;
    parent.add(r.obj);
    return r;
}
function meshyChariot(idx, lizardIdx) {
    const root = new THREE.Group(), all = G(root), car = G(all, -70, 0, 0), WH = 47.4, wheels = [];
    const body = meshy('chariot'); body.position.y = WH - 9.8; car.add(body);
    for (const s of [-1, 1]) { const w = G(car, -89.5, WH, s * 70), m = meshy('chariotwheel'); m.position.y = -WH; w.add(m); wheels.push(w); }
    const hg = G(all, 98, 0, 0), horse = beast('horse', hg, 248);
    const outfit = CHARIOT_RIDERS[idx % CHARIOT_RIDERS.length], rider = egyptRider(idx, lizardIdx, outfit, 'stand'), floor = 74;
    rider.position.set(-88, 0, 0); car.add(rider);
    const { arms, torso } = rider.userData.parts, [hand, other] = arms, F = (rider.userData.grips || {}).F;
    rider.userData.tweak = () => {
        // drawn back to throw (arm: how far), trembling with it; then right over the front (over)
        const back = st.arm * st.arm * (3 - 2 * st.arm), shake = st.arm >= 1 ? Math.sin(st.t * 45) * 0.03 : 0;
        torso.rotation.z = -0.1 + Math.sin(st.t * 12) * 0.03 * (1 - back) + back * 0.36 - st.over * 0.4;
        for (const { sh, el } of arms) { sh.rotation.set(0, 0, 0.95 + Math.sin(st.t * 12) * 0.07); el.rotation.z = 0.6; }
        hand.sh.rotation.z += back * 2.3 + shake + st.over * 0.5; hand.el.rotation.z += back * 0.6 - st.over * 0.5;
        other.sh.rotation.z += back * (outfit === 'guard' ? -0.4 : 0.55);            // the other one points the way, or keeps the shield down out of his face
        // the guard throws his own spear; the crook is only put away for a moment
        if (F) F.visible = !(st.arm > 0 || st.over > 0 || (st.threw && outfit === 'guard'));
    };
    const st = { t: 0, arm: 0, over: 0 };
    root.userData.draw = (k, over) => { st.arm = k; st.over = over || 0; st.threw = true; };
    root.userData.hand = (out) => hand.el.localToWorld(out.set(0, -26, 0));
    // the reins, back to his hands
    for (const z of [-1, 1]) Rod(all, 0x5E3B24, 1.5, [-62, 196, z * 24], [184, 146, z * 14]).userData.noHull = true;
    all.scale.setScalar(182 / 196);
    root.userData.wide = 1;
    root.userData.update = (dt) => {
        st.t += dt;
        const over = stepped(root);
        horse.pose(dt, [], 'run', over == null ? 1.15 : horse.stride('run', over, dt, TROT));
        for (const w of wheels) w.rotation.z -= over == null ? dt * 9 : over / all.getWorldScale(_ws).y / WH;
        car.position.y = Math.abs(Math.sin(st.t * 17)) * 1.6;
        rider.position.y = floor;
        rider.userData.update(dt, 'stand');
    };
    addOutlines(root);
    return root;
}
function meshyCamel(idx, lizardIdx) {
    const root = new THREE.Group(), all = G(root), camel = beast('camel', all, 236);
    const rider = egyptRider(idx + 3, lizardIdx, CAMEL_RIDERS[idx % CAMEL_RIDERS.length], 'stand');
    const { arms, legs, torso } = rider.userData.parts, st = { t: 0 };
    rider.userData.tweak = () => {
        torso.rotation.z = -0.06 + Math.sin(st.t * 3) * 0.05;
        for (const { hip, knee, s } of legs) { hip.rotation.set(-s * 0.35, 0, 1.15); knee.rotation.z = -1.0; }
        for (const { sh, el } of arms) { sh.rotation.set(0, 0, 0.6); el.rotation.z = 0.95; }
    };
    all.add(rider);
    all.scale.setScalar(182 / 196);
    root.userData.update = (dt) => {
        st.t += dt;
        const over = stepped(root);
        camel.pose(dt, [], 'walk', over == null ? 1.1 : camel.stride('walk', over, dt, WALK));
        rider.position.set(-14, 104 + Math.abs(Math.sin(st.t * 3)) * 3, 0);
        rider.userData.update(dt, 'stand');
    };
    addOutlines(root);
    return root;
}

// ---------------------------------------------------------------- THE DESERT CATS
// kind: 'catblack', 'catspot' or 'catginger'. Poses: idle, run (then, for a
// leap), leap, fly, land, stalk, sit, pounce. About 130 long, facing +x.
// userData.look(x, y, z): turns the head and the eyes to that spot (in the world); look()
// lets them go again.
export const CAT_KINDS = ['catblack', 'catspot', 'catginger'];
function rigged4(id, h, plain) {
    const root = new THREE.Group();
    if (!hasRig(id)) { const g = plain(); root.add(g); root.userData.update = () => {}; addOutlines(root); return root; }
    const r = beast(id, root, h), once = { leap: 1, fly: 0, land: 1, pounce: 1, whip: 1, dead: 1 };
    root.userData.rigged = r;
    root.userData.update = (dt, state, rate) => {
        const over = stepped(root), goes = over != null && (state === 'walk' || state === 'run' || state === 'stalk');
        r.pose(dt, [], state || 'idle', goes ? r.stride(state, over, dt, state === 'run' ? TROT : 3.2) : rate || 1, null, null, !!once[state || 'idle']);
    };
    return root;
}
function plainCat(coat, h) {        // a stand-in, for when the model didn't load
    const g = new THREE.Group(), k = h / 100;
    g.scale.setScalar(k);
    S(g, coat, 42, 18, 16, 0, 48, 0); S(g, coat, 19, 17, 17, 46, 74, 0);
    for (const z of [-9, 9]) { Co(g, coat, 6, 16, 44, 94, z, 8); S(g, 0xF5D547, 3, 4, 2, 62, 78, z * 0.7); for (const x of [-28, 28]) Cap(g, coat, 5, 30, x, 20, z, 0); }
    Cap(g, coat, 4, 44, -52, 66, 0).rotation.z = 0.7;
    return g;
}
export function buildCat(kind) {
    const root = rigged4(kind, 100, () => plainCat({ catblack: 0x3B3133, catspot: 0xC9B28C, catginger: 0xD9752E }[kind], 100));
    root.userData.look = () => {};
    if (root.userData.rigged) watchful(root, kind);
    return root;
}
// Their faces, seen from straight in front (yaw: which way that is on the resting model),
// in thousandths of the model's units from the head bone: the inside of each eye.
const CAT_EYES = {
    catblack: { yaw: -0.5, white: '#B3BE5C', pupil: '#2A0A08', pw: 17, ph: 34, eyes: [
        [[-96, 32], [-74, 35], [-54, 33], [-42, 15], [-36, 1], [-58, -3], [-82, 0], [-93, 14]],
        [[91, 35], [62, 35], [47, 29], [37, 11], [33, 3], [58, -2], [82, 4], [90, 20]]] },
    catspot: { yaw: -0.6, white: '#A3C577', pupil: '#2A0E10', pw: 20, ph: 36, eyes: [
        [[-66, 3], [-52, 14], [-36, 15], [-22, 5], [-16, -9], [-15, -24], [-36, -25], [-54, -18]],
        [[79, 4], [68, 14], [52, 14], [38, 4], [32, -10], [31, -24], [48, -25], [66, -17]]] },
    catginger: { yaw: -0.15, up: 0.1, white: '#F4F1EE', pupil: '#4E2A34', pw: 22, ph: 44, eyes: [
        [[-104, 40], [-90, 41], [-75, 30], [-65, 10], [-64, -14], [-80, -18], [-100, -13], [-114, 8], [-112, 28]],
        [[4, 10], [10, 25], [25, 33], [42, 37], [58, 32], [73, 16], [66, 2], [50, -12], [28, -18], [5, -14]]] },
};
const LOOKS = 5, LEVELS = 3, eyeMats = {};       // how many ways the eyes can point: across, and up and down
// one eye, drawn looking every way there is, for the patch to slide about on
function eyeMaterial(key, d, poly, box) {
    if (eyeMats[key]) return eyeMats[key];
    const CW = 96, CH = 96, [x0, y0, w, h] = box;
    const c = document.createElement('canvas'); c.width = CW * LOOKS; c.height = CH * LEVELS;
    {
        const g = c.getContext('2d');
        const px = (x) => (x - x0) / w * CW, py = (y) => CH - (y - y0) / h * CH;
        const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
        const rx = (Math.max(...xs) - Math.min(...xs)) / 2 - d.pw * 0.45, ry = (Math.max(...ys) - Math.min(...ys)) * 0.2;
        for (let i = 0; i < LOOKS; i++) for (let j = 0; j < LEVELS; j++) {
            g.save(); g.translate(i * CW, (LEVELS - 1 - j) * CH);
            g.beginPath(); poly.forEach((p, q) => g[q ? 'lineTo' : 'moveTo'](px(p[0]), py(p[1]))); g.closePath(); g.clip();
            g.fillStyle = d.white; g.fillRect(0, 0, CW, CH);
            const ex = mx + (i / (LOOKS - 1) * 2 - 1) * rx, ey = my + (j / (LEVELS - 1) * 2 - 1) * ry;
            g.fillStyle = d.pupil; g.beginPath(); g.ellipse(px(ex), py(ey), d.pw / 2 / w * CW, d.ph / 2 / h * CH, 0, 0, 7); g.fill();
            g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(px(ex - d.pw * 0.15), py(ey + d.ph * 0.25), d.pw * 0.2 / w * CW, 0, 7); g.fill();
            g.restore();
        }
    }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    map.repeat.set(1 / LOOKS, 1 / LEVELS); map.minFilter = THREE.LinearFilter; map.generateMipmaps = false;
    return (eyeMats[key] = patchMaterial(map));
}
function watchful(root, kind) {
    const r = root.userData.rigged, d = CAT_EYES[kind], head = r.bone('head'), neck = r.bone('neck2'), NONE = new THREE.Quaternion();
    const face = new THREE.Vector3(Math.cos(d.yaw), 0, -Math.sin(d.yaw)), up = new THREE.Vector3(0, 1, 0), right = up.clone().cross(face);
    const mid = r.at('head').addScaledVector(up, d.up || 0), mats = [];
    d.eyes.forEach((poly, i) => {
        const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), x0 = Math.min(...xs) - 3, y0 = Math.min(...ys) - 3, w = Math.max(...xs) + 3 - x0, h = Math.max(...ys) + 3 - y0;
        const at = mid.clone().addScaledVector(right, (x0 + w / 2) / 1000).addScaledVector(up, (y0 + h / 2) / 1000);
        const m = eyeMaterial(kind + i, d, poly, [x0, y0, w, h]);
        r.wear(patch(kind, 'eye' + i, at.toArray(), face.clone().negate().toArray(), w / 1000, h / 1000, 0.003), m);
        mats.push(m);
    });
    // the same three ways as the head bone itself sees them
    const inv = r.rest('head').invert(), fL = face.clone().applyQuaternion(inv), rL = right.clone().applyQuaternion(inv), uL = up.clone().applyQuaternion(inv);
    const goal = new THREE.Vector3(), dir = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), par = new THREE.Quaternion();
    const pos = new THREE.Vector3(), sc = new THREE.Vector3(), slow = new THREE.Quaternion(), MOST = 1.35;
    let on = false, w = 0;
    root.userData.look = (x, y, z) => { on = x !== undefined; if (on) goal.set(x, y, z); };
    // turns a bone by `turn`, as seen in the world
    const swing = (b, by) => { b.parent.matrixWorld.decompose(pos, par, sc); b.quaternion.copy(par.invert().multiply(by).multiply(b.getWorldQuaternion(q))); b.updateWorldMatrix(false, true); };
    const base = root.userData.update;
    root.userData.update = (dt, state, rate) => {
        base(dt, state, rate);
        w += ((on ? 1 : 0) - w) * Math.min(1, dt * 7);
        let ex = 0, ey = 0;
        if (w > 0.01) {
            neck.updateWorldMatrix(true, true);
            head.getWorldPosition(dir).sub(goal).negate().normalize();
            v.copy(fL).applyQuaternion(head.getWorldQuaternion(q));
            turn.setFromUnitVectors(v, dir);
            const ang = 2 * Math.acos(Math.min(1, Math.abs(turn.w)));
            if (ang > MOST) turn.slerp(NONE, 1 - MOST / ang);
            slow.slerp(turn, Math.min(1, dt * 9));       // the head follows a moment after the eyes
            swing(neck, turn.copy(NONE).slerp(slow, 0.35 * w));
            swing(head, turn.copy(NONE).slerp(slow, 0.65 * w));
            head.getWorldQuaternion(q);
            ex = v.copy(rL).applyQuaternion(q).dot(dir); ey = v.copy(uL).applyQuaternion(q).dot(dir);
        } else slow.identity();
        const i = Math.round((Math.max(-1, Math.min(1, ex * 2.2)) + 1) / 2 * (LOOKS - 1)), j = Math.round((Math.max(-1, Math.min(1, ey * 2.2)) + 1) / 2 * (LEVELS - 1));
        for (const m of mats) m.map.offset.set(i / LOOKS, j / LEVELS);
    };
}
// Cleocatra, the Great Sphynx (sphynx.js): 330 tall. Also walks, roars, whips her tail,
// sits and (once) lies down.
// In the state 'swat' she rears up on her back legs (userData.rear, 0 to 1) and brings a
// front paw round (userData.paw: 0 held high, 1 all the way down): posed joint by joint.
export function buildSphynx() {
    const root = rigged4('sphynx', 330, () => plainCat(0xE0A890, 330)), r = root.userData.rigged;
    root.userData.rear = root.userData.paw = 0;
    if (!r) return root;
    const base = root.userData.update, Z = new THREE.Vector3(0, 0, 1), turns = [], shift = [];
    const bend = (name, a) => { const i = r.I(name.replace('.', ''));       // (the loader drops the dots)
        if (i >= 0) (turns[i] = turns[i] || new THREE.Quaternion()).setFromAxisAngle(Z, a); };
    shift[r.I('hips')] = new THREE.Vector3();
    root.userData.update = (dt, state, rate) => {
        if (state !== 'swat') return base(dt, state, rate);
        const k = root.userData.rear, p = root.userData.paw;
        bend('hips', 0.75 * k); bend('spine2', 0.95 * k); bend('spine_03', 1.05 * k); bend('chest', 1.12 * k);
        bend('neck_01', 0.8 * k); bend('neck2', 0.5 * k); bend('head', (0.3 - 0.25 * p) * k);
        bend('tail_01', 0.35 * k); bend('tail1', 0);
        for (const s of ['R', 'L']) { bend('rearUpr.' + s, 0.12 * k); bend('rearLwr.' + s, -0.1 * k); bend('rearHorselink.' + s, 0); bend('rearToe.' + s, 0); }
        const a = (2.9 - 2.15 * p) * k;                         // the paw that does it
        bend('frontUpr.R', a); bend('frontLwr.R', a + 0.25 * k); bend('frontHorselink.R', a - 0.1 * k); bend('frontToe.R', a + 0.5 * k);
        bend('frontUpr.L', 1.0 * k); bend('frontLwr.L', 1.5 * k); bend('frontHorselink.L', 0.9 * k); bend('frontToe.L', 0.6 * k);
        r.pose(dt, turns, null, 1, null, shift);
    };
    return root;
}
// Sobek Snaps, god of the river (sobek.js): on two legs, h to the top of his crown. Clips: idle,
// walk, roar, slam (once), swim. key: a new one starts a once-only clip over.
export function buildSobek(h = 560) {
    const root = new THREE.Group();
    if (!hasRig('sobek')) {
        const g = G(root); g.scale.setScalar(h / 560);
        S(g, 0x5E8F6E, 90, 130, 70, 0, 250, 0); S(g, 0x5E8F6E, 95, 55, 55, 40, 400, 0); Cy(g, 0xE8B84A, 40, 34, 110, 0, 490, 0, 10);
        for (const z of [-40, 40]) { Cap(g, 0x5E8F6E, 28, 110, 0, 80, z, 0); Cap(g, 0x5E8F6E, 22, 130, 50, 270, z * 2, 0); }
        root.userData.update = () => {}; addOutlines(root); return root;
    }
    const r = beast('sobek', root, h);
    let was = null, look = 0;
    root.userData.rigged = r;
    root.userData.update = (dt, state, rate, key) => {
        const over = stepped(root), clip = state || 'idle';
        if (clip === 'slam' && key !== was) r.pose(0, [], 'idle', 0);
        was = key;
        r.pose(dt, [], clip, clip === 'walk' && over != null ? r.stride('walk', over, dt, WALK) : rate || 1, null, null, clip === 'slam');
        // jaws first: his head thrown back on his neck, as far as root.userData.look says
        look += ((root.userData.look || 0) - look) * Math.min(1, dt * 12);
        if (look > 0.01) { r.bone(MX + 'Neck').rotateX(-look * 0.4); r.bone(MX + 'Head').rotateX(-look * 0.6); }
    };
    return root;
}
// A baby in a home-made hero suit who climbs Cap Uthoff's turret: hand over hand up to the
// ledge, where he stands up, turns round and waves; on up to the eaves for a look back over
// his shoulder; then a long slide down. Null until his model has loaded.
// from, ledge, to: how high his feet go. wall(y): how far out the wall is at that height.
let kidHull = null;       // a finer outline: the usual one would swallow a face this small
export function buildClimbingKid(h, from, ledge, to, wall) {
    if (!hasRig('climbkid')) return null;
    const root = new THREE.Group(), r = beast('climbkid', root, h), k = r.obj.scale.x, head = r.I(MX + 'Head');
    if (!kidHull) { kidHull = skinnedOutlineMaterial().clone(); kidHull.uniforms.thickness.value = 0.0008; kidHull.userData.cached = true; }
    r.obj.traverse(o => { if (o.userData.isHull) o.material = kidHull; });
    const held = new Set([head]), turn = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), rate = 1.5;
    const ARM = ['LeftArm', 'LeftForeArm', 'LeftHand'].map(n => r.I(MX + n)), waveHeld = new Set(ARM), armUp = new THREE.Quaternion(), foreUp = new THREE.Quaternion(), FWD = new THREE.Vector3(1, 0, 0);
    const REACH = h * 0.3, WAVE = 3.2, ease = (x) => x * x * (3 - 2 * x);
    // in the middle of the climb he's flat to the wall; standing on the ledge he's just off it
    let state = 'up', t = 0, y = from + Math.random() * (ledge - from) * 0.8, look = 0, about = 0, waved = false;
    const go = (s) => { state = s; t = 0; };
    root.userData.update = (dt) => {
        t += dt;
        const len = r.length('climb');
        if (state === 'up') {
            y += r.travel * k * rate / len * r.surge() * dt;
            if (!waved && y >= ledge) { y = ledge; waved = true; go('wave'); }
            else if (y >= to) go('look');
        } else if (state === 'wave') { if (t > WAVE + 0.9) go('up'); }
        else if (state === 'look') { if (t > 2) go('slide'); }
        else {
            y -= Math.min(130, 30 + t * 140) * dt;
            if (y <= from) { y = from; waved = false; go('up'); }
        }
        const waving = state === 'wave';
        // round to face the street, and back to the wall again
        about = waving ? ease(Math.min(1, t / 0.45, Math.max(0, (WAVE + 0.9 - t) / 0.45))) : 0;
        look += ((state === 'look' || state === 'slide' ? 1 : 0) - look) * Math.min(1, dt * 5);
        turn.setFromAxisAngle(UP, look * -1.6);
        const turns = []; if (look > 0.01) turns[head] = turn;
        const arm = waving && t > 0.4 && t < WAVE + 0.3;
        if (arm) {          // the arm well out to the side: straight up it would be lost behind his head
            const s = Math.sin((t - 0.4) * 11);
            turns[ARM[0]] = armUp.setFromAxisAngle(FWD, 0.5 + s * 0.14);
            turns[ARM[1]] = turns[ARM[2]] = foreUp.setFromAxisAngle(FWD, 0.85 + s * 0.5);
        }
        // (the rest of him stands as the wave has it)
        r.pose(dt, turns, waving ? 'wave' : 'climb', state === 'up' ? rate : waving ? 0.5 : 0, arm ? waveHeld : look > 0.01 ? held : null, null, waving);
        r.obj.rotation.set(state === 'slide' ? Math.sin(t * 9) * 0.05 : 0, Math.PI / 2 - look * 0.5 - about * Math.PI, 0);
        // he hugs the wall, and swings out over anything that sticks out of it
        let out = 0;
        for (let d = 0; d <= h; d += h / 6) out = Math.max(out, wall(y + d) - Math.max(0, d - h * 0.8) * 0.4);
        const off = (waving ? wall(y + h / 2) + h * 0.2 : out + REACH);
        root.position.y = y;
        root.position.z += (off - root.position.z) * (dt ? Math.min(1, dt * 7) : 1);
    };
    root.userData.update(0);
    addOutlines(root);
    return root;
}
// Agent Barklee, for his codec picture. Poses: idle, walk.
export const buildBarklee = () => hasRig('barklee') ? rigged4('barklee', 190) : null;

const HORSE_COATS = [
    { coat: 0xEFE6D6, mane: 0x8A7A66 },   // white
    { coat: 0x9A5B36, mane: 0x2E2220 },   // bay
    { coat: 0x3B3133, mane: 0x1E1819 },   // black
];
export function buildChariot(idx, lizardIdx) {
    idx = idx || 0;
    if (hasRig('horse') && meshy('chariot') && meshy('chariotwheel')) return meshyChariot(idx, lizardIdx);
    const coat = HORSE_COATS[idx % HORSE_COATS.length];
    const root = new THREE.Group();
    const rig = G(root);
    // ---- horse (front at +x)
    const horse = G(rig, 78, 0, 0); horse.scale.setScalar(1.25);
    const body = G(horse, 0, 0, 0);
    S(body, coat.coat, 52, 27, 22, 0, 108, 0);
    S(body, coat.coat, 24, 24, 20, 34, 112, 0);                    // chest
    S(body, coat.coat, 26, 25, 21, -34, 110, 0);                   // rump
    const neck = G(body, 38, 118, 0); neck.rotation.z = -0.65;
    Cap(neck, coat.coat, 13, 40, 0, 24, 0);
    const head = G(neck, 0, 50, 0); head.rotation.z = 0.65 - 2.3;
    S(head, coat.coat, 13, 27, 12, 0, 18, 0);
    S(head, shade(coat.coat, 0.8), 9, 9, 9, 0, 40, 0);              // muzzle
    S(head, 0x241C1C, 2.6, 2.6, 2.6, 6, 6, 10.4);                    // eye
    S(head, 0x241C1C, 2.6, 2.6, 2.6, 6, 6, -10.4);
    for (const s of [-1, 1]) { const e = Co(head, coat.coat, 4, 13, -6, -10, s * 6); e.rotation.z = 0.4; }
    // gold bridle, blinkers and a tall ostrich plume
    Tor(head, EG.gold, 11, 1.6, 0, 30, 0).rotation.y = Math.PI / 2;
    B(head, EG.lapis, 8, 8, 1.5, 4, 6, 12.5); B(head, EG.lapis, 8, 8, 1.5, 4, 6, -12.5);
    const plume = G(head, -6, -16, 0);
    Cy(plume, EG.gold, 2, 3, 8, 0, 0, 0, 8);
    const feather = S(plume, 0xD9524A, 6, 18, 3, -4, 18, 0); feather.rotation.z = 0.3;
    S(plume, 0x3FB8A8, 4, 12, 3.4, -3, 14, 0).rotation.z = 0.3;
    // mane along the neck
    for (let i = 0; i < 6; i++) { const m = S(neck, coat.mane, 5, 8, 3, -11, 8 + i * 8, 0); m.rotation.z = 0.5; }
    // tail
    const tail = G(body, -56, 118, 0);
    const tl = Co(tail, coat.mane, 8, 46, -6, -22, 0, 10); tl.rotation.z = -0.3 + Math.PI;
    // striped saddle cloth
    S(body, stripes('#2F5DA8', '#E8B84A'), 26, 12, 23.5, -4, 126, 0);   // saddle cloth
    const legs = [];
    for (const [lx, z, ph] of [[30, 10, 0], [30, -10, 0.6], [-34, 10, Math.PI], [-34, -10, Math.PI + 0.6]]) {
        const l = quadLeg(body, lx, 96, z, 40, 46, 7.5, coat.coat, 0x3A2E2A);
        l.ph = ph; legs.push(l);
    }
    // ---- chariot (behind the horse)
    const car = G(rig, -90, 0, 0);
    const wheels = [];
    for (const z of [26, -26]) {
        const w = G(car, 0, 38, z);
        Tor(w, 0x8D5A34, 34, 4, 0, 0, 0);
        Tor(w, EG.gold, 30, 1.6, 0, 0, 0);
        for (let i = 0; i < 3; i++) { const sp = B(w, 0x8D5A34, 2.4, 60, 2.4, 0, 0, 0); sp.rotation.z = i * Math.PI / 3; }
        S(w, EG.gold, 5, 5, 5, 0, 0, 0);
        wheels.push(w);
    }
    Cy(car, 0x5E3B24, 3, 3, 56, 0, 38, 0, 8).rotation.x = Math.PI / 2;   // axle
    B(car, 0x7A4A2E, 54, 5, 44, 6, 66, 0);                               // floor
    // breastwork: red side panels with gold rims, open at the back
    const pan = toon(0xB8433A);
    for (const z of [21, -21]) {
        B(car, pan, 50, 34, 3, 6, 85, z);
        B(car, EG.gold, 52, 3, 4, 6, 102, z);
        B(car, EG.gold, 3, 34, 4, 31, 85, z);
    }
    const front = Cy(car, pan, 22, 22, 36, 31, 84, 0, 16, ); front.scale.set(0.35, 1, 1);
    Tor(car, EG.gold, 22, 2, 31, 102, 0, Math.PI).rotation.set(Math.PI / 2, 0, -Math.PI / 2);
    // sun disc on the side
    S(car, EG.gold, 9, 9, 1.4, 6, 86, 22.8);
    S(car, EG.carn, 5, 5, 1.6, 6, 86, 23.2);
    // a bundle of mail scrolls in the back
    for (let i = 0; i < 4; i++) { const sc = Cy(car, EG.linen, 4, 4, 30, -8 + i * 3, 74 + (i % 2) * 6, -8 + i * 5, 10); sc.rotation.x = Math.PI / 2; }
    // draught pole up to the yoke on the horse
    Rod(rig, 0x7A4A2E, 3, [-56, 68, 0], [118, 146, 0]);
    B(rig, 0x7A4A2E, 6, 5, 52, 118, 150, 0);
    // ---- driver, standing with the reins
    const outfit = idx % 2 ? 'guard' : 'pharaoh';
    const rider = egyptRider(idx, lizardIdx, outfit, 'stand');
    rider.position.set(-92, 68, 0);
    rig.add(rider);
    const rp = rider.userData.parts;
    const drive = () => { for (const { sh, el } of rp.arms) { sh.rotation.z = 1.15; el.rotation.z = 0.55; sh.rotation.x = 0; } };
    rider.userData.update(0.016, 'stand'); drive();
    // reins from the near hand to the bridle
    rig.updateMatrixWorld(true);
    const hp = new THREE.Vector3(0, -26, 0); rp.arms[0].el.localToWorld(hp); rig.worldToLocal(hp);
    const bp = new THREE.Vector3(0, 26, 11); head.localToWorld(bp); rig.worldToLocal(bp);
    Rod(rig, 0x5E3B24, 1.2, [hp.x, hp.y, 10], [bp.x, bp.y, 11]);
    Rod(rig, 0x5E3B24, 1.2, [hp.x, hp.y, -10], [bp.x, bp.y, -11]);
    const holder = G(root); holder.add(rig);
    fitBottom(root, holder, 300, 200);
    root.userData.update = function (dt) {
        const t = (root.userData.t = (root.userData.t || 0) + dt);
        const g = t * 11;
        for (const l of legs) {
            l.hip.rotation.z = Math.sin(g + l.ph) * 0.55;
            l.knee.rotation.z = -Math.max(0, Math.sin(g + l.ph + 1.4)) * 1.1;
        }
        body.position.y = Math.abs(Math.sin(g)) * 5;
        body.rotation.z = Math.sin(g) * 0.04;
        neck.rotation.z = -0.65 + Math.sin(g + 0.6) * 0.08;
        tail.rotation.z = Math.sin(t * 6) * 0.15 + 0.25;
        plume.rotation.z = Math.sin(g) * 0.15;
        for (const w of wheels) w.rotation.z -= dt * 9;
        car.position.y = Math.abs(Math.sin(t * 17)) * 1.5;
        rider.position.y = 68 + car.position.y;
        rider.userData.update(dt, 'stand'); drive();
    };
    addOutlines(root);
    return root;
}
export function buildCamelRider(idx, lizardIdx) {
    idx = idx || 0;
    if (hasRig('camel')) return meshyCamel(idx, lizardIdx);
    const CAMEL = [0xCFA571, 0xB98A55, 0xE2C495][idx % 3];
    const root = new THREE.Group();
    const rig = G(root);
    const body = G(rig);
    S(body, CAMEL, 50, 26, 24, 0, 140, 0);
    S(body, CAMEL, 28, 30, 20, -6, 166, 0);                        // hump
    S(body, CAMEL, 20, 22, 20, 36, 136, 0);                        // chest
    // neck dips forward, then the head comes up
    const neck = G(body, 44, 140, 0);
    const n1 = Cap(neck, CAMEL, 11, 34, 0, 0, 0); n1.position.set(16, -4, 0); n1.rotation.z = 1.25;
    const n2 = Cap(neck, CAMEL, 9.5, 40, 0, 0, 0); n2.position.set(40, 20, 0); n2.rotation.z = -0.35;
    const head = G(neck, 48, 50, 0);
    S(head, CAMEL, 20, 11, 10.5, 10, 0, 0);
    S(head, shade(CAMEL, 0.92), 9, 8, 9, 26, -4, 0);              // droopy muzzle
    S(head, 0x8A6A4A, 5, 2, 7, 30, -10, 0);                          // lip
    for (const s of [-1, 1]) {
        S(head, 0x241C1C, 2.4, 2.4, 2.4, 6, 4, s * 9.6);
        S(head, shade(CAMEL, 0.85), 5, 2.4, 3, 5, 7, s * 9.6);     // sleepy eyelid
        S(head, CAMEL, 3, 5, 2.4, -6, 10, s * 7);                   // ear
    }
    // tassel halter in turquoise and red
    Tor(head, 0x3FB8A8, 9, 1.4, 16, -2, 0).rotation.y = Math.PI / 2;
    for (let i = 0; i < 3; i++) S(head, 0xD9524A, 2.4, 4, 2.4, 10 + i * 5, -12, 10);
    // tail
    const tail = G(body, -48, 146, 0);
    Cy(tail, CAMEL, 2.5, 2, 30, -4, -14, 0, 8).rotation.z = -0.25;
    S(tail, 0x6E4E36, 3.5, 6, 3.5, -8, -30, 0);
    // saddle blanket, saddle and bags of mail
    B(body, stripes("#B8433A", "#E8B84A"), 44, 28, 50, -6, 166, 0);
    B(body, 0x7A4A2E, 34, 8, 30, -6, 194, 0);
    B(body, 0x7A4A2E, 4, 16, 6, 10, 202, 0);
    B(body, 0x7A4A2E, 4, 16, 6, -22, 202, 0);
    for (const z of [26, -26]) {
        const bag = S(body, 0xA86E44, 16, 18, 7, -24, 146, z);
        if (z > 0) { const d = Decal(body, envelopeTex(), 16, 11, -24, 148, z + 7.2); d.rotation.z = 0.15; }
        bag.rotation.z = 0.1;
    }
    const legs = [];
    for (const [lx, z, ph] of [[34, 11, 0], [34, -11, Math.PI], [-32, 11, 0.4], [-32, -11, Math.PI + 0.4]]) {
        const l = quadLeg(body, lx, 128, z, 54, 60, 7, CAMEL, 0x7A5A44);
        l.ph = ph; legs.push(l);
    }
    // the rider sits up on the hump
    const outfit = ['scribe', 'priest', 'porter'][idx % 3];
    const rider = egyptRider(idx + 3, lizardIdx, outfit, 'stand');
    rider.position.set(-8, 196 - 84 + 6, 0);
    body.add(rider);
    const rp = rider.userData.parts;
    const seat = () => {
        rp.legs.forEach(({ hip, knee }) => { hip.rotation.z = 0.95; knee.rotation.z = -1.0; });
        rp.arms.forEach(({ sh, el }, i) => { sh.rotation.z = i ? 0.9 : 0.6; el.rotation.z = 0.9; });
        rp.torso.rotation.z = -0.08;
    };
    rider.userData.update(0.016, 'stand'); seat();
    const holder = G(root); holder.add(rig);
    fitBottom(root, holder, 240, 240);
    root.userData.update = function (dt) {
        const t = (root.userData.t = (root.userData.t || 0) + dt);
        const g = t * 5;
        // pacing gait: legs on the same side move together
        for (const l of legs) {
            l.hip.rotation.z = Math.sin(g + l.ph) * 0.38;
            l.knee.rotation.z = -Math.max(0, Math.sin(g + l.ph + 1.6)) * 0.8;
        }
        body.position.y = Math.abs(Math.sin(g)) * 4;
        body.rotation.x = Math.sin(g) * 0.03;
        neck.rotation.z = Math.sin(g * 2) * 0.06;
        head.rotation.z = -Math.sin(g * 2) * 0.08;
        tail.rotation.z = Math.sin(t * 3) * 0.2;
        rider.rotation.z = Math.sin(g) * 0.05;
        rider.userData.update(dt, 'stand'); seat();
    };
    addOutlines(root);
    return root;
}

// ---------------------------------------------------------------- PICKUPS
export function buildMail() {
    const root = new THREE.Group();
    const spin = G(root, 0, 0, 0);
    const env = new THREE.Mesh(new THREE.BoxGeometry(72, 50, 5), [
        toon(0xF6E3AA), toon(0xF6E3AA), toon(0xF6E3AA), toon(0xF6E3AA),
        new THREE.MeshToonMaterial({ map: envelopeTex() }), new THREE.MeshToonMaterial({ map: envelopeTex() }),
    ]);
    spin.add(env);
    root.userData.update = (dt) => {
        const t = (root.userData.t = (root.userData.t || Math.random() * 5) + dt);
        spin.rotation.y = Math.sin(t * 2) * 0.6;
        spin.rotation.z = Math.sin(t * 1.5) * 0.12;
        spin.position.y = Math.sin(t * 3) * 6;
    };
    addOutlines(root);
    return root;
}

export function buildBone() {
    const root = new THREE.Group();
    const spin = G(root);
    const c = PAL.cream;
    const shaft = Cy(spin, c, 6, 6, 38, 0, 0, 0); shaft.rotation.z = Math.PI / 2;
    for (const x of [-20, 20]) for (const y of [-6, 6]) S(spin, c, 8, 8, 8, x, y, 0);
    spin.rotation.z = 0.5;
    root.userData.update = (dt) => {
        const t = (root.userData.t = (root.userData.t || Math.random() * 5) + dt);
        spin.rotation.y = t * 3;
        spin.position.y = Math.sin(t * 3) * 5;
    };
    addOutlines(root);
    return root;
}

export function buildTennisBall(r) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r || 14, 18, 14), new THREE.MeshToonMaterial({ map: tennisTex() }));
    return addOutlines(m);
}

// ---------------------------------------------------------------- STREET PROPS
export function buildStreetLamp(night) {
    const g = new THREE.Group();
    Cy(g, 0x4E6E64, 5, 7, 260, 0, 130, 0);
    Cy(g, 0x4E6E64, 12, 14, 14, 0, 7, 0);
    const arm = Rod(g, 0x4E6E64, 3.5, [0, 250, 0], [34, 268, 0]);
    Cy(g, 0x4E6E64, 4, 14, 12, 38, 262, 0);
    const bulbMat = new THREE.MeshBasicMaterial({ color: night ? 0xFFE9A8 : 0xF4E7C4 });
    noOutline(bulbMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(7, 10, 8), bulbMat);
    bulb.position.set(38, 254, 0);
    g.add(bulb);
    g.userData.bulb = bulb;
    return addOutlines(g);
}

const MAILBOX_LOGO = { y: 36, z: 17.4 };   // where the lizard goes on the Meshy mailbox's front panel
export function buildMailbox() {
    const g = new THREE.Group();
    const made = meshy('mailbox');
    if (made) { g.add(made); Decal(g, lizardLogoTex(), 22, 16, 0, MAILBOX_LOGO.y, MAILBOX_LOGO.z); return g; }
    B(g, 0x4E6E64, 8, 40, 8, 0, 20, 0);
    const box = B(g, PAL.postTeal, 34, 30, 28, 0, 54, 0);
    const top = Cy(g, PAL.postTeal, 14, 14, 34, 0, 69, 0); top.rotation.z = Math.PI / 2; top.scale.z = 1;
    const d = Decal(g, lizardLogoTex(), 22, 16, 0, 54, 14.2);
    return addOutlines(g);
}

export function buildHydrant() {
    const made = meshy('hydrant');
    if (made) return made;
    const g = new THREE.Group();
    Cy(g, 0xC9645A, 9, 10, 30, 0, 15, 0);
    S(g, 0xC9645A, 9, 7, 9, 0, 31, 0);
    Cy(g, 0xC9645A, 4, 4, 26, 0, 20, 0).rotation.x = Math.PI / 2;
    Cy(g, 0xA8574F, 12, 12, 4, 0, 2, 0);
    return addOutlines(g);
}

// plain: the light code-built tree, for the overworld map (dozens of them, seen small,
// and in parks, where a street planter would look odd)
export function buildTree(plain) {
    const made = !plain && meshy('tree');
    if (made) return made;
    const g = new THREE.Group();
    Cy(g, 0x8D5A48, 6, 8, 90, 0, 45, 0);
    S(g, 0x7FA06A, 40, 36, 34, 0, 110, 0);
    S(g, 0x8DAF74, 28, 26, 26, 20, 128, 8);
    S(g, 0x6E9160, 26, 24, 24, -22, 100, -4);
    B(g, 0xA86259, 40, 6, 40, 0, 1, 0);
    return addOutlines(g);
}

export function buildBench() {
    const made = meshy('bench');
    if (made) return made;
    const g = new THREE.Group();
    B(g, 0xC08066, 90, 6, 22, 0, 28, 0);
    B(g, 0xC08066, 90, 20, 5, 0, 46, -10);
    for (const x of [-38, 38]) B(g, 0x4E6E64, 5, 28, 20, x, 14, 0);
    return addOutlines(g);
}

// ---------------------------------------------------------------- BARKY BELLA (black lab)
export function buildBella() {
    const root = new THREE.Group();
    const rig = G(root);
    const K = 0x2F2B33, K2 = 0x45404A, PINK = 0xE86A9A;
    const body = G(rig, 0, 66, 0);
    S(body, K, 56, 29, 27, 0, 0, 0);
    S(body, K, 30, 30, 26, 36, 2, 0);
    S(body, K, 28, 28, 26, -40, 2, 0);
    const head = G(body, 62, 36, 0);
    S(head, K, 22, 20, 20, 0, 0, 0);
    S(head, K2, 20, 12, 13, 22, -6, 0);
    S(head, 0x161418, 5.5, 4.5, 5.5, 41, -3, 0);
    S(head, 0x5A2A3A, 10, 4, 8, 24, -14, 0);
    const tongue = S(head, 0xF07A9A, 6, 2.5, 5, 28, -17, 0);
    for (const s of [-1, 1]) {
        S(head, 0xFFF8EA, 4.6, 4.6, 2.4, 12, 6, s * 15);
        S(head, 0x7A4A2A, 2.8, 3, 1.6, 14, 6, s * 16.6);
        S(head, 0xFFFFFF, 0.9, 0.9, 0.6, 15.2, 7.4, s * 17.4);
        // long lashes, because Bella
        const l = B(head, 0x161418, 1, 4, 1, 12, 11, s * 16); l.rotation.z = -0.4;
    }
    const ears = [];
    for (const s of [-1, 1]) {
        const eg = G(head, -4, 12, s * 16);
        S(eg, K, 9, 17, 4, 0, -10, 0);
        ears.push(eg);
    }
    // pink bandana
    const band = Tor(body, PINK, 17, 3, 50, 16, 0); band.rotation.y = Math.PI / 2; band.rotation.x = 0.35;
    const kerch = Co(body, PINK, 15, 22, 56, 2, 0, 3); kerch.rotation.z = Math.PI; kerch.scale.z = 1.4;
    S(body, 0xFFF0F6, 3, 3, 2, 57, 2, 4.5);
    const legs = [];
    for (const [lx, lz, front] of [[36, 13, 1], [36, -13, 1], [-38, 13, 0], [-38, -13, 0]]) {
        const p = G(body, lx, -18, lz);
        Cap(p, K, 8.5, 16, 0, -12, 0);
        const knee = G(p, 0, -24, 0);
        Cap(knee, K, 7, 14, 0, -10, 0);
        S(knee, K2, 9, 5, 9, 3, -22, 0);
        p.userData = { front, side: lz > 0 ? 1 : -1, knee };
        legs.push(p);
    }
    const tail = G(body, -64, 12, 0);
    const tc = Co(tail, K, 7, 48, 0, 22, 0); 
    tail.rotation.z = Math.PI / 2 - 0.5;
    fitBottom(root, rig, 165, 120);
    const st = { t: 0, pitch: 0, legF: 0, legB: 0, swing: 0, knee: 0 };
    root.userData.update = function (dt, state) {
        st.t += dt;
        const t = st.t, k = Math.min(1, dt * 12);
        let pitch = 0, fl = 0, bl = 0, swing = 0, knee = 0, bob = 0;
        switch (state) {
            case 'walk': swing = 0.7; bob = Math.abs(Math.sin(t * 12)) * 4; break;
            case 'jump': case 'flip': pitch = 0.15; fl = -1.2; bl = 0.9; knee = 1.0; break;
            case 'fall': pitch = -0.1; fl = -0.6; bl = 0.6; knee = 0.5; break;
            case 'dive': pitch = -0.45; fl = -1.3; bl = -1.0; break;
            case 'shout': pitch = -0.08; bob = Math.sin(t * 30) * 1.5; break;
            default: bob = Math.sin(t * 3) * 1.2;
        }
        st.pitch += (pitch - st.pitch) * k; st.legF += (fl - st.legF) * k; st.legB += (bl - st.legB) * k;
        st.swing += (swing - st.swing) * k; st.knee += (knee - st.knee) * k;
        body.rotation.z = st.pitch;
        body.position.y = 66 + bob;
        for (const p of legs) {
            const ph = (p.userData.front ? 0 : Math.PI) + (p.userData.side > 0 ? 0 : Math.PI * 0.85);
            p.rotation.z = (p.userData.front ? st.legF : st.legB) + Math.sin(t * 12 + ph) * st.swing;
            p.userData.knee.rotation.z = (p.userData.front ? -1 : 1) * st.knee + (st.swing ? -Math.max(0, Math.sin(t * 12 + ph + 1.6)) * 0.6 : 0);
        }
        head.rotation.z = state === 'shout' ? 0.25 : Math.sin(t * 2) * 0.05;
        for (const e of ears) e.rotation.z = state === 'walk' ? Math.sin(t * 12) * 0.2 : (state === 'jump' || state === 'flip' || state === 'fall') ? 0.9 : 0.05;
        tail.rotation.y = Math.sin(t * (state === 'walk' ? 14 : 8)) * 0.5;
        tongue.position.y = -17 + Math.sin(t * 14) * 0.8;
    };
    dressDog('bella', root, rig, 165, 120, { body, head, legs, ears, tail });
    root.userData.update(0.016, 'stand');
    addOutlines(root);
    return root;
}

// ---------------------------------------------------------------- LADY ALLIE (ghostly springer spaniel)
// Lady Alison Fair Paw: an English springer spaniel - black coat, white blaze
// and chest, freckled white legs and muzzle, long feathered ears - wearing a
// string of pearls. Poses: walk, stand, jump, flip, fall, dive, ghost (floating).
export function buildAllie() {
    const root = new THREE.Group();
    const rig = G(root);
    const K = 0x2A262C, K2 = 0x3C3740, W = 0xF4F0E8, W2 = 0xE2DCD2, FR = 0x2A262C;
    const body = G(rig, 0, 64, 0);
    S(body, K, 54, 27, 25, 0, 2, 0);                // black saddle
    S(body, W, 44, 18, 20, 4, -9, 0);               // white belly
    S(body, K, 28, 29, 25, 34, 3, 0);
    S(body, W, 22, 26, 22, 46, -2, 0);              // white chest ruff
    S(body, K, 27, 27, 24, -38, 3, 0);
    const head = G(body, 62, 36, 0);
    S(head, K, 22, 21, 20, 0, 2, 0);                // domed black head
    const blaze = S(head, W, 12, 4.5, 4, 13, 12, 0); blaze.rotation.z = -0.75;   // the white blaze up her forehead
    S(head, W, 21, 12, 13, 20, -7, 0);              // long white muzzle
    S(head, 0x161418, 5.5, 4.5, 5.5, 40, -4, 0);    // nose
    for (const [fx, fy, fz] of [[22, -4, 9], [27, -7, 8], [18, -9, 10], [25, -10, -9], [20, -5, -10], [30, -9, -7]]) S(head, FR, 1.3, 1.3, 1, fx, fy, fz);
    S(head, W2, 9, 4, 8, 22, -15, 0);
    for (const s of [-1, 1]) {
        S(head, 0xFFF8EA, 4.4, 4.2, 2.4, 11, 5, s * 15);
        S(head, 0x6A3A22, 2.8, 3, 1.6, 13, 5, s * 16.4);
        S(head, 0xFFFFFF, 0.9, 0.9, 0.6, 14.2, 6.4, s * 17.2);
        const brow = S(head, K2, 4, 1.4, 1.4, 11, 10, s * 15.6); brow.rotation.x = s * 0.2;
    }
    // long, wavy, feathered ears
    const ears = [];
    for (const s of [-1, 1]) {
        const eg = G(head, -3, 9, s * 19);
        S(eg, K, 10, 16, 5, 0, -12, 0);
        S(eg, K, 11.5, 13, 5.5, -1, -30, s * 1);
        S(eg, K2, 9.5, 9, 5, 0, -45, s * 1.5);
        S(eg, K2, 6, 6, 4.5, 5, -51, s * 1.5);
        ears.push(eg);
    }
    // her string of pearls
    for (let i = 0; i <= 12; i++) {
        const a = Math.PI / 2 + (i / 12) * Math.PI;     // the lower half of a loop round her neck
        S(body, 0xFFF6EE, 3, 3, 3, 61 - Math.cos(a) * 9, 20 + Math.cos(a) * 12, Math.sin(a) * 17);
    }
    const legs = [];
    for (const [lx, lz, front] of [[36, 12, 1], [36, -12, 1], [-37, 12, 0], [-37, -12, 0]]) {
        const p = G(body, lx, -16, lz);
        Cap(p, front ? W : K, 8, 16, 0, -12, 0);
        const knee = G(p, 0, -24, 0);
        Cap(knee, W, 6.8, 14, 0, -10, 0);
        S(knee, W, 8.5, 5, 8.5, 3, -22, 0);
        for (const [fy, fz] of [[-4, 5], [-12, -5], [-18, 4], [-8, -6]]) S(knee, FR, 1.4, 1.4, 1.2, 2, fy, fz * (lz > 0 ? 1 : -1) * 0.9 + (lz > 0 ? 1.5 : -1.5));
        p.userData = { front, side: lz > 0 ? 1 : -1, knee };
        legs.push(p);
    }
    // a happy feathered tail
    const tail = G(body, -62, 12, 0);
    Co(tail, K, 6, 30, 0, 14, 0);
    S(tail, W, 6, 9, 5, 0, 30, 0);
    tail.rotation.z = Math.PI / 2 - 0.7;
    fitBottom(root, rig, 160, 118);
    const st = { t: 0, pitch: 0, legF: 0, legB: 0, swing: 0, knee: 0, float: 0 };
    root.userData.update = function (dt, state) {
        st.t += dt;
        const t = st.t, k = Math.min(1, dt * 12);
        let pitch = 0, fl = 0, bl = 0, swing = 0, knee = 0, bob = 0, float = 0;
        switch (state) {
            case 'walk': swing = 0.65; bob = Math.abs(Math.sin(t * 11)) * 3.5; break;
            case 'jump': case 'flip': pitch = 0.15; fl = -1.1; bl = 0.9; knee = 1.0; break;
            case 'fall': pitch = -0.1; fl = -0.6; bl = 0.6; knee = 0.5; break;
            case 'dive': pitch = -0.45; fl = -1.3; bl = -1.0; break;
            case 'ghost': pitch = 0.05; fl = -0.5; bl = 0.5; knee = 0.7; float = 1; bob = Math.sin(t * 4) * 4; break;
            default: bob = Math.sin(t * 3) * 1.2;
        }
        st.pitch += (pitch - st.pitch) * k; st.legF += (fl - st.legF) * k; st.legB += (bl - st.legB) * k;
        st.swing += (swing - st.swing) * k; st.knee += (knee - st.knee) * k; st.float += (float - st.float) * k;
        body.rotation.z = st.pitch;
        body.position.y = 64 + bob + st.float * 8;
        for (const p of legs) {
            const ph = (p.userData.front ? 0 : Math.PI) + (p.userData.side > 0 ? 0 : Math.PI * 0.85);
            p.rotation.z = (p.userData.front ? st.legF : st.legB) + Math.sin(t * 11 + ph) * st.swing;
            p.userData.knee.rotation.z = (p.userData.front ? -1 : 1) * st.knee + (st.swing ? -Math.max(0, Math.sin(t * 11 + ph + 1.6)) * 0.6 : 0);
        }
        head.rotation.z = Math.sin(t * 2) * 0.05 + st.float * 0.1;
        for (const e of ears) e.rotation.z = st.float > 0.5 ? 0.5 + Math.sin(t * 3 + e.position.z) * 0.25
            : state === 'walk' ? Math.sin(t * 11) * 0.18 : (state === 'jump' || state === 'flip' || state === 'fall') ? 0.8 : 0.05;
        tail.rotation.y = Math.sin(t * (state === 'walk' ? 13 : st.float > 0.5 ? 3 : 7)) * 0.55;
    };
    dressDog('allie', root, rig, 160, 118, { body, head, legs, ears, tail });
    root.userData.update(0.016, 'stand');
    addOutlines(root);
    return root;
}

// ---------------------------------------------------------------- HERCULES (grumpy old chihuahua)
// Fawn coat, a grey "old man" muzzle, huge ears, big dark eyes under grumpy
// brows, and his teal sweater. Poses: walk, stand, jump, fall, glide (a
// trembling float), bite (lunge), dive.
export function buildHercules() {
    const root = new THREE.Group();
    const rig = G(root);
    const F = 0xD3A466, F2 = 0xB4864C, CR = 0xF2DDB4, GRAY = 0xE9E0D0, TEAL = 0x3F9A8A, KNIT = 0xF3E2AE, PINK = 0xE9A08E, EYE = 0x231816;
    const body = G(rig, 0, 50, 0);
    S(body, F, 25, 16.5, 15.5, 0, 0, 0);
    S(body, CR, 14, 15, 12.5, 17, -3, 0);
    S(body, F, 17, 16, 15, -16, 2, 0);
    // his sweater: covers the back half, with a cream stripe and a rolled collar
    S(body, TEAL, 24, 18, 17, -5, 1.5, 0);
    const stripe = Tor(body, KNIT, 16.6, 1.5, 3, 1.5, 0); stripe.rotation.y = Math.PI / 2; stripe.scale.set(1, 1.04, 1);
    const stripe2 = Tor(body, KNIT, 16.2, 1.5, -12, 1.5, 0); stripe2.rotation.y = Math.PI / 2;
    const roll = Tor(body, TEAL, 12.5, 3.4, 13, 4, 0); roll.rotation.y = Math.PI / 2; roll.rotation.x = 0.3;
    const head = G(body, 30, 22, 0);
    S(head, F, 16, 15, 15, 0, 0, 0);
    S(head, F, 14, 12, 13.5, -2, 6, 0);           // apple-dome skull
    S(head, GRAY, 8.6, 7, 8.6, 13, -5, 0);         // grey muzzle
    S(head, GRAY, 5, 4, 9, 6, 6.5, 0);             // grey brow patch
    S(head, EYE, 3.2, 2.8, 3.2, 21.2, -3, 0);      // nose
    const jaw = G(head, 10, -9, 0);
    S(jaw, GRAY, 7.4, 2.6, 6.6, 3, -0.5, 0);
    B(head, 0x6A3A34, 7, 1.1, 6, 15.5, -9.4, 0).rotation.z = 0.12;  // a permanent frown
    const brows = [];
    for (const s of [-1, 1]) {
        S(head, EYE, 5.6, 6.2, 3.6, 9, 2.4, s * 10);
        S(head, 0xFFFFFF, 1.5, 1.5, 0.9, 11.6, 4.4, s * 12.6);
        S(head, 0xFFFFFF, 0.8, 0.8, 0.6, 12.4, 1.2, s * 12.2);
        // brows slope down toward the nose: a permanent scowl
        const b = B(head, F2, 9, 2.4, 2.6, 8.5, 8.6, s * 10.2);
        b.rotation.z = -0.38; b.rotation.y = s * -0.35;
        brows.push(b);
    }
    const ears = [];
    for (const s of [-1, 1]) {
        const eg = G(head, -3, 11, s * 8.5);
        eg.rotation.x = s * 0.42;
        const e = Co(eg, F, 9.5, 31, 0, 14, 0, 12); e.scale.x = 0.42;
        const ei = Co(eg, PINK, 6.6, 23, 1.6, 12, 0, 12); ei.scale.x = 0.25;
        ears.push(eg);
    }
    const legs = [];
    for (const [lx, lz, front] of [[17, 7, 1], [17, -7, 1], [-18, 7, 0], [-18, -7, 0]]) {
        const p = G(body, lx, -10, lz);
        Cap(p, F, 3.4, 20, 0, -12, 0);
        S(p, CR, 4.4, 2.8, 4.2, 1.6, -24.5, 0);
        p.userData = { front, side: lz > 0 ? 1 : -1 };
        legs.push(p);
    }
    const tail = G(body, -30, 7, 0);
    Co(tail, F, 3.4, 24, 0, 11, 0, 10);
    tail.rotation.z = 0.95;
    fitBottom(root, rig, 128, 118);
    const st = { t: 0, pitch: 0, legF: 0, legB: 0, swing: 0, spread: 0, jaw: 0, headX: 30 };
    root.userData.update = function (dt, state) {
        st.t += dt;
        const t = st.t, k = Math.min(1, dt * 14);
        let pitch = 0, fl = 0, bl = 0, swing = 0, bob = 0, spread = 0, jawOpen = 0, headX = 30, shiver = 0.35, earUp = 0;
        switch (state) {
            case 'walk': swing = 0.85; bob = Math.abs(Math.sin(t * 18)) * 3; shiver = 0; break;
            case 'jump': case 'flip': pitch = 0.2; fl = -1.0; bl = 1.0; shiver = 0; earUp = 0.3; break;
            case 'fall': pitch = -0.1; fl = -0.5; bl = 0.5; shiver = 0.2; earUp = 0.5; break;
            case 'glide': pitch = -0.05; spread = 1; shiver = 2.2; earUp = 0.9; break;   // the old-man shiver
            case 'bite': case 'dash': pitch = -0.15; fl = -1.3; bl = 1.2; jawOpen = 1; headX = 35; shiver = 0; break;
            case 'dive': pitch = -0.45; fl = -1.2; bl = -0.9; break;
            case 'shout': jawOpen = 0.6; bob = Math.sin(t * 30) * 1.2; break;
            default: bob = Math.sin(t * 3) * 0.8;
        }
        st.pitch += (pitch - st.pitch) * k; st.legF += (fl - st.legF) * k; st.legB += (bl - st.legB) * k;
        st.swing += (swing - st.swing) * k; st.spread += (spread - st.spread) * k; st.jaw += (jawOpen - st.jaw) * k * 1.5;
        st.headX += (headX - st.headX) * k;
        body.rotation.z = st.pitch;
        body.position.y = 50 + bob + Math.sin(t * 55) * shiver;
        body.position.z = Math.sin(t * 61) * shiver * 0.6;
        for (const p of legs) {
            const ph = (p.userData.front ? 0 : Math.PI) + (p.userData.side > 0 ? 0 : Math.PI * 0.85);
            p.rotation.z = (p.userData.front ? st.legF : st.legB) + Math.sin(t * 18 + ph) * st.swing;
            p.rotation.x = p.userData.side * st.spread * 0.9;       // legs splay out to glide
        }
        head.position.x = st.headX;
        head.rotation.z = Math.sin(t * 2) * 0.04 + st.jaw * 0.12;
        jaw.rotation.z = -st.jaw * 0.6;
        for (const e of ears) e.rotation.z = -earUp * 0.5 + Math.sin(t * (state === 'glide' ? 40 : 6) + e.position.z) * (state === 'glide' ? 0.12 : 0.03);
        tail.rotation.z = 0.95 + Math.sin(t * (state === 'walk' ? 16 : 5)) * 0.25;
    };
    dressDog('hercules', root, rig, 128, 118, { body, head, legs, ears, tail, rate: 1 });
    root.userData.update(0.016, 'stand');
    addOutlines(root);
    return root;
}

// ---------------------------------------------------------------- RAMP MAIL TRUCK (faces -x)
export const TRUCK = { bodyW: 320, h: 196, rampLen: 190, roofY: 176 };
// opts.express: the Express Van - no ramp, a red stripe (it doesn't stop for anyone)
export function buildMailTruck(lizard, opts) {
    opts = opts || {};
    const root = new THREE.Group();
    const CR = 0xF3E2AE, TE = PAL.postTeal;
    const made = meshy('mailtruck');
    if (made) {
        made.position.x = -19;   // nose at -200, tail against the ramp at 162
        root.add(made);
        if (lizard) S(root, 0x6E9F5A, 14, 14, 12, -112, 112, 40); // a scaly driver
        B(root, opts.express ? PAL.droneRed : TE, 178, 14, 126, 46, 66, 0);
        B(root, opts.express ? TE : PAL.droneRed, 178, 5, 126, 46, 78, 0);
        Decal(root, lizardLogoTex(), 90, 64, 40, 122, 63.5);
        B(root, PAL.capSage, 134, 14, 128, -30, 43, 0);   // running board between the wheels
        if (!opts.express) B(root, 0x9A9AA0, 44, 6, 96, 142, TRUCK.roofY + 1, 0);   // plate joining the roof to the ramp
    } else {
        // cab at the front (-x)
        B(root, CR, 84, 120, 118, -118, 76, 0);
        const hood = B(root, CR, 46, 54, 112, -176, 46, 0);
        B(root, 0x3F8A78, 6, 44, 96, -160, 108, 0).rotation.z = -0.25;
        B(root, 0x3F8A78, 44, 34, 2, -114, 104, 59.5);
        B(root, 0x2E2A2A, 6, 26, 90, -199.5, 40, 0);
        S(root, 0xF4D86A, 3, 7, 9, -200, 58, 40); S(root, 0xF4D86A, 3, 7, 9, -200, 58, -40);
        if (lizard) S(root, 0x6E9F5A, 14, 14, 12, -112, 112, 24); // a scaly driver
        // cargo box with stripe and logos
        B(root, CR, 236, 158, 122, 44, 97, 0);
        B(root, opts.express ? PAL.droneRed : TE, 238, 14, 124, 44, 60, 0);
        B(root, opts.express ? TE : PAL.droneRed, 238, 5, 124, 44, 72, 0);
        const lg = Decal(root, lizardLogoTex(), 90, 64, 30, 118, 61.5);
    }
    // ramp off the back, rising to the roof
    const rp = G(opts.express ? null : root, 162, 0, 0);
    const len = Math.hypot(TRUCK.rampLen, TRUCK.roofY);
    const ang = Math.atan2(TRUCK.roofY, TRUCK.rampLen);
    const ramp = B(rp, 0x9A9AA0, len, 8, 96, TRUCK.rampLen / 2, TRUCK.roofY / 2, 0);
    ramp.rotation.z = -ang;
    for (let i = 1; i < 5; i++) {
        const fx = TRUCK.rampLen * i / 5, fy = TRUCK.roofY * (1 - i / 5);
        const chev = B(rp, 0xF4D86A, 10, 2, 90, fx, fy + 5, 0); chev.rotation.z = -ang;
    }
    Rod(rp, 0x6B6B6B, 4, [60, 0, 40], [60, TRUCK.roofY * 0.68, 40]);
    Rod(rp, 0x6B6B6B, 4, [60, 0, -40], [60, TRUCK.roofY * 0.68, -40]);
    const wheels = [];
    for (const wx of made ? [-131, 71] : [-130, 100]) for (const wz of [58, -58]) {
        const w = G(root, wx, 26, wz);
        if (made) w.scale.set(1.15, 1.15, 1);   // covers the wheels modelled into the body
        const t = Cy(w, 0x2E2A2A, 26, 26, 16, 0, 0, 0, 18); t.rotation.x = Math.PI / 2;
        const h = Cy(w, 0xE8D8C0, 13, 13, 17, 0, 0, 0, 12); h.rotation.x = Math.PI / 2;
        // spokes + lug nuts so the spin reads clearly
        for (let i = 0; i < 3; i++) { const sp = B(w, 0x8D4645, 24, 3, 18, 0, 0, 0); sp.rotation.z = i * Math.PI / 3; }
        S(w, 0x8D4645, 4, 4, 9.5, 0, 0, 0);
        wheels.push(w);
    }
    addOutlines(root);
    wheels.forEach(w => mergeStill(w)); mergeStill(root, wheels);
    const body = root.children.filter(c => !wheels.includes(c));
    root.userData.update = (dt, speed) => {
        const t = (root.userData.t = (root.userData.t || 0) + dt);
        // roll: angle = distance / radius (speed is px per 60fps frame)
        const spin = ((speed == null ? 3 : speed) * 60 * dt) / 26;
        for (const w of wheels) w.rotation.z += spin;
        const bounce = speed === 0 ? 0 : Math.sin(t * 9) * 1.2 + Math.sin(t * 23) * 0.4;
        for (const c of body) c.position.y = (c.userData.baseY != null ? c.userData.baseY : (c.userData.baseY = c.position.y)) + bounce;
    };
    return root;
}

// ---------------------------------------------------------------- SPEECH BUBBLE (Bella's shout)
const bubbleCache = new Map();
const BUBBLE_STYLE = { bella: ['#FFF8FC', '#E86A9A'], grump: ['#EEF4F0', '#3F7D69'], boss: ['#FFF1E0', '#C9445A'], allie: ['#F4F2FF', '#6A5AB0'] };
export function bubbleTexture(word, style) {
    const key = word + '|' + (style || 'bella');
    if (bubbleCache.has(key)) return bubbleCache.get(key);
    const [fill, ink] = BUBBLE_STYLE[style] || BUBBLE_STYLE.bella;
    const c = document.createElement('canvas');
    c.width = 320; c.height = 200;
    const g = c.getContext('2d');
    g.fillStyle = fill; g.strokeStyle = '#8D4645'; g.lineWidth = 10;
    const r = 40, x = 10, y = 10, w = 300, h = 140;
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.lineTo(80, y + h); g.lineTo(40, 192); g.lineTo(58, y + h);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
    g.fill(); g.stroke();
    // long phrases go on two lines instead of shrinking to nothing
    let lines = [word];
    g.font = '60px "Lilita One"';
    if (word.includes(' ') && g.measureText(word).width > w - 40) {
        const words = word.split(' ');
        let best = 1, bestW = Infinity;
        for (let i = 1; i < words.length; i++) {
            const wd = Math.max(g.measureText(words.slice(0, i).join(' ')).width, g.measureText(words.slice(i).join(' ')).width);
            if (wd < bestW) { bestW = wd; best = i; }
        }
        lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
    }
    let size = lines.length > 1 ? 58 : 86;
    const widest = () => Math.max(...lines.map(l => g.measureText(l).width));
    g.font = `${size}px "Lilita One"`;
    while (widest() > w - 40 && size > 20) { size -= 2; g.font = `${size}px "Lilita One"`; }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = Math.max(3, size * 0.1); g.strokeStyle = '#8D4645';
    const lh = size * 1.02;
    lines.forEach((l, i) => {
        const ly = y + h / 2 + 4 + (i - (lines.length - 1) / 2) * lh;
        g.strokeText(l, x + w / 2, ly);
        g.fillStyle = ink; g.fillText(l, x + w / 2, ly);
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    bubbleCache.set(key, t);
    return t;
}
