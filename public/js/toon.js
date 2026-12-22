// Shared toon-shading helpers: materials, primitive builders and the palette
// pulled from the original 2D art.
import * as THREE from 'three';

export const PAL = {
    outline: 0x8D4645,
    corgOrange: 0xDB8E5E, corgCream: 0xF6E0AE, cape: 0x6F9C87, nose: 0x4A2B2B, tongue: 0xD9646B,
    droneCream: 0xF3E2AE, droneRed: 0xC9645A, droneTeal: 0x5E8C7C, prop: 0xD9705F,
    sage: 0xB4BE9C, jacket: 0xA9BB98, coral: 0xCF6E5D, pantsLight: 0xD9785E,
    bagBrown: 0x9B5A4E, bagTan: 0xC08066, boot: 0x8A5446, postTeal: 0x3F7D69, capSage: 0xB9C3A6, capBand: 0x8D4645,
    cream: 0xF7E3A9, dark: 0x3A2222, white: 0xFFF8EA,
    street: 0xCF9579, curb: 0xA86259, dash: 0xE4A082,
    tennis: 0xCDEB3C,
};

let gradientMap = null;
function grad() {
    if (!gradientMap) {
        const d = new Uint8Array([110, 185, 255]);
        gradientMap = new THREE.DataTexture(d, 3, 1, THREE.RedFormat);
        gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter;
        gradientMap.generateMipmaps = false;
        gradientMap.needsUpdate = true;
    }
    return gradientMap;
}

const matCache = new Map();
export function toon(color, opts) {
    const key = color + (opts ? JSON.stringify(Object.keys(opts).filter(k => typeof opts[k] !== 'object').map(k => k + opts[k])) : '');
    if (!opts || !opts.unique) {
        if (matCache.has(key)) return matCache.get(key);
    }
    const o = Object.assign({}, opts || {});
    delete o.unique;
    const m = new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: grad() }, o));
    if (!opts || !opts.unique) { m.userData.cached = true; matCache.set(key, m); }
    return m;
}
export function noOutline(m) { m.userData.outlineParameters = { visible: false }; return m; }
export function basic(color, opts) {
    return new THREE.MeshBasicMaterial(Object.assign({ color }, opts || {}));
}

// Shared unit geometries (scaled per mesh)
const GEO = {
    sphere: new THREE.SphereGeometry(1, 18, 14),
    sphereLo: new THREE.SphereGeometry(1, 10, 8),
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
};
Object.values(GEO).forEach(g => { g.userData.shared = true; });
export { GEO };

function mk(geo, mat, parent, x, y, z) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (parent) parent.add(m);
    return m;
}
const asMat = (c) => (c && c.isMaterial) ? c : toon(c);

export function G(parent, x, y, z) {
    const g = new THREE.Group();
    g.position.set(x || 0, y || 0, z || 0);
    if (parent) parent.add(g);
    return g;
}
// Ellipsoid with radii sx, sy, sz
export function S(parent, color, sx, sy, sz, x, y, z) {
    const m = mk(GEO.sphere, asMat(color), parent, x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
}
export function B(parent, color, w, h, d, x, y, z) {
    const m = mk(GEO.box, asMat(color), parent, x, y, z);
    m.scale.set(w, h, d);
    return m;
}
const geoCache = new Map();
function cgeo(key, make) {
    let g = geoCache.get(key);
    if (!g) { g = make(); g.userData.shared = true; geoCache.set(key, g); }
    return g;
}
const r1 = (v) => Math.round(v * 10) / 10;
export function Cy(parent, color, rt, rb, h, x, y, z, seg) {
    const geo = cgeo(`cy${r1(rt)}_${r1(rb)}_${r1(h)}_${seg || 14}`, () => new THREE.CylinderGeometry(rt, rb, h, seg || 14));
    return mk(geo, asMat(color), parent, x, y, z);
}
export function Co(parent, color, r, h, x, y, z, seg) {
    const geo = cgeo(`co${r1(r)}_${r1(h)}_${seg || 12}`, () => new THREE.ConeGeometry(r, h, seg || 12));
    return mk(geo, asMat(color), parent, x, y, z);
}
export function Cap(parent, color, r, len, x, y, z) {
    const geo = cgeo(`ca${r1(r)}_${r1(len)}`, () => new THREE.CapsuleGeometry(r, len, 6, 12));
    return mk(geo, asMat(color), parent, x, y, z);
}
export function Tor(parent, color, R, r, x, y, z, arc) {
    const geo = cgeo(`to${r1(R)}_${r1(r)}_${r1(arc || 0)}`, () => new THREE.TorusGeometry(R, r, 8, 24, arc || Math.PI * 2));
    return mk(geo, asMat(color), parent, x, y, z);
}
// Tube between two points (in parent space)
export function Rod(parent, color, r, a, b) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const len = va.distanceTo(vb);
    const geo = cgeo(`cy${r1(r)}_${r1(r)}_${r1(len)}_10`, () => new THREE.CylinderGeometry(r, r, len, 10));
    const m = mk(geo, asMat(color), parent);
    m.position.copy(va).add(vb).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
    return m;
}
// Flat textured decal (no outline)
export function Decal(parent, tex, w, h, x, y, z, opts) {
    // lit (toon) so decals darken at night like everything else
    const mat = noOutline(new THREE.MeshToonMaterial(Object.assign({ map: tex, transparent: true, alphaTest: 0.05, gradientMap: grad() }, opts || {})));
    const geo = cgeo(`pl${r1(w)}_${r1(h)}`, () => new THREE.PlaneGeometry(w, h));
    return mk(geo, mat, parent, x, y, z);
}

