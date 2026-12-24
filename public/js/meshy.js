// Models made with Meshy (public/assets/models/*.glb), dressed to match the
// code-built ones: toon shading, the ink outline, and the game's own sizes.
// Each has a code-built version to fall back on, so a file that is missing or
// doesn't load never breaks anything: the builders in models.js / props3d.js
// ask for meshy(id) first and build their own when it returns null.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { mergeVertices } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { toon, outlineMaterial } from './toon.js';
import { shrinkMap, fewAtATime } from './lite.js';

// w / h / d: size in the game (x, y, z). One given: the rest keep the model's
// proportions. ry: turn it to face the way the game expects (front to +z;
// vehicles drive toward -x). Raise v when a file is replaced: the service
// worker keeps old files for good.
export const MESHY_MODELS = {
    hydrant: { h: 46 },
    mailbox: { h: 84 },
    tree: { h: 158 },
    bench: { w: 100 },
    dinertruck: { w: 218, h: 132, d: 108, ry: -Math.PI / 2 },
    // the ramp truck's body only (models.js adds the ramp, stripes and spinning wheels);
    // d includes the wing mirrors
    mailtruck: { w: 362, h: 176, d: 148, ry: -Math.PI / 2 },
    // the hero's house and the mail depot, for the map
    corgihouse: { h: 250, building: true },
    depot: { w: 380, building: true },
    // the mail drone, after the original 2D game's drawing: its body only (models.js adds the
    // spinning rotors, the lizard logo and each kind's extras)
    drone: { w: 178, h: 94.7, d: 150, ry: Math.PI / 2 },
    // the mail cart (models.js adds the handle, the wheels that roll and the lizard logo)
    mailcart: { w: 88, ry: Math.PI },
    // the desert lizards' chariot, its pole out in front, and one of its two wheels (models.js hangs them on)
    chariot: { w: 290, ry: Math.PI }, chariotwheel: { h: 94.8 },
    // the landmarks (buildings3d.js puts the lettering on)
    gym: { h: 560, building: true }, church: { h: 780, building: true }, megs: { h: 700, building: true },
};
// The filler buildings, made from Gemini's reference pictures (docs/gemini-building-refs.md).
// These load after the game has started, and join the street as they're ready.
export const MESHY_BUILDINGS = {
    // front row
    brownstone: { h: 460 }, walkup: { h: 500 }, grocery: { h: 430 }, laundromat: { h: 390 }, barbershop: { h: 400 },
    pizzeria: { h: 430 }, theater: { h: 520 }, firestation: { h: 430 }, bank: { h: 410 }, hardware: { h: 410 },
    // the rows behind
    artdeco: { h: 780 }, hotel: { h: 700 }, loft: { h: 640 },
    garden: { h: 700 }, factory: { h: 520 }, flatiron: { h: 700, ry: -0.6 },
};

// The desert's monuments and town (desert3d.js), made from written descriptions. Also loaded
// after the start. sink: how much of its height goes under the sand (a loose ground sheet, say).
export const MESHY_DESERT = {
    pyramid: { w: 1000 }, steppyramid: { h: 640, sink: 0.02 }, sphinx: { h: 480 }, obelisk: { h: 520 }, column: { h: 340 }, palm: { h: 340 },
    temple: { h: 430 }, ruins: { h: 400 }, pylon: { h: 560 }, colossus: { h: 560 }, cattemple: { h: 520 }, cliff: { h: 1100 },
    mudhouse: { h: 430 }, market: { h: 300 }, domes: { h: 400 }, tents: { h: 300, sink: 0.03 },
};

