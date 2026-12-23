// Input devices: which one the player last used, controller detection,
// button names per device, and the diagrams for the Controls screen.

import { getItem, setItem } from './storage.js';

export const DEVICES = ['keyboard', 'touch', 'xbox', 'switch', 'playstation'];
export const DEVICE_NAMES = { keyboard: 'Keyboard', touch: 'Touch', xbox: 'Xbox', switch: 'Switch', playstation: 'PlayStation' };

function guessDevice() {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return coarse ? 'touch' : 'keyboard';
}
let last = getItem('cc3d_input');
if (!DEVICES.includes(last)) last = guessDevice();
export function lastDevice() { return last; }
// called with the new device whenever the player switches (tutorial cards follow along)
export const deviceListeners = [];
export function noteDevice(d) {
    if (d !== last && DEVICES.includes(d)) { last = d; setItem('cc3d_input', d); deviceListeners.forEach(f => f(d)); }
}
export const isPad = (d) => d === 'xbox' || d === 'switch' || d === 'playstation';

// Gamepad id strings: Xbox (045e), Sony (054c), Nintendo (057e)
export function padType(id) {
    const s = (id || '').toLowerCase();
    if (/054c|playstation|dualshock|dualsense|wireless controller/.test(s)) return 'playstation';
    if (/057e|nintendo|pro controller|joy-con|switch/.test(s)) return 'switch';
    return 'xbox';
}

// Button names, by position in the standard gamepad layout
const PAD = {
    xbox: { south: 'A', east: 'B', west: 'X', north: 'Y', rb: 'RB', rt: 'RT', lb: 'LB', lt: 'LT', start: 'Menu', select: 'View' },
    switch: { south: 'B', east: 'A', west: 'Y', north: 'X', rb: 'R', rt: 'ZR', lb: 'L', lt: 'ZL', start: '+', select: '−' },
    playstation: { south: '✕', east: '○', west: '□', north: '△', rb: 'R1', rt: 'R2', lb: 'L1', lt: 'L2', start: 'Options', select: 'Share' },
};

const K = (k) => `<kbd>${k}</kbd>`;
// Short, device-specific names for actions (used by tutorial cards)
export function labels(dev) {
    dev = dev || last;
    if (isPad(dev)) {
        const p = PAD[dev];
        return {
            jump: K(p.south), move: `${K('left stick')} or ${K('d-pad')}`, down: `${K('down')} on the stick or d-pad`,
            dash: `${K(p.west)} or ${K(p.rb)}`, pause: K(p.start), go: `Press ${p.north} to start`, next: p.north,
        };
    }
    if (dev === 'touch') {
        return {
            jump: '<b>tap the right side</b>', move: '<b>drag left/right on the left side</b>', down: '<b>drag down on the left side</b>',
            dash: '<b>swipe up on the right side</b>', pause: '', go: 'Tap NEXT to start',
        };
    }
    return {
        jump: `${K('SPACE')} ${K('W')} ${K('↑')}`, move: `${K('A')} ${K('D')} ${K('←')} ${K('→')}`, down: `${K('S')} ${K('↓')}`,
        dash: K('SHIFT'), pause: K('ESC'), go: 'Press ENTER (or click NEXT) to start',
    };
}

// ------------------------------------------------------------ diagrams
const C = { jump: '#3F8A78', move: '#E07A4F', dash: '#C9445A', pause: '#7A6E8E', music: '#B0703A', back: '#8A8A8A' };
const OUT = '#8D4645';

function key(x, y, w, h, label, role) {
    const fill = role ? C[role] : '#FFF8EA';
    const tc = role ? '#FFF8EA' : OUT;
    return `<g><rect x="${x}" y="${y + 5}" width="${w}" height="${h}" rx="10" fill="${OUT}"/>`
        + `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${fill}" stroke="${OUT}" stroke-width="4"/>`
        + `<text x="${x + w / 2}" y="${y + h / 2 + 8}" text-anchor="middle" font-size="${label.length > 3 ? 20 : 26}" fill="${tc}">${label}</text></g>`;
}

