// Staged 3D cutscenes.
//  N  (before level 1): late at The Weekly Galaxy, the Chief wants his paycheck, and
//                       Bark Kent's phone rings.
//  P  (after the call): a mailman blinks sideways, and Bark Kent finds a phone booth.
//  A  (before level 2): Barklee's call cuts to static, the mail carriers close in
//                       and rip off their disguises. Super Corg springs into action...
//  B  (after level 2):  the reptilians overwhelm the perimeter, then Barklee's
//                       tennis-ball mortar team wipes them out.
//  C  (after level 3):  Super Corg breaks Barky Bella out of her gold cage.
//  D  (after level 6):  in the mothership's wreck, a mail sack wiggles... out pops
//                       Hercules, a very grumpy old chihuahua.
//  F  (after level 10): a drone swarm corners Corgi Lane on top of The Weekly
//                       Galaxy, and Super Corg flies off to save her.
//  K  (after level 12): across the river, the team waits where the road runs
//                       into the desert, and Super Corg flies in to join them.
//  S  (after level 17): Squiggly gets the last tomb open, and something under the
//                       sand opens its eyes.
//  T  (after level 18): what was in the tomb: a hole in the floor, and all the mail
//                       in the world going down it.
import * as THREE from 'three';
import { buildWalker, buildTennisBall, buildMailTruck, bubbleTexture, LIZARD_SKINS, buildCorgi, buildDrone, buildSobek, buildMail } from './models.js';
import { buildWeeklyGalaxy } from './buildings3d.js';
import { GROUND_Y } from './world.js';
import { PAL, noOutline, disposeModel, G, B, Cy, Tor, addOutlines, toon } from './toon.js';
import { sfx } from './sfx.js';
import { buildMothership } from './boss.js';
import { heroModelScale } from './config.js';
import { setGhostLook, ghostFlicker } from './hero.js';
import { buildBridgeSpan, buildFerret, BRIDGE } from './bridge3d.js';
import { buildNewsroom, buildPhoneBooth, buildStreetlight, buildEyePanel, buildGlasses, buildTie, buildJacket } from './newsroom3d.js';
import { buildGiza, buildPyramid, buildSphinx, buildPalm, buildObelisk, buildDune, buildTempleRuin, buildColumn, buildBrazier, buildMonument } from './desert3d.js';

const FACE_RIGHT = -0.3, FACE_LEFT = -Math.PI + 0.3;

export class ActionScene {
    constructor(api, part) {
        this.api = api;
        this.part = part || 'A';
    }

    start(onDone) {
        const a = this.api;
        this.onDone = onDone;
        this.t = 0;
        this.capIdx = 0;
        this.actors = [];
        this.balls = [];
        this.flashes = [];
        this.sprites = [];
        this.group = new THREE.Group();
        a.scene.add(this.group);
        // the dogs at their story sizes (Bella biggest, Hercules smallest);
        // gameplay sizes come back in finish()
        this.heroScales = [[a.corgModel, 'corgi'], [a.bellaModel, 'bella'], [a.hercModel, 'hercules'], [a.allieModel, 'allie']].filter(([m]) => m)
            .map(([m, h]) => { const old = m.scale.x; m.scale.setScalar(heroModelScale(h)); return [m, old]; });
        this.corg = { x: 0, y: GROUND_Y, vx: 0, vy: 0, state: 'stand', air: false, face: 1 };
        this.bella = null;
        this.beatIdx = 0;
        this.done = false;
        a.letterbox(true);
        if (this.part === 'N') this.setupN();
        else if (this.part === 'P') this.setupP();
        else if (this.part === 'A') this.setupA();
        else if (this.part === 'B') this.setupB();
        else if (this.part === 'C') this.setupC();
        else if (this.part === 'E') this.setupE();
        else if (this.part === 'F') this.setupF();
        else if (this.part === 'K') this.setupK();
        else if (this.part === 'S') this.setupS();
        else if (this.part === 'T') this.setupT();
        else this.setupD();
    }

    // their feet go by as much as they've moved since the last frame (none: they step on the spot)
    steps(m, x, face) {
        const d = m.userData.wasX == null ? 0 : (x - m.userData.wasX) * (face > 0 ? 1 : -1);
        m.userData.wasX = x;
        m.userData.stepped = d && Math.abs(d) < 150 ? d / Math.cos(0.3) : null;
    }
    // a newsroom corgi: walks to walkTo, otherwise stands (they're moved in this.ticks)
    addDog(who, x, z, face) {
        const m = buildCorgi({ who });
        m.scale.setScalar(heroModelScale('corgi') * (who === 'chief' ? 1.12 : 1));
        this.group.add(m);
        const d = { m, x, y: GROUND_Y, z, face, walkTo: null, speed: 300, talkT: 0 };
        this.ticks.push((dt) => {
            let state = 'stand';
            if (d.walkTo != null) {
                const k = d.walkTo - d.x;
                if (Math.abs(k) > d.speed * dt) { d.x += Math.sign(k) * d.speed * dt; d.face = Math.sign(k); state = 'walk'; } else { d.x = d.walkTo; d.walkTo = null; }
            } else if (d.talkT > 0) state = 'talk';
            d.talkT -= dt;
            m.position.set(d.x, d.y, d.z);
            m.rotation.set(0, d.face > 0 ? FACE_RIGHT : Math.PI - FACE_RIGHT, 0);
            this.steps(m, d.x, d.face);
            m.userData.update(dt, state);
        });
        return d;
    }
    dogSays(d, word, style) { d.talkT = 1; this.say(word, d.x + 50, 165, style); }

    // ---------------------------------------------------------------- part N: a late night at The Weekly Galaxy
    setupN() {
        const a = this.api;
        this.length = 12.2;
        a.setTheme('day');       // (the lights are on in here; the night is outside the window)
        if (a.showCity) { a.showCity(false); this.cityHidden = true; }
        this.corg.hidden = true;
        this.captions = [
            [0.2, 'Late one night at The Weekly Galaxy, one reporter is still at his desk.'],
            [2.6, 'No mail in town for a week. Not even a paycheck.'],
            [7.9, '[SFX: RING! RING!]'],
        ];
        const room = buildNewsroom();
        room.position.y = GROUND_Y;
        this.group.add(room);
        this.ticks = [(dt) => room.userData.update(dt)];
        const kent = this.addDog('kent', -70, 20, 1), chief = this.addDog('chief', 700, 30, -1);
        const ring = () => { room.userData.ringing = true; sfx.ring(); this.say('RING!', -190, 210); };
        this.beats = [
            [0.4, () => { chief.walkTo = 150; }],
            [1.5, () => this.dogSays(chief, 'KENT!', 'grump')],
            [2.8, () => this.dogSays(chief, "Where's my PAYCHECK?!", 'grump')],
            [4.3, () => this.dogSays(kent, "Golly, Chief! The mail's late!")],
            [5.7, () => this.dogSays(chief, 'Then find out WHY!', 'grump')],
            [7.0, () => { chief.walkTo = 900; }],
            [7.9, ring],
            [8.7, () => { room.userData.ringing = false; kent.face = -1; }],
            [9.4, ring],
            [10.1, () => { room.userData.ringing = false; }],
            [10.5, () => { room.userData.up = true; sfx.click(); this.dogSays(kent, 'Hello?'); }],
            [12.1, () => a.setTheme('night')],
        ];
        a.setCameraTarget(new THREE.Vector3(20, -250, a.D * 0.5), new THREE.Vector3(20, -318, 0));
    }

