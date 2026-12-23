// Particles, blob shadows and the ground blast when a drone hits the street.
import * as THREE from 'three';
import { G, wx, wy } from './state.js';
import { SCREEN_HEIGHT, GRAVITY, FLAP_STRENGTH, colliderect } from './config.js';
import { GROUND_Y } from './world.js';
import { noOutline, GEO } from './toon.js';
import { blobShadowTex } from './textures.js';
import { sfx } from './sfx.js';

// ------------------------------------------------------------------ footing
// How far something went over the ground (which may be going by under it) since it was last
// drawn: to the right, or less than 0 to the left. x: where it is now, in the world.
// For userData.stepped (models.js), so that nobody's feet slide.
export function overGround(o, x) {
    const d = o.drawnX == null ? 0 : x - o.drawnX + G.groundDx;
    o.drawnX = x;
    return Math.abs(d) > 150 ? 0 : d / SIDE_ON;      // (put somewhere else, not walked there)
}
export const SIDE_ON = Math.cos(0.3);     // everyone is turned a little toward the camera, so their steps look that much shorter

// ------------------------------------------------------------------ particles (3D)
const particleMats = new Map();
function pMat(color) {
    if (!particleMats.has(color)) {
        const m = noOutline(new THREE.MeshBasicMaterial({ color, transparent: true }));
        m.userData.cached = true;
        particleMats.set(color, m);
    }
    return particleMats.get(color);
}
let particles = [];
// world-space particles; speed ~ px per frame
export function spawnParticlesWorld(x, y, z, colors, count, speed, chunky) {
    for (let i = 0; i < count; i++) {
        const color = Array.isArray(colors) ? colors[Math.floor(Math.random() * colors.length)] : colors;
        const mesh = new THREE.Mesh(chunky ? GEO.box : GEO.sphereLo, pMat(typeof color === 'string' ? new THREE.Color(color).getHex() : color));
        const size = (chunky ? 8 + Math.random() * 10 : 8 + Math.random() * 14) * G.ITEM_SCALE;
        mesh.scale.setScalar(size);
        mesh.position.set(x, y, z || 0);
        G.actors.add(mesh);
        const sp = speed || 5;
        particles.push({ mesh, vx: (Math.random() - 0.5) * 2 * sp, vy: (Math.random() - 0.3) * 2 * sp, vz: (Math.random() - 0.5) * 2 * sp, life: 1, decay: 0.02 + Math.random() * 0.03, size, spin: chunky ? (Math.random() - 0.5) * 0.4 : 0 });
    }
}
export function spawnParticles(px, py, colors, count) { spawnParticlesWorld(wx(px), wy(py), 20, colors, count, 5); }
export function updateParticles() {
    for (const p of particles) {
        p.mesh.position.x += p.vx * G.dt; p.mesh.position.y += p.vy * G.dt; p.mesh.position.z += p.vz * G.dt;
        p.vy -= 0.15 * G.dt;
        p.life -= p.decay * G.dt;
        p.mesh.scale.setScalar(Math.max(0.01, p.size * Math.max(0, p.life)));
        if (p.spin) { p.mesh.rotation.x += p.spin; p.mesh.rotation.y += p.spin; }
    }
    particles = particles.filter(p => { if (p.life <= 0) { G.actors.remove(p.mesh); return false; } return true; });
}
export function clearParticles() { particles.forEach(p => G.actors.remove(p.mesh)); particles = []; }

