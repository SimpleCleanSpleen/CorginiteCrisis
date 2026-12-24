// Walking about freely on the overworld maps (overworld.js and undermaps.js use this):
//   Roam      where the dogs can and can't go, and the way from one place to another
//   Barrier   what keeps you out of a part of the map until its first level is open
//   buildStop the mailbox that stands for a level (or a set of drills)
//   MapStick  the joystick on touch screens
import * as THREE from 'three';
import { toon, noOutline, basic, G, S, B, Cy, Co, Rod, Tor, addOutlines, disposeModel } from './toon.js';
import { hasRig } from './rigged.js';
import { buildMailTruck, buildWalker, buildSphynx, bubbleTexture } from './models.js';

const CELL = 40;            // the squares the way-finding works in
const BODY = 34;            // how much room a dog needs to either side
const ROAD = 44;            // a road is always clear this far either side of its middle, even over water
const SHORE = 46;           // how far they keep from the water

export class Roam {
    // map: { onLand(x, z), allPts (points along the roads), solids: [{ x, z, hx, hz, h }] }
    constructor(map) {
        this.map = map;
        this.barriers = [];
        this.holes = [];            // functions (x, z) -> true where the way is broken
        const xs = [], zs = [];
        for (const k of Object.keys(map.coasts)) for (const [x, z] of map.coasts[k]) { xs.push(x); zs.push(z); }
        for (const p of map.allPts) { xs.push(p.x); zs.push(p.z); }
        this.x0 = Math.min(...xs); this.z0 = Math.min(...zs);
        this.nx = Math.ceil((Math.max(...xs) - this.x0) / CELL) + 1;
        this.nz = Math.ceil((Math.max(...zs) - this.z0) / CELL) + 1;
        // road points and solid things, by big square, so that only the ones nearby are looked at
        this.near = new Map();
        const put = (kind, o, x0, x1, z0, z1) => {
            for (let i = Math.floor(x0 / 300); i <= Math.floor(x1 / 300); i++) for (let j = Math.floor(z0 / 300); j <= Math.floor(z1 / 300); j++) {
                const k = i * 1000 + j;
                if (!this.near.has(k)) this.near.set(k, { road: [], solid: [] });
                this.near.get(k)[kind].push(o);
            }
        };
        for (const p of map.allPts) put('road', p, p.x - ROAD, p.x + ROAD, p.z - ROAD, p.z + ROAD);
        for (const s of map.solids) put('solid', s, s.x - s.hx - 80, s.x + s.hx + 80, s.z - s.hz - 80, s.z + s.hz + 80);
        this.still = new Uint8Array(this.nx * this.nz);         // 1: never any way through here
        for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) if (!this.clear(this.x0 + i * CELL, this.z0 + j * CELL)) this.still[j * this.nx + i] = 1;
        this.refresh();
    }
    around(x, z) { return this.near.get(Math.floor(x / 300) * 1000 + Math.floor(z / 300)); }
    onRoad(x, z) { const n = this.around(x, z); return !!n && n.road.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < ROAD * ROAD); }
    // clear of the water and of everything that never moves
    clear(x, z) {
        const n = this.around(x, z), M = this.map;
        if (n) for (const s of n.solid) {
            const dx = Math.max(0, Math.abs(x - s.x) - s.hx), dz = Math.max(0, Math.abs(z - s.z) - s.hz);
            if (dx * dx + dz * dz < BODY * BODY) return false;
        }
        if (this.onRoad(x, z)) return true;
        return !!M.onLand(x, z) && !!M.onLand(x + SHORE, z) && !!M.onLand(x - SHORE, z) && !!M.onLand(x, z + SHORE) && !!M.onLand(x, z - SHORE);
    }
    shut(x, z) { return this.holes.some(f => f(x, z)) || this.barriers.some(b => b.blocks(x, z)); }
    free(x, z) { return !this.shut(x, z) && this.clear(x, z); }
    // call when a barrier opens or shuts
    refresh() { this.squares = null; }
    // the squares with no way through just now, worked out when they're next needed
    get grid() {
        if (this.squares) return this.squares;
        const grid = this.squares = this.still.slice();
        for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) {
            const k = j * this.nx + i;
            if (!grid[k] && this.shut(this.x0 + i * CELL, this.z0 + j * CELL)) grid[k] = 1;
        }
        return grid;
    }
    // from (x, z), a step of (dx, dz): round corners and along walls rather than stopping dead
    step(x, z, dx, dz) {
        const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 12));
        dx /= n; dz /= n;
        for (let i = 0; i < n; i++) {
            let moved = false;
            for (const a of [0, 0.35, -0.35, 0.75, -0.75, 1.15, -1.15]) {
                const c = Math.cos(a), s = Math.sin(a), k = a ? c : 1, ux = (dx * c - dz * s) * k, uz = (dx * s + dz * c) * k;
                if (!this.free(x + ux, z + uz)) continue;
                x += ux; z += uz; moved = true;
                break;
            }
            if (!moved) break;
        }
        return [x, z];
    }
    // the nearest place to (x, z) where a dog can stand
    settle(x, z) {
        if (this.free(x, z)) return [x, z];
        for (let r = 20; r < 1200; r += 20) for (let k = 0; k < 20; k++) {
            const a = k / 20 * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
            if (this.free(px, pz)) return [px, pz];
        }
        return [x, z];
    }
    cellAt(x, z) {
        const i = Math.round((x - this.x0) / CELL), j = Math.round((z - this.z0) / CELL);
        let best = -1, bd = 1e9;
        for (let r = 0; r <= 3; r++) {
            for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
                const p = i + a, q = j + b;
                if (Math.max(Math.abs(a), Math.abs(b)) !== r || p < 0 || q < 0 || p >= this.nx || q >= this.nz || this.grid[q * this.nx + p]) continue;
                const d = Math.hypot(this.x0 + p * CELL - x, this.z0 + q * CELL - z);
                if (d < bd) { bd = d; best = q * this.nx + p; }
            }
            if (best >= 0) break;
        }
        return best;
    }
    // straight across, with nothing in the way?
    sees(a, b) {
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 16);
        for (let i = 1; i < n; i++) if (!this.free(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false;
        return true;
    }
    // the way from one place to another (A*): a list of corners, or null if there's none.
    // near: if there's no way there, go as close as you can
    way(from, to, near) {
        const s = this.cellAt(...from), t = this.cellAt(...to), nx = this.nx, N = nx * this.nz;
        if (s < 0 || (t < 0 && !near)) return null;
        const tx = (to[0] - this.x0) / CELL, tz = (to[1] - this.z0) / CELL;
        const cost = new Float32Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
        const rest = (k) => { const a = Math.abs(k % nx - tx), b = Math.abs(((k / nx) | 0) - tz); return Math.max(a, b) + 0.414 * Math.min(a, b); };
        const heap = [[rest(s), s]];
        const push = (v) => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= v[0]) break; heap[i] = heap[p]; i = p; } heap[i] = v; };
        const pop = () => {
            const top = heap[0], v = heap.pop();
            if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= v[0]) break; heap[i] = heap[c]; i = c; } heap[i] = v; }
            return top;
        };
        cost[s] = 0;
        let end = -1, close = s, cd = rest(s);
        while (heap.length) {
            const k = pop()[1];
            if (done[k]) continue;
            done[k] = 1;
            if (k === t) { end = k; break; }
            const d = rest(k);
            if (d < cd) { cd = d; close = k; }
            const i = k % nx, j = (k / nx) | 0;
            for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
                const p = i + a, q = j + b;
                if ((!a && !b) || p < 0 || q < 0 || p >= nx || q >= this.nz) continue;
                const m = q * nx + p;
                if (this.grid[m] || done[m] || (a && b && (this.grid[j * nx + p] || this.grid[q * nx + i]))) continue;
                const c = cost[k] + (a && b ? 1.414 : 1);
                if (c < cost[m]) { cost[m] = c; prev[m] = k; push([c + rest(m), m]); }
            }
        }
        const there = end >= 0;
        if (!there) { if (!near) return null; end = close; }
        const cells = [];
        for (let k = end; k >= 0; k = prev[k]) cells.unshift([this.x0 + (k % nx) * CELL, this.z0 + ((k / nx) | 0) * CELL]);
        cells[0] = from;
        if (there && this.free(...to)) cells.push(to);
        // cut the corners that needn't be there
        const out = [cells[0]];
        for (let i = 0; i < cells.length - 1;) {
            let j = Math.min(cells.length - 1, i + 40);
            while (j > i + 1 && !this.sees(cells[i], cells[j])) j--;
            out.push(cells[j]);
            i = j;
        }
        return out;
    }
}