function keyboardSVG() {
    let s = `<svg viewBox="0 0 900 330" class="ctl-svg" font-family="Fredoka, sans-serif" font-weight="700">`;
    s += key(30, 20, 70, 52, 'ESC', 'pause');
    s += key(150, 90, 60, 56, 'W', 'jump');
    s += key(86, 152, 60, 56, 'A', 'move'); s += key(150, 152, 60, 56, 'S', 'move'); s += key(214, 152, 60, 56, 'D', 'move');
    s += key(30, 214, 130, 56, 'SHIFT', 'dash');
    s += key(290, 230, 330, 56, 'SPACE', 'jump');
    s += key(520, 90, 60, 56, 'M', 'music');
    s += key(740, 152, 60, 56, '↑', 'jump');
    s += key(676, 214, 60, 56, '←', 'move'); s += key(740, 214, 60, 56, '↓', 'move'); s += key(804, 214, 60, 56, '→', 'move');
    s += `<text x="180" y="78" text-anchor="middle" font-size="18" fill="${OUT}">left hand</text>`;
    s += `<text x="770" y="138" text-anchor="middle" font-size="18" fill="${OUT}">or arrows</text>`;
    return s + '</svg>';
}

function touchSVG() {
    return `<svg viewBox="0 0 900 360" class="ctl-svg" font-family="Fredoka, sans-serif" font-weight="700">
        <rect x="70" y="20" width="760" height="320" rx="46" fill="${OUT}"/>
        <rect x="110" y="44" width="680" height="272" rx="18" fill="#FFF8EA"/>
        <rect x="110" y="44" width="340" height="272" rx="18" fill="${C.move}" opacity="0.18"/>
        <rect x="450" y="44" width="340" height="272" rx="18" fill="${C.jump}" opacity="0.18"/>
        <line x1="450" y1="54" x2="450" y2="306" stroke="${OUT}" stroke-width="4" stroke-dasharray="12 10"/>
        <circle cx="92" cy="180" r="9" fill="#5E2C2C"/>
        <text x="280" y="92" text-anchor="middle" font-size="26" fill="${C.move}">LEFT SIDE</text>
        <text x="280" y="150" text-anchor="middle" font-size="44" fill="${C.move}">⟵ ✋ ⟶</text>
        <text x="280" y="188" text-anchor="middle" font-size="21" fill="${OUT}">drag to move</text>
        <text x="280" y="244" text-anchor="middle" font-size="38" fill="${C.move}">↓</text>
        <text x="280" y="276" text-anchor="middle" font-size="21" fill="${OUT}">drag down: drop /<tspan x="280" dy="25">sploot / steer</tspan></text>
        <text x="620" y="92" text-anchor="middle" font-size="26" fill="${C.jump}">RIGHT SIDE</text>
        <text x="620" y="150" text-anchor="middle" font-size="44" fill="${C.jump}">👆</text>
        <text x="620" y="188" text-anchor="middle" font-size="21" fill="${OUT}">tap: jump</text>
        <text x="620" y="244" text-anchor="middle" font-size="38" fill="${C.dash}">⇡</text>
        <text x="620" y="276" text-anchor="middle" font-size="21" fill="${OUT}">swipe up: grab &amp; throw /<tspan x="620" dy="25">shout / bite / ghost, BOO!</tspan></text>
    </svg>`;
}

