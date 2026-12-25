// Corginite Crisis — the original 2D game's rules and level flow, rendered as
// a 2.5D side-scroller with Three.js. Game logic still runs in the original
// 1600x900 "pixel" play field; models are placed in a matching 3D world.
import { showNo3d } from './no3d.js';
import { initFullscreen, toggleFullscreen, isFullscreen, fsSupported, showHomeScreenTip } from './fullscreen.js';
import * as THREE from 'three';
import { G, wx, wy } from './state.js';
import { GAME_W, GAME_H, SCREEN_HEIGHT, TOTAL_LEVELS, levelGoals, LEVELS, HEROES, heroStats, GRAVITY, FLAP_STRENGTH, BASE_OBSTACLE_SPEED, BASE_OBSTACLE_FREQUENCY, BACKGROUND_SCROLL_SPEED, MAX_HEALTH, colliderect } from './config.js';
import { Boss, BOSS_NAME, buildMothership } from './boss.js';
import { SphynxBoss, SPHYNX_NAME } from './sphynx.js';
import { SobekBoss, SOBEK_NAME } from './sobek.js';
import { Cat } from './cats.js';
import { Mummy } from './mummies.js';
import { recordRun, submitScore, fetchLeaderboard, bestFor, mergeCloudRecords, fmtTime, canSubmit, medalFor } from './records.js';
import { settings, setSetting, onSettingsChange, shakeScale } from './settings.js';
import { reportCrash, fetchCrashes } from './crashlog.js';
import { spawnParticlesWorld, spawnParticles, updateParticles, clearParticles, makeShadow, placeShadow, groundBlast, updateBlasts } from './fx.js';
import { Obstacle, Lizard, Truck, StoneRamp, RampBike, Pickup, ExpressVan, SortingBeam, TennisDummy, updateBubbles, clearBubbles, DRONE_KEYS } from './entities.js';
import { Hero, initHeroes, heroModels } from './hero.js';
import { tutCard, doneCard, tutTabs } from './tutorials.js';
import { BARK, BELLA, HERC, say, preLevel1Cutscene, preLevel2Cutscene, postLevel2Cutscene, postLevel3Cutscene, postLevel4Cutscene, postLevel5Cutscene, postLevel6Cutscene, postLevel7Cutscene, postLevel8Cutscene, postLevel9Cutscene, postLevel10Cutscene, postLevel11Cutscene, postLevel12Cutscene, postLevel13Cutscene, postLevel14Cutscene, postLevel15Cutscene, postLevel16Cutscene, postLevel17Cutscene, postLevel18Cutscene } from './story.js';
import { BridgeRun } from './bridgeplay.js';
import { SnakeRoad, SNAKES } from './snakes.js';
import { LIP } from './bridge3d.js';
import { GalaxyRun } from './galaxyplay.js';
import { getItem, setItem } from './storage.js';
import { buildCorgi, buildDrone, buildWalker, buildBiker, buildMail, buildBone, buildBella, buildHercules, buildAllie, buildMailTruck, buildChariot, buildCamelRider, buildCat, buildSphynx, buildSobek, buildBarklee, CAT_KINDS, FLIERS, bubbleTexture, TRUCK, DRONE_ASPECT, WALKERS, BIKERS, LIZARD_SKINS } from './models.js';
import { World, GROUND_Y } from './world.js';
import { LANDMARKS, BACKDROP_FRONT, BACKDROP_MID, BACKDROP_FAR, MESHY_FRONT, MESHY_MID, buildWeeklyGalaxy } from './buildings3d.js';
import { buildCruiseShip, buildContainerShip, buildBannerPlane, buildNewsChopper } from './vehicles3d.js';
import { ActionScene } from './cutscene.js';
import { mysteryPortrait } from './newsroom3d.js';
import { buildBridgePreview, buildFerret, ferretPortrait } from './bridge3d.js';
import { DesertRun, buildDesertPreview, buildSphinx, buildTempleRuin, buildPyramid, buildGiza } from './desert3d.js';
import { buildCavePreview, buildHellPreview, buildCrystalBoss, buildAnunnaki, buildAnunnakiClassic } from './underworld3d.js';
import { disposeModel, noOutline, GEO, addOutlines } from './toon.js';
import { blobShadowTex, noiseTex, preloadLogo } from './textures.js';
import { meshy, loadMeshyModels, loadMeshyLater, loadMeshyBuildings, loadMeshyDesert, desertReady, loadMeshyUnder, underReady } from './meshy.js';
import { loadRigged } from './rigged.js';
import { clone as cloneModel } from '../vendor/addons/utils/SkeletonUtils.js';
import { initFirebase, account, onAccountChange, saveProgress, saveTrainingDone, toggleLogin } from './firebase.js';
import { sfx, setSfxVolume } from './sfx.js';
import { music } from './music.js';
import { Credits } from './credits.js';
import { Title3D } from './title3d.js';
import { Overworld } from './overworld.js';
import { CaveMap, HellMap } from './undermaps.js';
import { LITE } from './lite.js';
import { DEVICES, deviceListeners, lastDevice, noteDevice, isPad, padType, labels, controlsHTML } from './controls.js';
// night missions get the creepy theme, Bella's dusk level gets her groove; the boss
// and Hercules have their own tracks
const trackFor = (theme) => theme === 'night' ? 'night' : theme === 'dusk' ? 'dusk' : 'day';
const levelTrack = () => levelCfg().track || trackFor(levelCfg().theme);

// Testing shortcuts in the URL (?play=, ?viewer=, ?dev=, ...) only work when running
// locally, so players on the live site can't skip levels or open dev mode.
const LOCAL_TESTING = ['localhost', '127.0.0.1', ''].includes(location.hostname);
// (and on a pull request's preview site, so that a new map can be tried at any point of the story)
const PREVIEW = /^corginitecrisis--[\w-]+\.web\.app$/.test(location.hostname);
const params = LOCAL_TESTING || PREVIEW ? new URLSearchParams(location.search) : new URLSearchParams();


let surviveLeft = 0;
let tutWait = 0;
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
// (a stand-in if a cached older page is missing it, so the game still boots)
const pickMenu = $('pick-menu') || document.createElement('div');
const settingsMenu = $('settings-menu'), resultsMenu = $('results-menu'), bossHud = $('boss-hud'), bannerEl = $('hud-banner');

