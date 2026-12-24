// Synthesized sound effects (no audio files needed). Everything runs through
// one sfx bus so the Settings volume slider controls it all.
let ctx = null, bus = null;
let volume = 0.8;
// shared AudioContext (also used by the music sequencer)
export function getCtx() {
    if (!ctx) {
        try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    }
    // iOS also has 'interrupted' (a call, Siri, or the home-screen app going to the background)
    if (ctx.state !== 'running' && ctx.state !== 'closed') { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* autoplay blocked until a gesture */ } }
    return ctx;
}
// iOS only lets audio start from the END of a tap (touchend / click), never from touchstart,
// and our menu buttons act on touchstart and cancel the click. In a Safari tab the tap that
// opened the page usually unlocks audio already; launched from the Home Screen nothing does,
// so the game stayed silent. Listen for real gestures on the whole page, and also play one
// silent sample in that gesture, which is what finally wakes WebKit's audio up.
function gestureUnlock() {
    if (ctx && ctx.state === 'running') return;
    getCtx();
    try {
        const src = ctx.createBufferSource();
        src.buffer = ctx.createBuffer(1, 1, 22050);
        src.connect(ctx.destination);
        src.start(0);
    } catch (e) { /* ignore */ }
}
if (typeof document !== 'undefined') {
    for (const ev of ['touchend', 'click', 'pointerup', 'keydown', 'mousedown']) {
        document.addEventListener(ev, gestureUnlock, { capture: true, passive: true });
    }
    // coming back to the app: try again (the next tap will finish the job if this is refused)
    document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx && ctx.state !== 'running') getCtx(); });
}
function ac() {
    if (sfx.muted || volume <= 0) return null;
    const a = getCtx();
    if (a && !bus) {
        bus = a.createGain();
        bus.gain.value = volume;
        const comp = a.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 4;
        bus.connect(comp); comp.connect(a.destination);
    }
    return a;
}
const noiseCache = new Map();
function noiseBuf(a, dur) {
    const key = Math.round(dur * 100);
    if (noiseCache.has(key)) return noiseCache.get(key);
    const b = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(key, b);
    return b;
}
// gain envelope starting at time t (seconds from now)
function env(a, node, vol, attack, decay, t) {
    const t0 = a.currentTime + (t || 0);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
    node.connect(g); g.connect(bus);
    return g;
}
function noise(dur, filterType, freq, vol, q, t, freqEnd) {
    const a = ac(); if (!a) return;
    const t0 = a.currentTime + (t || 0);
    const src = a.createBufferSource(); src.buffer = noiseBuf(a, dur);
    const f = a.createBiquadFilter(); f.type = filterType; f.frequency.setValueAtTime(freq, t0); f.Q.value = q || 1;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    src.connect(f); env(a, f, vol, 0.008, dur, t); src.start(t0);
}
function tone(type, f0, f1, dur, vol, t, attack) {
    const a = ac(); if (!a) return;
    const t0 = a.currentTime + (t || 0);
    const o = a.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    env(a, o, vol, attack || 0.008, dur, t); o.start(t0); o.stop(t0 + dur + 0.05);
}
// a quick "vowel": a buzzy tone through a formant filter - used for barks and shouts
function voice(f0, f1, dur, vol, formant, t) {
    const a = ac(); if (!a) return;
    const t0 = a.currentTime + (t || 0);
    const o = a.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = formant; f.Q.value = 4;
    o.connect(f); env(a, f, vol, 0.01, dur, t); o.start(t0); o.stop(t0 + dur + 0.05);
}
export function setSfxVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    if (bus) bus.gain.value = volume;
}
export const sfx = {
    muted: false,
    unlock() { getCtx(); },
    // mail: a bright two-note sparkle
    collect() { tone('square', 988, 1976, 0.08, 0.05); tone('square', 1319, 2637, 0.12, 0.045, 0.07); tone('sine', 2637, 2637, 0.2, 0.03, 0.12); },
    bone() { tone('triangle', 440, 660, 0.12, 0.09); tone('triangle', 660, 990, 0.18, 0.08, 0.1); },
    heal() { this.bone(); },
    hurt() { tone('sawtooth', 340, 70, 0.32, 0.09); noise(0.18, 'lowpass', 1200, 0.14, 1, 0, 200); voice(700, 380, 0.16, 0.08, 1100, 0.02); },
    // squishy belly-flop thump
    sploot() { tone('sine', 220, 45, 0.32, 0.28); noise(0.22, 'lowpass', 900, 0.22, 2, 0, 120); tone('triangle', 520, 160, 0.12, 0.08, 0.02); },
    crash() { noise(0.5, 'lowpass', 700, 0.3); },
    jump() { tone('sine', 320, 640, 0.11, 0.05); },
    dash() { noise(0.28, 'bandpass', 3200, 0.14, 0.9, 0, 900); tone('sine', 500, 900, 0.12, 0.03); },
    lunge() { noise(0.14, 'bandpass', 2600, 0.12, 1.2, 0, 1400); tone('square', 260, 110, 0.09, 0.07, 0.06); noise(0.05, 'highpass', 3000, 0.12, 1, 0.07); },
    ring() { for (let i = 0; i < 9; i++) { tone('square', 1480, 1480, 0.045, 0.028, i * 0.075); tone('triangle', 1180, 1180, 0.045, 0.05, i * 0.075 + 0.037); } },
    static() { noise(0.7, 'highpass', 3000, 0.12); },
    // lizard: breathy hiss that sweeps down, with a little rattle
    hiss() { noise(0.7, 'highpass', 6500, 0.1, 0.7, 0, 2600); noise(0.25, 'bandpass', 4200, 0.05, 6, 0.1); },
    rip() { noise(0.25, 'bandpass', 1500, 0.25, 2); },
    bite() { tone('square', 220, 90, 0.09, 0.08); noise(0.06, 'bandpass', 1600, 0.16, 2); },
    // a mummy spinning up his bandages: a flutter that quickens; and a snake down its hole
    wraps() { for (let i = 0; i < 9; i++) noise(0.07, 'bandpass', 900 + i * 160, 0.09, 1.6, i * 0.085 - i * i * 0.0015); },
    rattle() { noise(0.9, 'highpass', 7000, 0.07, 0.7, 0, 3800); for (let i = 0; i < 12; i++) noise(0.03, 'bandpass', 5200, 0.06, 5, i * 0.06); },
    // Sobek Snaps: something big under the road, his jaws going shut, the river, and a long breath in
    rumble() { noise(1.0, 'lowpass', 160, 0.34, 1, 0, 90); tone('sine', 46, 38, 0.9, 0.2); },
    snap() { noise(0.05, 'bandpass', 2400, 0.3, 1.4); tone('square', 190, 70, 0.07, 0.12); noise(0.09, 'lowpass', 700, 0.24, 1, 0.02); },
    splash() { noise(0.9, 'bandpass', 1100, 0.22, 0.6, 0, 380); noise(0.5, 'highpass', 3600, 0.07, 0.7, 0.08); },
    gulp() { noise(3.0, 'bandpass', 420, 0.2, 1.1, 0, 1500); },
    // the desert cats: a soft whoosh as they spring, and a yowl (k: deeper for the queen)
    pounce(k) { noise(0.16, 'bandpass', 900 * (k || 1), 0.09, 1.2, 0, 2600 * (k || 1)); },
    yowl(k) { k = k || 1; voice(520 * k, 860 * k, 0.12, 0.09, 1500 * k); voice(860 * k, 400 * k, 0.3, 0.1, 1200 * k, 0.11); },
    thwack() { tone('sine', 160, 60, 0.12, 0.2); noise(0.06, 'bandpass', 2500, 0.15); },
    // drone crash: deep thump, crunchy debris, then a rumble tail
    boom() { tone('sine', 140, 28, 0.7, 0.3); noise(1.0, 'lowpass', 900, 0.32, 0.8, 0, 120); noise(0.3, 'bandpass', 2200, 0.1, 1.5, 0.05); },
    // Bella: a sassy two-syllable "bork"
    shout() { voice(380, 300, 0.09, 0.12, 900); voice(320, 250, 0.12, 0.11, 700, 0.1); },
    pop() { tone('sine', 700, 1400, 0.06, 0.07); noise(0.05, 'highpass', 2500, 0.08); },
    // a ricochet combo: a rising arpeggio, one note longer per hit, and a sparkle on top
    combo(n) {
        const notes = [523, 659, 784, 1047, 1319, 1568];
        const k = Math.min(n + 1, notes.length);
        for (let i = 0; i < k; i++) tone('square', notes[i], notes[i] * 1.02, 0.1, 0.05, i * 0.055);
        tone('triangle', 2093, 3136, 0.3, 0.045, k * 0.055);
        noise(0.12, 'highpass', 5000, 0.05, 1, k * 0.055);
    },
    // Hercules: a low, rumbly grumble
    grumble() { voice(150, 120, 0.22, 0.1, 500); voice(135, 105, 0.2, 0.08, 420, 0.18); },
    // boss
    bossShot() { tone('square', 700, 300, 0.12, 0.05); noise(0.08, 'bandpass', 1800, 0.06, 2); },
    bossHit() { tone('sawtooth', 220, 70, 0.4, 0.12); noise(0.3, 'bandpass', 900, 0.2, 1.5); tone('square', 880, 440, 0.18, 0.05, 0.05); },
    bossWarn() { tone('square', 880, 880, 0.08, 0.05); tone('square', 660, 660, 0.08, 0.05, 0.14); },
    bossRoar() { voice(110, 70, 0.9, 0.16, 380); noise(0.9, 'lowpass', 600, 0.14, 1, 0, 200); },
    // Squiggly Quagmire (placeholder until real recordings): ferret "dooks" -
    // quick high chirps with a pitch flick. mood: go | stretch | happy | ready | chat
    squiggly(mood) {
        const dook = (f, t, v) => { tone('triangle', f, f * 1.35, 0.045, v || 0.06, t, 0.004); tone('square', f * 2, f * 2.5, 0.03, 0.015, t, 0.004); };
        const r = () => 0.85 + Math.random() * 0.3;
        if (mood === 'go') { for (let i = 0; i < 6; i++) dook(1500 * r() + i * 90, i * 0.06); }
        else if (mood === 'stretch') { tone('triangle', 1300, 2300, 0.55, 0.05, 0, 0.03); tone('sine', 2600, 4200, 0.5, 0.015, 0.05); dook(2200, 0.6); }
        else if (mood === 'happy') { [0, 0.07, 0.14, 0.26, 0.33].forEach((t, i) => dook([1600, 1900, 1700, 2100, 2300][i] * r(), t)); }
        else if (mood === 'ready') { dook(1900, 0); dook(2300, 0.08); }
        else { const n = 3 + Math.floor(Math.random() * 5); let t = 0; for (let i = 0; i < n; i++) { dook(1300 + Math.random() * 1100, t, 0.05); t += 0.05 + Math.random() * 0.09; } }
    },
    // UI
    // Lady Allie: a soft rising "ooOOoo" as she ghosts, and a little sigh back
    ghost() { tone('sine', 420, 880, 0.35, 0.07); tone('triangle', 640, 1280, 0.3, 0.04, 0.05); noise(0.3, 'highpass', 5000, 0.04, 1, 0, 1500); },
    unghost() { tone('sine', 700, 380, 0.18, 0.05); },
    // BOO!: a gasp, then a big spooky "boo" that slides down
    boo() { noise(0.1, 'highpass', 3500, 0.08); voice(640, 760, 0.07, 0.12, 1400); voice(760, 260, 0.42, 0.15, 900, 0.07); tone('sine', 1100, 300, 0.45, 0.05, 0.07); },
    // Express Van horn, Night Watch alarm, Sorting Beam zap, a parcel thrown
    honk() { tone('square', 330, 320, 0.22, 0.07); tone('square', 415, 400, 0.22, 0.05); tone('square', 330, 320, 0.22, 0.07, 0.3); tone('square', 415, 400, 0.22, 0.05, 0.3); },
    alarm() { [0, 0.18, 0.36].forEach(t => tone('square', 1046, 784, 0.15, 0.05, t)); },
    beam() { tone('sawtooth', 160, 220, 0.5, 0.05); noise(0.5, 'bandpass', 2400, 0.05, 3); },
    toss() { noise(0.2, 'bandpass', 1800, 0.08, 1.5, 0, 600); },
    click() { tone('triangle', 900, 1200, 0.04, 0.04); },
    medal() { [0, 0.09, 0.18, 0.3].forEach((t, i) => tone('square', [784, 988, 1175, 1568][i], [784, 988, 1175, 1568][i], 0.14, 0.05, t)); },
    fanfare() { [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36], [784, 0.5], [1047, 0.62]].forEach(([f, t]) => tone('square', f, f, 0.14, 0.045, t)); },
};
