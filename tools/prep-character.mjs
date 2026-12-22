// Shrinks a rigged Meshy character for the web and puts its animations in one file:
// drops the maps the toon shading doesn't use, shrinks the texture, and keeps only
// what the game plays (each bone's turning, and the hips' movement).
//   node tools/prep-character.mjs rigged.glb public/assets/models/name.glb walk=walk.glb idle=idle.glb [size=512]
// A clip ending in :loop has its best-matching stride cut out, for actions that
// start and stop (walk=push.glb:loop). bits=y drops loose scraps of mesh that sit
// entirely above y (a stray wire on a hat, say).
// Needs: npm i --no-save @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions sharp
import { NodeIO } from '@gltf-transform/core';
import { EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, prune, quantize, resample, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';

const [src, out, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.map(a => { const i = a.indexOf('='); return [a.slice(0, i), a.slice(i + 1)]; }));
const { size = '512', bits, ...clips } = opt;
const io = new NodeIO().registerExtensions([EXTTextureWebP, KHRMeshQuantization]);
const doc = await io.read(src), root = doc.getRoot(), buffer = root.listBuffers()[0];
for (const m of root.listMaterials()) m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) { p.setAttribute('TANGENT', null); if (bits) dropBits(p, +bits); }
root.listAnimations().forEach(a => a.dispose());
const nodes = new Map(root.listNodes().map(n => [n.getName(), n]));

for (const [name, spec] of Object.entries(clips)) {
    const [file, mode] = spec.split(':');
    const from = (await io.read(file)).getRoot().listAnimations()[0];
    const tracks = [];
    for (const c of from.listChannels()) {
        const bone = c.getTargetNode().getName(), path = c.getTargetPath();
        if (path !== 'rotation' && !(path === 'translation' && /hips/i.test(bone))) continue;
        tracks.push({ bone, path, t: c.getSampler().getInput().getArray(), v: c.getSampler().getOutput().getArray(), n: path === 'rotation' ? 4 : 3 });
    }
    const end = Math.max(...tracks.map(k => k.t[k.t.length - 1])), FPS = 24;
    let t0 = 0, t1 = end;
    if (mode === 'loop') {
        let best = Infinity;
        const N = Math.floor(end * FPS), pose = Array.from({ length: N }, (_, i) => tracks.filter(k => k.n === 4).flatMap(k => at(k, i / FPS)));
        const gap = (a, b) => pose[a].reduce((s, x, i) => s + (x - pose[b][i]) ** 2, 0);
        for (let i = Math.ceil(N * 0.2); i < N * 0.8; i++) for (let j = i + Math.round(0.7 * FPS); j < Math.min(N * 0.8, i + 3 * FPS); j++) {
            const g = gap(i, j) + gap(i + 1, j + 1);
            if (g < best) { best = g; t0 = i / FPS; t1 = j / FPS; }
        }
        console.log(name, 'loop', t0.toFixed(2), '-', t1.toFixed(2), 'gap', best.toFixed(4));
    }
    const n = Math.max(2, Math.round((t1 - t0) * FPS)), anim = doc.createAnimation(name);
    const input = doc.createAccessor().setType('SCALAR').setBuffer(buffer).setArray(Float32Array.from({ length: n + 1 }, (_, i) => i * (t1 - t0) / n));
    for (const k of tracks) {
        const a = [];
        for (let i = 0; i <= n; i++) a.push(...at(k, t0 + i * (t1 - t0) / n));
        if (mode === 'loop') for (let q = 0; q < k.n; q++) {           // close the last little gap over the final frames
            const d = a[q] - a[n * k.n + q];
            for (let i = 0; i <= 5; i++) a[(n - i) * k.n + q] += d * (1 - i / 6);
        }
        const o = doc.createAccessor().setType(k.n === 4 ? 'VEC4' : 'VEC3').setBuffer(buffer).setArray(new Float32Array(a));
        const s = doc.createAnimationSampler().setInput(input).setOutput(o).setInterpolation('LINEAR');
        anim.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(nodes.get(k.bone)).setTargetPath(k.path).setSampler(s));
    }
}
// a touch lighter and softer, like the rest of the game's colours
for (const t of root.listTextures()) {
    const { data, info } = await sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i += 3) {
        const c = [0, 1, 2].map(k => 255 * Math.pow(data[i + k] / 255, 0.86)), l = (c[0] + c[1] + c[2]) / 3;
        for (let k = 0; k < 3; k++) data[i + k] = Math.max(0, Math.min(255, Math.round(l + (c[k] - l) * 0.86)));
    }
    t.setImage(await sharp(data, { raw: info }).png().toBuffer()).setMimeType('image/png');
}
await doc.transform(resample(), dedup(), quantize({ pattern: /^(NORMAL|TEXCOORD|JOINTS|WEIGHTS)(_\d+)?$/ }), prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [+size, +size], quality: 88 }));
await io.write(out, doc);

function at(k, t) {
    let i = 0;
    while (i < k.t.length - 2 && k.t[i + 1] < t) i++;
    const f = Math.min(1, Math.max(0, (t - k.t[i]) / (k.t[i + 1] - k.t[i] || 1))), a = k.v.slice(i * k.n, i * k.n + k.n), b = k.v.slice((i + 1) * k.n, (i + 2) * k.n);
    const s = k.n === 4 && a.reduce((m, x, q) => m + x * b[q], 0) < 0 ? -1 : 1;
    const r = Array.from(a, (x, q) => x + (b[q] * s - x) * f);
    if (k.n === 3) return r;
    const l = Math.hypot(...r);
    return r.map(x => x / l);
}
function dropBits(prim, minY) {
    const pos = prim.getAttribute('POSITION'), ix = prim.getIndices().getArray(), up = new Map(), id = [], v = [];
    for (let i = 0; i < pos.getCount(); i++) { const k = pos.getElement(i, v).map(x => x.toFixed(4)).join(); if (!up.has(k)) up.set(k, i); id.push(up.get(k)); }
    const find = (i) => { while (id[i] !== i) i = id[i]; return i; };
    for (let i = 0; i < ix.length; i += 3) { const a = find(ix[i]); id[find(ix[i + 1])] = a; id[find(ix[i + 2])] = find(a); }
    const low = new Map();
    for (let i = 0; i < pos.getCount(); i++) { const r = find(i); low.set(r, Math.min(low.get(r) ?? Infinity, pos.getElement(i, v)[1])); }
    const keep = [];
    for (let i = 0; i < ix.length; i += 3) if (low.get(find(ix[i])) < minY) keep.push(ix[i], ix[i + 1], ix[i + 2]);
    console.log('pieces', [...low.values()].map(y => y.toFixed(3)).join(' '), '| dropped', (ix.length - keep.length) / 3, 'triangles');
    prim.getIndices().setArray(new Uint16Array(keep));
}