// ------------------------------------------------------------------ renderer
let renderer;
try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: params.has('shot') });
} catch (e) {
    showNo3d(canvas);   // (no 3D graphics: say what to do, or the loading screen stays up for good)
    throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
// the phone took the graphics memory back (after a while in another app, say) and has now
// returned it: everything is sent again by itself, except the map, which is built anew
canvas.addEventListener('webglcontextrestored', () => {
    const open = gameState === 'MAP';
    dropMap();
    if (mapWait) needMap(mapWhere);     // (it was still being made: from the start again)
    else if (open) openMap({ where: mapWhere });
});
const scene = new THREE.Scene();
const FOV = 30;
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

// Expose the game's state to the split-out modules (see state.js)
const shared = {
    corg: () => corg, obstacles: () => obstacles, icons: () => icons, bones: () => bones, dt: () => dt,
    gameState: () => gameState, playMode: () => playMode, currentLevel: () => currentLevel, score: () => score,
    currentObsSpeed: () => currentObsSpeed, invulnTimer: () => invulnTimer, currentHealth: () => currentHealth,
    currentTutType: () => currentTutType, tutGoal: () => tutGoal, tutProgress: () => tutProgress,
    SCREEN_WIDTH: () => SCREEN_WIDTH, BASE_DRONE_WIDTH: () => BASE_DRONE_WIDTH, BIKE_SCALE: () => BIKE_SCALE,
    MAILMAN_SCALE: () => MAILMAN_SCALE, ITEM_SCALE: () => ITEM_SCALE, CORGI_SCALE: () => CORGI_SCALE,
};
const setters = {
    invulnTimer: (v) => { invulnTimer = v; }, tutProgress: (v) => { tutProgress = v; }, score: (v) => { score = v; },
    currentHealth: (v) => { currentHealth = v; }, gameState: (v) => { gameState = v; },
};
for (const k of Object.keys(shared)) Object.defineProperty(G, k, { get: shared[k], set: setters[k] || (() => { throw new Error('G.' + k + ' is read-only'); }), enumerable: true });
// scroll: how fast the ground goes by, px a frame (it stays put on the tower and in Cleocatra's
// temple). groundDx: how far it has gone by since the last frame.
Object.defineProperty(G, 'scroll', { get: () => !credits && (galaxy || (desert && boss)) ? 0 : BACKGROUND_SCROLL_SPEED * 1.15 });
G.groundDx = 0;
Object.assign(G, { actors, cam, scene, camera, levelCfg: () => levelCfg(), lizardsActive: () => lizardsActive(), tutorialProgressHUD });
// camera shake and hit-pause both honour the player's settings
let hitStopT = 0;
G.shake = (a) => { cam.shake = Math.max(cam.shake, a * shakeScale()); };
G.hitStop = (ms) => { if (settings.hitPause) hitStopT = Math.max(hitStopT, ms); };


// ------------------------------------------------------------------ sizing
// How big everyone is next to each other: people stand about three times as tall as Super Corg.
const SIZES = { corgi: 0.9, people: 1.42, drone: 166 };
let CORGI_SCALE = SIZES.corgi, BIKE_SCALE = SIZES.people, MAILMAN_SCALE = SIZES.people, BASE_DRONE_WIDTH = SIZES.drone, ITEM_SCALE = 1.0;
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
    CORGI_SCALE = SIZES.corgi * m; BIKE_SCALE = MAILMAN_SCALE = SIZES.people * m; BASE_DRONE_WIDTH = SIZES.drone * m; ITEM_SCALE = m;
    if (corg) corg.resize();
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

// ------------------------------------------------------------------ state
let currentObsSpeed = BASE_OBSTACLE_SPEED, currentObsFreq = BASE_OBSTACLE_FREQUENCY;
let currentHealth = MAX_HEALTH, invulnTimer = 0;
let dt = 1, gameState = 'MENU', playMode = 'NORMAL', countdownTimer = 0, previousMenuState = 'MENU', currentDevEnemy = null;
let tutorialQueue = [], currentTutType = null, tutPhase = 0, tutProgress = 0, tutGoal = 0, isAllTutorials = false;
const keys = { left: false, right: false, down: false, shift: false, jump: false, up: false };   // up: aiming a throw
G.keys = keys;
const levelCfg = () => LEVELS[currentLevel] || LEVELS[1];
const lizardsActive = () => playMode === 'NORMAL' && levelCfg().lizards;


const maxHP = () => (corg ? corg.maxHP : MAX_HEALTH);
function updateHealthHUD() {
    hudHealth.innerHTML = '';
    for (let i = 0; i < maxHP(); i++) {
        const fill = i < currentHealth ? '#DA6A5C' : '#924A48';
        hudHealth.innerHTML += `<svg width="45" height="45" viewBox="0 0 24 24" fill="${fill}" stroke="#8D4645" stroke-width="2" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>`;
    }
}


// ------------------------------------------------------------------ HEROES
// (built by castHeroes() once their models have loaded)
let corgModel, bellaModel, hercModel, allieModel;
function castHeroes() {
    initHeroes();
    corgModel = heroModels.corgi; bellaModel = heroModels.bella; hercModel = heroModels.hercules; allieModel = heroModels.allie;
    Object.assign(actionApi, { corgModel, bellaModel, hercModel, allieModel });
}
let heroOverride = params.get('hero');
let trainingMode = null; // 'throw' = Super Corg's grab-and-throw drills before level 12, 'basic' = training before level 1, 'bella' = Bella's drills before level 4, 'herc' = Hercules' drills before level 7, 'allie' = Allie's drills before level 9
const tutHeroFor = (type) => (type && type.startsWith('bella')) ? 'bella' : (type && type.startsWith('herc')) ? 'hercules' : (type && type.startsWith('allie')) ? 'allie' : 'corgi';
// the dog chosen for "pick your dog" levels (the bridge)
let pickedHero = getItem('cc3d_pick');
if (!['bella', 'hercules', 'allie'].includes(pickedHero)) pickedHero = 'bella';
let pickedAll = getItem('cc3d_pick_corg') !== '0';      // Super Corg, for the levels he can go on
function currentHero() {
    if (heroOverride) return heroOverride;
    // (Super Corg can be picked too where pick is 'all')
    if (playMode === 'NORMAL' && LEVELS[currentLevel] && LEVELS[currentLevel].pick) return LEVELS[currentLevel].pick === 'all' && pickedAll ? 'corgi' : pickedHero;
    if (playMode === 'TUTORIAL') return tutHeroFor(currentTutType || (tutorialQueue && tutorialQueue[0]));
    return (playMode === 'NORMAL' && LEVELS[currentLevel] && LEVELS[currentLevel].hero) || 'corgi';
}



let corg, obstacles = [], icons = [], bones = [], score = 0, topScore = 0, lastSpawn = 0;
let boss = null;
// the current run, for medals and the leaderboard: time spent playing and hits taken
let runTime = 0, runHits = 0;
let lastOpenLanes = [0, 1, 2];

function clearEntities() {
    clearBubbles();
    if (boss) { boss.remove(); boss = null; }
    bossHud.style.display = 'none';
    obstacles.forEach(o => o.remove());
    icons.forEach(m => m.remove());
    bones.forEach(b => b.remove());
    obstacles = []; icons = []; bones = [];
    clearParticles();
}

const mapHud = $('map-hud') || document.createElement('div');
const allMenus = [startMenu, levelMenu, scoreMenu, pauseMenu, controlsMenu, objectiveMenu, devMenu, tutorialMenu, codecMenu, settingsMenu, resultsMenu, pickMenu, mapHud];
function hideMenus() { allMenus.forEach(m => m.style.display = 'none'); }

const title3d = new Title3D($('title-3d'));
function initMenu() {
    trainingMode = null;
    endBridge();
    clearEntities();
    stopAction();
    hideMenus();
    startMenu.style.display = 'flex';
    viewerHud.style.display = 'none';
    hudScore.style.display = 'none'; hudLevelInd.style.display = 'none'; tutorialProgressHUD.style.display = 'none';
    hudHealth.style.display = 'none'; hudCountdown.style.display = 'none'; hudGameover.style.display = 'none';
    closeViewer();
    playMode = 'NORMAL'; currentLevel = 1;
    corg = new Hero(currentHero());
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
    world.refreshRows();
    world.setTheme('day');
    music.play('menu');
    resetCamera();
    lastTime = performance.now();
    updateDevButtonVisibility();
    updatePlayButton();
}

function startGame(mode, devEnemy, tutList, startLevel) {
    mode = mode || 'NORMAL'; tutList = tutList || []; startLevel = startLevel || 1;
    sfx.unlock();
    if (LITE) dropMap();         // a phone hasn't the memory for the map and a level at once
    clearEntities();
    stopAction();
    score = 0;
    Object.keys(keys).forEach(k => keys[k] = false);
    invulnTimer = 0;
    currentLevel = startLevel;
    // ?boss (testing): level 12 starts at the KING KOMODZILLA checkpoint
    galaxyCheckpoint = params.has('boss') && params.has('play') ? currentLevel : 0;
    levelCompleteTriggered = false;
    runTime = 0; runHits = 0;
    hideMenus();
    hudScore.style.display = 'none'; hudLevelInd.style.display = 'none'; tutorialProgressHUD.style.display = 'none'; hudHealth.style.display = 'none';
    hudGameover.style.display = 'none';
    playMode = mode;
    surviveLeft = ((LEVELS[startLevel] && LEVELS[startLevel].survive) || 0) * 1000;
    if (playMode === 'TUTORIAL') { tutorialQueue = tutList; isAllTutorials = tutList.length > 1; currentTutType = null; tutPhase = 0; }
    corg = new Hero(currentHero());
    currentHealth = maxHP();
    updateHealthHUD();
    lastOpenLanes = window.isPortraitDevice ? [1, 2] : [0, 1, 2];
    if (playMode === 'DEV') currentDevEnemy = devEnemy;
    world.refreshRows();
    world.setTheme(playMode === 'NORMAL' ? levelCfg().theme : 'day');
    const track = playMode === 'NORMAL' ? levelTrack() : 'day';
    // every dog has its own theme outside of night levels and boss fights (and in level 15, a night one)
    const HERO_DAY = { corgi: 'corgiDay', bella: 'bellaDay', hercules: 'herc', allie: 'allieDay' };
    const dayish = track === 'day' || track === 'dusk' || track === 'hero';
    music.play((dayish && HERO_DAY[currentHero()]) || track);
    if (playMode === 'NORMAL' && levelCfg().boss) spawnBoss();
    setupBridge();
    // camera swoops out from a close-up while the corgi walks in
    resetCamera();
    if (!settings.reduceMotion) {
        camera.position.set(-300, -260, D * 0.55);
        cam.curLook.set(-500, -330, 0);
        cam.speed = 1.6;
    } else { camera.position.copy(cam.pos); cam.curLook.copy(cam.look); }
    gameState = 'ZOOM_OUT';
}

function quickRestart() {
    if (playMode === 'TUTORIAL') return;
    clearEntities();
    hudGameover.style.display = 'none';
    hudCountdown.style.display = 'none';
    corg = new Hero(currentHero());
    corg.x = 100;
    score = 0;
    surviveLeft = (levelCfg().survive || 0) * 1000;
    if (playMode === 'NORMAL' && levelCfg().lizards) { if (levelCfg().survive) spawnOpeningLizards(); else lizardTimer = 4000; }
    if (playMode === 'NORMAL' && levelCfg().boss) spawnBoss();
    setupBridge();
    if (galaxy) galaxy.placeHero(corg);
    levelCompleteTriggered = false;
    runTime = 0; runHits = 0;
    currentHealth = maxHP();
    updateHealthHUD();
    invulnTimer = 1200; // a moment's grace so nothing hits you on the first frame
    hazardTimer = 4000; mummyTimer = 2500;
    lastOpenLanes = window.isPortraitDevice ? [1, 2] : [0, 1, 2];
    gameState = 'PLAY';
    lastTime = performance.now();
    lastSpawn = lastTime;
}

// ------------------------------------------------------------------ the bridge (level 11)
let bridge = null;      // whatever has holes in it: the bridge, or the snakes' road (levels 16 and 17, snakes.js)
let desert = null;      // levels 13 and up: the desert, in place of the city (desert3d.js)
let galaxy = null;      // level 12: the roof of The Weekly Galaxy (galaxyplay.js)
let galaxyCheckpoint = 0;  // the level whose checkpoint (KING KOMODZILLA) has been reached this run; a retry starts there
function endBridge() {
    if (bridge) { bridge.dispose(); bridge = null; }
    if (galaxy) { galaxy.dispose(); galaxy = null; }
    if (desert) { desert.dispose(); desert = null; }
    G.overHole = null; G.groundLift = null;
    world.showCity(true);
}
const galaxyHooks = {
    banner: (text, ms) => showBanner(text, ms),
    bossBar: (name, frac) => {
        if (!name) { bossHud.style.display = 'none'; return; }
        $('boss-name').textContent = name;
        $('boss-fill').style.width = (100 * frac) + '%';
        if (gameState === 'PLAY' || gameState === 'GAMEOVER') bossHud.style.display = 'block';
    },
    laneHurt: () => { if (!levelCompleteTriggered) runHits++; },
    laneDown: () => { if (gameState === 'PLAY') { invulnTimer = 0; gameState = 'GAMEOVER'; } },
    win: () => { if (!levelCompleteTriggered && gameState === 'PLAY') onLevelComplete(); },
    music: (track) => music.play(track),
    hurtHero: () => { if (gameState === 'PLAY' && invulnTimer <= 0) hurtCorg(-6); },
    healHero: () => { currentHealth = maxHP(); updateHealthHUD(); },
    checkpoint: () => { galaxyCheckpoint = currentLevel; },
};
function setupBridge() {
    endBridge();
    if (playMode === 'NORMAL' && levelCfg().galaxy) {
        world.showCity(false);
        galaxy = new GalaxyRun(scene, Object.assign({ portrait: heroPortrait('lane'), fromCheckpoint: galaxyCheckpoint === currentLevel }, galaxyHooks));
        return;
    }
    // Super Corg's drills (11.5) happen on the same roof, with Lane
    if (playMode === 'TUTORIAL' && trainingMode === 'throw') {
        world.showCity(false);
        galaxy = new GalaxyRun(scene, Object.assign({ portrait: heroPortrait('lane'), drill: true }, galaxyHooks));
        return;
    }
    if (playMode === 'NORMAL' && levelCfg().desert) {
        world.showCity(false);
        desert = new DesertRun(scene, { theme: levelCfg().theme });
        const cfg = levelCfg();
        if (cfg.holes) setHoles(new SnakeRoad(scene, renderer, { spacing: cfg.holes, width: cfg.holeW, snakes: cfg.snakes, alone: cfg.alone }));
        return;
    }
    if (playMode !== 'NORMAL' || !levelCfg().bridge) return;
    world.showCity(false);
    setHoles(new BridgeRun(scene, renderer, { onGap: spawnStepDrones }));
}
function setHoles(road) {
    bridge = road;
    G.overHole = (x) => bridge && bridge.overHole(x);
    G.groundLift = (x) => bridge ? bridge.lift(x) : 0;
}
// Drones hover in every hole like steps, to hop across on. Each way across: how far over (0-1), and how high.
const STAIRS = [
    [[0.17, 690], [0.39, 560], [0.61, 430], [0.83, 320]],       // up
    [[0.17, 510], [0.39, 580], [0.61, 650], [0.83, 700]],       // a big hop up, then down
    [[0.17, 680], [0.39, 520], [0.61, 520], [0.83, 680]],       // over the top
    [[0.17, 680], [0.39, 510], [0.61, 680], [0.83, 510]],       // up and down
    [[0.21, 680], [0.5, 500], [0.79, 640]],                     // longer jumps
];
let lastStairs = -1;
function spawnStepDrones(a, b) {
    let n; do n = Math.floor(Math.random() * STAIRS.length); while (n === lastStairs);
    lastStairs = n;
    for (const [k, y] of STAIRS[n]) {
        const o = new Obstacle('drone', 2, false, false, 'drone1a');
        o.x = a + (b - a) * k - o.w / 2; o.y = y;
        o.fixedSpeed = BACKGROUND_SCROLL_SPEED * 1.15;
        o.step = true; o.wobbleAmp = 5;
        obstacles.push(o);
    }
}
// Lizards and bikes meet the holes. A lizard on its own usually hops across
// (sometimes it misjudges and drops in); a tower's bottom lizards fall, but the
// one on top leaps for the far side. Bikes ride up the lip and jump it (bikeRamps).
const SCROLL_PX = BACKGROUND_SCROLL_SPEED * 1.15;
function pitLizard(o) {
    if (desert) { o.baseY = null; }
    if (o.below) { o.below.above = null; o.below = null; }
    if (o.above) { o.above.below = null; o.above = null; }
    o.pit = true; o.state = 'air'; o.vx = 0; o.vy = 1; o.tumbling = true; o.spin = 4;
    if (Math.random() < 0.5) sfx.hiss();
}
function hopAcross(o, g) {
    // far too wide for a lizard: in it goes
    if (bridge.p1(g) - (o.x + o.w / 2) > 900) { if (bridge.gapAt(o.x + o.w / 2)) pitLizard(o); return; }
    if (o.below) { o.below.above = null; o.below = null; }
    const vy = -15, T = (-vy + Math.sqrt(vy * vy + 2 * GRAVITY * Math.max(0, o.groundY - o.y))) / GRAVITY;   // exact time to land
    const land = bridge.p1(g) + 70 - SCROLL_PX * T;            // where the far edge will be by then
    o.vx = (land - (o.x + o.w / 2)) / T; o.vy = vy;
    o.state = 'air';
    sfx.hiss();
}
function bridgeHazards() {
    if (!bridge) return;
    for (const o of obstacles) {
        if (o.markedForDeletion) continue;
        if (o.isLizard && !o.pit && !o.watch) {
            if (o.state !== 'ground') continue;
            const cx = o.x + o.w / 2;
            const g = bridge.gapAt(cx, 12);
            if (g) {
                // the whole tower goes in, except the top one, who jumps for it
                const chain = [];
                for (let t = o, n = 0; t && n < 8; t = t.above, n++) chain.push(t);
                const top = chain.length > 1 ? chain[chain.length - 1] : null;
                for (const t of chain) if (t !== top) pitLizard(t);
                if (top) { top.state = 'stack'; hopAcross(top, g); }
                continue;
            }
            if (o.above) continue;                 // tower bottoms hold their ground
            for (const h of bridge.gaps) {
                if (h.bridged) continue;
                const a = bridge.p0(h);
                if (a > cx && a < cx + 70 && o.hopFor !== h) {
                    o.hopFor = h;
                    if (Math.random() < 0.7) hopAcross(o, h);
                    break;
                }
            }
        } else if (desert) {
            if (o.isCat) catHole(o);
            else if (!o.isSnake && !o.isLizard && !o.wrapped && !o.isFalling && (o.type === 'mailman' || o.type === 'bike')) hopHole(o);
        } else if (o.type === 'bike' && !o.isFalling) {
            bikeRamps(o);
        }
    }
}
// The locals know where the desert's holes are: whoever is on
// foot, on a camel or in a chariot hops over from one side to the other.
function hopHole(o) {
    if (o.mode && o.mode !== 'land') return;          // (going up a ramp, or off it)
    if (o.baseY == null) { o.baseY = o.y; o.pitch = 0; }
    const k = o.h / 187, front = o.rides === 'chariot' ? 165 * k : o.rides ? 85 * k : 25, back = o.rides === 'chariot' ? 110 * k : o.rides ? 80 * k : 25;
    let cx = o.x + o.w / 2;
    if (o.fly) {
        const f = o.fly;
        f.vy += GRAVITY * G.dt; o.x += f.vx * G.dt; o.y += f.vy * G.dt;
        o.pitch = Math.max(-0.3, Math.min(0.3, -f.vy * 0.025)) * (o.rides ? 1 : 0.4);
        if (o.y >= o.baseY) { o.fly = null; o.y = o.baseY; o.pitch = 0; o.speedMult = o.roadSpeed; spawnParticles(cx, SCREEN_HEIGHT - 20, ['#E8D3A8', '#D9B583', '#CF9579'], o.rides ? 14 : 6); }
        return;
    }
    const h = bridge.gaps.find(g => cx > bridge.p0(g) - back && cx - front < bridge.p1(g) + 14);
    if (!h || cx < bridge.p0(h)) return;
    const w = bridge.p1(h) - bridge.p0(h), vy = (o.rides === 'chariot' ? -10.5 : -11.5) - Math.max(0, w - 400) / 200, T = -2 * vy / GRAVITY;
    o.fly = { vx: -((cx - (bridge.p0(h) - back - 24)) / T + SCROLL_PX), vy };
    o.roadSpeed = o.speedMult; o.speedMult = 0;
    if (o.rides) sfx.pounce(0.7);
}
// a cat at the edge springs over; one that finds nothing under it goes in
function catHole(o) {
    if (o.isFalling || o.drone || o.state === 'air') return;
    const g = bridge.gaps.find(g => o.cx > bridge.p0(g) - 60 && o.cx < bridge.p1(g) + 60);
    if (!g || o.leaps <= 0 && o.y < 0) return;
    const T = bridge.p1(g) - bridge.p0(g) > 780 ? 58 : 52, left = o.cx > (bridge.p0(g) + bridge.p1(g)) / 2;       // (it lets the road bring the far side to it, if that's nearer)
    const to = (left ? bridge.p0(g) - 110 : bridge.p1(g) + 110) - SCROLL_PX * T;
    o.goal = null; o.kicked = true; o.diving = false;
    o.leap(Math.max(o.w, to), SCREEN_HEIGHT - 24, T);
    sfx.pounce();
}
// A bike takes the far lip of a hole as a ramp and flies at the hero, like off the back of a mail truck.
// It waits, out of sight, until that lip is on the screen, so you can see it coming.
const RUNUP = 440;
function bikeRamps(o) {
    if (o.baseY == null) { o.baseY = o.y; o.roadSpeed = o.speedMult; }
    let cx = o.x + o.w / 2;
    if (o.fly) {
        const f = o.fly;
        f.vy += GRAVITY * G.dt; o.x += f.vx * G.dt; o.y += f.vy * G.dt; cx = o.x + o.w / 2;
        o.pitch = Math.max(-0.55, Math.min(0.6, -f.vy * 0.045));
        if (o.y > SCREEN_HEIGHT + 300) o.markedForDeletion = true;
        const road = o.baseY - bridge.lift(cx);
        if (f.vy > 0 && o.y >= road && o.y < road + 60 && !bridge.gapAt(cx)) {
            o.fly = null; o.speedMult = o.roadSpeed;
            spawnParticles(cx, SCREEN_HEIGHT - 20, ['#CF9579', '#E4A082'], 14);
        } else return;
    }
    const h = bridge.gaps.find(h => cx > bridge.p0(h) && cx < bridge.p1(h) + RUNUP);
    o.waiting = false;
    if (h) {
        const edge = bridge.p1(h);
        if (edge > SCREEN_WIDTH - 130) { o.x = edge + RUNUP - o.w / 2; cx = o.x + o.w / 2; o.waiting = true; }
        else if (cx <= edge + 6) { launchBike(o, h, cx); return; }
    }
    o.y = o.baseY - bridge.lift(cx);
    o.pitch = Math.atan((bridge.lift(cx - 12) - bridge.lift(cx + 12)) / 24);
}
// the arc that goes through where the hero is now and still comes down on the other side
function launchBike(o, h, cx) {
    const y0 = o.y = o.baseY - LIP.h, c = corg.getRect(), tx = c.x + c.w / 2, ty = c.y + c.h / 2 - o.h / 2, far = bridge.p0(h) - 60;
    const need = (vx) => { const T = (cx - far) / (vx - SCROLL_PX); return -0.5 * GRAVITY * T; };      // the least it takes to get across
    let best = null;
    for (let vx = 15; vx <= 27; vx += 1) {
        const T = (cx - tx) / vx;
        if (T < 14) continue;
        const vy = (ty - y0 - 0.5 * GRAVITY * T * T) / T;
        if (vy > need(vx) || vy < -20.5) continue;
        const cost = Math.abs(vx - 20);
        if (!best || cost < best.cost) best = { vx: -vx, vy, cost };
    }
    if (!best) best = { vx: -20, vy: need(20) - 0.5 };
    o.fly = { vx: best.vx, vy: best.vy };
    o.speedMult = 0; o.pitch = 0.5;
    sfx.dash();
}
function callFerret() { if (bridge && gameState === 'PLAY') bridge.call(); }
// fell through a hole: down into the river, then back on the deck past it, a heart lighter
function updatePit(frameTime) {
    if (!bridge || !corg) return;
    if (!corg.pit) {
        if (!corg.isGrounded() || corg.ridingDrone || corg.onTruck) return;
        const g = bridge.gapAt(corg.x + corg.w / 2, 20);
        if (!g) return;
        corg.pit = { t: 0, g };
        corg.velocity = 3;
        corg.isDashing = false;
        invulnTimer = 99999;
        if (levelCfg().alone) sfx.toss(); else sfx.squiggly('chat');      // (level 17: he's busy)
        return;
    }
    corg.pit.t += frameTime;
    if (corg.pit.t < 1000) return;
    const g = corg.pit.g;
    corg.pit = null;
    currentHealth--; runHits++;
    updateHealthHUD();
    sfx.hurt();
    G.shake(6);
    if (currentHealth <= 0) { invulnTimer = 0; gameState = 'GAMEOVER'; return; }
    let lx = bridge.gaps.includes(g) ? bridge.landingX(g, corg.w) : 100;
    if (lx == null) { bridge.rescue(g); lx = 100; }   // the hole fills the screen: Squiggly catches them
    corg.x = lx;
    corg.y = 80; corg.velocity = 0;
    invulnTimer = 2000;
}
function showHeroPick(level) {
    clearEntities();
    endBridge();
    if (corg) corg.hide();
    hideMenus();
    hudScore.style.display = 'none'; hudHealth.style.display = 'none'; hudLevelInd.style.display = 'none';
    gameState = 'PICK';
    const grid = $('pick-grid');
    grid.innerHTML = '';
    const all = LEVELS[level].pick === 'all';
    const dogs = [
        ...(all ? [['corgi', 'Super Corg', 'Flies. Hold DOWN over a drone to sploot-bomb what\'s below.']] : []),
        ['bella', 'Barky Bella', 'Flipping double jump. SHIFT to shout things out of the sky.'],
        ['hercules', 'Hercules', 'Tiny and fast. Chupacabra Bite gives hearts back.'],
        ['allie', 'Lady Allie', 'Double jump. SHIFT to ghost through trouble, SHIFT again to BOO! whatever\'s close.'],
    ];
    for (const [h, name, what] of dogs) {
        const b = document.createElement('button');
        b.className = 'ui-box menu-btn pick-card' + ((all && pickedAll ? h === 'corgi' : h === pickedHero) ? ' active' : '');
        b.innerHTML = `<img alt="" src="${heroPortrait(h)}"><span class="pk-name">${name}</span><span class="pk-hp">${'♥'.repeat(heroStats(h).maxHP)}</span><span class="pk-what">${what}</span>`;
        b.setAttribute('aria-label', 'Play as ' + name);
        b.onclick = () => { if (all) { pickedAll = h === 'corgi'; setItem('cc3d_pick_corg', pickedAll ? '1' : '0'); } if (h !== 'corgi') { pickedHero = h; setItem('cc3d_pick', h); } sfx.click(); pickMenu.style.display = 'none'; startGame('NORMAL', null, [], level); };
        grid.appendChild(b);
    }
    const busy = document.createElement('button');
    busy.className = 'ui-box menu-btn pick-card busy';
    busy.innerHTML = `<img alt="" src="${heroPortrait('corgi')}"><span class="pk-name">Super Corg</span><span class="pk-hp">&nbsp;</span><span class="pk-what">Busy rescuing Corgi Lane!</span>`;
    busy.tabIndex = -1;
    if (!all) grid.appendChild(busy);
    $('pick-sub').textContent = 'Level ' + level + ': ' + LEVELS[level].name + (all ? ' · who\'s going?' : ' · who\'s crossing the bridge?');
    pickMenu.style.display = 'flex';
}

// RESTART from the pause menu: the whole level again, or the current drill
function restartLevel() {
    hideMenus();
    if (playMode === 'NORMAL') startGame('NORMAL', null, [], currentLevel);
    else if (playMode === 'DEV') startGame('DEV', currentDevEnemy);
    else if (playMode === 'TUTORIAL' && currentTutType) { tutorialQueue.unshift(currentTutType); tutPhase = 0; gameState = 'PLAY'; startNextTutorial(false); }
}

// ------------------------------------------------------------------ boss (level 6)
const bossHooks = {
    hurt: (knock) => hurtCorg(knock),
    hitStop: (ms) => G.hitStop(ms),
    banner: (text) => showBanner(text),
    spawnBone: () => {
        const minL = window.isPortraitDevice ? 1 : 0;
        bones.push(new Pickup('bone', minL + Math.floor(Math.random() * (3 - minL))));
    },
    onDefeated: () => { if (!levelCompleteTriggered && gameState === 'PLAY') onLevelComplete(); },
};
function spawnBoss() {
    if (boss) boss.remove();
    const [Who, name] = { sphynx: [SphynxBoss, SPHYNX_NAME], sobek: [SobekBoss, SOBEK_NAME] }[levelCfg().boss] || [Boss, BOSS_NAME];
    boss = new Who(bossHooks);
    G.boss = boss;
    $('boss-name').textContent = name;
    bossHud.style.display = 'block';
}
let bannerTimer = null;
function showBanner(text, ms) {
    bannerEl.textContent = text;
    bannerEl.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => bannerEl.classList.remove('show'), ms || 1800);
}

// ------------------------------------------------------------------ cutscenes
let activeCutscene = null, cutsceneIndex = 0, cutsceneNext = null;
let action = null;
const captionEl = $('cine-caption'), letterboxEl = $('letterbox'), staticEl = $('static-overlay'), flashEl = $('flash-overlay'), skipEl = $('skip-hint');

const actionApi = {
    scene: actors, D,       // (and the four dogs: castHeroes)
    get camera() { return camera; },
    stageLandmark: (id, x) => world.stageLandmark(id, x),
    stageBuilt: (g, x, w) => world.stageBuilt(g, x, w),
    setTheme: (th) => world.setTheme(th),
    showCity: (on) => world.showCity(on),
    spawnParticles: (x, y, z, cols, n, sp, chunky) => spawnParticlesWorld(x, y, z, cols, n, sp, chunky),
    setCameraTarget: (p, l) => setCameraTarget(p, l, 2.2),
    resetCamera,
    shake: (a) => G.shake(a),
    caption: (txt) => { captionEl.textContent = txt; captionEl.style.display = txt ? 'flex' : 'none'; },
    letterbox: (on) => { letterboxEl.classList.toggle('on', on); skipEl.style.display = 'none'; }, // the SKIP button replaces the old hint
    staticBurst: (ms) => { staticEl.style.backgroundImage = `url(${noiseTex()})`; staticEl.classList.add('on'); setTimeout(() => staticEl.classList.remove('on'), ms); },
    flashScreen: () => { if (settings.reduceMotion) return; flashEl.classList.remove('on'); void flashEl.offsetWidth; flashEl.classList.add('on'); },
};

