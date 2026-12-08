// Corginite Crisis 3D — the original 2D game's rules and level flow, rendered as
// a 2.5D side-scroller with Three.js. Game logic still runs in the original
// 1600x900 "pixel" play field; models are placed in a matching 3D world.
import { initFullscreen, toggleFullscreen, isFullscreen, fsSupported, showHomeScreenTip } from './fullscreen.js';
import * as THREE from 'three';
import { buildCorgi, buildDrone, buildWalker, buildBiker, buildMail, buildBone, buildBella, buildMailTruck, bubbleTexture, TRUCK, DRONE_ASPECT, WALKERS, BIKERS, LIZARD_SKINS } from './models.js';
import { World, GROUND_Y } from './world.js';
import { LANDMARKS, BACKDROP_FRONT, BACKDROP_MID, BACKDROP_FAR } from './buildings3d.js';
import { ActionScene } from './cutscene.js';
import { disposeModel, noOutline, GEO, addOutlines } from './toon.js';
import { blobShadowTex, noiseTex, preloadLogo } from './textures.js';
import { initFirebase, account, onAccountChange, saveProgress, saveTrainingDone, toggleLogin } from './firebase.js';
import { sfx } from './sfx.js';
import { music } from './music.js';
import { DEVICES, lastDevice, noteDevice, isPad, padType, labels, controlsHTML } from './controls.js';
// night missions get the creepy theme, Bella's dusk level gets her groove
const trackFor = (theme) => theme === 'night' ? 'night' : theme === 'dusk' ? 'dusk' : 'day';

// Testing shortcuts in the URL (?play=, ?viewer=, ?dev=, ...) only work when running
// locally, so players on the live site can't skip levels or open dev mode.
const LOCAL_TESTING = ['localhost', '127.0.0.1', ''].includes(location.hostname);
const params = LOCAL_TESTING ? new URLSearchParams(location.search) : new URLSearchParams();

// ------------------------------------------------------------------ levels
const TOTAL_LEVELS = 5;
const levelGoals = { 1: 10, 2: 0, 3: 10, 4: 10, 5: 0 }; // mail levels need 10; levels 2 & 5 are survival
// Level 1: collect mail. Level 2: night-time lizard attack - just survive.
// Level 3: ramp trucks launch bikes; ends with rescuing Barky Bella.
// Level 4: play as Bella in a level like 3.
// Level 5: Bella at night - the lizard ambush again, now with ramp trucks.
// Levels get harder through new enemy types, not by getting faster.
const LEVELS = {
    1: { theme: 'day' },
    2: { theme: 'night', lizards: true, survive: 75, aimDrones: true, droneSpeed: 1.25, noMail: true },
    3: { theme: 'day', trucks: true },
    4: { theme: 'dusk', trucks: true, hero: 'bella' },
    5: { theme: 'night', hero: 'bella', lizards: true, trucks: true, survive: 75, aimDrones: true, droneSpeed: 1.25, noMail: true },
};
let surviveLeft = 0;
let currentLevel = 1;
let levelCompleteTriggered = false;

// ------------------------------------------------------------------ DOM
const $ = (id) => document.getElementById(id);
const canvas = $('gameCanvas');
const wrapper = $('game-wrapper');
const startMenu = $('start-menu'), levelMenu = $('level-menu'), scoreMenu = $('score-menu'), pauseMenu = $('pause-menu');
const controlsMenu = $('controls-menu'), objectiveMenu = $('objective-menu'), devMenu = $('dev-menu'), tutorialMenu = $('tutorial-menu');
const codecMenu = $('codec-menu');
const hudScore = $('hud-score'), hudLevelInd = $('hud-level-indicator'), tutorialProgressHUD = $('tutorial-progress');
const hudHealth = $('hud-health'), hudCountdown = $('hud-countdown'), hudGameover = $('hud-gameover'), tutorialMsgBox = $('tutorial-msg-box');
const viewerHud = $('viewer-hud');

