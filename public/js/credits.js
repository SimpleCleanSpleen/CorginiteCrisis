// End credits: the names roll up the screen while the cast goofs around on the
// street behind them. Plays after the final level (and from CREDITS on the menu).
//
// Never two of the same model on screen at once: every act casts each one once.
//
// The background is a loop of short "acts", one after another:
//   parade  - Corg, Bella, Hercules and Lady Allie strut across; Corg does flips,
//             Allie floats by as a ghost
//   shift   - the whole mail crew goes by on foot, on bikes and by truck, drones overhead
//   night   - the lizards who don't bother with a disguise, and lizards on bikes
//   desert  - the Egyptian lizards, a camel and a chariot, a long way from home
//   queen   - Cleocatra prowls through with her cats leaping about her
//   tombs   - Sobek Snaps strolls by with his crown on, two mummies after him
//   king    - King Komodzilla stomps after Super Corg
//   chase   - lizards sneak in, Hercules yells at them, they run for it
//   surf    - Super Corg surfs a drone across the sky
//   saucer  - the Postmaster General's saucer drifts over, dropping parcels
//   balls   - Barklee's tennis-ball mortar team fires a celebration barrage
//   conga   - a conga line of lizards hops across in time
import * as THREE from 'three';
import { buildWalker, buildBiker, buildDrone, buildMailTruck, buildChariot, buildCamelRider, buildCat, buildSphynx, buildSobek, buildTennisBall, bubbleTexture, CAT_KINDS } from './models.js';
import { buildMothership, buildPackage } from './boss.js';
import { GROUND_Y } from './world.js';
import { disposeModel } from './toon.js';
import { heroModelScale, BACKGROUND_SCROLL_SPEED } from './config.js';
import { setGhostLook, ghostFlicker } from './hero.js';
import { sfx } from './sfx.js';
import { G } from './state.js';
import { SIDE_ON } from './fx.js';

const FACE_RIGHT = -0.3, FACE_LEFT = Math.PI + 0.3;
// The street goes by to the left as it does in a level. Speeds here are over the
// street, so nobody slides on it: right(200) runs right, left(150) walks left,
// STILL stands on it and goes off with it. (0 runs along in the middle of the screen)
const STREET = BACKGROUND_SCROLL_SPEED * 1.15 * 60;     // px per second
const right = (v) => v - STREET, left = (v) => -v - STREET, STILL = -STREET;
const ROLL_SPEED = 56;          // px per second (UI space)
const ACT_ORDER = ['parade', 'shift', 'chase', 'night', 'surf', 'desert', 'queen', 'tombs', 'king', 'saucer', 'conga', 'balls'];

const LIZARDS = [0, 5, 6, 7, 8];

const $ = (id) => document.getElementById(id);

export class Credits {
    constructor(api) { this.api = api; }

    start(onDone, first) {       // first: the act to begin with (dev)
        this.onDone = onDone;
        this.t = 0;
        this.done = false;
        this.group = new THREE.Group();
        this.api.scene.add(this.group);
        // the dogs at their story sizes; gameplay sizes come back in finish()
        this.heroScales = [[this.api.corgModel, 'corgi'], [this.api.bellaModel, 'bella'], [this.api.hercModel, 'hercules'], [this.api.allieModel, 'allie']]
            .map(([m, h]) => { const old = m.scale.x; m.scale.setScalar(heroModelScale(h)); return [m, old]; });
        this.actors = [];
        this.sprites = [];
        this.act = null; this.actIdx = Math.max(0, ACT_ORDER.indexOf(first)); this.actT = 0;
        this.box = $('credits');
        this.roll = $('credits-roll');
        this.box.style.display = 'block';
        this.box.classList.remove('ended');
        this.rollY = 0;
        this.rollH = 0;
        this.nextAct();
    }

    finish() {
        if (this.done) return;
        this.done = true;
        this.box.style.display = 'none';
        for (const m of [this.api.corgModel, this.api.bellaModel, this.api.hercModel, this.api.allieModel]) m.visible = false;
        setGhostLook(this.api.allieModel, false);
        for (const [m, s] of this.heroScales) m.scale.setScalar(s);
        for (const a of this.actors) if (!a.hero) { this.group.remove(a.m); disposeModel(a.m); }
        for (const s of this.sprites) { this.group.remove(s.sp); s.sp.material.map.dispose(); s.sp.material.dispose(); }
        this.api.scene.remove(this.group);
        this.actors = []; this.sprites = [];
        if (this.onDone) this.onDone();
    }

