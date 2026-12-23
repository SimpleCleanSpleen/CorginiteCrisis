// The endless scrolling city: street, sidewalk props, the hand-drawn feature
// buildings (randomly shuffled), and several rows of generic 3D buildings behind
// them so the perspective camera gives real parallax.
import * as THREE from 'three';
import { toon, noOutline, G, S, B, Cy, Co, shade, addOutlines, mergeStill, disposeModel } from './toon.js';
import { skyTex, roadTex, sidewalkTex, facadeTex, releaseFacade, FACADE_COUNT, glowTex } from './textures.js';
import { buildClimbingKid, buildStreetLamp, buildMailbox, buildHydrant, buildTree, buildBench } from './models.js';
import { buildBannerPlane, pickBannerLine } from './vehicles3d.js';
import { LANDMARKS, FONTS, glowMats, animated, preloadImages, nightOnly, BACKDROP_FRONT, BACKDROP_MID, BACKDROP_FAR, MESHY_FRONT, MESHY_MID } from './buildings3d.js';

export const GROUND_Y = -420;      // world y of the street the characters stand on
const SIDEWALK_Y = GROUND_Y + 10;

function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

export class World {
    constructor(scene, camera) {
        this.scene = scene;
        this.camera = camera;
        this.root = G(scene);
        this.city = G(this.root);   // street, sidewalk and building rows (hidden on the bridge)
        this.theme = 'day';
        this.themeMats = [];   // materials that change with day/night
        this.rows = [];
        this.lastTiles = [];
        this.lamps = [];
        this.SW = 1600;
        this.planeWait = rand(6, 14);   // seconds until the banner plane's first pass
        this.buildGround();
        this.buildSky();
        this.lights();
    }