// ------------------------------------------------------------------ renderer
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: params.has('shot') });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const FOV = 30;
const GAME_W = 1600, GAME_H = 900, SCREEN_HEIGHT = GAME_H;
let SCREEN_WIDTH = GAME_W;
const D = (GAME_H / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const camera = new THREE.PerspectiveCamera(FOV, GAME_W / GAME_H, 10, 16000);
camera.position.set(0, 0, D);
const cam = { pos: new THREE.Vector3(0, 0, D), look: new THREE.Vector3(0, 0, 0), curLook: new THREE.Vector3(0, 0, 0), shake: 0, speed: 3 };
function setCameraTarget(pos, look, speed) { cam.pos.copy(pos); cam.look.copy(look); cam.speed = speed || 3; }
function resetCamera() { setCameraTarget(new THREE.Vector3(0, 0, D), new THREE.Vector3(0, 0, 0), 3); }

const world = new World(scene, camera);
const actors = new THREE.Group();
scene.add(actors);

// px (top-left origin, y down) -> world
const wx = (px) => px - SCREEN_WIDTH / 2;
const wy = (py) => GAME_H / 2 - py;

// ------------------------------------------------------------------ sizing
let CORGI_SCALE = 1.2, BIKE_SCALE = 1.2, MAILMAN_SCALE = 1.2, BASE_DRONE_WIDTH = 213, ITEM_SCALE = 1.0;
window.isPortraitDevice = false;

const uiRoot = $('ui-root');
function resize() {
    // use the real visible size (100vh on phones includes the hidden browser bars)
    const vw = window.visualViewport ? Math.round(window.visualViewport.width) : window.innerWidth;
    const vh = window.visualViewport ? Math.round(window.visualViewport.height) : window.innerHeight;
    const isPortrait = vh > vw;
    window.isPortraitDevice = isPortrait;
    const viewW = isPortrait ? vh : vw;
    const viewH = isPortrait ? vw : vh;
    SCREEN_WIDTH = GAME_H * (viewW / viewH);
    wrapper.style.width = viewW + 'px';
    wrapper.style.height = viewH + 'px';
    if (isPortrait) {
        // phones held upright: rotate the whole game to landscape
        wrapper.style.transform = 'rotate(90deg)';
        wrapper.style.top = ((vh - viewH) / 2) + 'px';
        wrapper.style.left = ((vw - viewW) / 2) + 'px';
    } else {
        wrapper.style.transform = '';
        wrapper.style.top = '0'; wrapper.style.left = '0';
    }
    renderer.setSize(viewW, viewH);
    camera.aspect = viewW / viewH;
    camera.updateProjectionMatrix();

    // UI layer: designed at 900px tall; smaller screens use a shorter design
    // height so every menu, card and HUD item comes out bigger and easier to tap
    const designH = viewH <= 520 ? 680 : viewH <= 780 ? 820 : 900;
    const uiScale = viewH / designH;
    uiRoot.style.width = (viewW / uiScale) + 'px';
    uiRoot.style.height = designH + 'px';
    uiRoot.style.transform = `scale(${uiScale})`;
    uiRoot.dataset.size = designH === 680 ? 'phone' : designH === 820 ? 'laptop' : 'full';

    const m = isPortrait ? 1.35 : 1.0;
    CORGI_SCALE = 1.2 * m; BIKE_SCALE = 1.2 * m; MAILMAN_SCALE = 1.2 * m; BASE_DRONE_WIDTH = 213 * m; ITEM_SCALE = m;
    if (corg) { const k = corg.hero === 'bella' ? 1.3 : 1; corg.w = 121 * CORGI_SCALE * k; corg.h = 86 * CORGI_SCALE * k; corg.fitModel(); }
    world.resize(SCREEN_WIDTH);
    fitCodecText();
}
// shrink Barklee's text until the whole speech fits in its box
function fitCodecText() {
    const box = $('codec-box'), el = $('codec-text');
    if (!box || !el || codecMenu.style.display === 'none') return;
    const cs = getComputedStyle(box);
    const avail = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    let size = 46;
    el.style.fontSize = size + 'px';
    while (el.scrollHeight > avail && size > 18) { size -= 2; el.style.fontSize = size + 'px'; }
}
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
window.addEventListener('resize', resize);

// ------------------------------------------------------------------ constants (from the 2D game)
const GRAVITY = 0.4, FLAP_STRENGTH = -10;
const BASE_OBSTACLE_SPEED = 6.0, BASE_OBSTACLE_FREQUENCY = 1200, BACKGROUND_SCROLL_SPEED = 2.8;
let currentObsSpeed = BASE_OBSTACLE_SPEED, currentObsFreq = BASE_OBSTACLE_FREQUENCY;
const MAX_HEALTH = 3;
let currentHealth = MAX_HEALTH, invulnTimer = 0;
let dt = 1, gameState = 'MENU', playMode = 'NORMAL', countdownTimer = 0, previousMenuState = 'MENU', currentDevEnemy = null;
let tutorialQueue = [], currentTutType = null, tutPhase = 0, tutProgress = 0, tutGoal = 0, isAllTutorials = false;
const keys = { left: false, right: false, down: false, shift: false };

function colliderect(r1, r2) {
    return r1.x < r2.x + r2.w && r1.x + r1.w > r2.x && r1.y < r2.y + r2.h && r1.y + r1.h > r2.y;
}

function updateHealthHUD() {
    hudHealth.innerHTML = '';
    for (let i = 0; i < MAX_HEALTH; i++) {
        const fill = i < currentHealth ? '#DA6A5C' : '#924A48';
        hudHealth.innerHTML += `<svg width="45" height="45" viewBox="0 0 24 24" fill="${fill}" stroke="#8D4645" stroke-width="2" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>`;
    }
}

// ------------------------------------------------------------------ particles (3D)
const particleMats = new Map();
function pMat(color) {
    if (!particleMats.has(color)) {
        const m = noOutline(new THREE.MeshBasicMaterial({ color, transparent: true }));
        m.userData.cached = true;
        particleMats.set(color, m);
    }
    return particleMats.get(color);
}
let particles = [];
// world-space particles; speed ~ px per frame
function spawnParticlesWorld(x, y, z, colors, count, speed, chunky) {
    for (let i = 0; i < count; i++) {
        const color = Array.isArray(colors) ? colors[Math.floor(Math.random() * colors.length)] : colors;
        const mesh = new THREE.Mesh(chunky ? GEO.box : GEO.sphereLo, pMat(typeof color === 'string' ? new THREE.Color(color).getHex() : color));
        const size = (chunky ? 8 + Math.random() * 10 : 8 + Math.random() * 14) * ITEM_SCALE;
        mesh.scale.setScalar(size);
        mesh.position.set(x, y, z || 0);
        actors.add(mesh);
        const sp = speed || 5;
        particles.push({ mesh, vx: (Math.random() - 0.5) * 2 * sp, vy: (Math.random() - 0.3) * 2 * sp, vz: (Math.random() - 0.5) * 2 * sp, life: 1, decay: 0.02 + Math.random() * 0.03, size, spin: chunky ? (Math.random() - 0.5) * 0.4 : 0 });
    }
}
function spawnParticles(px, py, colors, count) { spawnParticlesWorld(wx(px), wy(py), 20, colors, count, 5); }
function updateParticles() {
    for (const p of particles) {
        p.mesh.position.x += p.vx * dt; p.mesh.position.y += p.vy * dt; p.mesh.position.z += p.vz * dt;
        p.vy -= 0.15 * dt;
        p.life -= p.decay * dt;
        p.mesh.scale.setScalar(Math.max(0.01, p.size * Math.max(0, p.life)));
        if (p.spin) { p.mesh.rotation.x += p.spin; p.mesh.rotation.y += p.spin; }
    }
    particles = particles.filter(p => { if (p.life <= 0) { actors.remove(p.mesh); return false; } return true; });
}
function clearParticles() { particles.forEach(p => actors.remove(p.mesh)); particles = []; }

// blob shadows on the street
const shadowMat = noOutline(new THREE.MeshBasicMaterial({ map: blobShadowTex(), transparent: true, depthWrite: false }));
shadowMat.userData.cached = true;
const shadowGeo = new THREE.PlaneGeometry(1, 1); shadowGeo.userData.shared = true;
function makeShadow() {
    const m = new THREE.Mesh(shadowGeo, shadowMat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = GROUND_Y + 1.5;
    m.renderOrder = -1;
    actors.add(m);
    return m;
}
function placeShadow(sh, cx, bottomPy, width) {
    const height = Math.max(0, (SCREEN_HEIGHT - 30) - bottomPy);
    const f = Math.max(0.25, 1 - height / 900);
    sh.position.x = wx(cx);
    sh.position.z = 10;
    sh.scale.set(width * f, width * 0.35 * f, 1);
    sh.visible = true;
}

// ------------------------------------------------------------------ CORGI
const corgModel = buildCorgi();
actors.add(corgModel);
const corgShadow = makeShadow();
const ghostPool = [];
function makeGhost() {
    const g = corgModel.clone(true);
    const mat = noOutline(new THREE.MeshBasicMaterial({ color: 0x9FD0C0, transparent: true, opacity: 0.4, depthWrite: false }));
    g.traverse(o => { if (o.isMesh) { o.material = mat; if (o.userData.isHull) o.visible = false; } });
    g.userData.mat = mat;
    g.visible = false;
    actors.add(g);
    return g;
}
function copyPose(src, dst) {
    const a = [], b = [];
    src.traverse(o => a.push(o)); dst.traverse(o => b.push(o));
    for (let i = 0; i < a.length && i < b.length; i++) { b[i].position.copy(a[i].position); b[i].quaternion.copy(a[i].quaternion); b[i].scale.copy(a[i].scale); }
}
for (let i = 0; i < 6; i++) ghostPool.push(makeGhost());
// Barky Bella: can't fly or dash; double jumps and shouts speech bubbles instead
const bellaModel = buildBella();
bellaModel.visible = false;
actors.add(bellaModel);
let heroOverride = params.get('hero');
let trainingMode = null; // 'basic' = training level before level 1, 'bella' = Bella's drills before level 4
const tutHeroFor = (type) => (type && type.startsWith('bella')) ? 'bella' : 'corgi';
function currentHero() {
    if (heroOverride) return heroOverride;
    if (playMode === 'TUTORIAL') return tutHeroFor(currentTutType || (tutorialQueue && tutorialQueue[0]));
    return (playMode === 'NORMAL' && LEVELS[currentLevel] && LEVELS[currentLevel].hero) || 'corgi';
}

class Corg {
    constructor(hero) {
        this.hero = hero || currentHero();
        this.model = this.hero === 'bella' ? bellaModel : corgModel;
        (this.hero === 'bella' ? corgModel : bellaModel).visible = false;
        const k = this.hero === 'bella' ? 1.3 : 1;
        this.w = 121 * CORGI_SCALE * k;
        this.h = 86 * CORGI_SCALE * k;
        this.airJumps = 1;
        this.flipT = 0;
        this.shoutT = 0;
        this.shootCooldown = 0;
        this.x = -200;
        this.y = SCREEN_HEIGHT - this.h - 30;
        this.velocity = 0;
        this.ridingDrone = null;
        this.isDashing = false;
        this.dashTimer = 0;
        this.dashCooldown = 0;
        this.dashSpeed = 0;
        this.afterImages = [];
        this.pose = 'stand';
        this.fitModel();
    }
    fitModel() { this.model.scale.setScalar(this.w / (this.hero === 'bella' ? 165 : 145)); }
    isGrounded() { return this.y >= SCREEN_HEIGHT - this.h - 30 - 1; }
    flap() {
        if (this.isDashing || gameState === 'WALK_IN' || gameState === 'CUTSCENE') return;
        if (this.hero === 'bella') {
            if (this.isGrounded() || this.ridingDrone || this.onTruck) { this.airJumps = 1; this.velocity = -14.8; }
            else if (this.airJumps > 0) { this.airJumps--; this.velocity = -13.8; this.flipT = 0.5; }
            else return;
            this.ridingDrone = null;
            sfx.jump();
            return;
        }
        this.ridingDrone = null;
        this.velocity = FLAP_STRENGTH;
        sfx.jump();
    }
    update(frameTime) {
        if (invulnTimer > 0) invulnTimer -= frameTime;
        // standing on a mail truck: it carries you along
        const carrier = this.onTruck;
        if (carrier && !carrier.markedForDeletion && !this.ridingDrone && !this.isDashing && gameState === 'PLAY') this.x -= currentObsSpeed * carrier.speedMult * dt;
        const prevBottom = this.y + this.h;
        if (this.shootCooldown > 0) this.shootCooldown -= frameTime;
        if (this.hero === 'bella') {
            if (keys.shift && this.shootCooldown <= 0 && gameState === 'PLAY') {
                this.shootCooldown = 380;
                this.shoutT = 0.25;
                spawnBubble(this);
            }
        } else if (keys.shift && this.dashCooldown <= 0 && !this.isDashing && gameState === 'PLAY') {
            this.isDashing = true;
            this.dashTimer = 250;
            this.dashCooldown = 1500;
            this.dashSpeed = (this.w * 3) / (250 / 16.67);
            this.ridingDrone = null;
            sfx.dash();
        }
        if (this.isDashing) {
            this.x += this.dashSpeed * dt;
            this.dashTimer -= frameTime;
            this.velocity = 0;
            if (this.dashTimer % 40 < 20) this.afterImages.push({ x: this.x, y: this.y, life: 0.8, ghost: null });
            if (this.dashTimer <= 0 || this.x >= SCREEN_WIDTH - this.w) this.isDashing = false;
        } else if (this.ridingDrone) {
            if (this.dashCooldown > 0) this.dashCooldown -= frameTime;
            const d = this.ridingDrone;
            const speed = d.speedMult === 0 ? currentObsSpeed * dt : currentObsSpeed * d.speedMult * dt;
            if (keys.down && !d.isFalling && gameState === 'PLAY') {
                d.isGuidedDescending = true;
                d.guideDir = 0;
                if (keys.left) d.guideDir = -1;
                if (keys.right) d.guideDir = 1;
            } else {
                d.isGuidedDescending = false;
                d.guidedTimer = 0;
            }
            let dSpeedX;
            if (d.isGuidedDescending) {
                if (d.guideDir === -1) dSpeedX = -6 * dt;
                else if (d.guideDir === 1) dSpeedX = 6 * dt;
                else dSpeedX = d.movingRight ? speed * 0.5 : -(speed * 0.5);
            } else {
                dSpeedX = d.movingRight ? speed : -speed;
            }
            if (d.speedMult === 0 && !d.isGuidedDescending) dSpeedX = 0;
            this.x += dSpeedX;
            if (gameState === 'PLAY') {
                if (keys.left) this.x -= 7.2 * dt;
                if (keys.right) this.x += 7.2 * dt;
            }
            const cCenterX = this.x + this.w / 2;
            if (cCenterX < d.x || cCenterX > d.x + d.w || d.isFalling) {
                this.ridingDrone = null;
                if (d.isGuidedDescending) { d.isGuidedDescending = false; d.guidedTimer = 0; }
            } else {
                const dRect = d.getRect();
                let verticalOffset = 0.15 * d.h;
                if (d.droneIndex === 5) verticalOffset = 0.05 * d.h;
                if (d.droneIndex === 6) verticalOffset = 0.22 * d.h;
                this.y = dRect.y + verticalOffset - this.h - 10;
                this.velocity = 0;
            }
        } else {
            if (this.dashCooldown > 0) this.dashCooldown -= frameTime;
            this.velocity += GRAVITY * dt;
            this.y += this.velocity * dt;
        }
        this.afterImages.forEach(ai => ai.life -= 0.05 * dt);
        this.afterImages = this.afterImages.filter(ai => { if (ai.life > 0) return true; if (ai.ghost) ai.ghost.visible = false; return false; });
        const bottomLimit = SCREEN_HEIGHT - this.h - 30;
        this.y = Math.max(0, Math.min(bottomLimit, this.y));
        // truck roofs and ramps are solid ground, like the tops of drones
        this.onTruck = null;
        if (!this.ridingDrone && !this.isDashing && this.velocity >= 0 && (gameState === 'PLAY' || gameState === 'COUNTDOWN')) {
            for (const o of obstacles) {
                if (o.type !== 'truck' || o.markedForDeletion) continue;
                const sy = truckSurface(o, this.x + this.w / 2);
                if (sy != null && this.y + this.h >= sy - 2 && prevBottom <= sy + 24) {
                    this.y = sy - this.h; this.velocity = 0; this.onTruck = o;
                    break;
                }
            }
        }
        const isGrounded = this.y >= bottomLimit - 1 || !!this.onTruck;
        if (gameState === 'PLAY' && !this.isDashing && !this.ridingDrone) {
            const moveSpeed = 7.2 * dt;
            const driftSpeed = BACKGROUND_SCROLL_SPEED * 0.2 * dt;
            if (keys.left) this.x -= moveSpeed;
            else if (keys.right) this.x += moveSpeed;
            else if (playMode === 'NORMAL' || playMode === 'DEV') this.x -= driftSpeed;
            if (keys.down) this.velocity += GRAVITY * 4 * dt;
            this.x = Math.max(0, Math.min(SCREEN_WIDTH - this.w, this.x));
        } else if (gameState === 'PLAY' && !this.isDashing) {
            this.x = Math.max(0, Math.min(SCREEN_WIDTH - this.w, this.x));
        }
        if (isGrounded || this.ridingDrone) this.airJumps = 1;
        const isMoving = keys.left || keys.right || gameState === 'WALK_IN' || (gameState === 'COUNTDOWN' && this.x < 100);
        const isJumpingUp = this.velocity < 0 && !this.ridingDrone && !this.isDashing;
        const isDiving = keys.down && this.velocity > 0 && !isGrounded && !this.ridingDrone && !this.isDashing && gameState !== 'WALK_IN';
        if (this.isDashing) this.pose = 'dash';
        else if (isDiving) this.pose = 'dive';
        else if (isJumpingUp) this.pose = 'jump';
        else if (isGrounded || this.ridingDrone) this.pose = (this.ridingDrone && !isMoving) ? 'stand' : 'walk';
        else this.pose = 'fall';
        if (this.hero === 'bella') {
            if (this.flipT > 0) this.pose = 'flip';
            else if (this.shoutT > 0 && this.pose !== 'jump' && this.pose !== 'fall') this.pose = 'shout';
        }
    }
    draw(dtSec) {
        const m = this.model;
        m.visible = !(invulnTimer > 0 && Math.floor(performance.now() / 90) % 2 === 0);
        m.position.set(wx(this.x + this.w / 2), wy(this.y + this.h), 30);
        if (this.flipT > 0) this.flipT = Math.max(0, this.flipT - dtSec);
        if (this.shoutT > 0) this.shoutT = Math.max(0, this.shoutT - dtSec);
        const flip = this.flipT > 0 ? (1 - this.flipT / 0.5) * -Math.PI * 2 : 0;
        m.rotation.set(0, -0.3, flip);
        if (flip) m.position.y += this.h * 0.4 * Math.sin(-flip / 2);
        m.userData.update(dtSec, this.pose);
        // afterimages
        let gi = 0;
        for (const ai of this.afterImages) {
            if (!ai.ghost) {
                ai.ghost = ghostPool.find(g => !g.visible) || null;
                if (ai.ghost) { copyPose(corgModel, ai.ghost); ai.ghost.visible = true; ai.ghost.position.set(wx(ai.x + this.w / 2), wy(ai.y + this.h), 10); }
            }
            if (ai.ghost) ai.ghost.userData.mat.opacity = ai.life * 0.45;
            gi++;
        }
        const groundedBottom = this.y + this.h;
        placeShadow(corgShadow, this.x + this.w / 2, groundedBottom, this.w * 0.9);
    }
    getRect() { return { x: this.x + this.w * 0.15, y: this.y + this.h * 0.2, w: this.w * 0.7, h: this.h * 0.65 }; }
    hide() { corgModel.visible = false; bellaModel.visible = false; corgShadow.visible = false; this.afterImages.forEach(a => { if (a.ghost) a.ghost.visible = false; }); this.afterImages = []; }
}

// ------------------------------------------------------------------ OBSTACLES
const DRONE_KEYS = ['a', 'b', 'c', 'd', 'e', 3, 4, 'f', 'g', 'h', 'i', 'j'];
const REGULAR_DRONES = [0, 1, 2, 3, 4, 7, 8, 9, 10, 11];
const levelCfg = () => LEVELS[currentLevel] || LEVELS[1];
const lizardsActive = () => playMode === 'NORMAL' && levelCfg().lizards;

class Obstacle {
    constructor(type, lane, isBigDrone, spawnLeft, specificType, stationary) {
        lane = lane || 0; isBigDrone = !!isBigDrone; spawnLeft = !!spawnLeft; stationary = !!stationary;
        const jitter = stationary ? 0 : (Math.random() - 0.5) * 80;
        this.type = type;
        const laneHeight = (SCREEN_HEIGHT * (2 / 3)) / 3;
        this.wobbleTimer = Math.random() * Math.PI * 2;
        this.wobbleSpeed = 0.04 + Math.random() * 0.04;
        this.wobbleAmp = stationary ? 4 : (8 + Math.random() * 8);
        this.currentWobble = 0;
        this.isFalling = false; this.fallVy = 0; this.rotation = 0; this.rotationSpeed = 0;
        this.markedForDeletion = false; this.isGuidedDescending = false; this.guidedTimer = 0; this.guideDir = 0;
        this.speedMult = stationary ? 0 : 1.0;
        this.fallReason = null; this.counted = false;
        this.variant = null;
        if (specificType) {
            if (specificType.startsWith('drone')) {
                this.type = 'drone';
                const map = { drone1a: 0, drone1b: 1, drone1c: 2, drone1d: 3, drone1e: 4, drone3: 5, drone4: 6, drone1f: 7, drone1g: 8, drone1h: 9, drone1i: 10, drone1j: 11 };
                this.droneIndex = map[specificType];
                if (this.droneIndex === 6) isBigDrone = true;
                if (!stationary) this.speedMult = this.droneIndex === 6 ? 1.25 : 1.0;
            } else if (specificType.startsWith('mailman') || specificType.startsWith('walker')) {
                this.type = 'mailman';
                this.variant = parseInt(specificType.replace(/\D/g, ''), 10) || 0;
                if (!stationary) this.speedMult = 0.75;
            } else if (specificType.startsWith('bike')) {
                this.type = 'bike';
                this.variant = parseInt(specificType.replace(/\D/g, ''), 10) || 0;
                if (!stationary) this.speedMult = 2.5;
            } else if (specificType.startsWith('lizard')) {
                this.type = specificType.includes('bike') ? 'bike' : 'mailman';
                this.variant = parseInt(specificType.replace(/\D/g, ''), 10) || 0;
                this.lizard = true;
                if (!stationary) this.speedMult = this.type === 'bike' ? 2.5 : 0.75;
            }
        }
        if (this.lizard === undefined) this.lizard = lizardsActive();
        if (this.type === 'bike') {
            if (!stationary) this.speedMult = 2.5;
            this.w = 104 * BIKE_SCALE; this.h = 156 * BIKE_SCALE;
            this.y = SCREEN_HEIGHT - (this.h + 10);
            this.x = SCREEN_WIDTH + jitter;
            this.movingRight = false;
        } else if (this.type === 'mailman') {
            if (!stationary) this.speedMult = 0.75;
            this.w = 104 * MAILMAN_SCALE; this.h = 156 * MAILMAN_SCALE;
            this.y = SCREEN_HEIGHT - (this.h + 10);
            this.x = SCREEN_WIDTH + jitter;
            this.movingRight = false;
        } else {
            this.w = BASE_DRONE_WIDTH;
            if (isBigDrone) {
                if (this.droneIndex === undefined) this.droneIndex = 6;
                if (!stationary) this.speedMult = 1.25;
                this.isScriptedDescending = false;
                if (spawnLeft) {
                    this.x = stationary ? 200 : (-this.w - Math.random() * 100);
                    this.movingRight = true;
                    this.descendTriggerX = SCREEN_WIDTH / 2 + Math.random() * (SCREEN_WIDTH / 2);
                } else {
                    this.x = stationary ? SCREEN_WIDTH / 2 - this.w / 2 : SCREEN_WIDTH + jitter;
                    this.movingRight = false;
                    this.descendTriggerX = Math.random() * (SCREEN_WIDTH / 2);
                }
            } else {
                if (this.droneIndex === undefined) {
                    if (Math.random() < 0.25) this.droneIndex = 5;
                    else this.droneIndex = REGULAR_DRONES[Math.floor(Math.random() * REGULAR_DRONES.length)];
                }
                this.x = stationary ? SCREEN_WIDTH / 2 - this.w / 2 : SCREEN_WIDTH + jitter;
                this.movingRight = false;
            }
            this.h = this.w * DRONE_ASPECT[DRONE_KEYS[this.droneIndex]];
            // level 2: drones fly a bit faster and home in on the corgi's height
            if (!stationary && playMode === 'NORMAL' && levelCfg().droneSpeed) this.speedMult *= levelCfg().droneSpeed;
            this.aims = !stationary && playMode === 'NORMAL' && !!levelCfg().aimDrones && this.droneIndex !== 6;
            this.y = isBigDrone ? (lane + 1) * laneHeight - this.h / 2 : lane * laneHeight + laneHeight / 2 - this.h / 2;
        }
        this.buildModel();
    }

    buildModel() {
        this.pivot = new THREE.Group();
        let inner;
        if (this.type === 'drone') {
            const v = DRONE_KEYS[this.droneIndex];
            const hangerIdx = Math.floor(Math.random() * WALKERS.length);
            const opts = { w: this.w };
            if (v === 4) {
                opts.hanger = WALKERS[hangerIdx];
                if (this.lizard) opts.hangerLizard = Math.floor(Math.random() * LIZARD_SKINS.length);
            }
            inner = buildDrone(v, opts);
            inner.position.y = this.h / 2;
            inner.rotation.y = 0.35;
            this.yaw = 0.35;
        } else if (this.type === 'mailman') {
            const v = this.variant != null ? this.variant : Math.floor(Math.random() * WALKERS.length);
            this.variant = v;
            inner = buildWalker(v, this.lizard ? Math.floor(Math.random() * LIZARD_SKINS.length) : null);
            inner.scale.setScalar(this.h / 187);
            inner.position.y = -this.h / 2 + 10;
            inner.rotation.y = -Math.PI + 0.3;
        } else {
            const v = this.variant != null ? this.variant : Math.floor(Math.random() * BIKERS.length);
            this.variant = v;
            inner = buildBiker(v, this.lizard ? Math.floor(Math.random() * LIZARD_SKINS.length) : null);
            inner.scale.setScalar(this.h / 187);
            inner.position.y = -this.h / 2 + 10;
            inner.rotation.y = -Math.PI + 0.3;
        }
        this.inner = inner;
        this.pivot.add(inner);
        actors.add(this.pivot);
        this.shadow = makeShadow();
    }

    remove() {
        actors.remove(this.pivot);
        disposeModel(this.pivot);
        actors.remove(this.shadow);
    }

    kill() {
        if (this.markedForDeletion) return;
        if (this.type === 'drone') { // knocked out of the sky
            if (!this.isFalling) {
                this.isFalling = true; this.fallReason = 'shot';
                this.fallVy = (SCREEN_HEIGHT - this.y) / ((SCREEN_WIDTH / 4) / currentObsSpeed);
                this.rotationSpeed = 0.06;
                if (corg && corg.ridingDrone === this) corg.ridingDrone = null;
            }
            return;
        }
        this.markedForDeletion = true;
        spawnParticles(this.x + this.w / 2, this.y + this.h / 2, ['#8D4645', '#DA6A5C', '#E99467', '#EBD188'], 40);
    }

    update(obsArray, frameTime) {
        const speed = currentObsSpeed * this.speedMult;
        if (this.isGuidedDescending && !this.isFalling) {
            this.guidedTimer = (this.guidedTimer || 0) + (frameTime || 16.67);
            this.y += 2.5 * dt;
            if (this.guideDir === -1) this.x -= 6 * dt;
            else if (this.guideDir === 1) this.x += 6 * dt;
            else this.x += (this.movingRight ? 1 : -1) * speed * 0.5 * dt;
            if (this.guidedTimer > 600) {
                this.isGuidedDescending = false;
                this.isFalling = true;
                this.fallReason = 'guided';
                const timeToFall = (SCREEN_WIDTH / 4) / currentObsSpeed;
                this.fallVy = (SCREEN_HEIGHT - this.y) / timeToFall;
                this.rotationSpeed = 0.05;
                spawnParticles(this.x + this.w / 2, this.y, ['#8D4645', '#BA5851', '#C97062'], 30);
                sfx.sploot();
                invulnTimer = 500;
                corg.velocity = FLAP_STRENGTH * 0.7;
            }
        } else if (!this.isFalling) {
            let mult = 1;
            if (gameState === 'MENU' || gameState === 'SCORE_MENU' || gameState === 'WALK_IN') mult = this.movingRight ? 0.4 : 0.3;
            else if (gameState === 'ZOOM_OUT') mult = 3;
            this.x += (this.movingRight ? 1 : -1) * speed * mult * dt;
        }
        if (this.type === 'drone') {
            this.wobbleTimer += this.wobbleSpeed * dt;
            this.currentWobble = Math.sin(this.wobbleTimer) * this.wobbleAmp;
            if (this.aims && gameState === 'PLAY' && corg && !this.isFalling && !this.isGuidedDescending && corg.ridingDrone !== this) {
                const target = corg.y + corg.h / 2 - this.h * 0.62;
                const step = Math.max(-1.9, Math.min(1.9, (target - this.y) * 0.03)) * dt;
                this.y = Math.max(-this.h * 0.2, Math.min(SCREEN_HEIGHT * 0.66 - this.h * 0.4, this.y + step));
            }
            if (this.droneIndex === 6 && !this.isFalling && !this.isGuidedDescending && this.speedMult > 0) {
                const trig = this.movingRight ? this.x > this.descendTriggerX : this.x < this.descendTriggerX;
                if (!this.isScriptedDescending && trig) {
                    this.isScriptedDescending = true;
                    this.scriptedFallVy = (SCREEN_HEIGHT - this.y) / ((SCREEN_WIDTH * 0.75) / speed);
                    this.wobbleAmp *= 3; this.wobbleSpeed *= 3;
                }
            }
            if (this.isFalling || this.isScriptedDescending) {
                this.y += (this.isFalling ? this.fallVy : this.scriptedFallVy) * dt;
                if (this.isFalling) this.rotation += this.rotationSpeed * dt;
                if (this.y + this.h >= SCREEN_HEIGHT) {
                    this.markedForDeletion = true;
                    groundBlast(this.x + this.w / 2, obsArray);
                } else if (obsArray) {
                    obsArray.forEach(other => {
                        if (other !== this && !other.markedForDeletion && colliderect(this.getRect(), other.getRect())) {
                            if (other.isLizard) {
                                // plows through the lizard tower, taking each one out
                                other.kill();
                            } else if (other.type === 'mailman' || other.type === 'bike' || other.type === 'truck') {
                                this.markedForDeletion = true;
                                groundBlast(this.x + this.w / 2, obsArray);
                            } else if (other.type === 'drone' && !other.isFalling) {
                                other.isFalling = true;
                                other.fallVy = (SCREEN_HEIGHT - other.y) / ((SCREEN_WIDTH / 4) / currentObsSpeed);
                                this.rotationSpeed = this.rotationSpeed || 0.05;
                                other.rotationSpeed = -this.rotationSpeed;
                                spawnParticles(other.x + other.w / 2, other.y + other.h / 2, ['#8D4645', '#BA5851'], 20);
                            }
                        }
                    });
                }
            }
        }
    }

    draw(dtSec) {
        const drawY = this.y + this.currentWobble;
        this.pivot.position.set(wx(this.x + this.w / 2), wy(drawY + this.h / 2), 0);
        this.pivot.rotation.z = -this.rotation;
        this.inner.scale.x = Math.abs(this.inner.scale.x) * (this.movingRight && this.type === 'drone' ? -1 : 1);
        if (this.type === 'drone') {
            this.inner.rotation.z = this.isFalling ? 0 : (this.isGuidedDescending ? -0.15 : 0.06) * (this.movingRight ? -1 : 1);
            this.inner.rotation.y = this.movingRight ? -this.yaw : this.yaw;
        }
        this.inner.userData.update(dtSec, this.isFalling ? 'falling' : 'walk');
        placeShadow(this.shadow, this.x + this.w / 2, this.y + this.h, this.type === 'drone' ? this.w * 0.8 : this.w * 1.1);
    }

    getRect() {
        const hitY = this.y + this.currentWobble;
        if (this.type === 'mailman' || this.type === 'bike')
            return { x: this.x + this.w * 0.3, y: hitY + this.h * 0.1, w: this.w * 0.4, h: this.h * 0.85 };
        if (this.droneIndex === 6)
            return { x: this.x + this.w * 0.3, y: hitY + this.h * 0.05, w: this.w * 0.4, h: this.h * 0.95 };
        return { x: this.x + this.w * 0.3, y: hitY + this.h * 0.3, w: this.w * 0.4, h: this.h * 0.7 };
    }
}

// ------------------------------------------------------------------ GROUND BLAST
// When a drone smashes into the street it detonates: everything on the ground
// within about a fifth of the street's width is wiped out.
const blastRings = [];
const ringGeo = new THREE.RingGeometry(0.82, 1, 48); ringGeo.userData.shared = true;
function groundBlast(cx, obsArray) {
    const R = SCREEN_WIDTH / 9.5;  // blast is ~1/5 of the street wide
    const groundTop = SCREEN_HEIGHT - 300;
    (obsArray || obstacles).forEach(o => {
        if (o.markedForDeletion || o.type === 'drone') return;
        const r = o.getRect();
        const near = r.x < cx + R && r.x + r.w > cx - R && r.y + r.h > groundTop;
        if (near) o.kill();
    });
    spawnParticles(cx, SCREEN_HEIGHT - 40, ['#8D4645', '#DA6A5C', '#E99467', '#F1B576', '#F7E3A9'], 60);
    const mat = noOutline(new THREE.MeshBasicMaterial({ color: 0xFFE2A0, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(wx(cx), GROUND_Y + 3, 20);
    actors.add(ring);
    const flash = new THREE.Mesh(GEO.sphereLo, noOutline(new THREE.MeshBasicMaterial({ color: 0xFFF1C0, transparent: true, opacity: 0.8, depthWrite: false })));
    flash.position.set(wx(cx), GROUND_Y + 20, 20);
    actors.add(flash);
    blastRings.push({ ring, flash, t: 0, R });
    cam.shake = Math.max(cam.shake, 12);
    if (gameState === 'PLAY') sfx.boom();
}
function updateBlasts(dtSec) {
    for (const b of blastRings) {
        b.t += dtSec;
        const k = Math.min(1, b.t / 0.35);
        b.ring.scale.setScalar(b.R * (0.2 + 0.8 * k));
        b.ring.material.opacity = 0.9 * (1 - b.t / 0.6);
        b.flash.scale.setScalar(20 + 140 * k);
        b.flash.material.opacity = Math.max(0, 0.7 * (1 - b.t / 0.3));
    }
    for (let i = blastRings.length - 1; i >= 0; i--) {
        if (blastRings[i].t > 0.6) {
            const b = blastRings[i];
            actors.remove(b.ring, b.flash); b.ring.material.dispose(); b.flash.material.dispose();
            blastRings.splice(i, 1);
        }
    }
}

// ------------------------------------------------------------------ LIZARDS (level 2)
// They stalk the corgi back and forth, turn around to find him, leap when he's
// close and stack on each other's heads until the tower reaches him.
class Lizard {
    constructor(fromLeft, x) {
        this.type = 'mailman';
        this.isLizard = true;
        this.w = 104 * MAILMAN_SCALE; this.h = 156 * MAILMAN_SCALE;
        this.groundY = SCREEN_HEIGHT - (this.h + 10);
        this.x = x != null ? x : (fromLeft ? -this.w : SCREEN_WIDTH);
        this.y = this.groundY;
        this.vx = 0; this.vy = 0;
        this.state = 'ground';
        this.below = null; this.above = null; this.stackOff = 0;
        this.face = fromLeft ? 1 : -1;
        this.turnT = 0; this.jumpCD = 1000 + Math.random() * 1500;
        this.dartT = 0; this.freezeT = 0;
        this.yaw = this.face > 0 ? -0.3 : -Math.PI + 0.3;
        this.markedForDeletion = false;
        this.currentWobble = 0;
        this.pivot = new THREE.Group();
        this.inner = buildWalker(Math.floor(Math.random() * WALKERS.length), Math.floor(Math.random() * LIZARD_SKINS.length));
        this.inner.scale.setScalar(this.h / 187);
        this.inner.position.y = -this.h / 2 + 10;
        this.pivot.add(this.inner);
        actors.add(this.pivot);
        this.shadow = makeShadow();
    }
    get movingRight() { return this.face > 0; }
    stackHeight() { let n = 1, b = this.below; while (b && n < 12) { n++; b = b.below; } return n; }
    top() { let t = this, n = 0; while (t.above && n++ < 12) t = t.above; return t; }
    bottom() { let b = this, n = 0; while (b.below && n++ < 12) b = b.below; return b; }
    stackOffFor(tg) { return Math.max(-this.w * 0.12, Math.min(this.w * 0.12, (this.x - tg.x) * 0.3)); }
    carries(o) { let a = this.above, n = 0; while (a && n++ < 12) { if (a === o) return true; a = a.above; } return false; }
    startClimb(target) {
        // reserve the spot on top so nobody else takes it mid-climb
        target.above = this;
        this.climbTarget = target;
        this.state = 'climb';
        this.climbT = 0;
        this.climbFrom = { x: this.x, y: this.y };
        this.climbDur = 420 + 380 * Math.max(1, (this.y - (target.y - this.h * 0.78)) / (this.h * 0.78));
        if (Math.random() < 0.35) sfx.hiss();
    }
    detach() {
        if (this.below) { this.below.above = null; this.below = null; }
        this.state = 'air'; this.vx = 0; this.vy = 0;
    }
    kill() {
        if (this.markedForDeletion) return;
        this.markedForDeletion = true;
        if (this.climbTarget && this.climbTarget.above === this) this.climbTarget.above = null;
        if (this.above) { this.above.below = null; this.above.state = 'air'; this.above.vy = 0; this.above = null; }
        if (this.below) { this.below.above = null; this.below = null; }
        spawnParticles(this.x + this.w / 2, this.y + this.h / 2, ['#6E9F5A', '#4F8F84', '#8E9B4E', '#F7E3A9'], 40);
    }
    leapTo(tx, ty) {
        // ballistic hop that lands at (tx, ty)
        const T = 38;
        this.vx = (tx - this.x) / T;
        this.vy = (ty - this.y - 0.5 * GRAVITY * T * T) / T;
        this.vy = Math.max(-17, Math.min(-7, this.vy));
        if (this.below) { this.below.above = null; this.below = null; }
        this.state = 'air';
        if (Math.random() < 0.5) sfx.hiss();
    }
    update(obsArray, frameTime) {
        if (this.markedForDeletion || !corg) return;
        const cx = corg.x + corg.w / 2, mx = this.x + this.w / 2;
        const dx = cx - mx;
        // turning around is slow and deliberate: they stop, look, then turn
        const want = dx >= 0 ? 1 : -1;
        if (want !== this.face) { this.turnT += frameTime; if (this.turnT > 420) { this.face = want; this.turnT = 0; } }
        else this.turnT = 0;
        if (this.jumpCD > 0) this.jumpCD -= frameTime;
        const near = Math.abs(dx) < 380;
        if (this.state === 'stack') {
            const b = this.below;
            if (!b || b.markedForDeletion) { this.detach(); }
            else {
                this.x = b.x + this.stackOff;
                this.y = b.y - this.h * 0.78;
                // from the top of a tower they lunge at a nearby corgi
                if (!this.above && near && this.jumpCD <= 0 && Math.random() < 0.012 * dt && corg.y < this.y) {
                    this.jumpCD = 2200;
                    this.leapTo(corg.x, corg.y - this.h * 0.4);
                }
            }
        } else if (this.state === 'climb') {
            const tg = this.climbTarget;
            if (!tg || tg.markedForDeletion || tg.state === 'air') {
                if (tg && tg.above === this) tg.above = null;
                this.climbTarget = null; this.state = 'air'; this.vx = 0; this.vy = 0;
            } else {
                this.climbT = Math.min(1, this.climbT + frameTime / this.climbDur);
                const k = this.climbT;
                const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
                const endX = tg.x + this.stackOffFor(tg), endY = tg.y - this.h * 0.78;
                // hand-over-hand: pull up in little jerks
                const jerk = Math.max(0, Math.sin(k * Math.PI * 6)) * 4;
                this.x = this.climbFrom.x + (endX - this.climbFrom.x) * Math.min(1, ease * 1.4);
                this.y = this.climbFrom.y + (endY - this.climbFrom.y) * ease - jerk;
                if (k >= 1) {
                    this.state = 'stack'; this.below = tg; this.climbTarget = null;
                    this.stackOff = this.stackOffFor(tg);
                }
            }
        } else if (this.state === 'ground') {
            if (this.freezeT > 0) this.freezeT -= frameTime;
            else {
                if (this.dartT > 0) this.dartT -= frameTime;
                else if (Math.random() < 0.004 * dt) this.dartT = 380;
                if (Math.random() < 0.003 * dt) this.freezeT = 500 + Math.random() * 600;
                const sp = (this.dartT > 0 ? 4.6 : 1.7) * dt;
                if (this.turnT === 0 && Math.abs(dx) > 30) this.x += this.face * sp;
            }
            // bumped into another lizard? climb straight up its back
            if (!this.above && this.entered) {
                for (const o of obsArray) {
                    if (!o.isLizard || o === this || o.markedForDeletion || o.state === 'air' || o.state === 'climb') continue;
                    const base = o.state === 'stack' ? o.bottom() : o;
                    if (base.state !== 'ground') continue;
                    const ddx = (base.x + base.w / 2) - (this.x + this.w / 2);
                    if (Math.abs(ddx) < this.w * 0.55 && (Math.sign(ddx) === this.face || Math.abs(ddx) < this.w * 0.25)) {
                        const t = base.top();
                        if (t === this || this.carries(t) || t.state === 'climb' || t.above || t.stackHeight() >= 5) continue;
                        this.startClimb(t);
                        break;
                    }
                }
            }
            if (this.state === 'ground' && near && this.jumpCD <= 0 && !this.above && Math.random() < 0.028 * dt) {
                this.jumpCD = 1800 + Math.random() * 1200;
                // prefer climbing a tower that's closer to the corgi
                let best = null, bd = 1e9;
                for (const o of obsArray) {
                    if (!o.isLizard || o === this || o.markedForDeletion || o.state === 'air' || o.state === 'climb') continue;
                    const t = o.top();
                    if (t.state === 'climb') continue;
                    if (t === this || this.carries(t) || t.stackHeight() >= 5) continue;
                    const d = Math.abs((t.x + t.w / 2) - cx);
                    if (Math.abs(t.x - this.x) < 420 && d < bd) { bd = d; best = t; }
                }
                if (best && bd < Math.abs(dx) + 60) this.leapTo(best.x, best.y - this.h * 0.78);
                else this.leapTo(this.x + Math.sign(dx) * Math.min(260, Math.abs(dx)), Math.min(this.groundY, corg.y));
            }
        } else { // airborne
            this.vy += GRAVITY * dt;
            this.x += this.vx * dt;
            this.y += this.vy * dt;
            if (this.vy > 0) {
                for (const o of obsArray) {
                    if (!o.isLizard || o === this || o.markedForDeletion || o.state === 'air' || o.state === 'climb' || o.above || this.carries(o)) continue;
                    const landY = o.y - this.h * 0.78;
                    if (Math.abs((o.x + o.w / 2) - (this.x + this.w / 2)) < this.w * 0.5 && this.y >= landY - 6 && this.y <= landY + 24) {
                        this.state = 'stack'; this.below = o; o.above = this;
                        this.stackOff = Math.max(-this.w * 0.15, Math.min(this.w * 0.15, this.x - o.x));
                        this.vx = this.vy = 0;
                        break;
                    }
                }
            }
            if (this.state === 'air' && this.y >= this.groundY) { this.y = this.groundY; this.state = 'ground'; this.vx = this.vy = 0; }
        }
        if (!this.entered && this.x > 0 && this.x < SCREEN_WIDTH - this.w) this.entered = true;
        if (this.entered) this.x = Math.max(-this.w * 0.3, Math.min(SCREEN_WIDTH - this.w * 0.7, this.x));
    }
    draw(dtSec) {
        this.pivot.position.set(wx(this.x + this.w / 2), wy(this.y + this.h / 2), 0);
        const target = this.face > 0 ? -0.3 : -Math.PI + 0.3;
        // turning sweeps through facing the camera - an unsettling stare
        this.yaw += (target - this.yaw) * Math.min(1, dtSec * 5);
        this.inner.rotation.y = this.yaw;
        let pose = 'stalk';
        if (this.state === 'air') pose = 'leap';
        else if (this.state === 'climb') pose = 'climb';
        else if (this.state === 'stack') pose = this.above ? 'look' : 'reach';
        else if (this.turnT > 0 || this.freezeT > 0) pose = 'look';
        this.inner.userData.update(dtSec, pose);
        placeShadow(this.shadow, this.x + this.w / 2, this.state === 'ground' ? this.y + this.h : this.y + this.h + 100, this.w);
    }
    getRect() { return { x: this.x + this.w * 0.28, y: this.y + this.h * 0.12, w: this.w * 0.44, h: this.h * 0.8 }; }
    remove() { actors.remove(this.pivot); disposeModel(this.pivot); actors.remove(this.shadow); }
}

// ------------------------------------------------------------------ RAMP TRUCKS (levels 3 & 4)
// Height of the walkable top of a truck (cab roof, cargo roof, ramp) at screen x, or null.
function truckSurface(t, cx) {
    const rel = cx - (t.x + t.w / 2);
    const bottom = t.y + t.h;
    const k = 1.05, off = 20;
    const m = (rel - off) / k;                 // into truck-model units
    if (m >= -160 && m < -76) return bottom - 136 * k;       // cab roof
    if (m >= -76 && m <= 162) return bottom - 176 * k;       // cargo roof
    if (m > 162 && m <= 162 + TRUCK.rampLen) return bottom - TRUCK.roofY * k * (1 - (m - 162) / TRUCK.rampLen); // ramp
    return null;
}
class Truck {
    constructor() {
        this.type = 'truck';
        this.w = TRUCK.bodyW * 1.05; this.h = TRUCK.h * 1.05;
        this.x = SCREEN_WIDTH + 40;
        this.y = SCREEN_HEIGHT - this.h - 14;
        this.speedMult = 0.45; // lumbers along slowly
        this.movingRight = false;
        this.markedForDeletion = false;
        this.currentWobble = 0;
        this.pivot = new THREE.Group();
        this.inner = buildMailTruck(lizardsActive()); // a scaly driver at night
        this.inner.scale.setScalar(1.05);
        this.inner.position.set(20, -this.h / 2, -30);
        this.inner.rotation.y = 0; // perfectly side-on
        this.pivot.add(this.inner);
        actors.add(this.pivot);
        this.shadow = makeShadow();
        this.bikesLeft = 1 + (Math.random() < 0.6 ? 1 : 0);
        this.nextBike = 400;
    }
    // ramp runs from rampFoot (ground) up to rampTop (roof height) at the truck's rear
    rampTopX() { return this.x + this.w + 30; }
    rampFootX() { return this.rampTopX() + TRUCK.rampLen * 1.05; }
    update(obsArray, frameTime) {
        this.x -= currentObsSpeed * this.speedMult * dt;
        if (this.bikesLeft > 0 && this.x < SCREEN_WIDTH - 200) {
            this.nextBike -= frameTime;
            if (this.nextBike <= 0) { this.bikesLeft--; this.nextBike = 1100; obstacles.push(new RampBike(this)); }
        }
    }
    kill() {
        if (this.markedForDeletion) return;
        this.markedForDeletion = true;
        spawnParticles(this.x + this.w / 2, this.y + this.h / 2, ['#F3E2AE', '#3F7D69', '#8D4645', '#E99467'], 70);
    }
    draw(dtSec) {
        this.pivot.position.set(wx(this.x + this.w / 2), wy(this.y + this.h / 2), 0);
        this.inner.userData.update(dtSec, currentObsSpeed * this.speedMult);
        placeShadow(this.shadow, this.x + this.w / 2, this.y + this.h, this.w * 1.2);
    }
    getRect() { return { x: this.x + 10, y: this.y + 20, w: this.w - 20, h: this.h - 20 }; }
    remove() { actors.remove(this.pivot); disposeModel(this.pivot); actors.remove(this.shadow); }
}

// A biker that catches up to a truck, rides its ramp and launches at the player
class RampBike extends Obstacle {
    constructor(truck) {
        super('bike', 0, false, false, null, false);
        this.truck = truck;
        this.mode = 'road';
        this.x = Math.max(SCREEN_WIDTH + 60, truck.rampFootX() + 60);
        this.speedMult = 3.1;
        this.pitch = 0;
    }
    update(obsArray, frameTime) {
        const t = this.truck;
        const sp = currentObsSpeed * this.speedMult * dt;
        const ground = SCREEN_HEIGHT - (this.h + 10);
        if (this.mode === 'road') {
            this.x -= sp;
            const cx = this.x + this.w / 2;
            if (!t.markedForDeletion && cx <= t.rampFootX() && cx > t.rampTopX()) this.mode = 'ramp';
        } else if (this.mode === 'ramp') {
            this.x -= sp;
            const cx = this.x + this.w / 2;
            const k = (t.rampFootX() - cx) / (t.rampFootX() - t.rampTopX());
            this.y = ground - Math.min(1, k) * TRUCK.roofY * 1.05;
            this.pitch = 0.6;
            if (k >= 1 || t.markedForDeletion) {
                // launch: aim the arc at where the corgi is right now
                this.mode = 'air';
                const vx = -Math.max(8, sp / dt * 0.9);
                const ccx = corg ? corg.x + corg.w / 2 : 0, ccy = corg ? corg.y + corg.h / 2 : 300;
                let T = (cx - ccx) / -vx;
                if (T < 18) T = 30;
                T = Math.min(T, 90);
                this.vx = vx;
                this.vy = ((ccy - this.h * 0.5) - this.y - 0.5 * GRAVITY * T * T) / T;
                this.vy = Math.max(-21, Math.min(-6, this.vy));
                sfx.dash();
            }
        } else if (this.mode === 'air') {
            this.vy += GRAVITY * dt;
            this.x += this.vx * dt;
            this.y += this.vy * dt;
            this.pitch = Math.max(-0.5, Math.min(0.6, -this.vy * 0.05));
            if (this.y >= ground) { this.y = ground; this.mode = 'land'; this.pitch = 0; spawnParticles(this.x + this.w / 2, SCREEN_HEIGHT - 20, ['#CF9579', '#E4A082'], 14); }
        } else {
            this.x -= sp;
        }
    }
    draw(dtSec) {
        super.draw(dtSec);
        this.pivot.rotation.z = -this.pitch;
    }
}

// ------------------------------------------------------------------ BELLA'S SPEECH BUBBLES
const BELLA_WORDS = [
    'Slay', 'Yaaas', 'Bork', 'SLAY!', 'Yaaas!', 'BORK!', 'Slaaay', 'Bork bork',
    'Periodt', 'Iconic', 'Queen', 'Ate', 'No crumbs', 'Fierce', 'Mother', 'Snatched',
    'Bye!', 'Rude!', 'Ew.', 'Yikes', 'Not today', 'Main character', 'Bestie',
    'Woof!', 'Arf!', 'Boop!', 'Zoomies!', 'Good girl', 'Treat pls', 'Sniff sniff',
    'Bad lizard', 'Return to sender', 'Sit. Stay.', 'Who let me out?', 'Pawsitively',
];
let bubbles = [];
function spawnBubble(hero) {
    const word = BELLA_WORDS[Math.floor(Math.random() * BELLA_WORDS.length)];
    const mat = new THREE.SpriteMaterial({ map: bubbleTexture(word), transparent: true, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(150, 94, 1);
    actors.add(sp);
    bubbles.push({ sp, x: hero.x + hero.w * 0.8, y: hero.y - 20, w: 130, h: 80, vx: 13, life: 1.6, t: 0 });
    sfx.collect();
}
function updateBubbles(dtSec) {
    for (const b of bubbles) {
        b.t += dtSec;
        b.x += b.vx * dt;
        b.y += Math.sin(b.t * 10) * 0.8;
        b.life -= dtSec;
        b.sp.position.set(wx(b.x + b.w / 2), wy(b.y + b.h / 2), 40);
        const pop = Math.min(1, b.t * 6);
        b.sp.scale.set(150 * pop, 94 * pop, 1);
        if (gameState === 'PLAY') {
            for (const o of obstacles) {
                if (o.markedForDeletion || o.type === 'truck' || (o.type === 'drone' && o.isFalling)) continue;
                if (colliderect({ x: b.x, y: b.y, w: b.w, h: b.h }, o.getRect())) {
                    o.kill();
                    if (playMode === 'TUTORIAL' && currentTutType === 'bellashout') { tutProgress++; tutorialProgressHUD.innerText = tutProgress + '/' + tutGoal; }
                    spawnParticles(b.x + b.w / 2, b.y + b.h / 2, ['#E86A9A', '#FFF8FC', '#F4A8C0'], 18);
                    b.life = 0;
                    break;
                }
            }
        }
    }
    bubbles = bubbles.filter(b => {
        if (b.life > 0 && b.x < SCREEN_WIDTH + 50) return true;
        actors.remove(b.sp); b.sp.material.dispose(); return false;
    });
}
function clearBubbles() { bubbles.forEach(b => { actors.remove(b.sp); b.sp.material.dispose(); }); bubbles = []; }

class Pickup {
    constructor(kind, lane, stationary, fixedX, fixedY) {
        this.kind = kind;
        this.stationary = !!stationary;
        const big = kind === 'mail';
        this.w = (big ? 80 : 60) * ITEM_SCALE; this.h = (big ? 80 : 50) * ITEM_SCALE;
        const laneHeight = (SCREEN_HEIGHT * (2 / 3)) / 3;
        this.x = stationary && fixedX != null ? fixedX : SCREEN_WIDTH;
        this.y = stationary && fixedY != null ? fixedY : lane * laneHeight + laneHeight / 2 - this.h / 2;
        this.collected = false;
        this.model = big ? buildMail() : buildBone();
        this.model.scale.setScalar(ITEM_SCALE * (big ? 1.05 : 1.1));
        actors.add(this.model);
        this.shadow = makeShadow();
    }
    update() { if (!this.stationary) this.x -= currentObsSpeed * dt; }
    draw(dtSec) {
        this.model.visible = !this.collected;
        this.model.position.set(wx(this.x + this.w / 2), wy(this.y + this.h / 2), 20);
        this.model.userData.update(dtSec);
        placeShadow(this.shadow, this.x + this.w / 2, this.y + this.h, this.w * 0.7);
    }
    getRect() { return { x: this.x, y: this.y, w: this.w, h: this.h }; }
    remove() { actors.remove(this.model); actors.remove(this.shadow); }
}

let corg, obstacles = [], icons = [], bones = [], score = 0, topScore = 0, lastSpawn = 0;
let lastOpenLanes = [0, 1, 2];

function clearEntities() {
    clearBubbles();
    obstacles.forEach(o => o.remove());
    icons.forEach(m => m.remove());
    bones.forEach(b => b.remove());
    obstacles = []; icons = []; bones = [];
    clearParticles();
}

const allMenus = [startMenu, levelMenu, scoreMenu, pauseMenu, controlsMenu, objectiveMenu, devMenu, tutorialMenu, codecMenu];
function hideMenus() { allMenus.forEach(m => m.style.display = 'none'); }

function initMenu() {
    trainingMode = null;
    clearEntities();
    stopAction();
    hideMenus();
    startMenu.style.display = 'flex';
    viewerHud.style.display = 'none';
    hudScore.style.display = 'none'; hudLevelInd.style.display = 'none'; tutorialProgressHUD.style.display = 'none';
    hudHealth.style.display = 'none'; hudCountdown.style.display = 'none'; hudGameover.style.display = 'none';
    closeViewer();
    corg = new Corg();
    corg.x = 100;
    score = 0;
    Object.keys(keys).forEach(k => keys[k] = false);
    currentObsSpeed = BASE_OBSTACLE_SPEED;
    currentObsFreq = BASE_OBSTACLE_FREQUENCY;
    resize();
    lastOpenLanes = window.isPortraitDevice ? [1, 2] : [0, 1, 2];
    gameState = 'MENU';
    playMode = 'NORMAL';
    currentLevel = 1;
    world.setTheme('day');
    music.play('day');
    resetCamera();
    lastTime = performance.now();
    updateDevButtonVisibility();
}

function startGame(mode, devEnemy, tutList, startLevel) {
    mode = mode || 'NORMAL'; tutList = tutList || []; startLevel = startLevel || 1;
    sfx.unlock();
    clearEntities();
    stopAction();
    score = 0;
    Object.keys(keys).forEach(k => keys[k] = false);
    invulnTimer = 0;
    currentHealth = MAX_HEALTH;
    currentLevel = startLevel;
    levelCompleteTriggered = false;
    updateHealthHUD();
    hideMenus();
    hudScore.style.display = 'none'; hudLevelInd.style.display = 'none'; tutorialProgressHUD.style.display = 'none'; hudHealth.style.display = 'none';
    hudGameover.style.display = 'none';
    playMode = mode;
    surviveLeft = ((LEVELS[startLevel] && LEVELS[startLevel].survive) || 0) * 1000;
    corg = new Corg();
    lastOpenLanes = window.isPortraitDevice ? [1, 2] : [0, 1, 2];
    if (playMode === 'DEV') currentDevEnemy = devEnemy;
    else if (playMode === 'TUTORIAL') { tutorialQueue = tutList; isAllTutorials = tutList.length > 1; currentTutType = null; tutPhase = 0; }
    world.setTheme(playMode === 'NORMAL' ? levelCfg().theme : 'day');
    music.play(trackFor(playMode === 'NORMAL' ? levelCfg().theme : 'day'));
    // camera swoops out from a close-up while the corgi walks in
    camera.position.set(-300, -260, D * 0.55);
    cam.curLook.set(-500, -330, 0);
    resetCamera(); cam.speed = 1.6;
    gameState = 'ZOOM_OUT';
}

function quickRestart() {
    if (playMode === 'TUTORIAL') return;
    clearEntities();
    hudGameover.style.display = 'none';
    hudCountdown.style.display = 'none';
    corg = new Corg();
    corg.x = 100;
    score = 0;
    surviveLeft = (levelCfg().survive || 0) * 1000;
    if (playMode === 'NORMAL' && levelCfg().lizards) { spawnOpeningLizards(); invulnTimer = 1500; }
    levelCompleteTriggered = false;
    currentHealth = MAX_HEALTH;
    updateHealthHUD();
    invulnTimer = 0;
    lastOpenLanes = window.isPortraitDevice ? [1, 2] : [0, 1, 2];
    gameState = 'PLAY';
    lastTime = performance.now();
    lastSpawn = lastTime;
}

// ------------------------------------------------------------------ cutscenes
const BARK = { type: 'dialogue', speaker: 'AGENT BARKLEE', image: 'assets/agentBarklee.png' };
const BELLA = { type: 'dialogue', speaker: 'BARKY BELLA', image: 'BELLA_PORTRAIT' };
const say = (who, text) => Object.assign({}, who, { text });
// Before level 2: Barklee's call, cut off by the ambush (level 2 IS the ambush)
const preLevel2Cutscene = [
    say(BARK, "Hmph. So you're the 'Super Corg' I've been hearing about. You can call me Agent Barklee, and you need to listen up before you get yourself clipped."),
    say(BARK, "You think you're the first one to notice something is rotten in the neighborhood? You've been running around snagging those ten pieces of mail trying to piece it together, but the top brass of the dog world has known the truth since pre-history. Humanity completely forgot, but we never did\u2014"),
    { type: 'action3d', part: 'A' },
];
// After surviving level 2: the mortar team saves the day, then Barklee explains
const postLevel2Cutscene = [
    { type: 'action3d', part: 'B' },
    say(BARK, "Well, you know what they look like now. No time to celebrate, kid\u2014it all started 5,000 years ago when the first scales infiltrated the Mesopotamian courier networks..."),
    say(BARK, "...They realized back then that whoever controls the distribution of written scrolls controls the flow of information itself. They traded their desert sands for bureaucratic marble, weaving themselves into the very fabric of human infrastructure. Humanity grew lazy, blind, and dependent on the system, completely forgetting the ancient cold-blooded threat right beneath their noses. But our ancestors\u2014the first Pharaoh hounds, the imperial guardians\u2014we watched them adapt from parchment to post offices."),
    say(BARK, "Now, they're using modern tracking data and logistics to map out every human stronghold, preparing for the final harvest. You sticking your furry nose into those ten envelopes tipped them off that someone was finally waking up."),
    say(BARK, "That little ambush was just a taste of what's coming, and my tennis-ball mortar team won't always be around to bail you out. If you want to shut down this conspiracy for good, your next stop is the main sorting facility downtown. I'll keep this channel open, but from here on out, every mailman you see is a potential predator. Barklee out."),
];
// After level 3: Super Corg rescues Barky Bella
const postLevel3Cutscene = [
    { type: 'action3d', part: 'C' },
    say(BARK, "Kid, meet Barky Bella. The scales had her crated up for 'processing'. Bad move on their part."),
    say(BELLA, "Yaaas, FINALLY. Those lizards were so not it. Twelve hours in a box with zero snacks? Unforgivable."),
    say(BARK, "Bella can't fly or dash like you, Corg, but she's got a double jump and the loudest mouth in the district. Bella, you're on point for the next sector."),
    say(BELLA, "Jump twice to get some air, hit SHIFT and I'll tell 'em exactly how I feel. Slay. Bork. Let's go."),
];

let activeCutscene = null, cutsceneIndex = 0, cutsceneNext = null;
let action = null;
const captionEl = $('cine-caption'), letterboxEl = $('letterbox'), staticEl = $('static-overlay'), flashEl = $('flash-overlay'), skipEl = $('skip-hint');

const actionApi = {
    scene: actors, corgModel, bellaModel, D,
    setTheme: (th) => world.setTheme(th),
    spawnParticles: (x, y, z, cols, n, sp, chunky) => spawnParticlesWorld(x, y, z, cols, n, sp, chunky),
    setCameraTarget: (p, l) => setCameraTarget(p, l, 2.2),
    resetCamera,
    shake: (a) => { cam.shake = Math.max(cam.shake, a); },
    caption: (txt) => { captionEl.textContent = txt; captionEl.style.display = txt ? 'block' : 'none'; },
    letterbox: (on) => { letterboxEl.classList.toggle('on', on); skipEl.style.display = 'none'; }, // the SKIP button replaces the old hint
    staticBurst: (ms) => { staticEl.style.backgroundImage = `url(${noiseTex()})`; staticEl.classList.add('on'); setTimeout(() => staticEl.classList.remove('on'), ms); },
    flashScreen: () => { flashEl.classList.remove('on'); void flashEl.offsetWidth; flashEl.classList.add('on'); },
};

function startCodecSequence(script, onComplete) {
    music.stop();
    gameState = 'CUTSCENE';
    activeCutscene = script;
    cutsceneIndex = 0;
    cutsceneNext = onComplete;
    renderCodecFrame();
}

function renderCodecFrame() {
    if (cutsceneIndex >= activeCutscene.length) {
        codecMenu.style.display = 'none';
        if (cutsceneNext) cutsceneNext();
        return;
    }
    const frame = activeCutscene[cutsceneIndex];
    if (frame.type === 'action3d') {
        codecMenu.style.display = 'none';
        clearEntities();
        corg.hide();
        hudScore.style.display = 'none'; hudHealth.style.display = 'none'; hudLevelInd.style.display = 'none';
        action = new ActionScene(actionApi, frame.part);
        lockAdvance();
        action.start(() => { action = null; corgModel.visible = false; cutsceneIndex++; renderCodecFrame(); });
        if (params.has('cutt')) action.update(parseFloat(params.get('cutt')));
        return;
    }
    codecMenu.style.display = 'flex';
    $('codec-name').innerText = frame.speaker;
    $('codec-name').style.color = '#679481';
    lockAdvance();
    $('codec-text').innerText = frame.text;
    requestAnimationFrame(fitCodecText);
    const img = $('codec-img');
    img.className = 'codec-portrait';
    img.src = frame.image === 'BELLA_PORTRAIT' ? bellaPortrait() : frame.image;
}

// Render Bella's codec portrait from her 3D model (once)
let bellaPortraitURL = null;
function bellaPortrait() {
    if (bellaPortraitURL) return bellaPortraitURL;
    const size = 360;
    const rt = new THREE.WebGLRenderTarget(size, size);
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    const ps = new THREE.Scene();
    ps.background = new THREE.Color(0x0E1A12);
    ps.add(new THREE.AmbientLight(0xffffff, 1.2));
    const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(1, 1, 2); ps.add(dl);
    const m = bellaModel.clone(true);
    m.visible = true; m.scale.setScalar(1); m.position.set(0, 0, 0); m.rotation.set(0, -0.9, 0);
    ps.add(m);
    const pc = new THREE.PerspectiveCamera(30, 1, 1, 2000);
    pc.position.set(48, 116, 205); pc.lookAt(26, 98, 50);
    renderer.setRenderTarget(rt);
    renderer.render(ps, pc);
    const px = new Uint8Array(size * size * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
    renderer.setRenderTarget(null);
    rt.dispose();
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    ctx.putImageData(img, 0, 0);
    bellaPortraitURL = c.toDataURL();
    return bellaPortraitURL;
}

function advanceCodec() {
    if (gameState !== 'CUTSCENE') return;
    if (action) { action.skip(); return; }
    cutsceneIndex++;
    renderCodecFrame();
}
function stopAction() {
    if (action) { const a = action; action = null; a.onDone = null; a.skip(); }
}
// Advancing dialogue / cutscenes / instruction cards needs a button gameplay never uses
// (ENTER, the top face button, or the on-screen NEXT button), plus a short lockout so a
// jump that was already in progress can't skip the first lines.
let advanceLockUntil = 0;
const ADVANCE_LOCK_MS = 600;
function lockAdvance() { advanceLockUntil = performance.now() + ADVANCE_LOCK_MS; }
function userAdvance() {
    if (performance.now() < advanceLockUntil) return;
    lockAdvance();
    if (gameState === 'TUTORIAL_TEXT') dismissTutorialMsg();
    else if (gameState === 'CUTSCENE') advanceCodec();
}
const nextBtn = $('next-btn');
function updateNextBtn() {
    const show = gameState === 'TUTORIAL_TEXT' || gameState === 'CUTSCENE';
    nextBtn.style.display = show ? 'flex' : 'none';
    if (!show) return;
    const label = action ? 'SKIP' : 'NEXT';
    const dev = lastDevice();
    const hint = isPad(dev) ? labels(dev).next : dev === 'touch' ? '' : 'ENTER';
    const html = `${label} ▶${hint ? `<span class="next-hint">${hint}</span>` : ''}`;
    if (nextBtn.dataset.html !== html) { nextBtn.innerHTML = html; nextBtn.dataset.html = html; }
    nextBtn.classList.toggle('dim', performance.now() < advanceLockUntil);
    nextBtn.classList.toggle('raised', hudScore.style.display === 'block');
}

// ------------------------------------------------------------------ tutorials
function startNextTutorial(isInitial) {
    if (tutorialQueue.length === 0) {
        if (trainingMode === 'basic') { trainingMode = null; saveTrainingDone(); startGame('NORMAL', null, [], 1); return; }
        if (trainingMode === 'bella') { trainingMode = null; startGame('NORMAL', null, [], 4); return; }
        initMenu();
        if (!isAllTutorials) { startMenu.style.display = 'none'; tutorialMenu.style.display = 'flex'; }
        return;
    }
    const first = !currentTutType;
    currentTutType = tutorialQueue.shift();
    tutPhase = 0; tutProgress = 0; score = 0;
    const want = tutHeroFor(currentTutType);
    if (!isInitial || !corg || corg.hero !== want) { corg = new Corg(want); corg.x = 100; }
    const intro = first && trainingMode === 'basic' ? '<div class="tut-banner">TRAINING: clear all 4 drills to start your first mission</div>'
        : first && trainingMode === 'bella' ? '<div class="tut-banner">BELLA\'S DRILLS: she moves differently! Clear 2 drills to start level 4</div>' : '';
    clearEntities();
    updateHealthHUD();
    tutorialProgressHUD.style.display = 'none';
    const cardHtml = tutCard(currentTutType);
    if (currentTutType === 'sploot' || currentTutType === 'control' || currentTutType === 'bellashout') tutGoal = 3;
    if (currentTutType === 'health') { currentHealth = 1; updateHealthHUD(); }
    showTutorialMsg(intro + cardHtml);
}
// ------------------------------------------------------------------ tutorial instruction cards
// The button names match whatever the player last used (keyboard, touch or a controller).
function card(title, steps, goal) {
    return `<h2>${title}</h2><ol>${steps.map(x => `<li>${x}</li>`).join('')}</ol>`
        + `<div class="tut-goal">GOAL: ${goal}</div><div class="tut-go">${labels().go}</div>`;
}
const doneCard = (word) => `<h2>${word}</h2><div class="tut-go">Drill complete! ${labels().go.replace('start', 'continue')}</div>`;
function tutCard(type) {
    const L = labels();
    const cards = {
        movement: () => card('FLY & MOVE', [
            `Press JUMP to flap upward: ${L.jump}. Keep pressing it to stay in the air.`,
            `Steer left and right: ${L.move}.`,
            'Fly into each envelope to grab it.',
        ], 'collect all the mail.'),
        sploot: () => card('SPLOOT BOMB', [
            'Fly up <b>above</b> a drone.',
            `As you fall onto it, <b>hold DOWN</b>: ${L.down}.`,
            'SPLOOT! The drone drops and explodes on the street, wiping out anything nearby.',
        ], 'sploot bomb 3 drones.'),
        control: () => card('RIDE & STEER', [
            'Land on top of a drone <b>without</b> holding down. You\'ll ride it.',
            `While riding, <b>hold DOWN</b> to steer it toward the ground (${L.down}). Steer left and right to aim.`,
            'Hop off before it hits! Its crash blasts everything around it.',
        ], 'steer 3 drones into the ground.'),
        health: () => card('HEALTH', [
            'Your hearts (top right) are your health. Every hit costs one.',
            'You\'re down to 1 heart. Grab bones to heal.',
        ], 'refill all 3 hearts.'),
        bellajump: () => card('DOUBLE JUMP', [
            `Bella can't fly. Press JUMP to hop: ${L.jump}.`,
            'Press JUMP <b>again in the air</b> for a flipping double jump.',
            'Landing on the ground, a drone or a truck gives her both jumps back.',
        ], 'grab the 3 envelopes hanging up high.'),
        bellashout: () => card('SHOUT', [
            `Shout with ${L.dash}.`,
            'Her words fly forward and knock out carriers, bikes and drones.',
            'Jump first to shout at things in the air.',
        ], 'take out 3 targets.'),
    };
    return cards[type] ? cards[type]() : '';
}
function tutObjective() {
    switch (currentTutType) {
        case 'movement': return 'MAIL: ' + Math.min(score, 4) + '/4';
        case 'sploot': return 'SPLOOT: ' + tutProgress + '/' + tutGoal;
        case 'control': return 'STEER: ' + tutProgress + '/' + tutGoal;
        case 'health': return 'HEARTS: ' + currentHealth + '/' + MAX_HEALTH;
        case 'bellajump': return 'HIGH MAIL: ' + Math.min(score, 3) + '/3';
        case 'bellashout': return 'SHOUT: ' + tutProgress + '/' + tutGoal;
        default: return '';
    }
}
function showTutorialMsg(msg) { lockAdvance(); gameState = 'TUTORIAL_TEXT'; tutorialMsgBox.innerHTML = msg; tutorialMsgBox.style.display = 'block'; }
function dismissTutorialMsg() {
    if (gameState !== 'TUTORIAL_TEXT') return;
    tutorialMsgBox.style.display = 'none';
    if (tutPhase === 'congrats') { startNextTutorial(false); return; }
    gameState = 'PLAY';
    lastTime = performance.now();
    if (currentTutType === 'movement') {
        if (tutPhase === 0) { icons.push(new Pickup('mail', window.isPortraitDevice ? 1 : 0, true, SCREEN_WIDTH - 200, SCREEN_HEIGHT / 2)); tutPhase = 1; }
    } else if (currentTutType === 'sploot' || currentTutType === 'control') {
        tutorialProgressHUD.style.display = 'block';
        tutorialProgressHUD.innerText = tutProgress + '/' + tutGoal;
        if (tutPhase === 0) { spawnTutorialDrone(); tutPhase = 1; }
    } else if (currentTutType === 'bellajump') {
        // too high for one jump, easy with two
        if (tutPhase === 0) { [450, 850, 1250].forEach(x => icons.push(new Pickup('mail', 1, true, x, 290))); tutPhase = 1; }
    } else if (currentTutType === 'bellashout') {
        tutorialProgressHUD.style.display = 'block';
        tutorialProgressHUD.innerText = tutProgress + '/' + tutGoal;
        if (tutPhase === 0) { spawnShoutTarget(); tutPhase = 1; }
    } else if (currentTutType === 'health') {
        if (tutPhase === 0) {
            const minL = window.isPortraitDevice ? 1 : 0;
            bones.push(new Pickup('bone', minL, true, 400 + Math.random() * 600, 200 + Math.random() * 400));
            bones.push(new Pickup('bone', minL, true, 600 + Math.random() * 600, 200 + Math.random() * 400));
            tutPhase = 1;
        }
    }
}
// Bella's shout drill: alternate a carrier on the street and a drone she has to jump at
function spawnShoutTarget() {
    if (tutProgress % 2 === 0) {
        const o = new Obstacle('mailman', 3, false, false, 'walker' + Math.floor(Math.random() * 5), true);
        o.x = SCREEN_WIDTH - 320;
        obstacles.push(o);
    } else {
        const o = new Obstacle('drone', 2, false, false, 'drone1a', true);
        o.x = SCREEN_WIDTH * 0.62;
        obstacles.push(o);
    }
}
function spawnTutorialDrone() {
    // never the top row - you need room above a drone to land on it
    const laneOptions = [1, 2];
    const lane = laneOptions[Math.floor(Math.random() * laneOptions.length)];
    const basic = ['1a', '1b', '1c', '1d', '1e'];
    const type = 'drone' + (Math.random() < 0.3 ? '3' : basic[Math.floor(Math.random() * basic.length)]);
    obstacles.push(new Obstacle('drone', lane, false, false, type, true));
}

// ------------------------------------------------------------------ model viewer (dev)
let viewer = null;
function openViewer() {
    clearEntities();
    hideMenus();
    corg.hide();
    gameState = 'VIEWER';
    viewer = { group: new THREE.Group(), items: [], yaw: 0, t: 0 };
    actors.add(viewer.group);
    const solo = params.get('solo');
    if (solo) {
        // close-up of a set of models, e.g. solo=walker or solo=corgi
        const sets = {
            corgi: [() => buildCorgi(), () => buildCorgi(), () => buildCorgi()],
            drones: ['a', 'b', 'c', 'd', 'e', 3, 4].map(v => () => buildDrone(v)),
            walkers: WALKERS.map((_, i) => () => buildWalker(i)),
            bikers: BIKERS.map((_, i) => () => buildBiker(i)),
            lizards: WALKERS.map((_, i) => () => buildWalker(i, i)),
            lizardbikers: BIKERS.map((_, i) => () => buildBiker(i, i)),
            pickups: [() => buildMail(), () => buildBone()],
            bld: [() => LANDMARKS[parseInt(params.get('b') || '0', 10)].build()],
            bg: [...BACKDROP_FRONT, ...BACKDROP_MID, ...BACKDROP_FAR].filter((_, i) => !params.has('b') || i === parseInt(params.get('b'), 10)).map(L => () => L.build()),
            bella: [() => buildBella(), () => buildBella(), () => buildBella()],
            newdrones: ['f', 'g', 'h', 'i', 'j'].map(v => () => buildDrone(v)),
            truck: [() => buildMailTruck(false)],
        };
        const list = sets[solo] || sets.corgi;
        const sp = solo === 'drones' || solo === 'newdrones' ? 230 : solo === 'corgi' || solo === 'bella' ? 420 : 300;
        list.forEach((make, i) => {
            const m = make();
            const holder = new THREE.Group();
            holder.add(m);
            const isDrone = solo === 'drones' || solo === 'newdrones';
            holder.position.set((i - (list.length - 1) / 2) * sp, isDrone ? 150 : (solo === 'bld' || solo === 'bg') ? -330 : -150, 0);
            if (solo === 'corgi') m.scale.setScalar(2.2);
            if (solo === 'pickups') m.scale.setScalar(3);
            viewer.group.add(holder);
            if (solo === 'bella') m.scale.setScalar(2);
            viewer.items.push({ m, holder, kind: (solo === 'corgi' || solo === 'bella') ? 'corgi' : 'other', pose: solo === 'corgi' ? ['walk', 'jump', 'dive'][i] : solo === 'bella' ? ['walk', 'jump', 'shout'][i] : null });
        });
        world.root.visible = false;
        scene.background = new THREE.Color(0xE9DDBB);
        viewerHud.style.display = 'block';
        const zm = params.has('zoom') ? parseFloat(params.get('zoom')) : (solo === 'drones' ? 1.1 : 0.75);
        const cx = params.has('cx') ? parseFloat(params.get('cx')) : 0, cy = params.has('cy') ? parseFloat(params.get('cy')) : -40;
        setCameraTarget(new THREE.Vector3(cx, cy + 40, D * zm), new THREE.Vector3(cx, cy, 0));
        camera.position.copy(cam.pos);
        return;
    }
    const rows = [
        [() => buildCorgi(), ...['a', 'b', 'c', 'd', 'e', 3, 4].map(v => () => buildDrone(v))],
        WALKERS.map((_, i) => () => buildWalker(i)).concat([() => buildMail(), () => buildBone()]),
        BIKERS.map((_, i) => () => buildBiker(i)),
        WALKERS.map((_, i) => () => buildWalker(i, i)),
        BIKERS.map((_, i) => () => buildBiker(i, i)),
    ];
    const rowY = [180, -40, -250, 240, 20];
    rows.forEach((row, ri) => {
        row.forEach((make, ci) => {
            const m = make();
            const spacing = ri === 0 ? 250 : 260;
            const x = (ci - (row.length - 1) / 2) * spacing;
            const holder = new THREE.Group();
            holder.add(m);
            const isDrone = ri === 0 && ci > 0;
            const zz = ri >= 3 ? -900 : 0;
            holder.position.set(x * (ri >= 3 ? 1.45 : 1), rowY[ri] + (isDrone ? 60 : 0) + (ri >= 3 ? 250 : 0), zz);
            if (ri === 0 && ci === 0) m.scale.setScalar(1.3);
            viewer.group.add(holder);
            viewer.items.push({ m, holder, kind: ri === 0 && ci === 0 ? 'corgi' : 'other' });
        });
    });
    world.root.visible = false;
    scene.background = new THREE.Color(0xE9DDBB);
    viewerHud.style.display = 'block';
    setCameraTarget(new THREE.Vector3(0, 0, D * 1.15), new THREE.Vector3(0, 0, 0));
}
function closeViewer() {
    if (!viewer) return;
    actors.remove(viewer.group);
    disposeModel(viewer.group);
    viewer = null;
    world.root.visible = true;
    world.theme = world.theme === 'day' ? 'x' : world.theme;
    world.setTheme('day');
    viewerHud.style.display = 'none';
}
const CORG_POSES = ['walk', 'stand', 'jump', 'dive', 'dash'];
function updateViewer(dtSec) {
    viewer.t += dtSec;
    const pose = CORG_POSES[Math.floor(viewer.t / 2) % CORG_POSES.length];
    $('viewer-pose').textContent = 'Corgi pose: ' + pose.toUpperCase();
    for (const it of viewer.items) {
        it.holder.rotation.y = viewer.yaw + (params.has('yaw') ? parseFloat(params.get('yaw')) : (it.kind === 'corgi' ? -0.3 : 0.5));
        if (it.m.userData.update) it.m.userData.update(dtSec, it.kind === 'corgi' ? (it.pose || pose) : undefined);
    }
}

// ------------------------------------------------------------------ UI wiring
function updateBellaTutButtons() {
    const show = account.isDev || account.maxLevelBeaten >= 3;
    document.querySelectorAll('.tut-bella').forEach(b => { b.style.display = show ? 'block' : 'none'; });
}
function updateDevButtonVisibility() {
    updateBellaTutButtons();
    $('dev-start-btn').style.display = (account.isDev || params.has('dev')) ? 'block' : 'none'; // dev account only
}
function updateLevelSelectUI() {
    const grid = $('level-grid');
    grid.innerHTML = '';
    const tb = document.createElement('button');
    tb.className = 'ui-box menu-btn';
    tb.innerText = account.trainingDone ? 'TRAINING ✓' : 'TRAINING';
    tb.onclick = startTraining;
    grid.appendChild(tb);
    for (let i = 1; i <= TOTAL_LEVELS; i++) {
        const btn = document.createElement('button');
        btn.className = 'ui-box menu-btn';
        // the dev account always has every level unlocked
        const open = i === 1 ? account.trainingDone : i <= account.maxLevelBeaten + 1;
        if (account.isDev || open) { btn.innerText = `LEVEL ${i}`; btn.onclick = () => startGame('NORMAL', null, [], i); }
        else { btn.innerText = 'LOCKED'; btn.style.opacity = '0.5'; btn.style.pointerEvents = 'none'; }
        grid.appendChild(btn);
    }
}
onAccountChange((acc) => {
    const loginBtn = $('login-btn');
    if (acc.user && !acc.user.isAnonymous) { loginBtn.innerText = 'LOGOUT GOOGLE'; loginBtn.style.background = '#ACBA8A'; loginBtn.style.color = '#8D4645'; }
    else { loginBtn.innerText = 'CONNECT GOOGLE'; loginBtn.style.background = '#E4A082'; loginBtn.style.color = '#BA5851'; }
    updateDevButtonVisibility();
    updateLevelSelectUI();
});

const addBtnListener = (id, fn, el, fn2) => {
    if (el) { fn = fn2; }
    const btn = el || $(id);
    if (!btn) return;
    btn.addEventListener('click', fn);
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); fn(); }, { passive: false });
};
function startTraining() { trainingMode = 'basic'; startGame('TUTORIAL', null, ['movement', 'sploot', 'control', 'health']); }
function startBellaTraining() { trainingMode = 'bella'; startGame('TUTORIAL', null, ['bellajump', 'bellashout']); }
// PLAY: training first if it hasn't been cleared yet
addBtnListener('start-btn', () => account.trainingDone ? startGame('NORMAL', null, [], 1) : startTraining());
addBtnListener('level-select-btn', () => { startMenu.style.display = 'none'; levelMenu.style.display = 'flex'; updateLevelSelectUI(); });
addBtnListener('level-back-btn', () => { levelMenu.style.display = 'none'; startMenu.style.display = 'flex'; });
addBtnListener('login-btn', toggleLogin);
addBtnListener('dev-start-btn', () => { if (!account.isDev && !params.has('dev')) return; startMenu.style.display = 'none'; devMenu.style.display = 'flex'; previousMenuState = 'MENU'; });
addBtnListener('dev-back-btn', () => { devMenu.style.display = 'none'; if (previousMenuState === 'PAUSE') pauseMenu.style.display = 'flex'; else startMenu.style.display = 'flex'; });
addBtnListener('test-cutscene-btn', () => {
    devMenu.style.display = 'none';
    startCodecSequence([...preLevel2Cutscene, ...postLevel2Cutscene, ...postLevel3Cutscene], () => { initMenu(); startMenu.style.display = 'none'; devMenu.style.display = 'flex'; });
});
addBtnListener('viewer-btn', openViewer);
addBtnListener('dev-hero-btn', () => {
    heroOverride = heroOverride === 'bella' ? null : 'bella';
    $('dev-hero-btn').innerText = 'HERO: ' + (heroOverride === 'bella' ? 'BELLA' : 'CORGI');
});
addBtnListener('viewer-back-btn', () => { initMenu(); startMenu.style.display = 'none'; devMenu.style.display = 'flex'; });
document.querySelectorAll('.dev-enemy-btn').forEach(btn => {
    const fn = () => startGame('DEV', btn.getAttribute('data-enemy'));
    btn.addEventListener('click', fn);
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); fn(); }, { passive: false });
});
addBtnListener('tut-start-btn', () => { updateBellaTutButtons(); startMenu.style.display = 'none'; tutorialMenu.style.display = 'flex'; previousMenuState = 'MENU'; });
addBtnListener('tut-back-btn', () => { tutorialMenu.style.display = 'none'; if (previousMenuState === 'PAUSE') pauseMenu.style.display = 'flex'; else startMenu.style.display = 'flex'; });
document.querySelectorAll('.tut-btn').forEach(btn => {
    const fn = () => {
        const t = btn.getAttribute('data-tut');
        trainingMode = null;
        startGame('TUTORIAL', null, t === 'all' ? ['movement', 'sploot', 'control', 'health'] : t === 'bellaall' ? ['bellajump', 'bellashout'] : [t]);
    };
    btn.addEventListener('click', fn);
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); fn(); }, { passive: false });
});
addBtnListener('score-btn', () => { startMenu.style.display = 'none'; scoreMenu.style.display = 'flex'; $('score-title').innerText = 'HIGH SCORE: ' + topScore; gameState = 'SCORE_MENU'; });
addBtnListener('back-btn', () => { scoreMenu.style.display = 'none'; startMenu.style.display = 'flex'; gameState = 'MENU'; });
// Controls screen: opens on the tab for whatever the player last used
let ctlTab = null;
function showControlsTab(tab) {
    ctlTab = tab;
    document.querySelectorAll('.ctl-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    $('ctl-panel').innerHTML = controlsHTML(tab);
}
function openControls(from) {
    previousMenuState = from;
    (from === 'PAUSE' ? pauseMenu : startMenu).style.display = 'none';
    controlsMenu.style.display = 'flex';
    gameState = 'CONTROLS';
    showControlsTab(lastDevice());
}
document.querySelectorAll('.ctl-tab').forEach(b => addBtnListener(null, null, b, () => showControlsTab(b.dataset.tab)));
addBtnListener('controls-start-btn', () => openControls('MENU'));
addBtnListener('controls-pause-btn', () => openControls('PAUSE'));
addBtnListener('controls-back-btn', () => { controlsMenu.style.display = 'none'; if (previousMenuState === 'PAUSE') { pauseMenu.style.display = 'flex'; gameState = 'PAUSE'; } else { startMenu.style.display = 'flex'; gameState = 'MENU'; } });
addBtnListener('resume-btn', () => { pauseMenu.style.display = 'none'; gameState = 'PLAY'; lastTime = performance.now(); });
addBtnListener('objective-btn', () => {
    pauseMenu.style.display = 'none'; objectiveMenu.style.display = 'flex';
    $('objective-text').innerText = playMode !== 'NORMAL' ? 'SURVIVE AND PRACTICE'
        : levelCfg().survive ? 'SURVIVE THE LIZARD ATTACK FOR ' + levelCfg().survive + ' SECONDS. BOMB THEM WITH DRONES!'
        : 'COLLECT ' + (levelGoals[currentLevel] || 999) + ' PIECES OF MAIL';
    gameState = 'OBJECTIVE';
});
addBtnListener('objective-back-btn', () => { objectiveMenu.style.display = 'none'; pauseMenu.style.display = 'flex'; gameState = 'PAUSE'; });
addBtnListener('quit-btn', initMenu);
addBtnListener('main-menu-btn', initMenu);
addBtnListener('quick-restart-btn', quickRestart);

// ------------------------------------------------------------------ input
function getGameTouch(t) {
    if (window.innerHeight > window.innerWidth) return { x: t.clientY, y: window.innerWidth - t.clientX };
    return { x: t.clientX, y: t.clientY };
}
let leftTouch = { active: false }, rightTouch = { active: false };
const TAP_THRESHOLD = 30, TIME_THRESHOLD = 300;
window.addEventListener('touchstart', (e) => {
    noteDevice('touch');
    if (e.target.closest('.menu-btn') || e.target.closest('#codec-menu')) return;
    sfx.unlock();
    if (gameState === 'TUTORIAL_TEXT' || gameState === 'CUTSCENE') { e.preventDefault(); return; } // only the NEXT button advances
    const gameW = window.innerHeight > window.innerWidth ? window.innerHeight : window.innerWidth;
    Array.from(e.changedTouches).forEach(t => {
        const pos = getGameTouch(t);
        if (pos.x < gameW / 2) leftTouch = { active: true, id: t.identifier, startX: pos.x, startY: pos.y, currentX: pos.x, currentY: pos.y };
        else rightTouch = { active: true, id: t.identifier, startX: pos.x, startY: pos.y, currentY: pos.y, startTime: performance.now(), moved: false };
    });
}, { passive: false });
window.addEventListener('touchmove', (e) => {
    if (gameState === 'PLAY') e.preventDefault();
    Array.from(e.changedTouches).forEach(t => {
        const pos = getGameTouch(t);
        if (leftTouch.active && t.identifier === leftTouch.id) {
            const dx = pos.x - leftTouch.startX, dy = pos.y - leftTouch.startY;
            keys.left = dx < -TAP_THRESHOLD; keys.right = dx > TAP_THRESHOLD; keys.down = dy > TAP_THRESHOLD;
        }
        if (rightTouch.active && t.identifier === rightTouch.id) {
            const dy = pos.y - rightTouch.startY;
            if (Math.abs(dy) > TAP_THRESHOLD) {
                rightTouch.moved = true;
                if (dy < -TAP_THRESHOLD && gameState === 'PLAY') { keys.shift = true; setTimeout(() => { keys.shift = false; }, 100); rightTouch.active = false; }
            }
        }
        if (gameState === 'VIEWER' && viewer) viewer.yaw += (pos.x - (viewer.lastX || pos.x)) * 0.01, viewer.lastX = pos.x;
    });
}, { passive: false });
const handleTouchEnd = (e) => {
    Array.from(e.changedTouches).forEach(t => {
        if (leftTouch.active && t.identifier === leftTouch.id) { leftTouch.active = false; keys.left = keys.right = keys.down = false; }
        if (rightTouch.active && t.identifier === rightTouch.id) {
            const duration = performance.now() - rightTouch.startTime;
            if (!rightTouch.moved && duration < TIME_THRESHOLD) {
                if (gameState === 'PLAY') corg.flap();
                else if (gameState === 'GAMEOVER' && playMode !== 'TUTORIAL') quickRestart();
            }
            rightTouch.active = false;
        }
    });
    if (viewer) viewer.lastX = null;
};
window.addEventListener('touchend', handleTouchEnd);
window.addEventListener('touchcancel', handleTouchEnd);

function updateMusicBtn() { const b = $('music-btn'); if (b) b.innerText = music.muted ? 'MUSIC: OFF' : 'MUSIC: ON'; }
addBtnListener('music-btn', () => { music.toggleMute(); updateMusicBtn(); });
// Fullscreen buttons use plain click: browsers only allow fullscreen from a
// click/touchend, and addBtnListener fires on touchstart.
function updateFsBtns() {
    for (const id of ['fs-btn', 'fs-pause-btn']) {
        const b = $(id); if (!b) continue;
        b.classList.toggle('hidden', !fsSupported);
        b.innerText = isFullscreen() ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
    }
}
for (const id of ['fs-btn', 'fs-pause-btn']) {
    const b = $(id);
    if (b) b.addEventListener('click', (e) => { e.stopPropagation(); toggleFullscreen(); });
}
initFullscreen(updateFsBtns);  // the window resize event re-fits the game
if (showHomeScreenTip) $('homescreen-tip').classList.add('show');
updateMusicBtn();
// ESC on keyboard, B / Circle / A(Switch) on a controller, the back gesture everywhere
function goBack() {
    if (gameState === 'PLAY') { gameState = 'PAUSE'; pauseMenu.style.display = 'flex'; }
    else if (gameState === 'PAUSE') { gameState = 'PLAY'; pauseMenu.style.display = 'none'; lastTime = performance.now(); }
    else if (gameState === 'GAMEOVER') initMenu();
    else if (gameState === 'VIEWER') $('viewer-back-btn').click();
    else if (gameState === 'CONTROLS') $('controls-back-btn').click();
    else if (gameState === 'OBJECTIVE') $('objective-back-btn').click();
    else if (gameState === 'SCORE_MENU') $('back-btn').click();
    else if (devMenu.style.display === 'flex') $('dev-back-btn').click();
    else if (tutorialMenu.style.display === 'flex') $('tut-back-btn').click();
    else if (levelMenu.style.display === 'flex') $('level-back-btn').click();
}
window.addEventListener('keydown', (e) => {
    noteDevice('keyboard');
    sfx.unlock();
    if (e.code === 'KeyM' && !e.repeat) { music.toggleMute(); updateMusicBtn(); }
    // dialogue, cutscenes and instruction cards only move on with ENTER
    if (gameState === 'TUTORIAL_TEXT' || gameState === 'CUTSCENE') {
        if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat) userAdvance();
        return;
    }
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.shift = true;
    if (e.code === 'KeyW' || e.code === 'Space' || e.code === 'ArrowUp') {
        if (e.repeat) return;
        if (gameState === 'PLAY') corg.flap();
        else if (gameState === 'GAMEOVER' && playMode !== 'TUTORIAL') quickRestart();
        else if (gameState === 'MENU') { if (account.trainingDone) startGame('NORMAL', null, [], 1); else startTraining(); }
    }
    if (e.code === 'Escape') goBack();
});
window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.shift = false;
});
window.addEventListener('mousedown', (e) => {
    if (!isPad(lastDevice())) noteDevice('keyboard');
    if (e.target.closest('.menu-btn') || e.target.closest('#codec-menu')) return;
    sfx.unlock();
    if (gameState === 'VIEWER' && viewer) { viewer.drag = e.clientX; return; }
    if (gameState === 'TUTORIAL_TEXT' || gameState === 'CUTSCENE') return; // use the NEXT button
    if (gameState === 'PLAY') corg.flap();
    else if (gameState === 'GAMEOVER' && playMode !== 'TUTORIAL') quickRestart();
});
window.addEventListener('mousemove', (e) => { if (viewer && viewer.drag != null) { viewer.yaw += (e.clientX - viewer.drag) * 0.01; viewer.drag = e.clientX; } });
window.addEventListener('mouseup', () => { if (viewer) viewer.drag = null; });