function startCodecSequence(script, onComplete, keepMusic) {
    if (!keepMusic) music.stop();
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
    img.src = frame.image === 'FERRET' ? ferretFace() : frame.image === 'MYSTERY' ? mysteryPortrait() : frame.image.startsWith('PORTRAIT:') ? heroPortrait(frame.image.slice(9)) : frame.image;
    $('codec-name').style.color = frame.speaker === 'HERCULES' ? '#D9A35C' : frame.speaker === 'BARKY BELLA' ? '#E86A9A' : frame.speaker === 'LADY ALLIE' ? '#A99AF0' : frame.speaker === 'SQUIGGLY' ? '#C98A4E' : frame.speaker === 'CORGI LANE' ? '#E0587A' : frame.speaker === 'BARK KENT' ? '#6FA3E0' : frame.speaker === 'UNKNOWN CALLER' ? '#7EBE96' : '#679481';
    if (frame.speaker === 'SQUIGGLY') sfx.squiggly(frame.mood || 'chat');
}

// Render a hero's codec portrait from their 3D model (once each). The camera
// is framed for Bella and scaled to the other dogs' height.
const portraitURLs = {};
let ferretURL = null, portraitModel = null;
function ferretFace() { return ferretURL || (ferretURL = ferretPortrait(renderer, 360)); }
function heroPortrait(hero) {
    if (portraitURLs[hero]) return portraitURLs[hero];
    if (hero === 'lane') portraitModel = buildCorgi({ lane: true });
    if (hero === 'kent') portraitModel = buildCorgi({ who: 'kent' });
    if (hero === 'barklee') { const b = buildBarklee(); if (!b) return 'assets/agentBarklee.png'; portraitModel = b; }
    const model = ['barklee', 'lane', 'kent'].includes(hero) ? portraitModel : heroModels[hero] || bellaModel;
    const size = 360;
    const rt = new THREE.WebGLRenderTarget(size, size);
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    const ps = new THREE.Scene();
    ps.background = new THREE.Color(0x0E1A12);
    ps.add(new THREE.AmbientLight(0xffffff, 1.2));
    const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(1, 1, 2); ps.add(dl);
    const heightOf = (mdl) => { const c = cloneModel(mdl); c.scale.setScalar(1); c.rotation.set(0, 0, 0); c.position.set(0, 0, 0); c.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(c); return b.max.y - b.min.y; };
    const k = hero === 'bella' ? 1 : heightOf(model) / heightOf(bellaModel);
    if (model.userData.update) model.userData.update(0.5, 'pose');      // (no state by that name: standing still, eyes front, not partway through looking round)
    const m = cloneModel(model);
    m.visible = true; m.scale.setScalar(1); m.position.set(0, 0, 0); m.rotation.set(0, -0.9, 0);
    if (m.userData.update) m.userData.update(0, 'stand');
    ps.add(m);
    const pc = new THREE.PerspectiveCamera(30, 1, 1, 2000);
    pc.position.set(48 * k, 116 * k * 1.04, 205 * k); pc.lookAt(26 * k, 98 * k * 1.06, 50 * k);
    // a Meshy model has a head bone: put the face in the middle. F: how far in front of the bone
    // and above it to look, and from how far away (shares of the model's height)
    m.updateMatrixWorld(true);
    const F = { corgi: [0.0, 0.14, 1.55], bella: [0.09, 0.05, 1.25], hercules: [0.14, 0.1, 1.5], allie: [0.13, 0.05, 1.35], barklee: [0.04, 0.03, 1.6], lane: [0.05, 0.16, 1.5], kent: [0.1, 0.14, 1.5] }[hero];
    const bone = m.getObjectByName('head'), box = new THREE.Box3().setFromObject(m), sz = box.getSize(new THREE.Vector3());
    const dir = new THREE.Vector3(Math.cos(0.9), 0, Math.sin(0.9));
    if (F && bone && bone.isBone) {
        const aim = bone.getWorldPosition(new THREE.Vector3()).addScaledVector(dir, sz.y * F[0]);
        aim.y += sz.y * F[1];
        pc.position.set(aim.x - 10, aim.y + 12, aim.z + sz.y * F[2]);
        pc.lookAt(aim);
    } else if (hero !== 'bella' && hero !== 'allie') {      // the built ones: the head is at the front end, near the top
        const aim = box.getCenter(new THREE.Vector3()).addScaledVector(dir, sz.x * 0.3);
        aim.y = box.max.y - sz.y * 0.32;
        pc.position.set(aim.x - 10, aim.y + 12, aim.z + sz.y * 2.1);
        pc.lookAt(aim);
    }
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
    const url = c.toDataURL();
    if (model.userData.made !== false) portraitURLs[hero] = url;      // (made: false = the real model may still be on its way)
    return url;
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
        if (trainingMode === 'basic') { trainingMode = null; saveTrainingDone(); withCast(() => playLevel(1)); return; }
        if (trainingMode === 'bella') { trainingMode = null; startGame('NORMAL', null, [], 4); return; }
        if (trainingMode === 'herc') { trainingMode = null; startGame('NORMAL', null, [], 7); return; }
        if (trainingMode === 'allie') { trainingMode = null; startGame('NORMAL', null, [], 9); return; }
        if (trainingMode === 'throw') { trainingMode = null; startGame('NORMAL', null, [], 12); return; }
        initMenu();
        if (!isAllTutorials) { startMenu.style.display = 'none'; tutorialMenu.style.display = 'flex'; }
        return;
    }
    const first = !currentTutType;
    currentTutType = tutorialQueue.shift();
    tutPhase = 0; tutProgress = 0; score = 0;
    const want = tutHeroFor(currentTutType);
    if (galaxy) galaxy.drillClear();
    if (!isInitial || !corg || corg.hero !== want) { corg = new Hero(want); corg.x = 100; }
    if (galaxy) galaxy.placeHero(corg);
    const intro = first && trainingMode === 'basic' ? '<div class="tut-banner">TRAINING: clear all 4 drills to start your first mission</div>'
        : first && trainingMode === 'bella' ? '<div class="tut-banner">BELLA\'S DRILLS: she moves differently! Clear 2 drills to start level 4</div>'
        : first && trainingMode === 'herc' ? '<div class="tut-banner">HERCULES\' DRILLS: small, fast, grumpy. Clear the drill to start level 7</div>'
        : first && trainingMode === 'allie' ? '<div class="tut-banner">LADY ALLIE\'S DRILLS: some things can\'t be dodged. Clear 3 drills to start level 9</div>'
        : first && trainingMode === 'throw' ? '<div class="tut-banner">SUPER CORG\'S NEW MOVE: Corgi Lane is teaching him to grab and throw. Clear 2 drills to start level 12</div>' : '';
    clearEntities();
    updateHealthHUD();
    tutorialProgressHUD.style.display = 'none';
    tutIntro = intro; tutDev = lastDevice(); tutDevPicked = false;
    if (currentTutType === 'sploot' || currentTutType === 'groundbomb' || currentTutType === 'bellashout' || currentTutType === 'hercbite' || currentTutType === 'allieghost' || currentTutType === 'allieboo') tutGoal = 3;
    if (currentTutType === 'allievan') tutGoal = 2;
    if (currentTutType === 'health') { currentHealth = 1; updateHealthHUD(); }
    showTutorialMsg(tutCardHTML());
}
// a drill's card: tabs for each input device, opened on the one the player last used
let tutIntro = '', tutDev = 'keyboard', tutDevPicked = false;
function tutCardHTML() { return tutIntro + tutTabs(tutDev) + `<div class="tut-panel">${tutCard(currentTutType, tutDev)}</div>`; }
function showTutDev(dev) {
    tutDev = dev;
    if (gameState === 'TUTORIAL_TEXT' && tutPhase !== 'congrats' && tutorialMsgBox.querySelector('.tut-tabs')) tutorialMsgBox.innerHTML = tutCardHTML();
}
tutorialMsgBox.addEventListener('click', (e) => {
    const b = e.target.closest('.ctl-tab');
    if (!b) return;
    e.stopPropagation();
    tutDevPicked = true; showTutDev(b.dataset.tab);
});
// switching devices while a card is up shows that device's directions (unless a tab was picked by hand)
deviceListeners.push((d) => { if (!tutDevPicked) showTutDev(d); });
function tutObjective() {
    switch (currentTutType) {
        case 'movement': return 'MAIL: ' + Math.min(score, 4) + '/4';
        case 'sploot': return 'SPLOOT: ' + tutProgress + '/' + tutGoal;
        case 'groundbomb': return 'DUMMY: ' + tutProgress + '/' + tutGoal;
        case 'health': return 'HEARTS: ' + currentHealth + '/' + maxHP();
        case 'bellajump': return 'HIGH MAIL: ' + Math.min(score, 3) + '/3';
        case 'bellashout': return 'SHOUT: ' + tutProgress + '/' + tutGoal;
        case 'hercbite': return 'BITE: ' + tutProgress + '/' + tutGoal;
        case 'allieghost': return 'BEAMS: ' + tutProgress + '/' + tutGoal;
        case 'allieboo': return 'BOO: ' + Math.min(tutProgress, tutGoal) + '/' + tutGoal;
        case 'allievan': return 'VANS: ' + tutProgress + '/' + tutGoal;
        case 'throwball': case 'throwenemy': return galaxy ? galaxy.drillText() : '';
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
    } else if (currentTutType === 'sploot') {
        tutorialProgressHUD.style.display = 'block';
        tutorialProgressHUD.innerText = tutProgress + '/' + tutGoal;
        if (tutPhase === 0) { spawnTutorialDrone(); tutPhase = 1; }
    } else if (currentTutType === 'groundbomb') {
        tutorialProgressHUD.style.display = 'block';
        tutorialProgressHUD.innerText = tutProgress + '/' + tutGoal;
        if (tutPhase === 0) { spawnDummy(); spawnDroneOverDummy(); tutPhase = 1; }
    } else if (currentTutType === 'bellajump') {
        // too high for one jump, easy with two
        if (tutPhase === 0) { [450, 850, 1250].forEach(x => icons.push(new Pickup('mail', 1, true, x, 290))); tutPhase = 1; }
    } else if (currentTutType === 'bellashout') {
        tutorialProgressHUD.style.display = 'block';
        tutorialProgressHUD.innerText = tutProgress + '/' + tutGoal;
        if (tutPhase === 0) { spawnShoutTarget(); tutPhase = 1; }
    } else if (currentTutType === 'allieghost' || currentTutType === 'allievan') {
        if (tutPhase === 0) { spawnAllieHazard(); tutPhase = 1; }
    } else if (currentTutType === 'hercbite' || currentTutType === 'allieboo') {
        tutorialProgressHUD.style.display = 'block';
        tutorialProgressHUD.innerText = tutProgress + '/' + tutGoal;
        if (tutPhase === 0) { spawnBiteTarget(); tutPhase = 1; }
    } else if (currentTutType === 'health') {
        // one bone per missing heart (more turn up later if any are missed)
        if (tutPhase === 0) { for (let i = currentHealth; i < maxHP(); i++) spawnHealthBone(i); tutPhase = 1; }
    } else if (currentTutType === 'throwball' || currentTutType === 'throwenemy') {
        if (tutPhase === 0 && galaxy) { galaxy.drillStart(currentTutType); tutPhase = 1; }
    }
}
function spawnHealthBone(i = 0) {
    const minL = window.isPortraitDevice ? 1 : 0;
    bones.push(new Pickup('bone', minL, true, 400 + (i % 3) * 250 + Math.random() * 200, 200 + Math.random() * 400));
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
// Allie's drills: a Sorting Beam (or an Express Van) she has to ghost through
function spawnAllieHazard() { obstacles.push(currentTutType === 'allievan' ? new ExpressVan() : new SortingBeam()); }
// Hercules' bite drill (and Allie's BOO!): a carrier, then a lizard, then a low drone
function spawnBiteTarget() {
    const k = tutProgress % 3;
    if (k === 0) { const o = new Obstacle('mailman', 3, false, false, 'walker' + Math.floor(Math.random() * 5), true); o.x = SCREEN_WIDTH - 360; obstacles.push(o); }
    else if (k === 1) { const lz = new Lizard(false, SCREEN_WIDTH - 340); lz.entered = true; obstacles.push(lz); }
    else { const o = new Obstacle('drone', 2, false, false, 'drone1b', true); o.x = SCREEN_WIDTH * 0.6; obstacles.push(o); }
}
function spawnTutorialDrone() {
    // never the top row - you need room above a drone to land on it
    const laneOptions = [1, 2];
    const lane = laneOptions[Math.floor(Math.random() * laneOptions.length)];
    const basic = ['1a', '1b', '1c', '1d', '1e'];
    const type = 'drone' + (Math.random() < 0.3 ? '3' : basic[Math.floor(Math.random() * basic.length)]);
    obstacles.push(new Obstacle('drone', lane, false, false, type, true));
}

// ground-bomb drill: a tennis-ball dummy holding still in the middle of the street
let lastDummyX = 0;
function spawnDummy() {
    // a new spot each time, well away from the last one
    let x;
    do x = SCREEN_WIDTH * (0.3 + Math.random() * 0.5); while (Math.abs(x - lastDummyX) < SCREEN_WIDTH * 0.15);
    lastDummyX = x;
    obstacles.push(new TennisDummy(x, () => {
        if (playMode !== 'TUTORIAL' || currentTutType !== 'groundbomb') return;
        tutProgress++; tutorialProgressHUD.innerText = tutProgress + '/' + tutGoal;
    }));
}

// ...with a drone hovering right above it, ready to be splooted straight down
function spawnDroneOverDummy() {
    spawnTutorialDrone();
    const d = obstacles.find(o => o.type === 'dummy' && !o.markedForDeletion), dr = obstacles[obstacles.length - 1];
    if (d && dr && dr.type === 'drone') dr.x = d.x + d.w / 2 - dr.w / 2;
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
    if (solo === 'bridge' || solo === 'desert' || solo === 'cave' || solo === 'hell') {
        // the river-bridge / desert biome assets in motion (not playable levels yet)
        const dog = buildCorgi();
        dog.scale.setScalar(corg.model ? corg.model.scale.x : 0.85);
        viewer.custom = solo === 'bridge' ? buildBridgePreview(dog, renderer) : solo === 'cave' ? buildCavePreview(dog, scene) : solo === 'hell' ? buildHellPreview(dog, scene) : buildDesertPreview(dog, scene);
        viewer.group.add(viewer.custom.group);
        world.root.visible = false;
        viewerHud.style.display = 'block';
        viewerHud.querySelectorAll('.viewer-help').forEach(h => { h.style.display = 'none'; });
        // the bridge mission frames the play a little lower, to show more of the deck and the gaps
        const cy = solo === 'bridge' ? -70 : 0;
        setCameraTarget(new THREE.Vector3(0, cy, D), new THREE.Vector3(0, cy, 0));
        camera.position.copy(cam.pos);
        return;
    }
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
            herc: [() => buildHercules(), () => buildHercules(), () => buildHercules()],
            allie: [() => buildAllie(), () => buildAllie(), () => buildAllie()],
            antiques: [() => LANDMARKS.find(L => L.id === 'antiques').build()],
            newdrones: ['f', 'g', 'h', 'i', 'j'].map(v => () => buildDrone(v)),
            fliers: FLIERS.map(v => () => buildDrone(v)),
            truck: [() => buildMailTruck(false)],
            ferret: [() => buildFerret(), () => buildFerret(), () => buildFerret()],
            lane: [() => buildCorgi({ lane: true }), () => buildCorgi()],
            newsroom: [() => buildCorgi({ who: 'chief' }), () => buildCorgi({ lane: true }), () => buildCorgi({ who: 'kent' }), () => buildCorgi({ who: 'timmy' })],
            chopper: [() => buildNewsChopper()],
            egypt: WALKERS.map((_, i) => () => buildWalker(i, i, 'egypt')),
            sphinx: [() => buildSphinx()],
            cats: [...CAT_KINDS.map(k => () => buildCat(k)), () => buildSphynx()],
            sobek: [() => buildSobek()],
            mummies: [0, 1, 0, 1, 0, 1].map((k, i) => () => { const m = buildWalker(k, k, 'mummy'); if (i > 1) m.userData.act = { clip: i > 3 ? 'fling' : 'cast', rate: 1 }; return m; }),
            snakes: ['snakehole', 'cobra', 'viper', 'asp'].map(id => () => meshy(id)),
            barklee: [() => buildBarklee()],
            disguise: [5, 6, 7, 8].map(i => () => buildWalker(i, i)),
            chariot: [0, 1, 2].map(i => () => buildChariot(i, i)),
            camel: [0, 1, 2].map(i => () => buildCamelRider(i, i + 2)),
            hooded: WALKERS.map((_, i) => () => buildWalker(i, i, 'hooded')),
            crystalboss: [() => buildCrystalBoss(), () => buildCrystalBoss()],
            anunnaki: [() => buildAnunnaki(), () => buildAnunnaki(), () => buildAnunnaki()],
            anunnakiclassic: [() => buildAnunnakiClassic(), () => buildAnunnakiClassic()],
            temple: [() => buildTempleRuin()],
            pyramid: [() => buildPyramid(600, { cap: true, gold: true })],
            giza: [() => buildGiza(0.4)],
            galaxy: [() => buildWeeklyGalaxy()],
            cruise: [() => buildCruiseShip()],
            container: [() => buildContainerShip()],
            plane: [() => buildBannerPlane(params.get('line') || undefined)],
        };
        const lm = [...LANDMARKS, ...MESHY_FRONT, ...MESHY_MID].find(L => L.id === solo);
        const list = sets[solo] || (lm ? [() => lm.build()] : sets.corgi);
        const sp = solo === 'lane' ? 420 : solo === 'crystalboss' || solo === 'anunnaki' || solo === 'anunnakiclassic' ? 760 : solo === 'chariot' ? 420 : solo === 'camel' ? 340 : solo === 'drones' || solo === 'newdrones' || solo === 'fliers' ? 230 : solo === 'corgi' || solo === 'bella' || solo === 'herc' || solo === 'allie' ? 420 : 300;
        list.forEach((make, i) => {
            const m = make();
            const holder = new THREE.Group();
            holder.add(m);
            const isDrone = solo === 'drones' || solo === 'newdrones' || solo === 'fliers';
            holder.position.set((i - (list.length - 1) / 2) * sp, isDrone ? 150 : (solo === 'bld' || solo === 'bg' || lm || solo === 'sphinx' || solo === 'temple' || solo === 'pyramid' || solo === 'giza' || solo === 'galaxy' || solo === 'cruise' || solo === 'container' || solo === 'crystalboss' || solo === 'anunnaki' || solo === 'anunnakiclassic') ? -330 : -150, 0);
            if (solo === 'corgi' || solo === 'lane' || solo === 'newsroom') m.scale.setScalar(2.2);
            if (solo === 'pickups') m.scale.setScalar(3);
            viewer.group.add(holder);
            if (solo === 'bella') m.scale.setScalar(2);
            if (solo === 'herc') m.scale.setScalar(2.4);
            if (solo === 'allie') m.scale.setScalar(2);
            viewer.items.push({ m, holder, kind: (solo === 'corgi' || solo === 'bella' || solo === 'herc' || solo === 'allie') ? 'corgi' : 'other', pose: solo === 'corgi' ? ['walk', 'jump', 'dive'][i] : solo === 'bella' ? ['walk', 'jump', 'shout'][i] : solo === 'allie' ? (params.get('pose') || 'stand,walk,ghost').split(',')[i] : solo === 'herc' ? (params.get('pose') || 'stand,glide,bite').split(',')[i] : solo === 'ferret' ? ['idle', 'run', 'stretch'][i] : solo === 'crystalboss' ? ['idle', 'attack'][i] : solo === 'anunnaki' ? (params.get('pose') || 'idle,attack,roar').split(',')[i] : solo === 'anunnakiclassic' ? ['idle', 'cast'][i] : null });
            if (solo === 'ferret') { m.scale.setScalar(2.4); m.userData.span = 260; }
            if (solo === 'hooded') m.rotation.y = Math.PI + 0.45;
            if (solo === 'plane') { m.rotation.set(0.18, -0.5, 0.05); m.position.x = 250; }   // three-quarter view so the wings show   // turned toward the camera like in game, so you can see into the hood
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
    if (viewer.custom) viewer.custom.dispose();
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
    if (viewer.custom) { viewer.custom.update(dtSec); return; }
    const pose = CORG_POSES[Math.floor(viewer.t / 2) % CORG_POSES.length];
    $('viewer-pose').textContent = 'Corgi pose: ' + pose.toUpperCase();
    for (const it of viewer.items) {
        it.holder.rotation.y = viewer.yaw + (params.has('yaw') ? parseFloat(params.get('yaw')) : (it.kind === 'corgi' ? -0.3 : 0.5));
        if (it.m.userData.update) it.m.userData.update(dtSec, it.kind === 'corgi' ? (it.pose || pose) : (it.pose || undefined));
    }
}

// ------------------------------------------------------------------ UI wiring
function updateBellaTutButtons() {
    const bella = account.isDev || account.maxLevelBeaten >= 3;
    const herc = account.isDev || account.maxLevelBeaten >= 6;
    const allie = account.isDev || account.maxLevelBeaten >= 8;
    document.querySelectorAll('.tut-allie').forEach(b => { b.style.display = allie ? '' : 'none'; });
    const al = document.querySelector('.tut-allie-lock'); if (al) al.style.display = allie ? 'none' : 'block';
    document.querySelectorAll('.tut-bella').forEach(b => { b.style.display = bella ? '' : 'none'; });
    document.querySelectorAll('.tut-herc').forEach(b => { b.style.display = herc ? '' : 'none'; });
    document.querySelector('.tut-bella-lock').style.display = bella ? 'none' : 'block';
    document.querySelector('.tut-herc-lock').style.display = herc ? 'none' : 'block';
}
// PLAY carries on from the first level you haven't beaten
function nextLevelToPlay() { return Math.max(1, Math.min(TOTAL_LEVELS, (account.maxLevelBeaten || 0) + 1)); }
function updatePlayButton() {
    const sub = $('play-sub');
    if (!sub) return;
    if (!account.trainingDone) { sub.textContent = 'Start with training'; return; }
    const n = nextLevelToPlay();
    sub.textContent = (account.maxLevelBeaten >= TOTAL_LEVELS ? 'Replay ' : 'Level ') + n + ': ' + LEVELS[n].name;
}
function playMain() {
    if (!account.trainingDone && !params.has('unlock')) { startTraining(); return; }
    // the map, with the pack standing on the next level to play
    // (once every level is beaten, the pack waits at the last one)
    const done = mapProgress();
    // the first time after level 12, Super Corg flies over from the tower to join the team
    const flyIn = done >= 12 && ((getItem('cc3d_corgflew') !== '1' && !params.has('unlock')) || params.has('corgfly'));
    if (flyIn && !params.has('unlock')) setItem('cc3d_corgflew', '1');
    openMap({ at: Math.max(1, Math.min(TOTAL_LEVELS, done + 1)), flyIn });
}

// ------------------------------------------------------------------ overworld map
// The story map for picking missions (overworld.js). ?map opens it straight away;
// ?unlock=N shows it as if levels 1-N were beaten (the map only, nothing is saved).
// Under it are two more (undermaps.js): the cave, through the cave mouth in the desert, and hell below that.
let overworld = null;
let mapWhere = 'world';         // which map `overworld` is: 'world', 'cave' or 'hell'
const MAPS = { world: Overworld, cave: CaveMap, hell: HellMap };
const mapProgress = () => params.has('unlock') ? (parseInt(params.get('unlock'), 10) || 0) : (account.maxLevelBeaten || 0);
const MAP_DRILL_AFTER = { bella: 3, herc: 6, allie: 8, throw: 11 };
function mapInfo(id) {
    const done = mapProgress(), dev = account.isDev && !params.has('unlock');
    // the ways from map to map: into the cave once every level is beaten, and from there on down to hell
    const way = { cave: ['The Crystal Cave', mapWhere === 'hell' ? 'Back up to the cave' : 'Go into the cave'], hell: ['Hell', 'Down through the skull gate'], desert: ['The Desert', 'Back up to daylight'] }[id];
    if (way) return { open: dev || mapWhere !== 'world' || done >= TOTAL_LEVELS, cleared: false, num: id === 'desert' || mapWhere === 'hell' ? '▲' : '▼', name: way[0], sub: way[1], tag: '', best: '', go: 'ENTER ▶' };
    if (id === 'train') {
        const ok = account.trainingDone || done >= 1 || params.has('unlock');
        return { open: true, cleared: ok, num: '★', name: 'Training', sub: 'Super Corg', tag: 'DRILLS', best: ok ? '✓ Done' : 'Start here!' };
    }
    if (DRILLS[id]) {
        const d = DRILLS[id], open = dev || done >= MAP_DRILL_AFTER[id];
        return { open, cleared: open && done > MAP_DRILL_AFTER[id], num: d.num, name: d.name, sub: d.hero, tag: 'DRILLS', best: 'Practice' };
    }
    const L = LEVELS[id];
    // a stop kept for a level that isn't made yet
    if (!L) return { soon: true, open: dev || mapWhere !== 'world' || done >= TOTAL_LEVELS, cleared: false, num: String(id), name: { 21: 'The Crystal Boss', 27: 'The Final Boss' }[id] || 'Level ' + id, sub: 'Coming soon', tag: '', best: '' };
    const open = dev || (id === 1 ? (account.trainingDone || done >= 1 || params.has('unlock')) : id <= done + 1);
    const best = params.has('unlock') ? null : bestFor(id);
    const bestTxt = best ? (L.survive ? best.hits + (best.hits === 1 ? ' hit' : ' hits') : fmtTime(best.time)) : id <= done ? '✓ Cleared' : 'Not cleared';
    return { open, cleared: id <= done, medal: best ? best.medal : (id <= done ? 'gold' : 'none'), num: String(id), name: L.name,
        sub: HERO_LABEL[L.pick ? 'pick' : (L.hero || 'corgi')], tag: L.boss ? 'BOSS' : L.galaxy ? 'DEFEND' : L.cross ? 'CROSS' : L.survive ? 'SURVIVE' : '',
        best: `<span class="medal-dot ${best ? best.medal : 'none'}"></span>${bestTxt}` };
}
// lets go of the map; openMap builds it again
function dropMap() { if (overworld) { overworld.dispose(); overworld = null; } }
// the map for `where`, begun if there isn't one yet (its work() makes it, a bit at a time)
function needMap(where) {
    // (built before the desert's models came in? then once more, with them)
    if (overworld && (where !== mapWhere || (where === 'world' ? !overworld.fullDesert && desertReady() : !overworld.madeWithModels && underReady()))) dropMap();
    mapWhere = where;
    if (!overworld) overworld = new MAPS[where](mapHooks);
    return overworld;
}
// While somebody is on the title screen, the map is got ready behind it, so PLAY opens it at once.
// (New players start with the training, so not for them.)
let mapAhead = false;           // everything it's made of has loaded (boot)
function mapGetReady() {
    if (!mapAhead || document.hidden || !(account.trainingDone || params.has('unlock'))) return;
    const map = needMap('world');
    if (!map.ready) map.work(8, renderer);
    else if (!map.warmed) map.warmUp(renderer);
}
// PLAY was quicker than that, or it's back from a level: the loading screen, till the map is made
let mapWait = null;             // { opts, done, frames }
function mapWaiting(render) {
    // (the first two frames only put the loading screen up)
    if (render && mapWait.frames++ < 2) return;
    const map = overworld;
    map.work(render ? 40 : Infinity, render ? renderer : null);
    setLoad(Math.min(96, 100 * map.steps / MAP_STEPS));
    if (!map.ready) return;
    const { opts, done } = mapWait;
    mapWait = null;
    map.enter(opts);
    if (render) map.render(renderer);       // (the first picture is the slow one: behind the loading screen too)
    $('loading').style.display = 'none';
    done();
}
const MAP_STEPS = 540;          // about how many bits a map is made in, for the bar
function mapLeave() { if (overworld) overworld.leave(); mapHud.style.display = 'none'; }
// from one map to another, through a fade to black (the new one is built behind it)
let mapTravelling = false;
async function travelMap(to) {
    if (mapTravelling) return;
    mapTravelling = true;
    const from = mapWhere, fade = $('map-fade'), wait = (ms) => new Promise(done => setTimeout(done, ms));
    mapLeave();
    sfx.click();
    fade.className = 'show ' + to;
    // (its models are fetched the first time; if that takes too long, it's built without them)
    await Promise.all([wait(500), to === 'world' ? null : Promise.race([loadMeshyUnder(), wait(8000)])]);
    if (gameState === 'MAP') await openMap({ where: to, at: from === 'world' ? 'desert' : from, behindFade: true });
    mapTravelling = false;
    fade.className = to;
}
const mapHooks = {
    info: mapInfo,
    unlocks: () => {
        const done = mapProgress();
        return { progress: done, bella: done >= 3, herc: done >= 6, allie: done >= 8, ferret: done >= 10, bridgeFixed: done >= 11,
            chopper: getItem('cc3d_chopper') === '1' || done >= 12 };
    },
    play: (id) => {
        if (id === 'desert') return travelMap('world');
        if (MAPS[id]) return travelMap(id);
        mapLeave();
        sfx.click();
        if (id === 'train') startTraining();
        else withCast(() => { if (DRILLS[id]) DRILLS[id].start(); else playLevel(id); });
    },
    back: () => { if (mapWhere !== 'world') return travelMap(mapWhere === 'hell' ? 'cave' : 'world'); mapLeave(); initMenu(); },
    zoom: params.has('mapzoom') ? parseFloat(params.get('mapzoom')) || 1 : 1,   // dev: ?mapzoom=3 to see more of it
};
// resolves once the map is on the screen
function openMap(opts) {
    const where = (opts && opts.where) || 'world';
    trainingMode = null;
    endBridge();
    clearEntities();
    stopAction();
    hideMenus();
    if (corg) corg.hide();
    hudScore.style.display = 'none'; hudHealth.style.display = 'none'; hudLevelInd.style.display = 'none'; tutorialProgressHUD.style.display = 'none';
    bossHud.style.display = 'none';
    gameState = 'MAP';
    music.play(where === 'hell' ? 'limbo' : 'menu');   // the main menu theme, 'Hope Is Somewhere'; Luna's 'Limbo' in hell
    const map = needMap(where);
    mapWait = null;
    if (map.ready) { map.enter(opts || {}); return Promise.resolve(); }
    if (!(opts && opts.behindFade)) {
        setLoad(100 * map.steps / MAP_STEPS);
        $('load-what').textContent = 'LOADING THE MAP';
        $('load-tip').textContent = 'Tip: ' + LOAD_TIPS[Math.floor(Math.random() * LOAD_TIPS.length)];
        $('loading').style.display = '';
    }
    return new Promise(done => { mapWait = { opts: opts || {}, done, frames: 0 }; });
}
function updateDevButtonVisibility() {
    updateBellaTutButtons();
    $('dev-start-btn').style.display = (account.isDev || params.has('dev')) ? '' : 'none'; // dev account only
    $('padtest-btn').style.display = (account.isDev || params.has('dev')) ? '' : 'none';   // the controller test page (padtest.html), dev account only
    // Classic 2D unlocks once every current level is beaten
    const classic = account.isDev || account.maxLevelBeaten >= TOTAL_LEVELS;
    $('classic-btn').style.display = classic ? '' : 'none';
    $('classic-locked-btn').style.display = classic ? 'none' : '';
    $('classic-note').style.display = classic ? 'none' : '';
}
const HERO_LABEL = { corgi: 'Super Corg', bella: 'Barky Bella', hercules: 'Hercules', allie: 'Lady Allie', pick: 'Pick your dog' };
// Level select: one row per chapter, with each new dog's drills between levels (3.5, 6.5, 8.5)
// Level select: a tab per biome; the city tab has a row per chapter, with each new
// dog's drills between levels (3.5, 6.5, 8.5). Biomes without missions yet are greyed out.
const BIOMES = [
    { id: 'city', name: 'CITY', rows: [
        { name: 'SUPER CORG', sub: 'The street', items: ['train', 1, 2, 3] },
        { name: 'BARKY BELLA', sub: 'Sorting district', items: ['bella', 4, 5, 6] },
        { name: 'HERCULES', sub: 'Old town', items: ['herc', 7, 8] },
        { name: 'LADY ALLIE', sub: 'The long night', items: ['allie', 9, 10] },
    ] },
    { id: 'bridge', name: 'BRIDGE', rows: [{ name: 'THE RIVER', sub: 'Pick your dog', items: [11] }, { name: 'THE WEEKLY GALAXY', sub: 'Meanwhile, at the tower', items: ['throw', 12] }] },
    { id: 'desert', name: 'DESERT', rows: [{ name: 'THE PYRAMIDS', sub: 'Pick your dog', items: [13, 14] }, { name: 'THE TOMBS', sub: 'Pick your dog', items: [15, 16, 17, 18] }] },
    { id: 'cave', name: 'CAVE', rows: [] },
    { id: 'hell', name: 'HELL', rows: [] },
];
let levelTab = null;
const DRILLS = {
    bella: { num: '3.5', name: "Bella's Drills", hero: 'Barky Bella', after: 3, start: () => startBellaTraining() },
    herc: { num: '6.5', name: "Hercules' Drills", hero: 'Hercules', after: 6, start: () => startHercTraining() },
    allie: { num: '8.5', name: "Allie's Drills", hero: 'Lady Allie', after: 8, start: () => startAllieTraining() },
    throw: { num: '11.5', name: "Super Corg's Drills", hero: 'Super Corg', after: 11, start: () => startThrowTraining() },
};
function updateLevelSelectUI() {
    const playable = (b) => b.rows.some(r => r.items.some(i => typeof i !== 'number' || i <= TOTAL_LEVELS));
    // open on the biome of the next level to play
    if (!levelTab) {
        const n = nextLevelToPlay();
        levelTab = (BIOMES.find(b => b.rows.some(r => r.items.includes(n))) || BIOMES[0]).id;
    }
    const tabs = $('level-tabs');
    tabs.innerHTML = '';
    for (const b of BIOMES) {
        const t = document.createElement('button');
        const ok = playable(b);
        t.className = 'ui-box menu-btn lc-tab' + (b.id === levelTab ? ' active' : '') + (ok ? '' : ' soon');
        t.innerHTML = b.name + (ok ? '' : '<small>coming soon</small>');
        t.setAttribute('role', 'tab');
        if (ok) t.onclick = () => { levelTab = b.id; updateLevelSelectUI(); };
        else t.tabIndex = -1;
        tabs.appendChild(t);
    }
    const grid = $('level-grid');
    grid.innerHTML = '';
    const biome = BIOMES.find(b => b.id === levelTab) || BIOMES[0];
    for (const ch of biome.rows) {
        if (ch.items.some(i => typeof i === 'number' && i > TOTAL_LEVELS)) continue;
        const row = document.createElement('div');
        row.className = 'lc-row';
        row.innerHTML = `<div class="lc-chapter"><span>${ch.name}</span><small>${ch.sub}</small></div>`;
        const cards = document.createElement('div');
        cards.className = 'lc-cards';
        row.appendChild(cards);
        grid.appendChild(row);
        const card = (cls, html, fn, label) => {
            const btn = document.createElement('button');
            btn.className = 'ui-box menu-btn level-card ' + cls;
            btn.innerHTML = html;
            if (fn) btn.onclick = fn;
            if (label) btn.setAttribute('aria-label', label);
            cards.appendChild(btn);
            return btn;
        };
        for (const it of ch.items) {
            if (it === 'train') {
                card('train', `<span class="lc-top"><span class="lc-num">★</span><span class="lc-tag">DRILLS</span></span><span class="lc-name">Training</span><span class="lc-hero">Super Corg</span>`
                    + `<span class="lc-best">${account.trainingDone ? '✓ Done' : 'Start here!'}</span>`, startTraining, 'Training');
                continue;
            }
            if (DRILLS[it]) {
                const d = DRILLS[it];
                const open = account.isDev || account.maxLevelBeaten >= d.after;
                card('train ' + (open ? '' : 'locked'), `<span class="lc-top"><span class="lc-num">${d.num}</span><span class="lc-tag">DRILLS</span></span>`
                    + `<span class="lc-name">${open ? d.name : '???'}</span><span class="lc-hero">${open ? d.hero : 'Locked'}</span><span class="lc-best">${open ? 'Practice' : ''}</span>`,
                    open ? d.start : null, d.num + ': ' + d.name + (open ? '' : ' (locked)'));
                continue;
            }
            const i = it, L = LEVELS[i];
            // the dev account always has every level unlocked
            const open = account.isDev || (i === 1 ? account.trainingDone : i <= account.maxLevelBeaten + 1);
            const best = bestFor(i);
            const bestTxt = best ? (L.survive ? best.hits + (best.hits === 1 ? ' hit' : ' hits') : fmtTime(best.time)) : (open ? 'Not cleared' : '');
            const medal = best ? best.medal : 'none';
            const html = `<span class="lc-top"><span class="lc-num">${i}</span>${L.boss ? '<span class="lc-tag">BOSS</span>' : L.galaxy ? '<span class="lc-tag">DEFEND</span>' : L.cross ? '<span class="lc-tag">CROSS</span>' : L.survive ? '<span class="lc-tag">SURVIVE</span>' : ''}</span>`
                + `<span class="lc-name">${open ? L.name : '???'}</span><span class="lc-hero">${open ? HERO_LABEL[L.pick ? 'pick' : (L.hero || 'corgi')] : 'Locked'}</span>`
                + `<span class="lc-best">${open ? `<span class="medal-dot ${medal}" style="margin-left:0"></span>${bestTxt}` : ''}</span>`;
            card((L.boss ? 'boss ' : '') + (open ? '' : 'locked'), html, open ? () => playLevel(i) : null, `Level ${i}: ${L.name}${open ? '' : ' (locked)'}`);
        }
    }
}
// levels where you choose your dog go through the picker first
// The later levels' cast loads in the background (boot): if it isn't in yet, wait for it
// behind the loading screen.
let laterCast = null;
function withCast(go) {
    if (!laterCast) { go(); return; }
    const l = $('loading');
    $('load-what').textContent = 'LOADING THE CITY';
    l.style.display = '';
    laterCast.then(() => { l.style.display = 'none'; go(); });
}
function playLevel(n) {
    // how it all began: once, before the first go at level 1
    if (n === 1 && getItem('cc3d_intro') !== '1') {
        setItem('cc3d_intro', '1');
        clearEntities();
        if (corg) corg.hide();
        hudScore.style.display = 'none'; hudHealth.style.display = 'none'; hudLevelInd.style.display = 'none'; tutorialProgressHUD.style.display = 'none';
        hideMenus();
        music.play('night');
        startCodecSequence(preLevel1Cutscene, () => startGame('NORMAL', null, [], 1), true);
        return;
    }
    if (LEVELS[n] && LEVELS[n].pick && !heroOverride) showHeroPick(n);
    else startGame('NORMAL', null, [], n);
}
onAccountChange((acc) => {
    const loginBtn = $('login-btn');
    const google = acc.user && !acc.user.isAnonymous;
    loginBtn.innerText = google ? 'SIGN OUT' : 'SIGN IN WITH GOOGLE';
    loginBtn.classList.toggle('on', !!google);
    $('account-line').textContent = google ? 'Signed in as ' + (acc.user.displayName || 'you') + ' · progress saves to your account' : 'Playing as a guest · progress saves on this device';
    mergeCloudRecords(acc.cloudRecords);
    updateDevButtonVisibility();
    updateLevelSelectUI();
    updatePlayButton();
});

const addBtnListener = (id, fn, el, fn2) => {
    if (el) { fn = fn2; }
    const btn = el || $(id);
    if (!btn) return;
    btn.addEventListener('click', fn);
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); fn(); }, { passive: false });
};
function startTraining() { trainingMode = 'basic'; startGame('TUTORIAL', null, ['movement', 'sploot', 'groundbomb', 'health']); }
function startBellaTraining() { trainingMode = 'bella'; startGame('TUTORIAL', null, ['bellajump', 'bellashout']); }
function startHercTraining() { trainingMode = 'herc'; startGame('TUTORIAL', null, ['hercbite']); }
function startAllieTraining() { trainingMode = 'allie'; startGame('TUTORIAL', null, ['allieghost', 'allievan', 'allieboo']); }
function startThrowTraining() { trainingMode = 'throw'; startGame('TUTORIAL', null, ['throwball', 'throwenemy']); }
// PLAY: training first if it hasn't been cleared yet
addBtnListener('start-btn', playMain);
addBtnListener('pick-back-btn', initMenu);
addBtnListener('level-back-btn', () => { levelMenu.style.display = 'none'; startMenu.style.display = 'flex'; });
// Sign-in opens a Google popup, and phones only allow popups from a real tap (click),
// not from touchstart, so this button skips the touchstart shortcut the others use.
$('login-btn').addEventListener('click', toggleLogin);
addBtnListener('dev-start-btn', () => { if (!account.isDev && !params.has('dev')) return; hideMenus(); devMenu.style.display = 'flex'; previousMenuState = 'SETTINGS'; gameState = 'MENU'; });
addBtnListener('dev-back-btn', () => {
    devMenu.style.display = 'none';
    if (previousMenuState === 'PAUSE') pauseMenu.style.display = 'flex';
    else if (previousMenuState === 'SETTINGS') openSettings('MENU');
    else startMenu.style.display = 'flex';
});
// dev page: play any story scene (or the credits), then come back here
const backToDev = () => { initMenu(); startMenu.style.display = 'none'; devMenu.style.display = 'flex'; };
const DEV_CUTS = { pre1: preLevel1Cutscene, pre2: preLevel2Cutscene, post2: postLevel2Cutscene, post3: postLevel3Cutscene, post4: postLevel4Cutscene,
    post5: postLevel5Cutscene, post6: postLevel6Cutscene, post7: postLevel7Cutscene, post8: postLevel8Cutscene, post9: postLevel9Cutscene, post10: postLevel10Cutscene, post11: postLevel11Cutscene, post12: postLevel12Cutscene, post13: postLevel13Cutscene, post14: postLevel14Cutscene, post15: postLevel15Cutscene, post16: postLevel16Cutscene, post17: postLevel17Cutscene, post18: postLevel18Cutscene };
