// The cast's Meshy models (public/assets/models/*.glb): the hero dogs, the ferret,
// the mail carriers and the lizards, each with a skeleton and a walk or run of its own.
//
// models.js builds every character from simple shapes, moved by a tree of joints, and
// that is still what drives them. When a character's model has loaded, the shapes are
// taken away (strip) and the model is hung on the same joints instead: each frame its
// bones copy the way the joints have turned (pose), so every pose the game knows works,
// and Meshy's animation is blended in for walking, running and standing about.
// A model that is missing never breaks anything: the shapes simply stay.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { clone as cloneRig } from '../vendor/addons/utils/SkeletonUtils.js';
import { toon, noOutline, skinnedOutlineMaterial } from './toon.js';
import { shrinkMap, fewAtATime } from './lite.js';

// Raise v when a file is replaced: the service worker keeps old files for good.
// later: not needed for the menu, training or level 1, so it loads after the game has started.
export const RIGGED = {
    corgi: {}, bella: {}, hercules: {}, allie: {}, ferret: {},
    pete: { v: 2 }, carla: {}, sam: {}, rita: {}, pablo: {}, barklee: {},
    lizard: { v: 2, later: true },
    // lizards who don't bother with a disguise
    clerk: { v: 2, later: true }, bruiser: { v: 2, later: true }, chameleon: { v: 2, later: true }, bosslady: { v: 2, later: true },
    // the newsroom of The Weekly Galaxy
    // Cap Uthoff's littlest regular, up the side of the shop
    climbkid: { v: 2, later: true },
    lane: { later: true }, chief: { later: true }, timmy: { later: true }, kent: { later: true },
    // the bosses of levels 6 and 12
    postmaster: { later: true }, komodzilla: { later: true },
    // the desert's: Egyptian lizards, what they ride, the cats and their queen
    pharaoh: { later: true }, priest: { later: true }, guard: { later: true }, scribe: { later: true }, porter: { later: true }, mummytall: { later: true }, mummyround: { later: true }, horse: { later: true }, camel: { later: true },
    catblack: { v: 2, later: true }, catspot: { v: 2, later: true }, catginger: { v: 2, later: true }, sphynx: { later: true }, sobek: { later: true },
};
const TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);   // the files face +z, the game's cast +x
const protos = new Map();
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _m = new THREE.Matrix4();

export async function loadRigged(later) {
    const loader = new GLTFLoader();
    await fewAtATime(Object.entries(RIGGED).filter(([, def]) => !!def.later === !!later), async ([id, def]) => {
        try {
            const gltf = await loader.loadAsync(`assets/models/${id}.glb?v=${def.v || 1}`), maps = new Set();
            gltf.scene.traverse(o => { if (o.isMesh) maps.add(o.material.map); });
            for (const t of maps) await shrinkMap(t, 512);
            protos.set(id, prepare(gltf));
        }
        catch (e) { console.warn('Character "' + id + '" did not load; using the built one.', e); }
    });
}
export const hasRig = (id) => protos.has(id);

