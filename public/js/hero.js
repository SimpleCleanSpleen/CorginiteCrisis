// The playable dogs. One Hero class handles all three:
//  corgi    - flaps to fly and sploot-bombs drones; from level 12, SHIFT grabs
//             and throws (galaxyplay.js)
//  bella    - double jump with a flip, SHIFT shouts speech bubbles (left or right)
//  hercules - tiny and fast: double jump, SHIFT lunges into the Chupacabra
//             Bite that takes enemies out (and heals a heart per kill)
//  allie    - Lady Allie: double jump, SHIFT ghosts - see-through, blue and
//             untouchable for GHOST_MS, then a GHOST_MS cooldown. She comes
//             back with a BOO! that knocks out whatever's close (SHIFT again
//             to do it early)
import * as THREE from 'three';
import { G, wx, wy } from './state.js';
import { SCREEN_HEIGHT, GRAVITY, FLAP_STRENGTH, BACKGROUND_SCROLL_SPEED, heroStats } from './config.js';
import { buildCorgi, buildBella, buildHercules, buildAllie } from './models.js';
import { noOutline } from './toon.js';
import { clone as cloneModel } from '../vendor/addons/utils/SkeletonUtils.js';   // (copies a model with bones properly)
import { sfx } from './sfx.js';
import { makeShadow, placeShadow, roadLift, spawnParticles, SIDE_ON } from './fx.js';
import { truckSurface, spawnBubble, spawnGrumble, spawnBoo } from './entities.js';

const FACE_RIGHT = -0.3, FACE_LEFT = -Math.PI + 0.3; // turning sweeps past the camera, not away from it
// a roof that stands still (see G.surfaceAt): ground that doesn't carry you anywhere
const ROOF = { type: 'roof', speedMult: 0, markedForDeletion: false };

export const heroModels = {};
let shadow = null;
const ghostPool = [];
function makeGhost(src) {
    const g = cloneModel(src);
    const mat = noOutline(new THREE.MeshBasicMaterial({ color: 0x9FD0C0, transparent: true, opacity: 0.4, depthWrite: false }));
    g.traverse(o => { if (o.isMesh) { o.material = mat; if (o.userData.isHull) o.visible = false; } });
    g.userData.mat = mat;
    g.visible = false;
    G.actors.add(g);
    return g;
}
function copyPose(src, dst) {
    const a = [], b = [];
    src.traverse(o => a.push(o)); dst.traverse(o => b.push(o));
    for (let i = 0; i < a.length && i < b.length; i++) { b[i].position.copy(a[i].position); b[i].quaternion.copy(a[i].quaternion); b[i].scale.copy(a[i].scale); }
}
// Lady Allie's ghosting: swap every mesh to one see-through blue material (and
// hide the outline hulls), or put the real materials back.
export const GHOST_MS = 1200;
const ghostMat = noOutline(new THREE.MeshBasicMaterial({ color: 0x9FD8FF, transparent: true, opacity: 0.45, depthWrite: false }));
ghostMat.userData.cached = true;
export function setGhostLook(model, on) {
    if (!model || !!model.userData.ghostly === on) return;
    model.userData.ghostly = on;
    model.traverse(o => {
        if (!o.isMesh) return;
        if (o.userData.isHull) { o.visible = !on; return; }
        if (on) { o.userData.realMat = o.material; o.material = ghostMat; }
        else if (o.userData.realMat) { o.material = o.userData.realMat; o.userData.realMat = null; }
    });
}
export function ghostFlicker(t) { ghostMat.opacity = 0.38 + Math.sin(t * 9) * 0.1; }
// Build the hero models once (they're reused for every run and in cutscenes)
export function initHeroes() {
    heroModels.corgi = buildCorgi();
    heroModels.bella = buildBella();
    heroModels.hercules = buildHercules();
    heroModels.allie = buildAllie();
    for (const m of Object.values(heroModels)) { m.visible = false; G.actors.add(m); }
    shadow = makeShadow();
    for (let i = 0; i < 6; i++) ghostPool.push(makeGhost(heroModels.corgi));
}