    // ------------------------------------------------------------- the roll
    update(dt) {
        if (this.done) return;
        this.t += dt;
        // the text starts just below the screen and scrolls up until the last
        // line ("TO BE CONTINUED...") sits in the middle, then the menu button shows
        if (!this.rollH) this.rollH = this.roll.offsetHeight;
        const startY = 900, endY = 450 - this.rollH + 140;
        this.rollY = Math.max(endY, startY - this.t * ROLL_SPEED);
        this.roll.style.transform = `translate(-50%, ${this.rollY}px)`;
        if (this.rollY <= endY && !this.box.classList.contains('ended')) this.box.classList.add('ended');

        this.actT += dt;
        if (this.act && this.act.update(dt, this.actT)) this.endAct();
        this.updateActors(dt);
        for (const s of this.sprites) {
            s.t += dt;
            const k = Math.min(1, s.t * 6);
            s.sp.scale.set(150 * k, 94 * k, 1);
            s.sp.position.y += dt * 20;
            s.sp.material.opacity = Math.max(0, 1 - Math.max(0, s.t - 1.2));
        }
        this.sprites = this.sprites.filter(s => { if (s.t < 2.4) return true; this.group.remove(s.sp); s.sp.material.map.dispose(); s.sp.material.dispose(); return false; });
    }