export function shade(hex, f) {
    const c = new THREE.Color(hex);
    c.r = Math.min(1, c.r * f); c.g = Math.min(1, c.g * f); c.b = Math.min(1, c.b * f);
    return c.getHex();
}

// Free a model's per-instance GPU resources (shared geometry/materials are kept).
export function disposeModel(obj) {
    obj.traverse(o => {
        if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
        if (o.isSkinnedMesh) o.skeleton.dispose();
        if (o.material) {
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) if (!m.userData.cached) m.dispose();
        }
    });
}

// ---------------------------------------------------------------- outlines
// Inverted-hull outlines: a back-face copy of each mesh pushed out along its
// normals in view space, so the line keeps a constant on-screen width.
let hullMat = null, skinnedHullMat = null;
export const outlineMaterial = () => hullMat || (hullMat = makeHullMaterial(false));
export const skinnedOutlineMaterial = () => skinnedHullMat || (skinnedHullMat = makeHullMaterial(true));   // for a mesh with bones
function makeHullMaterial(skinned) {
    const m = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
            thickness: { value: 0.0017 },
            color: { value: new THREE.Color(0x5E2C2C) },
        }]),
        vertexShader: `
            uniform float thickness;
            #include <common>
            #include <fog_pars_vertex>
            ${skinned ? '#include <skinning_pars_vertex>' : ''}
            void main() {
                vec3 objectNormal = normal, transformed = position;
                ${skinned ? `
                #include <skinbase_vertex>
                #include <skinnormal_vertex>
                #include <skinning_vertex>` : ''}
                vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
                vec3 n = normalize(normalMatrix * objectNormal);
                mvPosition.xyz += n * thickness * max(-mvPosition.z, 1.0);
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }`,
        fragmentShader: `
            uniform vec3 color;
            #include <common>
            #include <fog_pars_fragment>
            void main() {
                gl_FragColor = vec4(color, 1.0);
                #include <colorspace_fragment>
                #include <fog_fragment>
            }`,
        side: THREE.BackSide,
        fog: true,
    });
    m.userData.cached = true;
    return m;
}
export function addOutlines(root) {
    const targets = [];
    root.traverse(o => {
        if (!o.isMesh || o.userData.isHull || o.userData.noHull || o.userData.hasHull) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        if (mats.some(m => m.userData.outlineParameters && m.userData.outlineParameters.visible === false)) return;
        if (o.geometry.type === 'PlaneGeometry') return;
        targets.push(o);
    });
    for (const o of targets) {
        const h = new THREE.Mesh(o.geometry, outlineMaterial());
        h.userData.isHull = true;
        h.raycast = () => {};
        o.userData.hasHull = true;
        o.add(h);
    }
    return root;
}