// ------------------------------------------------------------------ game controllers
// Standard gamepad layout: 0 south (jump/select), 1 east (back), 2 west (dash/shout),
// 4/5 bumpers, 6/7 triggers, 8 select (music), 9 start (pause), 12-15 d-pad.
let padPrev = [], padFocus = null, padRepeat = 0, padDir = '';
function padSetFocus(el) {
    if (padFocus) padFocus.classList.remove('pad-focus');
    padFocus = el;
    if (el) el.classList.add('pad-focus');
}
function activeMenuEl() {
    if (hudGameover.style.display === 'flex') return hudGameover;
    if (viewerHud.style.display === 'block') return viewerHud;
    return [controlsMenu, objectiveMenu, pauseMenu, devMenu, tutorialMenu, levelMenu, scoreMenu, startMenu].find(m => m.style.display === 'flex') || null;
}
function padFocusables(container) {
    return [...container.querySelectorAll('.menu-btn, .ctl-tab')].filter(el =>
        el.offsetParent !== null && getComputedStyle(el).display !== 'none' && el.style.pointerEvents !== 'none');
}
function padMoveFocus(dx, dy, container) {
    const els = padFocusables(container);
    if (!els.length) return;
    if (!padFocus || !els.includes(padFocus)) { padSetFocus(els[0]); return; }
    // the whole game is rotated 90° on portrait phones
    if (window.isPortraitDevice) { const t = dx; dx = -dy; dy = t; }
    const r = padFocus.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let best = null, bd = Infinity;
    for (const el of els) {
        if (el === padFocus) continue;
        const q = el.getBoundingClientRect();
        const x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy;
        const along = x * dx + y * dy;
        if (along <= 5) continue;
        const d = along + Math.abs(x * dy - y * dx) * 2.5;
        if (d < bd) { bd = d; best = el; }
    }
    if (best) padSetFocus(best);
}
// Gamepads can be blocked by the page's Permissions Policy (e.g. when the game
// runs inside another site's iframe, like an itch.io embed). In that case
// getGamepads() throws every call, so check once, and on any failure switch
// polling off for good; keyboard, mouse and touch are unaffected.
let gamepadsOK = (() => {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return false;
    try {
        const pol = document.permissionsPolicy || document.featurePolicy;
        if (pol && typeof pol.allowsFeature === 'function' && !pol.allowsFeature('gamepad')) return false;
    } catch (e) { /* policy API missing or odd: just try getGamepads below */ }
    return true;
})();
if (!gamepadsOK) console.info('Gamepad input unavailable here (blocked or unsupported); keyboard/touch still work.');
function readGamepads() {
    if (!gamepadsOK) return null;
    try { return navigator.getGamepads() || null; } catch (e) {
        gamepadsOK = false;
        console.info('Gamepad input disabled:', e && e.message);
        return null;
    }
}
function pollGamepad(frameTime) {
    const pads = readGamepads();
    if (!pads) { if (padPrev.length) padPrev = []; return; }
    let gp = null;
    for (const p of pads) if (p && p.connected) { gp = p; break; }
    if (!gp) { padPrev = []; return; }
    const pressed = gp.buttons.map(b => !!(b && b.pressed));
    const edge = (i) => pressed[i] && !padPrev[i];
    padPrev = pressed;
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    if (pressed.some(Boolean) || Math.abs(ax) > 0.5 || Math.abs(ay) > 0.5) { noteDevice(padType(gp.id)); sfx.unlock(); }
    if (!isPad(lastDevice())) { if (padFocus) padSetFocus(null); return; }
    const left = pressed[14] || ax < -0.4, right = pressed[15] || ax > 0.4;
    const up = pressed[12] || ay < -0.5, down = pressed[13] || ay > 0.5;
    if (edge(8)) { music.toggleMute(); updateMusicBtn(); }

    if (gameState === 'PLAY' || gameState === 'WALK_IN' || gameState === 'COUNTDOWN') {
        if (padFocus) padSetFocus(null);
        keys.left = left; keys.right = right; keys.down = down;
        keys.shift = pressed[2] || pressed[5] || pressed[7];
        if (edge(0) && gameState === 'PLAY') corg.flap();
        if (edge(9)) goBack();
        return;
    }
    keys.left = keys.right = keys.down = keys.shift = false;
    if (gameState === 'TUTORIAL_TEXT' || gameState === 'CUTSCENE') { if (edge(3)) userAdvance(); return; } // top face button only
    if (gameState === 'PAUSE' && edge(9)) { goBack(); return; }
    // menus: d-pad / stick to move the highlight, south to select, east to go back
    const menu = activeMenuEl();
    if (!menu) return;
    if (gameState === 'CONTROLS' && (edge(4) || edge(5))) {
        const i = DEVICES.indexOf(ctlTab);
        showControlsTab(DEVICES[(i + (edge(5) ? 1 : DEVICES.length - 1)) % DEVICES.length]);
    }
    const dir = up ? 'u' : down ? 'd' : left ? 'l' : right ? 'r' : '';
    padRepeat -= frameTime;
    if (dir && (dir !== padDir || padRepeat <= 0)) {
        padRepeat = dir !== padDir ? 380 : 160;
        padMoveFocus(dir === 'l' ? -1 : dir === 'r' ? 1 : 0, dir === 'u' ? -1 : dir === 'd' ? 1 : 0, menu);
    }
    padDir = dir;
    if (!padFocus || !menu.contains(padFocus)) { const els = padFocusables(menu); if (els.length) padSetFocus(els[0]); }
    if (edge(0) && padFocus) { const el = padFocus; padSetFocus(null); el.click(); }
    else if (edge(1)) goBack();
}

