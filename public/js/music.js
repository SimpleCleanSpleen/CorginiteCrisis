// Soundtrack: songs by Luna (assets/*.m4a), looped gaplessly with WebAudio. All of them are
// listed in the credits (index.html), including ones not used in a level yet.
//   "Hope Is Somewhere"     - the main menu
//   "I Sense Evil"          - Super Corg's daytime theme (and any other day/dusk run)
//   "Credits"               - the end credits
//   "Reptiles"              - creepy night missions (level 2)
//   "Bring On the Mailmen"  - the boss battle
//   "Spectre of the Crown"  - Lady Allie's daytime theme
//   "Grumpy"                - Hercules' daytime theme
//   "Certified Badass"      - Barky Bella's daytime theme
//   "Forces"                - level 12
//   "Level complete"        - the results card after a win, carrying on into the cutscene
//   "Old Memories"          - was the mummies' night (level 15), which now has the hero's own theme; not in a level
//   "Limbo"                 - kept for hell (not built yet)
//   "Spelunking"            - planned for the cave crystal boss fight
//   "Gardens of Forever"    - the desert by day (levels 13 and 16)
//   "Mischievous"           - the queen of the cats (level 14)
//   "He's Right Behind Me, Isn't He?" - the long desert night (level 17)
//   "Dog Powerrrr"          - Sobek Snaps (level 18)
// Each loops on its exact musical length (the files carry a few ms of encoder
// padding at the end that would cause a hiccup).
//
// The original synthesized chiptune tracks below are kept only as a fallback in
// case a song can't be loaded or decoded:
//   day   - upbeat street chase (levels 1, 3, 5 and the menu)
//   night - slow, creepy music-box theme for night missions (level 2+)
//   dusk  - sassy, swung groove for Barky Bella (level 4)
//   boss  - driving minor-key battle theme (level 6)
//   herc  - a grumpy old-timey ragtime shuffle for Hercules (level 7)
import { getCtx } from './sfx.js';
import { getItem, setItem } from './storage.js';

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const NOTE_IDX = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11, Bb: 10, Eb: 3, Ab: 8 };
function nm(tok) { // "C#5" -> midi
    const m = tok.match(/^([A-G][#b]?)(-?\d)$/);
    return 12 * (parseInt(m[2], 10) + 1) + NOTE_IDX[m[1]];
}
// "E5 . G5 - C6" one token per eighth note: note, "-" hold, "." rest  -> [{step, midi, len}]
function melody(str, stepsPerTok) {
    const out = [];
    const toks = str.trim().split(/\s+/);
    let cur = null;
    toks.forEach((t, i) => {
        const step = i * stepsPerTok;
        if (t === '-') { if (cur) cur.len += stepsPerTok; return; }
        cur = null;
        if (t === '.') return;
        cur = { step, midi: nm(t), len: stepsPerTok };
        out.push(cur);
    });
    return out;
}

const CH = {
    C: [60, 64, 67], Am: [57, 60, 64], F: [53, 57, 60], G: [55, 59, 62],
    Dm: [50, 53, 57], E: [52, 56, 59], Bdim: [47, 50, 53], Aaug: [57, 61, 65],
    Dm7: [50, 53, 57, 60], G7: [55, 59, 62, 65], Bbmaj7: [46, 50, 53, 57], A7: [57, 61, 64, 67],
    Em: [52, 55, 59], B: [47, 51, 54], D: [50, 54, 57], D7: [50, 54, 57, 60], C7: [48, 52, 55, 58], Cm: [48, 51, 55],
};

export const TRACKS = {
    day: {
        bpm: 134, bars: 8, swing: 0, vol: 0.9,
        chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G'],
        lead: melody(`E5 . G5 . C6 - B5 A5   G5 - E5 . A5 - - .   F5 . A5 . C6 - D6 C6   B5 - G5 . D6 - - .
                      E6 - D6 C6 B5 - C6 .   A5 - E5 . A5 B5 C6 .  D6 - C6 A5 F5 - A5 .   G5 - A5 B5 D6 - - .`, 2),
        leadWave: 'square', leadVol: 0.12,
        bass: (bar, step, root) => step % 2 === 0 ? (step % 4 === 0 ? root - 24 : root - 12) : null,
        arp: (bar, step, ch) => ch[(step / 2 | 0) % ch.length] + 12,
        arpEvery: 2, arpVol: 0.035,
        drums: (bar, step) => ({ kick: step === 0 || step === 8 || (step === 10 && bar % 2), snare: step === 4 || step === 12, hat: step % 2 === 0 }),
    },
    night: {
        bpm: 76, bars: 8, swing: 0, vol: 1,
        chords: ['Am', 'Am', 'F', 'E', 'Dm', 'Bdim', 'F', 'E'],
        // slow descending chromatic line under the music box - unsettling
        lead: melody(`A5 - - - - - - -   - - - - - - - -   G#5 - - - - - - -   G5 - - - - - - -
                      F#5 - - - - - - -  F5 - - - - - - -   E5 - - - - - - -    D#5 - - - E5 - - -`, 2),
        leadWave: 'square', leadVol: 0.035, leadDetune: 14, leadVibrato: 22,
        bass: (bar, step, root) => step === 0 ? root - 24 : null, bassLen: 16, bassWave: 'sine', bassVol: 0.16,
        // music-box arpeggio, with a tritone that sneaks in every other bar
        arp: (bar, step, ch) => {
            const pat = [0, 2, 1, 2, 0, 2, 1, 3];
            const i = pat[(step / 2 | 0) % 8];
            if (i === 3) return bar % 2 ? ch[0] + 30 : ch[2] + 24;
            return ch[i] + 24;
        },
        arpEvery: 2, arpVol: 0.07, arpWave: 'bell',
        drums: (bar, step) => ({ heart: step === 0 || step === 3, tick: step % 4 === 0 && bar % 2 === 1, wind: step === 0 && bar % 4 === 0 }),
    },
    dusk: {
        bpm: 108, bars: 8, swing: 0.18, vol: 0.9,
        chords: ['Dm7', 'Dm7', 'G7', 'G7', 'Bbmaj7', 'A7', 'Dm7', 'Dm7'],
        lead: melody(`A5 . . C6 D6 . C6 A5   G5 . F5 . D5 . . .   B5 . . D6 F6 . D6 B5   A5 . G5 . F5 . . .
                      F5 . A5 . D6 - C6 .   C#6 - A5 . E6 - - .   D6 . C6 A5 G5 . F5 .  D5 - - . . . . .`, 2),
        leadWave: 'square', leadVol: 0.09, leadDuty: true,
        bass: (bar, step, root) => [0, 3, 6, 8, 10, 13].includes(step) ? root - 12 + ([0, 12, 7, 0, 10, 12][[0, 3, 6, 8, 10, 13].indexOf(step)]) : null,
        bassWave: 'square', bassVol: 0.07,
        stabs: (bar, step) => step === 4 || step === 12 || (step === 14 && bar % 2),
        drums: (bar, step) => ({ kick: step === 0 || step === 7 || step === 10, snare: step === 4 || step === 12, hat: true, hatAccent: step % 4 === 2 }),
    },
    boss: {
        bpm: 152, bars: 8, swing: 0, vol: 0.85,
        chords: ['Em', 'Em', 'C', 'D', 'Em', 'Em', 'C', 'B'],
        lead: melody(`E5 . E5 G5 B5 . A5 G5   F#5 . E5 . B4 - - .   C6 . B5 A5 G5 . E5 .   F#5 - G5 . A5 - - .
                      E6 . D6 B5 C6 . B5 G5   A5 . G5 . E5 - - .   C6 . D6 . E6 - D6 C6   B5 - - . D#5 - - .`, 2),
        leadWave: 'square', leadVol: 0.1,
        bass: (bar, step, root) => step % 2 === 0 ? root - 24 + (step % 8 === 6 ? 12 : 0) : null, bassWave: 'sawtooth', bassVol: 0.09,
        arp: (bar, step, ch) => ch[(step / 2 | 0) % ch.length] + 24, arpEvery: 2, arpVol: 0.025,
        drums: (bar, step) => ({ kick: step % 4 === 0 || step === 14, snare: step === 4 || step === 12 || (bar % 4 === 3 && step >= 13), hat: true, hatAccent: step % 2 === 0 }),
    },
    herc: {
        bpm: 116, bars: 8, swing: 0.22, vol: 0.85,
        chords: ['C', 'C', 'A7', 'A7', 'D7', 'G7', 'C', 'G7'],
        lead: melody(`E5 . G5 C6 . A5 G5 .   E5 . D5 . C5 - - .   C#5 . E5 A5 . G5 E5 .   C#5 . D5 E5 - - - .
                      F#5 . A5 D6 . C6 A5 .  G5 . F5 . D5 - B4 .   C5 . E5 G5 C6 . B5 A5   G5 - - . . . . .`, 2),
        leadWave: 'triangle', leadVol: 0.13,
        // oom-pah: low root on the beat, chord stab on the off-beat
        bass: (bar, step, root) => step % 4 === 0 ? root - 24 + (step % 8 === 4 ? 7 : 0) : null, bassWave: 'triangle', bassVol: 0.2,
        stabs: (bar, step) => step % 4 === 2,
        drums: (bar, step) => ({ kick: step % 8 === 0, snare: step % 8 === 4, hat: step % 4 === 2, tick: step === 14 }),
    },
};

const SONGS = {
    evil: { url: 'assets/I sense evil.m4a', len: 33 },
    reptiles: { url: 'assets/Reptiles.m4a', len: 48 },
    mailmen: { url: 'assets/Bring on the mailmen.m4a', len: 64 },
    spectre: { url: 'assets/Spectre of the Crown.m4a', len: 50.5 },
    credits: { url: 'assets/Credits.m4a', len: 64 },
    forces: { url: 'assets/Forces.m4a', len: 40 },
    grumpy: { url: 'assets/Grumpy.m4a', len: 68 },
    hope: { url: 'assets/Hope is somewhere.m4a', len: 64 },
    badass: { url: 'assets/Certified Badass.m4a', len: 24.96 }, // 13 bars at 125 bpm; the file ends on a silent bar
    levelComplete: { url: 'assets/Level complete.m4a', len: 32 },
    gardens: { url: 'assets/Gardens of forever.m4a', len: 64 },
    mischievous: { url: 'assets/Mischievous.m4a', len: 72 },
    behindMe: { url: 'assets/Hes right behind me.m4a', len: 49.92 },       // 26 bars at 125 bpm
    dogPower: { url: 'assets/Dog powerrrr.m4a', len: 32 },
    // in the game's files but not played anywhere yet, so not preloaded
    oldMemories: { url: 'assets/Old memories.m4a', len: 64, later: true },
    limbo: { url: 'assets/Limbo.m4a', len: 64, later: true },              // Luna: "for somewhere in hell"
};
const SONG_FOR = { menu: 'hope', levelComplete: 'levelComplete', limbo: 'limbo', corgiDay: 'evil', day: 'evil', dusk: 'evil', herc: 'grumpy', credits: 'credits', night: 'reptiles', boss: 'mailmen', allieDay: 'spectre', bellaDay: 'badass', forces: 'forces', desert: 'gardens', sphynx: 'mischievous', memories: 'oldMemories', behind: 'behindMe', sobek: 'dogPower' };
const SONG_GAIN = 0.9;

class Music {
    constructor() {
        this.track = null;
        this.name = null;
        this.timer = null;
        this.muted = getItem('cc3d_music_muted') === '1';
        this.volume = 0.7;
        this.out = null;
    }
    ensureOut(ctx) {
        if (!this.out) {
            this.out = ctx.createGain();
            this.out.gain.value = this.level();
            const comp = ctx.createDynamicsCompressor();
            this.out.connect(comp); comp.connect(ctx.destination);
            const len = ctx.sampleRate * 2;
            this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
            const d = this.noise.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        }
    }
    // start fetching (and, once there's an audio context, decoding) every song
    preload() {
        for (const k of Object.keys(SONGS)) {
            const song = SONGS[k];
            if (song.later) continue;
            if (!song.bytes) { song.bytes = fetch(encodeURI(song.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }); song.bytes.catch(() => {}); }
        }
    }
    loadSong(key) {
        const song = SONGS[key];
        if (!song.bytes) song.bytes = fetch(encodeURI(song.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
        if (song.buffer) return song.buffer;
        const ctx = getCtx();
        if (!ctx) return Promise.reject(new Error('no audio'));
        song.buffer = song.bytes.then(ab => new Promise((res, rej) => {
            // older Safari only has the callback form
            const p = ctx.decodeAudioData(ab.slice(0), res, rej);
            if (p && p.then) p.then(res, rej);
        })).then(buf => {
            // loop from the first audible sample, for exactly the song's length
            const d = buf.getChannelData(0);
            let first = 0;
            while (first < d.length && first < buf.sampleRate && Math.abs(d[first]) < 0.002) first++;
            song.loopStart = first / buf.sampleRate;
            song.loopEnd = Math.min(buf.duration, song.loopStart + song.len);
            return buf;
        });
        song.buffer.catch(() => { song.failed = true; });
        return song.buffer;
    }
    // a decoded song takes about 25 MB: keep only the one playing; the others are decoded again from their small files when they're next needed
    forget(playing) {
        for (const k of Object.keys(SONGS)) if (k !== playing && !SONGS[k].failed) SONGS[k].buffer = null;
    }
    play(name) {
        const key = SONG_FOR[name];
        if (key && !SONGS[key].failed) {
            // the same song under another name (day -> dusk) just keeps playing
            if (this.songKey === key && (this.src || this.loading)) { this.name = name; return; }
            this.stop();
            const ctx = getCtx();
            if (!ctx) return;
            this.ensureOut(ctx);
            this.name = name; this.songKey = key; this.loading = true;
            this.loadSong(key).then(() => {
                if (this.songKey !== key) return;
                this.loading = false;
                this.forget(key);
                if (!this.paused) this.startSong(0);
            }, () => {
                if (this.songKey !== key) return;
                this.loading = false; this.songKey = null; this.name = null;
                this.play(name);   // falls back to the synth version
            });
            return;
        }
        if (this.name === name && this.timer) return;
        this.stop();
        const ctx = getCtx();
        if (!ctx) return;
        this.ensureOut(ctx);
        this.name = name;
        this.track = TRACKS[name] || TRACKS.day;
        this.step = 0;
        this.nextTime = ctx.currentTime + 0.08;
        this.timer = setInterval(() => this.schedule(), 25);
    }
    startSong(offset) {
        const ctx = getCtx();
        const song = SONGS[this.songKey];
        song.buffer.then(buf => {
            if (this.src || this.paused || SONGS[this.songKey] !== song) return;
            if (!this.songOut) { this.songOut = ctx.createGain(); this.songOut.connect(ctx.destination); }
            this.songOut.gain.value = this.level() * SONG_GAIN;
            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.loop = true; src.loopStart = song.loopStart; src.loopEnd = song.loopEnd;
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.0001, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 0.25);
            src.connect(g); g.connect(this.songOut);
            const at = song.loopStart + (offset || 0);
            src.start(ctx.currentTime + 0.02, at);
            this.src = src; this.srcGain = g;
            this.srcT0 = ctx.currentTime + 0.02 - (offset || 0);
        });
    }
    songPos() {
        const song = SONGS[this.songKey], ctx = getCtx();
        if (!song || !ctx) return 0;
        return ((ctx.currentTime - this.srcT0) % song.len + song.len) % song.len;
    }
    stopSong(fade) {
        if (!this.src) return;
        const ctx = getCtx(), src = this.src, g = this.srcGain;
        this.src = null; this.srcGain = null;
        try {
            g.gain.setTargetAtTime(0.0001, ctx.currentTime, fade ? 0.12 : 0.01);
            src.stop(ctx.currentTime + (fade ? 0.6 : 0.05));
        } catch (e) { /* already stopped */ }
    }
    stop() {
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
        this.stopSong(true);
        this.songKey = null; this.loading = false; this.songOffset = 0;
        this.name = null;
        this.paused = false;
    }
    // pause keeps the place in the song; resume picks up from the same spot
    pause() {
        if (this.songKey) {
            if (this.paused) return;
            this.songOffset = this.src ? this.songPos() : 0;
            this.stopSong(false);
            this.paused = true;
            return;
        }
        if (!this.timer) return;
        clearInterval(this.timer);
        this.timer = null;
        this.paused = true;
        if (this.out) this.out.gain.setTargetAtTime(0, getCtx().currentTime, 0.03);
    }
    resume() {
        if (this.songKey) {
            if (!this.paused) return;
            this.paused = false;
            if (!this.loading) this.startSong(this.songOffset || 0);
            return;
        }
        if (!this.paused || !this.track) { this.paused = false; return; }
        const ctx = getCtx();
        this.paused = false;
        this.nextTime = ctx.currentTime + 0.06;
        if (this.out) this.out.gain.setTargetAtTime(this.level(), ctx.currentTime, 0.03);
        this.timer = setInterval(() => this.schedule(), 25);
    }
    toggleMute() {
        this.muted = !this.muted;
        setItem('cc3d_music_muted', this.muted ? '1' : '0');
        if (this.out) this.out.gain.value = this.level();
        if (this.songOut) this.songOut.gain.value = this.level() * SONG_GAIN;
        return this.muted;
    }
    level() { return this.muted ? 0 : 0.8 * this.volume; }
    setVolume(v) {
        this.volume = Math.max(0, Math.min(1, v));
        if (this.out && !this.paused) this.out.gain.value = this.level();
        if (this.songOut) this.songOut.gain.value = this.level() * SONG_GAIN;
    }
    schedule() {
        const ctx = getCtx();
        if (!ctx || !this.track) return;
        const tr = this.track;
        const stepDur = 60 / tr.bpm / 4;
        while (this.nextTime < ctx.currentTime + 0.15) {
            const total = tr.bars * 16;
            const s = this.step % total;
            const bar = (s / 16) | 0, step = s % 16;
            const swingOff = tr.swing && step % 2 === 1 ? stepDur * tr.swing : 0;
            this.playStep(ctx, tr, bar, step, s, this.nextTime + swingOff, stepDur);
            this.nextTime += stepDur;
            this.step++;
        }
    }
    voice(ctx, t, freq, dur, wave, vol, opts) {
        opts = opts || {};
        const g = ctx.createGain();
        g.connect(this.out);
        const peak = vol * (this.track.vol || 1);
        const atk = opts.attack || 0.005;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(peak, t + atk);
        if (wave === 'bell') {
            g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, 0.9));
        } else {
            g.gain.setValueAtTime(peak, t + Math.max(atk, dur * 0.7));
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur + (opts.release || 0.06));
        }
        const end = t + Math.max(dur, wave === 'bell' ? 0.9 : 0) + 0.2;
        const oscs = [];
        const mk = (type, detune, mult) => {
            const o = ctx.createOscillator();
            o.type = type; o.frequency.value = freq * (mult || 1); o.detune.value = detune || 0;
            o.connect(g); o.start(t); o.stop(end); oscs.push(o);
            return o;
        };
        if (wave === 'bell') { mk('sine', 0, 1); mk('sine', 7, 2.01); mk('triangle', -5, 3); }
        else {
            mk(wave, 0);
            if (opts.detune) mk(wave, opts.detune);
        }
        if (opts.vibrato) {
            const lfo = ctx.createOscillator(), lg = ctx.createGain();
            lfo.frequency.value = 5.2; lg.gain.value = opts.vibrato;
            lfo.connect(lg); oscs.forEach(o => lg.connect(o.detune));
            lfo.start(t); lfo.stop(end);
        }
    }
    drum(ctx, t, kind, accent) {
        const g = ctx.createGain(); g.connect(this.out);
        const v = this.track.vol || 1;
        if (kind === 'kick' || kind === 'heart') {
            const o = ctx.createOscillator(); o.type = 'sine';
            o.frequency.setValueAtTime(kind === 'heart' ? 90 : 140, t);
            o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
            g.gain.setValueAtTime((kind === 'heart' ? 0.35 : 0.5) * v, t);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
            o.connect(g); o.start(t); o.stop(t + 0.25);
            return;
        }
        const src = ctx.createBufferSource(); src.buffer = this.noise;
        const f = ctx.createBiquadFilter();
        let dur = 0.05, vol = 0.05;
        if (kind === 'snare') { f.type = 'bandpass'; f.frequency.value = 1800; dur = 0.14; vol = 0.16; }
        else if (kind === 'hat') { f.type = 'highpass'; f.frequency.value = 7000; dur = accent ? 0.06 : 0.03; vol = accent ? 0.06 : 0.035; }
        else if (kind === 'tick') { f.type = 'highpass'; f.frequency.value = 5000; dur = 0.02; vol = 0.05; }
        else if (kind === 'wind') { f.type = 'lowpass'; f.frequency.value = 500; dur = 3.5; vol = 0.05; }
        src.connect(f); f.connect(g);
        if (kind === 'wind') { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * v, t + 1.6); g.gain.linearRampToValueAtTime(0.0001, t + dur); }
        else { g.gain.setValueAtTime(vol * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
        src.start(t, Math.random()); src.stop(t + dur + 0.05);
    }
    playStep(ctx, tr, bar, step, s, t, stepDur) {
        const ch = CH[tr.chords[bar]];
        const root = ch[0];
        for (const n of tr.lead) {
            if (n.step === s) this.voice(ctx, t, mtof(n.midi), n.len * stepDur, tr.leadWave, tr.leadVol, { detune: tr.leadDetune, vibrato: tr.leadVibrato, attack: tr.leadVibrato ? 0.15 : 0.005 });
        }
        const b = tr.bass(bar, step, root);
        if (b != null) this.voice(ctx, t, mtof(b), (tr.bassLen || 1.6) * stepDur, tr.bassWave || 'triangle', tr.bassVol || 0.18, { vibrato: tr.bassLen ? 10 : 0 });
        if (tr.arp && step % tr.arpEvery === 0) this.voice(ctx, t, mtof(tr.arp(bar, step, ch)), stepDur * 1.5, tr.arpWave || 'square', tr.arpVol, {});
        if (tr.stabs && tr.stabs(bar, step)) ch.forEach(m => this.voice(ctx, t, mtof(m + 12), stepDur * 0.9, 'square', 0.03, {}));
        const d = tr.drums(bar, step);
        for (const k of ['kick', 'snare', 'hat', 'heart', 'tick', 'wind']) if (d[k]) this.drum(ctx, t, k, d.hatAccent);
    }
}

export const music = new Music();