// ---------------------------------------------------------------- the barriers
// A line across the land that shuts off everything past it. Where a road goes through, there's
// something bigger in the way. kind: 'post' (the mail service's roadblocks: sawhorses, cones, and a
// truck with two lizards across the road), 'cat' and 'tomb' (a broken stone wall: Cleocatra asleep
// in the gap, or the shut door of the tombs)
export class Barrier {
    constructor(map, def) {
        Object.assign(this, def);           // id, after (the level that opens it), needs (a stop behind it), kind, line, gate [x, z]
        this.map = map;
        this.open = false;
        this.root = new THREE.Group();
        this.root.userData.barrier = def.id;
        this.actors = [];                   // whoever stands in the gate, and how they leave: { o, vx, vz, down }
        map.scene.add(this.root);
        // which way the road runs through the gate
        const near = map.allPts.slice().sort((a, b) => Math.hypot(a.x - this.gate[0], a.z - this.gate[1]) - Math.hypot(b.x - this.gate[0], b.z - this.gate[1]))[0];
        if (near) this.gate = [near.x, near.z];
    }
    blocks(x, z) {
        if (this.open) return false;
        for (let i = 0; i < this.line.length - 1; i++) {
            const [ax, az] = this.line[i], [bx, bz] = this.line[i + 1], dx = bx - ax, dz = bz - az;
            if (x < Math.min(ax, bx) - 70 || x > Math.max(ax, bx) + 70 || z < Math.min(az, bz) - 70 || z > Math.max(az, bz) + 70) continue;
            const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
            if (Math.hypot(ax + dx * t - x, az + dz * t - z) < 70) return true;
        }
        return false;
    }
    // (once all the scenery is standing, so that nothing is put inside a building)
    build() {
        const M = this.map, still = new THREE.Group(), stone = this.kind !== 'post', step = stone ? 118 : 128;
        let n = 0;
        for (let i = 0; i < this.line.length - 1; i++) {
            const [ax, az] = this.line[i], [bx, bz] = this.line[i + 1], L = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax);
            for (let s = step / 2; s < L; s += step) {
                const x = ax + (bx - ax) * s / L, z = az + (bz - az) * s / L;
                if (Math.hypot(x - this.gate[0], z - this.gate[1]) < (stone ? 200 : 172)) { this.dir = ry; continue; }
                if (!M.onLand(x, z) || M.solids.some(o => Math.abs(x - o.x) < o.hx + 24 && Math.abs(z - o.z) < o.hz + 14)) continue;
                const p = stone ? stoneBlock(n) : n % 4 === 3 ? cones() : sawhorse(n % 8 === 1);
                p.position.set(x, M.groundY(x, z), z);
                p.rotation.y = ry + (stone ? (n * 7 % 5 - 2) * 0.03 : 0);
                still.add(p);
                n++;
            }
        }
        this.root.add(M.merge(still));
        const [gx, gz] = this.gate, y = M.groundY(gx, gz), ry = this.dir || 0, ux = Math.cos(ry), uz = -Math.sin(ry);
        const add = (o, along, out, turn, go) => {
            const w = new THREE.Group();
            w.add(o);
            w.position.set(gx + ux * along - uz * out, y, gz + uz * along + ux * out);
            w.rotation.y = ry + turn;
            this.root.add(w);
            this.actors.push({ w, o, x: w.position.x, z: w.position.z, ry: w.rotation.y, ...go });
            return w;
        };
        if (this.kind === 'post') {
            const t = buildMailTruck(true);
            delete t.userData.update;
            t.scale.setScalar(0.66);
            const box = new THREE.Box3().setFromObject(t);
            t.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, 0);
            add(t, 0, 0, 0, { v: -620, hold: 0.7 });
            // (one on each side of the truck, looking out for dogs)
            for (const s of [-1, 1]) {
                const g = buildWalker(s > 0 ? 1 : 3, s > 0 ? 2 : 0), b = new THREE.Box3().setFromObject(g), k = 150 / (b.max.y - b.min.y);
                g.scale.multiplyScalar(k);
                g.position.y = -b.min.y * k;
                add(g, s * 168, 66, -Math.PI / 2, { v: 330, dir: s, hold: s > 0 ? 0.2 : 0, walks: true });
            }
        } else if (this.kind === 'cat') {
            add(this.sleeper(), 0, 0, Math.PI, { v: 420, dir: -1, hold: 0.8, walks: true, cat: true });
            const z = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture('Zzz...', 'boss'), transparent: true, depthWrite: false }));
            z.scale.set(170, 106, 1);
            z.position.set(gx - 130, y + 260, gz);
            this.root.add(z);
            this.zzz = z;
        } else {
            const door = new THREE.Group();
            B(door, 0xB98A5A, 330, 200, 46, 0, 100, 0);
            for (const s of [-1, 1]) { B(door, 0xE2BF88, 60, 240, 80, s * 180, 120, 0); B(door, 0x2F5DA8, 64, 16, 84, s * 180, 214, 0); }
            B(door, 0xE8B84A, 14, 190, 52, 0, 98, 0);
            for (const s of [-1, 1]) Tor(door, 0xE8B84A, 20, 5, s * 40, 96, 27);
            const eye = S(door, 0xE8B84A, 34, 20, 6, 0, 170, 26); S(eye, 0x3A2222, 0.36, 0.7, 1.3, 0, 0, 0);
            addOutlines(door);
            add(door, 0, 0, 0, { down: 260 });
        }
    }
    sleeper() {
        this.real = hasRig('sphynx');
        const c = buildSphynx(), b = new THREE.Box3().setFromObject(c);
        c.scale.multiplyScalar(300 / (b.max.x - b.min.x));
        return c;
    }
    // how: 'show' plays the opening, otherwise it's simply open (or shut)
    set(open, how) {
        this.open = open;
        this.t = open && how === 'show' ? 0 : open ? 99 : -1;
        this.pose(0);
    }
    get opening() { return this.t >= 0 && this.t < 3.2; }
    update(dt) {
        if (this.t >= 99) return;
        // (Cleocatra's model may only come in after the map is built)
        if (this.kind === 'cat' && !this.real && hasRig('sphynx')) { const a = this.actors[0]; a.w.remove(a.o); disposeModel(a.o); a.o = this.sleeper(); a.w.add(a.o); }
        if (this.t >= 0) this.t = this.t + dt > 3.2 ? 99 : this.t + dt;
        this.pose(dt);
    }
    pose(dt) {
        const t = this.t;
        this.root.visible = t < 99;
        if (!this.root.visible) return;
        // the rest of it goes into the ground, shaking
        const sink = t < 0.9 ? 0 : (t - 0.9) / 1.8, line = this.root.children[0];
        line.position.y = -170 * Math.min(1, sink) ** 2;
        line.position.x = t > 0.7 && sink < 1 ? Math.sin(t * 70) * 3 : 0;
        for (const a of this.actors) {
            const k = Math.max(0, t - (a.hold || 0)), d = a.v ? a.v * k * Math.min(1, k * 1.4) * (a.dir || 1) : 0;
            const ux = Math.cos(this.dir || 0), uz = -Math.sin(this.dir || 0);
            a.w.position.x = a.x + ux * d; a.w.position.z = a.z + uz * d;
            if (a.down) a.w.position.y = this.map.groundY(...this.gate) - Math.min(1, Math.max(0, t) / 2.2) * a.down;
            a.w.visible = !a.v || k < 1.9;
            if (a.walks && a.o.userData.update) {
                const go = k > 0;
                a.w.rotation.y = go ? (this.dir || 0) + (a.dir < 0 ? Math.PI : 0) : a.ry;
                a.o.userData.stepped = go ? a.v * dt : null;
                a.o.userData.update(dt, go ? 'walk' : a.cat ? 'crouch' : 'stand');
            }
        }
        if (this.zzz) { this.zzz.visible = t < 0.3; const s = 1 + Math.sin(performance.now() / 500) * 0.08; this.zzz.scale.set(170 * s, 106 * s, 1); }
    }
}
function sawhorse(sign) {
    const g = new THREE.Group();
    for (const s of [-1, 1]) for (const d of [-1, 1]) Rod(g, 0x8D6A55, 3.5, [s * 44, 0, d * 17], [s * 44, 62, d * 3]);
    for (const y of [54, 28]) for (let i = 0; i < 6; i++) B(g, i % 2 ? 0xFFF8EA : 0xC9445A, 19, 16, 6, -47 + i * 19, y, 9);
    if (sign) { B(g, 0x5E8C7C, 62, 40, 5, 0, 92, 0); B(g, 0xFFF8EA, 50, 7, 6, 0, 99, 0); B(g, 0xFFF8EA, 38, 7, 6, 0, 85, 0); B(g, 0x8D6A55, 6, 30, 5, 0, 62, 0); }
    return addOutlines(g);
}
function cones() {
    const g = new THREE.Group();
    for (const x of [-38, 0, 38]) { B(g, 0x5E2C2C, 26, 4, 26, x, 2, 0); Co(g, 0xE07A3F, 11, 44, x, 25, 0); Cy(g, 0xFFF8EA, 5.6, 7.4, 8, x, 24, 0, 12); }
    return addOutlines(g);
}
function stoneBlock(n) {
    const g = new THREE.Group(), c = [0xE2BF88, 0xD6AE76, 0xEACB98][n % 3], h = [96, 70, 112, 84, 58][n % 5];
    B(g, c, 122, h * 0.55, 62, 0, h * 0.27, 0);
    B(g, [0xD6AE76, 0xEACB98, 0xE2BF88][n % 3], 70 + n % 3 * 18, h * 0.45, 56, (n % 4 - 1.5) * 14, h * 0.77, 0);
    if (n % 3 === 0) B(g, 0xCFA56C, 30, 22, 30, 40, 11, 52).rotation.y = 0.5;
    return addOutlines(g);
}