function padSVG(dev) {
    const p = PAD[dev];
    const ps = dev === 'playstation';
    // PlayStation has the d-pad up top and both sticks low; the others have the left stick up top
    const lStick = ps ? [360, 262] : [318, 186];
    const dpad = ps ? [318, 186] : [372, 262];
    const rStick = [528, 262];
    const face = [582, 186];
    const faceBtn = (dx, dy, label, role) => {
        const x = face[0] + dx, y = face[1] + dy;
        return `<circle cx="${x}" cy="${y + 3}" r="22" fill="${OUT}"/><circle cx="${x}" cy="${y}" r="22" fill="${role ? C[role] : '#FFF8EA'}" stroke="${OUT}" stroke-width="4"/>`
            + `<text x="${x}" y="${y + 8}" text-anchor="middle" font-size="${label.length > 1 ? 18 : 24}" fill="${role ? '#FFF8EA' : OUT}">${label}</text>`;
    };
    const stick = (c, role) => `<circle cx="${c[0]}" cy="${c[1]}" r="38" fill="${OUT}"/><circle cx="${c[0]}" cy="${c[1] - 3}" r="30" fill="${role ? C[role] : '#E8D8B0'}" stroke="${OUT}" stroke-width="4"/>`;
    const d = dpad;
    const dp = `<g fill="${C.move}" stroke="${OUT}" stroke-width="4"><rect x="${d[0] - 13}" y="${d[1] - 38}" width="26" height="76" rx="6"/><rect x="${d[0] - 38}" y="${d[1] - 13}" width="76" height="26" rx="6"/></g>`;
    const bumper = (x, label, role, y) => `<rect x="${x}" y="${y}" width="110" height="30" rx="14" fill="${role ? C[role] : '#E8D8B0'}" stroke="${OUT}" stroke-width="4"/>`
        + `<text x="${x + 55}" y="${y + 22}" text-anchor="middle" font-size="18" fill="${role ? '#FFF8EA' : OUT}">${label}</text>`;
    const pill = (x, label, role) => `<rect x="${x - 34}" y="150" width="68" height="26" rx="13" fill="${role ? C[role] : '#E8D8B0'}" stroke="${OUT}" stroke-width="3"/>`
        + `<text x="${x}" y="169" text-anchor="middle" font-size="${label.length > 4 ? 13 : 17}" fill="${role ? '#FFF8EA' : OUT}">${label}</text>`;
    return `<svg viewBox="0 0 900 380" class="ctl-svg" font-family="Fredoka, sans-serif" font-weight="700">
        ${bumper(250, p.lt, null, 50)}${bumper(540, p.rt, 'dash', 50)}
        ${bumper(250, p.lb, null, 88)}${bumper(540, p.rb, 'dash', 88)}
        <path d="M300 118 Q450 104 600 118 Q690 126 712 210 Q738 318 680 344 Q636 360 600 300 Q560 252 450 252 Q340 252 300 300 Q264 360 220 344 Q162 318 188 210 Q210 126 300 118 Z"
              fill="#F6E3AA" stroke="${OUT}" stroke-width="6"/>
        ${stick(lStick, 'move')}${dp}${stick(rStick, null)}
        ${faceBtn(0, -40, p.north, null)}${faceBtn(40, 0, p.east, 'back')}${faceBtn(0, 40, p.south, 'jump')}${faceBtn(-40, 0, p.west, 'dash')}
        ${pill(410, p.select, 'music')}${pill(490, p.start, 'pause')}
    </svg>`;
}

function legend(dev) {
    const L = labels(dev);
    const row = (role, what, how) => `<div class="ctl-row"><span class="ctl-chip" style="background:${C[role]}"></span><span class="ctl-what">${what}</span><span class="ctl-how">${how}</span></div>`;
    let rows = row('jump', 'Jump <small>(Corgi: flap &amp; fly · everyone else: double jump)</small>', L.jump)
        + row('move', 'Move <small>(you face the way you last moved)</small>', L.move)
        + row('move', 'Hold down <small>(drop · sploot bomb · steer a drone you ride)</small>', L.down)
        + row('dash', 'Grab &amp; throw <small>(Corgi, from level 12: hold, aim, let go)</small> / Shout <small>(Bella)</small> / Chupacabra Bite <small>(Hercules)</small> / Ghost, again for BOO! <small>(Allie)</small> <small>· left or right</small>', L.dash);
    if (dev === 'keyboard') rows += row('pause', 'Pause / back', K('ESC')) + row('music', 'Music on / off', K('M'))
        + row('pause', 'Next / skip <small>(dialogue &amp; cutscenes)</small>', `${K('ENTER')} or the NEXT button`);
    else if (isPad(dev)) rows += row('pause', 'Pause', L.pause) + row('back', 'Back (menus)', K(PAD[dev].east))
        + row('jump', 'Menus', `${K('d-pad')} to choose, ${K(PAD[dev].south)} to select`) + row('music', 'Music on / off', K(PAD[dev].select))
        + row('pause', 'Next / skip <small>(dialogue &amp; cutscenes)</small>', K(PAD[dev].north));
    else rows += row('pause', 'Pause', 'use the menu buttons') + row('pause', 'Next / skip', 'tap the <b>NEXT</b> button') + `<div class="ctl-tip">Tip: turn your phone sideways for the biggest view.</div>`;
    return `<div class="ctl-legend">${rows}</div>`;
}

export function controlsHTML(dev) {
    const svg = dev === 'keyboard' ? keyboardSVG() : dev === 'touch' ? touchSVG() : padSVG(dev);
    return svg + legend(dev);
}
