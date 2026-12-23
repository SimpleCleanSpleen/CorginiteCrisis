// LEVEL 14 BOSS: Cleocatra, the Great Sphynx. A hairless cat the size of a bus, in a
// pharaoh's headdress. Any of the four dogs can take her on.
//
// She fights on the ground, so there's nothing to climb: jump and come down on her head
// or back to STOMP her (1 damage). But she won't stand for it. Come down on her while she
// has her wits about her and she rears up on her back legs and swats you out of the air;
// get past the paw and she only bucks you off. The chance has to be earned: BONK her until
// she's DIZZY (once in phase 1, twice after that), and then there's time for two stomps.
// What bonks her:
//   - a bird or a scarab splooted down on top of her
//   - her own hairballs, sent back: land on one, dash into it, shout at it, or BOO! it
// (Hercules' bite counts as a stomp, so that has to be earned too.)
// Her attacks, each with a tell:
//   pounce - crouches (a shadow marks the spot), leaps at you, lands with a shockwave
//            along the ground
//   whip   - turns her back, then her tail sweeps low along the ground: jump it
//   roar   - hairballs, somehow, and (phase 2+) a cat to help
//   charge - (phase 3) sprints from one side to the other, and straight back again: jump her
// Phases at 5 and 2 health: faster, and two pounces in a row at the end.
import * as THREE from 'three';
import { G, wx, wy } from './state.js';
import { SCREEN_HEIGHT, GRAVITY, colliderect } from './config.js';
import { toon, disposeModel, noOutline, S, Tor, addOutlines } from './toon.js';
import { buildSphynx } from './models.js';
import { sfx } from './sfx.js';
import { spawnParticles, makeShadow, placeShadow, groundBlast, overGround } from './fx.js';
import { Obstacle, popBubbleAt, booHits, spawnWord } from './entities.js';
import { Cat } from './cats.js';

export const SPHYNX_NAME = 'CLEOCATRA, THE GREAT SPHYNX';
const MAX_HP = 8, FLOOR = SCREEN_HEIGHT - 24;
// how far she reaches from her middle, facing right: head in front, back behind it
const HEAD = [40, 185, 300], BACK = [-175, 60, 205];
const SWAT = { up: 260, hit: 470, end: 900 };      // rears up, brings the paw down, back on all fours (ms)
const DUST = ['#E8D3A8', '#D9B583', '#CF9579', '#F7E3A9'];

function buildHairball() {
    const g = new THREE.Group(), m = toon(0xC9A98A), d = toon(0x9A7A66);
    S(g, m, 25, 24, 24, 0, 0, 0);
    for (let i = 0; i < 9; i++) { const t = Tor(g, i % 2 ? m : d, 19 + (i % 3) * 2.5, 2.6, 0, 0, 0); t.rotation.set(i * 1.1, i * 2.3, i); }
    addOutlines(g);
    return g;
}