// ------------------------------------------------------------------ main loop
let lastTime = 0, frameCount = 0;
// test autopilot (?bot=1): hops between lanes and grabs mail
const bot = params.has('bot');
function runBot() {
    if (gameState === 'TUTORIAL_TEXT' && frameCount % 30 === 0) { dismissTutorialMsg(); return; }
    if (gameState === 'CUTSCENE' && !action && frameCount % 30 === 0) { advanceCodec(); return; }
    if (gameState !== 'PLAY' || !corg) return;
    if (params.has('god')) currentHealth = MAX_HEALTH;
    if (params.has('ontruck')) { // test hook: drop onto the nearest truck and ride it
        const t = obstacles.find(o => o.type === 'truck' && o.x < SCREEN_WIDTH - 300);
        if (t && !corg.onTruck && !corg.dropped) { corg.x = t.x + t.w / 2 + (parseFloat(params.get('ontruck')) || 0); corg.y = 100; corg.velocity = 0; corg.dropped = true; }
        if (!t && frameCount % 60 === 0 && !obstacles.some(o => o.type === 'truck')) { const nt = new Truck(); nt.bikesLeft = 0; obstacles.push(nt); }
        keys.left = keys.right = false;
        return;
    }
    if (params.has('shoot') && frameCount % 25 === 0) { keys.shift = true; setTimeout(() => { keys.shift = false; }, 0); }
    if (params.has('win') && playMode === 'NORMAL' && String(currentLevel) === params.get('win')) {
        if (levelCfg().survive) surviveLeft = 0; else score = levelGoals[currentLevel];
    }
    keys.down = false;
    if (frameCount % 38 === 0 && corg.y > 250) corg.flap();
    const m = icons[0];
    keys.right = !!m && m.x > corg.x + 40;
    keys.left = !!m && m.x < corg.x - 40;
}
const dbgEl = params.has('debug') ? Object.assign(document.body.appendChild(document.createElement('div')), { style: 'position:fixed;top:4px;left:4px;z-index:999;background:#000a;color:#0f0;font:14px monospace;padding:4px' }) : null;
function spawnWave(t) {
    lastSpawn = t;
    const minLane = window.isPortraitDevice ? 1 : 0;
    const droneLaneCount = 3 - minLane;
    const numOpenLanes = Math.random() < 1 / 30 ? 1 : Math.min(Math.floor(Math.random() * (droneLaneCount - 1)) + 2, droneLaneCount);
    const guaranteedOpen = Math.max(minLane, Math.min(2, lastOpenLanes[Math.floor(Math.random() * lastOpenLanes.length)] + Math.floor(Math.random() * 3) - 1));
    const openLanes = new Set([guaranteedOpen]);
    while (openLanes.size < numOpenLanes) openLanes.add(Math.floor(Math.random() * (3 - minLane)) + minLane);
    lastOpenLanes = Array.from(openLanes).filter(l => l <= 2);
    const allLanes = window.isPortraitDevice ? [1, 2, 3] : [0, 1, 2, 3];
    let avail = allLanes.filter(l => !openLanes.has(l));
    const canSpawnBike = score >= 8 || currentLevel > 1;
    const canSpawnBigDrone = score >= 3 || currentLevel > 1;
    const cfg = playMode === 'NORMAL' ? levelCfg() : {};
    if (avail.includes(3)) {
        const truckOnScreen = obstacles.some(o => o.type === 'truck' && !o.markedForDeletion);
        if (cfg.trucks && !truckOnScreen && Math.random() < 0.4) obstacles.push(new Truck());
        else if (canSpawnBike && Math.random() < 0.20) obstacles.push(new Obstacle('bike'));
        else if (!cfg.lizards && obstacles.filter(o => o.type === 'mailman' && !o.isLizard && !o.markedForDeletion).length < 4) {
            obstacles.push(new Obstacle('mailman')); // max 4 walkers - they share the one bottom lane
        }
        avail = avail.filter(l => l !== 3);
    }
    if (canSpawnBigDrone && Math.random() < 0.25) {
        for (let i = minLane; i <= 1; i++) {
            if (avail.includes(i) && avail.includes(i + 1)) {
                obstacles.push(new Obstacle('drone', i, true, canSpawnBike && Math.random() < 0.5));
                avail = avail.filter(l => l !== i && l !== i + 1);
                break;
            }
        }
    }
    avail.forEach(lane => obstacles.push(new Obstacle('drone', lane)));
    if (Math.random() < 0.35) {
        let targetLane = lastOpenLanes[Math.floor(Math.random() * lastOpenLanes.length)];
        if (corg && corg.hero === 'bella') targetLane = Math.random() < 0.5 ? 2 : 1; // within double-jump reach
        if (cfg.noMail) { if (Math.random() < 0.3) bones.push(new Pickup('bone', targetLane)); }
        else if (Math.random() < 0.15) bones.push(new Pickup('bone', targetLane));
        else icons.push(new Pickup('mail', targetLane));
    }
}