    async load() {
        // sign fonts must be ready before the sign textures are drawn
        try { await Promise.all(FONTS.map(f => document.fonts.load(f))); } catch (e) { /* fall back to default fonts */ }
        await preloadImages();
        this.landmarks = {};
        this.backdrops = {};
        const share = (proto) => proto.traverse(o => {
            if (o.geometry) o.geometry.userData.shared = true;
            if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.userData.cached = true; });
        });
        for (const L of [...BACKDROP_FRONT, ...BACKDROP_MID, ...BACKDROP_FAR]) {
            const proto = mergeStill(L.build());
            share(proto);
            this.backdrops[L.id] = proto;
        }
        for (const L of LANDMARKS) {
            const proto = mergeStill(L.build());
            // clones share this prototype's GPU resources, so never dispose them
            proto.traverse(o => {
                if (o.geometry) o.geometry.userData.shared = true;
                if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.userData.cached = true; });
            });
            this.landmarks[L.id] = proto;
        }
        this.applyGlow();
        this.buildRows();
    }

    // the Meshy buildings, once they've loaded: they take the place of most of the plain blocks
    // (one at a time, with their textures sent to the graphics card, so a running game doesn't stutter)
    async addMeshyBuildings(warm) {
        const mid = [];
        const add = async (L, into) => {
            await new Promise(r => setTimeout(r, 60));
            if (into[L.id]) return null;
            const proto = L.build();
            if (!proto) return null;
            mergeStill(proto);
            proto.traverse(o => {
                if (o.geometry) o.geometry.userData.shared = true;
                if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
                    m.userData.cached = true;
                    if (warm) for (const t of [m.map, m.emissiveMap]) if (t) warm(t);
                });
            });
            into[L.id] = proto;
            this.applyGlow();
            return L;
        };
        for (const L of MESHY_FRONT) if (await add(L, this.landmarks)) this.moreFront = true;
        for (const L of MESHY_MID) if (await add(L, this.backdrops)) { mid.push(L); this.midList = [...BACKDROP_MID, ...mid]; }
        this.rowsStale = this.moreFront || mid.length > 0;
    }

    applyGlow() {
        const night = this.theme !== 'day';
        for (const gm of glowMats) {
            gm.mat.emissive.setHex(night ? 0xffffff : 0x000000);
            gm.mat.emissiveIntensity = night ? gm.intensity : 0;
        }
        for (const o of nightOnly) o.visible = this.theme === 'night';
    }

    lights() {
        this.amb = new THREE.AmbientLight(0xffffff, 1.0);
        this.hemi = new THREE.HemisphereLight(0xFFF3DA, 0xC98C74, 0.8);
        this.sun = new THREE.DirectionalLight(0xFFF1D8, 2.2);
        this.sun.position.set(-400, 900, 1000);
        this.scene.add(this.amb, this.hemi, this.sun);
    }

    buildSky() {
        this.scene.background = skyTex('day');
        this.scene.fog = new THREE.Fog(0xEDE3C0, 2600, 9500);
        // clouds
        this.clouds = G(this.root);
        const cm = toon(0xF4ECCE);
        this.themeMats.push({ mat: cm, day: 0xF4ECCE, night: 0x4A4E78 });
        for (let i = 0; i < 9; i++) {
            const c = G(this.clouds, rand(-5000, 5000), rand(500, 1300), rand(-5200, -4200));
            const n = 3 + Math.floor(Math.random() * 3);
            for (let j = 0; j < n; j++) S(c, cm, rand(90, 160), rand(60, 90), 60, j * 120 - n * 60, rand(-10, 30), 0);
            c.userData.speed = rand(0.15, 0.4);
            mergeStill(addOutlines(c));
        }
        // night sky
        this.nightSky = G(this.root);
        const starGeo = new THREE.BufferGeometry();
        const pts = [];
        for (let i = 0; i < 400; i++) pts.push(rand(-9000, 9000), rand(-200, 4200), -7000);
        starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xFFF6D8, size: 7, sizeAttenuation: false, fog: false }));
        this.nightSky.add(stars);
        const moon = new THREE.Mesh(new THREE.SphereGeometry(170, 24, 16), noOutline(new THREE.MeshBasicMaterial({ color: 0xFFF1C8, fog: false })));
        moon.position.set(1800, 1900, -6500);
        this.nightSky.add(moon);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,240,200,0.6)'), fog: false, depthWrite: false }));
        halo.scale.set(900, 900, 1); halo.position.copy(moon.position).add(new THREE.Vector3(0, 0, -10));
        this.nightSky.add(halo);
        this.nightSky.visible = false;
    }

    buildGround() {
        // road
        const rt = roadTex();
        rt.repeat.set(9000 / 420, 1);
        const roadMat = toon(0xffffff, { map: rt, unique: true });
        noOutline(roadMat);
        this.roadMat = roadMat;
        this.themeMats.push({ mat: roadMat, day: 0xffffff, night: 0x6A6890 });
        const road = new THREE.Mesh(new THREE.PlaneGeometry(9000, 560), roadMat);
        road.rotation.x = -Math.PI / 2;
        road.position.set(0, GROUND_Y, 20);
        this.city.add(road);
        // curb
        const curbMat = noOutline(toon(0xA86259, { unique: true }));
        this.themeMats.push({ mat: curbMat, day: 0xA86259, night: 0x5A4466 });
        const curb = new THREE.Mesh(new THREE.BoxGeometry(9000, 12, 14), curbMat);
        curb.position.set(0, GROUND_Y + 5, -262);
        this.city.add(curb);
        // sidewalk
        const st = sidewalkTex();
        st.repeat.set(9000 / 130, 1);
        const swMat = noOutline(toon(0xffffff, { map: st, unique: true }));
        this.sidewalkMat = swMat;
        this.themeMats.push({ mat: swMat, day: 0xffffff, night: 0x7472A0 });
        const sw = new THREE.Mesh(new THREE.PlaneGeometry(9000, 200), swMat);
        sw.rotation.x = -Math.PI / 2;
        sw.position.set(0, SIDEWALK_Y, -368);
        this.city.add(sw);
        // far ground
        const farMat = noOutline(toon(0xD6A787, { unique: true }));
        this.themeMats.push({ mat: farMat, day: 0xD6A787, night: 0x3E3A5E });
        const far = new THREE.Mesh(new THREE.PlaneGeometry(30000, 9000), farMat);
        far.rotation.x = -Math.PI / 2;
        far.position.set(0, SIDEWALK_Y - 1, -468 - 4500);
        this.city.add(far);
    }

    // visible half-width of the play field at depth z
    halfWidthAt(z) {
        const D = this.camera.position.z;
        return (this.SW / 2) * (D - z) / D;
    }

    buildRows() {
        const self = this;
        this.rows = [
            { z: -300, items: [], gap: [140, 420], make: () => self.makeProp() },
            { z: -500, items: [], gap: [14, 60], make: (row) => self.makeFeature(row) },
            { z: -1050, items: [], gap: [0, 40], make: (row) => (Math.random() < (self.midList ? 0.75 : 0.45) && self.makeBackdrop(self.midList || BACKDROP_MID, 'mid', row)) || self.makeGeneric(rand(200, 360), rand(380, 720), 260) },
            { z: -1800, items: [], gap: [0, 30], make: (row) => {
                // the Unca G billboard tower: roughly one per screen-width
                self.sinceFar = (self.sinceFar || 0);
                if (self.sinceFar > 2600 && Math.random() < 0.5) { const tw = self.makeBackdrop(BACKDROP_FAR, 'far', row); if (tw) { self.sinceFar = 0; return tw; } }
                const g = self.makeGeneric(rand(260, 460), rand(480, 900), 320);
                self.sinceFar += g.userData.width;
                return g;
            } },
            { z: -3200, items: [], gap: [0, 10], make: () => self.makeGeneric(rand(380, 620), rand(600, 1300), 360, true) },
        ];
        for (const row of this.rows) this.fillRow(row, true);
    }

    // deal the front two rows of buildings again, once, if more have loaded since they were
    // filled; only call this where a jump in the scenery won't be noticed
    refreshRows() {
        if (!this.rowsStale) return;
        this.rowsStale = false;
        for (const row of [this.rows[1], this.rows[2]]) {
            for (const it of row.items) { this.city.remove(it); this.disposeItem(it); }
            row.items = [];
            this.fillRow(row, true);
        }
    }

    fillRow(row, initial) {
        const hw = this.halfWidthAt(row.z) + 500;
        if (initial && row.items.length === 0) row.cursor = -hw;
        // cursor = right edge of last item
        while (row.cursor < hw) {
            const obj = row.make(row);
            const gap = rand(row.gap[0], row.gap[1]);
            const x = row.cursor + gap;
            obj.position.x = x + obj.userData.width / 2;
            obj.position.z = row.z + (obj.userData.zOff || 0);
            this.city.add(obj);
            row.items.push(obj);
            row.cursor = x + obj.userData.width;
        }
    }

    // put a particular landmark at world x in the landmark row, clearing whatever
    // stood there (for cutscenes that happen at a known shop)
    // put a one-off building (built by a cutscene) in the landmark row at x
    stageBuilt(g, x, w) {
        const row = this.rows[1];
        if (!row) return null;
        for (const it of row.items.slice()) {
            const l = it.position.x - it.userData.width / 2, r = l + it.userData.width;
            if (r > x - w / 2 - 30 && l < x + w / 2 + 30) { this.city.remove(it); this.disposeItem(it); row.items.splice(row.items.indexOf(it), 1); }
        }
        const holder = new THREE.Group();
        g.position.set(0, SIDEWALK_Y, 0);
        holder.add(g);
        holder.userData.width = w;
        holder.position.set(x, 0, row.z);
        this.city.add(holder);
        row.items.push(holder);
        row.items.sort((a, b) => a.position.x - b.position.x);
        return holder;
    }

    stageLandmark(id, x) {
        const row = this.rows[1], proto = this.landmarks && this.landmarks[id];
        if (!row || !proto) return null;
        const w = proto.userData.width;
        const keep = [];
        for (const it of row.items) {
            const l = it.position.x - it.userData.width / 2, r = l + it.userData.width;
            if (r > x - w / 2 - 30 && l < x + w / 2 + 30) { this.city.remove(it); this.disposeItem(it); }
            else keep.push(it);
        }
        const holder = new THREE.Group();
        const g = proto.clone(true);
        g.position.set(0, SIDEWALK_Y, 0);
        holder.add(g);
        holder.userData.width = w; holder.userData.tileId = id;
        holder.position.set(x, 0, row.z);
        this.city.add(holder);
        keep.push(holder);
        keep.sort((a, b) => a.position.x - b.position.x);
        row.items = keep;
        return holder;
    }

    // ids of the named buildings currently standing in a row (i.e. on or near the screen)
    inRow(row) { return new Set(row ? row.items.map(o => o.userData.tileId).filter(Boolean) : []); }

    makeFeature(row) {
        const ids = Object.keys(this.landmarks || {});
        if (!ids.length) return this.makeGeneric(300, 400, 200);
        // a plain building between some of the landmarks
        if (Math.random() < (this.moreFront ? 0.08 : 0.3)) return this.makeGeneric(rand(180, 260), rand(300, 420), 160, false);
        // never repeat a landmark that's still on screen (or about to scroll off)
        const here = this.inRow(row);
        let free = ids.filter(i => !here.has(i));
        if (!free.length) return this.makeGeneric(rand(180, 260), rand(300, 420), 160, false);
        // and prefer ones that haven't shown up lately
        const fresh = free.filter(i => !this.lastTiles.includes(i));
        const id = pick(fresh.length ? fresh : free);
        this.lastTiles.push(id); if (this.lastTiles.length > (this.moreFront ? 9 : 4)) this.lastTiles.shift();
        const proto = this.landmarks[id];
        const g = proto.clone(true);
        g.position.set(0, SIDEWALK_Y, 0);
        const holder = new THREE.Group();
        holder.add(g);
        holder.userData.width = proto.userData.width;
        holder.userData.tileId = id;
        return holder;
    }

    // a named background building that isn't already in this row; null if none is free
    makeBackdrop(list, key, row) {
        this.lastBackdrop = this.lastBackdrop || {};
        const here = this.inRow(row);
        const free = list.filter(L => !here.has(L.id));
        if (!free.length) return null;
        const fresh = free.filter(L => L.id !== this.lastBackdrop[key]);
        const L = pick(fresh.length ? fresh : free);
        this.lastBackdrop[key] = L.id;
        const proto = this.backdrops[L.id];
        const holder = new THREE.Group();
        const g = proto.clone(true);
        g.position.set(0, SIDEWALK_Y, 0);
        holder.add(g);
        holder.userData.width = proto.userData.width;
        holder.userData.tileId = L.id;
        return holder;
    }

    makeGeneric(w, h, d, far, tag) {
        const g = new THREE.Group();
        const idx = Math.floor(Math.random() * FACADE_COUNT);
        const cols = Math.max(2, Math.round(w / 64)), rows = Math.max(3, Math.round(h / 72));
        const f = facadeTex(idx, cols, rows, Math.floor(Math.random() * 3));
        const front = toon(0xffffff, { map: f.map, emissiveMap: f.emissive, emissive: 0x000000, unique: true });
        const side = toon(new THREE.Color(f.wall).getHex(), { unique: true });
        side.color.multiplyScalar(0.8);
        const roof = toon(new THREE.Color(f.trim).getHex(), { unique: true });
        const mats = [side, side, roof, roof, front, side];
        const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
        g.userData.facadeKey = f.key;
        box.position.y = SIDEWALK_Y + h / 2;
        g.add(box);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 14, 16, d + 14), roof);
        cap.position.y = SIDEWALK_Y + h + 8;
        g.add(cap);
        // roof clutter
        const r = Math.random();
        if (r < 0.3) { // water tower
            const wt = G(g, rand(-w / 4, w / 4), SIDEWALK_Y + h + 16, 0);
            for (const [lx, lz] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) B(wt, 0x6B4B44, 4, 40, 4, lx, 20, lz);
            Cy(wt, 0xA8746A, 30, 30, 50, 0, 65, 0);
            Co(wt, 0x8D4645, 34, 24, 0, 102, 0);
        } else if (r < 0.6) {
            B(g, 0xC9C0A8, 40, 22, 30, rand(-w / 3, w / 3), SIDEWALK_Y + h + 27, 0);
        } else if (r < 0.75) {
            B(g, 0x6B4B44, 3, 90, 3, rand(-w / 3, w / 3), SIDEWALK_Y + h + 60, 0);
        }
        const tm = { front, side, roof, sideDay: side.color.clone(), roofDay: roof.color.clone(), temp: true };
        this.themeMats.push(tm);
        this.applyGenericTheme(tm);
        g.userData.width = w;
        g.userData.zOff = -d / 2;
        return mergeStill(addOutlines(g));
    }

    applyGenericTheme(tm) {
        const night = this.theme === 'night', dusk = this.theme === 'dusk';
        tm.front.color.setHex(night ? 0x6870A8 : dusk ? 0xD8A8A0 : 0xffffff);
        tm.front.emissive.setHex(night || dusk ? 0xffffff : 0x000000);
        tm.front.emissiveIntensity = night ? 0.9 : dusk ? 0.45 : 0;
        tm.side.color.copy(tm.sideDay); tm.roof.color.copy(tm.roofDay);
        if (night) { tm.side.color.multiply(new THREE.Color(0x6870A8)); tm.roof.color.multiply(new THREE.Color(0x6870A8)); }
        if (dusk) { tm.side.color.multiply(new THREE.Color(0xD8A8A0)); tm.roof.color.multiply(new THREE.Color(0xD8A8A0)); }
    }

    makeProp() {
        const r = Math.random();
        let obj, w = 60;
        if (r < 0.42) { obj = buildStreetLamp(this.theme !== 'day'); w = 70; this.addLampGlow(obj); }
        else if (r < 0.58) obj = buildMailbox();
        else if (r < 0.72) obj = buildHydrant();
        else if (r < 0.88) { obj = buildTree(); w = 90; }
        else { obj = buildBench(); w = 100; }
        mergeStill(obj, obj.userData.bulb ? [obj.userData.bulb] : []);
        obj.position.y = SIDEWALK_Y;
        const g = new THREE.Group();
        g.add(obj);
        g.userData.width = w;
        return g;
    }

    addLampGlow(lamp) {
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,225,150,0.9)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
        glow.scale.set(260, 260, 1);
        glow.position.set(38, 250, 6);
        glow.visible = this.theme !== 'day';
        lamp.add(glow);
        const pool = noOutline(new THREE.MeshBasicMaterial({ map: glowTex('rgba(255,220,150,0.55)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        const poolM = new THREE.Mesh(new THREE.PlaneGeometry(300, 160), pool);
        poolM.rotation.x = -Math.PI / 2; poolM.position.set(38, 2, 40);
        poolM.visible = this.theme !== 'day';
        lamp.add(poolM);
        lamp.userData.glows = [glow, poolM];
        this.lamps.push(lamp);
    }

    setTheme(theme) {
        if (this.theme === theme) return;
        this.theme = theme;
        const dusk = theme === 'dusk';
        const night = theme === 'night' || dusk;   // dusk shares the lit-window / lamp look
        this.scene.background = skyTex(theme);
        this.scene.fog.color.setHex(dusk ? 0xC98A7A : night ? 0x2A2A50 : 0xEDE3C0);
        this.nightSky.visible = theme === 'night';
        this.clouds.visible = true;
        this.amb.color.setHex(dusk ? 0xE0A090 : night ? 0x8090D0 : 0xffffff);
        this.amb.intensity = dusk ? 0.95 : night ? 0.8 : 1.0;
        this.hemi.intensity = dusk ? 0.6 : night ? 0.4 : 0.8;
        this.sun.color.setHex(dusk ? 0xFFB070 : night ? 0xA8B8FF : 0xFFF1D8);
        this.sun.intensity = dusk ? 1.9 : night ? 1.3 : 2.2;
        this.sun.position.set(night ? 600 : -400, 900, 1000);
        for (const m of this.themeMats) {
            if (m.front) this.applyGenericTheme(m);
            else if (m.mat.isMeshBasicMaterial) m.mat.color.setHex(night ? 0x7E86BE : 0xffffff);
            else m.mat.color.setHex(theme === 'night' ? m.night : dusk ? (m.dusk || new THREE.Color(m.day).lerp(new THREE.Color(m.night), 0.45).getHex()) : m.day);
        }
        this.applyGlow();
        for (const l of this.lamps) {
            l.userData.glows.forEach(gl => gl.visible = night);
            l.userData.bulb.material.color.setHex(night ? 0xFFE9A8 : 0xF4E7C4);
        }
    }

    showCity(on) { this.city.visible = on; }

    resize(SW) {
        this.SW = SW;
        for (const row of this.rows) this.fillRow(row);
    }

    // speed in world units per 60fps frame; dt in frames
    update(speed, dtFrames, dtSec) {
        const dx = speed * dtFrames;
        this.roadMat.map.offset.x += dx / 420;
        this.sidewalkMat.map.offset.x += dx / 130;
        for (const row of this.rows) {
            const hw = this.halfWidthAt(row.z) + 500;
            for (const it of row.items) it.position.x -= dx;
            row.cursor -= dx;
            while (row.items.length && row.items[0].position.x + row.items[0].userData.width / 2 < -hw) {
                const it = row.items.shift();
                this.city.remove(it);
                this.disposeItem(it);
            }
            this.fillRow(row);
        }
        this.updateClimber(dtSec || 0.016);
        const tt = (this.animT = (this.animT || 0) + (dtSec || 0.016));
        for (const fn of animated) fn(tt);
        for (const c of this.clouds.children) {
            c.position.x -= c.userData.speed * dtFrames;
            if (c.position.x < -6000) c.position.x = 6000;
        }
        this.updatePlane(dtSec || 0.016);
    }

    // a banner plane crosses the sky every so often, with a random line each pass
    updatePlane(dt) {
        const Z = -1400, edge = this.halfWidthAt(Z) + 700;
        if (!this.plane) {
            if ((this.planeWait -= dt) > 0) return;
            this.plane = buildBannerPlane(pickBannerLine());
            this.plane.rotation.set(0.12, -0.45, 0.04);
            this.root.add(this.plane);
            this.planeX = -edge;
        }
        const p = this.plane;
        if (!p.visible) {
            if ((this.planeWait -= dt) > 0) return;
            p.userData.setLine(pickBannerLine());
            p.visible = true;
            this.planeX = -edge;
        }
        this.planeX += 240 * dt;
        p.position.set(this.planeX, 430 + Math.sin(this.planeX / 300) * 20, Z);
        p.userData.update(dt);
        if (this.planeX > edge + 600) { p.visible = false; this.planeWait = rand(18, 32); }
    }

    // the baby on Cap Uthoff's turret (he joins the building once his model has loaded)
    updateClimber(dt) {
        const row = this.rows[1];
        if (row) for (const it of row.items) {
            if (it.userData.tileId !== 'uthoff') continue;
            if (!it.userData.climber) {
                // up the corner between two rows of windows; a stone ledge runs round at 306
                const kid = buildClimbingKid(62, 200, 312, 362, (y) => y > 294 && y < 314 ? 82 : 74);
                if (!kid) return;
                const turret = new THREE.Group();
                turret.position.set(-112, SIDEWALK_Y, 16); turret.rotation.y = Math.PI / 8;
                turret.add(kid); it.add(turret);
                it.userData.climber = kid;
            }
            it.userData.climber.userData.update(dt);
        }
    }

    disposeItem(it) {
        if (it.userData.climber) { disposeModel(it.userData.climber); it.userData.climber.parent.removeFromParent(); }
        // drop theme references to temporary materials
        this.themeMats = this.themeMats.filter(m => {
            if (!m.temp) return true;
            let keep = true;
            it.traverse(o => {
                if (!o.material) return;
                const mats = Array.isArray(o.material) ? o.material : [o.material];
                if (mats.includes(m.mat) || mats.includes(m.front)) keep = false;
            });
            return keep;
        });
        it.traverse(o => {
            if (o.userData.facadeKey) releaseFacade(o.userData.facadeKey);
            if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
            if (o.material) {
                const mats = Array.isArray(o.material) ? o.material : [o.material];
                for (const m of mats) if (!m.userData.cached) m.dispose();
            }
        });
        const li = this.lamps.indexOf(it.children[0]);
        if (li >= 0) this.lamps.splice(li, 1);
    }
}
