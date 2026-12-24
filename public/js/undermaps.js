// The two maps under the ground, reached through the cave at the far end of the desert:
//   CaveMap  the crystal cave: two missions, the crystal boss, and the skull gate down to hell
//   HellMap  hell: six stops on islands in a lake of lava, up to the burning ziggurat
// They work just like the story map above (overworld.js: walking, stops, card, camera), with
// their own land, paths and scenery. game.js opens them (openMap({ where: 'cave' | 'hell' })).
// The stops have no levels yet: they are grey "coming soon" ones until game.js has a level for
// their number. The stops at the ends ('up' and 'down' ids below) lead from map to map.
// Most of the scenery is built in code (underworld3d.js); the landmarks are Meshy models
// (MESHY_UNDER in meshy.js), left out if they haven't loaded.
import * as THREE from 'three';
import { toon, noOutline, basic, G, S, B, Cy, Co, addOutlines } from './toon.js';
import { Overworld, LAND_Y, rng, coast, bake } from './overworld.js';
import { meshy, underReady } from './meshy.js';
import { buildWalker } from './models.js';
import { buildDune } from './desert3d.js';
import { buildHangingBuilding, buildCrystalCluster, buildStalagmite, buildCrystalBoss, buildBrazierPillar, buildRockSpire, buildZiggurat, buildRitualCircle,
    caveFloorTex, basaltTex } from './underworld3d.js';

const LAKE_Y = -70;         // the lake (or the lava) lies well below the land
const CAM = [1500, 2250];   // lower than the map above, to see more of the cavern's far side: height, and how far south

// a soft round glow, for the light that crystals and fires throw on the ground
let glowTexture = null;
function glowTex() {
    if (glowTexture) return glowTexture;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return (glowTexture = new THREE.CanvasTexture(c));
}
// scenery that is never animated on a map (so it can be merged with the rest)
const still = (m) => { delete m.userData.update; return m; };

class UnderMap extends Overworld {
    // each map gives: nodes, paths, coastPoints, look, scenery(), life(dt)
    *build() {
        const L = this.look;
        this.madeWithModels = underReady();     // (if not, game.js builds the map again once they're in)
        this.scene.background = new THREE.Color(L.fog);
        this.scene.fog = new THREE.Fog(L.fog, 1, 2);        // (set by the zoom, in follow)
        this.coasts = {};
        for (const k of Object.keys(this.coastPoints)) this.coasts[k] = coast(this.coastPoints[k], k.charCodeAt(0) * 7, 110);
        this.scene.add(new THREE.AmbientLight(L.ambient[0], L.ambient[1]), new THREE.HemisphereLight(L.sky, L.bounce, L.hemi));
        const key = new THREE.DirectionalLight(L.key[0], L.key[1]);
        key.position.set(-0.6, 1.4, 0.9);
        this.scene.add(key);
        this.foot = [];
        this.statics = new THREE.Group();
        this.halos = [];
        yield;
        this.buildLake();
        this.buildGround();
        yield;
        this.buildPath();
        this.buildSlabs();
        yield;
        this.buildPads();
        yield;
        this.scenery();
        yield;
        yield* this.bakeStatic();
        this.buildHalos();
        this.buildMotes();
        this.buildDogs();
    }
    groundY() { return LAND_Y; }                // bridges are level with the land
    maxHeightAt(x, z, hw) { return super.maxHeightAt(x, z, hw) * 1.23 * CAM[0] / CAM[1]; }

