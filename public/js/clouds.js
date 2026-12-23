// The clouds: puffy, flat-bottomed cartoon ones at three depths. They stand in the world like the
// buildings do, so when the street scrolls the perspective gives each depth its own pace (near ones
// sweep past, far ones creep), and a light wind keeps them moving when the street stands still.
import * as THREE from 'three';
import { toon, outlineMaterial, G } from './toon.js';

const rand = (a, b) => a + Math.random() * (b - a);

// Each shape is a row of puffs: [x, y, radius, z], sitting on a flat base at y = 0. About 2-4 units wide.
const SHAPES = [
    [[-1.15, 0.12, 0.42, 0], [-0.5, 0.34, 0.62, 0.05], [0.25, 0.5, 0.78, 0], [0.95, 0.24, 0.54, 0.08], [1.5, 0.06, 0.34, 0]],
    [[-1.6, 0.06, 0.34, 0], [-1.05, 0.24, 0.5, 0.06], [-0.35, 0.3, 0.6, -0.05], [0.35, 0.62, 0.72, 0], [1.1, 0.3, 0.6, 0.1], [1.75, 0.08, 0.38, 0]],
    [[-0.75, 0.12, 0.42, 0], [0, 0.36, 0.62, 0], [0.7, 0.1, 0.4, 0.05]],
    [[-1.9, 0.05, 0.3, 0], [-1.35, 0.2, 0.46, 0.05], [-0.65, 0.5, 0.68, 0], [0.1, 0.28, 0.58, 0.12], [0.8, 0.44, 0.64, 0], [1.5, 0.14, 0.44, 0.05], [2, 0.03, 0.26, 0]],
];
let geos = null;
function cloudGeos() {
    if (geos) return geos;
    const ball = new THREE.SphereGeometry(1, 20, 14), P = ball.attributes.position, N = ball.attributes.normal, n = P.count;
    return geos = SHAPES.map(puffs => {
        const pos = [], nrm = [], ix = [];
        puffs.forEach(([x, y, r, z], k) => {
            for (let i = 0; i < n; i++) {
                let py = y + P.getY(i) * r;
                const under = py < 0;
                if (under) py *= 0.12;                      // the flat base, bulging a little
                pos.push(x + P.getX(i) * r, py, (z + P.getZ(i) * r) * 0.6);
                const v = new THREE.Vector3(N.getX(i), under ? -1.5 : N.getY(i), N.getZ(i) / 0.6).normalize();
                nrm.push(v.x, v.y, v.z);
            }
            for (const i of ball.index.array) ix.push(i + k * n);
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
        g.setIndex(ix);
        g.computeBoundingBox();
        g.userData.shared = true;                           // every cloud uses these; never disposed
        return g;
    });
}

// One cloud, about 1.2 `size` tall, its base at the origin.
export function buildCloud(mat, size, shape) {
    const g = new THREE.Group(), geo0 = cloudGeos()[0], m = new THREE.Mesh(geo0, mat), hull = new THREE.Mesh(geo0, outlineMaterial());
    m.userData.hasHull = hull.userData.isHull = true;
    hull.raycast = () => {};
    m.add(hull); g.add(m);
    g.userData.reshape = (s, i) => {
        const geo = cloudGeos()[i == null ? Math.floor(Math.random() * SHAPES.length) : i % SHAPES.length];
        m.geometry = hull.geometry = geo;
        g.scale.setScalar(s);
        g.userData.left = -geo.boundingBox.min.x * s;       // how far it reaches either side
        g.userData.right = geo.boundingBox.max.x * s;
    };
    g.userData.reshape(size, shape);
    return g;
}

// z: depth. y, size, gap: ranges as they look on screen, in play-field px (the middle of the screen is
// y 0, the top 450). wind: px a second, also on screen. The nearest ones pass in front of the last row
// of buildings; the farthest still pass in front of the sun and the moon.
const LAYERS = [
    { z: -6250, y: [240, 400], size: [26, 40], gap: [90, 330], wind: 5, day: 0xF1EBD2, dusk: 0xD79AA6, night: 0x5C64A0 },
    { z: -4700, y: [225, 365], size: [48, 70], gap: [180, 520], wind: 8, day: 0xF8F1D8, dusk: 0xEBB0AE, night: 0x7680BC },
    { z: -2600, y: [270, 370], size: [84, 112], gap: [650, 1300], wind: 13, day: 0xFFF8E4, dusk: 0xF6CDC4, night: 0x929CD6 },
];

export class Clouds {
    // halfWidthAt(z): how far the view reaches either side at that depth. themeMats: the world's
    // list of materials that change with the time of day.
    constructor(parent, camera, halfWidthAt, themeMats) {
        this.root = G(parent);
        this.halfWidthAt = halfWidthAt;
        this.layers = LAYERS.map(L => {
            const mat = toon(L.day, { unique: true });
            themeMats.push({ mat, day: L.day, dusk: L.dusk, night: L.night });
            return { L, mat, k: (camera.position.z - L.z) / camera.position.z, items: [], spare: [] };
        });
        this.fill(true);
    }
    // new clouds join past the right-hand edge as the row moves on
    fill(first) {
        for (const la of this.layers) {
            const { L, k, items } = la, edge = this.halfWidthAt(L.z) + 60 * k;
            if (first) la.end = -edge - rand(0, L.gap[1]) * k;
            while (la.end < edge) {
                const c = la.spare.pop() || buildCloud(la.mat, 1);
                c.userData.reshape(rand(...L.size) * k);
                c.position.set(la.end + rand(...L.gap) * k + c.userData.left, rand(...L.y) * k, L.z);
                la.end = c.position.x + c.userData.right;
                this.root.add(c);
                items.push(c);
            }
        }
    }
    // dx: how far the street has gone by, in world units
    update(dx, dtSec) {
        for (const la of this.layers) {
            const { L, k, items, spare } = la, d = dx + L.wind * k * dtSec, edge = this.halfWidthAt(L.z) + 60 * k;
            la.end -= d;
            for (const c of items) c.position.x -= d;
            while (items.length && items[0].position.x + items[0].userData.right < -edge) {
                const c = items.shift();
                this.root.remove(c);
                spare.push(c);
            }
        }
        this.fill();
    }
}