    // ---------------------------------------------------------------- part P: the mailman, and the phone booth
    setupP() {
        const a = this.api;
        this.length = 18;
        a.setTheme('night');
        this.corg.hidden = true;
        this.captions = [
            [0.2, 'Down on the street, a mail carrier stands under the light.'],
            [2.7, 'A slow blink.'],
            [4.1, 'Sideways.'],
            [6.2, 'Bark Kent knows just what to do. He needs a phone booth.'],
            [9.7, '[SFX: RUSTLE! THUMP! BONK!]'],
            [11.6, 'SUPER CORG!'],
            [13.0, '...has his cape stuck in the door.'],
            [16.4, 'Ten letters go out at sunrise. Follow the mail!'],
        ];
        const BZ = -50, CZ = 105;       // the booth; and how far in front of it Super Corg keeps, clear of its door
        const lamp = buildStreetlight(); lamp.position.set(-130, GROUND_Y, -90); this.group.add(lamp);
        const booth = buildPhoneBooth(); booth.position.set(230, GROUND_Y, BZ); this.group.add(booth);
        const bx = booth.position.x, u = booth.userData;
        const man = this.addWalker(1, -50, -50, false); man.z = -40; man.state = 'stand'; man.face = -1;
        this.ticks = [];
        const kent = this.addDog('kent', -900, 40, 1);
        const panel = buildEyePanel(); panel.visible = false; this.group.add(panel);
        const P = { open: 1, want: 1, shake: 0, blinkT: null, panelT: null, yank: null, fly: [] };
        // the cape, stretched from the door to his collar
        const cape = B(this.group, PAL.cape, 1, 24, 4, 0, 0, 0); cape.visible = false;
        cape.geometry = new THREE.BoxGeometry(1, 1, 1);
        const cp = cape.geometry.attributes.position; for (let i = 0; i < cp.count; i++) if (cp.getX(i) < 0) cp.setY(i, cp.getY(i) * 0.3);
        const toss = (m, vx, vy, flat) => { m.position.set(bx - 10, GROUND_Y + 130, BZ + 70); this.group.add(m); P.fly.push({ m, vx, vy, flat, s: (Math.random() - 0.5) * 14 }); sfx.toss(); };
        this.ticks.push((dt) => {
            const t = this.t, c = this.corg;
            P.open += (P.want - P.open) * Math.min(1, dt * 16);
            u.swing(P.open);
            booth.position.x = bx + (P.shake ? Math.sin(t * 47) * 5 : 0);
            booth.rotation.z = P.shake ? Math.sin(t * 39) * 0.035 : 0;
            u.glow.material.opacity = P.shake ? 0.35 + Math.sin(t * 30) * 0.2 : Math.max(0, u.glow.material.opacity - dt * 2);
            if (P.panelT != null) {
                P.panelT += dt;
                const s = Math.min(1, P.panelT * 6);
                panel.visible = true;
                panel.scale.setScalar(340 * s);
            }
            if (P.blinkT != null) {
                P.blinkT += dt;
                const k = P.blinkT / 0.9;
                panel.userData.blink(k >= 1 ? 0 : Math.max(0.03, Math.pow(Math.sin(k * Math.PI), 0.7)));
                if (k >= 1) P.blinkT = null;
            }
            // off he goes, past the front of the booth (and its open door)
            if (man.state === 'walk') man.z = Math.min(150, man.z + 260 * dt);
            // out through the doorway first, then off to the side
            if (P.out) c.z = Math.min(CZ, c.z + 700 * dt);
            for (const f of P.fly) {
                if (f.done) continue;
                f.vy -= 1100 * dt; f.m.position.x += f.vx * dt; f.m.position.y += f.vy * dt; f.m.position.z += 40 * dt; f.m.rotation.z += f.s * dt;
                if (f.m.position.y < GROUND_Y + 10) {
                    // lands the right way up, on the road and not in it
                    f.done = true; f.m.rotation.z = f.flat ? Math.PI / 2 : 0; f.m.position.y = 0; f.m.updateMatrixWorld(true);
                    f.m.position.y = GROUND_Y + 1 - new THREE.Box3().setFromObject(f.m).min.y;
                }
            }
            if (P.yank != null) {
                // strains to the right, and gets pulled back, three times
                P.yank += dt;
                const q = (P.yank % 0.75) / 0.75, out = q < 0.6 ? Math.sin(q / 0.6 * Math.PI / 2) : Math.max(0, 1 - (q - 0.6) / 0.25);
                c.x = P.homeX + out * 70; c.y = GROUND_Y + out * 34; c.state = q < 0.6 ? 'jump' : 'stand'; c.face = 1;
                if (q < 0.6) P.tug = false; else if (!P.tug) { P.tug = true; sfx.thwack(); }
            }
            cape.visible = !!P.caught;
            a.corgModel.userData.cape.visible = !P.caught;      // it's the one cape, not two
            if (P.caught) {
                const x0 = booth.position.x + u.edge.x, y0 = GROUND_Y + u.edge.y, x1 = c.x + 10, y1 = c.y + 36, z0 = BZ + u.edge.z, z1 = c.z + 4;
                cape.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
                cape.scale.x = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
                cape.rotation.set(0, -Math.atan2(z1 - z0, x1 - x0), Math.atan2(y1 - y0, Math.hypot(x1 - x0, z1 - z0)), 'YXZ');
            }
        });
        const c = this.corg;
        this.beats = [
            [2.3, () => { panel.position.set(-10, -262, 160); P.panelT = 0; sfx.pop(); }],
            [3.4, () => { P.blinkT = 0; sfx.pop(); }],
            [5.5, () => { P.panelT = null; panel.visible = false; man.tx = 1700; man.state = 'walk'; a.setCameraTarget(new THREE.Vector3(230, -230, a.D * 0.52), new THREE.Vector3(230, -318, 0)); }],
            [5.9, () => { kent.speed = 520; kent.walkTo = bx - 190; }],
            [7.6, () => { this.dogSays(kent, 'This looks like a job for...'); }],
            [9.0, () => { kent.walkTo = bx - 8; kent.speed = 620; sfx.dash(); }],
            [9.35, () => { kent.m.visible = false; P.want = 0; sfx.thwack(); }],
            [9.7, () => { P.shake = 1; toss(buildGlasses(), -190, 420); }],
            [10.2, () => { toss(buildTie(), 210, 480, true); sfx.rip(); }],
            [10.6, () => { this.say('Ow!', bx - 30, 270); }],
            [10.9, () => { toss(buildJacket(), -260, 380); }],
            [11.5, () => {
                P.shake = 0; P.want = 1; P.open = 1;
                a.setCameraTarget(new THREE.Vector3(260, -285, a.D * 0.54), new THREE.Vector3(260, -368, 0));
                a.flashScreen(); a.shake(8); sfx.fanfare();
                a.spawnParticles(bx, GROUND_Y + 90, BZ + 80, [0xF7E3A9, 0xFFFFFF, 0xD9505A], 24, 8);
                c.hidden = false; c.x = bx - 20; c.y = GROUND_Y + 10; c.z = BZ + 100; P.out = true; this.corgJump(null, bx + 150);
            }],
            [12.0, () => { P.want = 0; sfx.thwack(); }],
            [12.35, () => { P.caught = true; }],
            [12.9, () => { P.homeX = c.x; P.yank = 0; c.air = false; c.biteT = 0; }],
            [13.5, () => this.say('Bork?', bx + 220, 200)],
            [15.1, () => { P.yank = null; P.want = 1; P.caught = false; c.y = GROUND_Y; this.corgJump(null, bx + 250); sfx.rip(); a.shake(5); }],
            [16.0, () => this.say('Bork!', bx + 270, 190)],
            [16.5, () => {
                c.flight = { t: 0, dur: 2.6, p0: new THREE.Vector3(c.x, GROUND_Y, CZ), p1: new THREE.Vector3(c.x + 260, GROUND_Y + 60, CZ), p2: new THREE.Vector3(c.x + 1100, GROUND_Y + 1100, -300) };
                sfx.jump(); sfx.dash();
            }],
        ];
        a.setCameraTarget(new THREE.Vector3(-10, -240, a.D * 0.46), new THREE.Vector3(-10, -308, 0));
    }

    // ---------------------------------------------------------------- part A
    setupA() {
        const a = this.api;
        this.length = 8.2;
        this.captions = [
            [0.2, '[SFX: BZZZZT! CRACKLE!] The transmission cuts to heavy static...'],
            [1.6, 'Shadows stretch across the street as the local mail carriers close in.'],
            [4.1, 'They rip off their disguises. Underneath: scaly, hissing reptilians!'],
            [6.0, 'Super Corg springs into action!'],
        ];
        this.beats = [
            [0.0, () => { sfx.static(); a.staticBurst(900); }],
            [0.35, () => a.setTheme('night')],
            [1.0, () => {
                this.addWalker(1, -800, -320, false);
                this.addWalker(2, -980, -490, false);
                this.addWalker(0, 820, 340, false);
                this.addWalker(4, 1000, 510, false);
            }],
            [3.4, () => this.actors.forEach(x => { x.state = 'shake'; })],
            [4.1, () => { sfx.rip(); setTimeout(() => sfx.hiss(), 150); this.actors.forEach(x => this.reveal(x)); a.shake(10); }],
            [5.0, () => this.actors.forEach(x => { x.state = 'stalk'; x.tx = x.x * 0.6; })],
            [6.0, () => this.corgJump(this.actors[0])],
        ];
        a.setCameraTarget(new THREE.Vector3(0, -170, a.D * 0.6), new THREE.Vector3(0, -270, 0));
    }

    // ---------------------------------------------------------------- part B
    setupB() {
        const a = this.api;
        this.length = 9.6;
        this.captions = [
            [0.3, 'Super Corg fights on, dodging razor-sharp claws and biting back...'],
            [2.0, '...but the reptilian numbers quickly overwhelm the perimeter.'],
            [3.8, '[SFX: THWACK! THWACK!] Neon-green tennis balls rain down from above!'],
            [6.8, 'A brilliant flash, and the reptilians are gone in a puff of smoke.'],
        ];
        this.beats = [
            [0.0, () => {
                this.addWalker(3, -640, -260, true, 0);
                this.addWalker(1, 620, 240, true, 1);
                this.addWalker(2, -830, -470, true, 2);
                this.addWalker(4, 810, 470, true, 3);
                this.addWalker(0, -1040, -640, true, 4);
                this.addWalker(1, 1020, 640, true, 0);
                sfx.hiss();
            }],
            [0.8, () => this.corgJump(null, -120)],
            [2.4, () => { // two of them climb onto the others - creepy tower
                this.stackOn(this.actors[2], this.actors[0]);
                this.stackOn(this.actors[3], this.actors[1]);
            }],
            [3.8, () => { this.barrage = { start: 3.8, next: 0, count: 0 }; }],
            [6.6, () => this.actors.forEach(x => { if (x.alive) this.vaporize(x); })],
            [7.0, () => { this.corg.state = 'stand'; }],
        ];
        a.setCameraTarget(new THREE.Vector3(0, -170, a.D * 0.62), new THREE.Vector3(0, -260, 0));
    }

