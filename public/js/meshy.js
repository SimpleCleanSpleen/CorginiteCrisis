// Models made with Meshy (public/assets/models/*.glb), dressed to match the
// code-built ones: toon shading, the ink outline, and the game's own sizes.
// Each has a code-built version to fall back on, so a file that is missing or
// doesn't load never breaks anything: the builders in models.js / props3d.js
// ask for meshy(id) first and build their own when it returns null.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { mergeVertices } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { toon, outlineMaterial } from './toon.js';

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
};

const protos = new Map();

function prepare(gltf, def) {
    const root = new THREE.Group();
    gltf.scene.updateMatrixWorld(true);
    const parts = [], box = new THREE.Box3();
    const turn = new THREE.Matrix4().makeRotationY(def.ry || 0);
    gltf.scene.traverse(o => {
        if (!o.isMesh) return;
        const geo = o.geometry.clone().applyMatrix4(turn.clone().multiply(o.matrixWorld));
        geo.computeBoundingBox();
        box.union(geo.boundingBox);
        parts.push({ geo, map: o.material.map, color: o.material.color });
    });
    if (!parts.length) return null;
    const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    const k = def.h ? def.h / size.y : def.w ? def.w / size.x : def.d / size.z;
    const scale = new THREE.Vector3(def.w ? def.w / size.x : k, def.h ? def.h / size.y : k, def.d ? def.d / size.z : k);
    const fit = new THREE.Matrix4().makeScale(scale.x, scale.y, scale.z)
        .multiply(new THREE.Matrix4().makeTranslation(-mid.x, -box.min.y, -mid.z));
    for (const p of parts) {
        p.geo.applyMatrix4(fit);
        if (!p.geo.attributes.normal) p.geo.computeVertexNormals();
        const mat = toon(p.map ? 0xffffff : p.color.getHex(), { map: p.map || null, unique: true });
        const mesh = new THREE.Mesh(p.geo, mat);
        // the outline hull needs one normal per corner, or it splits open at hard edges
        const hullGeo = new THREE.BufferGeometry();
        hullGeo.setAttribute('position', p.geo.attributes.position.clone());
        if (p.geo.index) hullGeo.setIndex(p.geo.index.clone());
        const welded = mergeVertices(hullGeo, 0.01);
        welded.computeVertexNormals();
        const hull = new THREE.Mesh(welded, outlineMaterial());
        hull.userData.isHull = true;
        mesh.userData.hasHull = true;
        mesh.add(hull);
        root.add(mesh);
        // every copy shares these, so disposeModel() must leave them alone
        p.geo.userData.shared = welded.userData.shared = true;
        mat.userData.cached = true;
    }
    return root;
}

export async function loadMeshyModels() {
    const loader = new GLTFLoader();
    await Promise.all(Object.entries(MESHY_MODELS).map(async ([id, def]) => {
        try {
            const proto = prepare(await loader.loadAsync(`assets/models/${id}.glb?v=${def.v || 1}`), def);
            if (proto) protos.set(id, proto);
        } catch (e) {
            console.warn('Model "' + id + '" did not load; using the built-in one.', e);
        }
    }));
}

// a fresh copy of a loaded model, or null when there isn't one
export function meshy(id) {
    const p = protos.get(id);
    return p ? p.clone(true) : null;
}
