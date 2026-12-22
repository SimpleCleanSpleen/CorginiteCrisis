// Shrinks a downloaded Meshy .glb for the web: tidies the mesh, drops the maps the
// toon shading doesn't use, and saves the colour texture as a small WebP.
// If tools/meshy-palettes.json has an entry for the model's name, every texture
// colour is snapped to the nearest one listed there and swapped for the game's own,
// so the model comes out in the same flat colours as everything else.
//   node tools/prep-model.mjs in.glb public/assets/models/name.glb [texture size, default 512]
// Needs: npm i --no-save @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions sharp
// (three.js itself doesn't: the game loads the result with public/vendor/addons).
import { NodeIO } from '@gltf-transform/core';
import { EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, prune, weld, flatten, join, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const [src, out, size = '512'] = process.argv.slice(2);
const io = new NodeIO().registerExtensions([EXTTextureWebP]);
const doc = await io.read(src);
for (const m of doc.getRoot().listMaterials()) {
    m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);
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
await doc.transform(flatten(), join(), weld(), dedup(), prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [+size, +size], quality: 88 }));
await io.write(out, doc);