// Opening wave of the ambush: all off-screen, mostly on the far side from the corgi
function spawnOpeningLizards() {
    const W = 104 * MAILMAN_SCALE;
    obstacles.push(
        new Lizard(false, SCREEN_WIDTH + 20), new Lizard(false, SCREEN_WIDTH + 240),
        new Lizard(false, SCREEN_WIDTH + 470), new Lizard(true, -W - 320));
    lizardTimer = 3500;
}
// Level 2: reptilians keep creeping in from both sides
let lizardTimer = 0;
function spawnLizards(frameTime) {
    lizardTimer -= frameTime;
    const n = obstacles.filter(o => o.isLizard && !o.markedForDeletion).length;
    if (lizardTimer <= 0 && n < 8) {
        lizardTimer = 2600 + Math.random() * 1800;
        // come in from whichever side the corgi isn't hugging
        let fromLeft = Math.random() < 0.5;
        if (corg && corg.x < 260) fromLeft = false;
        else if (corg && corg.x > SCREEN_WIDTH - 260 - corg.w) fromLeft = true;
        obstacles.push(new Lizard(fromLeft));
    }
}

function cullEntities() {
    icons = icons.filter(m => { if (m.collected || m.x <= -m.w) { m.remove(); return false; } return true; });
    bones = bones.filter(b => { if (b.collected || b.x <= -b.w) { b.remove(); return false; } return true; });
    obstacles = obstacles.filter(o => {
        if (o.markedForDeletion) { o.remove(); return false; }
        if (o.movingRight && o.x < SCREEN_WIDTH + 100) return true;
        if (!o.movingRight && o.x > -o.w - 100) return true;
        o.remove(); return false;
    });
}

