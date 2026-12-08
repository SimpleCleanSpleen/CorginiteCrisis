// Player settings (saved on this device): volumes, screen shake, hit-pause
// and reduce motion.
import { getItem, setItem } from './storage.js';

const DEFAULTS = { musicVol: 0.7, sfxVol: 0.8, shake: 'on', hitPause: true, reduceMotion: false };
export const settings = Object.assign({}, DEFAULTS);
try {
    const saved = JSON.parse(getItem('cc3d_settings') || '{}');
    for (const k of Object.keys(DEFAULTS)) if (saved[k] !== undefined && typeof saved[k] === typeof DEFAULTS[k]) settings[k] = saved[k];
} catch (e) { /* bad saved data: keep defaults */ }
// first visit: respect the system "reduce motion" setting
if (getItem('cc3d_settings') == null && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    settings.reduceMotion = true; settings.shake = 'off';
}
const listeners = [];
export function onSettingsChange(fn) { listeners.push(fn); fn(settings); }
export function setSetting(k, v) {
    settings[k] = v;
    setItem('cc3d_settings', JSON.stringify(settings));
    listeners.forEach(fn => fn(settings));
}
// how much camera shake to apply (0 = none)
export function shakeScale() {
    if (settings.reduceMotion || settings.shake === 'off') return 0;
    return settings.shake === 'low' ? 0.4 : 1;
}
