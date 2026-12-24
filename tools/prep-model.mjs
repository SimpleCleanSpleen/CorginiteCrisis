// Shrinks a downloaded Meshy .glb for the web: tidies the mesh, drops the maps the
// toon shading doesn't use, and saves the colour texture as a small WebP.
// If tools/meshy-palettes.json has an entry for the model's name, every texture
// colour is snapped to the nearest one listed there and swapped for the game's own,
// so the model comes out in the same flat colours as everything else.
//   node tools/prep-model.mjs in.glb public/assets/models/name.glb [texture size, default 512]
// With --building the painted texture is kept, but lifted to the game's lighter, warmer
// range, and the muted teal window glass becomes an emissive map: about three windows
// in four lit, for the night and dusk streets.
//   node tools/prep-model.mjs in.glb public/assets/models/name.glb 1024 --building
// --glow keeps the colours as they are, and makes an emissive map of the bright ones (lava, fire,
// lit windows, crystals): the cave and hell models, which shine in the dark (`glow` in meshy.js).
// --squash=y,above,below flattens a model about the height y: what's above it is scaled by
// `above`, what's below by `below`, and
// anything lower than y2 by `lowest` (y,above,below,y2,lowest; the saucer: 0.238,0.72,0.5,-0.33,0.2).
// --mirror swaps left and right (the news chopper: its open door has to face us, nose to the right).
// --part=front,z (or back,z) keeps only what's in front of (or behind) the depth z, cut clean across: the
// phone booth and its open door come as one, and the door has to swing.
// Needs: npm i --no-save @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions sharp
// (three.js itself doesn't: the game loads the result with public/vendor/addons).
import { NodeIO } from '@gltf-transform/core';
import { EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, prune, weld, flatten, join, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const building = process.argv.includes('--building');
const squash = (process.argv.find(a => a.startsWith('--squash=')) || '').slice(9).split(',').map(Number);
const [src, out, size = '512'] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const io = new NodeIO().registerExtensions([EXTTextureWebP]);
const doc = await io.read(src);
for (const m of doc.getRoot().listMaterials()) {
    m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);
}
if (process.argv.includes('--mirror')) for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    for (const name of ['POSITION', 'NORMAL']) { const a = p.getAttribute(name), v = []; if (a) for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); v[0] = -v[0]; a.setElement(i, v); } }
    const ix = p.getIndices(), t = ix.getArray();
    for (let i = 0; i < t.length; i += 3) { const q = t[i]; t[i] = t[i + 1]; t[i + 1] = q; }
    ix.setArray(t);
}
const [half, zCut] = (process.argv.find(a => a.startsWith('--part=')) || '').slice(7).split(',');
if (half) for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    // clip every triangle at the plane: a corner on the wrong side slides back along its edges
    const sems = p.listSemantics(), at = sems.map(s => p.getAttribute(s)), P = sems.indexOf('POSITION'), sign = half === 'front' ? 1 : -1;
    const ix = p.getIndices().getArray(), verts = at.map(() => []), side = (c) => sign * (c[P][2] - zCut);
    const put = (c) => c.forEach((v, k) => verts[k].push(...v));
    for (let i = 0; i < ix.length; i += 3) {
        const tri = [0, 1, 2].map(j => at.map(a => a.getElement(ix[i + j], []))), poly = [];
        tri.forEach((a, j) => {
            const b = tri[(j + 1) % 3], da = side(a), db = side(b);
            if (da >= 0) poly.push(a);
            if (da >= 0 !== db >= 0) { const t = da / (da - db); poly.push(a.map((v, k) => v.map((x, n) => x + (b[k][n] - x) * t))); }
        });
        for (let j = 2; j < poly.length; j++) { put(poly[0]); put(poly[j - 1]); put(poly[j]); }
    }
    at.forEach((a, k) => a.setArray(new Float32Array(verts[k])));
    p.getIndices().setArray(Uint32Array.from({ length: verts[P].length / 3 }, (_, i) => i));
}
if (squash.length > 2) for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const [y, above, below, y2 = -Infinity, lowest = 1] = squash, pos = p.getAttribute('POSITION'), nor = p.getAttribute('NORMAL'), v = [];
    for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, v);
        const k = v[1] > y ? above : v[1] > y2 ? below : lowest;
        v[1] = k === lowest && v[1] < y2 ? y + (y2 - y) * below + (v[1] - y2) * k : y + (v[1] - y) * k; pos.setElement(i, v);
        if (nor) { nor.getElement(i, v); v[1] /= k; const l = Math.hypot(...v) || 1; nor.setElement(i, v.map(x => x / l)); }
    }
}
const palettes = JSON.parse(readFileSync(new URL('./meshy-palettes.json', import.meta.url)));
const palette = palettes[basename(out, '.glb')];
if (palette) {
    const rgb = (hex) => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
    const pairs = Object.entries(palette).map(([from, to]) => [rgb(from), rgb(to)]);
    for (const t of doc.getRoot().listTextures()) {
        // the median clears the thin fringes between colours before they're snapped
        const { data, info } = await sharp(Buffer.from(t.getImage())).removeAlpha().resize(1024, 1024).median(5).raw().toBuffer({ resolveWithObject: true });
        for (let i = 0; i < data.length; i += 3) {
            let best = Infinity, to;
            for (const [f, g] of pairs) {
                const d = (data[i] - f[0]) ** 2 + (data[i + 1] - f[1]) ** 2 + (data[i + 2] - f[2]) ** 2;
                if (d < best) { best = d; to = g; }
            }
            data[i] = to[0]; data[i + 1] = to[1]; data[i + 2] = to[2];
        }
        t.setImage(await sharp(data, { raw: info }).median(5).png().toBuffer()).setMimeType('image/png');
    }
}
if (process.argv.includes('--glow')) for (const m of doc.getRoot().listMaterials()) await paintGlow(m);
if (building) for (const m of doc.getRoot().listMaterials()) await paintBuilding(m);
await doc.transform(flatten(), join(), weld(), dedup(), prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [+size, +size], quality: 88 }));
await io.write(out, doc);

