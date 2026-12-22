// The 3D title on the main menu: chunky extruded letters, with a corginite crystal (in
// corgi ears) for the first O. It's drawn over the finished frame with its own camera, in
// the box that the #title-3d element keeps free, and moves a little.
import * as THREE from 'three';
import { mergeVertices } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { toon, outlineMaterial, noOutline } from './toon.js';

// Letter shapes from the Lilita One font (SIL Open Font License), 100 units to the em, y up:
// [width, outline]
const GLYPHS = {
    C: [56.1, 'M33.6 70.9Q40.9 70.9 46.5 68.9Q52 66.8 52 63.3Q52 59.8 49.4 54.7Q46.7 49.5 44.9 49.5L44.9 49.5Q44.4 49.5 43.8 50.1Q43.1 50.6 40.8 51.3Q38.4 51.9 36.7 51.9L36.7 51.9Q30.9 51.9 27.4 47.8Q23.8 43.7 23.8 35.3Q23.8 26.8 27.5 22.7Q31.1 18.6 36.7 18.6L36.7 18.6Q39 18.6 41.9 19.3Q44.7 19.9 45.9 21.1L45.9 21.1Q46.1 21.3 46.7 21.3Q47.3 21.3 49 19.1Q50.6 16.8 52 13.2Q53.4 9.5 53.4 7.5L53.4 7.5Q53.4 3.6 47.4 1.3Q41.4 -1 33.2 -1L33.2 -1Q20 -1 11.5 8.3Q3 17.6 3 34.6Q3 51.5 11.8 61.2Q20.5 70.9 33.6 70.9L33.6 70.9'],
    O: [69.6, 'M34.8 -1Q20.7 -1 11.9 8.2Q3 17.4 3 35.1Q3 52.7 12 61.8Q20.9 70.9 35.1 70.9Q49.2 70.9 57.9 62Q66.6 53 66.6 34.9Q66.6 16.7 57.7 7.9Q48.8 -1 34.8 -1M34.8 51.7Q30 51.7 26.8 47.3Q23.5 42.9 23.5 35Q23.5 27 26.6 22.8Q29.7 18.5 34.8 18.5Q39.8 18.5 43 22.8Q46.1 27.1 46.1 35.1Q46.1 43.1 42.9 47.4Q39.6 51.7 34.8 51.7'],
    R: [59, 'M24.1 24.1L24.1 1.4Q24.1 -0.2 14.6 -0.2L14.6 -0.2Q5 -0.2 5 1.3L5 1.3L5 66.5Q5 70 8.7 70L8.7 70L27.8 70Q54.1 70 54.1 49.5L54.1 49.5Q54.1 43.3 51.7 38.3Q49.3 33.2 44.9 30.2L44.9 30.2L57.5 9.2Q56.7 6.8 52.3 3.7L52.3 3.7Q46.3 -0.6 42.4 -0.6Q38.5 -0.6 36.6 2.2L36.6 2.2L27.2 24.1L24.1 24.1M26.2 52.3L24.1 52.3L24.1 37.3L24.6 37.3Q34.1 37.3 34.1 45.2L34.1 45.2Q34.1 48.8 32.3 50.6Q30.4 52.3 26.2 52.3L26.2 52.3'],
    G: [62.1, 'M42 20.9L42 20.9L42.2 34.5Q42.2 35.9 45.1 36.4Q48 36.8 49.9 36.8L49.9 36.8L53.8 36.5Q57.6 35.9 57.6 34.4L57.6 34.4L57.2 3.1Q55.2 1.7 49.2 0.4Q43.1 -1 35.3 -1L35.3 -1Q20.8 -1 11.9 8.4Q3 17.8 3 36L3 36Q3 51.5 11.7 61.2Q20.4 70.9 35.8 70.9L35.8 70.9Q42.8 70.9 48.5 69.5Q54.1 68.2 56.2 65.9L56.2 65.9Q56.3 65.1 56.3 62.9Q56.3 60.7 54.8 56.7Q53.3 52.6 51.4 50.6Q49.5 48.6 48.7 48.6Q47.8 48.6 46.9 49.4Q45.9 50.1 43.1 51Q40.3 51.8 37.7 51.8L37.7 51.8Q31.5 51.8 27.7 47.8Q23.8 43.8 23.8 35.4Q23.8 27 27.8 22.7Q31.7 18.3 36.9 18.3Q42 18.3 42 20.9'],
    I: [42.9, 'M4.7 17.2L11.6 17.2L11.6 52.8L4.5 52.8Q2.8 52.8 2.1 57.1L2.1 57.1Q1.8 59.2 1.8 61.4Q1.8 63.6 2.1 65.7L2.1 65.7Q2.8 70 4.5 70L4.5 70L38.1 70Q39.8 70 40.4 65.7L40.4 65.7Q40.8 63.6 40.8 61.4Q40.8 59.2 40.4 57.1L40.4 57.1Q39.8 52.8 38.1 52.8L38.1 52.8L31.4 52.8L31.4 17.2L38.4 17.2Q40.1 17.2 40.8 12.9L40.8 12.9Q41.2 10.8 41.2 8.6Q41.2 6.4 40.8 4.3L40.8 4.3Q40.1 0 38.4 0L38.4 0L4.7 0Q3 0 2.4 4.3L2.4 4.3Q2 6.4 2 8.6Q2 10.8 2.4 12.9L2.4 12.9Q3 17.2 4.7 17.2L4.7 17.2'],
    N: [64.8, 'M59.8 68.1L59.8 2.2Q59.8 0.1 50.4 0.1Q41 0.1 40.2 1.6L40.2 1.6L23.5 32.8L23.5 1.7Q23.5 -0.1 14.3 -0.1Q5 -0.1 5 1.7L5 1.7L5 68.6Q5 70.1 12.9 70.1L12.9 70.1Q16 70.1 20.2 69.5Q24.3 69 25.2 67.5L25.2 67.5L41.2 36.7L41.2 68.1Q41.2 70 50.5 70Q59.8 70 59.8 68.1L59.8 68.1'],
    T: [50.2, 'M35.1 51.8L35.1 1.6Q35.1 -0.4 25.2 -0.4Q15.3 -0.4 15.3 1.6L15.3 1.6L15.3 51.8L3.3 51.8Q1.6 51.8 0.9 56.4L0.9 56.4Q0.6 58.6 0.6 60.9Q0.6 63.2 0.9 65.4L0.9 65.4Q1.6 70 3.3 70L3.3 70L46.8 70Q48.5 70 49.2 65.4L49.2 65.4Q49.5 63.2 49.5 60.9Q49.5 58.6 49.2 56.4L49.2 56.4Q48.5 51.8 46.8 51.8L46.8 51.8L35.1 51.8'],
    E: [49.3, 'M24.6 42.2L37.5 42.2Q39.4 42.2 39.4 35.2L39.4 35.2Q39.4 33.1 39 30.3Q38.5 27.4 37.3 27.4L37.3 27.4L24.6 27.4L24.6 17.4L43 17.4Q44.7 17.4 45.3 13L45.3 13Q45.6 11.1 45.6 9Q45.6 6.8 45 3.4Q44.4 0 43 0L43 0L8.8 0Q5 0 5 3.1L5 3.1L5 67.4Q5 70 7.3 70L7.3 70L43.1 70Q45.2 70 45.2 61.2Q45.2 52.3 43.1 52.3L43.1 52.3L24.6 52.3L24.6 42.2'],
    S: [53.1, 'M7.6 24.4L7.6 24.4Q9.5 22.9 14.2 20.3Q18.8 17.7 23.1 17.7Q27.3 17.7 27.3 21L27.3 21Q27.3 22.5 26.1 23.7Q24.9 24.8 21.7 26.3Q18.5 27.8 16.9 28.7Q15.3 29.5 12.7 31.5Q10 33.4 8.6 35.5L8.6 35.5Q4.6 41.2 4.6 50Q4.6 58.8 11.2 64.9Q17.7 70.9 28.3 70.9L28.3 70.9Q35.5 70.9 41.6 69.4Q47.7 67.8 47.9 65.3L47.9 65.3Q47.9 65 47.9 64.7L47.9 64.7Q47.9 61.2 45.7 55.9Q43.5 50.5 42.6 49.9L42.6 49.9Q36.2 53.2 31.2 53.2Q26.1 53.2 26.1 49.6L26.1 49.6Q26.1 47.4 29.8 45.7L29.8 45.7Q30.6 45.3 32.1 44.6Q33.6 43.9 35.6 43Q37.5 42 39.8 40.6Q42 39.1 44.6 36.7L44.6 36.7Q49.9 31.7 49.9 23.5L49.9 23.5Q49.9 12.8 44 6Q38.1 -0.8 25.8 -1L25.8 -1Q19.8 -1 15 0Q10.1 1 6.5 3.9Q2.9 6.8 2.9 10.9Q2.9 15 4.4 19.1Q5.9 23.1 7.6 24.4'],
};
const DEPTH = 26, ROW_W = 500;       // ROW_W: about how wide the words are, for fitting

