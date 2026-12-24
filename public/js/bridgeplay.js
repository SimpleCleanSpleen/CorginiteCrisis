// Level 11: the broken river bridge, in play.
//
// The street is swapped for bridge spans over the river. Now and then a hole
// is blown in it, about as wide as a perfect double jump. Drones hover in it like
// the steps of a staircase, to hop across on (the level puts them there through onGap).
// If that goes wrong, Squiggly the ferret can stretch across it (E, / or LB/L1, or tap
// his portrait), but only once every 45 seconds. The road curls up at both edges
// (LIP in bridge3d.js), and bikes use the far one as a ramp (bikeRamps in game.js).
// The holes themselves and Squiggly are in holes.js.
//
// Everything here works in play-field px (x from the left edge of the screen),
// the same units as the hero and the obstacles: world x = px - SCREEN_WIDTH / 2.
import { BRIDGE, LIP, buildBridgeSpan, buildRiver } from './bridge3d.js';
import { HoleRun } from './holes.js';
import { G } from './state.js';

// Every dog jumps like Lady Allie (hero.js), and the deck keeps scrolling toward
// them in the air, so a perfect double jump crosses ~1540 px of deck; Hercules,
// chaining Chupacabra lunges (which hold him up) after it, ~2160 px. A hole runs
// across two or three spans, and just fits on a wide screen.
export const GAP_W = [1500, 1560];
const GAP_SPACING = 1300;               // at least this much solid deck between holes

export class BridgeRun extends HoleRun {
    constructor(scene, renderer, opts) {
        super(scene, renderer);
        opts = opts || {};
        this.onGap = opts.onGap || null;
        this.river = buildRiver();
        this.group.add(this.river);
        this.spans = [];
        this.lastEnd = -1e9;    // deck position of the far edge of the last hole
        this.cursor = -2400;    // world x of the next span's left end
        this.safeTo = 2400;     // no holes before this deck position (the walk-in)
        this.seed = 1;
        this.fill();
    }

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
}