// ------------------------------------------------------------------ attract mode
// Behind the main menu an autopilot corgi plays level 1: dodging, chasing mail,
// riding drones and sometimes sploot-bombing them. It can't be hurt and is muted.
function demoAI(t) {
    const c = corg;
    keys.left = keys.right = keys.down = keys.shift = false;
    const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
    let ty = SCREEN_HEIGHT * 0.42, tx = SCREEN_WIDTH * 0.3;
    const m = icons.filter(i => !i.collected && i.x + i.w > c.x).sort((a, b) => a.x - b.x)[0];
    if (m) { ty = m.y + m.h / 2; tx = Math.min(m.x - 20, SCREEN_WIDTH * 0.62); }
    for (const o of obstacles) {
        if (o.isFalling || o === c.ridingDrone) continue;
        const r = o.getRect();
        const dx = r.x - (c.x + c.w);
        if (dx > -r.w && dx < 240 && cy > r.y - 50 && cy < r.y + r.h + 50) {
            if (o.type !== 'drone') ty = Math.min(ty, r.y - 130);
            else ty = cy < r.y + r.h / 2 ? r.y - 80 : r.y + r.h + 90;
        }
    }
    if (c.ridingDrone) {
        if (Math.abs(ty - cy) > 140 || (m && m.x < c.x) || c.x < 40) c.flap();
    } else if (cy > ty + 15 && c.velocity > -1) c.flap();
    if (tx > c.x + 30) keys.right = true; else if (tx < c.x - 30) keys.left = true;
    if (!c.ridingDrone && c.velocity > 0 && Math.floor(t / 5000) % 2 === 0) {
        for (const o of obstacles) {
            if (o.type !== 'drone' || o.isFalling) continue;
            const r = o.getRect();
            if (cx > r.x && cx < r.x + r.w && r.y > c.y && r.y - (c.y + c.h) < 90) keys.down = true;
        }
    }
}
let demoReset = 0;
function demoStep(t, frameTime, dtSec) {
    const saved = gameState;
    gameState = 'PLAY';
    sfx.muted = true;
    currentLevel = 1; playMode = 'NORMAL';
    if (corg.x < 0) corg.x = 100;
    demoAI(t);
    corg.update(frameTime);
    invulnTimer = 0;
    if (t - lastSpawn > currentObsFreq * 1.15) spawnWave(t);
    obstacles.forEach(o => {
        o.update(obstacles, frameTime);
        if (o.markedForDeletion) return;
        const cRect = corg.getRect(), oRect = o.getRect();
        if (o.type === 'drone' && !o.isFalling && colliderect(cRect, oRect)) {
            const isLanding = corg.velocity > 0 && (cRect.y + cRect.h * 0.5) < (oRect.y + oRect.h * 0.5);
            if (isLanding && !corg.isDashing) {
                if (keys.down) {
                    o.isFalling = true; o.fallReason = 'sploot';
                    o.fallVy = (SCREEN_HEIGHT - o.y) / ((SCREEN_WIDTH / 4) / currentObsSpeed);
                    o.rotationSpeed = 0.05;
                    spawnParticles(o.x + o.w / 2, o.y, ['#8D4645', '#BA5851', '#C97062'], 30);
                    corg.velocity = FLAP_STRENGTH * 0.7;
                } else { corg.ridingDrone = o; corg.velocity = 0; }
            }
        }
    });
    icons.forEach(m => { m.update(); if (!m.collected && colliderect(corg.getRect(), m.getRect())) { m.collected = true; score++; spawnParticles(m.x + m.w / 2, m.y + m.h / 2, ['#F6E3AA', '#DA6A5C', '#FFFFFF'], 14); } });
    bones.forEach(b => { b.update(); if (!b.collected && colliderect(corg.getRect(), b.getRect())) b.collected = true; });
    cullEntities();
    if (score > 25 && ++demoReset) score = 0; // keep the demo at early-level pacing
    const dm = Math.min(score, 25) / 25;
    currentObsSpeed = BASE_OBSTACLE_SPEED + dm * 3 + 0.5;
    currentObsFreq = BASE_OBSTACLE_FREQUENCY - dm * 400;
    corg.draw(dtSec);
    obstacles.forEach(o => o.draw(dtSec));
    icons.forEach(m => m.draw(dtSec));
    bones.forEach(b => b.draw(dtSec));
    keys.left = keys.right = keys.down = keys.shift = false;
    sfx.muted = false;
    if (gameState === 'PLAY') gameState = saved;
}