let hull = null;                     // a thicker ink line than the game's: the title is small on screen
function ink() {
    if (!hull) { hull = outlineMaterial().clone(); hull.uniforms.thickness.value = 0.0062; }
    return hull;
}
// The mesh plus its ink line; corners share one normal, so the line has no gaps in it.
function inked(geo, mat, parent) {
    const m = new THREE.Mesh(geo, mat);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', (geo.index ? geo.toNonIndexed() : geo).getAttribute('position').clone());
    const h = mergeVertices(g, 0.05);
    h.computeVertexNormals();
    m.add(new THREE.Mesh(h, ink()));
    parent.add(m);
    return m;
}

function shapesOf(path) {
    const p = new THREE.ShapePath();
    for (const [, c, args] of path.matchAll(/([MLQ])([^MLQ]*)/g)) {
        const a = args.split(' ').map(Number);
        if (c === 'M') p.moveTo(a[0], a[1]);
        else if (c === 'L') p.lineTo(a[0], a[1]);
        else p.quadraticCurveTo(a[0], a[1], a[2], a[3]);
    }
    // plain points without the font's doubled ones, which upset the bevel
    const clean = (path2) => {
        const out = [];
        for (const q of path2.getPoints(5)) if (!out.length || out[out.length - 1].distanceTo(q) > 0.4) out.push(q);
        if (out.length > 1 && out[0].distanceTo(out[out.length - 1]) < 0.4) out.pop();
        return out;
    };
    // the letters' outer lines run clockwise, their holes the other way
    return p.toShapes(false).map((s) => {
        const t = new THREE.Shape(clean(s));
        t.holes = s.holes.map((h) => new THREE.Path(clean(h)));
        return t;
    });
}
const geos = {};
function letter(ch, mats, parent) {
    const g = geos[ch] || (geos[ch] = (() => {
        const e = new THREE.ExtrudeGeometry(shapesOf(GLYPHS[ch][1]), { depth: DEPTH, bevelEnabled: true, bevelThickness: 3, bevelSize: 1.6, bevelSegments: 2, curveSegments: 1 });
        e.translate(-GLYPHS[ch][0] / 2, -35, -DEPTH / 2);
        return e;
    })());
    return inked(g, mats, parent);
}

