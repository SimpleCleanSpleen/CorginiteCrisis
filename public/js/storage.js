// localStorage that never throws. In a cross-origin iframe (itch.io embeds,
// some privacy modes) touching localStorage can throw a SecurityError; we fall
// back to an in-memory copy so the game still runs (settings just won't persist).
const mem = new Map();
let ls = null;
try { ls = window.localStorage; const k = '__cc3d_probe'; ls.setItem(k, '1'); ls.removeItem(k); } catch (e) { ls = null; }

export function getItem(key) {
    if (ls) { try { return ls.getItem(key); } catch (e) { /* fall through */ } }
    return mem.has(key) ? mem.get(key) : null;
}
export function setItem(key, value) {
    mem.set(key, String(value));
    if (ls) { try { ls.setItem(key, String(value)); } catch (e) { /* quota / blocked */ } }
}