    // ------------------------------------------------------------ the ground
    buildLake() {
        const L = this.look;
        this.lakeTex = L.lake();
        this.lakeTex.repeat.set(L.lakeRepeat, L.lakeRepeat);
        const lake = new THREE.Mesh(new THREE.PlaneGeometry(26000, 26000), noOutline(basic(L.lakeColor, { map: this.lakeTex })));
        lake.rotation.x = -Math.PI / 2;
        lake.position.y = LAKE_Y;
        this.scene.add(lake);
        // bubbles in the lava, ripples on the water: they swell and are gone, each somewhere new
        this.pops = [];
        for (let i = 0; i < 46; i++) this.pops.push({ t: i / 46 * 3, x: 0, z: 0 });
        this.popMesh = new THREE.InstancedMesh(L.pop(), noOutline(basic(L.popColor, { transparent: true, opacity: 0.75 })), this.pops.length);
        this.popMesh.frustumCulled = false;
        this.popObj = new THREE.Object3D();
        this.scene.add(this.popMesh);
        for (const p of this.pops) this.movePop(p);
    }
    movePop(p) {
        const [x0, x1, z0, z1] = this.area;
        for (let k = 0; k < 8; k++) {
            p.x = x0 + Math.random() * (x1 - x0); p.z = z0 + Math.random() * (z1 - z0);
            if (!this.onLand(p.x, p.z, 90)) return;
        }
        p.x = x0 - 3000;        // no room found: out of sight this time
    }
    buildGround() {
        const L = this.look, tex = L.floor().clone();
        tex.needsUpdate = true;
        tex.repeat.set(1 / 620, 1 / 620);           // (the ground's own coordinates are in map units)
        const top = toon(L.land, { map: tex, unique: true, emissive: L.floorGlow }), side = toon(L.cliff);
        for (const k of Object.keys(this.coasts)) {
            const geo = new THREE.ExtrudeGeometry(new THREE.Shape(this.coasts[k].map(([x, z]) => new THREE.Vector2(x, -z))), { depth: 220, bevelEnabled: false, curveSegments: 1 });
            const m = new THREE.Mesh(geo, [top, side]);
            m.rotation.x = -Math.PI / 2;
            m.position.y = LAND_Y - 220;
            this.scene.add(addOutlines(m));
            // the glow where the lake meets the rock
            const c = this.centroid(k), rim = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(this.coasts[k].map(([x, z]) => {
                const dx = x - c[0], dz = z - c[1], d = Math.hypot(dx, dz) || 1;
                return new THREE.Vector2(x + dx / d * 46, -(z + dz / d * 46));
            }))), noOutline(basic(L.rim)));
            rim.rotation.x = -Math.PI / 2;
            rim.position.y = LAKE_Y + 2;
            this.scene.add(rim);
        }
    }
    // where a path leaves the land, a bridge of slabs (stone in hell, planks in the cave)
    buildSlabs() {
        const L = this.look, r = rng(6);
        for (const e of this.edges) {
            let since = 99, n = 0;
            for (let j = 0; j < e.pts.length - 1; j++) {
                const p = e.pts[j], q = e.pts[j + 1];
                since += p.distanceTo(q);
                if (since < 38 || (this.onLand(p.x, p.z) && this.onLand(q.x, q.z, 30) && !this.offLand(p.x, p.z, 50))) continue;
                since = 0;
                const g = G(this.statics, p.x, LAND_Y - 9, p.z);
                g.rotation.y = -Math.atan2(q.z - p.z, q.x - p.x);
                B(g, L.slab[n % L.slab.length], 34, 18, 112 + r() * 14, 0, 0, 0).rotation.y = (r() - 0.5) * 0.08;
                if (n++ % 4 === 0) for (const s of [-1, 1]) {
                    Cy(g, L.post, 6, 8, 70, 0, 26, s * 58, 6);
                    S(g, L.lamp, 9, 9, 9, 0, 66, s * 58);
                    Cy(g, L.post, 9, 12, 120, 0, -62, s * 40, 6);
                }
                addOutlines(g);
            }
        }
    }
    offLand(x, z, d) { return [[d, 0], [-d, 0], [0, d], [0, -d]].some(([dx, dz]) => !this.onLand(x + dx, z + dz)); }

    // ------------------------------------------------------------ scenery helpers
    place(...a) { const w = super.place(...a); this.last = w.position; return w; }      // (it may have moved to find room: last is where it went)
    // a Meshy landmark by a stop (skipped until it has loaded)
    model(id, x, z, h, ry) {
        const m = meshy(id);
        return m ? this.place(m, x, z, { h, ry }) : null;
    }
    // something standing in the lake
    inLake(m, x, z, opts) { return this.place(m, x, z, { ...opts, y: LAKE_Y - 14 }); }
    // light on the ground: [x, z, radius, colour, flicker]
    halo(x, z, radius, color, flicker = 0.08, y = LAND_Y + 2.5) { this.halos.push({ x, z, y, radius, color, flicker, ph: x * 0.7 + z }); }
    buildHalos() {
        this.haloMat = new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
        this.haloMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), this.haloMat, this.halos.length);
        this.haloMesh.frustumCulled = false;
        const c = new THREE.Color();
        this.halos.forEach((h, i) => this.haloMesh.setColorAt(i, c.setHex(h.color)));
        this.scene.add(this.haloMesh);
    }
    // sprinkle things over the land, clear of the paths, the stops and each other.
    // make(r) -> { m, h, r: how much room it needs, glow, lit: how wide its light is }
    scatter(seed, count, make) {
        const r = rng(seed), [x0, x1, z0, z1] = this.area;
        for (let i = 0, n = 0; i < count * 40 && n < count; i++) {
            const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), t = make(r, n), R = t.r;
            if (!this.onLand(x, z) || this.offLand(x, z, R) || this.nearPath(x, z, R + 60)) continue;
            if (this.nodes.some(k => Math.hypot(k.p[0] - x, k.p[1] - z) < R + 130) || this.foot.some(f => Math.hypot(f.x - x, f.z - z) < f.r + R)) continue;
            if (this.maxHeightAt(x, z, R) < t.h) continue;
            const m = t.build();
            m.rotation.y = (r() - 0.5) * 0.9;
            this.place(m, x, z, { h: t.h });
            if (t.glow) this.halo(x, z, t.lit || R * 3, t.glow, t.flicker);
            n++;
        }
    }
    // specks drifting up through the air round wherever the camera is
    buildMotes() {
        const n = 170, pos = new Float32Array(n * 3);
        this.motes = [];
        for (let i = 0; i < n; i++) this.motes.push({ x: (Math.random() - 0.5) * 4600, z: (Math.random() - 0.5) * 3600, y: Math.random() * 900, v: 0.5 + Math.random(), ph: Math.random() * 6 });
        this.moteGeo = new THREE.BufferGeometry();
        this.moteGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const p = new THREE.Points(this.moteGeo, new THREE.PointsMaterial({ color: this.look.mote, size: 5, sizeAttenuation: false, transparent: true, opacity: 0.8, depthWrite: false, fog: false }));
        p.frustumCulled = false;
        this.scene.add(p);
    }

    // ------------------------------------------------------------ entering, and every frame
    enter(opts) {
        opts = opts || {};
        this.active = true;
        this.refreshPads();
        const u = this.hooks.unlocks();
        this.split = false;
        this.ferret.visible = !!u.ferret;
        this.pack = { members: [this.dogs.corgi, ...this.team(u)], route: null };
        this.groups = [this.pack];
        this.activeGroup = this.pack;
        for (const d of Object.values(this.dogs)) d.w.visible = this.pack.members.includes(d);
        const idx = (id) => this.nodes.findIndex(n => n.id === id);
        this.progress = u.progress || 0;
        this.near = -1;
        this.setGates(opts);
        this.placeGroup(this.pack, this.nodes[Math.max(0, idx(opts.at))].key);
        this.wake();
    }
    update(dt) {
        const t = this.t += dt;
        this.updateGroup(this.pack, dt);
        this.lookAround();
        if (this.ferret.visible && this.ferret.userData.update) this.ferret.userData.update(dt, 'idle');
        this.updateStops();
        // the lake drifts, and its bubbles come and go
        const [dx, dz] = this.look.drift, o = this.popObj;
        this.lakeTex.offset.set(t * dx + Math.sin(t * 0.3) * 0.01, t * dz + Math.cos(t * 0.23) * 0.01);
        this.pops.forEach((p, i) => {
            p.t += dt;
            if (p.t > 3) { p.t -= 3; this.movePop(p); }
            this.look.popShape(o, p.t / 3);
            o.position.set(p.x, LAKE_Y + 4, p.z);
            o.updateMatrix();
            this.popMesh.setMatrixAt(i, o.matrix);
        });
        this.popMesh.instanceMatrix.needsUpdate = true;
        o.rotation.set(0, 0, 0);
        this.halos.forEach((h, i) => {
            o.position.set(h.x, h.y, h.z);
            o.scale.setScalar(h.radius * (1 + h.flicker * (Math.sin(t * 7 + h.ph) * 0.6 + Math.sin(t * 2.3 + h.ph * 2) * 0.6)));
            o.updateMatrix();
            this.haloMesh.setMatrixAt(i, o.matrix);
        });
        this.haloMesh.instanceMatrix.needsUpdate = true;
        for (const a of this.anim) a.userData.update(dt);
        this.life(dt);
        this.follow(this.pack.pos, dt, this.view);
        const pos = this.moteGeo.attributes.position, c = this.camLook;
        this.motes.forEach((m, i) => {
            m.y += this.look.moteRise * m.v * dt;
            if (m.y > 900) m.y -= 900;
            // (wrapped round the camera, so there are always some about)
            const x = c.x + ((m.x - c.x) % 4600 + 6900) % 4600 - 2300, z = c.z + ((m.z - c.z) % 3600 + 5400) % 3600 - 1800;
            pos.setXYZ(i, x + Math.sin(t * 0.8 + m.ph) * 30, m.y, z);
        });
        pos.needsUpdate = true;
    }
    follow(lead, dt, bounds) {
        super.follow(lead, dt, bounds);
        const z = (this.hooks.zoom || 1) * this.userZoom, d = Math.hypot(...CAM) * z;
        this.camera.position.set(this.camera.position.x, CAM[0] * z, this.camLook.z + CAM[1] * z);
        this.camera.lookAt(this.camLook);
        this.scene.fog.near = d * 1.25; this.scene.fog.far = d + 3200;
    }
}

