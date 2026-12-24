// Holes in the road, and Squiggly the ferret, who stretches across them: what the broken
// bridge (level 11, bridgeplay.js) and the snakes' road (levels 16 and 17, snakes.js) share.
//
// Everything here works in play-field px (x from the left edge of the screen),
// the same units as the hero and the obstacles: world x = px - SCREEN_WIDTH / 2.
import * as THREE from 'three';
import { LIP, lipRise, buildFerret, makeAssistHUD, ferretPortrait } from './bridge3d.js';
import { GROUND_Y } from './world.js';
import { sfx } from './sfx.js';
import { G } from './state.js';

export const FERRET_COOLDOWN = 45;      // seconds

export class HoleRun {
    // lip: how far the road curls up at the edge of a hole { w, h }. alone: Squiggly isn't here.
    constructor(scene, renderer, lip, alone) {
        this.scene = scene;
        this.lip = lip || LIP;
        this.group = new THREE.Group();
        scene.add(this.group);
        // the holes, in road coordinates: d0..d1 is the distance along the road, fixed as it scrolls
        this.gaps = [];
        this.dist = 0;          // how far the road has scrolled
        this.hero = null;
        if (alone) return;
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
    }

    get halfW() { return (G.SCREEN_WIDTH || 1600) / 2; }
    px(worldX) { return worldX + this.halfW; }

    p0(g) { return this.px(g.d0 - this.dist); }
    p1(g) { return this.px(g.d1 - this.dist); }

    // the open hole (not bridged by Squiggly) under play-field x, if any.
    // margin: how far inside the hole x has to be
    gapAt(x, margin) {
        margin = margin || 0;
        for (const g of this.gaps) if (!g.bridged && x > this.p0(g) + margin && x < this.p1(g) - margin) return g;
        return null;
    }
    rise(d) { const { w, h } = this.lip; return lipRise(d, w) * h / LIP.h; }
    // how far the road (or Squiggly) is above its usual height at x
    lift(x) {
        let y = 0;
        for (const g of this.gaps) {
            const a = x - this.p0(g), b = this.p1(g) - x;
            if (a > 0 && b > 0) return g.bridged ? this.lip.h : this.lip.h * Math.max(0, 1 - Math.min(a, b) / 45);
            y = Math.max(y, this.rise(a > 0 ? -b : -a));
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
        if (!fs) return;
        if (fs.gap && fs.gap !== g) fs.gap.bridged = false;
        fs.mode = 'bridge'; fs.gap = g; fs.cool = 0;
        g.bridged = true;
        sfx.squiggly('stretch');
    }

    // Squiggly, to the rescue. Returns true if he went.
    call() {
        sfx.unlock();
        if (!this.fs) return false;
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

    updateFerret(dx, dtSec, hero) {
        const fs = this.fs, f = this.ferret;
        if (!fs) return;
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
            f.position.set(a - 10 - this.halfW, GROUND_Y + this.lip.h, 6);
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
        if (this.hud) this.hud.remove();
        this.scene.remove(this.group);
        this.group.traverse(o => {
            if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
        });
    }
}