function onLevelComplete() {
    levelCompleteTriggered = true;
    saveProgress(currentLevel);
    const nextLevel = currentLevel + 1;
    const go = () => startGame('NORMAL', null, [], nextLevel);
    if (currentLevel === 1) startCodecSequence(preLevel2Cutscene, go);
    else if (currentLevel === 2) startCodecSequence(postLevel2Cutscene, go);
    else if (currentLevel === 3) startCodecSequence(postLevel3Cutscene, startBellaTraining);
    else if (currentLevel === 4) startCodecSequence([
        say(BARK, "Nice work, Bella. Bad news: the sun's going down and the scales are swarming the sorting district - trucks and all."),
        say(BELLA, "Lizards in the dark? Ew. Fine. I'll keep them busy."),
        say(BARK, "Hold out until my mortar team is in range. Use those drones - and that mouth. Barklee out."),
    ], go);
    else startCodecSequence([
        say(BELLA, "And THAT is how it's done. Periodt."),
        say(BARK, 'YOU DID IT! The district is clear and the mail is safe - for now. YOU ARE THE GOODEST DOGS!'),
    ], initMenu);
}

function hurtCorg(knock) {
    currentHealth--;
    updateHealthHUD();
    sfx.hurt();
    spawnParticles(corg.x + corg.w / 2, corg.y + corg.h / 2, ['#F7E3A9', '#679481', '#DA6A5C', '#8D4645'], 30);
    cam.shake = 10;
    if (currentHealth <= 0) gameState = 'GAMEOVER';
    else { invulnTimer = 2000; corg.velocity = knock; }
}