// A cut crystal: flat faces, each its own shade of corginite teal.
const TEALS = [0x9FE6D4, 0x7CCFC0, 0x5FB5AC, 0x4C9A98, 0xC6F5E6];
function facet(geo, seed) {
    const g = geo.index ? geo.toNonIndexed() : geo, n = g.getAttribute('position').count, col = new Float32Array(n * 3), c = new THREE.Color();
    for (let i = 0; i < n; i += 3) {
        c.setHex(TEALS[Math.floor(Math.abs(Math.sin(i * 1.7 + seed) * 43.7)) % TEALS.length]);
        for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
}
function shard(r, h, seed) {
    const body = new THREE.CylinderGeometry(r, r * 0.8, h, 6, 1).toNonIndexed(), tip = new THREE.ConeGeometry(r, h * 0.55, 6, 1).toNonIndexed();
    tip.translate(0, h * 0.775, 0);
    const pos = new Float32Array([...body.getAttribute('position').array, ...tip.getAttribute('position').array]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return facet(g, seed);
}

export class Title3D {
    constructor(el) {
        this.el = el;
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(24, 2, 10, 5000);
        this.scene.add(new THREE.HemisphereLight(0xFFF6DD, 0xB98A7A, 1.7));
        const sun = new THREE.DirectionalLight(0xFFF0CF, 2.3);
        sun.position.set(-0.6, 1.1, 1.3);
        this.scene.add(sun);
        this.root = new THREE.Group();
        this.scene.add(this.root);
        this.t = 0;
        this.parts = [];
        const gem = noOutline(toon(0xffffff, { vertexColors: true, unique: true, emissive: 0x1E5A55 }));
        const row = (word, y, k, front, side, arch) => {
            const mats = [toon(front), toon(side)], gap = 3;
            const widths = [...word].map((c) => (GLYPHS[c][0] + gap) * k), total = widths.reduce((a, b) => a + b, 0);
            let x = -total / 2;
            [...word].forEach((c, i) => {
                const g = new THREE.Group(), cx = x + widths[i] / 2, u = cx / (total / 2);
                x += widths[i];
                g.position.set(cx, y - arch * u * u, 0);
                g.rotation.z = -u * arch * 0.0055;
                g.scale.setScalar(k);
                this.root.add(g);
                this.parts.push({ g, y: g.position.y, i: this.parts.length });
                if (c === 'O') this.crystalO(g, gem); else letter(c, mats, g);
            });
            return total;
        };
        row('CORGINITE', 50, 1, 0xF9E4A6, 0xD9803F, 13);
        const w = row('CRISIS', -44, 1.16, 0xE8735A, 0x8A3B3E, -7);
        // crystals growing at both ends of the second word
        for (const s of [-1, 1]) {
            const g = new THREE.Group();
            g.position.set(s * (w / 2 + 34), -84, 0);
            this.root.add(g);
            [[0, 0, 11, 42, -0.12], [-15, 4, 8, 24, 0.5], [15, 6, 8, 28, -0.55]].forEach(([x, z, r, h, tilt], i) => {
                const m = inked(shard(r, h, i * 3 + s), gem, g);
                m.position.set(x * s, h / 2, z); m.rotation.set(0.1, i, tilt * s);
            });
            this.parts.push({ g, y: g.position.y, i: this.parts.length });
        }
    }
    crystalO(g, gem) {
        const ball = inked(facet(new THREE.IcosahedronGeometry(35, 1), 2), gem, g);
        ball.rotation.set(0.3, 0.2, 0.1);
        this.ball = ball;
        const ear = new THREE.Shape(), inner = new THREE.Shape();
        ear.moveTo(-13, 0); ear.quadraticCurveTo(-12, 24, 0, 36); ear.quadraticCurveTo(13, 22, 13, 0);
        inner.moveTo(-6.5, 3); inner.quadraticCurveTo(-6, 17, 0, 25); inner.quadraticCurveTo(7, 16, 7, 3);
        const opts = (depth) => ({ depth, bevelEnabled: true, bevelThickness: 2, bevelSize: 1.5, bevelSegments: 2, curveSegments: 8 });
        for (const s of [-1, 1]) {
            const e = new THREE.Group();
            e.position.set(s * 20, 22, 2); e.rotation.z = -s * 0.38;
            g.add(e);
            inked(new THREE.ExtrudeGeometry(ear, opts(7)), toon(0xE08A45), e);
            const i = new THREE.Mesh(new THREE.ExtrudeGeometry(inner, opts(2)), toon(0xF3B49A));
            i.position.z = 8;
            e.add(i);
        }
    }
    // still: hold the pose (the reduce motion setting)
    render(renderer, dt, still) {
        const el = this.el, page = el.offsetParent;
        if (!page || !el.offsetWidth) return;             // the menu is hidden
        if (!still) this.t += dt;
        const t = this.t;
        this.root.rotation.set(-0.1 + Math.sin(t * 0.7) * 0.05, Math.sin(t * 0.55) * 0.2, 0);
        for (const p of this.parts) p.g.position.y = p.y + Math.sin(t * 1.8 - p.i * 0.45) * 2.4;
        this.ball.rotation.y = 0.2 + t * 0.5;
        // the element's box as a part of the menu, so it holds at any size and when the page is turned
        const size = renderer.getSize(new THREE.Vector2()), k = size.y / page.offsetHeight;
        const w = el.offsetWidth * k, h = el.offsetHeight * k, x = el.offsetLeft * k, top = el.offsetTop * k;
        const fit = Math.tan(this.camera.fov * Math.PI / 360) * 2;
        this.camera.aspect = w / h;
        this.camera.position.z = Math.max(232 / fit, (ROW_W + 50) / fit / this.camera.aspect) + 30;
        this.camera.updateProjectionMatrix();
        const auto = renderer.autoClear;
        renderer.autoClear = false;
        renderer.setViewport(x, size.y - top - h, w, h);
        renderer.clearDepth();
        renderer.render(this.scene, this.camera);
        renderer.setViewport(0, 0, size.x, size.y);
        renderer.autoClear = auto;
    }
}