document.querySelectorAll('.dev-cut-btn').forEach(btn => addBtnListener(null, null, btn, () => {
    devMenu.style.display = 'none';
    const which = btn.dataset.cut;
    if (which === 'credits') withCast(() => startCredits(backToDev));
    else startCodecSequence(DEV_CUTS[which], backToDev);
}, btn));
addBtnListener('viewer-btn', openViewer);
addBtnListener('dev-hero-btn', () => {
    const order = [null, 'bella', 'hercules', 'allie'];
    heroOverride = order[(order.indexOf(heroOverride) + 1) % order.length];
    $('dev-hero-btn').innerText = 'HERO: ' + (heroOverride || 'corgi').toUpperCase();
});
addBtnListener('viewer-back-btn', backToDev);
document.querySelectorAll('.dev-enemy-btn').forEach(btn => {
    const fn = () => startGame('DEV', btn.getAttribute('data-enemy'));
    btn.addEventListener('click', fn);
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); fn(); }, { passive: false });
});
addBtnListener('tut-back-btn', () => { tutorialMenu.style.display = 'none'; if (previousMenuState === 'PAUSE') pauseMenu.style.display = 'flex'; else startMenu.style.display = 'flex'; });
document.querySelectorAll('.tut-btn').forEach(btn => {
    const fn = () => {
        const t = btn.getAttribute('data-tut');
        trainingMode = null;
        startGame('TUTORIAL', null, t === 'all' ? ['movement', 'sploot', 'groundbomb', 'health'] : t === 'bellaall' ? ['bellajump', 'bellashout'] : t === 'hercall' ? ['hercbite'] : t === 'allieall' ? ['allieghost', 'allievan', 'allieboo'] : [t]);
    };
    btn.addEventListener('click', fn);
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); fn(); }, { passive: false });
});
addBtnListener('score-btn', () => { startMenu.style.display = 'none'; scoreMenu.style.display = 'flex'; gameState = 'SCORE_MENU'; showBoard(Math.max(1, Math.min(TOTAL_LEVELS, account.maxLevelBeaten || 1))); });
// ------------------------------------------------------------------ leaderboard screen
let boardLevel = 1, boardReq = 0;
function showBoard(level) {
    boardLevel = level;
    const tabs = $('lb-tabs');
    tabs.innerHTML = '';
    for (let i = 1; i <= TOTAL_LEVELS; i++) {
        const b = document.createElement('button');
        b.className = 'ui-box menu-btn' + (i === level ? ' active' : '');
        b.textContent = LEVELS[i].boss ? i + ' ★' : String(i);
        b.title = LEVELS[i].name;
        b.onclick = () => showBoard(i);
        tabs.appendChild(b);
    }
    const body = $('lb-body'), mine = $('lb-mine');
    const L = LEVELS[level];
    const best = bestFor(level);
    mine.textContent = 'Level ' + level + ': ' + L.name + ' · Your best: ' + (best ? (L.survive ? best.hits + ' hits' : fmtTime(best.time) + ' (' + best.hits + ' hits)') + ' · ' + best.medal.toUpperCase() : 'not cleared yet');
    body.innerHTML = '<div class="lb-msg">Loading…</div>';
    const req = ++boardReq;
    fetchLeaderboard(level).then(res => {
        if (req !== boardReq) return;
        if (res.error) {
            body.innerHTML = `<div class="lb-msg">${res.error === 'permission-denied' ? 'Sign in with Google to see the leaderboard.' : 'Couldn\'t reach the leaderboard right now.'}</div>`;
            return;
        }
        if (!res.rows.length) { body.innerHTML = '<div class="lb-msg">No times yet. Be the first!</div>'; return; }
        const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
        body.innerHTML = '<table class="lb-table"><tr><th class="rank">#</th><th>NAME</th><th>' + (L.survive ? 'HITS' : 'TIME') + '</th><th>HITS</th><th>MEDAL</th></tr>'
            + res.rows.map((r, i) => `<tr class="${r.id === res.mine ? 'me' : ''}"><td class="rank">${i + 1}</td><td>${esc(r.name || 'Pup')}</td><td>${L.survive ? esc(r.hits) : fmtTime(r.time)}</td><td>${esc(r.hits)}</td><td><span class="medal-dot ${esc(r.medal)}" style="margin-left:0"></span></td></tr>`).join('')
            + '</table>';
    });
}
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
    (from === 'PAUSE' ? pauseMenu : from === 'SETTINGS' ? settingsMenu : startMenu).style.display = 'none';
    controlsMenu.style.display = 'flex';
    gameState = 'CONTROLS';
    showControlsTab(lastDevice());
}
document.querySelectorAll('.ctl-tab').forEach(b => addBtnListener(null, null, b, () => showControlsTab(b.dataset.tab)));
addBtnListener('controls-set-btn', () => openControls('SETTINGS'));
addBtnListener('controls-back-btn', () => { controlsMenu.style.display = 'none'; if (previousMenuState === 'SETTINGS') { settingsMenu.style.display = 'flex'; gameState = 'SETTINGS'; } else if (previousMenuState === 'PAUSE') { pauseMenu.style.display = 'flex'; gameState = 'PAUSE'; } else { startMenu.style.display = 'flex'; gameState = 'MENU'; } });
addBtnListener('resume-btn', () => { pauseMenu.style.display = 'none'; gameState = 'PLAY'; lastTime = performance.now(); });
addBtnListener('restart-btn', restartLevel);
// ------------------------------------------------------------------ settings screen
let settingsFrom = 'MENU';
function openSettings(from) {
    settingsFrom = from;
    (from === 'PAUSE' ? pauseMenu : startMenu).style.display = 'none';
    settingsMenu.style.display = 'flex';
    gameState = 'SETTINGS';
    syncSettingsUI();
}
function syncSettingsUI() {
    $('set-music').value = Math.round(settings.musicVol * 100); $('set-music-val').textContent = music.muted ? 'MUTED' : Math.round(settings.musicVol * 100) + '%';
    $('set-sfx').value = Math.round(settings.sfxVol * 100); $('set-sfx-val').textContent = Math.round(settings.sfxVol * 100) + '%';
    const seg = (id, v) => $(id).querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('on', b.dataset.v === String(v)));
    seg('set-shake', settings.shake); seg('set-hitpause', settings.hitPause ? 1 : 0); seg('set-motion', settings.reduceMotion ? 1 : 0);
    document.querySelector('.fs-row').classList.toggle('hidden', !fsSupported);
    // credits, Classic 2D and dev mode only from the title screen, not mid-level
    document.querySelector('.extras-row').classList.toggle('hidden', settingsFrom === 'PAUSE');
    updateDevButtonVisibility();
}
// moving the music slider also undoes a mute (M / the controller's select button),
// which phones have no other way to clear
$('set-music').addEventListener('input', (e) => { if (music.muted && e.target.value > 0) music.toggleMute(); setSetting('musicVol', e.target.value / 100); });
$('set-sfx').addEventListener('input', (e) => setSetting('sfxVol', e.target.value / 100));
$('set-sfx').addEventListener('change', () => sfx.collect());
const segHandler = (id, fn) => $(id).querySelectorAll('.seg-btn').forEach(b => addBtnListener(null, null, b, () => { fn(b.dataset.v); sfx.click(); }));
segHandler('set-shake', (v) => setSetting('shake', v));
segHandler('set-hitpause', (v) => setSetting('hitPause', v === '1'));
segHandler('set-motion', (v) => setSetting('reduceMotion', v === '1'));
onSettingsChange((st) => {
    music.setVolume(st.musicVol);
    setSfxVolume(st.sfxVol);
    uiRoot.classList.toggle('reduce-motion', st.reduceMotion);
    if (settingsMenu.style.display === 'flex') syncSettingsUI();
});
addBtnListener('settings-btn', () => openSettings('MENU'));
addBtnListener('settings-pause-btn', () => openSettings('PAUSE'));
addBtnListener('settings-back-btn', () => {
    settingsMenu.style.display = 'none';
    if (settingsFrom === 'PAUSE') { pauseMenu.style.display = 'flex'; gameState = 'PAUSE'; } else { startMenu.style.display = 'flex'; gameState = 'MENU'; }
});
// what to watch for in the desert: only what's in this level
function desertTips(cfg) {
    return [
        cfg.alone && 'Squiggly is busy with the door, so nobody\'s coming to bridge the holes. Take a run at them and double jump.',
        cfg.holes && !cfg.alone && 'Run and double jump over the holes, or press E (or LB / L1, or tap his picture) and Squiggly will stretch across the next one.',
        cfg.holes && 'Fall in and you lose a heart. Watch for eyes in the dark: that hole has a snake in it.',
        cfg.snakes && 'The red viper springs at you, the fat asp loops from one side to the other, and the cobra rears up in the middle. Cross when it ducks.',
        cfg.mummies && 'A mummy spins round before he shoots out his bandages. He\'ll fling anybody he catches at you, and if nobody\'s near he\'ll go for you.',
        cfg.watch && 'Stay out of the lantern light!',
        cfg.chariots && 'Chariots are fast and long. Jump early, or ride a bird over them.',
        cfg.javelins && 'A chariot that slows down is about to throw. When he leans back with the javelin, get moving!',
        cfg.cats && 'Cats hunt from up on the birds and scarabs. When one crouches and wiggles, it\'s about to pounce. Bring its ride down and it loses its perch.',
        cfg.ramps && 'You can stand on the stone ramps, but the chariots jump off them.',
        'Grab bones to heal.',
    ].filter(Boolean);
}
addBtnListener('objective-btn', () => {
    pauseMenu.style.display = 'none'; objectiveMenu.style.display = 'flex';
    const cfg = levelCfg();
    $('objective-text').innerText = playMode !== 'NORMAL' ? 'PRACTICE: ' + (tutObjective() || 'have fun')
        : cfg.boss === 'sphynx' ? 'STOMP CLEOCATRA, THE GREAT SPHYNX'
        : cfg.boss === 'sobek' ? 'BEAT SOBEK SNAPS, GOD OF THE RIVER'
        : cfg.boss ? 'TAKE DOWN THE POSTMASTER GENERAL\'S MOTHERSHIP'
        : cfg.galaxy ? 'KEEP THE LIZARDS OFF CORGI LANE\'S ROOF'
        : cfg.cross ? (cfg.bridge ? 'CROSS THE BRIDGE' : 'GET TO THE END OF THE SNAKES\' ROAD')
        : cfg.alone ? 'HOLD THE ROAD FOR ' + cfg.survive + ' SECONDS WHILE SQUIGGLY OPENS THE TOMB'
        : cfg.survive ? 'SURVIVE THE LIZARD ATTACK FOR ' + cfg.survive + ' SECONDS'
        : 'COLLECT ' + (levelGoals[currentLevel] || 999) + ' PIECES OF MAIL';
    const tips = playMode !== 'NORMAL' ? [] : cfg.galaxy ? ['NEW MOVE: hold SHIFT near a climber, a drone or a tennis ball to grab it. He hovers while you aim with the arrows; let go to throw.', 'Thrown tennis balls can be grabbed again before they fall away.', 'Anything you throw knocks enemies off the tower. Tennis balls ricochet into the next enemy: go for DOUBLES and TRIPLES!', 'Lane tosses tennis balls up to her left and right. Catch them before they fall off the tower!', 'Lizards climb three lanes. They see straight throws coming and hop to another lane, but ricochets catch them off guard.', 'A lizard that hops out past the wings falls... unless it lands on a drone, or grabs one.', 'Touching a lizard still hurts. Sploot drones to drop them down the wall.', 'Anything that reaches Corgi Lane costs her a heart before she butt-bumps it off. She only has 3!', 'Fly down the tower (all the way to the street, if you like) to catch climbers early, but watch for the alert: it means Lane needs you.', 'The Weekly Galaxy News chopper is covering the fight. Give Chief Furry White a front page!', 'Bones turn up every 20 seconds, high on the left and right of the tower.', 'Reaching KING KOMODZILLA is a checkpoint, and it refills your hearts.', 'Once Lane is safe, KING KOMODZILLA throws lizards at you. Grab one out of the air and throw it back!', 'Land on her roof, or hold DOWN to drop through it.', 'KING KOMODZILLA is too big to grab, and he dodges anything he sees coming. Get him with ricochets!', 'KING KOMODZILLA rides drones up the tower. They wear out under him... knock his drone out first!'] : cfg.bridge ? ['Keep going until you reach the far side.', 'The holes are too wide to jump, even with a double jump. Hop on a drone in the middle, or...', 'On a drone in a hole, ride it until you can see the far side, then jump for it.', 'Press E (or LB / L1, or tap his picture) and Squiggly stretches across the next hole.', 'Squiggly needs a 45-second nap between holes.', 'Fall in and you lose a heart. Lizards can fall in too, and bikes jump them.', 'Grab bones to heal.']
        : cfg.boss === 'sphynx' ? ['Jump at her too soon and she rears up and swats you. Make her dizzy first, then land on her head or back.', 'Sploot a bird or a scarab down on top of her to bonk her.', 'Hairballs go right back at her: land on one, dash into it, shout at it, or BOO! it.', 'One bonk makes her dizzy at first. Later on it takes two.', 'A red ring shows where she\'ll pounce. Move, then jump the shockwave.', 'When she turns her back, her tail is about to sweep the ground: jump!', 'Hercules can bite her while she\'s dizzy, too.']
        : cfg.boss === 'sobek' ? ['His hide is too tough to hurt while he\'s up and about. Wait for his mistake.', 'A red ring shows where he\'ll dive. Get out of it at the last moment and he\'ll be STUCK, head down in the road: stomp him twice before he gets loose.', 'When the sand boils under you, move! He comes straight up, jaws first.', 'Sploot a bird or a scarab down on top of him to hurt him any time.', 'He pounds the road to call the river: jump the wave. Wading is slow, so hop along.', 'When he swims across, jump over his jaws and ride on his back.', 'When he breathes in, run the other way. Or knock a bird into his mouth and see what happens.', 'Hercules can bite him while he\'s stuck.']
        : cfg.desert ? desertTips(cfg)
        : cfg.boss ? ['The saucer flies too high to reach from the street. Jump onto a passing drone first.', 'Then jump off the drone and land on the saucer\'s roof to stomp it.', 'When it slams into the street, jump before it lands, then hop on it while it\'s dizzy.', 'Shout to knock its packages out of the air.']
        : cfg.hero === 'allie' ? ['Press SHIFT to ghost: nothing can touch you for a moment, then it needs a breather.', 'She comes back with a BOO! that knocks out everything close by. Press SHIFT again to do it early.', 'Sorting Beams and Express Vans can\'t be dodged. Ghost through them.', 'Jump twice for a double jump.']
        : cfg.hero === 'hercules' ? ['Jump twice for a double jump.', 'Chupacabra Bite carriers, lizards and low drones.', 'Every bite kill gives you a heart back.', 'Stay out of the lantern light!']
        : cfg.hero === 'bella' ? ['Jump twice for a flipping double jump.', 'Shout to knock things out, left or right.'] : cfg.survive ? ['Sploot drones onto the lizards below.', 'Grab bones to heal.'] : ['Sploot drones or ride them down to clear the way.', 'Grab bones to heal.'];
    $('objective-tips').innerHTML = tips.length ? '<ul>' + tips.map(t => '<li>' + t + '</li>').join('') + '</ul>' : '';
    gameState = 'OBJECTIVE';
});
addBtnListener('objective-back-btn', () => { objectiveMenu.style.display = 'none'; pauseMenu.style.display = 'flex'; gameState = 'PAUSE'; });
addBtnListener('quit-btn', initMenu);
addBtnListener('main-menu-btn', initMenu);
addBtnListener('quick-restart-btn', quickRestart);
addBtnListener('crash-menu-btn', () => { $('crash-box').style.display = 'none'; crashed = false; try { initMenu(); } catch (e) { location.reload(); } lastTime = performance.now(); requestAnimationFrame(loop); });
// results screen
addBtnListener('res-continue-btn', () => { resultsMenu.style.display = 'none'; afterResults(); });
addBtnListener('res-retry-btn', () => { resultsMenu.style.display = 'none'; startGame('NORMAL', null, [], currentLevel); });
addBtnListener('crash-list-btn', async () => {
    const el = $('crash-list');
    el.style.display = 'block';
    el.textContent = 'Loading crash reports…';
    const res = await fetchCrashes(25);
    if (res.error) { el.textContent = 'Could not load crash reports: ' + res.error; return; }
    const rows = res.rows;
    el.textContent = rows.length ? rows.map(r => `${r.when || ''}  [${r.build}] L${r.level} ${r.hero} ${r.state}${r.embedded ? ' (embedded)' : ''}\n  ${r.msg}\n  ${(r.stack || '').split('\n').slice(0, 3).join('\n  ')}\n  ${r.ua || ''}`).join('\n\n') : 'No crash reports. Nice!';
});

