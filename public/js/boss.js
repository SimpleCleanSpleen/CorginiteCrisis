// LEVEL 6 BOSS: the Postmaster General's mail mothership.
//
// A huge sorting-ship drone with the lizard boss in a glass dome on top.
// How to hurt it (Super Corg):
//   - SPLOOT onto the dome: land on top while holding DOWN        (1 damage)
//   - knock a drone down so it falls into the ship                (1 damage)
//   - ride a drone and STEER it into the ship (hold DOWN)         (2 damage)
// Landing on top without DOWN just bounces you off. Touching its hull hurts.
// Attacks, getting nastier as its health drops:
//   phase 1: envelope volleys aimed at you + it launches drones (sploot ammo)
//   phase 2: bigger volleys + STAMP SLAM: it dives into the street (blast!)
//            and sits there stunned for a moment - a great time to sploot it
//   phase 3: enraged - faster, and it drops lizards out of the hatch
import * as THREE from 'three';
import { G, wx, wy } from './state.js';
import { SCREEN_HEIGHT, colliderect } from './config.js';
import { toon, noOutline, disposeModel, G as Grp, S, B, Cy, Co, Tor, Decal, addOutlines, PAL } from './toon.js';
import { buildMail } from './models.js';
import { lizardLogoTex } from './textures.js';
import { sfx } from './sfx.js';
import { spawnParticles, spawnParticlesWorld, makeShadow, placeShadow, groundBlast } from './fx.js';
import { Obstacle, Lizard } from './entities.js';

export const BOSS_NAME = 'THE POSTMASTER GENERAL';
const MAX_HP = 12;

export function buildMothership() {
    const root = new THREE.Group();
    const flashMats = [];
    const U = (c, o) => { const m = toon(c, Object.assign({ unique: true, emissive: 0xffffff, emissiveIntensity: 0 }, o || {})); flashMats.push(m); return m; };
    const hullM = U(PAL.droneCream), redM = U(PAL.droneRed), tealM = U(PAL.postTeal), darkM = U(0x3A2A2A);
    S(root, hullM, 250, 78, 118, 0, 0, 0);
    S(root, redM, 253, 16, 121, 0, -8, 0);
    S(root, tealM, 205, 48, 98, 0, -40, 0);
    // the mail hatch underneath
    B(root, darkM, 130, 14, 62, 0, -84, 0);
    B(root, redM, 146, 6, 70, 0, -77, 0);
    // logos on both sides
    for (const z of [1, -1]) {
        const d = Decal(root, lizardLogoTex(), 120, 86, -95, 4, z * 112);
        if (z < 0) d.rotation.y = Math.PI;
        const d2 = Decal(root, lizardLogoTex(), 120, 86, 95, 4, z * 112);
        if (z < 0) d2.rotation.y = Math.PI;
    }
    // rotor arms
    const rotors = [];
    for (const [x, z] of [[-215, 80], [215, 80], [-215, -80], [215, -80]]) {
        const arm = B(root, darkM, 70, 10, 12, x * 0.86, 40, z * 0.9);
        arm.rotation.y = Math.atan2(z, x) * 0.2;
        Cy(root, darkM, 7, 7, 26, x, 52, z);
        const rg = Grp(root, x, 66, z);
        const disc = Cy(rg, noOutline(new THREE.MeshBasicMaterial({ color: 0xF7E3A9, transparent: true, opacity: 0.35, depthWrite: false })), 62, 62, 2, 0, 0, 0, 24);
        disc.userData.noHull = true;
        for (let i = 0; i < 2; i++) { const bl = B(rg, darkM, 120, 3, 12, 0, 1, 0); bl.rotation.y = i * Math.PI / 2; }
        rotors.push(rg);
    }
    // the Postmaster General himself, in a glass dome
    const boss = Grp(root, 0, 76, 0);
    const SK = 0x6E9F5A;
    S(boss, SK, 44, 38, 38, 0, 14, 0);
    S(boss, 0x9ACB6A, 30, 18, 32, 22, 2, 0);       // snout
    for (const s of [-1, 1]) {
        S(boss, 0xF4D86A, 9, 10, 6, 18, 28, s * 22);
        S(boss, 0x1A1A1A, 2.2, 8, 2, 22, 28, s * 25.5);   // slit pupils
        const brow = B(boss, 0x4E7F44, 18, 5, 8, 14, 40, s * 22); brow.rotation.z = -0.4;
    }
    B(boss, 0x3A2222, 24, 2.5, 26, 36, -6, 0);         // mean grin
    // postmaster cap with a gold badge
    Cy(boss, 0x2E3E5C, 36, 38, 20, -4, 54, 0, 20);
    const brim = Cy(boss, 0x1F2B42, 40, 40, 4, 12, 44, 0, 20); brim.scale.set(1.15, 1, 1);
    S(boss, 0xEBD188, 7, 7, 3, 26, 56, 0).rotation.y = Math.PI / 2;
    S(boss, 0x2E3E5C, 52, 30, 46, 0, -26, 0);          // shoulders in a uniform
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        noOutline(new THREE.MeshToonMaterial({ color: 0xBFE8F0, transparent: true, opacity: 0.32, depthWrite: false })));
    dome.scale.set(96, 104, 90);
    dome.position.y = 58;
    root.add(dome);
    const ring = Tor(root, darkM, 92, 6, 0, 60, 0); ring.rotation.x = Math.PI / 2; ring.scale.set(1, 0.94, 1);
    // weak-point glow ring around the dome
    const glow = new THREE.Mesh(new THREE.TorusGeometry(100, 5, 8, 48), noOutline(new THREE.MeshBasicMaterial({ color: 0xF4FFB0, transparent: true, opacity: 0.0, depthWrite: false })));
    glow.rotation.x = Math.PI / 2; glow.position.y = 62;
    root.add(glow);
    addOutlines(root);
    root.userData = { rotors, boss, flashMats, glow };
    return root;
}