function prepare(gltf) {
    const scene = new THREE.Group();
    scene.quaternion.copy(TURN);
    scene.add(gltf.scene);
    scene.updateMatrixWorld(true);
    let skin = null;
    scene.traverse(o => { if (o.isSkinnedMesh && !skin) skin = o; });
    const geo = skin.geometry, n = geo.attributes.position.count;
    // every corner where it stands at rest, facing the game's way
    const at = [], box = new THREE.Box3();
    for (let i = 0; i < n; i++) { const p = skin.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(skin.matrixWorld); at.push(p); box.expandByPoint(p); }
    geo.userData.shared = true;
    skin.material = toon(0xffffff, { map: skin.material.map, unique: true });
    skin.material.userData.cached = true;
    // the outline hull needs one normal per corner, or it splits open at hard edges
    const hull = new THREE.SkinnedMesh(weld(geo), skinnedOutlineMaterial());
    hull.userData.isHull = true;
    skin.userData.hasHull = true;
    skin.parent.add(hull);
    hull.position.copy(skin.position); hull.quaternion.copy(skin.quaternion); hull.scale.copy(skin.scale);
    hull.bind(skin.skeleton, skin.bindMatrix);
    const proto = { scene, skin, at, box, bones: [], index: new Map(), clips: {} };
    // the bones, parents first, with the way each is turned and where it is at rest
    scene.traverse(b => {
        if (!b.isBone) return;
        proto.index.set(b.name, proto.bones.length);
        proto.bones.push({
            name: b.name, up: proto.index.has(b.parent.name) ? proto.index.get(b.parent.name) : -1,
            base: b.parent.getWorldQuaternion(new THREE.Quaternion()), scale: b.parent.getWorldScale(new THREE.Vector3()).x,
            q: b.quaternion.clone(), p: b.position.clone(), world: b.getWorldQuaternion(new THREE.Quaternion()), pos: b.getWorldPosition(new THREE.Vector3()),
        });
    });
    for (const a of gltf.animations) {
        const c = proto.clips[a.name] = { length: a.duration, turn: [], move: [], running: a.name === 'run' };
        for (const t of a.tracks) {
            const [bone, prop] = t.name.split('.'), i = proto.index.get(bone);
            if (i !== undefined) (prop === 'quaternion' ? c.turn : c.move)[i] = t.createInterpolant();
        }
    }
    if (proto.clips.climb) climbing(proto, proto.clips.climb);
    // culling: the pose moves, so allow for a good reach around it
    const s = box.getBoundingSphere(new THREE.Sphere());
    s.radius *= 1.7;
    for (const m of [skin, hull]) { m.boundingSphere = s.clone().applyMatrix4(_m.copy(m.matrixWorld).invert()); m.boundingBox = box.clone().applyMatrix4(_m); }
    return proto;
}
// A climb hauls the body up a wall and starts again. How far it has got at each moment is
// kept apart, so the game can move the climber by just that much and its hands stay put.
function climbing(proto, c) {
    const i = c.move.findIndex(Boolean), r = proto.bones[i], N = 32, at = [];
    for (let j = 0; j <= N; j++) at.push(new THREE.Vector3().fromArray(c.move[i].evaluate(j / N * c.length)).applyQuaternion(r.base));
    c.travel = (at[N].y - at[0].y) * r.scale;
    c.mid = at.slice(0, N).reduce((m, p) => m.add(p), new THREE.Vector3()).divideScalar(N).setY(0);
    const up = at.slice(1).map((p, j) => (p.y - at[j].y) * N / (at[N].y - at[0].y));
    c.surge = up.map((_, j) => Math.max(0, (up[(j + N - 1) % N] + up[j] * 2 + up[(j + 1) % N]) / 4));      // 1 on average
}
// How fast a walk or a run covers the ground when it's played at its own speed, in the
// model's units a second: how quickly the feet go back under the body while they're down.
// (The files' animations stay on the spot, so nothing in them says.)
function paceOf(proto, c) {
    if (c.pace) return c.pace;
    const N = 60, R = proto.bones, feet = [], q = [], p = [], was = [], back = [];
    R.forEach((r, i) => { if (/toe/i.test(r.name) && !/end/i.test(r.name)) { feet.push(i); back.push([]); } q.push(new THREE.Quaternion()); p.push(new THREE.Vector3()); });
    for (let j = 0; j <= N; j++) {
        const t = j % N / N * c.length;
        R.forEach((r, i) => {
            const up = r.up < 0 ? r.base : q[r.up];
            q[i].copy(up).multiply(c.turn[i] ? _q.fromArray(c.turn[i].evaluate(t)) : r.q);
            if (r.up < 0) p[i].set(0, 0, 0); else p[i].copy(r.p).multiplyScalar(r.scale).applyQuaternion(up).add(p[r.up]);
        });
        feet.forEach((i, k) => { const v = (was[k] - p[i].x) * N / c.length; if (j && v > 0) back[k].push(v); was[k] = p[i].x; });
    }
    // a walking foot is down for most of its way back, a running one only for the fastest part
    const at = c.running ? 0.7 : 0.5;
    c.pace = back.reduce((s, b) => s + (b.sort((x, y) => x - y)[Math.floor(b.length * at)] || 0), 0) / (feet.length || 1);
    return c.pace;
}
// the same mesh with one vertex per corner
function weld(geo) {
    const p = geo.attributes.position, at = new Map(), first = [], to = [];
    for (let i = 0; i < p.count; i++) {
        const k = Math.round(p.getX(i) * 2e4) + ',' + Math.round(p.getY(i) * 2e4) + ',' + Math.round(p.getZ(i) * 2e4);
        if (!at.has(k)) { at.set(k, first.length); first.push(i); }
        to.push(at.get(k));
    }
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['skinIndex', 4], ['skinWeight', 4]]) {
        const a = geo.attributes[name], arr = new (name === 'skinIndex' ? Uint16Array : Float32Array)(first.length * size);
        first.forEach((i, j) => { for (let c = 0; c < size; c++) arr[j * size + c] = a.getComponent(i, c); });
        g.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    const ix = [];
    for (let i = 0; i < geo.index.count; i++) ix.push(to[geo.index.getX(i)]);
    g.setIndex(ix);
    g.computeVertexNormals();
    g.userData.shared = true;
    return g;
}