// ==================================================================== THE CAVE
const CAVE_NODES = [
    { id: 'desert', p: [-2750, 60], area: 'THE CAVE MOUTH', label: '▲' },
    { id: 19, p: [-1650, -300], area: 'THE MUSHROOM GROTTO' },
    { id: 20, p: [480, 160], area: 'THE UPSIDE-DOWN CITY' },
    { id: 21, p: [1750, -260], area: 'THE CRYSTAL HEART' },
    { id: 'hell', p: [2950, 330], area: 'THE WAY DOWN', label: '▼' },
];
export class CaveMap extends UnderMap {
    get backLabel() { return '◀ DESERT'; }
    get nodes() { return CAVE_NODES; }
    get paths() {
        return { junctions: {}, loose: [], branches: [], road: 0xC9B8E8, dash: 0x4A3A7A, edges: [
            ['desert', '19', [[-2250, 330]]], ['19', '20', [[-1080, 120], [-520, 180], [0, 420]]], ['20', '21', [[1080, 440]]], ['21', 'hell', [[2350, -60]]]] };
    }
    get coastPoints() {
        return {
            west: [[-3450, -500], [-2850, -1050], [-1900, -1200], [-1050, -950], [-760, -300], [-800, 500], [-1250, 1000], [-2200, 1200], [-3100, 950], [-3500, 300]],
            east: [[-240, -450], [250, -950], [1100, -1200], [2100, -1250], [3100, -900], [3650, -200], [3550, 600], [2900, 1100], [1900, 1250], [800, 1150], [0, 950], [-280, 300]],
        };
    }
    get barriers() { return []; }
    get area() { return [-3700, 3900, -2300, 1500]; }
    get view() { return [-2300, 2700, -420, 330]; }
    get look() {
        return {
            fog: 0x17143A, ambient: [0xC8C0FF, 1.15], sky: 0xA8C8FF, bounce: 0x6A4AA0, hemi: 0.8, key: [0xE4DCFF, 1.5],
            floor: caveFloorTex, land: 0xFFFFFF, floorGlow: 0x2A2450, cliff: 0x3A3066, rim: 0x4FC4DC,
            lake: waterTex, lakeRepeat: 22, lakeColor: 0xffffff, drift: [0.004, 0.006],
            pop: () => new THREE.TorusGeometry(40, 2.4, 4, 28).rotateX(-Math.PI / 2), popColor: 0x8FE8FF,
            popShape: (o, k) => { const s = k < 0.7 ? 0.2 + k * 1.6 : 0; o.scale.set(s, s ? 1 - k : 0, s); },      // a ripple, spreading
            slab: [0xA8785A, 0x98684E, 0xB48662], post: 0x7A5444, lamp: glowing(0x8FFFE0),
            mote: 0xB9E8FF, moteRise: 28,
        };
    }
    scenery() {
        // the way in: sand blown down from the desert, in a shaft of daylight
        this.place(buildDune(360, 95), -3080, -190, { w: 420, y: LAND_Y - 60 });
        this.place(buildDune(260, 80), -2700, -330, { w: 280, y: LAND_Y - 50 });
        this.place(buildDune(260, 75), -2980, 420, { w: 260, y: LAND_Y - 45 });
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(130, 330, 1500, 24, 1, true),
            noOutline(new THREE.MeshBasicMaterial({ color: 0xFFE2A0, transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })));
        shaft.position.set(-2800, LAND_Y + 740, 20);
        shaft.rotation.z = 0.08;
        this.scene.add(shaft);
        this.halo(-2750, 40, 520, 0xFFD890, 0.02);
        // the mushroom grotto, and the lizards' crystal mine
        for (const [x, z, h, ry] of [[-1950, -640, 330, 0.3], [-1330, -640, 250, -0.6], [-2380, -330, 200, 1.4], [-1150, 560, 210, 2.2]]) {
            if (this.model('mushrooms', x, z, h, ry)) this.halo(this.last.x, this.last.z, h * 1.2, 0x3FD8C0);
        }
        if (this.model('minecamp', -2000, 720, 330, -0.25)) this.halo(this.last.x, this.last.z, 420, 0xFFB060);
        // the crystal heart: the great geode, with its keeper asleep on his feet beside it
        if (this.model('geode', 1720, -800, 520, 0)) this.halo(this.last.x, this.last.z + 200, 620, 0xE070E0);
        const boss = buildCrystalBoss();
        this.place(boss, 2230, -640, { h: 380, ry: -0.9 });
        this.halo(this.last.x, this.last.z, 380, 0x9B6CFF);
        // the skull gate down to hell, glowing red
        if (this.model('hellgate', 3000, -170, 470, 0)) this.halo(this.last.x, this.last.z + 230, 480, 0xFF6A2A, 0.14);
        // the upside-down city, hanging from the roof over the lake
        const r = rng(12);
        for (const [z, y, s, step] of [[-1560, 900, 1, 330], [-2150, 1150, 1.5, 520]]) for (let x = -3300; x < 3700; x += step + r() * 130) {
            const w = (170 + r() * 110) * s, h = y - 60 - r() * 300 * s;
            const b = still(buildHangingBuilding(w, h, Math.floor(r() * 50)));
            b.position.set(x, y, z + (r() - 0.5) * 160);
            this.statics.add(b);
            this.halo(x, z + 60, w * 1.3, [0x6FE3FF, 0xC77DFF, 0xFF7AD9][Math.floor(r() * 3)], 0.03, LAKE_Y + 3);
        }
        // pillars of rock in the lake, and crystals and stalagmites everywhere
        for (const [x, z, h] of [[-3750, -900, 620], [-520, -1000, 420], [-560, 900, 170], [3950, -900, 640], [-3850, 700, 420], [4050, 500, 460], [-480, -520, 200]]) this.inLake(buildStalagmite(h), x, z, { h });
        const glow = [0x6FE3FF, 0xC77DFF, 0x7C8CFF, 0xFF7AD9, 0x8FFFE0];
        this.scatter(31, 34, (q) => {
            const hue = Math.floor(q() * 5), h = 70 + q() * 130;
            return { h, r: h * 0.5, glow: glow[hue], build: () => buildCrystalCluster(100, hue) };
        });
        this.scatter(32, 26, (q) => { const h = 90 + q() * 170; return { h, r: h * 0.35, build: () => buildStalagmite(h) }; });
        this.scatter(33, 16, (q) => { const h = 80 + q() * 50; return { h, r: h * 0.7, glow: 0x3FD8C0, build: () => meshy('mushrooms') || buildCrystalCluster(80, 4) }; });
        this.buildBats();
    }
    // a few bats flit about over the lake
    buildBats() {
        this.bats = [];
        const body = toon(0x5A4A8A), wing = toon(0x3E3268, { side: THREE.DoubleSide });
        const wg = new THREE.BufferGeometry().setFromPoints([[0, 0, -14], [0, 0, 16], [34, 6, -10], [0, 0, 16], [30, 2, 20], [34, 6, -10], [34, 6, -10], [30, 2, 20], [66, 0, 4]].map(p => new THREE.Vector3(...p)));
        wg.computeVertexNormals();
        for (let i = 0; i < 7; i++) {
            const g = G(this.scene), wings = [];
            S(g, body, 11, 11, 17, 0, 0, 0);
            for (const s of [-1, 1]) {
                Co(g, body, 5, 14, s * 6, 13, -8, 5);
                S(g, glowing(0xFFE27A), 2.4, 2.4, 2.4, s * 4, 3, -16);
                const w = new THREE.Mesh(wg, wing);
                w.scale.x = s;
                wings.push(G(g, s * 6, 2, 0)); wings[wings.length - 1].add(w);
            }
            this.bats.push({ g, wings, x: -2400 + i * 850, z: -300 + (i % 3) * 330, R: 260 + (i % 3) * 120, v: 0.5 + (i % 4) * 0.12, ph: i * 1.9 });
        }
    }
    life() {
        const t = this.t;
        for (const b of this.bats) {
            const a = t * b.v + b.ph;
            b.g.position.set(b.x + Math.cos(a) * b.R * 1.6, 330 + Math.sin(t * 1.7 + b.ph) * 50, b.z + Math.sin(a) * b.R);
            b.g.rotation.y = Math.atan2(Math.sin(a) * 1.6, -Math.cos(a));       // nose (-z) along the loop
            const flap = Math.sin(t * 15 + b.ph) * 0.75;
            b.wings[0].rotation.z = -flap; b.wings[1].rotation.z = flap;
        }
    }
}