// ---------------------------------------------------------------- a level's mailbox
// Flag up: something to do. Flag down: done, and it's the colour of your medal. Chained: locked.
// label: a texture with its number. Returns { g, set(state, color), hits }
export function buildStop(label, drill) {
    const g = new THREE.Group(), k = drill ? 0.82 : 1;
    const mat = toon(0xD9646B, { unique: true }), dark = toon(0x6B4B44);
    Cy(g, dark, 40, 46, 10, 0, 5, 0, 20);
    B(g, 0x9B6A4C, 18, 96, 18, 0, 52, 0);
    const box = G(g, 0, 98, 0);
    box.rotation.y = 0.32;
    B(box, mat, 84, 46, 104, 0, 24, 0);
    const top = Cy(box, mat, 42, 42, 104, 0, 47, 0, 24); top.rotation.x = Math.PI / 2;
    // its door, with the number on it
    const door = Cy(box, 0xFFF1CE, 37, 37, 7, 0, 46, 52, 24); door.rotation.x = Math.PI / 2;
    B(box, 0xFFF1CE, 74, 42, 7, 0, 24, 52);
    const num = new THREE.Mesh(new THREE.PlaneGeometry(76, 76), noOutline(basic(0xffffff, { map: label, transparent: true, depthWrite: false })));
    num.position.set(0, 38, 57);
    box.add(num);
    const flag = G(box, 46, 40, 6);
    B(flag, 0x8D4645, 6, 62, 7, 0, 28, 0);
    B(flag, 0xE8B84A, 7, 26, 38, 0, 48, -18);
    // the chains and the padlock
    const chain = G(box), IRON = 0x7C7680;
    for (const s of [-1, 1]) {
        for (let i = 0; i < 8; i++) { const l = Tor(chain, IRON, 8, 2.6, s * (-44 + i * 12.6), 6 + i * 10.6, 60); l.rotation.set(0, i % 2 ? 0.9 : 0, s * 0.7); l.scale.x = 1.35; }
    }
    B(chain, 0xD9A83E, 28, 24, 12, 0, 34, 66);
    Tor(chain, 0xB9B4BC, 9, 3, 0, 47, 66, Math.PI);
    S(chain, 0x3A2222, 3.5, 5, 2, 0, 34, 73);
    addOutlines(g);
    g.scale.setScalar(k * 1.12);
    let up = 0, want = 0;
    return {
        g, mat, flag,
        set(st, color) { mat.color.setHex(color); chain.visible = !st.open && !st.soon; num.material.opacity = st.open ? 1 : 0.55; want = st.open && !st.cleared && !st.soon ? 0 : 1; up = want; flag.rotation.x = up * -1.5; },
        // near: the pack is standing by it
        update(t, near) {
            box.rotation.z = near ? Math.sin(t * 9) * 0.035 : 0;
            box.position.y = 98 + (want === 0 ? Math.abs(Math.sin(t * 3)) * 7 : 0);
        },
    };
}

