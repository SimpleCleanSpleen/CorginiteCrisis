// Tiny synthesized sound effects (no audio files needed).
let ctx = null;
// shared AudioContext (also used by the music sequencer)
export function getCtx() {
    if (!ctx) {
        try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* autoplay blocked until a gesture */ } }
    return ctx;
}
function ac() {
    if (sfx.muted) return null;
    return getCtx();
}
function noiseBuf(a, dur) {
    const b = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
}
function env(a, node, vol, attack, decay) {
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, a.currentTime);
    g.gain.exponentialRampToValueAtTime(vol, a.currentTime + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + attack + decay);
    node.connect(g); g.connect(a.destination);
    return g;
}
function noise(dur, filterType, freq, vol, q) {
    const a = ac(); if (!a) return;
    const src = a.createBufferSource(); src.buffer = noiseBuf(a, dur);
    const f = a.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q || 1;
    src.connect(f); env(a, f, vol, 0.01, dur); src.start();
}
function tone(type, f0, f1, dur, vol) {
    const a = ac(); if (!a) return;
    const o = a.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, a.currentTime);
    o.frequency.exponentialRampToValueAtTime(f1, a.currentTime + dur);
    env(a, o, vol, 0.01, dur); o.start(); o.stop(a.currentTime + dur + 0.05);
}
export const sfx = {
    unlock() { ac(); },
    collect() { tone('square', 660, 1320, 0.12, 0.05); setTimeout(() => tone('square', 990, 1760, 0.1, 0.04), 70); },
    bone() { tone('triangle', 440, 880, 0.2, 0.08); },
    hurt() { tone('sawtooth', 300, 80, 0.3, 0.08); noise(0.15, 'lowpass', 900, 0.1); },
    sploot() { noise(0.25, 'lowpass', 500, 0.25); tone('sine', 180, 50, 0.3, 0.2); },
    crash() { noise(0.5, 'lowpass', 700, 0.3); },
    jump() { tone('sine', 300, 600, 0.12, 0.04); },
    dash() { noise(0.25, 'bandpass', 2200, 0.12, 0.8); },
    static() { noise(0.7, 'highpass', 3000, 0.12); },
    hiss() { noise(0.8, 'highpass', 4500, 0.12); },
    rip() { noise(0.25, 'bandpass', 1500, 0.25, 2); },
    bite() { tone('square', 200, 90, 0.1, 0.08); noise(0.08, 'bandpass', 1200, 0.15); },
    thwack() { tone('sine', 160, 60, 0.12, 0.2); noise(0.06, 'bandpass', 2500, 0.15); },
    boom() { noise(0.9, 'lowpass', 400, 0.35); tone('sine', 120, 30, 0.6, 0.25); },
};