// Bigger things that only one later level needs (the Postmaster General's saucer: boss.js
// adds the lights, the logo, the beam, the dome and the pilot).
// The news chopper's body (vehicles3d.js adds the rotors, the lettering, the lights and the ladder).
export const MESHY_LATER = { saucer: { w: 480 }, chopper: { w: 590 },
    // the desert's ramp: its high end to the left, where the chariots fly off (entities.js, StoneRamp)
    stoneramp: { w: 480, h: 240, d: 150, sink: 0.12 },
    // what flies in the desert instead of drones (models.js, buildFlier). wing: how far out from the middle
    // and how far up the wings are hinged, as parts of the width and the height
    falcon: { v: 2, w: 300, wing: [0.1, 0.55] }, falconnight: { v: 2, w: 300, wing: [0.1, 0.55] }, ibis: { v: 2, w: 295, wing: [0.1, 0.5] },
    scarab: { v: 2, w: 182 }, scarabgreen: { v: 2, w: 182 }, scarabred: { v: 2, w: 182 },
    // what lives under the desert road (snakes.js): the hole, seen a little from above, and the three snakes. The viper
    // and the asp are straight, along x with the head at the right, for the game to bend; the cobra is reared up already
    snakehole: { w: 460 }, cobra: { h: 300 }, viper: { w: 460, ry: Math.PI / 2 }, asp: { w: 400 },
    // Sobek Snaps (sobek.js), as straight as the snakes and bent the same way, his mouth wide open
    sobek: { w: 1050, ry: Math.PI / 2 },
    // the phone booth Bark Kent changes in, and its door (newsroom3d.js hangs it)
    phonebooth: { h: 250 }, phonedoor: { h: 201 } };

// The cave and hell maps' scenery (undermaps.js), loaded when somebody first goes down there.
// glow: its lava, windows and crystals always shine.
export const MESHY_UNDER = {
    geode: { h: 520, glow: 0.7 }, mushrooms: { h: 300, glow: 0.35 }, minecamp: { h: 360, glow: 0.6 }, hellgate: { h: 520, glow: 0.7 },
    volcano: { h: 800, glow: 0.9 }, deadletter: { h: 420, glow: 0.8 }, hellcastle: { h: 560, glow: 0.8 }, deadtree: { h: 300, glow: 0.8 },
};

const protos = new Map();

function prepare(gltf, def, building) {
    const root = new THREE.Group();
    gltf.scene.updateMatrixWorld(true);
    const parts = [], box = new THREE.Box3();
    const turn = new THREE.Matrix4().makeRotationY(def.ry || 0);
    gltf.scene.traverse(o => {
        if (!o.isMesh) return;
        const geo = o.geometry.clone().applyMatrix4(turn.clone().multiply(o.matrixWorld));
        geo.computeBoundingBox();
        box.union(geo.boundingBox);
        parts.push({ geo, map: o.material.map, glow: o.material.emissiveMap, color: o.material.color });
    });
    if (!parts.length) return null;
    const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    const k = def.h ? def.h / size.y : def.w ? def.w / size.x : def.d / size.z;
    const scale = new THREE.Vector3(def.w ? def.w / size.x : k, def.h ? def.h / size.y : k, def.d ? def.d / size.z : k);
    const fit = new THREE.Matrix4().makeScale(scale.x, scale.y, scale.z)
        .multiply(new THREE.Matrix4().makeTranslation(-mid.x, -box.min.y - size.y * (def.sink || 0), -mid.z));
    for (const p of parts) {
        p.geo.applyMatrix4(fit);
        if (!p.geo.attributes.normal) p.geo.computeVertexNormals();
        const opts = { map: p.map || null, unique: true };
        if (building) opts.side = THREE.DoubleSide;   // a few panes and walls come inside-out
        if (p.glow && def.glow) Object.assign(opts, { emissiveMap: p.glow, emissive: 0xffffff, emissiveIntensity: def.glow });
        else if (p.glow) { opts.emissiveMap = p.glow; opts.emissive = 0x000000; }   // window light: glowMats turns it on after dark
        const mat = toon(p.map ? 0xffffff : p.color.getHex(), opts);
        if (def.wing) addFlap(p.geo, def.wing, size.x * scale.x, size.y * scale.y);
        const mesh = new THREE.Mesh(p.geo, mat);
        // the outline hull needs one normal per corner, or it splits open at hard edges
        const hullGeo = new THREE.BufferGeometry();
        hullGeo.setAttribute('position', p.geo.attributes.position.clone());
        if (p.geo.index) hullGeo.setIndex(p.geo.index.clone());
        const welded = mergeVertices(hullGeo, 0.01);
        if (building) dropInward(welded);
        welded.computeVertexNormals();
        if (def.wing) addFlap(welded, def.wing, size.x * scale.x, size.y * scale.y);
        const hull = new THREE.Mesh(welded, outlineMaterial());
        hull.userData.isHull = true;
        mesh.userData.hasHull = true;
        mesh.add(hull);
        root.add(mesh);
        // every copy shares these, so disposeModel() must leave them alone
        p.geo.userData.shared = welded.userData.shared = true;
        mat.userData.cached = true;
    }
    root.userData.size = [size.x * scale.x, size.y * scale.y, size.z * scale.z];
    return root;
}