// ======================================================================= HELL
const HELL_NODES = [
    { id: 'cave', p: [-3050, -480], area: 'THE GATES OF HELL', label: '▲' },
    { id: 22, p: [-2200, -260], area: 'THE GATES OF HELL' },
    { id: 23, p: [-1000, 860], area: 'THE DEAD LETTER OFFICE' },
    { id: 24, p: [60, 1080], area: 'THE BURNT WOOD' },
    { id: 25, p: [1000, -300], area: 'THE CASTLE' },
    { id: 26, p: [2080, 960], area: 'THE RITUAL GROUNDS' },
    { id: 27, p: [3400, -260], area: 'THE BURNING ZIGGURAT' },
];
export class HellMap extends UnderMap {
    get backLabel() { return '◀ CAVE'; }
    get nodes() { return HELL_NODES; }
    get paths() {
        return { junctions: {}, loose: [], branches: [], road: 0xE8B88A, dash: 0x5A2020, edges: [
            ['cave', '22', [[-2640, -120]]], ['22', '23', [[-1780, 160], [-1420, 640]]], ['23', '24', [[-480, 1220]]], ['24', '25', [[420, 700], [560, 80]]],
            ['25', '26', [[1420, 60], [1620, 640]]], ['26', '27', [[2620, 880], [2960, 160]]]] };
    }
    get coastPoints() {
        return {
            gates: [[-3700, -900], [-3200, -1350], [-2300, -1250], [-1750, -800], [-1680, -100], [-2050, 280], [-2900, 300], [-3600, -100]],
            office: [[-1560, 700], [-1150, 200], [-300, 180], [400, 420], [620, 900], [350, 1500], [-500, 1700], [-1250, 1500]],
            keep: [[300, -700], [700, -1250], [1500, -1250], [1900, -700], [1750, -120], [1250, 150], [600, 120], [280, -200]],
            grounds: [[1380, 820], [1750, 420], [2450, 400], [2800, 850], [2700, 1400], [2100, 1600], [1550, 1400]],
            temple: [[2680, -700], [3050, -1500], [3900, -1700], [4600, -1200], [4700, -400], [4250, 220], [3400, 350], [2800, 60]],
        };
    }
    get barriers() { return []; }
    get area() { return [-3900, 4900, -2200, 1900]; }
    get view() { return [-2600, 3500, -420, 780]; }
    get look() {
        return {
            fog: 0x4A1218, ambient: [0xFFC8B0, 1.1], sky: 0xFFA878, bounce: 0xC04A20, hemi: 0.9, key: [0xFFE0C0, 1.5],
            floor: basaltTex, land: 0xFFFFFF, floorGlow: 0x3A1E1E, cliff: 0x4A2428, rim: 0xFFC850,
            lake: lavaTex, lakeRepeat: 14, lakeColor: 0xffffff, drift: [0.012, 0.005],
            pop: () => new THREE.SphereGeometry(30, 10, 8), popColor: 0xFFC04A,
            popShape: (o, k) => { const s = k < 0.4 ? k * 2.4 : 0; o.scale.set(s, s * 0.7, s); },        // a bubble, swelling till it bursts
            slab: [0x6A4246, 0x5A363A, 0x764C4E], post: 0x3A2226, lamp: glowing(0xFFA040),
            mote: 0xFFA850, moteRise: 80,
        };
    }
    scenery() {
        const FIRE = 0xFF7A2A;
        // the back of the skull gate you came through
        if (this.model('hellgate', -3080, -920, 500, 0.12)) this.halo(this.last.x, this.last.z + 230, 480, FIRE, 0.14);
        // volcanoes out in the lava
        for (const [x, z, h, ry] of [[-900, -1050, 760, 0.4], [2350, -1500, 900, 2.1], [-4300, 500, 600, 1.2], [-2600, 1450, 420, 3.3]]) {
            const m = meshy('volcano') || buildRockSpire(400);
            this.inLake(m, x, z, { h, ry });
            this.halo(x, z, h * 1.1, 0xFFB040, 0.1, LAKE_Y + 5);
        }
        // the dead letter office, where undeliverable mail ends up
        if (this.model('deadletter', -880, 470, 400, 0.1)) this.halo(this.last.x, this.last.z + 120, 380, 0xFFA040, 0.1);
        // the castle, looming over its stop
        if (this.model('hellcastle', 1080, -800, 580, 0)) this.halo(this.last.x, this.last.z + 180, 460, FIRE, 0.1);
        // the burning ziggurat
        const zig = buildZiggurat();
        this.place(zig, 3500, -1000, { h: 640 });
        this.halo(this.last.x, this.last.z + 330, 700, FIRE, 0.12);
        for (const [x, z] of [[3130, -330], [3680, -330]]) { this.place(still(buildBrazierPillar(170)), x, z, { h: 230 }); this.halo(x, z, 230, FIRE, 0.16); }
        // the ritual grounds: hooded lizards walking round their circle
        const circle = buildRitualCircle(170);
        this.place(circle, 2230, 640, { w: 330, y: LAND_Y + 3 });
        this.circleAt = this.last;
        this.halo(this.last.x, this.last.z, 330, 0xFF4A2A, 0.1);
        this.monks = [0, 1, 2].map(i => {
            const w = G(this.scene), m = buildWalker(i, i, 'hooded');
            const box = new THREE.Box3().setFromObject(m);
            m.scale.setScalar(120 / (box.max.y - box.min.y));
            w.add(m);
            return { w, m, a: i / 3 * Math.PI * 2 };
        });
        // braziers along the way, burnt trees, spires and crystals of obsidian
        for (const [x, z] of [[-2380, -480], [-2030, -40], [-1230, 640], [330, 900], [760, -480], [1260, -80], [1880, 1180], [2380, 1130]]) {
            const [px, pz] = this.nudge(x, z, 120);
            this.place(still(buildBrazierPillar(120)), px, pz, { h: 170 });
            this.halo(this.last.x, this.last.z, 210, FIRE, 0.16);
        }
        this.scatter(41, 16, (q) => { const h = 150 + q() * 130; return { h, r: h * 0.42, glow: 0xFF6A2A, lit: 130, build: () => meshy('deadtree') || buildRockSpire(120) }; });
        this.scatter(42, 34, (q) => { const h = 60 + q() * 150; return { h, r: h * 0.35, build: () => buildRockSpire(h) }; });
        const r = rng(8);
        for (let i = 0, n = 0; i < 400 && n < 34; i++) {
            const x = -4600 + r() * 9800, z = -2500 + r() * 4500, h = (z < -1200 ? 260 : 90) + r() * (z < -1200 ? 420 : 120);
            if (this.onLand(x, z, h * 0.4 + 40) || this.nearPath(x, z, h * 0.4 + 90) || this.maxHeightAt(x, z, h * 0.3) < h || this.foot.some(f => Math.hypot(f.x - x, f.z - z) < f.r + h * 0.4)) continue;
            this.inLake(buildRockSpire(h), x, z, { h });
            n++;
        }
        this.buildFerries();
    }
    // hooded ferrymen pole their boats round the lava
    buildFerries() {
        this.ferries = [];
        const loop = (x, z, rx, rz) => new THREE.CatmullRomCurve3([0, 1, 2, 3, 4, 5, 6, 7].map(i => new THREE.Vector3(x + Math.cos(i / 4 * Math.PI) * rx, 0, z + Math.sin(i / 4 * Math.PI) * rz)), true, 'centripetal');
        for (const [i, curve] of [loop(-900, -350, 560, 230), loop(2200, -380, 230, 420)].entries()) {
            const hull = new THREE.Group();
            S(hull, 0x3A2226, 105, 26, 34, 0, 8, 0);
            B(hull, 0x5A363A, 150, 8, 46, 0, 26, 0);
            for (const s of [-1, 1]) { const horn = Co(hull, 0xE8DCC0, 9, 60, s * 104, 48, 0, 8); horn.rotation.z = -s * 0.35; }
            Cy(hull, 0x3A2226, 3, 3, 60, 88, 52, 0, 6);
            S(hull, glowing(0xFFA040), 10, 13, 10, 88, 88, 0);
            const w = G(this.scene);
            w.add(bake(addOutlines(hull)));
            const m = buildWalker(3 + i, i, 'hooded'), box = new THREE.Box3().setFromObject(m);
            m.scale.setScalar(105 / (box.max.y - box.min.y));
            m.position.set(-30, 30, 0);
            w.add(m);
            this.ferries.push({ w, m, curve, len: curve.getLength(), u: i * 0.4 });
        }
    }
    life(dt) {
        const t = this.t;
        for (const k of this.monks) {
            k.a += dt * 0.35;
            const R = 215, x = this.circleAt.x + Math.cos(k.a) * R, z = this.circleAt.z + Math.sin(k.a) * R * 0.8;
            k.w.position.set(x, LAND_Y, z);
            k.w.rotation.y = Math.atan2(-Math.cos(k.a) * 0.8, -Math.sin(k.a));      // facing the way they walk (+x is forward)
            k.m.userData.update(dt, 'walk');
        }
        for (const f of this.ferries) {
            f.u = (f.u + 70 * dt / f.len) % 1;
            const p = f.curve.getPointAt(f.u), g = f.curve.getTangentAt(f.u);
            f.w.position.set(p.x, LAKE_Y + 4 + Math.sin(t * 1.6 + f.u * 9) * 3, p.z);
            f.w.rotation.set(Math.sin(t * 1.1) * 0.03, Math.atan2(-g.z, g.x), 0);
            f.m.userData.update(dt, 'stand');
        }
    }
}

