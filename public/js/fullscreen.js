// Fullscreen like itch.io's "Run game": on phones/tablets the first tap hides the
// browser's address bar and buttons. iPhone Safari has no fullscreen API for
// pages, so there we point players to Add to Home Screen (see manifest.json),
// which launches the game without any browser bars.
import { getItem, setItem } from './storage.js';

const d = document;
const el = d.documentElement;
const req = el.requestFullscreen || el.webkitRequestFullscreen;
const exit = d.exitFullscreen || d.webkitExitFullscreen;
const supported = !!req && !!(d.fullscreenEnabled || d.webkitFullscreenEnabled);
const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
let framed = false;
try { framed = window.self !== window.top; } catch (e) { framed = true; }
const standalone = !!((window.matchMedia && window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) || navigator.standalone);
const ios = /iPhone|iPod/.test(navigator.userAgent) || (/iPad|Macintosh/.test(navigator.userAgent) && 'ontouchend' in d && !supported);

export const fsSupported = supported;
export function isFullscreen() { return !!(d.fullscreenElement || d.webkitFullscreenElement); }
// auto-fullscreen on touch screens unless the player switched it off
function wanted() { return getItem('cc3d_fs') !== 'off'; }

export function enterFullscreen() {
    if (!supported || isFullscreen()) return;
    try {
        const p = req.call(el, { navigationUI: 'hide' });
        const lock = () => {
            // phones play best sideways (the game also handles portrait if this isn't allowed)
            try {
                if (Math.min(screen.width, screen.height) < 600 && screen.orientation && screen.orientation.lock) {
                    screen.orientation.lock('landscape').catch(() => {});
                }
            } catch (e) { /* not allowed */ }
        };
        if (p && p.then) p.then(lock, () => {}); else lock();
    } catch (e) { /* needs a user gesture, or blocked by the page's policy */ }
}
export function exitFullscreen() {
    if (!isFullscreen() || !exit) return;
    try { const p = exit.call(d); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ }
}
export function toggleFullscreen() {
    if (isFullscreen()) { setItem('cc3d_fs', 'off'); exitFullscreen(); }
    else { setItem('cc3d_fs', 'on'); enterFullscreen(); }
}

// Should we show the "Add to Home Screen" tip? (iPhone, in the browser)
export const showHomeScreenTip = ios && !standalone && !framed;

export function initFullscreen(onChange) {
    // touchend / click count as a user gesture (touchstart doesn't), so hook those
    const auto = () => { if (coarse && !framed && !standalone && wanted()) enterFullscreen(); };
    d.addEventListener('touchend', auto, { capture: true, passive: true });
    d.addEventListener('click', auto, { capture: true });
    d.addEventListener('fullscreenchange', onChange);
    d.addEventListener('webkitfullscreenchange', onChange);
    onChange();  // just relabels the buttons
}