// blob shadows on the street
const shadowMat = noOutline(new THREE.MeshBasicMaterial({ map: blobShadowTex(), transparent: true, depthWrite: false }));
shadowMat.userData.cached = true;
const shadowGeo = new THREE.PlaneGeometry(1, 1); shadowGeo.userData.shared = true;
export function makeShadow() {
    const m = new THREE.Mesh(shadowGeo, shadowMat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = GROUND_Y + 1.5;
    m.renderOrder = -1;
    G.actors.add(m);
    return m;
}
// how far the road is raised under something at cx, fading out as it leaves the ground (off: how far up it is)
export const roadLift = (cx, off) => G.groundLift ? G.groundLift(cx) * Math.max(0, 1 - Math.abs(off) / 130) : 0;
export function placeShadow(sh, cx, bottomPy, width) {
    const height = Math.max(0, (SCREEN_HEIGHT - 30) - bottomPy);
    const f = Math.max(0.25, 1 - height / 900);
    sh.position.x = wx(cx);
    sh.position.z = 10;
    if (sh.userData.y0 == null) sh.userData.y0 = sh.position.y;
    sh.position.y = sh.userData.y0 + (G.groundLift ? G.groundLift(cx) : 0);
    sh.scale.set(width * f, width * 0.35 * f, 1);
    sh.visible = true;
}

// ------------------------------------------------------------------ GROUND BLAST
// When a drone smashes into the street it detonates: everything on the ground
// within about a fifth of the street's width is wiped out.
const blastRings = [];
const ringGeo = new THREE.RingGeometry(0.82, 1, 48); ringGeo.userData.shared = true;
export function groundBlast(cx, obsArray) {
    const R = G.SCREEN_WIDTH / 9.5;  // blast is ~1/5 of the street wide
    const groundTop = SCREEN_HEIGHT - 300;
    (obsArray || G.obstacles).forEach(o => {
        if (o.markedForDeletion || o.type === 'drone') return;
        const r = o.getRect();
        const near = r.x < cx + R && r.x + r.w > cx - R && r.y + r.h > groundTop;
        if (near) o.kill();
    });
    spawnParticles(cx, SCREEN_HEIGHT - 40, ['#8D4645', '#DA6A5C', '#E99467', '#F1B576', '#F7E3A9'], 60);
    const mat = noOutline(new THREE.MeshBasicMaterial({ color: 0xFFE2A0, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(wx(cx), GROUND_Y + 3, 20);
    G.actors.add(ring);
    const flash = new THREE.Mesh(GEO.sphereLo, noOutline(new THREE.MeshBasicMaterial({ color: 0xFFF1C0, transparent: true, opacity: 0.8, depthWrite: false })));
    flash.position.set(wx(cx), GROUND_Y + 20, 20);
    G.actors.add(flash);
    blastRings.push({ ring, flash, t: 0, R });
    G.cam.shake = Math.max(G.cam.shake, 12);
    if (G.gameState === 'PLAY') sfx.boom();
}
// Lady Allie's BOO!: a ghostly ring that bursts out round her, facing the player
export function booBlast(px, py, R) {
    const ring = new THREE.Mesh(ringGeo, noOutline(new THREE.MeshBasicMaterial({ color: 0x9FD8FF, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })));
    ring.position.set(wx(px), wy(py), 36);
    G.actors.add(ring);
    blastRings.push({ ring, t: 0, R });          // (no flash: it would hide her)
    spawnParticles(px, py, ['#CFEFFF', '#9FD8FF', '#FFFFFF'], 22);
}
export function updateBlasts(dtSec) {
    for (const b of blastRings) {
        b.t += dtSec;
        const k = Math.min(1, b.t / 0.35);
        b.ring.scale.setScalar(b.R * (0.2 + 0.8 * k));
        b.ring.material.opacity = 0.9 * (1 - b.t / 0.6);
        if (!b.flash) continue;
        b.flash.scale.setScalar(20 + 140 * k);
        b.flash.material.opacity = Math.max(0, 0.7 * (1 - b.t / 0.3));
    }
    for (let i = blastRings.length - 1; i >= 0; i--) {
        if (blastRings[i].t > 0.6) {
            const b = blastRings[i];
            G.actors.remove(b.ring); b.ring.material.dispose();
            if (b.flash) { G.actors.remove(b.flash); b.flash.material.dispose(); }
            blastRings.splice(i, 1);
        }
    }
}