    // ------------------------------------------------------------- actors
    // a = { m, x, y, z, vx, vy, grav, bounce, spin, face, state, hero }
    add(m, o) {
        const a = Object.assign({ m, x: 0, y: GROUND_Y, z: 0, vx: 0, vy: 0, grav: 0, bounce: 0, spin: 0, face: 1, state: 'walk', flip: 0 }, o);
        if (!a.hero) this.group.add(m);
        m.visible = true;
        this.actors.push(a);
        return a;
    }
    hero(which, o) {
        const m = this.api[which + 'Model'];
        // a hero can only be in one place at a time: drop any earlier claim
        this.actors = this.actors.filter(a => a.m !== m);
        return this.add(m, Object.assign({ hero: true, z: 30 }, o));
    }
    // (0: bursting out of a disguise, 1-4: the four without one, a different model each)
    lizard(i, o) { return this.add(buildWalker(LIZARDS[i % 5], LIZARDS[i % 5]), Object.assign({ state: 'stalk', z: -20 + (i % 3) * 25 }, o)); }
    say(word, x, y, style) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture(word, style), transparent: true, depthWrite: false }));
        sp.position.set(x, y, 80);
        sp.scale.set(1, 1, 1);
        this.group.add(sp);
        this.sprites.push({ sp, t: 0 });
        if (style === 'grump') sfx.grumble(); else sfx.shout();
    }
    hop(a, vy, flip) {
        if (a.y > GROUND_Y + 1) return;
        a.vy = vy; a.grav = 2400; a.flip = flip ? 0.55 : 0;
        if (a.hero) sfx.jump();
    }
    updateActors(dt) {
        for (const a of this.actors) {
            a.x += a.vx * dt;
            if (a.grav) {
                a.vy -= a.grav * dt;
                a.y += a.vy * dt;
                const floor = a.floor != null ? a.floor : GROUND_Y;
                if (a.y <= floor) {
                    a.y = floor;
                    if (a.bounce && Math.abs(a.vy) > 160) { a.vy = -a.vy * a.bounce; if (a.thud) a.thud(); }
                    else { a.vy = 0; if (!a.keepGrav) a.grav = 0; }
                }
            } else a.y += a.vy * dt;
            if (a.flip > 0) a.flip = Math.max(0, a.flip - dt);
            const m = a.m;
            m.position.set(a.x, a.y + (a.bob ? Math.sin(this.t * a.bob[0] + a.bob[2]) * a.bob[1] : 0), a.z);
            if (a.noRot) { /* the act turns it */ }
            else if (a.spin) m.rotation.z += a.spin * dt;
            else if (a.yaw != null) m.rotation.set(0, a.yaw, 0);
            else {
                const flipAng = a.flip > 0 ? (1 - a.flip / 0.55) * Math.PI * 2 * (a.face > 0 ? -1 : 1) : 0;
                m.rotation.set(0, a.face > 0 ? FACE_RIGHT : FACE_LEFT, flipAng);
            }
            if (m.userData.update) {
                let st = a.state;
                if (a.hero && a.y > GROUND_Y + 1 && !a.riding && a.state !== 'ghost') st = a.flip > 0 ? 'flip' : a.vy > 0 ? 'jump' : 'fall';
                // their feet and wheels go by as much ground as they cover
                const over = a.wasX == null || Math.abs(a.x - a.wasX) > 150 ? 0 : a.x - a.wasX + G.groundDx;
                a.wasX = a.x;
                if (a.truck) m.userData.update(dt, dt > 0 ? -over / dt / 60 : 0);
                else {
                    m.userData.stepped = over * a.face / SIDE_ON;
                    m.userData.update(dt, st === 'walk' && Math.abs(over) < 0.1 ? 'idle' : st);
                }
            }
            if (a.pilot) a.pilot.userData.update(dt, 'sit');
        }
        // anything well off-screen is finished
        this.actors = this.actors.filter(a => {
            if ((Math.abs(a.x) < 1800 || a.x * a.vx < 0) && a.y > GROUND_Y - 400) return true;      // (or still on the way in)
            if (a.hero) a.m.visible = false;
            else { this.group.remove(a.m); disposeModel(a.m); }
            return false;
        });
    }

    // ------------------------------------------------------------- acts
    nextAct() {
        const name = ACT_ORDER[this.actIdx++ % ACT_ORDER.length];
        this.actT = 0;
        this.act = this['act_' + name]();
    }
    endAct() {
        // wait for the last actors of this act to clear the stage
        // (or just to be well on their way, when the next act doesn't need them)
        const edge = this.act.brisk ? 500 : 950;
        if (this.actors.some(a => a.act === this.act && Math.abs(a.x) < edge)) return;
        this.nextAct();
    }

    act_parade() {
        const act = {};
        const tag = (a) => { a.act = act; return a; };
        const c = tag(this.hero('corg', { x: -980, vx: right(380), face: 1 }));
        const b = tag(this.hero('bella', { x: -1130, vx: right(380), face: 1 }));
        const h = tag(this.hero('herc', { x: -1300, vx: right(380), face: 1, z: 50 }));
        const al = tag(this.hero('allie', { x: -1500, vx: right(380), face: 1, z: 10 }));
        let flips = 0, said = 0, ghost = 0;
        act.update = (dt, t) => {
            if (c.x > -500 + flips * 380 && flips < 3) { flips++; this.hop(c, 900, true); }
            if (b.x > -160 && said === 0) { said = 1; this.hop(b, 820, false); this.say(['SLAY!', 'YAAAS!', 'BORK!'][Math.floor(Math.random() * 3)], b.x + 60, GROUND_Y + 190); }
            if (h.x > 100 && said === 1) { said = 2; act.t = t; h.vx = STILL; h.state = 'glide'; this.say('HMPH.', h.x + 40, GROUND_Y + 150, 'grump'); }
            if (said === 2 && t > act.t + 1.5) { said = 3; h.vx = right(440); h.state = 'walk'; }
            // Allie drifts along as a ghost for a bit, then lands with a curtsy
            if (ghost === 0 && al.x > -500) { ghost = 1; setGhostLook(al.m, true); al.state = 'ghost'; al.vx = 300; al.y = GROUND_Y + 60; sfx.ghost(); this.say('Tally-ho!', al.x + 60, GROUND_Y + 220, 'allie'); }
            if (ghost === 1 && al.x > 150) { ghost = 2; setGhostLook(al.m, false); al.state = 'walk'; al.vx = right(380); al.y = GROUND_Y; sfx.unghost(); }
            if (ghost === 1) ghostFlicker(t);
            return said === 3 && ghost === 2;
        };
        return act;
    }

    act_chase() {
        const act = {};
        const liz = [0, 1, 2, 3].map(i => Object.assign(this.lizard(i, { x: 1950 + i * 195, vx: left(190), face: -1 }), { act }));
        const h = Object.assign(this.hero('herc', { x: -1050, vx: right(380), face: 1, z: 60 }), { act });
        let phase = 0;
        act.update = (dt, t) => {
            if (phase === 0 && liz[0].x < h.x + 480) {
                phase = 1; act.t = t; h.vx = STILL; h.state = 'shout';
                this.say('GET OFF MY LAWN!', h.x + 10, GROUND_Y + 170, 'grump');
                this.api.shake(5);
                for (const l of liz) { l.vx = STILL; l.state = 'hiss'; }
            }
            if (phase === 1 && t > act.t + 0.9) {
                phase = 2; act.t = t; h.state = 'bite'; h.vx = right(650); h.riding = true; this.hop(h, 800);      // (snaps at them in mid-leap)
                for (const [i, l] of liz.entries()) { l.vx = right(460 - i * 20); l.face = 1; l.state = 'stalk'; this.hop(l, 700 + i * 60); }
                sfx.bite();
            }
            if (phase === 2 && t > act.t + 0.7) { phase = 3; act.t = t; h.vx = STILL; h.state = 'stand'; h.riding = false; }
            if (phase === 3 && t > act.t + 0.7) { phase = 4; h.state = 'walk'; h.vx = right(440); }
            return phase === 4;
        };
        return act;
    }

    drone(act, kind, o, w = 160) {
        const m = buildDrone(kind);
        this.fit(m, w);
        // where a rider's feet go: the top of the box itself, felt for from above, in the middle
        m.updateMatrixWorld(true);
        const down = new THREE.Raycaster(new THREE.Vector3(0, 1000, 0), new THREE.Vector3(0, -1, 0));
        const top = down.intersectObject(m, true).find(h => !h.object.userData.isHull);
        m.userData.deck = top ? top.point.y : 0;
        return this.add(m, Object.assign({ act, z: -10, bob: [2.2, 36, 1.7] }, o));
    }

    // a line of enemies crossing the street, `gap` apart, at `v` over it. dir: 1 goes right
    troop(act, models, o) {
        const { v = 260, gap = 190, dir = 1, start = 1000, state = 'walk', z = 0 } = o || {};
        return models.map((m, i) => this.add(m, { act, x: -dir * (start + i * gap), vx: dir > 0 ? right(v) : left(v), face: dir, state, z: z + (i % 2) * 35 }));
    }

    act_shift() {
        const act = { brisk: true };
        const crew = this.troop(act, [2, 3, 4].map(i => buildWalker(i)), { v: 150, gap: 230, start: 880, dir: -1, z: 10 });
        // the other two come by on their scooters, one after the other
        this.troop(act, [2, 1].map(i => buildBiker(i)), { v: 540, gap: 1900, start: 1100, z: 90 });
        this.add(buildMailTruck(false), { act, x: 1700, vx: left(290), z: -160, yaw: 0.12, truck: true });
        this.drone(act, 'j', { x: -1300, y: 190, vx: 300, yaw: -0.35 });
        let said = false;
        act.update = () => {
            if (!said && crew[0].x < 160) { said = true; this.say('SPECIAL DELIVERY!', crew[0].x - 40, GROUND_Y + 250); }
            return said;
        };
        return act;
    }

    act_night() {
        const act = { brisk: true };
        const crew = this.troop(act, [5, 6, 7, 8].map(i => buildWalker(i, i)), { v: 160, gap: 210, start: 880, dir: -1 });
        crew[1].state = 'stalk';        // (the bruiser's own walk is a shuffle: he'd never keep up)
        this.troop(act, [buildBiker(1, 1)], { v: 540, start: 1300, z: 80 });
        let said = 0;
        act.update = () => {
            if (said === 0 && crew[1].x < 260) { said = 1; crew[1].state = 'hiss'; crew[1].vx = STILL; this.say('HISSSS!', crew[1].x, GROUND_Y + 250); act.t = this.t; }
            if (said === 1 && this.t > act.t + 0.8) { said = 2; crew[1].state = 'stalk'; crew[1].vx = left(200); }
            return said === 2;
        };
        return act;
    }

    act_desert() {
        const act = { brisk: true };
        const crew = this.troop(act, [1, 2, 4].map(i => buildWalker(i, i, 'egypt')), { v: 150, gap: 215, start: 880, dir: -1 });
        this.add(buildCamelRider(0, 3), { act, x: 1600, vx: left(165), face: -1, z: -110 });
        this.add(buildChariot(0, 0), { act, x: -1500, vx: right(480), face: 1, z: 135 });
        let said = false;
        act.update = () => {
            if (!said && crew[1].x < 160) { said = true; this.say('WHICH WAY TO THE NILE?', crew[1].x - 40, GROUND_Y + 260); }
            return said;
        };
        return act;
    }

    act_queen() {
        const act = { brisk: true };
        const q = this.add(buildSphynx(), { act, x: 1150, vx: left(240), face: -1, state: 'walk', z: -30 });
        const cats = CAT_KINDS.map((k, i) => this.add(buildCat(k), { act, x: 900 - i * 120 + (i === 2 ? 900 : 0), vx: left(290), face: -1, state: 'run', z: 50 + i * 20 }));
        cats.forEach((c, i) => { c.next = 0.7 + i * 0.35; });
        this.drone(act, 'i', { x: -1200, y: 260, vx: 210, yaw: -0.35 });       // the spy drone, keeping an eye on them
        let phase = 0;
        act.update = (dt, t) => {
            for (const c of cats) {
                if (c.y > GROUND_Y + 1) c.state = 'fly';
                else if (t > c.next) { c.next = t + 1.2 + Math.random() * 0.6; c.state = 'fly'; this.hop(c, 950); }
                else c.state = 'run';
            }
            if (phase === 0 && q.x < 240) { phase = 1; act.t = t; q.vx = STILL; q.state = 'roar'; this.say('BOW, MORTALS!', q.x - 190, GROUND_Y + 400); this.api.shake(7); }
            if (phase === 1 && t > act.t + 1.7) { phase = 2; q.state = 'walk'; q.vx = left(330); }
            return phase === 2;
        };
        return act;
    }

    act_tombs() {
        const act = { brisk: true };
        const s = this.add(buildSobek(430), { act, x: 1200, vx: left(150), face: -1, z: -40 });
        const crew = [0, 1].map(i => this.add(buildWalker(i, i, 'mummy'), { act, x: 1520 + i * 230, vx: left(150), face: -1, state: 'walk', z: 40 }));
        let phase = 0;
        act.update = (dt, t) => {
            if (phase === 0 && s.x < 200) { phase = 1; act.t = t; s.vx = STILL; s.state = 'roar'; for (const c of crew) c.vx = STILL; this.say('SNAP TO IT!', s.x - 180, GROUND_Y + 440); this.api.shake(7); }
            if (phase === 1 && t > act.t + 2.2) { phase = 2; s.vx = left(190); s.state = 'walk'; for (const c of crew) c.vx = left(190); }
            return phase === 2;
        };
        return act;
    }

    act_king() {
        const act = {};
        const m = buildWalker(3, 2, 'king');
        m.scale.setScalar(1.9);
        const c = Object.assign(this.hero('corg', { x: -870, vx: right(380), face: 1, z: 70 }), { act });
        const k = this.add(m, { act, x: -1200, vx: right(370), state: 'walk', z: 0 });
        let phase = 0, step = 0;
        act.update = (dt, t) => {
            const s = Math.floor(t / 0.55);
            if (s > step && k.vx !== STILL && Math.abs(k.x) < 900) { step = s; this.api.shake(3); }
            if (phase === 0 && k.x > -100) { phase = 1; act.t = t; k.vx = STILL; k.state = 'hiss'; this.say('HSSSSS!', k.x + 90, GROUND_Y + 420); this.api.shake(8); this.hop(c, 900, true); }
            if (phase === 1 && t > act.t + 1.1) { phase = 2; k.vx = right(430); k.state = 'walk'; c.vx = right(480); }
            return phase === 2;
        };
        return act;
    }

    act_surf() {
        const act = {};
        const ride = this.drone(act, 'f', { x: 1100, y: 150, vx: -330, yaw: 0.35 }, 190);
        const deck = () => ride.y + ride.m.userData.deck + Math.sin(this.t * ride.bob[0] + ride.bob[2]) * ride.bob[1];
        const c = Object.assign(this.hero('corg', { x: ride.x, y: deck(), z: ride.z, face: -1, riding: true, state: 'stand' }), { act });      // (stands in the middle of it, the near rotors in front of him)
        let jumped = false;
        act.update = (dt, t) => {
            if (!jumped) {
                c.x = ride.x - 47; c.y = deck();      // (his paws reach out behind his middle)
                c.state = 'stand';
                if (ride.x < -380) {
                    jumped = true; c.riding = false; c.z = 30;
                    c.vx = -260; c.vy = 700; c.grav = 2400; c.flip = 0.55;
                    this.say('WHEEE!', c.x, c.y + 120);
                    sfx.jump();
                }
            } else if (c.y <= GROUND_Y + 1) { c.state = 'walk'; c.vx = left(230); }
            return jumped;
        };
        return act;
    }

    act_saucer() {
        const act = {};
        const m = buildMothership();
        m.scale.setScalar(0.72);
        const u = m.userData;
        const s = this.add(m, { act, x: -1250, y: 230, z: -60, vx: 230, noRot: true, bob: [1.6, 22, 0], pilot: u.pilot });
        const kinds = ['box', 'tube', 'fragile', 'heavy'];
        let dropped = 0, said = false;
        act.update = (dt, t) => {
            m.rotation.set(0.12, -0.12, Math.sin(this.t * 1.3) * 0.06);
            if (u.beam) u.beam.material.opacity = 0.25 + Math.sin(this.t * 6) * 0.1;
            if (s.x > -600 + dropped * 330 && dropped < kinds.length) {
                const pk = buildPackage(kinds[dropped]);
                const p = this.add(pk, { act, x: s.x, y: s.y - 90, z: 20, vx: 60 + Math.random() * 80, vy: 100, grav: 1500, bounce: 0.5, spin: (Math.random() - 0.5) * 6, floor: GROUND_Y + 24, keepGrav: true });
                p.thud = () => sfx.thwack();
                dropped++;
            }
            if (!said && s.x > 0) { said = true; this.say('RETURN TO SENDER!', s.x + 140, s.y + 40); }
            // the parcels lie where they fell, and go off with the street
            for (const a of this.actors) if (a.act === act && a.spin && a.y <= GROUND_Y + 25 && Math.abs(a.vy) < 1) { a.spin = 0; a.vx = STILL; }
            return dropped >= kinds.length && s.x > 1100;
        };
        return act;
    }

    act_balls() {
        const act = {};
        const b = Object.assign(this.hero('bella', { x: -1000, vx: right(400), face: 1, z: 40 }), { act });
        let fired = 0, next = 0.6, stopped = false;
        act.update = (dt, t) => {
            if (!stopped && b.x > -60) { stopped = true; b.vx = 0; this.say('INCOMING!', b.x + 40, GROUND_Y + 180); }
            if (stopped && fired < 26 && t > next) {
                next = t + 0.11; fired++;
                const ball = buildTennisBall(15);
                this.add(ball, { act, x: 150 + (Math.random() - 0.5) * 1500, y: 520 + Math.random() * 200, z: -80 + Math.random() * 160, vx: STILL + (Math.random() - 0.5) * 200, vy: -200, grav: 1700, bounce: 0.62, floor: GROUND_Y + 15, keepGrav: true, spin: (Math.random() - 0.5) * 10 });
            }
            if (stopped && fired > 4 && fired < 26 && Math.random() < dt * 2) this.hop(b, 760, true);
            if (fired >= 26 && !act.leave) { act.leave = t; }
            if (act.leave && t > act.leave + 1.4) {
                b.vx = right(440);
                for (const a of this.actors) if (a.act === act && !a.hero) { a.vx = left(110); }
                return true;
            }
            return false;
        };
        return act;
    }

    act_conga() {
        const act = {};
        const n = 5;
        const line = [];
        for (let i = 0; i < n; i++) line.push(Object.assign(this.lizard(i, { x: 950 + i * 165, vx: left(200), face: -1, z: 0, state: i === 2 ? 'stalk' : 'walk' }), { act }));
        const c = Object.assign(this.hero('corg', { x: 950 + n * 165 + 20, vx: left(200), face: -1 }), { act });
        let beat = 0, said = false;
        act.update = (dt, t) => {
            // everybody hops on the beat, one after another down the line
            const k = Math.floor(t / 0.45);
            if (k > beat) {
                beat = k;
                line.forEach((l, i) => { if ((k + i) % 2 === 0) this.hop(l, 520); });
                if (k % 4 === 0) this.hop(c, 820, true);
            }
            if (!said && line[0].x < 100) { said = true; this.say('HISSSS!', line[0].x - 30, GROUND_Y + 200); }
            return c.x < -1100;
        };
        return act;
    }

    fit(m, width) {
        const box = new THREE.Box3().setFromObject(m);
        const w = box.max.x - box.min.x;
        if (w > 0) m.scale.multiplyScalar(width / w);
    }
}