function glowing(c) { return toon(c, { emissive: c, emissiveIntensity: 0.9 }); }
// a tile for the lake that repeats without seams. draw(blob) puts the shapes on it:
// blob(x, y, w, h, colour), carried round every edge
function lakeTex(base, seed, draw) {
    const c = document.createElement('canvas'), N = 512;
    c.width = c.height = N;
    const x = c.getContext('2d');
    x.fillStyle = base; x.fillRect(0, 0, N, N);
    draw((px, py, w, h, color) => {
        x.fillStyle = color;
        for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { x.beginPath(); x.ellipse(px + dx, py + dy, w, h, 0, 0, Math.PI * 2); x.fill(); }
    }, rng(seed), N);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
}
// dark blue water, with slow pale streaks of light
const waterTex = () => lakeTex('#1E2C66', 5, (blob, r, N) => {
    for (let i = 0; i < 60; i++) { const w = 18 + r() * 44; blob(r() * N, r() * N, w, 3 + w * 0.12, r() < 0.5 ? 'rgba(20,24,78,0.6)' : 'rgba(70,120,190,0.35)'); }
});
// lava: big slow pools of orange in dark red, brightest in the middle, with a little crust
const lavaTex = () => lakeTex('#B8341A', 14, (blob, r, N) => {
    const pools = Array.from({ length: 26 }, () => [r() * N, r() * N, 30 + r() * 50]);
    for (const [x, y, w] of pools) blob(x, y, w, w * 0.42, '#CF4A1C');
    for (const [x, y, w] of pools) blob(x, y, w * 0.68, w * 0.26, '#E2661F');
    for (const [x, y, w] of pools) if (w > 58) blob(x, y, w * 0.36, w * 0.12, '#F2923A');
    for (let i = 0; i < 16; i++) { const w = 8 + r() * 16; blob(r() * N, r() * N, w, w * 0.4, '#7E2018'); }
});