    // ---------------------------------------------------------------- part C: rescuing Barky Bella
    setupC() {
        const a = this.api;
        this.length = 19;
        this.captions = [
            [0.2, 'Behind the last mail truck, Super Corg spots a cage stamped RETURN TO SENDER...'],
            [2.6, '...and two hissing reptilians standing guard.'],
            [4.4, 'CHOMP! One guard down...'],
            [6.4, '...and one sent flying into the truck!'],
            [8.2, 'Super Corg bites straight through the padlock.'],
            [9.8, 'Out bounces a black lab with serious attitude.'],
            [13.0, 'One guard is still up. Not for long.'],
            [15.2, 'Barky Bella has joined the resistance!'],
        ];
        const truck = buildMailTruck(true);
        truck.position.set(490, GROUND_Y, -170);
        truck.scale.setScalar(1.1);
        this.group.add(truck);
        this.truck = truck;
        // the same gold birdcage she sits in on the overworld map: bars on a round
        // base, a ring at the top and two hoops over it, padlock on the front
        const cage = G(this.group, 140, GROUND_Y, 20);
        cage.scale.setScalar(1.1); // roomy enough for big Bella to pace in, short enough to stay in frame
        const BAR = 0xD9A85A, BASE = 0x8D4645;
        Cy(cage, BASE, 118, 124, 18, 0, 9, 0, 24);
        Tor(cage, BAR, 108, 4, 0, 95, 0).rotation.x = Math.PI / 2;
        const bars = [];
        for (let i = 0; i < 14; i++) {
            const t = i / 14 * Math.PI * 2;
            const bar = Cy(cage, BAR, 3.5, 3.5, 160, Math.cos(t) * 108, 98, Math.sin(t) * 108, 6);
            if (Math.sin(t) > 0.05) bars.push(bar); // the front half bursts open
        }
        // the top ring and hoops fly off in one piece
        const lid = G(cage, 0, 175, 0);
        Tor(lid, BAR, 108, 5, 0, 0, 0).rotation.x = Math.PI / 2;
        for (const t of [0, Math.PI / 2]) { const hp = Tor(lid, BAR, 108, 4, 0, 0, 0, Math.PI); hp.rotation.y = t; }
        bars.push(lid);
        const lock = G(cage, 0, 92, 112);
        B(lock, 0xE0B25E, 30, 26, 10, 0, 0, 0);
        Tor(lock, 0xC99A3A, 10, 3, 0, 15, 0, Math.PI);
        addOutlines(cage);
        cage.add(this.makeSign('RETURN TO SENDER', 0, 42, 126));
        this.crate = { g: cage, bars, lock };
        this.corg.x = -760;
        const bm = this.api.bellaModel;
        bm.visible = true;
        this.bella = { x: 140, y: GROUND_Y + 20, vx: 0, vy: 0, air: false, state: 'walk', flip: 0, caged: true };
        this.shots = [];
        let g1, g2;
        this.beats = [
            [0.3, () => { this.corg.walkTo = -430; }],
            [1.0, () => this.say('Help!', 150, 200, null, 190)],
            [2.4, () => {
                g1 = this.addWalker(1, -1100, -170, true, 0);
                g2 = this.addWalker(4, 900, 360, true, 2);
                g1.x = -60; g1.tx = -170; g2.x = 520; g2.z = 10; g1.z = 10;
                sfx.hiss();
            }],
            [3.0, () => this.say('Bork?!', 150, 200, null, 190)],
            [4.0, () => this.corgJump(g1)],
            [4.95, () => { if (g1 && g1.alive) { this.vaporize(g1); this.api.shake(5); } }],
            [5.4, () => { g2.tx = 340; g2.state = 'stalk'; }],
            [5.8, () => { g2.knock = 360; this.corg.zTo = 165; this.corgJump(g2); }],      // (round the front of the cage, not through it)
            [7.4, () => this.corgJump(null, -20)],
            [8.5, () => this.corgJump(null, 20)],
            [9.0, () => { sfx.bite(); this.breakCrate(); a.shake(8); this.bella.caged = false; }],
            [9.9, () => this.bellaHop(-150, 1)],
            [10.8, () => this.bellaHop(-260, 2)],
            [11.8, () => this.say('Yaaas!', -250, 150)],
            [13.0, () => { if (g2 && g2.alive) { g2.tx = g2.x - 80; g2.state = 'stalk'; } }],
            [13.8, () => this.shout('Bye!', g2)],
            [15.6, () => this.say('Slay!', -230, 170)],
            [16.2, () => { this.truckLeaves = true; }],
            [17.2, () => this.say('Bork!', -280, 160)],
        ];
        a.setCameraTarget(new THREE.Vector3(-20, -150, a.D * 0.68), new THREE.Vector3(-20, -260, 0));
    }

    // ---------------------------------------------------------------- part E: the haunted portrait
    // Midnight. Hercules follows a blue glow to Olde Willow Antiques, and Lady
    // Allie steps out of her painting.
    setupE() {
        const a = this.api;
        this.length = 14.5;
        a.setTheme('night');
        this.captions = [
            [0.3, 'Midnight on the old street. The lizards have gone quiet... too quiet.'],
            [3.2, 'Hercules follows a strange blue glow to the window of Olde Willow Antiques.'],
            [6.2, 'The old portrait in the window... blinks.'],
            [8.6, 'And out steps Lady Alison Fair Paw.'],
        ];
        const SHOP_X = 200;
        if (a.stageLandmark) a.stageLandmark('antiques', SHOP_X);
        const win = { x: SHOP_X - 34, y: GROUND_Y + 10 + 80, z: -490 };
        this.corg.hidden = true;
        this.herc = { x: -760, y: GROUND_Y, vx: 0, vy: 0, air: false, state: 'walk', face: 1, hidden: false, walkTo: 20 };
        a.hercModel.visible = true;
        const al = this.allie = { x: win.x, y: win.y - 40, z: win.z + 20, face: 1, state: 'ghost', hidden: true };
        this.beats = [
            [3.6, () => this.say('Hmph?', -10, 170, 'grump')],
            [4.4, () => { this.herc.face = 1; }],
            [5.4, () => sfx.ghost()],
            [6.6, () => { a.spawnParticles(win.x, win.y, win.z + 30, [0xCFEFFF, 0x9FD8FF, 0xFFFFFF], 26, 6); sfx.ghost(); }],
            [7.4, () => {
                al.hidden = false;
                setGhostLook(a.allieModel, true);
                al.path = { from: { x: win.x, y: win.y - 40, z: win.z + 20 }, to: { x: 250, y: GROUND_Y, z: 30 }, t: 0, dur: 2.2 };
            }],
            [8.4, () => { const h = this.herc; h.air = true; h.vx = -240; h.vy = 760; this.say('GAH!', -40, 190, 'grump'); sfx.jump(); }],
            [9.8, () => { setGhostLook(a.allieModel, false); al.state = 'stand'; al.face = -1; sfx.unghost(); a.spawnParticles(250, GROUND_Y + 60, 40, [0xCFEFFF, 0x9FD8FF], 14, 4); }],
            [10.3, () => this.say('Oh! Hello, dear!', 250, 200, 'allie')],
            [11.6, () => this.say("You're... a GHOST?!", -80, 150, 'grump')],
            [12.9, () => this.say('Only a little!', 250, 200, 'allie')],
        ];
        a.setCameraTarget(new THREE.Vector3(60, -200, a.D * 0.6), new THREE.Vector3(80, -300, -160));
    }

    // ---------------------------------------------------------------- part F: Corgi Lane in trouble
    setupF() {
        const a = this.api;
        this.length = 13;
        a.setTheme('day');
        this.captions = [
            [0.2, 'High atop The Weekly Galaxy, drones have star reporter Corgi Lane cornered.'],
            [3.6, 'Down on the street, one ear goes up.'],
            [6.2, 'Super Corg takes to the sky!'],
            [10.0, 'This is a job for Super Corg. The rest of the team has a bridge to cross.'],
        ];
        const BX = 330;
        const tower = buildWeeklyGalaxy();
        const holder = a.stageBuilt ? a.stageBuilt(tower, BX, 640) : null;
        if (!holder) { tower.position.set(BX, GROUND_Y, -500); this.group.add(tower); }
        const BZ = holder ? holder.position.z : -500;
        // Corgi Lane up on the crown, pacing. (Up there they're both the size they are in level
        // 12, next to the tower, so there's room on it for two.)
        const UP = 0.53, SPOT = 37;
        const lane = buildCorgi({ lane: true });
        lane.scale.setScalar(heroModelScale('corgi') * UP);
        this.group.add(lane);
        this.lane = { m: lane, x: BX, y: GROUND_Y + 10 + 860, z: BZ - 58, face: -1, spot: 0 };
        // the swarm, circling her
        this.swarm = [];
        ['a', 'b', 'f', 'g', 'c'].forEach((v, i) => {
            const d = buildDrone(v, { w: 110 });
            this.group.add(d);
            this.swarm.push({ m: d, ang: i * Math.PI * 2 / 5, r: 260, y: GROUND_Y + 1000 + (i % 2) * 60, alive: true });
        });
        this.swarmC = { x: BX, z: BZ - 60 };
        // the team on the street
        this.corg.x = -150;
        this.corg.face = 1;
        a.bellaModel.visible = true;
        this.bella = { x: -380, y: GROUND_Y, vx: 0, vy: 0, air: false, state: 'stand', flip: 0, caged: false };
        a.hercModel.visible = true;
        this.herc = { x: -540, y: GROUND_Y, vx: 0, vy: 0, air: false, state: 'stand', face: 1, hidden: false };
        a.allieModel.visible = true;
        this.allie = { x: -700, y: GROUND_Y, z: 30, face: 1, state: 'stand', hidden: false };
        const top = new THREE.Vector3(BX, GROUND_Y + 1000, BZ);
        this.beats = [
            [0.6, () => this.say('HELP!', BX - 40, 1010, null, BZ + 40)],
            [2.0, () => this.say('Shoo! SHOO!', BX - 40, 1010, null, BZ + 40)],
            [3.4, () => a.setCameraTarget(new THREE.Vector3(-300, -170, a.D * 0.62), new THREE.Vector3(-300, -270, 0))],
            [4.0, () => { this.corg.face = 1; this.say('Bork?', -150, 180); }],
            [4.9, () => this.say('Go get her, hero!', -380, 210)],
            [5.7, () => this.say('Hmph. Show-off.', -540, 150, 'grump')],
            [6.2, () => {
                const c = this.corg;
                c.flight = { t: 0, dur: 3.2, p0: new THREE.Vector3(c.x, GROUND_Y, 30), p1: new THREE.Vector3(c.x + 80, GROUND_Y + 760, -100), p2: new THREE.Vector3(BX - SPOT, this.lane.y, this.lane.z), size: UP };
                this.lane.spot = SPOT;      // she makes room
                sfx.jump(); sfx.dash();
                this.followCorg = true;
            }],
            [9.4, () => {
                this.followCorg = false;
                a.setCameraTarget(new THREE.Vector3(BX - 140, top.y + 40, top.z + 1150), new THREE.Vector3(BX, top.y + 20, top.z));
                sfx.bite(); a.shake(8);
                for (const d of this.swarm) d.flee = true;
                this.lane.face = -1;
            }],
            [10.2, () => this.say('My hero!', BX + 40, 1010, null, BZ + 40)],
            [11.4, () => this.say('Bork!', BX - 150, 990, null, BZ + 40)],
        ];
        a.setCameraTarget(new THREE.Vector3(BX - 140, top.y + 30, top.z + 1250), new THREE.Vector3(BX, top.y + 20, top.z));
    }

