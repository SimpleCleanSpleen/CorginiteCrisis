// Level 11: the broken river bridge, in play.
//
// The street is swapped for bridge spans over the river. Now and then a hole
// is blown in it, about as wide as a perfect double jump. Drones hover in it like
// the steps of a staircase, to hop across on (the level puts them there through onGap).
// If that goes wrong, Squiggly the ferret can stretch across it (E, / or LB/L1, or tap
// his portrait), but only once every 45 seconds. The road curls up at both edges
// (LIP in bridge3d.js), and bikes use the far one as a ramp (bikeRamps in game.js).
//
// Everything here works in play-field px (x from the left edge of the screen),
// the same units as the hero and the obstacles: world x = px - SCREEN_WIDTH / 2.
import * as THREE from 'three';
import { BRIDGE, LIP, lipRise, buildBridgeSpan, buildRiver, buildFerret, makeAssistHUD, ferretPortrait } from './bridge3d.js';
import { GROUND_Y } from './world.js';
import { sfx } from './sfx.js';
import { G } from './state.js';

// Every dog jumps like Lady Allie (hero.js), and the deck keeps scrolling toward
// them in the air, so a perfect double jump crosses ~1540 px of deck; Hercules,
// chaining Chupacabra lunges (which hold him up) after it, ~2160 px. A hole runs
// across two or three spans, and just fits on a wide screen.
export const GAP_W = [1500, 1560];
export const FERRET_COOLDOWN = 45;      // seconds
const GAP_SPACING = 1300;               // at least this much solid deck between holes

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
        this.lastEnd = -1e9;    // deck position of the far edge of the last hole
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

    // Holes are kept in deck coordinates (d0..d1: distance along the deck, fixed as
    // it scrolls); a span is cut wherever a hole crosses it.
    addSpan() {
        const L = BRIDGE.span, half = L / 2;
        const deckAt = this.cursor + this.dist;      // deck position of this span's left end
        let fresh = null;
        if (deckAt > this.safeTo && Math.random() < 0.6) {
            const d0 = deckAt + LIP.w + 10 + Math.random() * (L - LIP.w - 50);     // (room for its lip on this span: the one before is already built)
            if (d0 - this.lastEnd > GAP_SPACING) {
                const w = GAP_W[0] + Math.random() * (GAP_W[1] - GAP_W[0]);
                fresh = { d0, d1: d0 + w, bridged: false };
                this.gaps.push(fresh);
                this.lastEnd = fresh.d1;
            }
        }
        // the part of a hole crossing this span, in the span's own x (past its ends if the hole carries on)
        let gap = null;
        for (const g of this.gaps) {
            if (g.d1 <= deckAt || g.d0 >= deckAt + L) continue;
            gap = [g.d0 <= deckAt ? -half - 60 : g.d0 - deckAt - half, g.d1 >= deckAt + L ? half + 60 : g.d1 - deckAt - half];
        }
        const mid = deckAt + half, lips = [];
        for (const g of this.gaps) for (const [d, side] of [[g.d0, 1], [g.d1, -1]]) if (Math.abs(d - mid) < half + LIP.w) lips.push({ x: d - mid, s: side, w: LIP.w });
        const s = buildBridgeSpan({ gap, lips, seed: this.seed++ });
        s.position.x = this.cursor + half;
        this.group.add(s);
        this.spans.push(s);
        if (fresh && this.onGap) this.onGap(this.p0(fresh), this.p1(fresh), fresh);
        this.cursor += L;
    }

    p0(g) { return this.px(g.d0 - this.dist); }
    p1(g) { return this.px(g.d1 - this.dist); }

    // the open hole (not bridged by Squiggly) under play-field x, if any.
    // margin: how far inside the hole x has to be
    gapAt(x, margin) {
        margin = margin || 0;
        for (const g of this.gaps) if (!g.bridged && x > this.p0(g) + margin && x < this.p1(g) - margin) return g;
        return null;
    }
    // how far the road (or Squiggly) is above its usual height at x
    lift(x) {
        let y = 0;
        for (const g of this.gaps) {
            const a = x - this.p0(g), b = this.p1(g) - x;
            if (a > 0 && b > 0) return g.bridged ? LIP.h : LIP.h * Math.max(0, 1 - Math.min(a, b) / 45);
            y = Math.max(y, lipRise(a > 0 ? -b : -a));
        }
        return y;
    }
    // any hole (bridged or not) under x: for air steering
    overHole(x) {
        for (const g of this.gaps) if (!g.bridged && x > this.p0(g) && x < this.p1(g)) return true;
        return false;
    }
    // a solid spot to drop the dog back onto after a fall, or null if the hole
    // fills the whole screen (then Squiggly catches them: see rescue)
    landingX(g, w) {
        const SW = G.SCREEN_WIDTH;
        const far = this.p1(g) + 40;
        if (far < SW - w - 30) return far;
        const near = this.p0(g) - w - 40;
        return near > 0 ? near : null;
    }
    // nothing solid on screen to land on: Squiggly stretches across the hole for them
    rescue(g) {
        const fs = this.fs;
        if (fs.gap && fs.gap !== g) fs.gap.bridged = false;
        fs.mode = 'bridge'; fs.gap = g; fs.cool = 0;
        g.bridged = true;
        sfx.squiggly('stretch');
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
        }
        // a hole is gone once its far edge is off the left of the screen
        this.gaps = this.gaps.filter(g => this.p1(g) > -400);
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
            f.scale.setScalar(0.75);
            fs.x += 950 * dtSec;
            const near = this.p0(fs.gap) - 10;
            fs.x = Math.min(fs.x, near);
            f.userData.stepped = 950 * dtSec + dx;
            f.position.set(fs.x - this.halfW, GROUND_Y + this.lift(fs.x), 6);
            f.rotation.set(0, 0, 0);
            f.userData.update(dtSec, 'run');
            if (fs.x >= near) { fs.mode = 'bridge'; fs.gap.bridged = true; sfx.squiggly('stretch'); }
            if (!this.gaps.includes(fs.gap)) fs.mode = 'home';
        } else if (fs.mode === 'bridge') {
            const g = fs.gap;
            f.scale.setScalar(1);
            const a = this.p0(g), b = this.p1(g);
            f.position.set(a - 10 - this.halfW, GROUND_Y + LIP.h, 6);
            f.userData.span = b - a + 26;
            f.userData.update(dtSec, 'stretch');
            // let go once the dog is well past (or the hole has gone off screen)
            if (b < hx - 160 || b < -40 || !this.gaps.includes(g)) { fs.mode = 'home'; g.bridged = false; fs.x = a - this.halfW; }
        } else if (fs.mode === 'home') {
            // scampers back and hops up on the dog
            f.rotation.set(0, 0, 0);
            const tx = hero ? hero.model.position.x : 0;
            f.userData.stepped = Math.abs((tx < f.position.x ? -900 : 900) * dtSec + dx);
            f.userData.update(dtSec, 'run');
            f.scale.setScalar(0.75);
            f.position.y = GROUND_Y + this.lift(this.px(f.position.x));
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
