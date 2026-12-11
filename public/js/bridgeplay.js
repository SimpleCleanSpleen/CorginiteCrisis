// Level 11: the broken river bridge, in play.
//
// The street is swapped for bridge spans over the river. Now and then a span
// has a hole blown in it, too wide for any dog's double jump. Usually a
// drone hovers in the hole to hop on (the level spawns those through onGap);
// otherwise Squiggly the ferret can stretch across it (E, / or LB/L1, or tap
// his portrait), once every 15 seconds.
//
// Everything here works in play-field px (x from the left edge of the screen),
// the same units as the hero and the obstacles: world x = px - SCREEN_WIDTH / 2.
import * as THREE from 'three';
import { BRIDGE, buildBridgeSpan, buildRiver, buildFerret, makeAssistHUD, ferretPortrait } from './bridge3d.js';
import { GROUND_Y } from './world.js';
import { sfx } from './sfx.js';
import { G } from './state.js';

export const GAP_W = [640, 700];        // too wide to double jump (air steering drops to AIR_GRIP over a hole)
export const AIR_GRIP = 0.15;
export const FERRET_COOLDOWN = 15;      // seconds
const SCROLL_PX_S = 2.8 * 1.15 * 60;    // how fast the deck goes by (world.update's speed)
const GAP_WINDOW = FERRET_COOLDOWN * SCROLL_PX_S;   // no more than 2 holes in this much deck
const GAP_SPACING = 1300;               // and never two right next to each other