// ------------------------------------------------------------------ input
function getGameTouch(t) {
    if (window.innerHeight > window.innerWidth) return { x: t.clientY, y: window.innerWidth - t.clientX };
    return { x: t.clientX, y: t.clientY };
}
let leftTouch = { active: false }, rightTouch = { active: false }, lastTouchAt = -1e9;
const TAP_THRESHOLD = 30, TIME_THRESHOLD = 300;
window.addEventListener('touchstart', (e) => {
    noteDevice('touch');
    lastTouchAt = performance.now();
    if (e.target.closest('.menu-btn') || e.target.closest('#codec-menu') || e.target.closest('.ctl-tab')) return;
    sfx.unlock();
    if (gameState === 'TUTORIAL_TEXT' || gameState === 'CUTSCENE') { e.preventDefault(); return; } // only the NEXT button advances
    const gameW = window.innerHeight > window.innerWidth ? window.innerHeight : window.innerWidth;
    Array.from(e.changedTouches).forEach(t => {
        const pos = getGameTouch(t);
        if (pos.x < gameW / 2) leftTouch = { active: true, id: t.identifier, startX: pos.x, startY: pos.y, currentX: pos.x, currentY: pos.y };
        else { rightTouch = { active: true, id: t.identifier, startX: pos.x, startY: pos.y, currentY: pos.y, startTime: performance.now(), moved: false }; keys.jump = true; }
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
            keys.jump = false;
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

function updateMusicBtn() { /* the MUSIC button moved into SETTINGS (volume sliders); M still mutes */ }
// Fullscreen buttons use plain click: browsers only allow fullscreen from a
// click/touchend, and addBtnListener fires on touchstart.
function updateFsBtns() {
    for (const id of ['fs-btn']) {
        const b = $(id); if (!b) continue;
        b.classList.toggle('hidden', !fsSupported);
        b.innerText = isFullscreen() ? 'EXIT FULLSCREEN' : 'FULLSCREEN';
    }
}
for (const id of ['fs-btn']) {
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
    else if (gameState === 'CREDITS') endCredits();
    else if (gameState === 'CONTROLS') $('controls-back-btn').click();
    else if (gameState === 'OBJECTIVE') $('objective-back-btn').click();
    else if (gameState === 'SETTINGS') $('settings-back-btn').click();
    else if (gameState === 'RESULTS') $('res-continue-btn').click();
    else if (gameState === 'SCORE_MENU') $('back-btn').click();
    else if (devMenu.style.display === 'flex') $('dev-back-btn').click();
    else if (tutorialMenu.style.display === 'flex') $('tut-back-btn').click();
    else if (levelMenu.style.display === 'flex') $('level-back-btn').click();
    else if (pickMenu.style.display === 'flex') $('pick-back-btn').click();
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
    if (gameState === 'MAP') { if (!e.repeat && overworld && !mapWait) overworld.key(e.code); e.preventDefault(); return; }
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.shift = true;
    if ((e.code === 'KeyE' || e.code === 'Slash') && !e.repeat) callFerret();
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = true;
    if (e.code === 'KeyW' || e.code === 'Space' || e.code === 'ArrowUp') {
        keys.jump = true;
        if (e.repeat) return;
        if (gameState === 'PLAY') corg.flap();
        else if (gameState === 'GAMEOVER' && playMode !== 'TUTORIAL') quickRestart();
        else if (gameState === 'MENU' && startMenu.style.display === 'flex' && e.code === 'Space') playMain();
    }
    if (e.code === 'Escape') goBack();
});
window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.shift = false;
    if (e.code === 'KeyW' || e.code === 'Space' || e.code === 'ArrowUp') keys.jump = false;
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = false;
});
window.addEventListener('mousedown', (e) => {
    // phones fire a pretend mouse click after each tap: that isn't a switch to mouse and keyboard
    if (!isPad(lastDevice()) && performance.now() - lastTouchAt > 1500) noteDevice('keyboard');
    if (e.target.closest('.menu-btn') || e.target.closest('#codec-menu')) return;
    sfx.unlock();
    if (gameState === 'VIEWER' && viewer) { viewer.drag = e.clientX; return; }
    if (gameState === 'TUTORIAL_TEXT' || gameState === 'CUTSCENE') return; // use the NEXT button
    keys.jump = true;
    if (gameState === 'PLAY') corg.flap();
    else if (gameState === 'GAMEOVER' && playMode !== 'TUTORIAL') quickRestart();
});
window.addEventListener('mousemove', (e) => { if (viewer && viewer.drag != null) { viewer.yaw += (e.clientX - viewer.drag) * 0.01; viewer.drag = e.clientX; } });
window.addEventListener('mouseup', () => { keys.jump = false; if (viewer) viewer.drag = null; });
// auto-pause when the tab or app goes to the background
function autoPause() { if (gameState === 'PLAY' && !params.has('sim')) { Object.keys(keys).forEach(k => keys[k] = false); goBack(); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
window.addEventListener('blur', autoPause);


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
    return [resultsMenu, controlsMenu, settingsMenu, objectiveMenu, pauseMenu, devMenu, tutorialMenu, pickMenu, levelMenu, scoreMenu, startMenu].find(m => m.style.display === 'flex') || null;
}
function padFocusables(container) {
    return [...container.querySelectorAll('.menu-btn, .ctl-tab, .set-range')].filter(el =>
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
        keys.left = left; keys.right = right; keys.down = down; keys.jump = pressed[0]; keys.up = up;
        keys.aimX = ax; keys.aimY = ay;   // the left stick's exact angle, for aiming a throw (level 12)
        keys.shift = pressed[2] || pressed[5] || pressed[7];
        if (edge(0) && gameState === 'PLAY') corg.flap();
        if (edge(4)) callFerret();
        if (edge(9)) goBack();
        return;
    }
    keys.left = keys.right = keys.down = keys.shift = keys.jump = keys.up = false;
    if (gameState === 'TUTORIAL_TEXT' || gameState === 'CUTSCENE') { if (edge(3)) userAdvance(); return; } // top face button only
    if (gameState === 'PAUSE' && edge(9)) { goBack(); return; }
    if (gameState === 'MAP' && mapWait) return;
    if (gameState === 'MAP' && overworld) {
        // d-pad / stick walks; south plays, east or START goes back
        overworld.padStick = { x: pressed[14] ? -1 : pressed[15] ? 1 : ax, y: pressed[12] ? -1 : pressed[13] ? 1 : ay };
        if (edge(0)) overworld.confirm();
        else if (edge(1) || edge(9)) overworld.hooks.back();
        return;
    }
    if (gameState === 'CREDITS' && (edge(9) || edge(1) || (credits && credits.box.classList.contains('ended') && edge(0)))) { endCredits(); return; }
    // menus: d-pad / stick to move the highlight, south to select, east to go back
    const menu = activeMenuEl();
    if (!menu) return;
    if (gameState === 'CONTROLS' && (edge(4) || edge(5))) {
        const i = DEVICES.indexOf(ctlTab);
        showControlsTab(DEVICES[(i + (edge(5) ? 1 : DEVICES.length - 1)) % DEVICES.length]);
    }
    const dir = up ? 'u' : down ? 'd' : left ? 'l' : right ? 'r' : '';
    padRepeat -= frameTime;
    // a highlighted volume slider: left / right change it
    if (padFocus && padFocus.classList.contains('set-range') && (dir === 'l' || dir === 'r')) {
        if (dir !== padDir || padRepeat <= 0) {
            padRepeat = dir !== padDir ? 300 : 90;
            padFocus.value = Math.max(0, Math.min(100, +padFocus.value + (dir === 'r' ? 5 : -5)));
            padFocus.dispatchEvent(new Event('input'));
        }
        padDir = dir;
        if (edge(1)) goBack();
        return;
    }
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
    if (gameState === 'RESULTS' && frameCount % 30 === 0) { resultsMenu.style.display = 'none'; afterResults(); return; }
    if (gameState === 'PICK' && frameCount % 30 === 0) { const b = document.querySelector('#pick-grid .pick-card:not(.busy)'); if (b) b.click(); return; }
    if (gameState !== 'PLAY' || !corg) return;
    if (params.has('god')) currentHealth = maxHP();
    // test hook: call Squiggly whenever a hole is coming up
    if (params.has('ferret') && bridge && bridge.gaps.some(g => !g.bridged && bridge.p0(g) > corg.x && bridge.p0(g) < corg.x + 500)) bridge.call();
    if (params.has('ontruck')) { // test hook: drop onto the nearest truck and ride it
        const t = obstacles.find(o => o.type === 'truck' && o.x < SCREEN_WIDTH - 300);
        if (t && !corg.onTruck && !corg.dropped) { corg.x = t.x + t.w / 2 + (parseFloat(params.get('ontruck')) || 0); corg.y = 100; corg.velocity = 0; corg.dropped = true; }
        if (!t && frameCount % 60 === 0 && !obstacles.some(o => o.type === 'truck')) { const nt = new Truck(); nt.bikesLeft = 0; obstacles.push(nt); }
        keys.left = keys.right = false;
        return;
    }
    if (params.has('shoot') && frameCount % 25 === 0) { keys.shift = true; setTimeout(() => { keys.shift = false; }, 0); }
    if (params.has('win') && playMode === 'NORMAL' && String(currentLevel) === params.get('win')) {
        if (galaxy) galaxy.debugWin(); else if (levelCfg().survive) surviveLeft = 0; else if (boss) { if (boss.state !== 'intro' && boss.hp > 0) { boss.invuln = 0; if (levelCfg().boss === 'sphynx') boss.state = 'dizzy'; boss.damage(1); } } else score = levelGoals[currentLevel];
    }
    keys.down = false;
    if (frameCount % 38 === 0 && corg.y > 250) corg.flap();
    const m = icons[0];
    keys.right = !!m && m.x > corg.x + 40;
    keys.left = !!m && m.x < corg.x - 40;
}
const dbgEl = params.has('debug') ? Object.assign(document.body.appendChild(document.createElement('div')), { style: 'position:fixed;top:4px;left:4px;z-index:999;background:#000a;color:#0f0;font:14px monospace;padding:4px' }) : null;
let heights = [];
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
    if (levelCfg().calm && playMode === 'NORMAL') {     // one flier most times, taking the heights in turn, so they come at every one
        if (!heights.length) heights = allLanes.filter(l => l < 3).sort(() => Math.random() - 0.5);
        const at = Math.random() < 0.8 ? heights.pop() : -1;
        lastOpenLanes = allLanes.filter(l => l < 3 && l !== at);
        avail = [3, at].filter(l => l >= 0);
    }
    const canSpawnBike = score >= 8 || currentLevel > 1;
    const canSpawnBigDrone = score >= 3 || currentLevel > 1;
    const cfg = playMode === 'NORMAL' ? levelCfg() : {};
    if (cfg.bridge && avail.includes(3)) {   // no trucks or walkers on the broken bridge, but bikes jump the holes
        if (canSpawnBike && Math.random() < 0.3 && !obstacles.some(o => o.waiting && !o.markedForDeletion)) obstacles.push(new Obstacle('bike'));
        avail = avail.filter(l => l !== 3);
    }
    // a calm level (config.js) only takes in as many as there's room for
    const calm = cfg.calm, here = calm ? obstacles.filter(o => !o.markedForDeletion && o.type !== 'javelin' && o.type !== 'parcel').length : 0;
    if (calm) avail = avail.sort(() => Math.random() - 0.5).slice(0, Math.max(0, calm.most - here));
    if (avail.includes(3)) {
        const truckOnScreen = obstacles.some(o => o.type === 'truck' && !o.markedForDeletion);
        if (cfg.trucks && !truckOnScreen && Math.random() < 0.4) obstacles.push(new Truck());
        else if (cfg.ramps && !truckOnScreen && runTime > 6 && Math.random() < 0.2 && !(bridge && bridge.gaps.some(g => bridge.p1(g) > SCREEN_WIDTH - 60 && bridge.p0(g) < SCREEN_WIDTH + 800))) obstacles.push(new StoneRamp());
        else if (canSpawnBike && Math.random() < (cfg.chariots != null ? cfg.chariots : 0.20) && !(cfg.desert && obstacles.some(o => (o.type === 'bike' || o.type === 'truck') && !o.markedForDeletion))) obstacles.push(new Obstacle('bike'));   // one chariot at a time
        else if ((!cfg.lizards || cfg.walkers) && obstacles.filter(o => o.type === 'mailman' && !o.isLizard && !o.markedForDeletion).length < (calm ? calm.walkers : 4)) {
            obstacles.push(new Obstacle('mailman')); // max 4 walkers - they share the one bottom lane
        }
        avail = avail.filter(l => l !== 3);
    }
    if (canSpawnBigDrone && !cfg.desert && Math.random() < 0.25) {
        for (let i = minLane; i <= 1; i++) {
            if (avail.includes(i) && avail.includes(i + 1)) {
                obstacles.push(new Obstacle('drone', i, true, canSpawnBike && Math.random() < 0.5));
                avail = avail.filter(l => l !== i && l !== i + 1);
                break;
            }
        }
    }
    avail.forEach(lane => obstacles.push(new Obstacle('drone', lane)));
    if (Math.random() < 0.35 * (calm ? calm.wait : 1)) {      // (fewer waves, but as much mail)
        let targetLane = lastOpenLanes[Math.floor(Math.random() * lastOpenLanes.length)];
        if (corg && (corg.hero === 'bella' || corg.hero === 'allie')) targetLane = Math.random() < 0.5 ? 2 : 1; // within double-jump reach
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
    if (lizardTimer <= 0 && n < (levelCfg().lizardCap || 8)) {
        lizardTimer = 2600 + Math.random() * 1800;
        // come in from whichever side the corgi isn't hugging
        let fromLeft = Math.random() < 0.5;
        if (corg && corg.x < 260) fromLeft = false;
        else if (corg && corg.x > SCREEN_WIDTH - 260 - corg.w) fromLeft = true;
        // now and then a Night Watch lizard with a lantern (never more than one)
        const watch = playMode === 'NORMAL' && !obstacles.some(o => o.watch && !o.markedForDeletion) && Math.random() < (levelCfg().watch != null ? levelCfg().watch : 0.15);
        obstacles.push(new Lizard(fromLeft, undefined, { watch }));
    }
}
// The desert's cats: one at a time, from either side, and only once in a while a second
let catTimer = 0;
function spawnCats(frameTime) {
    catTimer -= frameTime;
    if (catTimer > 0) return;
    const n = obstacles.filter(o => o.isCat && !o.isFalling).length;
    catTimer = 3500 + Math.random() * 3000;
    if (n >= levelCfg().cats || n && Math.random() > 0.02) return;
    obstacles.push(new Cat(corg.x > SCREEN_WIDTH * 0.6 ? true : corg.x < SCREEN_WIDTH * 0.3 ? false : Math.random() < 0.5));
}
// The mummies: in from the right, the first one early on
let mummyTimer = 0, mummyKind = 0;
function spawnMummies(frameTime) {
    mummyTimer -= frameTime;
    if (mummyTimer > 0) return;
    mummyTimer = 1000;
    if (obstacles.filter(o => o.isMummy && !o.markedForDeletion).length >= levelCfg().mummies) return;
    mummyTimer = 4200 + Math.random() * 2600;
    obstacles.push(new Mummy(mummyKind++ % 2));
}
// Allie's levels: a Sorting Beam or an Express Van every so often, one at a time
let hazardTimer = 0, lastHazard = 'van';
function spawnHazards(frameTime) {
    hazardTimer -= frameTime;
    if (hazardTimer > 0 || obstacles.some(o => (o.type === 'beam' || o.type === 'van') && !o.markedForDeletion)) return;
    hazardTimer = 6500 + Math.random() * 4000;
    lastHazard = lastHazard === 'van' ? 'beam' : 'van';
    obstacles.push(lastHazard === 'van' ? new ExpressVan() : new SortingBeam());
}

function cullEntities() {
    icons = icons.filter(m => { if (m.collected || m.x <= -m.w) { m.remove(); return false; } return true; });
    bones = bones.filter(b => { if (b.collected || b.x <= -b.w) { b.remove(); return false; } return true; });
    obstacles = obstacles.filter(o => {
        if (o.markedForDeletion) { o.remove(); return false; }
        if (o.isCat) return true;           // (they see themselves out)
        if (o.movingRight && o.x < SCREEN_WIDTH + 100) return true;
        if (!o.movingRight && o.x > -o.w - 100 - (o.tail || 0)) return true;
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
// Behind the menu everyone drifts by slowly, so newcomers (from index n on) queue up
// behind whoever is in their way instead of piling into them, or stay away if the queue is long.
function makeRoom(n) {
    const late = obstacles.splice(n);
    for (const o of late) {
        const inWay = obstacles.filter(p => p.type === o.type && !p.movingRight && Math.abs(p.y - o.y) < Math.min(p.h, o.h) * 0.8);
        const back = Math.max(o.x, ...inWay.map(p => p.x + p.w * (o.type === 'drone' ? 1.25 : 1.9)));
        if (o.movingRight || back < SCREEN_WIDTH + 700) { if (!o.movingRight) o.x = back; obstacles.push(o); }
        else o.remove();
    }
}
function demoStep(t, frameTime, dtSec) {
    const saved = gameState;
    gameState = 'PLAY';
    sfx.muted = true;
    currentLevel = 1; playMode = 'NORMAL';
    if (corg.x < 0) corg.x = 100;
    demoAI(t);
    corg.update(frameTime);
    invulnTimer = 0;
    if (t - lastSpawn > currentObsFreq * 1.15) { const n = obstacles.length; spawnWave(t); makeRoom(n); }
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

// Level cleared: save, show the results card (medal, time, hits, leaderboard),
// then CONTINUE plays the story bit that leads into the next level.
function onLevelComplete() {
    levelCompleteTriggered = true;
    saveProgress(currentLevel);
    const level = currentLevel;
    const run = recordRun(level, runTime, runHits, corg ? corg.hero : 'corgi');
    const L = levelCfg();
    gameState = 'RESULTS';
    Object.keys(keys).forEach(k => keys[k] = false);
    music.play('levelComplete');
    setTimeout(() => sfx.medal(), 450);
    bossHud.style.display = 'none';
    hudScore.style.display = 'none'; hudHealth.style.display = 'none'; hudLevelInd.style.display = 'none'; tutorialProgressHUD.style.display = 'none';
    hideMenus();
    $('res-title').textContent = L.boss ? 'BOSS DEFEATED!' : L.galaxy ? 'LANE IS SAFE!' : L.cross ? (L.bridge ? 'BRIDGE CROSSED!' : 'END OF THE ROAD!') : L.survive ? 'YOU SURVIVED!' : 'LEVEL CLEAR!';
    $('res-level').textContent = 'Level ' + level + ': ' + L.name;
    const md = $('res-medal');
    md.className = 'medal-big ' + run.medal;
    md.querySelector('span').textContent = run.medal.toUpperCase();
    md.style.animation = 'none'; void md.offsetWidth; md.style.animation = '';
    $('res-time').textContent = fmtTime(run.time);
    $('res-hits').textContent = String(run.hits);
    const prev = run.prevBest;
    $('res-best').textContent = prev ? (L.survive ? prev.hits + ' hits' : fmtTime(prev.time)) : '-';
    $('res-new').classList.toggle('show', !!(run.newBest && prev));
    const lb = $('res-lb');
    if (canSubmit()) {
        lb.textContent = 'Posting to the leaderboard…';
        submitScore(level, run).then(r => {
            lb.textContent = r.ok ? (r.improved ? '🏆 Posted to the level ' + level + ' leaderboard!' : 'Your leaderboard entry is still your better run.') : 'Couldn\'t reach the leaderboard (' + r.reason + ').';
        });
    } else lb.textContent = 'Sign in with Google on the title screen to post your times to the leaderboard.';
    $('res-continue-btn').innerHTML = level >= TOTAL_LEVELS ? 'FINISH ▶' : 'CONTINUE ▶';
    resultsMenu.style.display = 'flex';
    updateLevelSelectUI();
    updatePlayButton();
}
// ------------------------------------------------------------------ end credits
let credits = null;
function startCredits(onDone) {
    clearEntities();
    stopAction();
    hideMenus();
    corg.hide();
    hudScore.style.display = 'none'; hudHealth.style.display = 'none'; hudLevelInd.style.display = 'none';
    tutorialProgressHUD.style.display = 'none'; hudGameover.style.display = 'none';
    gameState = 'CREDITS';
    world.setTheme('dusk');
    music.play('credits');
    resetCamera();
    credits = new Credits(actionApi);
    credits.start(() => { credits = null; (onDone || initMenu)(); }, params.get('credits'));
}
function endCredits() { if (credits) credits.finish(); }
addBtnListener('credits-btn', () => withCast(() => startCredits()));
addBtnListener('credits-skip-btn', () => endCredits());
addBtnListener('credits-menu-btn', () => endCredits());

function afterResults() {
    if (gameState !== 'RESULTS') return;
    const level = currentLevel;
    // then the map, where the pack walks on to the next level (or the next dog's drills)
    const go = (to) => () => openMap({ at: level, walkTo: to });
    const scripts = { 1: [preLevel2Cutscene, go(2)], 2: [postLevel2Cutscene, go(3)], 3: [postLevel3Cutscene, go('bella')],
        4: [postLevel4Cutscene, go(5)], 5: [postLevel5Cutscene, go(6)], 6: [postLevel6Cutscene, go('herc')], 7: [postLevel7Cutscene, go(8)],
        8: [postLevel8Cutscene, go('allie')], 9: [postLevel9Cutscene, go(10)], 10: [postLevel10Cutscene, go(11)],
        11: [postLevel11Cutscene, go('throw')], 12: [postLevel12Cutscene, go(13)], 13: [postLevel13Cutscene, go(14)], 14: [postLevel14Cutscene, go(15)],
        15: [postLevel15Cutscene, go(16)], 16: [postLevel16Cutscene, go(17)], 17: [postLevel17Cutscene, go(18)], 18: [postLevel18Cutscene, () => startCredits()] };
    const [script, next] = scripts[level] || [[], initMenu];
    clearEntities();
    endBridge();
    corg.hide();
    startCodecSequence(script, next, true);   // Luna's "Level complete" carries on into the cutscene
}

function hurtCorg(knock) {
    if (corg && corg.pit) return;      // already on the way down
    if (corg && corg.ghosting) return;   // nothing touches a ghost
    currentHealth--;
    runHits++;
    updateHealthHUD();
    sfx.hurt();
    spawnParticles(corg.x + corg.w / 2, corg.y + corg.h / 2, ['#F7E3A9', '#679481', '#DA6A5C', '#8D4645'], 30);
    G.shake(10);
    G.hitStop(90);
    if (currentHealth <= 0) gameState = 'GAMEOVER';
    else { invulnTimer = 2000; corg.velocity = knock; }
}

function updateCamera(dtSec) {
    // level 12: the view slides down the tower with Super Corg
    if (galaxy && gameState !== 'CUTSCENE') { cam.pos.set(0, -galaxy.camY, D); cam.look.set(0, -galaxy.camY, 0); cam.speed = 6; }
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
        const paused = gameState === 'PAUSE' || gameState === 'CONTROLS' || gameState === 'OBJECTIVE' || gameState === 'TUTORIAL_TEXT' || gameState === 'RESULTS'
            || (gameState === 'SETTINGS' && settingsFrom === 'PAUSE');
        const gamePaused = gameState === 'PAUSE' || gameState === 'OBJECTIVE' || (gameState === 'CONTROLS' && (previousMenuState === 'PAUSE' || (previousMenuState === 'SETTINGS' && settingsFrom === 'PAUSE'))) || (gameState === 'SETTINGS' && settingsFrom === 'PAUSE');
        if (gamePaused && !music.paused) music.pause();
        else if (!gamePaused && music.paused) music.resume();
        updateNextBtn();
        if (bot && gameState === 'TUTORIAL_TEXT' && (frameCount++ % 30 === 0)) dismissTutorialMsg();
        if (gameState === 'MAP' && mapWait) mapWaiting(render);
        if (gameState === 'MAP' && (mapWait || overworld)) {
            if (mapWait) { if (render) requestAnimationFrame(loop); return; }
            overworld.update(dtSec);
            if (render) { overworld.render(renderer); requestAnimationFrame(loop); }
            return;
        }
        if (paused) { if (render) { renderer.render(scene, camera); requestAnimationFrame(loop); } return; }
        // hit-pause: freeze the action for a split second when something big lands
        if (hitStopT > 0 && gameState === 'PLAY') {
            hitStopT -= frameTime;
            updateCamera(dtSec);
            if (render) { renderer.render(scene, camera); requestAnimationFrame(loop); }
            return;
        }
        dt = Math.min(frameTime / 16.67, 2);
        if (gameState === 'PLAY' && playMode === 'NORMAL' && !levelCompleteTriggered) runTime += dtSec;

        if (gameState === 'PLAY' || gameState === 'GAMEOVER') {
            if (playMode === 'NORMAL') {
                hudScore.style.display = 'block';
                const cfg = levelCfg();
                if (galaxy) hudScore.innerText = galaxy.hudText();
                else if (cfg.cross) {
                    hudScore.innerText = cfg.cross + ' ' + Math.min(100, Math.floor(100 * (1 - surviveLeft / (cfg.survive * 1000)))) + '%';
                } else if (cfg.survive) {
                    const sLeft = Math.max(0, Math.ceil(surviveLeft / 1000));
                    hudScore.innerText = 'SURVIVE ' + Math.floor(sLeft / 60) + ':' + String(sLeft % 60).padStart(2, '0');
                } else if (cfg.boss) hudScore.innerText = 'TIME ' + fmtTime(runTime).replace(/\.\d$/, '');
                else hudScore.innerText = 'MAIL: ' + score + '/' + (levelGoals[currentLevel] || '∞');
                hudLevelInd.style.display = 'block';
                hudLevelInd.innerText = 'LVL ' + currentLevel + ' · ' + (cfg.boss ? 'BOSS' : cfg.name.toUpperCase());
                if (boss) $('boss-fill').style.width = (100 * boss.hp / boss.maxHp) + '%';
            } else if (playMode === 'TUTORIAL' && currentTutType) {
                // drills get the same objective box as missions
                hudScore.style.display = 'block';
                hudScore.innerText = tutObjective();
                tutorialProgressHUD.style.display = 'none';
                hudLevelInd.style.display = 'block';
                hudLevelInd.innerText = trainingMode === 'basic' ? 'TRAINING' : trainingMode === 'bella' ? "BELLA'S DRILLS" : trainingMode === 'herc' ? "HERCULES' DRILLS" : trainingMode === 'allie' ? "ALLIE'S DRILLS" : trainingMode === 'throw' ? "SUPER CORG'S DRILLS" : 'TUTORIAL';
            } else hudLevelInd.style.display = 'none';
            hudHealth.style.display = 'flex';
        } else {
            hudScore.style.display = 'none'; hudHealth.style.display = 'none'; hudLevelInd.style.display = 'none';
        }
        if (galaxy) galaxy.showHUD(gameState === 'PLAY' || gameState === 'GAMEOVER' || gameState === 'COUNTDOWN' || gameState === 'PAUSE');

        G.groundDx = 0;
        if (gameState !== 'CUTSCENE' && gameState !== 'VIEWER') {
            const dx = G.groundDx = G.scroll * dt;
            world.update(G.scroll, dt, dtSec);
            if (desert) desert.update(dx);
            if (bridge) bridge.update(dx, dtSec, corg);
            if (galaxy) galaxy.update(dtSec, gameState === 'PLAY');
        }
        else if (action) world.update(0, dt, dtSec);

        if (gameState === 'PLAY' && playMode === 'NORMAL') {
            // same pace in every level (a gentle ramp as you collect mail);
            // difficulty comes from new enemy types instead
            const dm = Math.min(score, 10) / 10 * 0.4;
            currentObsSpeed = BASE_OBSTACLE_SPEED + dm * 5.0 + 0.5;
            currentObsFreq = BASE_OBSTACLE_FREQUENCY - dm * 600 - 50;
        } else currentObsSpeed = BASE_OBSTACLE_SPEED;

        if (gameState === 'WALK_IN' && playMode === 'NORMAL' && !levelCfg().boss && !levelCfg().galaxy) {
            if (t - lastSpawn > BASE_OBSTACLE_FREQUENCY * 2.5) {
                lastSpawn = t;
                const minL = window.isPortraitDevice ? 1 : 0;
                obstacles.push(new Obstacle('drone', Math.floor(Math.random() * (3 - minL)) + minL));
                makeRoom(obstacles.length - 1);
            }
        }
        if (gameState === 'MENU' || gameState === 'SCORE_MENU') {
            demoStep(t, frameTime, dtSec);
        } else if (gameState === 'ZOOM_OUT') {
            obstacles.forEach(o => { o.update(obstacles, frameTime); o.draw(dtSec); });
            cullEntities();
            gameState = 'WALK_IN';
        } else if (gameState === 'WALK_IN' && galaxy) {
            // level 12 (and its drills): no walk-in, Super Corg starts on the roof beside Corgi Lane
            galaxy.placeHero(corg);
            corg.update(frameTime);
            corg.draw(dtSec);
            if (playMode === 'TUTORIAL') { if (!currentTutType) startNextTutorial(true); else gameState = 'PLAY'; lastSpawn = t; }
            else { gameState = 'COUNTDOWN'; countdownTimer = params.has('nocount') ? 0 : 3000; }
        } else if (gameState === 'WALK_IN') {
            obstacles.forEach(o => { o.update(obstacles, frameTime); o.draw(dtSec); });
            cullEntities();
            corg.x += 4 * dt;
            corg.update(frameTime);
            corg.draw(dtSec);
            if (boss) { boss.update(frameTime); boss.draw(dtSec); }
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
            if (boss) { boss.update(frameTime); boss.draw(dtSec); }
            obstacles.forEach(o => { o.update(obstacles, frameTime); o.draw(dtSec); });
            cullEntities();
            const n = Math.ceil(countdownTimer / 1000);
            if (n > 0) { hudCountdown.style.display = 'block'; hudCountdown.innerText = String(n); }
            else {
                hudCountdown.style.display = 'none'; gameState = 'PLAY'; lastSpawn = t;
                hazardTimer = 4000; catTimer = 5000; mummyTimer = 2500;
                if (playMode === 'NORMAL' && levelCfg().lizards) {
                    // the ambush picks up right where the cutscene left off
                    if (levelCfg().survive) spawnOpeningLizards(); else lizardTimer = 4000;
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
        } else if (gameState === 'CREDITS') {
            if (credits) credits.update(dtSec);
        } else if (gameState === 'PLAY') {
            corg.update(frameTime);
            updatePit(frameTime);
            bridgeHazards();
            if (playMode === 'NORMAL') {
                const cfg = levelCfg();
                if (cfg.survive) {
                    surviveLeft -= frameTime;
                    if (surviveLeft <= 0 && !levelCompleteTriggered) onLevelComplete();
                } else if (!cfg.boss) {
                    const goal = levelGoals[currentLevel] || 999;
                    if (score >= goal && !levelCompleteTriggered) onLevelComplete();
                }
                if (boss) boss.update(frameTime);
                if (gameState === 'PLAY' && !cfg.boss && !cfg.galaxy && t - lastSpawn > currentObsFreq * (cfg.calm ? cfg.calm.wait : 1) && !levelCompleteTriggered) spawnWave(t);
                if (gameState === 'PLAY' && cfg.lizards && !levelCompleteTriggered) spawnLizards(frameTime);
                if (gameState === 'PLAY' && cfg.cats && !levelCompleteTriggered) spawnCats(frameTime);
                if (gameState === 'PLAY' && cfg.mummies && !levelCompleteTriggered) spawnMummies(frameTime);
                if (gameState === 'PLAY' && cfg.hazards && !levelCompleteTriggered) spawnHazards(frameTime);
            } else if (playMode === 'DEV') {
                if (obstacles.length === 0 && t - lastSpawn > 500) {
                    lastSpawn = t;
                    const minL = window.isPortraitDevice ? 1 : 0;
                    if (currentDevEnemy === 'stalker') obstacles.push(new Lizard(false), new Lizard(true), new Lizard(false, SCREEN_WIDTH - 300));
                    else if (currentDevEnemy === 'truck') obstacles.push(new Truck());
                    else if (currentDevEnemy === 'mummy') obstacles.push(new Mummy(), new Obstacle('drone', 1), new Obstacle('mailman'));
                    else if (currentDevEnemy === 'stoneramp') obstacles.push(new StoneRamp());
                    else if (currentDevEnemy === 'beam') obstacles.push(new SortingBeam());
                    else if (currentDevEnemy === 'van') obstacles.push(new ExpressVan());
                    else if (currentDevEnemy === 'watch') obstacles.push(new Lizard(false, undefined, { watch: true }), new Lizard(true));
                    else if (currentDevEnemy === 'thrower') obstacles.push(new Lizard(false, SCREEN_WIDTH - 200), new Lizard(true, 60));
                    else if (currentDevEnemy === 'dangler') obstacles.push(new Lizard(false, SCREEN_WIDTH - 400), new Lizard(false, SCREEN_WIDTH - 700), new Obstacle('drone', 2), new Obstacle('drone', 1));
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
                } else if (currentTutType === 'sploot') {
                    if (tutProgress >= tutGoal && tutPhase !== 'congrats') {
                        tutPhase = 'congrats';
                        tutorialProgressHUD.style.display = 'none';
                        obstacles.forEach(o => o.remove()); obstacles = [];
                        showTutorialMsg(doneCard('NICE!'));
                    } else if (tutPhase === 1 && obstacles.length === 0) spawnTutorialDrone();
                } else if (currentTutType === 'groundbomb') {
                    if (tutProgress >= tutGoal && tutPhase !== 'congrats') {
                        tutPhase = 'congrats';
                        tutorialProgressHUD.style.display = 'none';
                        obstacles.forEach(o => o.remove()); obstacles = [];
                        showTutorialMsg(doneCard('KABOOM!'));
                    } else if (tutPhase === 1) {
                        // a fresh dummy after each one is blown up, and the next drone once the last is gone
                        if (!obstacles.some(o => o.type === 'dummy' && !o.markedForDeletion)) spawnDummy();
                        if (!obstacles.some(o => o.type === 'drone' && !o.markedForDeletion)) spawnDroneOverDummy();
                    }
                } else if (currentTutType === 'health') {
                    if (currentHealth >= maxHP() && tutPhase !== 'congrats') { tutPhase = 'congrats'; showTutorialMsg(doneCard('NICE!')); }
                    else if (tutPhase === 1 && !bones.some(b => !b.collected)) spawnHealthBone();
                } else if (currentTutType === 'hercbite' || currentTutType === 'allieboo') {
                    if (tutProgress >= tutGoal && tutPhase !== 'congrats') {
                        tutPhase = 'congrats';
                        tutorialProgressHUD.style.display = 'none';
                        obstacles.forEach(o => o.remove()); obstacles = [];
                        showTutorialMsg(doneCard(currentTutType === 'allieboo' ? 'FRIGHTFULLY GOOD!' : 'CHOMP!'));
                    } else if (tutPhase === 1 && !obstacles.some(o => !o.markedForDeletion && !o.isFalling)) {
                        if (!obstacles.length) spawnBiteTarget();
                    }
                } else if (currentTutType === 'allieghost' || currentTutType === 'allievan') {
                    // a beam or van counts once it's gone past without touching her
                    for (const o of obstacles) if (o.cleared && !o.counted) { o.counted = true; if (!o.hitHero) tutProgress++; }
                    if (tutProgress >= tutGoal && tutPhase !== 'congrats') {
                        tutPhase = 'congrats';
                        obstacles.forEach(o => o.remove()); obstacles = [];
                        showTutorialMsg(doneCard('JOLLY GOOD!'));
                    } else if (tutPhase === 1 && !obstacles.some(o => o.harmful && !o.counted)) {
                        tutPhase = 2; tutWait = 900;
                    } else if (tutPhase === 2 && (tutWait -= frameTime) <= 0) { tutPhase = 1; spawnAllieHazard(); }
                } else if (currentTutType === 'throwball' || currentTutType === 'throwenemy') {
                    if (galaxy && galaxy.drillDone() && tutPhase !== 'congrats') {
                        tutPhase = 'congrats';
                        setTimeout(() => { if (playMode === 'TUTORIAL' && tutPhase === 'congrats' && gameState === 'PLAY') showTutorialMsg(doneCard(currentTutType === 'throwball' ? 'NICE ARM!' : 'YEET!')); }, 700);
                    }
                } else if (currentTutType === 'bellajump') {
                    if (tutPhase === 1 && icons.length === 0) { tutPhase = 'congrats'; showTutorialMsg(doneCard('YAAAS!')); }
                } else if (currentTutType === 'bellashout') {
                    if (tutProgress >= tutGoal && tutPhase !== 'congrats') {
                        tutPhase = 'congrats';
                        tutorialProgressHUD.style.display = 'none';
                        obstacles.forEach(o => o.remove()); obstacles = [];
                        showTutorialMsg(doneCard('SLAY!'));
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
                    // Hercules' Chupacabra Bite: kills whatever it hits (not trucks)
                    // and every kill gives him a heart back
                    if (corg.hero === 'hercules' && corg.isDashing && !o.step && o.type !== 'truck' && o.type !== 'van' && o.type !== 'beam' && (!o.isFalling || o.flung) && colliderect(cRect, oRect)) {
                        o.kill();
                        sfx.bite();
                        if (currentHealth < maxHP()) { currentHealth++; updateHealthHUD(); }
                        G.hitStop(60);
                        G.shake(5);
                        spawnParticles(o.x + o.w / 2, o.y + o.h / 2, ['#F7E3A9', '#D3A466', '#FFFFFF'], 18);
                        if (playMode === 'TUTORIAL' && currentTutType === 'hercbite') { tutProgress++; tutorialProgressHUD.innerText = tutProgress + '/' + tutGoal; }
                        return;
                    }
                    // Lady Allie ghosting: everything passes straight through her
                    if (!corg.ghosting && (colliderect(cRect, oRect) || (o.cartRect && colliderect(cRect, o.cartRect())))) {
                        // tower enemies (level 12): nothing happens if it's held, thrown or already falling
                        if (o.onHero && o.onHero(corg)) return;
                        // ramp trucks and stone ramps (type 'truck') never hurt: the dogs pass in front of them, or stand on top (hero.js)
                        if (o.type === 'drone' && !o.isFalling) {
                            const isLanding = corg.velocity > 0 && (cRect.y + cRect.h * 0.5) < (oRect.y + oRect.h * 0.5);
                            if (isLanding && !corg.isDashing) {
                                if (keys.down) {
                                    o.isFalling = true; o.fallReason = 'sploot';
                                    o.fallVy = (SCREEN_HEIGHT - o.y) / ((SCREEN_WIDTH / 4) / currentObsSpeed);
                                    o.rotationSpeed = 0.05;
                                    spawnParticles(o.x + o.w / 2, o.y, ['#8D4645', '#BA5851', '#C97062'], 30);
                                    sfx.sploot();
                                    G.shake(6);
                                    G.hitStop(70);
                                    invulnTimer = 500; corg.velocity = FLAP_STRENGTH * 0.7;
                                } else { corg.ridingDrone = o; corg.velocity = 0; }
                            } else if (corg.ridingDrone !== o && !o.step && invulnTimer <= 0 && !corg.isDashing && !(playMode === 'NORMAL' && levelCfg().boss)) hurtCorg(-5); // boss drones are stepping stones
                        } else if ((o.type === 'mailman' || o.type === 'bike') && !o.pit && invulnTimer <= 0 && !corg.isDashing) hurtCorg(-8);
                        else if (o.harmful && invulnTimer <= 0 && !corg.isDashing) { o.hitHero = true; hurtCorg(-8); }
                    }
                    if (playMode === 'TUTORIAL' && o.isFalling && !o.counted) {
                        if (currentTutType === 'sploot' && o.fallReason === 'sploot') {
                            tutProgress++; o.counted = true;
                            tutorialProgressHUD.innerText = tutProgress + '/' + tutGoal;
                        }
                    }
                });
                icons.forEach(m => {
                    m.update();
                    if (!m.collected && colliderect(corg.getRect(), m.getRect())) {
                        m.collected = true; score++;
                        sfx.collect();
                        spawnParticles(m.x + m.w / 2, m.y + m.h / 2, ['#F6E3AA', '#DA6A5C', '#FFFFFF'], 14);
                    }
                });
                bones.forEach(b => {
                    b.update();
                    if (!b.collected && colliderect(corg.getRect(), b.getRect())) {
                        b.collected = true;
                        sfx.bone();
                        if (currentHealth < maxHP()) { currentHealth++; updateHealthHUD(); }
                    }
                });
                cullEntities();
            }
            if (gameState === 'PLAY' || gameState === 'GAMEOVER' || gameState === 'RESULTS') {
                corg.draw(dtSec);
                if (boss) boss.draw(dtSec);
                obstacles.forEach(o => o.draw(dtSec));
                icons.forEach(m => m.draw(dtSec));
                bones.forEach(b => b.draw(dtSec));
            } else if (gameState === 'CUTSCENE') {
                corg.draw(dtSec);
            }
        } else if (gameState === 'GAMEOVER') {
            bannerEl.classList.remove('show');
            obstacles.forEach(o => { o.update(obstacles, frameTime); o.draw(dtSec); });
            icons.forEach(m => { m.update(); m.draw(dtSec); });
            bones.forEach(b => { b.update(); b.draw(dtSec); });
            cullEntities();
            corg.hide();
            if (boss) { boss.update(frameTime); boss.draw(dtSec); }
            if (playMode === 'NORMAL' || playMode === 'DEV') {
                if (hudGameover.style.display !== 'flex') {
                    hudGameover.style.display = 'flex';
                    const cfg = levelCfg();
                    $('go-score').innerText = playMode === 'DEV' ? 'Knocked out!'
                        : galaxy ? (galaxy.laneHP <= 0 ? 'The lizards got to Corgi Lane! ' : 'Super Corg is down! ') + galaxy.progressText() + (galaxyCheckpoint === currentLevel ? '. RETRY starts at the checkpoint.' : '')
                        : cfg.boss && boss ? ({ sphynx: 'Cleocatra had ', sobek: 'Sobek Snaps had ' }[cfg.boss] || 'The mothership had ') + boss.hp + ' of ' + boss.maxHp + ' health left'
                        : cfg.cross ? 'You made it ' + Math.floor(100 * runTime / cfg.survive) + '% of the way ' + (cfg.bridge ? 'across' : 'down the road')
                        : cfg.survive ? 'You held out for ' + fmtTime(runTime).replace(/\.\d$/, '') + ' of ' + fmtTime(cfg.survive).replace(/\.\d$/, '')
                        : 'Mail collected: ' + score + ' / ' + (levelGoals[currentLevel] || 0);
                }
            } else if (playMode === 'TUTORIAL') {
                tutorialQueue.unshift(currentTutType);
                startNextTutorial(false);
            }
        }

        if (gameState !== 'VIEWER') { updateParticles(); updateBlasts(dtSec); updateBubbles(dtSec); }
        updateCamera(dtSec);
        if (dbgEl) dbgEl.textContent = `${gameState} L${currentLevel} obs:${obstacles.length} mail:${icons.length} score:${score} hp:${currentHealth} frames:${++frameCount} onTruck:${corg && corg.onTruck ? 'yes' : 'no'}`;
        if (bot) runBot();
        if (render) {
            if (gameState === 'MENU') mapGetReady();     // (before the picture is drawn, as it draws a little too)
            renderer.render(scene, camera);
            if (gameState === 'MENU') title3d.render(renderer, dtSec, uiRoot.classList.contains('reduce-motion'));
            requestAnimationFrame(loop);
        }
    } catch (error) {
        console.error(error);
        crashed = true;
        reportCrash(error, { state: gameState, level: currentLevel, hero: corg ? corg.hero : '', mode: playMode });
        const box = $('crash-box');
        box.style.display = 'flex';
        $('crash-text').textContent = 'Oops! Something broke. A report was sent so it can be fixed.\n\n' + error.message + '\n' + (error.stack || '').split('\n').slice(0, 6).join('\n');
    }
}
let crashed = false;

// ------------------------------------------------------------------ boot
const LOAD_TIPS = [
    'Hold DOWN as you land on a drone to sploot-bomb it.',
    'Land on a drone without holding DOWN to ride it, then hold DOWN to steer it into the street.',
    'Bones heal one heart.',
    'Bella can jump twice. Her shouts fly whichever way she\'s facing.',
    'Finish a level without getting hit for a GOLD medal.',
    'Sign in with Google to put your best times on the leaderboard.',
    'Every enemy Hercules takes out with his Chupacabra Bite gives him a heart back.',
    'Stay out of the Night Watch lanterns, or the drones come for you.',
    'Lady Allie can ghost through things that can\'t be dodged. Mind her breather afterwards.',
    'Slip in among the lizards as a ghost, then SHIFT again: BOO!',
    'Squiggly can stretch across a hole in the road. Then he needs a nap.',
    'A mummy who starts to spin is about to throw somebody.',
    'See two eyes in a hole in the road? Don\'t hang about over it.',
    'Screen shake, hit pause and volume are all in SETTINGS.',
];
function setLoad(pct) { const f = $('load-fill'); if (f) f.style.width = pct + '%'; }
async function boot() {
    addBtnListener('next-btn', userAdvance);
    let tipI = Math.floor(Math.random() * LOAD_TIPS.length);
    const tipEl = $('load-tip');
    const showTip = () => { tipEl.textContent = 'Tip: ' + LOAD_TIPS[tipI++ % LOAD_TIPS.length]; };
    showTip();
    const tipTimer = setInterval(showTip, 3200);
    // errors outside the game loop (button handlers, async code) get reported too
    window.addEventListener('error', (e) => { if (e.error) reportCrash(e.error, { state: gameState, level: currentLevel, mode: playMode, where: 'window' }); });
    window.addEventListener('unhandledrejection', (e) => { const r = e.reason; if (r instanceof Error) reportCrash(r, { state: gameState, level: currentLevel, mode: playMode, where: 'promise' }); });
    setLoad(15);
    await preloadLogo();
    setLoad(30);
    initFirebase();
    resize();
    setLoad(45);
    await Promise.all([loadMeshyModels(), loadRigged()]);   // before the city and the cast, which use them
    castHeroes();
    initMenu();
    setLoad(60);
    await world.load();
    setLoad(85);
    // the later levels' cast and the extra buildings come in the background, so nobody waits for them
    laterCast = Promise.all([loadMeshyLater(), loadRigged(true)]).then(() => { laterCast = null; });
    const moreCity = laterCast.then(loadMeshyBuildings).then(() => world.addMeshyBuildings(t => renderer.initTexture(t)));
    const moreDesert = moreCity.then(loadMeshyDesert);
    if (['play', 'cut', 'tut', 'train', 'pick', 'credits', 'viewer'].some(k => params.has(k))) await laterCast;
    if (params.has('viewer') || params.has('city')) await moreDesert;   // ?city (testing): wait for them
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    setLoad(100);
    clearInterval(tipTimer);
    $('loading').style.display = 'none';
    registerServiceWorker();
    moreDesert.then(() => { mapAhead = true; music.preload(); });      // (the song that's needed now is fetched on its own)
    // debug / testing hooks
    if (params.has('nofog')) scene.fog = null;
    if (params.has('viewer')) openViewer();
    else if (params.has('map')) {
        const m = params.get('map');
        if (m === 'cave' || m === 'hell') loadMeshyUnder().then(() => openMap({ where: m, at: isNaN(+params.get('at')) ? params.get('at') : +params.get('at') }));
        else if (m && m !== '1') openMap({ at: isNaN(+m) ? m : +m });
        else playMain();
    }
    else if (params.has('play')) {
        const lvl = parseInt(params.get('play'), 10) || 1;
        startGame('NORMAL', null, [], lvl);
    } else if (params.has('cut')) {
        hideMenus();
        const which = params.get('cut');
        const script = { N: preLevel1Cutscene, P: preLevel1Cutscene.slice(-1), B: postLevel2Cutscene, C: postLevel3Cutscene, D: postLevel6Cutscene, E: postLevel5Cutscene, F: postLevel7Cutscene, G: postLevel8Cutscene, H: postLevel9Cutscene, I: postLevel10Cutscene, J: postLevel11Cutscene, K: postLevel12Cutscene, L: postLevel13Cutscene, M: postLevel14Cutscene, O: postLevel15Cutscene, Q: postLevel16Cutscene, S: postLevel17Cutscene, T: postLevel18Cutscene }[which] || preLevel2Cutscene;
        startCodecSequence(script, initMenu);
        const skip = parseInt(params.get('skip') || (which === 'A' || !which ? '5' : '0'), 10);
        for (let i = 0; i < skip; i++) advanceCodec();
    } else if (params.has('tut')) startGame('TUTORIAL', null, params.get('tut').split(','));
    else if (params.has('train')) { const w = params.get('train'); if (w === 'bella') startBellaTraining(); else if (w === 'herc') startHercTraining(); else if (w === 'allie') startAllieTraining(); else if (w === 'throw') startThrowTraining(); else startTraining(); }
    else if (params.has('settings')) openSettings('MENU');
    else if (params.has('credits')) startCredits();
    else if (params.has('board')) $('score-btn').click();
    else if (params.has('ctl')) { noteDevice(params.get('ctl')); openControls('MENU'); }
    else if (params.has('pick')) showHeroPick(parseInt(params.get('pick'), 10) || 11);
    // the old level list, only by its address now (PLAY opens the overworld map)
    else if (params.has('levels')) { startMenu.style.display = 'none'; levelMenu.style.display = 'flex'; updateLevelSelectUI(); }
    else if (params.has('devenemy')) startGame('DEV', params.get('devenemy'));
    if (params.has('sim')) {
        let ft = performance.now();
        lastTime = ft;
        const n = parseInt(params.get('sim'), 10) || 0;
        for (let i = 0; i < n; i++) { ft += 16.67; frame(ft, false); }
        if (params.has('setscore')) score = parseInt(params.get('setscore'), 10);
    }
    if (LOCAL_TESTING) window.__corg = { G, Lizard, music, get overworld() { return overworld; }, get obstacles() { return obstacles; }, get action() { return action; }, get bridge() { return bridge; }, get galaxy() { return galaxy; }, startGame, openViewer, get state() { return gameState; }, keys, get corg() { return corg; }, get boss() { return boss; }, get credits() { return credits; }, setScore: (s) => { score = s; }, onLevelComplete, frame, get runHits() { return runHits; }, get world() { return world; }, get bones() { return bones; }, renderer, camera, scene: typeof scene !== 'undefined' ? scene : null };
    if (!params.has('sim')) lastTime = performance.now();
    requestAnimationFrame(loop);
}
// Offline / home-screen support: cache the game so it starts fast and works
// without a connection. Not inside iframes (itch.io) or when testing locally.
function registerServiceWorker() {
    let embedded = false;
    try { embedded = window.self !== window.top; } catch (e) { embedded = true; }
    if (embedded || (LOCAL_TESTING && !params.has('sw')) || !('serviceWorker' in navigator)) return;
    try { navigator.serviceWorker.register('sw.js').catch(e => console.info('Offline cache unavailable:', e && e.message)); }
    catch (e) { console.info('Offline cache unavailable:', e && e.message); }
}
boot();