function updateCamera(dtSec) {
    const k = 1 - Math.exp(-cam.speed * dtSec);
    camera.position.lerp(cam.pos, k);
    cam.curLook.lerp(cam.look, k);
    if (camera.position.distanceTo(cam.pos) < 0.5) camera.position.copy(cam.pos);
    camera.lookAt(cam.curLook);
    if (cam.shake > 0.2) {
        camera.position.x += (Math.random() - 0.5) * cam.shake;
        camera.position.y += (Math.random() - 0.5) * cam.shake;
        cam.shake *= Math.exp(-8 * dtSec);
    } else cam.shake = 0;
}

function loop(t) {
    frame(t, true);
}
let simulating = false;
function frame(t, render) {
    try {
        if (!Number.isFinite(lastTime)) lastTime = t;
        if (render) {
            try { pollGamepad(Math.max(0, Math.min(t - lastTime, 100)) || 16); }
            catch (e) { gamepadsOK = false; console.warn('Gamepad polling stopped:', e); }
        }
        let frameTime = Math.max(0, Math.min(t - lastTime, 100));
        if (!Number.isFinite(frameTime)) frameTime = 16.67;
        lastTime = t;
        const dtSec = frameTime / 1000;
        const paused = gameState === 'PAUSE' || gameState === 'CONTROLS' || gameState === 'OBJECTIVE' || gameState === 'TUTORIAL_TEXT';
        const gamePaused = gameState === 'PAUSE' || gameState === 'OBJECTIVE' || (gameState === 'CONTROLS' && previousMenuState === 'PAUSE');
        if (gamePaused && !music.paused) music.pause();
        else if (!gamePaused && music.paused) music.resume();
        updateNextBtn();
        if (bot && gameState === 'TUTORIAL_TEXT' && (frameCount++ % 30 === 0)) dismissTutorialMsg();
        if (paused) { if (render) { renderer.render(scene, camera); requestAnimationFrame(loop); } return; }
        dt = Math.min(frameTime / 16.67, 2);

        if (gameState === 'PLAY' || gameState === 'GAMEOVER') {
            if (playMode === 'NORMAL') {
                hudScore.style.display = 'block';
                const cfg = levelCfg();
                if (cfg.survive) {
                    const sLeft = Math.max(0, Math.ceil(surviveLeft / 1000));
                    hudScore.innerText = 'SURVIVE ' + Math.floor(sLeft / 60) + ':' + String(sLeft % 60).padStart(2, '0');
                } else hudScore.innerText = 'SCORE: ' + score + '/' + (levelGoals[currentLevel] || '∞');
                hudLevelInd.style.display = 'block';
                hudLevelInd.innerText = 'LVL ' + currentLevel + (cfg.lizards ? ' · LIZARD ATTACK' : cfg.hero === 'bella' ? ' · BARKY BELLA' : '');
            } else if (playMode === 'TUTORIAL' && currentTutType) {
                // drills get the same objective box as missions
                hudScore.style.display = 'block';
                hudScore.innerText = tutObjective();
                tutorialProgressHUD.style.display = 'none';
                hudLevelInd.style.display = 'block';
                hudLevelInd.innerText = trainingMode === 'basic' ? 'TRAINING' : trainingMode === 'bella' ? "BELLA'S DRILLS" : 'TUTORIAL';
            } else hudLevelInd.style.display = 'none';
            hudHealth.style.display = 'flex';
        } else {
            hudScore.style.display = 'none'; hudHealth.style.display = 'none'; hudLevelInd.style.display = 'none';
        }

        if (gameState !== 'CUTSCENE' && gameState !== 'VIEWER') world.update(BACKGROUND_SCROLL_SPEED * 1.15, dt, dtSec);
        else if (action) world.update(0, dt, dtSec);

        if (gameState === 'PLAY' && playMode === 'NORMAL') {
            // same pace in every level (a gentle ramp as you collect mail);
            // difficulty comes from new enemy types instead
            const dm = Math.min(score, 10) / 10 * 0.4;
            currentObsSpeed = BASE_OBSTACLE_SPEED + dm * 5.0 + 0.5;
            currentObsFreq = BASE_OBSTACLE_FREQUENCY - dm * 600 - 50;
        } else currentObsSpeed = BASE_OBSTACLE_SPEED;

        if (gameState === 'WALK_IN' && playMode === 'NORMAL') {
            if (t - lastSpawn > BASE_OBSTACLE_FREQUENCY * 2.5) {
                lastSpawn = t;
                const minL = window.isPortraitDevice ? 1 : 0;
                obstacles.push(new Obstacle('drone', Math.floor(Math.random() * (3 - minL)) + minL));
            }
        }
        if (gameState === 'MENU' || gameState === 'SCORE_MENU') {
            demoStep(t, frameTime, dtSec);
        } else if (gameState === 'ZOOM_OUT') {
            obstacles.forEach(o => { o.update(obstacles, frameTime); o.draw(dtSec); });
            cullEntities();
            gameState = 'WALK_IN';
        } else if (gameState === 'WALK_IN') {
            obstacles.forEach(o => { o.update(obstacles, frameTime); o.draw(dtSec); });
            cullEntities();
            corg.x += 4 * dt;
            corg.update(frameTime);
            corg.draw(dtSec);
            if (corg.x >= 100) {
                corg.x = 100;
                if (playMode === 'NORMAL') { gameState = 'COUNTDOWN'; countdownTimer = params.has('nocount') ? 0 : 3000; }
                else {
                    if (playMode === 'TUTORIAL' && !currentTutType) startNextTutorial(true);
                    else gameState = 'PLAY';
                    lastSpawn = t;
                }
            }
        } else if (gameState === 'COUNTDOWN') {
            countdownTimer -= frameTime;
            corg.update(frameTime);
            corg.draw(dtSec);
            obstacles.forEach(o => { o.update(obstacles, frameTime); o.draw(dtSec); });
            cullEntities();
            const n = Math.ceil(countdownTimer / 1000);
            if (n > 0) { hudCountdown.style.display = 'block'; hudCountdown.innerText = String(n); }
            else {
                hudCountdown.style.display = 'none'; gameState = 'PLAY'; lastSpawn = t;
                if (playMode === 'NORMAL' && levelCfg().lizards) {
                    // the ambush picks up right where the cutscene left off
                    spawnOpeningLizards();
                    invulnTimer = 1500; // brief grace period so nothing hits you on frame one
                }
            }
        } else if (gameState === 'CUTSCENE') {
            if (action) action.update(dtSec);
            else { corg.update(frameTime); corg.draw(dtSec); }
            obstacles.forEach(o => o.draw(dtSec));
            icons.forEach(m => m.draw(dtSec));
            bones.forEach(b => b.draw(dtSec));
        } else if (gameState === 'VIEWER') {
            updateViewer(dtSec);
        } else if (gameState === 'PLAY') {
            corg.update(frameTime);
            if (playMode === 'NORMAL') {
                const cfg = levelCfg();
                if (cfg.survive) {
                    surviveLeft -= frameTime;
                    if (surviveLeft <= 0 && !levelCompleteTriggered) onLevelComplete();
                } else {
                    const goal = levelGoals[currentLevel] || 999;
                    if (score >= goal && !levelCompleteTriggered) onLevelComplete();
                }
                if (gameState === 'PLAY' && t - lastSpawn > currentObsFreq && !levelCompleteTriggered) spawnWave(t);
                if (gameState === 'PLAY' && cfg.lizards && !levelCompleteTriggered) spawnLizards(frameTime);
            } else if (playMode === 'DEV') {
                if (obstacles.length === 0 && t - lastSpawn > 500) {
                    lastSpawn = t;
                    const minL = window.isPortraitDevice ? 1 : 0;
                    if (currentDevEnemy === 'stalker') obstacles.push(new Lizard(false), new Lizard(true), new Lizard(false, SCREEN_WIDTH - 300));
                    else if (currentDevEnemy === 'truck') obstacles.push(new Truck());
                    else obstacles.push(new Obstacle('any', Math.floor(Math.random() * (3 - minL)) + minL, currentDevEnemy === 'drone4', false, currentDevEnemy));
                }
            }
            if (playMode === 'TUTORIAL') {
                if (currentTutType === 'movement') {
                    if (tutPhase === 1 && icons.length === 0) {
                        const minL = window.isPortraitDevice ? 1 : 0;
                        [300, 800, 1300].forEach(x => icons.push(new Pickup('mail', minL, true, x, window.isPortraitDevice ? 300 : 200)));
                        tutPhase = 2;
                    } else if (tutPhase === 2 && icons.length === 0) { tutPhase = 'congrats'; showTutorialMsg(doneCard('NICE!')); }
                } else if (currentTutType === 'sploot' || currentTutType === 'control') {
                    if (tutProgress >= tutGoal && tutPhase !== 'congrats') {
                        tutPhase = 'congrats';
                        tutorialProgressHUD.style.display = 'none';
                        obstacles.forEach(o => o.remove()); obstacles = [];
                        showTutorialMsg(doneCard('NICE!'));
                    } else if (tutPhase === 1 && obstacles.length === 0) spawnTutorialDrone();
                } else if (currentTutType === 'health') {
                    if (currentHealth >= MAX_HEALTH && tutPhase !== 'congrats') { tutPhase = 'congrats'; showTutorialMsg(doneCard('NICE!')); }
                } else if (currentTutType === 'bellajump') {
                    if (tutPhase === 1 && icons.length === 0) { tutPhase = 'congrats'; showTutorialMsg('<h2>YAAAS!</h2><div class="tut-go">Drill complete! Press any key or tap to continue</div>'); }
                } else if (currentTutType === 'bellashout') {
                    if (tutProgress >= tutGoal && tutPhase !== 'congrats') {
                        tutPhase = 'congrats';
                        tutorialProgressHUD.style.display = 'none';
                        obstacles.forEach(o => o.remove()); obstacles = [];
                        showTutorialMsg('<h2>SLAY!</h2><div class="tut-go">Drill complete! Press any key or tap to continue</div>');
                    } else if (tutPhase === 1 && !obstacles.some(o => !o.markedForDeletion && !o.isFalling)) {
                        if (!obstacles.length) spawnShoutTarget();
                    }
                }
            }

            if (gameState === 'PLAY') {
                obstacles.forEach(o => {
                    o.update(obstacles, frameTime);
                    if (o.markedForDeletion || gameState !== 'PLAY') return;
                    const cRect = corg.getRect(), oRect = o.getRect();
                    if (colliderect(cRect, oRect)) {
                        if (o.type === 'drone' && !o.isFalling) {
                            const isLanding = corg.velocity > 0 && (cRect.y + cRect.h * 0.5) < (oRect.y + oRect.h * 0.5);
                            if (isLanding && !corg.isDashing) {
                                if (keys.down) {
                                    o.isFalling = true; o.fallReason = 'sploot';
                                    o.fallVy = (SCREEN_HEIGHT - o.y) / ((SCREEN_WIDTH / 4) / currentObsSpeed);
                                    o.rotationSpeed = 0.05;
                                    spawnParticles(o.x + o.w / 2, o.y, ['#8D4645', '#BA5851', '#C97062'], 30);
                                    sfx.sploot();
                                    cam.shake = 6;
                                    invulnTimer = 500; corg.velocity = FLAP_STRENGTH * 0.7;
                                } else { corg.ridingDrone = o; corg.velocity = 0; }
                            } else if (corg.ridingDrone !== o && invulnTimer <= 0 && !corg.isDashing) hurtCorg(-5);
                        } else if (o.type === 'truck') {
                            const sy = truckSurface(o, corg.x + corg.w / 2);
                            const onTop = corg.onTruck === o || (sy != null && corg.y + corg.h <= sy + 26);
                            if (!onTop && invulnTimer <= 0 && !corg.isDashing) hurtCorg(-8);
                        } else if ((o.type === 'mailman' || o.type === 'bike') && invulnTimer <= 0 && !corg.isDashing) hurtCorg(-8);
                    }
                    if (playMode === 'TUTORIAL' && o.isFalling && !o.counted) {
                        if ((currentTutType === 'sploot' && o.fallReason === 'sploot') || (currentTutType === 'control' && o.fallReason === 'guided')) {
                            tutProgress++; o.counted = true;
                            tutorialProgressHUD.innerText = tutProgress + '/' + tutGoal;
                        }
                    }
                });
                icons.forEach(m => {
                    m.update();
                    if (!m.collected && colliderect(corg.getRect(), m.getRect())) {
                        m.collected = true; score++; topScore = Math.max(score, topScore);
                        sfx.collect();
                        spawnParticles(m.x + m.w / 2, m.y + m.h / 2, ['#F6E3AA', '#DA6A5C', '#FFFFFF'], 14);
                    }
                });
                bones.forEach(b => {
                    b.update();
                    if (!b.collected && colliderect(corg.getRect(), b.getRect())) {
                        b.collected = true;
                        sfx.bone();
                        if (currentHealth < MAX_HEALTH) { currentHealth++; updateHealthHUD(); }
                    }
                });
                cullEntities();
            }
            if (gameState === 'PLAY' || gameState === 'GAMEOVER') {
                corg.draw(dtSec);
                obstacles.forEach(o => o.draw(dtSec));
                icons.forEach(m => m.draw(dtSec));
                bones.forEach(b => b.draw(dtSec));
            } else if (gameState === 'CUTSCENE') {
                corg.draw(dtSec);
            }
        } else if (gameState === 'GAMEOVER') {
            obstacles.forEach(o => { o.update(obstacles, frameTime); o.draw(dtSec); });
            icons.forEach(m => { m.update(); m.draw(dtSec); });
            bones.forEach(b => { b.update(); b.draw(dtSec); });
            cullEntities();
            corg.hide();
            if (playMode === 'NORMAL' || playMode === 'DEV') {
                hudGameover.style.display = 'flex';
                $('go-score').innerText = 'TOP SCORE: ' + topScore;
            } else if (playMode === 'TUTORIAL') {
                tutorialQueue.unshift(currentTutType);
                startNextTutorial(false);
            }
        }

        if (gameState !== 'VIEWER') { updateParticles(); updateBlasts(dtSec); updateBubbles(dtSec); }
        updateCamera(dtSec);
        if (dbgEl) dbgEl.textContent = `${gameState} L${currentLevel} obs:${obstacles.length} mail:${icons.length} score:${score} hp:${currentHealth} frames:${++frameCount} onTruck:${corg && corg.onTruck ? 'yes' : 'no'}`;
        if (bot) runBot();
        if (render) { renderer.render(scene, camera); requestAnimationFrame(loop); }
    } catch (error) {
        console.error(error);
        const box = $('crash-box');
        box.style.display = 'block';
        box.textContent = 'CRASH DETECTED! Please share this with Unca G:\n' + error.message + '\n' + (error.stack || '').split('\n').slice(0, 8).join('\n');
    }
}

// ------------------------------------------------------------------ boot
async function boot() {
    addBtnListener('next-btn', userAdvance);
    await preloadLogo();
    initFirebase();
    resize();
    initMenu();
    await world.load();
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    $('loading').style.display = 'none';
    // debug / testing hooks
    if (params.has('nofog')) scene.fog = null;
    if (params.has('viewer')) openViewer();
    else if (params.has('play')) {
        const lvl = parseInt(params.get('play'), 10) || 1;
        startGame('NORMAL', null, [], lvl);
    } else if (params.has('cut')) {
        hideMenus();
        const which = params.get('cut');
        const script = which === 'B' ? postLevel2Cutscene : which === 'C' ? postLevel3Cutscene : preLevel2Cutscene;
        startCodecSequence(script, initMenu);
        const skip = parseInt(params.get('skip') || (which === 'A' || !which ? '2' : '0'), 10);
        for (let i = 0; i < skip; i++) advanceCodec();
    } else if (params.has('tut')) startGame('TUTORIAL', null, params.get('tut').split(','));
    else if (params.has('train')) { if (params.get('train') === 'bella') startBellaTraining(); else startTraining(); }
    else if (params.has('ctl')) { noteDevice(params.get('ctl')); openControls('MENU'); }
    else if (params.has('levels')) { startMenu.style.display = 'none'; levelMenu.style.display = 'flex'; updateLevelSelectUI(); }
    else if (params.has('devenemy')) startGame('DEV', params.get('devenemy'));
    if (params.has('sim')) {
        let ft = performance.now();
        lastTime = ft;
        const n = parseInt(params.get('sim'), 10) || 0;
        for (let i = 0; i < n; i++) { ft += 16.67; frame(ft, false); }
        if (params.has('setscore')) score = parseInt(params.get('setscore'), 10);
    }
    if (LOCAL_TESTING) window.__corg = { startGame, openViewer, get state() { return gameState; }, keys, get corg() { return corg; }, setScore: (s) => { score = s; } };
    if (!params.has('sim')) lastTime = performance.now();
    requestAnimationFrame(loop);
}
boot();
