// Small props used by the landmark buildings.
import * as THREE from 'three';
import { G, S, B, Cy, Co, Tor, Rod, shade } from './toon.js';
import { meshy } from './meshy.js';

const BROWN = 0x8D4645;

function wheel(parent, x, y, z, r) {
    const w = G(parent, x, y, z);
    const t = Cy(w, 0x3A2A2A, r, r, 12, 0, 0, 0, 18); t.rotation.x = Math.PI / 2;
    const h = Cy(w, 0xE8D8C0, r * 0.5, r * 0.5, 13, 0, 0, 0, 14); h.rotation.x = Math.PI / 2;
    return w;
}

// The orange delivery truck parked by the diner (cab facing the viewer's left)
export function buildTruck() {
    const made = meshy('dinertruck');
    if (made) return made;
    const g = new THREE.Group();
    const RED = 0xE07A5F, CREAM = 0xE8D8B0;
    B(g, CREAM, 120, 110, 90, 40, 75, 0);                // cargo box
    B(g, shade(CREAM, 0.9), 122, 8, 92, 40, 128, 0);
    B(g, RED, 70, 70, 86, -52, 52, 0);                   // cab
    const hood = B(g, RED, 40, 34, 82, -96, 36, 0); hood.rotation.z = 0.12;
    B(g, 0x3F8A78, 4, 32, 70, -87.5, 72, 0).rotation.z = -0.35; // windshield
    B(g, 0x3F8A78, 40, 26, 2, -52, 70, 43.5);            // side window
    for (let i = 0; i < 3; i++) B(g, 0xF6E3AA, 3, 3, 50, -116, 26 + i * 8, 0); // grille
    B(g, 0xF4D86A, 3, 8, 12, -116.5, 44, 30); B(g, 0xF4D86A, 3, 8, 12, -116.5, 44, -30);
    B(g, 0xC9CFAE, 8, 10, 90, -118, 14, 0);              // bumper
    wheel(g, -70, 18, 44, 18); wheel(g, 60, 18, 44, 18);
    wheel(g, -70, 18, -44, 18); wheel(g, 60, 18, -44, 18);
    return g;
}

export function buildVan(body, cab) {
    const g = new THREE.Group();
    B(g, body, 80, 46, 46, 10, 34, 0);
    B(g, cab, 34, 34, 44, -46, 28, 0);
    B(g, 0x3F8A78, 2, 14, 36, -63.5, 36, 0);
    wheel(g, -40, 11, 22, 10); wheel(g, 30, 11, 22, 10);
    return g;
}

export function buildCat(color, patch) {
    const g = new THREE.Group();
    const C = color || 0xB8B4C0;
    if (patch) { S(g, patch, 9, 13, 9, 7, 15, 0); S(g, patch, 6, 5, 7, 11, 38, 0); }   // bib and muzzle
    S(g, C, 14, 18, 12, 0, 18, 0);
    S(g, C, 11, 10, 10, 4, 40, 0);
    for (const s of [-1, 1]) { const e = Co(g, C, 4, 9, 2, 50, s * 6, 4); e.rotation.x = s * 0.25; S(g, 0x2E2A2A, 1.6, 1.6, 1.2, 12, 42, s * 4); }
    const tail = Cy(g, C, 2.5, 2, 26, -14, 8, 6); tail.rotation.z = 1.3;
    S(g, C, 6, 4, 5, 6, 3, 5); S(g, C, 6, 4, 5, 6, 3, -5);
    return g;
}

export function buildDog() {
    const g = new THREE.Group();
    const K = 0x2E2A2E;
    S(g, K, 14, 20, 12, 0, 22, 0);
    S(g, K, 10, 9, 9, 6, 46, 0);
    S(g, K, 8, 5, 6, 16, 43, 0);
    for (const s of [-1, 1]) { const e = S(g, K, 3, 8, 4, 2, 50, s * 8); e.rotation.x = s * 0.5; }
    B(g, 0xC9645A, 3, 3, 16, 6, 37, 0);
    Cy(g, K, 3, 3, 20, 8, 10, 6); Cy(g, K, 3, 3, 20, 8, 10, -6);
    const tail = Cy(g, K, 2, 1.5, 18, -14, 10, 0); tail.rotation.z = 1.1;
    return g;
}

export function buildPlantPot(parent, x, y, z) {
    const g = G(parent, x, y, z);
    Cy(g, 0xC9645A, 10, 8, 16, 0, 8, 0);
    S(g, 0x6E9A55, 14, 14, 12, 0, 22, 0);
    for (let i = 0; i < 4; i++) { const l = S(g, 0x8DB06A, 4, 14, 3, Math.cos(i * 1.6) * 8, 30, Math.sin(i * 1.6) * 8); l.rotation.z = Math.cos(i * 1.6) * 0.6; }
    return g;
}

export function buildCafeSet(parent, x, y, z) {
    const g = G(parent, x, y, z);
    Cy(g, 0x6E4A3A, 18, 18, 3, 0, 32, 0);
    Cy(g, 0x6E4A3A, 2, 2, 30, 0, 16, 0);
    for (const s of [-1, 1]) {
        const c = G(g, s * 26, 0, 0);
        B(c, 0x9B6A4E, 16, 3, 16, 0, 20, 0);
        B(c, 0x9B6A4E, 3, 22, 16, s * 8, 31, 0);
        for (const lx of [-6, 6]) B(c, 0x6E4A3A, 2, 20, 2, lx, 10, 6);
    }
    return g;
}
