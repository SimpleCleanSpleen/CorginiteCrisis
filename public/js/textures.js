// Procedurally drawn canvas textures (logos, decals, facades, sky...)
import * as THREE from 'three';
import { pictureCanvas } from './lite.js';

const OUT = '#8D4645';
const cache = new Map();

function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return [c, c.getContext('2d')];
}
function tex(c, opts) {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    if (opts && opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    return t;
}
function memo(key, fn) {
    if (!cache.has(key)) cache.set(key, fn());
    return cache.get(key);
}

// The lizard-head logo of the "postal service" (the artist's logo image, with a
// drawn fallback in case it hasn't loaded)
let logoImg = null;
export function preloadLogo() {
    return new Promise((res) => {
        const im = new Image();
        im.onload = () => { logoImg = im; res(); };
        im.onerror = () => res();
        im.src = 'assets/lizard_logo.png';
    });
}
export function drawLizardLogo(ctx, x, y, w, h, bg, fg) {
    if (logoImg) { ctx.drawImage(logoImg, x, y, w, h); return; }
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = fg || '#F3E2AE';
    ctx.beginPath();
    ctx.moveTo(w * 0.1, 0); ctx.lineTo(w, 0); ctx.lineTo(w * 0.9, h); ctx.lineTo(0, h); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = bg || '#5E8C7C';
    const p = w * 0.06;
    ctx.beginPath();
    ctx.moveTo(w * 0.1 + p, p); ctx.lineTo(w - p, p); ctx.lineTo(w * 0.9 - p, h - p); ctx.lineTo(p, h - p); ctx.closePath();
    ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = fg || '#F3E2AE';
    ctx.beginPath();
    ctx.moveTo(w * 0.12, h * 1.05);
    ctx.quadraticCurveTo(w * 0.18, h * 0.42, w * 0.46, h * 0.36);
    ctx.bezierCurveTo(w * 0.62, h * 0.18, w * 0.84, h * 0.24, w * 0.95, h * 0.44);
    ctx.lineTo(w * 0.72, h * 0.56);
    ctx.quadraticCurveTo(w * 0.5, h * 0.56, w * 0.44, h * 1.05);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = bg || '#5E8C7C';
    ctx.beginPath(); ctx.ellipse(w * 0.7, h * 0.36, w * 0.035, h * 0.05, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = bg || '#5E8C7C'; ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.beginPath(); ctx.moveTo(w * 0.94, h * 0.45); ctx.lineTo(w * 0.62, h * 0.47); ctx.stroke();
    ctx.restore();
    ctx.restore();
}

export function lizardLogoTex() {
    return memo('logo', () => {
        const [c, ctx] = canvas(256, 192);
        drawLizardLogo(ctx, 8, 8, 240, 176);
        return tex(c);
    });
}

// The same on a cream badge, for a cap that has no panel of its own
export function logoBadgeTex() {
    return memo('badge', () => {
        const [c, ctx] = canvas(256, 184);
        ctx.fillStyle = '#F7E3A9'; ctx.strokeStyle = '#8D4645'; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.roundRect(5, 5, 246, 174, 34); ctx.fill(); ctx.stroke();
        drawLizardLogo(ctx, 24, 27, 208, 130);
        return tex(c);
    });
}

// Parcel straps for the tied-up drone, wrapped over a side of it
export function strapsTex() {
    return memo('straps', () => {
        const [c, ctx] = canvas(256, 128);
        ctx.strokeStyle = '#A0554C'; ctx.lineWidth = 13;
        for (const [a, b, d, e] of [[0, 68, 256, 68], [128, 0, 128, 128], [58, 0, 198, 128], [198, 0, 58, 128]]) { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(d, e); ctx.stroke(); }
        return tex(c);
    });
}

// Drone box decals, one per variant (1a..1e, 3, 4)
export function droneDecalTex(variant) {
    return memo('drone' + variant, () => {
        const [c, ctx] = canvas(256, 192);
        ctx.clearRect(0, 0, 256, 192);
        drawLizardLogo(ctx, 18, 22, 220, 150);
        ctx.lineCap = 'round';
        if (variant === 'b') { // red vandal paint
            ctx.strokeStyle = 'rgba(190,70,60,0.92)'; ctx.lineWidth = 16;
            ctx.beginPath(); ctx.arc(128, 96, 62, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(84, 140); ctx.lineTo(172, 52); ctx.stroke();
        } else if (variant === 'd' || variant === 'e') { // sticker circles
            const col = variant === 'd' ? 'rgba(150,180,120,0.9)' : 'rgba(240,215,120,0.92)';
            ctx.strokeStyle = col; ctx.lineWidth = 14;
            ctx.beginPath(); ctx.arc(128, 96, 64, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(86, 138); ctx.lineTo(170, 54); ctx.stroke();
        }
        return tex(c);
    });
}

export function envelopeTex() {
    return memo('env', () => {
        const [c, ctx] = canvas(256, 176);
        ctx.fillStyle = '#F6E3AA'; ctx.fillRect(0, 0, 256, 176);
        ctx.strokeStyle = OUT; ctx.lineWidth = 8; ctx.strokeRect(4, 4, 248, 168);
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(6, 8); ctx.lineTo(128, 100); ctx.lineTo(250, 8); ctx.stroke();
        ctx.fillStyle = '#DA6A5C';
        ctx.beginPath(); ctx.arc(128, 100, 30, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#F6B9A0';
        ctx.beginPath(); ctx.ellipse(128, 108, 11, 9, 0, 0, Math.PI * 2); ctx.fill();
        [[-13, -6], [-5, -14], [5, -14], [13, -6]].forEach(([dx, dy]) => {
            ctx.beginPath(); ctx.arc(128 + dx, 100 + dy, 4.5, 0, Math.PI * 2); ctx.fill();
        });
        return tex(c);
    });
}

export function tennisTex() {
    return memo('tennis', () => {
        const [c, ctx] = canvas(256, 128);
        ctx.fillStyle = '#CDEB3C'; ctx.fillRect(0, 0, 256, 128);
        for (let i = 0; i < 400; i++) {
            ctx.fillStyle = `rgba(255,255,200,${Math.random() * 0.25})`;
            ctx.fillRect(Math.random() * 256, Math.random() * 128, 2, 2);
        }
        ctx.strokeStyle = '#FFFBEA'; ctx.lineWidth = 7;
        ctx.beginPath();
        for (let x = 0; x <= 256; x += 2) {
            const y = 64 + Math.sin(x / 256 * Math.PI * 4) * 34;
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        return tex(c);
    });
}

export function blobShadowTex() {
    return memo('shadow', () => {
        const [c, ctx] = canvas(128, 128);
        const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
        g.addColorStop(0, 'rgba(90,40,40,0.55)');
        g.addColorStop(0.6, 'rgba(90,40,40,0.3)');
        g.addColorStop(1, 'rgba(90,40,40,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
        return tex(c);
    });
}

export function glowTex(color) {
    return memo('glow' + color, () => {
        const [c, ctx] = canvas(128, 128);
        const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
        g.addColorStop(0, color);
        g.addColorStop(0.35, color.replace(/,[\d.]+\)$/, ',0.35)'));
        g.addColorStop(1, color.replace(/,[\d.]+\)$/, ',0)'));
        ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
        return tex(c);
    });
}

export function skyTex(theme) {
    return memo('sky' + theme, () => {
        const [c, ctx] = canvas(8, 512);
        const g = ctx.createLinearGradient(0, 0, 0, 512);
        if (theme === 'dusk') {
            g.addColorStop(0, '#4A3E6E'); g.addColorStop(0.5, '#C9707A'); g.addColorStop(1, '#F4B57A');
        } else if (theme === 'night') {
            g.addColorStop(0, '#141A33'); g.addColorStop(0.55, '#2A2A55'); g.addColorStop(1, '#5A3F66');
        } else {
            g.addColorStop(0, '#B9D2B8'); g.addColorStop(0.55, '#E6E6BE'); g.addColorStop(1, '#F7DDB0');
        }
        ctx.fillStyle = g; ctx.fillRect(0, 0, 8, 512);
        const t = tex(c);
        return t;
    });
}

export function roadTex() {
    return memo('road', () => {
        const [c, ctx] = canvas(512, 512);
        ctx.fillStyle = '#CF9579'; ctx.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 1600; i++) {
            ctx.fillStyle = `rgba(160,90,80,${Math.random() * 0.12})`;
            ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
        }
        // dashed lane line across the middle
        ctx.fillStyle = '#EDB58F';
        ctx.fillRect(40, 236, 200, 40);
        return tex(c, { repeat: true });
    });
}

export function sidewalkTex() {
    return memo('sidewalk', () => {
        const [c, ctx] = canvas(256, 256);
        ctx.fillStyle = '#E8BE98'; ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = 'rgba(168,98,89,0.55)'; ctx.lineWidth = 4;
        ctx.strokeRect(0, 0, 256, 256);
        ctx.beginPath(); ctx.moveTo(128, 0); ctx.lineTo(128, 256); ctx.stroke();
        return tex(c, { repeat: true });
    });
}

// Generic building facade. Returns {map, emissive} pair; emissive lights windows at night.
const FACADES = [
    { wall: '#D9846E', trim: '#A8574F', win: '#6F9C8C' },
    { wall: '#E7C08A', trim: '#B0705A', win: '#7FA79A' },
    { wall: '#C9B48E', trim: '#8D6A55', win: '#6A8F84' },
    { wall: '#B9C3A0', trim: '#7E8D6B', win: '#5E8579' },
    { wall: '#E4A082', trim: '#BA5851', win: '#7FA79A' },
    { wall: '#C97062', trim: '#8D4645', win: '#88AC9C' },
    { wall: '#D8C5A0', trim: '#A07B5E', win: '#6E9486' },
    { wall: '#9FA9B5', trim: '#6B7280', win: '#C9D6CF' },
];
export const FACADE_COUNT = FACADES.length;
// Facades come in many sizes, so they're counted: each building that uses one
// calls releaseFacade(key) when it scrolls away, and the last one out frees the
// textures. (Keeping them all forever ran iPhones out of memory within minutes.)
const facadeRefs = new Map();
export function releaseFacade(key) {
    const n = (facadeRefs.get(key) || 0) - 1;
    if (n > 0) { facadeRefs.set(key, n); return; }
    facadeRefs.delete(key);
    const f = cache.get(key);
    if (f) { f.map.dispose(); f.emissive.dispose(); cache.delete(key); }
}
export function facadeTex(idx, cols, rows, seed) {
    const key = `fac${idx}_${cols}_${rows}_${seed}`;
    facadeRefs.set(key, (facadeRefs.get(key) || 0) + 1);
    return memo(key, () => {
        const f = FACADES[idx % FACADES.length];
        const cw = 64, rh = 72;
        const W = cols * cw + 24, H = rows * rh + 24;
        const [c, ctx] = pictureCanvas(W, H);
        const [e, ectx] = pictureCanvas(W, H);
        ctx.fillStyle = f.wall; ctx.fillRect(0, 0, W, H);
        ectx.fillStyle = '#000'; ectx.fillRect(0, 0, W, H);
        // subtle horizontal floor bands
        ctx.fillStyle = 'rgba(0,0,0,0.05)';
        for (let r = 0; r < rows; r++) ctx.fillRect(0, 12 + r * rh + rh - 8, W, 6);
        let s = seed * 9301 + 49297;
        const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
        const style = idx % 3;
        for (let r = 0; r < rows; r++) {
            for (let col = 0; col < cols; col++) {
                const x = 12 + col * cw + 12, y = 12 + r * rh + 14;
                const ww = style === 1 ? cw - 18 : cw - 26, wh = style === 2 ? rh - 34 : rh - 28;
                ctx.fillStyle = f.trim; ctx.fillRect(x - 4, y - 4, ww + 8, wh + 8);
                ctx.fillStyle = f.win; ctx.fillRect(x, y, ww, wh);
                ctx.fillStyle = 'rgba(255,255,255,0.18)';
                ctx.fillRect(x + 4, y + 4, ww * 0.3, wh - 8);
                if (rnd() < 0.45) {
                    const warm = ['#FFD98A', '#FFE7A8', '#F7C873', '#FFF0C0'][Math.floor(rnd() * 4)];
                    ectx.fillStyle = warm; ectx.fillRect(x, y, ww, wh);
                }
            }
        }
        ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6);
        const map = tex(c), emissive = tex(e);
        return { key, map, emissive, wall: f.wall, trim: f.trim };
    });
}

export function noiseTex() {
    return memo('noise', () => {
        const [c, ctx] = canvas(256, 256);
        const img = ctx.createImageData(256, 256);
        for (let i = 0; i < img.data.length; i += 4) {
            const v = Math.random() * 255;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        return c.toDataURL();
    });
}