export class SphynxBoss {
    constructor(hooks) {
        this.hooks = hooks;
        this.maxHp = this.hp = MAX_HP;
        this.phase = 1;
        this.model = buildSphynx();
        G.actors.add(this.model);
        this.shadow = makeShadow();
        // where a pounce will come down
        this.mark = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), noOutline(new THREE.MeshBasicMaterial({ color: 0xC9445A, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })));
        this.mark.rotation.x = -Math.PI / 2; this.mark.visible = false;
        G.actors.add(this.mark);
        // stars round her head when she's worn out
        this.stars = new THREE.Group();
        for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(13), toon(0xF5D547, { emissive: 0xF5D547, emissiveIntensity: 0.4 })); s.userData.a = i * Math.PI / 2; this.stars.add(s); }
        addOutlines(this.stars);
        G.actors.add(this.stars);
        this.x = G.SCREEN_WIDTH + 260; this.y = FLOOR;       // her middle, and her paws
        this.vx = 0; this.vy = 0; this.face = -1; this.yaw = -Math.PI + 0.3;
        this.state = 'intro'; this.t = 0;
        this.invuln = 0; this.flash = 0; this.dodgeCD = 0; this.pounces = 0; this.turn = 0;
        this.bonks = 0; this.stomps = 0;      // how dizzy she's getting; how many stomps are left in her while she is
        this.droneT = 3000; this.boneT = 14000; this.hintT = 22000;
        this.balls = [];
    }
    go(state) { this.state = state; this.t = 0; this.did = false; }
    get dead() { return this.state === 'dying'; }
    // px spans [x0, x1, height] turned the way she's facing
    span([a, b, h]) { return this.face > 0 ? [this.x + a, this.x + b, h] : [this.x - b, this.x - a, h]; }
    roofY(x) {
        for (const p of [HEAD, BACK]) { const [a, b, h] = this.span(p); if (x > a - 14 && x < b + 14) return this.y - h; }
        return null;
    }
    bodyRects() { return [HEAD, BACK].map(p => { const [a, b, h] = this.span(p); return { x: a, y: this.y - h + 24, w: b - a, h: h - 34 }; }); }
    get speed() { return this.phase === 3 ? 1.35 : this.phase === 2 ? 1.15 : 1; }

    get bonksNeeded() { return this.phase === 1 ? 1 : 2; }
    // something hard landed on her. Enough of that and she's dizzy
    bonk(px, py) {
        if (this.state === 'dying' || this.state === 'intro' || this.state === 'dizzy' || this.invuln > 0) return;
        this.bonks++; this.invuln = 500; this.flash = 0.25; this.hintT = 25000;
        sfx.bossHit(); G.shake(9); this.hooks.hitStop(80);
        spawnParticles(px, py, ['#F5D547', '#FFFFFF', '#E8B84A'], 26);
        const done = this.bonks >= this.bonksNeeded;
        spawnWord(done ? 'DIZZY!' : 'BONK!', this.x, this.y - 390, 'boss');
        if (!done) return;
        this.bonks = 0; this.stomps = 2; this.mark.visible = false; this.vx = 0; this.pounces = 0;
        sfx.yowl(0.8); this.go('dizzy');
        if (!this.told) { this.told = true; this.hooks.banner('SHE\'S DIZZY! STOMP HER!'); }
    }
    damage(n, px, py) {
        if (this.invuln > 0 || this.state !== 'dizzy') return false;
        this.hp = Math.max(0, this.hp - n);
        this.invuln = 450; this.flash = 0.35; this.hintT = 25000;
        sfx.bossHit(); sfx.yowl(0.55); G.shake(12); this.hooks.hitStop(110);
        spawnParticles(px != null ? px : this.x, py != null ? py : this.y - 220, ['#F7E3A9', '#E8B84A', '#2F5DA8', '#FFFFFF'], 34);
        this.mark.visible = false;
        if (this.hp <= 0) { this.go('dying'); this.vx = 0; return true; }
        const p = this.hp <= 2 ? 3 : this.hp <= 5 ? 2 : 1;
        if (p !== this.phase) {
            this.phase = p; this.turn = 2;           // opens with a roar
            this.hooks.banner(p === 2 ? 'NOW SHE\'S AWAKE!' : 'THE CLAWS ARE OUT!');
            this.hooks.spawnBone();
        }
        // up again after the second one, or if it made her cross
        if (--this.stomps <= 0 || this.hp === 5 || this.hp === 2) { this.stomps = 0; this.hopAway(); }
        else this.t = Math.min(this.t, this.dizzyFor - 1700);       // (always time to try for it)
        return true;
    }
    get dizzyFor() { return this.phase === 1 ? 4200 : this.phase === 2 ? 3700 : 3300; }
    // someone coming down on her from above?
    seesStomp(c) {
        const gap = this.y - 215 - (c.y + c.h);
        return this.dodgeCD <= 0 && !c.ghosting && !c.isDashing && !c.ridingDrone && c.velocity > 1 && gap > -20 && gap < 330 && Math.abs(c.x + c.w / 2 - this.x) < 270;
    }
    // lands on the far side of the screen from the hero
    hopAway() {
        const SW = G.SCREEN_WIDTH, hx = G.corg.x + G.corg.w / 2;
        const tx = hx > SW / 2 ? 230 + Math.random() * 80 : SW - 230 - Math.random() * 80;
        this.leapTo(tx, 46); this.hop = true;
    }
    leapTo(tx, T) {
        this.go('air');
        this.vx = (tx - this.x) / T; this.vy = -0.5 * GRAVITY * T;
        if (Math.abs(this.vx) > 1) this.face = Math.sign(this.vx);
        this.hop = false; this.landX = tx;
        if (this.y < FLOOR) this.vy += (FLOOR - this.y) / T;
        sfx.pounce(0.5); spawnParticles(this.x, FLOOR, DUST, 14);
    }
    nextAttack() {
        const menu = this.phase === 1 ? ['pounce', 'roar', 'whip'] : this.phase === 2 ? ['pounce', 'whip', 'roar', 'pounce'] : ['charge', 'pounce', 'roar', 'whip'];
        const a = menu[this.turn++ % menu.length];
        this.faceHero();
        if (a === 'pounce') { this.pounces = this.phase === 3 ? 2 : 1; this.go('crouch'); sfx.bossWarn(); }
        else if (a === 'whip') { this.go('stalk'); }
        else if (a === 'roar') { this.go('roar'); sfx.bossRoar(); }
        else { this.go('ready'); sfx.bossWarn(); this.hooks.banner('SHE\'S GOING TO CHARGE!'); }
    }
    faceHero() { const d = G.corg.x + G.corg.w / 2 - this.x; if (Math.abs(d) > 20) this.face = Math.sign(d); }

    update(frameTime) {
        const dt = G.dt, ds = frameTime / 1000, SW = G.SCREEN_WIDTH, c = G.corg;
        this.t += frameTime;
        if (this.invuln > 0) this.invuln -= frameTime;
        if (this.flash > 0) this.flash -= ds;
        if (this.dodgeCD > 0) this.dodgeCD -= frameTime;
        const fighting = G.gameState === 'PLAY' && !this.dead, hx = c ? c.x + c.w / 2 : 0;
        const st = this.state;
        if (st === 'intro') {
            const home = SW - 260;
            if (this.x > home) this.x = Math.max(home, this.x - 3.4 * dt);
            else if (!this.roared) { this.roared = true; this.t = 0; sfx.bossRoar(); G.shake(10); }
            if (G.gameState === 'PLAY' && this.roared && this.t > 1300) { this.go('prowl'); this.hooks.banner('BONK HER TILL SHE\'S DIZZY, THEN STOMP!'); }
        } else if (!fighting && st !== 'dying' && st !== 'air') {
            /* game over: she just watches */
        } else if (st === 'prowl') {
            // keeps her distance, pacing
            this.faceHero();
            const d = hx - this.x, want = Math.abs(d) < 330 ? -Math.sign(d) : Math.abs(d) > 620 ? Math.sign(d) : 0;
            this.pace = want;
            this.x = Math.max(200, Math.min(SW - 200, this.x + want * 2.1 * this.speed * dt));
            if (this.seesStomp(c)) { this.rearUp(); return; }
            if (this.t > (this.phase === 1 ? 1500 : 1000)) this.nextAttack();
        } else if (st === 'crouch') {
            this.faceHero();
            const lead = 780 / this.speed;
            if (this.t < lead - 200) this.landX = Math.max(270, Math.min(SW - 270, hx));
            this.mark.visible = true; this.mark.position.set(wx(this.landX), wy(FLOOR) + 4, 20);
            this.mark.scale.setScalar(150 + Math.sin(this.t / 50) * 10);
            if (this.t > lead) this.leapTo(this.landX, 56 / Math.sqrt(this.speed));
        } else if (st === 'air') {
            this.vy += GRAVITY * dt; this.x += this.vx * dt; this.y += this.vy * dt;
            this.x = Math.max(150, Math.min(SW - 150, this.x));
            if (this.y >= FLOOR) {
                this.y = FLOOR; this.vx = this.vy = 0; this.mark.visible = false;
                spawnParticles(this.x, FLOOR, DUST, 26);
                if (this.hop) { G.shake(4); this.go('prowl'); }
                else {
                    G.shake(14); sfx.boom();
                    this.wave = { x: this.x, r: 0 };
                    if (--this.pounces > 0) this.go('crouch'); else this.go('land');
                }
            }
        } else if (st === 'land') {                      // a moment to find her feet, but no nap
            if (this.seesStomp(c)) this.rearUp();
            else if (this.t > 650) this.go('prowl');
        } else if (st === 'dizzy') {
            this.y = Math.min(FLOOR, this.y + 16 * dt);
            if (this.t > this.dizzyFor) { this.stomps = 0; this.hopAway(); }
        } else if (st === 'swat') {
            if (this.t < SWAT.up) this.faceHero();
            else if (this.t < SWAT.hit) {
                if (!this.did) { this.did = true; sfx.lunge(); }
                // the paw covers everything over her and a bit in front
                const out = (hx - this.x) * this.face, feet = c.y + c.h;
                if (fighting && out > -190 && out < 330 && feet < this.y - 120 && feet > this.y - 640 && this.canHurt()) {
                    this.hooks.hurt(-9); c.knockVx = this.face * 15; c.ridingDrone = null; sfx.thwack();
                    spawnWord('SWAT!', c.x + c.w / 2, c.y - 40, 'boss');
                }
            }
            if (this.t > SWAT.end) this.nextAttack();       // and then she comes after you
        } else if (st === 'stalk') {
            // comes in close, then whips
            this.faceHero();
            const d = hx - this.x;
            if (Math.abs(d) > 300 && this.t < 1700) this.x += Math.sign(d) * 5.2 * this.speed * dt;
            else { this.face = -Math.sign(d) || 1; this.go('whip'); sfx.bossWarn(); }
        } else if (st === 'whip') {
            const T = 1000 / this.speed;            // the tail comes round
            if (this.t > T && !this.did) {
                this.did = true; sfx.lunge(); G.shake(5);
                spawnParticles(this.x - this.face * 260, FLOOR - 20, DUST, 24);
            }
            if (this.t > T && this.t < T + 260 && fighting) {
                const back = (hx - this.x) * -this.face;
                if (back > -40 && back < 470 && c.y + c.h > FLOOR - 95 && this.canHurt()) this.hooks.hurt(-9);
            }
            if (this.t > T + 750) this.go('prowl');
        } else if (st === 'roar') {
            this.faceHero();
            if (this.t > 500 && !this.did) {
                this.did = true; G.shake(12);
                for (let i = 0; i < Math.max(2, this.phase); i++) this.cough(i);
                if (this.phase > 1 && !G.obstacles.some(o => o.isCat && !o.isFalling)) G.obstacles.push(new Cat(hx > SW / 2, { leaps: 2 }));
            }
            if (this.t > 1500) this.go('prowl');
        } else if (st === 'ready') {
            // backs up to the nearest side first
            const edge = this.x > SW / 2 ? SW - 190 : 190;
            this.face = this.x > SW / 2 ? -1 : 1;
            this.x += Math.max(-6, Math.min(6, edge - this.x)) * dt;
            if (this.t > 1000 && Math.abs(edge - this.x) < 12) { this.again = true; this.go('charge'); sfx.bossRoar(); }
        } else if (st === 'charge') {
            this.x += this.face * 13 * dt;
            if (Math.random() < 0.5) spawnParticles(this.x - this.face * 150, FLOOR, DUST, 2);
            if (this.face > 0 ? this.x > SW - 190 : this.x < 190) {
                G.shake(8); spawnParticles(this.x + this.face * 120, FLOOR, DUST, 24);
                if (this.again) { this.again = false; this.face *= -1; this.go('turn'); sfx.bossWarn(); } else this.go('land');      // straight back the other way
            }
        } else if (st === 'turn') {
            if (this.t > 550) this.go('charge');
        } else if (st === 'dying') {
            this.y = Math.min(FLOOR, this.y + 9 * dt);
            if (this.t > 1500 && !this.did) { this.did = true; G.shake(14); sfx.boom(); spawnParticles(this.x, FLOOR, DUST, 60); spawnWord('Zzz...', this.x, this.y - 230, 'boss'); for (const o of G.obstacles) if (o.isCat) o.kill(); }
            if (this.t > 3300 && !this.reported) { this.reported = true; this.hooks.onDefeated(); }
        }
        this.updateWave(dt, fighting);
        this.updateBalls(dt);
        if (!fighting || st === 'intro') return;
        this.collide(c);
        this.droneT -= frameTime;
        if (this.droneT <= 0) { this.droneT = 5200; this.launchDrone(); }
        this.boneT -= frameTime;
        if (this.boneT <= 0) { this.boneT = 17000; this.hooks.spawnBone(); }
        this.hintT -= frameTime;
        if (this.hintT <= 0) { this.hintT = 25000; this.hooks.banner('SPLOOT A BIRD ON HER, OR SEND HER HAIRBALLS BACK!'); }
    }
    rearUp() { this.faceHero(); this.dodgeCD = 1500; this.go('swat'); sfx.yowl(1.3); }
    canHurt() { const c = G.corg; return G.invulnTimer <= 0 && !c.isDashing && !c.ghosting; }
    launchDrone() {
        if (G.obstacles.filter(o => o.type === 'drone' && !o.markedForDeletion).length >= 2) return;
        const d = new Obstacle('drone', 1)         // a falcon, an ibis or a scarab;
        d.speedMult = 0.6;
        G.obstacles.push(d);
    }
    collide(c) {
        const cr = c.getRect(), cx = c.x + c.w / 2, feet = c.y + c.h, roof = this.roofY(cx);
        // a drone brought down on her
        for (const o of G.obstacles) {
            if (o.type !== 'drone' || !o.isFalling || o.markedForDeletion || !this.bodyRects().some(r => colliderect(o.getRect(), r))) continue;
            o.markedForDeletion = true;
            sfx.boom(); spawnParticles(o.x + o.w / 2, o.y + o.h / 2, ['#8D4645', '#DA6A5C', '#F7E3A9'], 40);
            this.bonk(o.x + o.w / 2, o.y + o.h);
            return;
        }
        if (roof != null && c.velocity > 0 && !c.isDashing && feet >= roof && feet - (c.velocity - Math.min(0, this.vy)) * G.dt - 6 <= roof + 10) {
            c.y = roof - c.h; c.ridingDrone = null;
            if (this.damage(1, cx, roof)) { c.velocity = -14; G.invulnTimer = Math.max(G.invulnTimer, 700); sfx.sploot(); }
            else if (this.state === 'dizzy') { c.velocity = -11; sfx.jump(); }
            else { c.velocity = -11; c.knockVx = (Math.sign(cx - this.x) || 1) * 13; sfx.thwack(); spawnWord('Nope!', cx, roof - 90, 'boss'); }      // bucked off
            c.airJumps = 1;
            return;
        }
        if (c.ghosting || !this.bodyRects().some(r => colliderect(cr, r))) return;
        if (c.hero === 'hercules' && c.isDashing) { 
            if (this.damage(1, cx, c.y)) { sfx.bite(); c.isDashing = false; c.knockVx = Math.sign(cx - this.x) * 9; c.velocity = -7; }
            else if (this.state !== 'dizzy') { c.isDashing = false; c.knockVx = (Math.sign(cx - this.x) || 1) * 12; c.velocity = -6; sfx.thwack(); spawnWord('Nope!', cx, c.y - 60, 'boss'); }
            return;
        }
        const side = Math.sign(cx - this.x) || 1;
        if ((this.state === 'air' && !this.hop) || this.state === 'charge') { if (this.canHurt()) { this.hooks.hurt(-10); c.knockVx = side * 9; } }
        else if (!c.isDashing && this.state !== 'dizzy') {                           // otherwise she only shoulders you aside
            c.knockVx = side * 6;
            if (side < 0 ? c.x < 70 : c.x + c.w > G.SCREEN_WIDTH - 70) this.x -= side * 5 * G.dt;      // (and makes room if you're up against the edge)
        }
    }
    // the shockwave from a pounce runs out along the ground, both ways
    updateWave(dt, fighting) {
        const w = this.wave;
        if (!w) return;
        w.r += 11 * dt;
        for (const s of [-1, 1]) if (Math.random() < 0.8) spawnParticles(w.x + s * w.r, FLOOR - 6, DUST, 3);
        const c = G.corg;
        if (fighting && w.r > 120 && c.y + c.h > FLOOR - 40 && Math.abs(Math.abs(c.x + c.w / 2 - w.x) - w.r) < 34 && this.canHurt()) this.hooks.hurt(-9);
        if (w.r > 430) this.wave = null;
    }
    cough(i) {
        const c = G.corg, m = buildHairball(), T = 62 + i * 14;
        G.actors.add(m);
        const x = this.x + this.face * 150, y = this.y - 250, tx = c.x + c.w / 2 + (i - 1) * 210;
        this.balls.push({ m, x: x - 24, y: y - 24, w: 48, h: 48, vx: (tx - x) / T, vy: (FLOOR - 24 - y - 0.5 * 0.32 * T * T) / T, spin: 0, hops: 1 });
    }
    sendBack(b) { b.back = true; sfx.sploot(); spawnWord('BOING!', b.x + 24, b.y - 50); spawnParticles(b.x + 24, b.y + 24, ['#F5D547', '#FFFFFF'], 14); }
    updateBalls(dt) {
        const c = G.corg;
        this.balls = this.balls.filter(b => {
            if (b.back) {                        // on its way home
                const dx = this.x - b.x - 24, dy = this.y - 190 - b.y - 24, l = Math.hypot(dx, dy) || 1;
                b.x += dx / l * 17 * dt; b.y += dy / l * 17 * dt; b.spin += 0.5 * dt;
                const hit = this.bodyRects().some(r => colliderect(b, r));
                if (hit) this.bonk(b.x + 24, b.y + 24);
                if (hit || this.dead) { spawnParticles(b.x + 24, b.y + 24, ['#C9A98A', '#9A7A66', '#E8D3A8'], 18); G.actors.remove(b.m); disposeModel(b.m); return false; }
                b.m.position.set(wx(b.x + 24), wy(b.y + 24), 24); b.m.rotation.z = -b.spin;
                return true;
            }
            b.vy += 0.32 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.spin += b.vx * 0.03 * dt;
            let gone = b.x < -100 || b.x > G.SCREEN_WIDTH + 100;
            if (b.y + b.h > FLOOR) { if (b.hops-- > 0) { b.y = FLOOR - b.h; b.vy = -9; b.vx *= 0.8; sfx.thwack(); } else gone = true; }
            if (G.gameState === 'PLAY' && !gone && !this.dead) {
                const cr = c.getRect(), box = { x: b.x - 6, y: b.y - 4, w: 60, h: 56 };
                const onTop = c.velocity > 0 && cr.y + cr.h < b.y + 40;
                if (popBubbleAt(b) || booHits(b)) this.sendBack(b);
                else if (!c.ghosting && colliderect(cr, box)) {
                    if (onTop || c.isDashing) { this.sendBack(b); if (onTop) { c.velocity = -12; c.airJumps = 1; } }
                    else if (colliderect(cr, { x: b.x + 7, y: b.y + 7, w: 34, h: 34 })) { gone = true; if (this.canHurt()) this.hooks.hurt(-6); }
                }
            }
            if (gone) { spawnParticles(b.x + 24, b.y + 24, ['#C9A98A', '#9A7A66', '#E8D3A8'], 14); G.actors.remove(b.m); disposeModel(b.m); return false; }
            b.m.position.set(wx(b.x + 24), wy(b.y + 24), 24); b.m.rotation.z = -b.spin;
            return true;
        });
    }
    draw(dtSec) {
        const m = this.model, st = this.state;
        this.yaw += ((this.face > 0 ? -0.3 : -Math.PI + 0.3) - this.yaw) * Math.min(1, dtSec * 9);
        m.position.set(wx(this.x), wy(this.y), -20);
        m.rotation.y = this.yaw;
        // on her feet, she steps by just as far as she goes: forwards, or backing off
        const over = overGround(this, wx(this.x)), going = Math.abs(over) > 0.3 * G.dt;
        m.userData.stepped = over * this.face;
        let pose = 'idle', rate = 1, lean = 0;
        if (st === 'intro') pose = this.roared ? 'roar' : 'walk';
        else if (st === 'prowl') pose = going ? 'walk' : 'idle';
        else if (st === 'stalk') pose = going ? 'walk' : 'idle';
        else if (st === 'charge') pose = 'run';
        else if (st === 'crouch') { pose = 'leap'; rate = 0.5 / (0.78 / this.speed); }
        else if (st === 'ready') pose = going ? 'walk' : 'roar';
        else if (st === 'air') { pose = this.vy < 0 ? 'leap' : 'fly'; rate = 1.3; lean = Math.max(-0.35, Math.min(0.35, -this.vy * 0.03)) * this.face; }
        else if (st === 'dizzy') pose = 'sit';
        else if (st === 'turn') pose = 'land';          // skids to a stop
        else if (st === 'land') pose = 'land';
        else if (st === 'swat') {
            pose = 'swat';
            const u = m.userData, ease = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
            u.rear = ease(this.t / (SWAT.up * 0.8)) * (1 - ease((this.t - SWAT.hit - 130) / 280));
            u.paw = ease((this.t - SWAT.up) / (SWAT.hit - SWAT.up - 60));
        }
        else if (st === 'whip') { pose = 'whip'; rate = 1.9 * this.speed; }
        else if (st === 'roar') pose = 'roar';
        else if (st === 'dying') pose = 'dead';
        m.rotation.z += (lean - m.rotation.z) * Math.min(1, dtSec * 8);
        m.userData.update(dtSec, pose, rate);
        m.visible = !(this.flash > 0 && Math.floor(this.flash * 20) % 2);
        placeShadow(this.shadow, this.x, this.y, 420);
        // all of them when she's dizzy; one when she's halfway there
        const some = this.bonks > 0 && st !== 'dying', all = st === 'dizzy' || (st === 'dying' && this.t < 1500);
        this.stars.visible = all || some;
        if (this.stars.visible) {
            const a = performance.now() / 260;
            let n = 0;
            for (const s of this.stars.children) if (s.userData.a != null) { s.visible = all || n < 1; n++; s.position.set(Math.cos(a + s.userData.a) * 85, Math.sin(a * 1.7 + s.userData.a) * 8, Math.sin(a + s.userData.a) * 50); s.rotation.y = a; }
            this.stars.position.set(wx(this.x + this.face * 105), wy(this.y - 345), 0);
        }
    }
    remove() {
        for (const b of this.balls) { G.actors.remove(b.m); disposeModel(b.m); }
        this.balls = [];
        for (const o of [this.model, this.stars]) { G.actors.remove(o); disposeModel(o); }
        G.actors.remove(this.shadow); G.actors.remove(this.mark);
        this.mark.geometry.dispose(); this.mark.material.dispose();
    }
}