export class BridgeRun {
    constructor(scene, renderer, opts) {
        opts = opts || {};
        this.scene = scene;
        this.onGap = opts.onGap || null;
        this.group = new THREE.Group();
        scene.add(this.group);
        this.river = buildRiver();
        this.group.add(this.river);
        this.spans = [];
        this.gaps = [];
        this.recent = [];       // deck positions of recent holes
        this.dist = 0;          // how far the deck has scrolled
        this.cursor = -2400;    // world x of the next span's left end
        this.safeTo = 2400;     // no holes before this deck position (the walk-in)
        this.seed = 1;
        this.fill();
        // Squiggly
        this.ferret = buildFerret();
        this.group.add(this.ferret);
        this.fs = { mode: 'ride', cool: FERRET_COOLDOWN, gap: null, x: 0 };
        let face = '';
        try { face = ferretPortrait(renderer); } catch (e) { /* the ring still works without a face */ }
        this.hud = makeAssistHUD(face, 'E');
        this.hud.style.pointerEvents = 'auto';
        this.hud.style.cursor = 'pointer';
        this.hud.style.zIndex = '40';
        this.hud.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); this.call(); });
        this.hud.addEventListener('touchstart', (e) => { e.stopPropagation(); }, { passive: true });
        // under the hearts (top right), scaled with the rest of the HUD
        Object.assign(this.hud.style, { left: 'auto', bottom: 'auto', top: '92px', right: '34px' });
        (document.getElementById('ui-root') || document.body).appendChild(this.hud);
        this.hero = null;
    }

    get halfW() { return (G.SCREEN_WIDTH || 1600) / 2; }
    px(worldX) { return worldX + this.halfW; }

    fill() {
        const reach = this.halfW + BRIDGE.span * 2.5;
        while (this.cursor < reach) this.addSpan();
    }

    addSpan() {
        const L = BRIDGE.span, half = L / 2;
        const deckAt = this.cursor + this.dist;      // deck position of this span's left end
        let gap = null;
        const inWindow = this.recent.filter(d => d > deckAt - GAP_WINDOW).length;
        const last = this.recent.length ? this.recent[this.recent.length - 1] : -1e9;
        if (deckAt > this.safeTo && inWindow < 2 && deckAt - last > GAP_SPACING && Math.random() < 0.6) {
            const w = GAP_W[0] + Math.random() * (GAP_W[1] - GAP_W[0]);
            const room = half - w / 2 - 30;
            const c = (Math.random() * 2 - 1) * room;
            gap = [c - w / 2, c + w / 2];
            this.recent.push(deckAt + half + c);
            if (this.recent.length > 6) this.recent.shift();
        }
        const s = buildBridgeSpan({ gap, seed: this.seed++ });
        s.position.x = this.cursor + half;
        this.group.add(s);
        this.spans.push(s);
        if (gap) {
            const g = { span: s, a: gap[0], b: gap[1], bridged: false };
            this.gaps.push(g);
            if (this.onGap) this.onGap(this.p0(g), this.p1(g), g);
        }
        this.cursor += L;
    }

    p0(g) { return this.px(g.span.position.x + g.a); }
    p1(g) { return this.px(g.span.position.x + g.b); }

    // the open hole (not bridged by Squiggly) under play-field x, if any.
    // margin: how far inside the hole x has to be
    gapAt(x, margin) {
        margin = margin || 0;
        for (const g of this.gaps) if (!g.bridged && x > this.p0(g) + margin && x < this.p1(g) - margin) return g;
        return null;
    }
    // any hole (bridged or not) under x: for air steering
    overHole(x) {
        for (const g of this.gaps) if (!g.bridged && x > this.p0(g) && x < this.p1(g)) return true;
        return false;
    }
    // a solid spot to drop the dog back onto after a fall
    landingX(g, w) {
        const SW = G.SCREEN_WIDTH;
        const far = this.p1(g) + 40;
        if (far < SW - w - 30) return far;
        const near = this.p0(g) - w - 40;
        return near > 0 ? near : 60;
    }

    // Squiggly, to the rescue. Returns true if he went.
    call() {
        sfx.unlock();
        if (this.fs.mode !== 'ride' || this.fs.cool < FERRET_COOLDOWN || !this.hero) { sfx.squiggly('chat'); return false; }
        const hx = this.hero.x + this.hero.w / 2;
        // the hole the dog is over or the next one ahead that's on screen
        let best = null;
        for (const g of this.gaps) {
            if (g.bridged) continue;
            const a = this.p0(g), b = this.p1(g);
            if (b < hx - 20 || a > G.SCREEN_WIDTH + 60) continue;
            if (!best || a < this.p0(best)) best = g;
        }
        if (!best) { sfx.squiggly('chat'); return false; }
        const fs = this.fs;
        fs.mode = 'dash'; fs.gap = best; fs.cool = 0; fs.x = hx;
        sfx.squiggly('go');
        return true;
    }

    // dx: world units scrolled this frame. hero: the Hero (play-field px)
    update(dx, dtSec, hero) {
        this.hero = hero;
        this.dist += dx;
        for (const s of this.spans) s.position.x -= dx;
        this.cursor -= dx;
        while (this.spans.length && this.spans[0].position.x < -this.halfW - BRIDGE.span) {
            const s = this.spans.shift();
            this.group.remove(s);
            s.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
            this.gaps = this.gaps.filter(g => g.span !== s);
        }
        this.fill();
        this.river.userData.update(dtSec, dx);
        this.updateFerret(dx, dtSec, hero);
    }

    updateFerret(dx, dtSec, hero) {
        const fs = this.fs, f = this.ferret;
        if (fs.mode === 'ride' && fs.cool < FERRET_COOLDOWN && fs.cool + dtSec >= FERRET_COOLDOWN) sfx.squiggly('ready');
        fs.cool = Math.min(FERRET_COOLDOWN, fs.cool + dtSec);   // runs from the moment he's called
        const hx = hero ? hero.x + hero.w / 2 : 100;
        if (fs.mode === 'ride') {
            // perched on the dog's back
            f.visible = !!hero && hero.model && hero.model.visible !== false;
            if (hero) {
                const back = hero.model.position;
                f.position.set(back.x - hero.facing * hero.w * 0.12, back.y + hero.h * 0.62, back.z + 12);
                f.scale.setScalar(0.5 * Math.max(0.8, hero.w / 145));
                f.rotation.set(0, hero.facing > 0 ? -0.3 : Math.PI + 0.3, 0);
            }
            f.userData.update(dtSec, 'idle');
        } else if (fs.mode === 'dash') {
            f.visible = true;
            f.scale.setScalar(1);
            fs.x += 950 * dtSec;
            const near = this.p0(fs.gap) - 10;
            fs.x = Math.min(fs.x, near);
            f.position.set(fs.x - this.halfW, GROUND_Y, 6);
            f.rotation.set(0, 0, 0);
            f.userData.update(dtSec, 'run');
            if (fs.x >= near) { fs.mode = 'bridge'; fs.gap.bridged = true; sfx.squiggly('stretch'); }
            if (!this.gaps.includes(fs.gap)) fs.mode = 'home';
        } else if (fs.mode === 'bridge') {
            const g = fs.gap;
            const a = this.p0(g), b = this.p1(g);
            f.position.set(a - 10 - this.halfW, GROUND_Y, 6);
            f.userData.span = b - a + 26;
            f.userData.update(dtSec, 'stretch');
            // let go once the dog is well past (or the hole has gone off screen)
            if (b < hx - 160 || b < -40 || !this.gaps.includes(g)) { fs.mode = 'home'; g.bridged = false; fs.x = a - this.halfW; }
        } else if (fs.mode === 'home') {
            // scampers back and hops up on the dog
            f.rotation.set(0, 0, 0);
            f.userData.update(dtSec, 'run');
            const tx = hero ? hero.model.position.x : 0;
            f.scale.setScalar(1);
            f.position.y = GROUND_Y;
            const d = tx - f.position.x;
            f.position.x += Math.sign(d) * Math.min(Math.abs(d), 900 * dtSec);
            f.rotation.y = d < 0 ? Math.PI : 0;
            if (Math.abs(d) < 30) { fs.mode = 'ride'; sfx.squiggly('happy'); }
        }
        this.hud.set(fs.cool / FERRET_COOLDOWN);
    }

    dispose() {
        this.hud.remove();
        this.scene.remove(this.group);
        this.group.traverse(o => {
            if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
        });
    }
}