    // ---------------------------------------------------------------- part K: back together at the desert
    setupK() {
        const a = this.api;
        this.length = 14.5;
        a.setTheme('day');
        if (a.showCity) { a.showCity(false); this.cityHidden = true; }
        this.captions = [
            [0.2, 'Across the river, the team waits where the road runs into the desert.'],
            [3.4, "A speck over the river... a blue cape... it's Super Corg!"],
            [8.4, 'The whole pack, back together.'],
            [11.2, 'Next stop: the desert.'],
        ];
        const g = this.group;
        // the last spans of the bridge, over the river
        for (const [x, seed] of [[-2000, 4], [-1200, 3], [-400, 5]]) { const s = buildBridgeSpan({ seed }); s.position.x = x; g.add(s); }
        const water = new THREE.Mesh(new THREE.PlaneGeometry(9000, 12000), noOutline(toon(0x6FA9B5)));
        water.rotation.x = -Math.PI / 2; water.position.set(-4500, BRIDGE.water, -5000);
        g.add(water);
        // the far bank: the bridge abutment, then sand and a stone road heading east
        B(g, 0xB89878, 120, 600, 620, 40, GROUND_Y - 300, 30);
        const sand = new THREE.Mesh(new THREE.PlaneGeometry(14000, 12000), noOutline(toon(0xE8C98A)));
        sand.rotation.x = -Math.PI / 2; sand.position.set(7060, GROUND_Y - 2, -5400);
        g.add(sand);
        const road = new THREE.Mesh(new THREE.PlaneGeometry(14000, 560), noOutline(toon(0xD6B07A)));
        road.rotation.x = -Math.PI / 2; road.position.set(7060, GROUND_Y + 1, 30);
        g.add(road);
        B(g, 0xC79A62, 14000, 12, 14, 7060, GROUND_Y + 5, -255);
        const place = (m, x, z, ry) => { m.position.set(x, GROUND_Y, z); if (ry) m.rotation.y = ry; g.add(m); return m; };
        place(buildGiza(), 2600, -6200);
        place(buildPyramid(1100, { gold: true }), 5200, -5600);
        place(buildDune(2400, 260), 900, -4200); place(buildDune(1800, 220), 3900, -3800);
        place(buildSphinx(), 1900, -1900);
        place(buildTempleRuin(), 3300, -1500);
        place(buildObelisk(520), 760, -560);
        place(buildPalm(320, 25), 330, -440); place(buildPalm(290, -35), 1180, -520); place(buildPalm(340, 20), 2300, -480);
        // the team waits on the road, looking back across the bridge
        a.bellaModel.visible = true;
        this.bella = { x: 430, y: GROUND_Y, vx: 0, vy: 0, air: false, state: 'stand', flip: 0, caged: false, faceLeft: true };
        a.hercModel.visible = true;
        this.herc = { x: 600, y: GROUND_Y, vx: 0, vy: 0, air: false, state: 'stand', face: -1, hidden: false };
        a.allieModel.visible = true;
        this.allie = { x: 870, y: GROUND_Y, z: 20, face: -1, state: 'stand', hidden: false };
        const ferret = buildFerret();
        ferret.scale.setScalar(0.7);
        g.add(ferret);
        this.squig = { m: ferret, x: 735, run: false };
        // Super Corg starts out of sight, up over the river
        this.corg.x = -2600; this.corg.y = GROUND_Y + 900; this.corg.hidden = true;
        const walkOff = () => {
            // (all at one pace, so nobody runs through anybody)
            this.pace = 330;
            this.corg.walkTo = 2600; this.bella.walking = true; this.bella.walkTo = 2770; this.bella.faceLeft = false;
            this.herc.walkTo = 2940; this.allie.walk = 3210; this.allie.face = 1; this.squig.run = true;
        };
        this.beats = [
            [0.6, () => this.say('Any sign of him?', 430, 230)],
            [1.9, () => this.say('Hmph.', 600, 160, 'grump')],
            [3.2, () => a.setCameraTarget(new THREE.Vector3(-600, -40, a.D * 0.95), new THREE.Vector3(-900, -60, 0))],
            [3.6, () => {
                const c = this.corg;
                c.hidden = false;
                c.flight = { t: 0, dur: 3.6, p0: new THREE.Vector3(-2600, GROUND_Y + 900, -300), p1: new THREE.Vector3(-900, GROUND_Y + 700, -60), p2: new THREE.Vector3(260, GROUND_Y, 30) };
                sfx.dash();
            }],
            [4.6, () => a.setCameraTarget(new THREE.Vector3(-150, -120, a.D * 0.85), new THREE.Vector3(-200, -220, 0))],
            [7.2, () => {
                a.setCameraTarget(new THREE.Vector3(420, -170, a.D * 0.62), new THREE.Vector3(470, -270, 0));
                a.shake(5); sfx.jump();
                a.spawnParticles(260, GROUND_Y + 10, 30, [0xE8C98A, 0xD6B07A, 0xFFFFFF], 16, 5);
            }],
            [7.6, () => { this.say('Yaaas! He\'s back!', 430, 230); const b = this.bella; b.air = true; b.vy = 900; b.vx = -1; b.flip = 0.5; }],
            [8.5, () => this.say('Welcome back, darling.', 870, 230, 'allie')],
            [9.3, () => this.say("Don't get mushy.", 600, 160, 'grump')],
            [10.0, () => { this.corg.face = 1; this.say('Bork!', 260, 190); }],
            [10.9, walkOff],
            [11.2, () => a.setCameraTarget(new THREE.Vector3(1250, -120, a.D * 1.05), new THREE.Vector3(1650, -170, -1300))],
        ];
        this.ticks = [(dt) => {
            const al = this.allie;
            if (al.walk != null) { const d = al.walk - al.x; if (Math.abs(d) > 4) { al.x += Math.sign(d) * this.pace * dt; al.state = 'walk'; } else { al.walk = null; al.state = 'stand'; } }
            const s = this.squig;
            if (s.run) s.x += this.pace * dt;
            s.m.position.set(s.x, GROUND_Y, 70);
            s.m.rotation.y = s.run ? 0 : Math.PI;
            s.m.userData.update(dt, s.run ? 'run' : 'idle');
        }];
        a.setCameraTarget(new THREE.Vector3(380, -150, a.D * 0.8), new THREE.Vector3(380, -250, 0));
    }