export class Boss {
    // hooks: { hurt(knock), onDefeated(), spawnBone(), hitStop(ms), banner(text) }
    constructor(hooks) {
        this.hooks = hooks;
        this.w = 500; this.h = 250;
        this.x = G.SCREEN_WIDTH / 2 - this.w / 2;
        this.y = -this.h - 60;       // starts above the screen and descends
        this.hp = MAX_HP;
        this.maxHp = MAX_HP;
        this.t = 0;
        this.state = 'intro';
        this.stateT = 0;
        this.invuln = 0;
        this.flash = 0;
        this.volleyT = 2600; this.droneT = 1800; this.slamT = 8000; this.lizardT = 5000; this.boneT = 11000;
        this.shots = [];
        this.bounceHints = 0;
        this.phase = 1;
        this.model = buildMothership();
        this.model.scale.setScalar(this.w / 520);
        G.actors.add(this.model);
        this.shadow = makeShadow();
        this.roared = false;
        this.dead = false;
    }
    cx() { return this.x + this.w / 2; }
    hullRect() { return { x: this.x + this.w * 0.08, y: this.y + this.h * 0.36, w: this.w * 0.84, h: this.h * 0.5 }; }
    topY() { return this.y + this.h * 0.18; }   // standing height on the dome/roof
    domeRect() { return { x: this.x + this.w * 0.3, y: this.y, w: this.w * 0.4, h: this.h * 0.42 }; }
    updatePhase() {
        const p = this.hp > 8 ? 1 : this.hp > 4 ? 2 : 3;
        if (p !== this.phase) {
            this.phase = p;
            sfx.bossRoar();
            G.shake(14);
            this.hooks.spawnBone();
            this.hooks.banner(p === 2 ? 'IT\'S GETTING ANGRY!' : 'FINAL PHASE!');
        }
    }
    damage(n, cx, cy) {
        if (this.invuln > 0 || this.state === 'dying' || this.state === 'intro') return false;
        this.hp = Math.max(0, this.hp - n);
        this.invuln = 900;
        this.flash = 0.35;
        sfx.bossHit();
        G.shake(12);
        this.hooks.hitStop(110);
        spawnParticles(cx != null ? cx : this.cx(), cy != null ? cy : this.y + this.h * 0.4, ['#F7E3A9', '#C9645A', '#6E9F5A', '#FFFFFF'], 34);
        if (this.hp <= 0) { this.state = 'dying'; this.stateT = 0; sfx.bossRoar(); return true; }
        this.updatePhase();
        return true;
    }
    // envelopes fired in a fan toward the hero
    volley() {
        const n = this.phase === 1 ? 3 : this.phase === 2 ? 5 : 7;
        const c = G.corg;
        const sx = this.cx(), sy = this.y + this.h * 0.82;
        const ang = Math.atan2((c.y + c.h / 2) - sy, (c.x + c.w / 2) - sx);
        const spread = this.phase === 1 ? 0.22 : 0.18;
        const speed = this.phase === 3 ? 8 : 6.8;
        for (let i = 0; i < n; i++) {
            const a = ang + (i - (n - 1) / 2) * spread;
            const m = buildMail();
            m.scale.setScalar(0.7);
            G.actors.add(m);
            this.shots.push({ m, x: sx - 25, y: sy - 18, w: 50, h: 36, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, spin: 0 });
        }
        sfx.bossShot();
    }
    launchDrone() {
        const live = G.obstacles.filter(o => o.type === 'drone' && !o.markedForDeletion && !o.isFalling).length;
        if (live >= 3) return;
        const lane = 1 + Math.floor(Math.random() * 2);
        const d = new Obstacle('drone', lane, false, false, ['drone1a', 'drone1b', 'drone1c', 'drone1d', 'drone1e', 'drone3'][Math.floor(Math.random() * 6)]);
        d.x = this.cx() - d.w / 2;
        d.y = Math.max(this.y + this.h * 0.7, d.y);
        d.movingRight = Math.random() < 0.5;
        d.speedMult = 0.75;
        G.obstacles.push(d);
    }
    dropLizards() {
        const live = G.obstacles.filter(o => o.isLizard && !o.markedForDeletion).length;
        for (let i = 0; i < Math.min(2, 3 - live); i++) {
            const lz = new Lizard(false, this.cx() - 60 + i * 80);
            lz.y = this.y + this.h * 0.7; lz.state = 'air'; lz.vx = (i ? 2 : -2); lz.vy = -2; lz.entered = true;
            G.obstacles.push(lz);
        }
        sfx.hiss();
    }
    update(frameTime) {
        const dt = G.dt, ds = frameTime / 1000;
        this.t += ds; this.stateT += frameTime;
        if (this.invuln > 0) this.invuln -= frameTime;
        if (this.flash > 0) this.flash -= ds;
        const SW = G.SCREEN_WIDTH;
        const homeY = 70 + Math.sin(this.t * 1.3) * 22;
        const speedK = this.phase === 3 ? 1.5 : this.phase === 2 ? 1.2 : 1;
        if (this.state === 'intro') {
            this.y += (homeY - this.y) * Math.min(1, ds * 1.6);
            if (!this.roared && this.y > -40) { this.roared = true; sfx.bossRoar(); G.shake(10); }
            if (G.gameState === 'PLAY' && this.stateT > 1500) { this.state = 'patrol'; this.stateT = 0; }
        } else if (this.state === 'patrol') {
            this.patrolT = (this.patrolT || 0) + ds * 0.42 * speedK;
            const tx = SW / 2 + Math.sin(this.patrolT) * (SW / 2 - this.w / 2 - 40) - this.w / 2;
            this.x += (tx - this.x) * Math.min(1, ds * 2.5);
            this.y += (homeY - this.y) * Math.min(1, ds * 3);
            this.volleyT -= frameTime * speedK;
            this.droneT -= frameTime;
            if (this.volleyT <= 0) { this.volleyT = this.phase === 1 ? 2700 : this.phase === 2 ? 2200 : 1700; this.volley(); }
            if (this.droneT <= 0) { this.droneT = this.phase === 1 ? 3000 : 3600; this.launchDrone(); }
            if (this.phase >= 2) {
                this.slamT -= frameTime;
                if (this.slamT <= 0) { this.slamT = this.phase === 2 ? 9000 : 6500; this.state = 'windup'; this.stateT = 0; sfx.bossWarn(); this.slamX = G.corg.x + G.corg.w / 2; }
            }
            if (this.phase === 3) {
                this.lizardT -= frameTime;
                if (this.lizardT <= 0) { this.lizardT = 7000; this.dropLizards(); }
            }
        } else if (this.state === 'windup') {
            // line up over where the hero was, shake, then drop like a stamp
            this.x += ((this.slamX - this.w / 2) - this.x) * Math.min(1, ds * 4);
            this.x = Math.max(20, Math.min(SW - this.w - 20, this.x));
            this.y += ((homeY - 30) - this.y) * Math.min(1, ds * 4);
            if (this.stateT % 300 < frameTime) sfx.bossWarn();
            if (this.stateT > 1000) { this.state = 'slam'; this.stateT = 0; }
        } else if (this.state === 'slam') {
            this.y += 24 * dt;
            const floor = SCREEN_HEIGHT - this.h * 0.86;
            if (this.y >= floor) {
                this.y = floor;
                this.state = 'stunned'; this.stateT = 0;
                groundBlast(this.cx(), G.obstacles);
                // the shockwave rolls along the street: being on the ground nearby hurts
                const c = G.corg;
                if (c.isGrounded() && Math.abs((c.x + c.w / 2) - this.cx()) < this.w * 0.9 && G.invulnTimer <= 0 && !c.isDashing) this.hooks.hurt(-12);
            }
        } else if (this.state === 'stunned') {
            if (this.stateT > 1500) { this.state = 'rise'; this.stateT = 0; }
        } else if (this.state === 'rise') {
            this.y += (homeY - this.y) * Math.min(1, ds * 2.2);
            if (Math.abs(this.y - homeY) < 6) { this.state = 'patrol'; this.stateT = 0; }
        } else if (this.state === 'dying') {
            if (this.dead) {
                // give the explosion a moment, then finish the level
                this.deadT = (this.deadT || 0) + frameTime;
                if (this.deadT > 1100 && !this.reported) { this.reported = true; this.hooks.onDefeated(); }
                this.updateShots(dt);
                return;
            }
            this.y += Math.min(9, this.stateT / 200) * dt;
            if (this.stateT % 150 < frameTime) {
                spawnParticles(this.x + Math.random() * this.w, this.y + Math.random() * this.h * 0.7, ['#F7E3A9', '#E99467', '#C9645A', '#3A2A2A'], 26);
                sfx.boom(); G.shake(8);
            }
            if (this.y > SCREEN_HEIGHT - this.h * 0.7 || this.stateT > 2600) {
                if (!this.dead) { this.dead = true; groundBlast(this.cx(), G.obstacles); this.model.visible = false; this.shadow.visible = false; sfx.boom(); G.shake(18); }
            }
        }
        if (this.state !== 'dying' && !this.dead && G.gameState === 'PLAY') {
            this.collideHero();
            this.collideDrones();
            this.boneT -= frameTime;
            if (this.boneT <= 0) { this.boneT = 13000; this.hooks.spawnBone(); }
        }
        this.updateShots(dt);
    }
    collideHero() {
        const c = G.corg, keys = G.keys;
        const cr = c.getRect();
        const cx = c.x + c.w / 2;
        const top = this.topY();
        const overTop = cx > this.x + this.w * 0.12 && cx < this.x + this.w * 0.88;
        const feet = c.y + c.h;
        // landing on the roof / dome
        if (overTop && c.velocity > 0 && !c.isDashing && feet >= top && feet <= top + 34 + c.velocity * G.dt) {
            const onDome = colliderect(cr, this.domeRect()) || Math.abs(cx - this.cx()) < this.w * 0.22;
            c.y = top - c.h;
            if (keys.down && onDome) {
                if (this.damage(1, cx, top)) {
                    sfx.sploot();
                    c.velocity = -13;
                    G.invulnTimer = Math.max(G.invulnTimer, 500);
                } else c.velocity = -9;
            } else {
                c.velocity = -9;
                sfx.jump();
                if (this.bounceHints < 3) { this.bounceHints++; this.hooks.banner('HOLD DOWN TO SPLOOT THE DOME!'); }
            }
            return;
        }
        const hull = this.hullRect();
        if (colliderect(cr, hull) && G.invulnTimer <= 0 && !c.isDashing) this.hooks.hurt(cr.y + cr.h / 2 < hull.y + hull.h / 2 ? -9 : 7);
    }
    collideDrones() {
        const hull = this.hullRect();
        for (const o of G.obstacles) {
            if (o.type !== 'drone' || o.markedForDeletion) continue;
            if (!(o.isFalling || o.isGuidedDescending)) continue;
            if (!colliderect(o.getRect(), hull)) continue;
            const guided = o.isGuidedDescending || o.fallReason === 'guided';
            if (this.damage(guided ? 2 : 1, o.x + o.w / 2, o.y + o.h / 2)) {
                o.markedForDeletion = true;
                if (G.corg.ridingDrone === o) { G.corg.ridingDrone = null; G.corg.velocity = -10; }
                sfx.boom();
                spawnParticles(o.x + o.w / 2, o.y + o.h / 2, ['#8D4645', '#DA6A5C', '#E99467', '#EBD188'], 40);
            }
        }
    }
    updateShots(dt) {
        const c = G.corg;
        for (const s of this.shots) {
            s.x += s.vx * dt; s.y += s.vy * dt;
            s.spin += 0.2 * dt;
            s.m.position.set(wx(s.x + s.w / 2), wy(s.y + s.h / 2), 30);
            s.m.rotation.z = s.spin;
            if (G.gameState === 'PLAY' && c && !s.dead && colliderect(c.getRect(), s)) {
                s.dead = true;
                spawnParticles(s.x + s.w / 2, s.y + s.h / 2, ['#F6E3AA', '#C9645A'], 12);
                if (!c.isDashing && G.invulnTimer <= 0) this.hooks.hurt(-6);
                else sfx.pop();
            }
            if (s.x < -100 || s.x > G.SCREEN_WIDTH + 100 || s.y > SCREEN_HEIGHT || s.y < -150) s.dead = true;
        }
        this.shots = this.shots.filter(s => { if (s.dead) { G.actors.remove(s.m); disposeModel(s.m); return false; } return true; });
    }
    draw(dtSec) {
        const m = this.model, u = m.userData;
        const shake = (this.state === 'windup' || this.state === 'dying') ? (Math.random() - 0.5) * 10 : 0;
        m.position.set(wx(this.cx()) + shake, wy(this.y + this.h * 0.5), -20);
        const tilt = this.state === 'dying' ? Math.min(0.5, this.stateT / 3000) : this.state === 'slam' ? 0 : Math.sin(this.t * 1.1) * 0.04;
        m.rotation.set(0, -0.15, tilt);
        for (const r of u.rotors) r.rotation.y += dtSec * (this.state === 'stunned' ? 4 : 26);
        u.boss.rotation.y = Math.sin(this.t * 0.9) * 0.4 + 0.3;
        u.boss.position.y = 76 + Math.sin(this.t * 4) * 3;
        const fl = Math.max(0, this.flash) / 0.35;
        const rage = this.phase === 3 ? 0.12 + 0.08 * Math.sin(this.t * 8) : 0;
        for (const mat of u.flashMats) { mat.emissive.setHex(fl > 0 ? 0xffffff : 0xff3020); mat.emissiveIntensity = fl > 0 ? fl * 0.9 : rage; }
        // the dome glows when it's open to a sploot (always, but brightest when stunned)
        u.glow.material.opacity = this.state === 'stunned' ? 0.6 + 0.3 * Math.sin(this.t * 14) : 0.18 + 0.12 * Math.sin(this.t * 4);
        for (const s of this.shots) s.m.userData.update(dtSec);
        placeShadow(this.shadow, this.cx(), this.y + this.h * 0.86, this.w * 0.9);
        m.visible = !this.dead;
    }
    remove() {
        for (const s of this.shots) { G.actors.remove(s.m); disposeModel(s.m); }
        this.shots = [];
        G.actors.remove(this.model);
        disposeModel(this.model);
        G.actors.remove(this.shadow);
    }
}