// Two shapes to blend towards, wings up and wings down: they bend at the shoulder, more towards the tips
function addFlap(geo, [out, up], w, h) {
    const p = geo.attributes.position, shoulder = w * out, y0 = h * up;
    geo.morphAttributes.position = [0.75, -0.7].map(max => {
        const a = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), y = p.getY(i), side = Math.sign(x) || 1, r = Math.abs(x) - shoulder;
            a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = p.getZ(i);
            if (r <= 0) continue;
            const t = Math.min(1, r / (w * 0.4)), ang = max * (0.55 + 0.45 * t) * Math.min(1, r / (w * 0.05)), c = Math.cos(ang), s = Math.sin(ang);
            a[i * 3] = side * (shoulder + r * c - (y - y0) * s);
            a[i * 3 + 1] = y0 + r * s + (y - y0) * c;
        }
        return new THREE.BufferAttribute(a, 3);
    });
}

// Leaves out the hull's triangles that face into the building: on an inside-out pane
// they'd be drawn in front of it, as a dark patch. (The outline itself comes from the
// faces round the edges, so nothing is lost.)
function dropInward(geo) {
    const p = geo.attributes.position, ix = geo.index.array, keep = [];
    geo.computeBoundingBox();
    const c = geo.boundingBox.getCenter(new THREE.Vector3()), s = geo.boundingBox.getSize(new THREE.Vector3());
    const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
    for (let i = 0; i < ix.length; i += 3) {
        a.fromBufferAttribute(p, ix[i]); b.fromBufferAttribute(p, ix[i + 1]); d.fromBufferAttribute(p, ix[i + 2]);
        const mx = (a.x + b.x + d.x) / 3, mz = (a.z + b.z + d.z) / 3;
        b.sub(a); d.sub(a); b.cross(d).normalize();
        if ((b.x > 0.5 && mx < c.x - s.x * 0.2) || (b.x < -0.5 && mx > c.x + s.x * 0.2) || (b.z > 0.5 && mz < c.z - s.z * 0.1) || (b.z < -0.5 && mz > c.z + s.z * 0.1)) continue;
        keep.push(ix[i], ix[i + 1], ix[i + 2]);
    }
    geo.setIndex(keep);
}

export const loadMeshyModels = () => loadAll(MESHY_MODELS);
export const loadMeshyLater = () => loadAll(MESHY_LATER);
export const loadMeshyBuildings = () => loadAll(MESHY_BUILDINGS, true);
export const loadMeshyDesert = () => loadAll(MESHY_DESERT, true);
// all of the desert's models are in (until then, or if one is missing, the plainer desert is built)
export const desertReady = () => Object.keys(MESHY_DESERT).every(id => protos.has(id));
let under = null;
export const loadMeshyUnder = () => under || (under = loadAll(MESHY_UNDER, true));
export const underReady = () => Object.keys(MESHY_UNDER).every(id => protos.has(id));
async function loadAll(defs, building) {
    const loader = new GLTFLoader();
    await fewAtATime(Object.entries(defs), async ([id, def]) => {
        try {
            const gltf = await loader.loadAsync(`assets/models/${id}.glb?v=${def.v || 1}`), maps = new Set();
            gltf.scene.traverse(o => { if (o.isMesh) maps.add(o.material.map).add(o.material.emissiveMap); });
            for (const t of maps) await shrinkMap(t, 512);
            const proto = prepare(gltf, def, building || def.building);
            if (proto) protos.set(id, proto);
        } catch (e) {
            console.warn('Model "' + id + '" did not load; doing without it.', e);
        }
    });
}

export const hasMeshy = (id) => protos.has(id);
export const meshySize = (id) => protos.get(id).userData.size;
// a fresh copy of a loaded model, or null when there isn't one
export function meshy(id) {
    const p = protos.get(id);
    return p ? p.clone(true) : null;
}