// ---------------------------------------------------------------- things worn
// A mesh laid over the model at rest that moves with its skin: `spots` are the
// {point, normal, a: vertex} its corners sit on, `index` / `uv` as usual.
function worn(proto, spots, index, uv, lift) {
    const g = new THREE.BufferGeometry(), src = proto.skin.geometry, n = spots.length;
    const pos = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    const inv = proto.skin.matrixWorld.clone().invert();
    spots.forEach((s, i) => {
        _v.copy(s.point).addScaledVector(s.normal, lift).applyMatrix4(inv).toArray(pos, i * 3);
        for (let c = 0; c < 4; c++) { si[i * 4 + c] = src.attributes.skinIndex.getComponent(s.a, c); sw[i * 4 + c] = src.attributes.skinWeight.getComponent(s.a, c); }
    });
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    g.userData.shared = true;
    return g;
}
// the first (or last) triangle of the resting model along a ray, optionally only near a height
function strike(proto, from, dir, last) {
    const ray = new THREE.Ray(from, dir), ix = proto.skin.geometry.index, hit = new THREE.Vector3();
    let best = null, bd = last ? -1 : Infinity;
    for (let i = 0; i < ix.count; i += 3) {
        const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2), A = proto.at[a], B = proto.at[b], C = proto.at[c];
        if (!ray.intersectTriangle(A, B, C, false, hit)) continue;
        const d = hit.distanceTo(from);
        if (last ? d > bd : d < bd) { bd = d; best = { point: hit.clone(), a: [a, b, c].sort((p, q) => proto.at[p].distanceToSquared(hit) - proto.at[q].distanceToSquared(hit))[0] }; }
    }
    return best;
}
const wornCache = new Map();
// A picture laid on the model like a sewn patch. at: [x, y, z] in the model's units
// (y 0 at the feet); it is thrown along dir, w x h across.
export function patch(id, key, at, dir, w, h, lift = 0.006) {
    const k = id + '/' + key;
    if (wornCache.has(k)) return wornCache.get(k);
    const proto = protos.get(id), d = new THREE.Vector3(...dir).normalize(), N = 6;
    const right = new THREE.Vector3(0, 1, 0).cross(d).negate().normalize(), up = right.clone().cross(d).normalize();
    const spots = [], uv = [], index = [];
    const o = new THREE.Vector3(...at);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
        const p = o.clone().addScaledVector(right, (i / N - 0.5) * w).addScaledVector(up, (j / N - 0.5) * h);
        const s = strike(proto, p.clone().addScaledVector(d, -0.4), d);
        spots.push(s ? Object.assign(s, { depth: s.point.clone().sub(p).dot(d), p }) : { p, depth: null });
        uv.push(i / N, j / N);
    }
    // a corner past the edge, or in a dip, follows its neighbours instead
    const known = spots.filter(s => s.depth !== null).map(s => s.depth).sort((a, b) => a - b), mid = known[known.length >> 1] || 0;
    const near = spots.find(s => s.depth !== null) || { a: 0 };
    for (const s of spots) {
        if (s.depth === null || Math.abs(s.depth - mid) > Math.max(w, h) * 0.5) { s.depth = mid; if (s.a === undefined) s.a = near.a; }
    }
    // no sudden steps from the middle outward (down onto a cap's brim, say)
    const at2 = (i, j) => spots[j * (N + 1) + i], M = N / 2;
    const ease = (s, from, most) => { s.depth = Math.max(from.depth - most, Math.min(from.depth + most, s.depth)); };
    for (let q = 1; q <= M; q++) for (const e of [-1, 1]) ease(at2(M + e * q, M), at2(M + e * (q - 1), M), w / N * 1.6);
    for (let i = 0; i <= N; i++) for (let q = 1; q <= M; q++) for (const e of [-1, 1]) ease(at2(i, M + e * q), at2(i, M + e * (q - 1)), h / N * 0.8);
    for (const s of spots) {
        s.point = s.p.clone().addScaledVector(d, s.depth); s.normal = d.clone().negate();
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; index.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); }
    const g = worn(proto, spots, index, uv, lift);
    wornCache.set(k, g);
    return g;
}
// A strap from the shoulder on one side to the hip on the other (z: which side the bag
// hangs on), as wide as w. Also gives the place on the hip where the bag goes.
export function sash(id, side, hipY, neckY, w) {
    const k = id + '/sash';
    if (wornCache.has(k)) return wornCache.get(k);
    const proto = protos.get(id), N = 40;
    const reach = (y) => { let m = 0; for (const p of proto.at) if (Math.abs(p.y - y) < 0.02 && Math.abs(p.z) < 0.25) m = Math.max(m, Math.abs(p.z)); return m; };
    const hip = new THREE.Vector3(0, hipY, side * reach(hipY)), neck = new THREE.Vector3(0, neckY, -side * 0.075);
    const mid = hip.clone().add(neck).multiplyScalar(0.5), u = neck.clone().sub(hip).normalize(), f = new THREE.Vector3(1, 0, 0), across = u.clone().cross(f);
    const spots = [], index = [], uv = [];
    let bag = null;
    for (let i = 0; i <= N; i++) {
        const a = i / N * Math.PI * 2, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(f, Math.sin(a)), half = hip.distanceTo(neck) / 2;
        for (const s of [-1, 1]) {
            const from = mid.clone().addScaledVector(across, s * w / 2), hit = strike(proto, from, d, true);
            // never further out than the ends (an arm or the hair can be in the way)
            const r = Math.min(hit ? hit.point.distanceTo(from) : half, half * (1.02 - 0.45 * Math.abs(Math.sin(a))) + 0.02);
            spots.push({ point: from.clone().addScaledVector(d, r), normal: d, a: hit ? hit.a : spots[spots.length - 1].a });
            uv.push(i / N, (s + 1) / 2);
        }
        if (i === N / 2) bag = spots[spots.length - 1].point.clone();
        if (i < N) { const b = i * 2; index.push(b, b + 1, b + 3, b, b + 3, b + 2); }
    }
    const out = { geo: worn(proto, spots, index, uv, 0.012), bag };
    wornCache.set(k, out);
    return out;
}