// ---------------------------------------------------------------- the joystick
// value: { x, y } from -1 to 1 (y down the screen)
export class MapStick {
    constructor(el) {
        this.el = el;
        this.knob = el && el.querySelector('.knob');
        this.value = { x: 0, y: 0 };
        this.id = null;
        if (!el) return;
        const off = this.off = new AbortController(), o = { signal: off.signal };
        const at = (e) => {
            const r = el.getBoundingClientRect(), R = Math.min(r.width, r.height) / 2;
            let x = (e.clientX - r.left - r.width / 2) / R, y = (e.clientY - r.top - r.height / 2) / R;
            if (window.isPortraitDevice) [x, y] = [y, -x];       // (held upright, the whole game is turned round)
            const d = Math.hypot(x, y), k = d > 0.85 ? 0.85 / d : 1;
            this.knob.style.transform = `translate(calc(-50% + ${x * k * 50}cqw), calc(-50% + ${y * k * 50}cqw))`;
            const f = d < 0.16 ? 0 : Math.min(1, d / 0.75) / d;
            this.value = { x: x * f, y: y * f };
        };
        el.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); this.id = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } at(e); el.classList.add('held'); }, o);
        el.addEventListener('pointermove', (e) => { if (e.pointerId === this.id) { e.stopPropagation(); at(e); } }, o);
        for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, (e) => { if (e.pointerId === this.id) { if (k !== 'lostpointercapture') e.stopPropagation(); this.rest(); } }, o);
    }
    rest() { this.id = null; this.value = { x: 0, y: 0 }; if (this.knob) this.knob.style.transform = 'translate(-50%, -50%)'; if (this.el) this.el.classList.remove('held'); }
    dispose() { this.rest(); if (this.off) this.off.abort(); }
}

// ---------------------------------------------------------------- seeing the dogs behind buildings
// Scenery drawn with seeThrough(material) gets a hole in it round the leader whenever it's in the way.
export const peek = { value: new THREE.Vector4(0, 0, 1, 0) };       // where on the screen (pixels), how far, and how big
const HOLE = `
    if (uPeek.w > 1.0 && gl_FragCoord.z < uPeek.z) {
        float d = distance(gl_FragCoord.xy, uPeek.xy) / uPeek.w;
        if (d < 0.86 || (d < 1.0 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0)) discard;
    }`;
const holed = new WeakMap();
export function seeThrough(m) {
    if (holed.has(m)) return holed.get(m);
    const c = m.clone();
    c.userData = { ...m.userData, cached: false };
    const cut = (src) => 'uniform vec4 uPeek;\n' + src.replace('void main() {', 'void main() {' + HOLE);
    if (c.isShaderMaterial) { c.uniforms.uPeek = peek; c.fragmentShader = cut(c.fragmentShader); }
    else { c.onBeforeCompile = (s) => { s.uniforms.uPeek = peek; s.fragmentShader = cut(s.fragmentShader); }; c.customProgramCacheKey = () => 'peek'; }
    holed.set(m, c);
    return c;
}