export class Hero {
    constructor(hero) {
        this.hero = heroModels[hero] ? hero : 'corgi';
        this.stats = heroStats(this.hero);
        this.model = heroModels[this.hero];
        for (const [k, m] of Object.entries(heroModels)) if (k !== this.hero) m.visible = false;
        this.resize();
        this.airJumps = 1;
        this.flipT = 0;
        this.shoutT = 0;
        this.shootCooldown = 0;
        this.x = -200;
        this.drawnX = null; this.over = 0; this.idleT = 0;     // see footing()
        this.y = SCREEN_HEIGHT - this.h - 30;
        this.velocity = 0;
        this.ridingDrone = null;
        this.isDashing = false;
        this.dashTimer = 0;
        this.dashCooldown = 0;
        this.dashSpeed = 0;
        this.afterImages = [];
        this.pose = 'stand';
        this.facing = 1;
        this.yaw = FACE_RIGHT;
        this.pitch = 0; this.aimPitch = 0;   // nose up / down while aiming a throw (level 12)
        this.ghostT = 0; this.ghostCD = 0; this.shiftWas = false;
        setGhostLook(this.model, false);
    }
    get maxHP() { return this.stats.maxHP; }
    get ghosting() { return this.ghostT > 0; }
    resize() {
        const k = this.stats.size;
        this.w = 121 * G.CORGI_SCALE * k;
        this.h = 86 * G.CORGI_SCALE * k;
        this.fitModel();
    }
    fitModel() { this.model.scale.setScalar(this.w / this.stats.modelW); }
    overHole() { return !!(G.overHole && G.overHole(this.x + this.w / 2)); }
    isGrounded() { return this.y >= (G.floorPy || SCREEN_HEIGHT - 30) - this.h - 1; }
    flap() {
        if (this.isDashing || this.hovering || this.scripted || G.gameState === 'WALK_IN' || G.gameState === 'CUTSCENE') return;
        if (this.hero !== 'corgi') {
            // every dog jumps like Lady Allie (the bridge's holes are sized for it)
            if (this.isGrounded() || this.ridingDrone || this.onTruck) { this.airJumps = 1; this.velocity = -14.8; }
            else if (this.airJumps > 0) { this.airJumps--; this.velocity = -13.8; this.flipT = 0.5; }
            else return;
            this.ridingDrone = null;
            sfx.jump();
            return;
        }
        this.ridingDrone = null;
        this.velocity = FLAP_STRENGTH;
        sfx.jump();
    }
    startDash(ms, distance) {
        this.isDashing = true;
        this.dashTimer = ms;
        this.dashSpeed = (this.w * distance) / (ms / 16.67) * this.facing;
        this.ridingDrone = null;
    }
    update(frameTime) {
        const keys = G.keys, dt = G.dt, playing = G.gameState === 'PLAY';
        this.over = 0;
        let carried = 0;        // how far what he's standing on takes him this frame
        if (G.invulnTimer > 0) G.invulnTimer -= frameTime;
        // fell through a hole in the bridge: just drop (the level puts us back)
        if (this.pit) { this.velocity += GRAVITY * dt; this.y += this.velocity * dt; this.pose = 'fall'; this.ridingDrone = null; this.isDashing = false; return; }
        // grabbed by the boss's pilot: he moves us (see boss.js)
        if (this.held) { this.velocity = 0; this.ridingDrone = null; this.isDashing = false; this.knockVx = 0; this.pose = 'fall'; return; }
        // the level is moving him itself (level 12's ending, see galaxyplay.js)
        if (this.scripted) { this.velocity = 0; this.ridingDrone = null; this.isDashing = false; this.knockVx = 0; this.hovering = false; this.pose = this.scriptPose || 'stand'; return; }
        // holding something to throw (level 12): he hovers on the spot and turns to aim (see galaxyplay.js)
        if (this.hovering) {
            this.velocity = 0; this.ridingDrone = null; this.isDashing = false; this.knockVx = 0;
            this.pose = 'bite';
            return;
        }
        // face whichever way the player last pushed
        if (playing && !this.isDashing) {
            if (keys.left && !keys.right) this.facing = -1;
            else if (keys.right && !keys.left) this.facing = 1;
        }
        // standing on a mail truck: it carries you along
        const carrier = this.onTruck;
        if (carrier && !carrier.markedForDeletion && !this.ridingDrone && !this.isDashing && playing) { carried = -G.currentObsSpeed * carrier.speedMult * dt; this.x += carried; }
        const prevBottom = this.y + this.h;
        if (this.shootCooldown > 0) this.shootCooldown -= frameTime;
        if (this.hero === 'bella') {
            if (keys.shift && this.shootCooldown <= 0 && playing) {
                this.shootCooldown = 380;
                this.shoutT = 0.25;
                spawnBubble(this);
            }
        } else if (this.hero === 'allie') {
            const pressed = keys.shift && !this.shiftWas;
            this.shiftWas = !!keys.shift;
            if (this.ghostT > 0) {
                this.ghostT -= frameTime;
                if (this.ghostT <= 0 || (pressed && playing)) {
                    this.ghostT = 0; this.ghostCD = GHOST_MS;
                    setGhostLook(this.model, false);
                    if (playing) spawnBoo(this); else sfx.unghost();
                }
            } else if (this.ghostCD > 0) {
                this.ghostCD -= frameTime;
                // a little sparkle when she's ready to ghost again
                if (this.ghostCD <= 0) spawnParticles(this.x + this.w / 2, this.y + this.h * 0.4, ['#CFEFFF', '#9FD8FF', '#FFFFFF'], 8);
            } else if (keys.shift && playing) {
                this.ghostT = GHOST_MS;
                setGhostLook(this.model, true);
                sfx.ghost();
            }
        } else if (this.hero === 'hercules') {
            if (keys.shift && this.dashCooldown <= 0 && !this.isDashing && playing) {
                this.startDash(210, 2.9);
                this.dashCooldown = 620;
                this.velocity = Math.min(this.velocity, 0);
                sfx.lunge();
                if (Math.random() < 0.4) spawnGrumble(this);
            }
        }
        // Super Corg has no SHIFT move until level 12, where it's grab and throw (galaxyplay.js)
        if (this.isDashing) {
            this.x += this.dashSpeed * dt; this.velocity = 0;
            this.dashTimer -= frameTime;
            if (this.hero === 'corgi' && this.dashTimer % 40 < 20) this.afterImages.push({ x: this.x, y: this.y, life: 0.8, ghost: null });
            if (this.hero === 'hercules' && Math.random() < 0.5) spawnParticles(this.x + this.w / 2 - this.facing * this.w * 0.4, this.y + this.h * 0.8, ['#E8D3A8', '#CF9579'], 1);
            const hitEdge = this.facing > 0 ? this.x >= G.SCREEN_WIDTH - this.w : this.x <= 0;
            if (this.dashTimer <= 0 || hitEdge) this.isDashing = false;
        } else if (this.ridingDrone) {
            if (this.dashCooldown > 0) this.dashCooldown -= frameTime;
            const d = this.ridingDrone;
            const speed = d.fixedSpeed != null ? d.fixedSpeed * dt : d.speedMult === 0 ? G.currentObsSpeed * dt : G.currentObsSpeed * d.speedMult * dt;
            if (keys.down && !d.isFalling && playing) {
                d.isGuidedDescending = true;
                d.guideDir = 0;
                if (keys.left) d.guideDir = -1;
                if (keys.right) d.guideDir = 1;
            } else {
                d.isGuidedDescending = false;
                d.guidedTimer = 0;
            }
            let dSpeedX;
            if (d.isGuidedDescending) {
                if (d.guideDir === -1) dSpeedX = -6 * dt;
                else if (d.guideDir === 1) dSpeedX = 6 * dt;
                else dSpeedX = d.movingRight ? speed * 0.5 : -(speed * 0.5);
            } else {
                dSpeedX = d.movingRight ? speed : -speed;
            }
            if (d.speedMult === 0 && !d.isGuidedDescending) dSpeedX = 0;
            this.x += dSpeedX; carried = dSpeedX;
            if (playing) {
                if (keys.left) this.x -= 7.2 * dt;
                if (keys.right) this.x += 7.2 * dt;
            }
            const cCenterX = this.x + this.w / 2;
            if (cCenterX < d.x || cCenterX > d.x + d.w || d.isFalling) {
                this.ridingDrone = null;
                if (d.isGuidedDescending) { d.isGuidedDescending = false; d.guidedTimer = 0; }
            } else {
                const dRect = d.getRect();
                let verticalOffset = 0.15 * d.h;
                if (d.droneIndex === 5) verticalOffset = 0.05 * d.h;
                if (d.droneIndex === 6) verticalOffset = 0.353 * d.w - 0.05 * d.h;
                this.y = dRect.y + verticalOffset - this.h - 10;
                this.velocity = 0;
            }
        } else {
            if (this.dashCooldown > 0) this.dashCooldown -= frameTime;
            this.velocity += GRAVITY * dt;
            this.y += this.velocity * dt;
        }
        this.afterImages.forEach(ai => ai.life -= 0.05 * dt);
        this.afterImages = this.afterImages.filter(ai => { if (ai.life > 0) return true; if (ai.ghost) ai.ghost.visible = false; return false; });
        // being flung sideways (thrown by the boss): slides out and slows down
        if (this.knockVx) {
            this.x += this.knockVx * dt;
            this.knockVx *= Math.pow(0.94, dt);
            if (Math.abs(this.knockVx) < 0.4 || this.ridingDrone) this.knockVx = 0;
        }
        // G.floorPy (level 12): the street at the foot of the tower, far below the usual ground
        const bottomLimit = (G.floorPy || SCREEN_HEIGHT - 30) - this.h;
        this.y = Math.max(0, Math.min(bottomLimit, this.y));
        // truck roofs and ramps are solid ground, like the tops of drones
        this.onTruck = null;
        if (!this.ridingDrone && !this.isDashing && this.velocity >= 0 && (playing || G.gameState === 'COUNTDOWN')) {
            for (const o of G.obstacles) {
                if (o.type !== 'truck' || o.markedForDeletion) continue;
                const sy = truckSurface(o, this.x + this.w / 2);
                if (sy != null && this.y + this.h >= sy - 2 && prevBottom <= sy + 24) {
                    this.y = sy - this.h; this.velocity = 0; this.onTruck = o;
                    break;
                }
            }
            // level 12: the crown roof of The Weekly Galaxy
            const ry = !this.onTruck && G.surfaceAt ? G.surfaceAt(this.x + this.w / 2) : null;
            if (ry != null && this.y + this.h >= ry - 2 && prevBottom <= ry + 24) { this.y = ry - this.h; this.velocity = 0; this.onTruck = ROOF; }
        }
        const isGrounded = this.y >= bottomLimit - 1 || !!this.onTruck;
        if (playing && !this.isDashing && !this.ridingDrone) {
            // in the air every dog (but flying Super Corg) moves at Lady Allie's speed, so they all jump the same distance
            const moveSpeed = (!isGrounded && this.hero !== 'corgi' ? heroStats('allie').speed : this.stats.speed) * dt;
            // falls back a little with the ground going by, but only if it is (and a parked truck takes him along by itself)
            const driftSpeed = G.scroll && !this.onTruck ? BACKGROUND_SCROLL_SPEED * 0.2 * dt : 0;
            if (keys.left) this.x -= moveSpeed;
            else if (keys.right) this.x += moveSpeed;
            else if (G.playMode === 'NORMAL' || G.playMode === 'DEV') this.x -= driftSpeed;
            if (keys.down) this.velocity += GRAVITY * 4 * dt;
            this.x = Math.max(0, Math.min(G.SCREEN_WIDTH - this.w, this.x));
        } else if (playing) {
            this.x = Math.max(0, Math.min(G.SCREEN_WIDTH - this.w, this.x));
        }
        if (isGrounded || this.ridingDrone) this.airJumps = 1;
        // his footing: how far he moved over the ground, or over whatever he's standing on
        if (!this.ridingDrone && !this.onTruck) carried = -G.groundDx;
        const moved = this.drawnX == null ? 0 : this.x - this.drawnX - carried;
        this.over = Math.abs(moved) > 150 ? 0 : moved;
        const isMoving = Math.abs(this.over) > 0.3 * dt;
        // left facing left, he'd be going backwards as the ground takes him: after a moment he turns round
        this.idleT = playing && isGrounded && !this.onTruck && G.scroll && !keys.left && !keys.right && !keys.shift ? this.idleT + frameTime : 0;
        if (this.idleT > 600) this.facing = 1;
        const isJumpingUp = this.velocity < 0 && !this.ridingDrone && !this.isDashing;
        const isDiving = keys.down && this.velocity > 0 && !isGrounded && !this.ridingDrone && !this.isDashing && G.gameState !== 'WALK_IN';
        if (this.isDashing) this.pose = this.hero === 'hercules' ? 'bite' : 'dash';
        else if (isDiving) this.pose = 'dive';
        else if (isJumpingUp) this.pose = 'jump';
        else if (isGrounded || this.ridingDrone) this.pose = isMoving ? 'walk' : 'stand';
        else this.pose = 'fall';
        if (this.ghosting && !isGrounded && !this.ridingDrone) this.pose = 'ghost';
        if (this.grabT > 0) this.pose = 'bite';   // snapping at something to grab (or letting go)
        if (this.hero !== 'corgi') {
            if (this.flipT > 0) this.pose = 'flip';
            else if (this.shoutT > 0 && this.pose !== 'jump' && this.pose !== 'fall') this.pose = 'shout';
        }
    }
    draw(dtSec) {
        const m = this.model;
        m.visible = this.held || this.scripted || this.ghosting || !(G.invulnTimer > 0 && Math.floor(performance.now() / 90) % 2 === 0);
        if (this.ghosting) ghostFlicker(performance.now() / 1000);
        const cx = this.x + this.w / 2, off = SCREEN_HEIGHT - 30 - this.h - this.y, up = roadLift(cx, off);       // on the lip of a hole in the bridge
        m.position.set(wx(cx), wy(this.y + this.h) + up, 30);
        if (this.flipT > 0) this.flipT = Math.max(0, this.flipT - dtSec);
        if (this.shoutT > 0) this.shoutT = Math.max(0, this.shoutT - dtSec);
        const target = this.facing > 0 ? FACE_RIGHT : FACE_LEFT;
        this.yaw += (target - this.yaw) * Math.min(1, dtSec * 16);
        const flip = this.flipT > 0 ? (1 - this.flipT / 0.5) * -Math.PI * 2 : 0;
        this.pitch += ((this.hovering ? this.aimPitch : 0) - this.pitch) * Math.min(1, dtSec * 14);
        const lean = G.groundLift && Math.abs(off) < 4 && !G.overHole(cx) ? Math.atan((roadLift(cx + 20, off) - roadLift(cx - 20, off)) / 40) : 0;
        m.rotation.set(0, this.yaw, (flip + this.pitch) * (this.facing > 0 ? 1 : -1) + lean);
        if (flip) m.position.y += this.h * 0.4 * Math.sin(-flip / 2);
        m.userData.stepped = this.over * this.facing / SIDE_ON;
        this.drawnX = this.x;
        m.userData.update(dtSec, this.pose);
        for (const ai of this.afterImages) {
            if (!ai.ghost) {
                ai.ghost = ghostPool.find(g => !g.visible) || null;
                if (ai.ghost) { copyPose(m, ai.ghost); ai.ghost.visible = true; ai.ghost.position.set(wx(ai.x + this.w / 2), wy(ai.y + this.h), 10); }
            }
            if (ai.ghost) ai.ghost.userData.mat.opacity = ai.life * 0.45;
        }
        placeShadow(shadow, this.x + this.w / 2, this.y + this.h, this.w * 0.9);
        if (G.floorPy) shadow.visible = false;   // the shadow only knows the usual ground
    }
    getRect() {
        // Hercules is tiny: a noticeably smaller hitbox
        if (this.hero === 'hercules') return { x: this.x + this.w * 0.22, y: this.y + this.h * 0.3, w: this.w * 0.56, h: this.h * 0.55 };
        return { x: this.x + this.w * 0.15, y: this.y + this.h * 0.2, w: this.w * 0.7, h: this.h * 0.65 };
    }
    hide() {
        this.ghostT = 0;
        for (const m of Object.values(heroModels)) { m.visible = false; setGhostLook(m, false); }
        shadow.visible = false;
        this.afterImages.forEach(a => { if (a.ghost) a.ghost.visible = false; });
        this.afterImages = [];
    }
}