// ---------------------------------------------------------------- one character
const skins = new Map();
// takes a builder's shapes away and leaves its joints (keep: groups to leave alone)
export function strip(root, keep = []) {
    const gone = [];
    root.traverse(o => {
        if (!o.isMesh || o.userData.isHull) return;
        for (let p = o; p; p = p.parent) if (keep.includes(p)) return;
        gone.push(o);
    });
    for (const o of gone) { o.parent.remove(o); if (!o.geometry.userData.shared) o.geometry.dispose(); }
}
// rig(id) -> null when the model isn't there. Add .obj to the joint it hangs on.
export function rig(id, look) {
    const proto = protos.get(id);
    if (!proto) return null;
    const scene = cloneRig(proto.scene), bones = [];
    let skin = null, hull = null;
    scene.traverse(o => {
        if (o.isBone) bones[proto.index.get(o.name)] = o;
        if (o.isSkinnedMesh) { if (o.userData.isHull) hull = o; else skin = o; }
    });
    hull.skeleton = skin.skeleton;       // one between them
    hull.raycast = () => {};
    if (look) {
        const k = id + '/' + look.key;
        if (!skins.has(k)) { const m = toon(0xffffff, { map: look.paint(proto.skin.material.map), unique: true }); m.userData.cached = true; skins.set(k, m); }
        skin.material = skins.get(k);
    }
    const obj = new THREE.Group();
    obj.add(scene);
    const world = proto.bones.map(b => b.world.clone()), clipQ = new THREE.Quaternion(), par = new THREE.Quaternion();
    const I = (name) => { const i = proto.index.get(name); return i === undefined ? -1 : i; };
    const st = { w: 0, clip: null, t: 0, mix: 0, was: null };
    return {
        obj, box: proto.box, I,
        bone: (name) => bones[I(name)] || null,
        find: (...names) => names.find(n => proto.index.has(n)),
        at: (name) => proto.bones[I(name)].pos.clone(),
        rest: (name) => proto.bones[I(name)].world.clone(),        // which way it's turned, standing at rest
        // put something on a bone, placed as if the model stood at rest
        pin(o, name) {
            const b = proto.bones[I(name)], inv = b.world.clone().invert(), holder = new THREE.Group();
            holder.quaternion.copy(inv);
            holder.scale.setScalar(1 / (b.scale || 1));
            holder.position.copy(b.pos).negate().applyQuaternion(inv).multiplyScalar(1 / (b.scale || 1));
            holder.add(o);
            bones[I(name)].add(holder);
            return o;
        },
        // something made by patch() or sash()
        wear(geo, mat) {
            const m = new THREE.SkinnedMesh(geo, mat);
            m.bindMode = skin.bindMode;
            skin.parent.add(m);
            m.position.copy(skin.position); m.quaternion.copy(skin.quaternion); m.scale.copy(skin.scale);
            m.bind(skin.skeleton, skin.bindMatrix);
            m.boundingSphere = skin.boundingSphere; m.boundingBox = skin.boundingBox;
            m.userData.noHull = true;
            return m;
        },
        // turns: bone index -> how far it has turned from rest, seen from obj.
        // clip: the animation to play over them (null for none), at `rate`; held: bones
        // that keep to turns even then. shift: bone index -> extra movement, seen from obj.
        // once: play it through from the start and stay on its last frame.
        pose(dt, turns, clip, rate, held, shift, once) {
            const c = clip && proto.clips[clip];
            if (c && st.clip !== c) {
                if (st.w >= 0.05) { st.mix = 1; st.was = bones.map(b => [b.quaternion.clone(), b.position.clone()]); }     // ease over from the last one
                if (st.w < 0.05 || once) st.t = once ? 0 : Math.random() * c.length;
                st.clip = c;
            }
            st.mix = Math.max(0, st.mix - dt * 8);
            st.w += ((c ? 1 : 0) - st.w) * Math.min(1, dt * 12);
            const p = st.clip, w = p && st.w > 0.004 ? st.w : 0;
            if (p) st.t = once ? Math.min(st.t + dt * (rate || 1), p.length - 0.001) : (st.t + dt * (rate == null ? 1 : rate) + p.length * 8) % p.length;
            for (let i = 0; i < bones.length; i++) {
                const r = proto.bones[i], b = bones[i], t = turns[i];
                par.copy(r.up < 0 ? r.base : world[r.up]);
                if (t) b.quaternion.copy(_q.copy(par).invert().multiply(t)).multiply(r.world);
                else b.quaternion.copy(r.q);
                if (w && !(held && held.has(i)) && p.turn[i]) b.quaternion.slerp(clipQ.fromArray(p.turn[i].evaluate(st.t)), w);
                if (st.mix) b.quaternion.slerp(st.was[i][0], st.mix);
                world[i].copy(par).multiply(b.quaternion);
                b.position.copy(r.p);
                if (w && p.move[i]) {                       // the hips' bobbing, but not their travel
                    _v.fromArray(p.move[i].evaluate(st.t));
                    if (p.mid) { _v.applyQuaternion(par).sub(p.mid); _v.y = 0; }     // (up a wall: its swaying, but not the climb)
                    else { _v.sub(r.p).applyQuaternion(par); _v.x = _v.z = 0; }
                    b.position.addScaledVector(_v.applyQuaternion(_q.copy(par).invert()), w);
                }
                if (st.mix) b.position.lerp(st.was[i][1], st.mix);
                if (shift && shift[i]) b.position.add(_v.copy(shift[i]).applyQuaternion(_q.copy(par).invert()).divideScalar(r.scale));
            }
        },
        done: () => !!st.clip && st.t >= st.clip.length - 0.01,
        // climbing: how far one round of it goes, and how fast it is going up right now (1 is average)
        travel: proto.clips.climb ? proto.clips.climb.travel : 0,
        surge: () => { const c = proto.clips.climb; return st.clip === c ? c.surge[Math.min(c.surge.length - 1, Math.floor(st.t / c.length * c.surge.length))] : 1; },
        // the rate to play a walk or a run at, so that the feet keep to the ground: `over` is how far
        // it moves this frame, forwards (or back: then it plays backwards), in the world's units.
        stride(clip, over, dt, most) {
            const pace = proto.clips[clip] ? paceOf(proto, proto.clips[clip]) * obj.getWorldScale(_v).y : 0;
            return pace && dt > 0 ? Math.max(-most, Math.min(most, over / pace / dt)) : 0;
        },
        length: (clip) => proto.clips[clip] ? proto.clips[clip].length : 0,
    };
}
// how a chain of joints has turned, all told, from the way it was built
export function turned(out, chain) {
    out.identity();
    for (const j of chain) {
        out.multiply(j.quaternion);
        if (j.userData.restInv) out.multiply(j.userData.restInv);
    }
    return out;
}

// a patch of cloth with a picture on it
export function patchMaterial(map) {
    const m = noOutline(toon(0xffffff, { map, transparent: true, alphaTest: 0.4, unique: true, side: THREE.DoubleSide }));
    m.userData.cached = true;
    return m;
}