    // sand as far as you can see, and a stone road through it
    desertFloor() {
        const g = this.group, flat = (color, w, d, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), noOutline(toon(color))); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); g.add(m); };
        flat(0xE8C98A, 16000, 12000, 0, GROUND_Y - 2, -5400);
        flat(0xD6B07A, 16000, 560, 0, GROUND_Y + 1, 30);
        B(g, 0xC79A62, 16000, 12, 14, 0, GROUND_Y + 5, -255);
        return (m, x, z, ry) => { m.position.set(x, GROUND_Y, z); if (ry) m.rotation.y = ry; g.add(m); return m; };
    }
    // all four dogs and Squiggly, standing at these places (x) and looking one way
    pack(at, face) {
        const a = this.api;
        a.bellaModel.visible = a.hercModel.visible = a.allieModel.visible = true;
        Object.assign(this.corg, { x: at.corg, face });
        this.bella = { x: at.bella, y: GROUND_Y, vx: 0, vy: 0, air: false, state: 'stand', flip: 0, caged: false, faceLeft: face < 0 };
        this.herc = { x: at.herc, y: GROUND_Y, vx: 0, vy: 0, air: false, state: 'stand', face, hidden: false };
        this.allie = { x: at.allie, y: GROUND_Y, z: 0, face, state: 'stand', hidden: false };
        const m = buildFerret(), s = this.squig = { m, x: at.squig, z: 90, face, to: null };
        m.scale.setScalar(0.7); this.group.add(m);
        this.ticks.push((dt) => {
            const al = this.allie, d = s.to == null ? 0 : s.to - s.x, run = Math.abs(d) > 5;
            if (al.walk != null) { const k = al.walk - al.x; if (Math.abs(k) > 4) { al.x += Math.sign(k) * 300 * dt; al.state = 'walk'; } else { al.walk = null; al.state = 'stand'; } }
            if (run) { s.x += Math.sign(d) * Math.min(Math.abs(d), 420 * dt); s.face = Math.sign(d); }
            m.position.set(s.x, GROUND_Y, s.z); m.rotation.y = s.face > 0 ? 0 : Math.PI;
            m.userData.update(dt, run ? 'run' : 'idle');
        });
    }
    packFaces(face) { this.corg.face = face; this.bella.faceLeft = face < 0; this.herc.face = face; this.allie.face = face; this.squig.face = face; }

    // ---------------------------------------------------------------- part S: the last tomb opens, and he wakes up
    setupS() {
        const a = this.api, g = this.group, DOOR = 470;
        this.length = 18;
        a.setTheme('night');
        if (a.showCity) { a.showCity(false); this.cityHidden = true; }
        this.captions = [
            [0.2, 'The last tomb. Nobody has opened it in five thousand years.'],
            [2.8, '[SFX: SCRAAAAAPE!]'],
            [5.6, 'Nobody ever sent a ferret.'],
            [9.6, 'Behind them, the sand begins to move.'],
            [13.6, 'Something under the road is awake.'],
        ];
        this.ticks = [];
        const place = this.desertFloor();
        const gate = buildMonument('pylon', 1.15);
        place(gate || buildTempleRuin(), DOOR, -300);
        // the tomb behind it: a great block of a building, with the doorway let into the front
        B(g, 0xCFA56C, 1300, 420, 500, DOOR + 60, GROUND_Y + 210, -640); B(g, 0xE8B84A, 1340, 26, 540, DOOR + 60, GROUND_Y + 428, -640); B(g, 0x2F5DA8, 1304, 14, 504, DOOR + 60, GROUND_Y + 396, -640);
        B(g, 0xCFA56C, 300, 170, 20, DOOR, GROUND_Y + 360, -366);
        place(buildPyramid(900), -1500, -4600); place(buildPyramid(1300, { gold: true }), 1500, -6200);
        place(buildDune(2200, 240), -300, -3600);
        place(buildObelisk(460), -420, -520); place(buildPalm(300, 25), -900, -460); place(buildPalm(330, -20), 1150, -430);
        const fires = [DOOR - 330, DOOR + 330].map(x => place(buildBrazier(), x, -170));
        // the doorway: the dark, and the slab in front of it
        const dark = new THREE.Mesh(new THREE.PlaneGeometry(200, 270), noOutline(new THREE.MeshBasicMaterial({ color: 0x120C14 })));
        dark.position.set(DOOR, GROUND_Y + 135, -388); g.add(dark);
        const slab = G(g, DOOR, GROUND_Y, -379);
        B(slab, 0xC79A62, 210, 280, 16, 0, 140, 0); B(slab, 0xE8B84A, 210, 14, 20, 0, 225, 0); B(slab, 0x2F5DA8, 210, 10, 20, 0, 60, 0); Cy(slab, 0xE8B84A, 38, 38, 20, 0, 145, 4, 20).rotation.x = Math.PI / 2;
        this.pack({ corg: 60, bella: -90, herc: -230, allie: -370, squig: DOOR }, 1);
        this.squig.z = -330; this.squig.m.visible = false;
        const him = buildSobek(); him.visible = false; him.rotation.y = -0.45; g.add(him);
        const S = { open: 0, opening: false, wet: false, up: 0, want: 0, x: -1250 };
        this.ticks.push((dt) => {
            const t = this.t, c = this.corg;
            for (const f of fires) f.userData.flicker(t);
            if (S.opening && S.open < 1) {
                S.open = Math.min(1, S.open + dt / 2.6);
                slab.position.set(DOOR + Math.sin(t * 60) * 2, GROUND_Y + 262 * S.open, -379);
                slab.scale.y = Math.min(1, (432 - 262 * S.open) / 280);      // (up behind the stone over the door)
                if (Math.random() < 0.5) a.spawnParticles(DOOR + (Math.random() - 0.5) * 220, GROUND_Y + 8, -330, [0xE8C98A, 0xC79A62], 1, 3);
            }
            const q = this.squig;
            if (S.wet) { q.z = Math.min(90, q.z + 300 * dt); if (Math.random() < 0.35) a.spawnParticles(q.x, GROUND_Y + 40, q.z, [0x7CC8C4, 0xE9FBF6], 1, 2); }
            // his crown and his eyes, along the road
            S.up += (S.want - S.up) * Math.min(1, dt * 2.2);
            him.visible = S.up > 0.02;
            if (him.visible) {
                if (S.want) S.x += Math.max(0, -640 - S.x) * dt * 0.75;
                him.position.set(S.x, GROUND_Y - 620 + S.up * 262, 40);
                him.userData.update(dt, 'idle', 0.5);
                if (S.want && S.x < -680 && Math.random() < 0.7) a.spawnParticles(S.x - 40, GROUND_Y + 6, 60, [0xE8D3A8, 0xCFA56C], 1, 3);
            }
        });
        this.beats = [
            [1.2, () => this.say('Any time now, Squiggly!', -90, 230)],
            [2.8, () => { S.opening = true; sfx.rumble(); a.shake(7); }],
            [4.2, () => { sfx.rumble(); a.shake(6); }],
            [5.5, () => { this.squig.m.visible = true; S.wet = true; this.squig.to = 230; sfx.squiggly('happy'); }],
            [6.5, () => { this.say("That's my BESTIE!", -90, 230); const b = this.bella; b.air = true; b.vy = 850; b.vx = 1; b.flip = 0.5; }],
            [8.0, () => this.say("Why's he WET?", -230, 160, 'grump')],
            [9.5, () => { sfx.rumble(); a.shake(9); }],
            [10.2, () => { this.packFaces(-1); S.want = 1; a.setCameraTarget(new THREE.Vector3(-420, -190, a.D * 0.72), new THREE.Vector3(-440, -280, 0)); }],
            [13.4, () => { sfx.bossWarn(); }],
            [15.0, () => { S.want = 0; sfx.rumble(); }],
            [16.0, () => this.say('Was that a hat?', -370, 230, 'allie')],
        ];
        a.setCameraTarget(new THREE.Vector3(170, -170, a.D * 0.78), new THREE.Vector3(170, -250, 0));
    }

    // ---------------------------------------------------------------- part T: what was in the tomb
    setupT() {
        const a = this.api, g = this.group, HOLE = 330;
        this.length = 18.5;
        a.setTheme('night');
        if (a.showCity) { a.showCity(false); this.cityHidden = true; }
        this.captions = [
            [0.2, 'Inside the tomb there is no gold. No mummy, either.'],
            [3.2, 'Just a hole in the floor, and every letter that ever went missing.'],
            [8.4, 'They listen for the bottom.'],
            [12.6, 'They are still listening.'],
            [15.6, 'Far, far below, something glows.'],
        ];
        this.ticks = [];
        // a room of stone: a floor, a back wall, columns and fires
        const slab = (w, h, d, c, x, y, z) => B(g, c, w, h, d, x, y, z);
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(5200, 1500), noOutline(toon(0x8A6B52))); floor.rotation.x = -Math.PI / 2; floor.position.set(0, GROUND_Y, 100); g.add(floor);
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(5200, 2400), noOutline(toon(0x6A4F45))); wall.position.set(0, GROUND_Y + 1200, -600); g.add(wall);
        for (let i = 0; i < 7; i++) slab(5200, 5, 6, 0x543C38, 0, GROUND_Y + 130 + i * 130, -598);
        slab(5200, 60, 30, 0xE8B84A, 0, GROUND_Y + 660, -590); slab(5200, 26, 34, 0x2F5DA8, 0, GROUND_Y + 610, -590);
        for (const x of [-900, -480, 850, 1270]) { const c = buildColumn(760); c.position.set(x, GROUND_Y, -440); g.add(c); }
        const fires = [-690, 1060].map(x => { const f = buildBrazier(); f.position.set(x, GROUND_Y, -330); g.add(f); return f; });
        // the hole, a ring of stones round it, and the light from under it
        const disc = (r, c, y, o) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), noOutline(new THREE.MeshBasicMaterial({ color: c, transparent: o != null, opacity: o != null ? o : 1, depthWrite: o == null }))); m.rotation.x = -Math.PI / 2; m.scale.y = 0.62; m.position.set(HOLE, GROUND_Y + y, 0); g.add(m); return m; };
        disc(235, 0x140C18, 3); const glow = disc(228, 0xFFFFFF, 5, 0);
        const pic = document.createElement('canvas'), px = pic.getContext('2d'); pic.width = pic.height = 128;
        const fade = px.createRadialGradient(64, 64, 2, 64, 64, 60);
        fade.addColorStop(0, '#D8FBFF'); fade.addColorStop(0.18, '#6FE0F0'); fade.addColorStop(0.5, 'rgba(122,92,220,0.6)'); fade.addColorStop(1, 'rgba(40,20,70,0)');
        px.fillStyle = fade; px.fillRect(0, 0, 128, 128);
        glow.material.map = new THREE.CanvasTexture(pic);
        const ringAt = (u) => [Math.cos(u) * 258, Math.sin(u) * 162], RING = 600, STONES = 20;       // (an oval: the stones are spaced along its edge)
        let round = 0; const along = [0];
        for (let i = 1; i <= RING; i++) { const [x0, z0] = ringAt((i - 1) / RING * Math.PI * 2), [x1, z1] = ringAt(i / RING * Math.PI * 2); round += Math.hypot(x1 - x0, z1 - z0); along.push(round); }
        for (let i = 0; i < STONES; i++) {
            const u = along.findIndex(l => l >= i / STONES * round) / RING * Math.PI * 2, [x, z] = ringAt(u);
            const b = slab(round / STONES + 2, 24 + (i * 7) % 12, 44, i % 2 ? 0xB89878 : 0xC9A884, HOLE + x, GROUND_Y + 12, z);
            b.rotation.y = Math.atan2(-Math.cos(u) * 162, -Math.sin(u) * 258);
        }
        // the mail, pouring out of a chute in the wall, over and down
        slab(230, 40, 240, 0x543C38, HOLE, GROUND_Y + 520, -500); slab(170, 120, 40, 0x140C18, HOLE, GROUND_Y + 600, -585);
        const mail = Array.from({ length: 26 }, (_, i) => { const m = buildMail(); m.scale.setScalar(0.8); g.add(m); return { m, t: i / 26, x: (Math.random() - 0.5) * 120, s: Math.random() * 6 }; });
        this.pack({ corg: -900, bella: -1060, herc: -1200, allie: -1340, squig: -780 }, 1);
        const S = { glow: 0 };
        this.ticks.push((dt) => {
            for (const f of fires) f.userData.flicker(this.t);
            glow.material.opacity += (S.glow * (0.8 + 0.2 * Math.sin(this.t * 3)) - glow.material.opacity) * Math.min(1, dt * 2);
            for (const l of mail) {
                l.t = (l.t + dt / 2.4) % 1;
                const k = l.t, z = -470 + 470 * Math.min(1, k * 1.25);
                l.m.position.set(HOLE + l.x * (1 + k * 0.6), GROUND_Y + 560 + 90 * k - 900 * k * k, z);
                l.m.rotation.set(k * 5 + l.s, l.s, k * 4);
                l.m.visible = l.m.position.y > GROUND_Y - 6;
            }
        });
        this.beats = [
            [0.4, () => { this.corg.walkTo = -90; this.bella.walking = true; this.bella.walkTo = -240; this.herc.walkTo = -380; this.allie.walk = -520; this.squig.to = 10; }],
            [4.6, () => this.say('Is that ALL of it?!', -240, 230)],
            [6.6, () => this.say('HEY! DOWN THERE!', -380, 160, 'grump')],
            [9.6, () => { sfx.toss(); this.say('...down there...', HOLE, 70); }],
            [11.0, () => { this.say('...there...', HOLE, 40); }],
            [13.2, () => this.say('Oh, dear.', -520, 230, 'allie')],
            [15.0, () => { S.glow = 1; sfx.rumble(); a.shake(5); a.setCameraTarget(new THREE.Vector3(150, 20, a.D * 0.62), new THREE.Vector3(240, -330, 0)); }],
            [16.6, () => this.say('Bork?', -90, 190)],
        ];
        a.setCameraTarget(new THREE.Vector3(20, -110, a.D * 0.8), new THREE.Vector3(20, -230, 0));
    }

    // ---------------------------------------------------------------- part D: meeting Hercules
    setupD() {
        const a = this.api;
        this.length = 15;
        a.setTheme('dusk');
        this.captions = [
            [0.2, "The Postmaster General's saucer lies in a smoking heap in the street..."],
            [2.4, '...but one of the mail sacks is still moving.'],
            [5.0, 'Out tumbles a very small, very old, very annoyed chihuahua.'],
            [10.6, 'The Postmaster General tries to sneak away. Bad idea.'],
            [12.6, 'Hercules has joined the resistance! (Whether he likes it or not.)'],
        ];
        // the wreck, nose-down and smoking
        const wreck = buildMothership({ wreck: true });
        wreck.scale.setScalar(0.62);
        wreck.position.set(430, GROUND_Y + 70, -200);
        wreck.rotation.set(0.1, -0.4, 0.32);
        this.group.add(wreck);
        this.wreck = wreck;
        this.smokeT = 0;
        // a lumpy mail sack with a tie at the top
        const sack = G(this.group, 120, GROUND_Y, 30);
        const bag = new THREE.Group(); sack.add(bag);
        const SK = 0xC9A27A;
        const body = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), new THREE.MeshToonMaterial({ color: SK }));
        body.scale.set(46, 52, 40); body.position.y = 50; bag.add(body);
        B(bag, 0x8D6A55, 26, 8, 26, 0, 100, 0);
        const neck = new THREE.Mesh(new THREE.ConeGeometry(16, 26, 10), new THREE.MeshToonMaterial({ color: SK }));
        neck.position.y = 116; neck.rotation.z = Math.PI; bag.add(neck);
        addOutlines(sack);
        sack.add(this.makeSign('U.S. MALE', 0, 54, 42, 84));
        this.sack = { g: sack, bag };
        // our heroes arrive from the left
        this.corg.x = -780;
        const bm = a.bellaModel;
        bm.visible = true;
        this.bella = { x: -900, y: GROUND_Y, vx: 0, vy: 0, air: false, state: 'walk', flip: 0, caged: false, walkTo: -420 };
        const hm = a.hercModel;
        hm.visible = false;
        this.herc = { x: 120, y: GROUND_Y + 30, vx: 0, vy: 0, air: false, state: 'stand', face: -1, hidden: true };
        let liz;
        this.beats = [
            [0.2, () => { this.corg.walkTo = -240; }],
            [0.6, () => { this.bella.walking = true; }],
            [2.4, () => { this.sackWiggle = 1; }],
            [3.6, () => this.say('Hmph!', 120, 190, 'grump')],
            [4.6, () => { this.sackWiggle = 2.5; }],
            [5.2, () => this.burstSack()],
            [6.3, () => { this.herc.shiver = 1.4; }],
            [7.0, () => this.say('Took you long enough!', 90, 170, 'grump')],
            [8.5, () => this.say("Who's grandpa?", -400, 160)],
            [9.6, () => { this.herc.face = -1; this.say('GRANDPA?!', 70, 170, 'grump'); }],
            [10.6, () => {
                liz = this.addWalker(2, 560, 300, true, 1);
                liz.z = 30; liz.state = 'stalk'; liz.tx = 300;
                sfx.hiss();
            }],
            [11.7, () => { this.herc.face = 1; this.hercLunge(liz); }],
            [12.4, () => this.say('Get off my lawn!', 300, 190, 'grump')],
            [13.2, () => this.say('Bork!', -240, 150)],
            [13.7, () => this.say('Iconic.', -420, 150)],
        ];
        a.setCameraTarget(new THREE.Vector3(-40, -150, a.D * 0.7), new THREE.Vector3(-40, -255, 0));
    }

    burstSack() {
        const s = this.sack;
        s.g.visible = false;
        const p = s.g.position;
        this.api.spawnParticles(p.x, p.y + 60, p.z + 20, [0xC9A27A, 0xF6E3AA, 0xF6E3AA, 0x8D6A55], 30, 9, true);
        sfx.rip();
        const h = this.herc;
        h.hidden = false; h.air = true; h.vx = -120; h.vy = 720; h.y = GROUND_Y + 40; h.x = 120;
        sfx.grumble();
    }

    hercLunge(target) {
        const h = this.herc;
        h.lunge = { target, t: 0 };
        sfx.lunge();
    }

    // Bella's speech bubble flies at a target and knocks it out
    shout(word, target) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture(word), transparent: true, depthWrite: false }));
        sp.scale.set(150, 94, 1);
        const b = this.bella;
        sp.position.set(b.x + 60, b.y + 110, 60);
        this.group.add(sp);
        this.shots.push({ sp, target });
        if (this.bella) this.bella.shoutT = 0.4;
        sfx.collect();
    }

    makeSign(text, x, y, z, wide = 150) {
        const W = Math.round(512 * wide / 150), c = document.createElement('canvas'); c.width = W; c.height = 96;
        const g = c.getContext('2d');
        g.fillStyle = '#F6E3AA'; g.fillRect(0, 0, W, 96); g.strokeStyle = '#8D4645'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, 88);
        let size = 58; do { size -= 2; g.font = `${size}px "Lilita One"`; } while (size > 20 && g.measureText(text).width > W - 48);
        g.fillStyle = '#C9645A'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, 52);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(wide, 28), noOutline(new THREE.MeshToonMaterial({ map: t })));
        m.position.set(x, y, z); m.rotation.z = -0.05;
        return m;
    }

    // keeps a speech bubble whole: inside the picture, clear of the black bars
    inFrame(s) {
        const cam = this.api.camera, p = s.sp.position;
        p.set(s.x, s.y, p.z);
        if (!cam) return;
        const at = p.clone().applyMatrix4(cam.matrixWorldInverse), h = -at.z * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), w = h * cam.aspect;
        if (h <= 0 || Math.abs(at.x) > w + 200) return;        // (nowhere near the picture: leave it be)
        const L = w - 90, T = h * 0.78 - 52, B = -h * 0.7 + 52;
        p.x += Math.max(-L, Math.min(L, at.x)) - at.x;
        p.y += Math.max(B, Math.min(T, at.y)) - at.y;
    }

    say(word, x, y, style, z) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture(word, style), transparent: true, depthWrite: false }));
        sp.position.set(x, GROUND_Y + y, z != null ? z : 60);
        sp.scale.set(1, 1, 1);
        this.group.add(sp);
        // (an older bubble this one would cover fades out at once)
        for (const o of this.sprites) if (Math.abs(o.sp.position.x - x) < 150 && Math.abs(o.sp.position.y - GROUND_Y - y) < 100) o.t = Math.max(o.t, 1.9);
        this.sprites.push({ sp, t: 0, style, x, y: GROUND_Y + y });
        if (style === 'grump') sfx.grumble(); else sfx.shout();
    }

    breakCrate() {
        const c = this.crate;
        c.lock.visible = false;
        c.bars.forEach((b, i) => { b.userData.v = new THREE.Vector3((Math.random() - 0.5) * 500, 300 + Math.random() * 400, 200 + Math.random() * 200); b.userData.spin = (Math.random() - 0.5) * 12; });
        c.broken = true;
        const p = c.g.position;
        this.api.spawnParticles(p.x, p.y + 60, p.z + 50, [0xEBD188, 0x8D6A55, 0x6B6B6B], 20, 8, true);
    }

    bellaHop(tx, n) {
        const b = this.bella;
        const T = 0.7;
        b.vx = (tx - b.x) / T; b.vy = 850; b.air = true; b.flip = n === 2 ? 0.5 : 0;
        sfx.jump();
    }

    addWalker(idx, x, tx, lizardFromStart, lzIdx) {
        const lz = lzIdx != null ? lzIdx : (idx % LIZARD_SKINS.length);
        const human = lizardFromStart ? null : buildWalker(idx);
        const lizard = buildWalker(idx, lz);
        const z = (Math.random() - 0.5) * 120;
        const actor = { human, lizard, x, tx, z, y: GROUND_Y, state: lizardFromStart ? 'stalk' : 'walk', alive: true, isLizard: lizardFromStart, vx: 0, vy: 0, spin: 0, flying: false, below: null };
        if (human) this.group.add(human);
        this.group.add(lizard);
        lizard.visible = lizardFromStart;
        this.actors.push(actor);
        return actor;
    }

    stackOn(top, base) {
        if (!top || !base || !top.alive || !base.alive) return;
        top.hop = { from: top.x, to: base.x, t: 0, base };
        top.state = 'leap';
        sfx.hiss();
    }

    reveal(x) {
        if (!x.human) return;
        x.human.visible = false;
        x.lizard.visible = true;
        x.isLizard = true;
        x.state = 'hiss';
        const p = x.human.position;
        const cols = [0xB4BE9C, 0xCF6E5D, 0xB9C3A6, 0x9B5A4E, 0x3F7D69];
        this.api.spawnParticles(p.x, p.y + 110, p.z, cols, 26, 9, true);
        this.api.spawnParticles(p.x, p.y + 100, p.z, [0x6E9F5A, 0x9ACB6A], 12, 6);
    }

    corgJump(target, tx) {
        const c = this.corg;
        const goal = target ? target.x - Math.sign(target.x - c.x) * 70 : tx;
        const T = 0.75;
        c.vx = (goal - c.x) / T;
        c.vy = 900;
        c.air = true;
        c.state = 'jump';
        c.face = goal >= c.x ? 1 : -1;
        c.target = target;
        sfx.jump();
    }

    vaporize(x) {
        if (!x.alive) return;
        x.alive = false;
        x.dying = 0;
        const p = x.lizard.position;
        this.api.spawnParticles(p.x, p.y + 90, p.z, [0xCDEB3C, 0xF7E3A9, 0x6E9F5A, 0xFFFFFF], 22, 10);
    }

    explode(ball) {
        const p = ball.mesh.position;
        sfx.boom();
        this.api.shake(14);
        this.api.spawnParticles(p.x, p.y, p.z, [0xCDEB3C, 0xF7E3A9, 0xFFFFFF, 0xE99467], 30, 12);
        const mat = noOutline(new THREE.MeshBasicMaterial({ color: 0xF4FFB0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
        const fl = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), mat);
        fl.position.copy(p);
        this.group.add(fl);
        this.flashes.push({ mesh: fl, t: 0 });
        for (const x of this.actors) {
            if (x.alive && x.isLizard && Math.abs(x.x - p.x) < 210) this.vaporize(x);
        }
        this.api.flashScreen();
    }

    skip() {
        if (this.done) return;
        this.finish();
    }

    finish() {
        this.done = true;
        this.api.letterbox(false);
        this.api.caption('');
        this.api.corgModel.userData.cape.visible = true;
        this.api.scene.remove(this.group);
        disposeModel(this.group);
        if (this.api.bellaModel) { this.api.bellaModel.visible = false; this.api.bellaModel.rotation.set(0, 0, 0); }
        if (this.api.hercModel) { this.api.hercModel.visible = false; this.api.hercModel.rotation.set(0, 0, 0); }
        if (this.api.allieModel) { this.api.allieModel.visible = false; this.api.allieModel.rotation.set(0, 0, 0); setGhostLook(this.api.allieModel, false); }
        this.api.corgModel.visible = false;
        if (this.cityHidden && this.api.showCity) this.api.showCity(true);
        for (const [m, s] of this.heroScales) m.scale.setScalar(s);
        this.api.resetCamera();
        if (this.onDone) this.onDone();
    }

    update(dt) {
        if (this.done) return;
        this.t += dt;
        const t = this.t;
        while (this.beatIdx < this.beats.length && t >= this.beats[this.beatIdx][0]) { this.beats[this.beatIdx][1](); this.beatIdx++; }
        while (this.capIdx < this.captions.length && t >= this.captions[this.capIdx][0]) { this.api.caption(this.captions[this.capIdx][1]); this.capIdx++; }

        for (const f of this.ticks || []) f(dt);
        // corgi
        const c = this.corg, cm = this.api.corgModel;
        if (c.flight) {
            // a superhero arc (part F)
            const f = c.flight;
            f.t += dt;
            const k = Math.min(1, f.t / f.dur), e = 1 - Math.pow(1 - k, 2);
            const p = f.p0.clone().multiplyScalar((1 - e) * (1 - e)).addScaledVector(f.p1, 2 * e * (1 - e)).addScaledVector(f.p2, e * e);
            if (f.size) c.size = 1 + (f.size - 1) * e;
            c.x = p.x; c.y = p.y; c.z = p.z; c.state = k < 0.9 ? 'jump' : 'stand'; c.face = 1;
            if (Math.random() < 0.5) this.api.spawnParticles(c.x - 30, c.y + 40, c.z, [0xF7E3A9, 0xFFFFFF], 1, 2);
            if (this.followCorg) this.api.setCameraTarget(new THREE.Vector3(c.x - 120, c.y + 60, c.z + 900), new THREE.Vector3(c.x + 60, c.y + 40, c.z));
            if (k >= 1) c.flight = null;
        } else if (c.walkTo != null && !c.air) {
            const d = c.walkTo - c.x;
            if (Math.abs(d) > 4) { c.x += Math.sign(d) * (this.pace || 380) * dt; c.state = 'walk'; c.face = Math.sign(d); }
            else { c.walkTo = null; c.state = 'stand'; }
        }
        if (c.air) {
            c.vy -= 2400 * dt;
            c.x += c.vx * dt; c.y += c.vy * dt;
            c.state = c.vy > 0 ? 'jump' : 'dive';
            if (c.y <= GROUND_Y) {
                c.y = GROUND_Y; c.air = false; c.state = 'bite'; c.biteT = 0.35;
                if (c.target && c.target.alive) {
                    sfx.bite();
                    const tg = c.target;
                    tg.flying = true; tg.vx = Math.sign(tg.x - c.x) * (tg.knock || 700); tg.vy = 650; tg.spin = Math.sign(tg.x - c.x) * -8;
                    this.api.spawnParticles(tg.x, GROUND_Y + 100, tg.z, [0xF7E3A9, 0x6E9F5A], 12, 7);
                    this.api.shake(8);
                }
            }
        } else if (c.biteT > 0) {
            c.biteT -= dt;
            if (c.biteT <= 0) c.state = 'stand';
        }
        if (c.zTo != null) { const z = c.z != null ? c.z : 30; c.z = z + (c.zTo - z) * Math.min(1, dt * 7); }
        cm.visible = !c.hidden;
        if (c.size) cm.scale.setScalar(heroModelScale('corgi') * c.size);
        cm.position.set(c.x, c.y, c.z != null ? c.z : 30);
        cm.rotation.set(0, c.face > 0 ? FACE_RIGHT : Math.PI - FACE_RIGHT, 0);
        this.steps(cm, c.x, c.face);
        cm.userData.update(dt, c.state);

        // Bella (part C)
        if (this.bella) {
            const b = this.bella, bm = this.api.bellaModel;
            if (b.air) {
                b.vy -= 2400 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
                if (b.flip > 0) b.flip = Math.max(0, b.flip - dt);
                b.state = b.vy > 0 ? 'jump' : 'fall';
                if (b.y <= GROUND_Y) { b.y = GROUND_Y; b.air = false; b.state = 'stand'; }
            } else if (this.sprites.length && this.sprites[this.sprites.length - 1].t < 0.4 && this.sprites[this.sprites.length - 1].style !== 'grump') b.state = 'shout';
            else if (!b.air) b.state = b.walking ? 'walk' : 'stand';
            if (b.caged) {
                // pacing back and forth inside the cage
                const nx = 140 + Math.sin(this.t * 1.7) * 22;
                b.faceLeft = nx < b.x;
                b.x = nx; b.y = GROUND_Y + 20; b.state = 'walk';
                if (this.sprites.length && this.sprites[this.sprites.length - 1].t < 0.5) b.state = 'shout';
            } else if (b.shoutT > 0) { b.shoutT -= dt; b.state = 'shout'; b.faceLeft = false; }
            bm.visible = true;
            bm.position.set(b.x, b.y, 20);
            const faceLeft = b.caged ? b.faceLeft : (b.air ? b.vx < 0 : !!b.faceLeft);
            bm.rotation.set(0, faceLeft ? Math.PI + 0.3 : -0.3, b.flip > 0 ? (1 - b.flip / 0.5) * Math.PI * 2 * (faceLeft ? 1 : -1) : 0);
            this.steps(bm, b.x, faceLeft ? -1 : 1);
            bm.userData.update(dt, b.state);
        }
        // Bella walking in (part D)
        if (this.bella && this.bella.walking && this.bella.walkTo != null) {
            const b = this.bella, d = b.walkTo - b.x;
            if (Math.abs(d) > 4) { b.x += Math.sign(d) * 330 * dt; } else { b.walkTo = null; b.walking = false; }
        }
        // Hercules (part D)
        if (this.herc) {
            const h = this.herc, hm = this.api.hercModel;
            let state = 'stand';
            if (h.lunge) {
                const tg = h.lunge.target;
                h.lunge.t += dt;
                const tx = tg ? tg.x - 60 : h.x + 200;
                h.x += (tx - h.x) * Math.min(1, dt * 9);
                state = 'bite';
                if (h.lunge.t > 0.28 && tg && tg.alive) { sfx.bite(); this.vaporize(tg); this.api.shake(6); }
                if (h.lunge.t > 0.5) h.lunge = null;
            } else if (h.air) {
                h.vy -= 2400 * dt; h.x += h.vx * dt; h.y += h.vy * dt;
                state = h.vy > 0 ? 'jump' : 'fall';
                if (h.y <= GROUND_Y) { h.y = GROUND_Y; h.air = false; }
            } else if (h.walkTo != null) {
                const d = h.walkTo - h.x;
                if (Math.abs(d) > 4) { h.x += Math.sign(d) * (this.pace || 300) * dt; state = 'walk'; h.face = Math.sign(d); }
                else h.walkTo = null;
            } else if (h.shiver > 0) { h.shiver -= dt; state = 'glide'; }
            else if (this.sprites.length && this.sprites[this.sprites.length - 1].style === 'grump' && this.sprites[this.sprites.length - 1].t < 0.5) state = 'shout';
            hm.visible = !h.hidden;
            hm.position.set(h.x, h.y, 40);
            hm.rotation.set(0, h.face > 0 ? FACE_RIGHT : Math.PI - FACE_RIGHT, 0);
            this.steps(hm, h.x, h.face);
            hm.userData.update(dt, state);
        }
        // Lady Allie (part E): drifts out of her painting, then lands
        if (this.allie) {
            const al = this.allie, am = this.api.allieModel;
            if (al.path) {
                const p = al.path;
                p.t += dt;
                const k = Math.min(1, p.t / p.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
                al.x = p.from.x + (p.to.x - p.from.x) * e;
                al.y = p.from.y + (p.to.y - p.from.y) * e + Math.sin(k * Math.PI) * 70;
                al.z = p.from.z + (p.to.z - p.from.z) * e;
                if (k >= 1) al.path = null;
            }
            am.visible = !al.hidden;
            am.position.set(al.x, al.y, al.z);
            this.steps(am, al.x, al.face);
            am.rotation.set(0, al.face > 0 ? FACE_RIGHT : Math.PI - FACE_RIGHT, 0);
            if (this.sprites.length && this.sprites[this.sprites.length - 1].style === 'allie' && this.sprites[this.sprites.length - 1].t < 0.5 && al.state !== 'ghost') am.userData.update(dt, 'walk');
            else am.userData.update(dt, al.path ? 'ghost' : al.state);
            if (am.userData.ghostly) ghostFlicker(this.t);
        }
        // Corgi Lane and the swarm (part F)
        if (this.lane) {
            const L = this.lane;
            const pacing = !this.swarm[0].flee;
            L.at = (L.at || 0) + (L.spot - (L.at || 0)) * Math.min(1, dt * 2);
            const px = L.x + L.at + (pacing ? Math.sin(this.t * 1.6) * (30 - L.at * 0.8) : 0);
            if (pacing) L.face = Math.cos(this.t * 1.6) > 0 ? 1 : -1;
            L.m.position.set(px, L.y, L.z);
            L.m.rotation.set(0, L.face > 0 ? FACE_RIGHT : Math.PI - FACE_RIGHT, 0);
            this.steps(L.m, px, L.face);
            L.m.userData.update(dt, pacing ? 'walk' : 'stand');
            for (const d of this.swarm) {
                d.ang += dt * (d.flee ? 0.4 : 1.1);
                if (d.flee) { d.r += 900 * dt; d.y += 260 * dt; }
                const x = this.swarmC.x + Math.cos(d.ang) * d.r, z = this.swarmC.z + Math.sin(d.ang) * d.r * 0.55;
                d.m.position.set(x, d.y + Math.sin(this.t * 3 + d.ang) * 14, z);
                d.m.rotation.y = -d.ang + Math.PI / 2;
                d.m.rotation.z = Math.sin(this.t * 4 + d.ang) * 0.12;
                if (d.flee && d.r > 3000) d.m.visible = false;
            }
        }
        if (this.sack && this.sackWiggle && this.sack.g.visible) {
            const w = this.sackWiggle;
            this.sack.bag.rotation.z = Math.sin(this.t * 22) * 0.08 * w;
            this.sack.bag.scale.set(1 + Math.sin(this.t * 17) * 0.04 * w, 1 + Math.sin(this.t * 13) * 0.05 * w, 1);
        }
        if (this.wreck) {
            this.smokeT -= dt;
            if (this.smokeT <= 0) {
                this.smokeT = 0.12;
                const p = this.wreck.position;
                this.api.spawnParticles(p.x + (Math.random() - 0.5) * 160, p.y + 80, p.z + 40, [0x6B6B6B, 0x8A8A8A, 0x4A4A4A], 1, 3);
            }
        }
        if (this.crate && this.crate.broken) {
            for (const bar of this.crate.bars) {
                const v = bar.userData.v;
                v.y -= 1500 * dt;
                bar.position.addScaledVector(v, dt);
                bar.rotation.z += bar.userData.spin * dt;
                if (bar.position.y < -40) bar.visible = false;
            }
        }
        for (const sh of this.shots || []) {
            if (sh.done) continue;
            const tg = sh.target;
            const tx = tg ? tg.x : sh.sp.position.x + 400;
            sh.sp.position.x += 900 * dt;
            sh.sp.position.y += Math.sin(this.t * 12) * 1.5;
            if (sh.sp.position.x >= tx - 40) {
                sh.done = true; sh.sp.visible = false;
                if (tg && tg.alive) { this.vaporize(tg); sfx.boom(); this.api.shake(6); }
            }
        }
        if (this.truck) {
            if (this.truckLeaves) { this.truck.position.x += 260 * dt; this.truck.userData.update(dt, 4.3); }
            else this.truck.userData.update(dt, 0); // parked, engine idling
        }
        for (const s of this.sprites) {
            s.t += dt;
            const k = Math.min(1, s.t * 6);
            s.sp.scale.set(150 * k, 94 * k, 1);
            s.y += dt * 20;
            this.inFrame(s);
            s.sp.material.opacity = Math.max(0, 1 - Math.max(0, s.t - 1.2));
        }

        // walkers / lizards
        for (const x of this.actors) {
            const m = x.isLizard ? x.lizard : x.human;
            if (x.hop) {
                const h = x.hop;
                h.t += dt / 0.6;
                const k = Math.min(1, h.t);
                x.x = h.from + (h.base.x - h.from) * k;
                x.y = GROUND_Y + Math.sin(k * Math.PI) * 260 + k * 150;
                if (k >= 1) { x.hop = null; x.below = h.base; x.state = 'reach'; }
            } else if (x.below) {
                x.x = x.below.x; x.y = x.below.y + 150;
                if (!x.below.alive && x.alive) { x.below = null; x.y = GROUND_Y; x.state = 'stalk'; }
            } else if (x.state === 'walk' || x.state === 'stalk' || (x.isLizard && x.alive && !x.flying && Math.abs(x.tx - x.x) > 4)) {
                const dir = Math.sign(x.tx - x.x);
                const sp = x.state === 'stalk' ? 120 : 260;
                if (Math.abs(x.tx - x.x) > 4) { x.x += dir * sp * dt; x.face = dir; if (x.state !== 'shake') x.state = x.isLizard ? 'stalk' : 'walk'; }
                else if (x.state === 'walk') x.state = x.isLizard ? 'hiss' : 'stand';
                else if (x.state === 'stalk') { x.state = 'look'; x.face = Math.sign(c.x - x.x) || 1; }
            }
            if (x.flying) {
                x.vy -= 2000 * dt; x.x += x.vx * dt; x.y += x.vy * dt;
                if (x.y <= GROUND_Y) { x.y = GROUND_Y; x.flying = false; x.tx = x.x; x.state = 'stalk'; m.rotation.z = 0; }
                else m.rotation.z += x.spin * dt;
            }
            if (!x.alive) {
                x.dying += dt;
                const s = Math.max(0, 1 - x.dying * 2.5);
                m.scale.setScalar(s);
                m.rotation.y += dt * 20;
                if (s <= 0) m.visible = false;
            }
            const face = x.face != null ? x.face : Math.sign(-x.x);
            for (const mm of [x.human, x.lizard]) {
                if (!mm) continue;
                mm.position.set(x.x, x.y, x.z);
                if (x.alive) mm.rotation.y = face > 0 ? FACE_RIGHT : FACE_LEFT;
            }
            if (x.state === 'shake') m.position.x += Math.sin(t * 80) * 3;
            this.steps(m, x.x, face);
            m.userData.update(dt, x.state === 'stand' ? 'idle' : x.state);
        }

        // tennis-ball barrage (part B)
        if (this.barrage && this.barrage.count < 22 && t >= this.barrage.start + this.barrage.next) {
            this.barrage.next += 0.12;
            this.barrage.count++;
            const targets = this.actors.filter(x => x.alive && x.isLizard);
            const tx = targets.length && Math.random() < 0.7 ? targets[Math.floor(Math.random() * targets.length)].x + (Math.random() - 0.5) * 120 : (Math.random() - 0.5) * 1800;
            const mesh = buildTennisBall(16);
            mesh.position.set(tx + 200, 900 + Math.random() * 300, (Math.random() - 0.5) * 160);
            this.group.add(mesh);
            this.balls.push({ mesh, vx: -160, vy: -500, bounces: 0, fuse: 1 + Math.floor(Math.random() * 2) });
            if (this.barrage.count % 3 === 0) sfx.thwack();
        }
        for (const b of this.balls) {
            if (b.dead) continue;
            b.vy -= 1800 * dt;
            b.mesh.position.x += b.vx * dt;
            b.mesh.position.y += b.vy * dt;
            b.mesh.rotation.z -= dt * 10;
            if (b.mesh.position.y <= GROUND_Y + 16) {
                b.mesh.position.y = GROUND_Y + 16;
                b.vy = Math.abs(b.vy) * 0.6;
                b.vx = (Math.random() - 0.5) * 500;
                b.bounces++;
                sfx.thwack();
                if (b.bounces > b.fuse) { b.dead = true; b.mesh.visible = false; this.explode(b); }
            }
        }
        for (const f of this.flashes) {
            f.t += dt;
            f.mesh.scale.setScalar(30 + f.t * 900);
            f.mesh.material.opacity = Math.max(0, 0.9 - f.t * 2.2);
            if (f.mesh.material.opacity <= 0) f.mesh.visible = false;
        }
        if (t >= this.length) this.finish();
    }
}
