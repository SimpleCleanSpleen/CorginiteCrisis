// A model that can bend: the snakes (snakes.js).
//
// It starts out straight, lying along x with its head at the right. Its corners are then laid along
// a line: at(s, out) gives the place { x, y } and the way { tx, ty } it goes there, s back from the
// tip of the nose.
import * as THREE from 'three';

const BONES = 40;

export class Bendy {
    constructor(model) {
        this.root = new THREE.Group();
        const L = this.length = model.userData.size[0], mid = model.userData.size[1] / 2;
        this.parts = [];
        const own = (geo) => {
            const g = new THREE.BufferGeometry(), p = geo.attributes.position, n = geo.attributes.normal, N = p.count;
            for (const [k, v] of Object.entries(geo.attributes)) g.setAttribute(k, k === 'position' || k === 'normal' ? new THREE.BufferAttribute(new Float32Array(N * 3), 3) : v);
            g.setIndex(geo.index);
            const s = new Float32Array(N), u = new Float32Array(N), z = new Float32Array(N), nor = new Float32Array(N * 3);
            for (let i = 0; i < N; i++) {
                s[i] = L / 2 - p.getX(i); u[i] = p.getY(i) - mid; z[i] = p.getZ(i);
                nor[i * 3] = n.getX(i); nor[i * 3 + 1] = n.getY(i); nor[i * 3 + 2] = n.getZ(i);
            }
            this.parts.push({ g, s, u, z, nor });
            return g;
        };
        model.traverse(o => {
            if (!o.isMesh || o.userData.isHull) return;
            const m = new THREE.Mesh(own(o.geometry), o.material);
            m.frustumCulled = false; m.userData.hasHull = true;
            const h = o.children.find(c => c.userData.isHull);
            if (h) { const hm = new THREE.Mesh(own(h.geometry), h.material); hm.userData.isHull = true; hm.frustumCulled = false; m.add(hm); }
            this.root.add(m);
        });
        this.bones = Array.from({ length: BONES + 1 }, () => ({ x: 0, y: 0, tx: 1, ty: 0 }));
    }
    // flip: which way its back is: 1 if it's going to the right, -1 to the left
    bend(at, flip, fat = 1) {
        const L = this.length, D = L / BONES, B = this.bones;
        for (let i = 0; i <= BONES; i++) at(i * D, B[i]);
        for (const { g, s, u, z, nor } of this.parts) {
            const P = g.attributes.position.array, Q = g.attributes.normal.array;
            for (let i = 0, j = 0; i < s.length; i++, j += 3) {
                // between the two bones it's nearest to
                const f = Math.max(0, Math.min(BONES - 1e-4, s[i] / D)), a = f | 0, k = f - a, p = B[a], q = B[a + 1];
                let tx = p.tx + (q.tx - p.tx) * k, ty = p.ty + (q.ty - p.ty) * k;
                const l = Math.sqrt(tx * tx + ty * ty) || 1; tx /= l; ty /= l;
                const nx = -ty * flip, ny = tx * flip, up = u[i] * fat, over = f * D - s[i];
                P[j] = p.x + (q.x - p.x) * k + tx * over + nx * up; P[j + 1] = p.y + (q.y - p.y) * k + ty * over + ny * up; P[j + 2] = z[i] * flip * fat;
                const X = nor[j], Y = nor[j + 1];
                Q[j] = tx * X + nx * Y; Q[j + 1] = ty * X + ny * Y; Q[j + 2] = nor[j + 2] * flip;
            }
            g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
        }
    }
    dispose() { for (const { g } of this.parts) g.dispose(); }
}