// (function declarations, so they are hoisted above their use)
async function paintGlow(m) {
    const { data, info } = await sharp(Buffer.from(m.getBaseColorTexture().getImage())).removeAlpha().resize(1024, 1024).raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i += 3) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const hot = r > 215 && g > 85 && b < g * 0.72, cyan = g > 165 && b > 165 && r < b * 0.78, pink = r > 195 && b > 140 && g < r * 0.74;
        if (!hot && !cyan && !pink) data[i] = data[i + 1] = data[i + 2] = 0;
    }
    m.setEmissiveTexture(doc.createTexture('glow').setImage(await sharp(data, { raw: info }).blur(0.8).png().toBuffer()).setMimeType('image/png')).setEmissiveFactor([1, 1, 1]);
}
async function paintBuilding(m) {
    const t = m.getBaseColorTexture(), N = 1024;
    const { data, info } = await sharp(Buffer.from(t.getImage())).removeAlpha().resize(N, N).raw().toBuffer({ resolveWithObject: true });
    // the window glass: teal, but greyer than any painted trim or awning
    const glass = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) {
        const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
        if (g > r + 14 && b > r + 6 && g > 68 && g >= b - 4 && (g - r) / g < 0.44) glass[i] = 1;
    }
    // the panes of one window sit a few pixels apart: grow them together, then
    // light whole windows at a time
    const R = 5, near = new Uint8Array(N * N), tmp = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = -R; k <= R; k++) if (glass[y * N + Math.min(N - 1, Math.max(0, x + k))]) { tmp[y * N + x] = 1; break; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = -R; k <= R; k++) if (tmp[Math.min(N - 1, Math.max(0, y + k)) * N + x]) { near[y * N + x] = 1; break; }
    const label = new Int32Array(N * N), lit = [0];
    let seed = 7;
    for (let i = 0; i < N * N; i++) {
        if (!near[i] || label[i]) continue;
        const id = lit.length, stack = [i];
        seed = (seed * 9301 + 49297) % 233280;
        lit.push(seed / 233280 < 0.75 ? 1 : 0);
        label[i] = id;
        while (stack.length) {
            const p = stack.pop(), x = p % N;
            for (const q of [x > 0 ? p - 1 : -1, x < N - 1 ? p + 1 : -1, p - N, p + N]) if (q >= 0 && q < N * N && near[q] && !label[q]) { label[q] = id; stack.push(q); }
        }
    }
    const glow = Buffer.alloc(N * N * 3);
    let any = false;
    for (let i = 0; i < N * N; i++) if (glass[i] && lit[label[i]]) { glow[i * 3] = 0xF2; glow[i * 3 + 1] = 0xC4; glow[i * 3 + 2] = 0x78; any = true; }
    // lift the colours
    for (let i = 0; i < data.length; i += 3) {
        const c = [0, 1, 2].map(k => 255 * Math.pow(data[i + k] / 255, [0.66, 0.68, 0.72][k]));
        const l = (c[0] + c[1] + c[2]) / 3;
        for (let k = 0; k < 3; k++) data[i + k] = Math.round(l + (c[k] - l) * 0.94);
    }
    t.setImage(await sharp(data, { raw: info }).png().toBuffer()).setMimeType('image/png');
    if (any) m.setEmissiveTexture(doc.createTexture('glow').setImage(await sharp(glow, { raw: info }).blur(0.8).png().toBuffer()).setMimeType('image/png')).setEmissiveFactor([1, 1, 1]);
}
