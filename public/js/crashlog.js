// Crash reports: when something breaks for a player, send a short report to
// Firestore (artifacts/corginitecrisis/public/data/crashes) so it can be fixed
// without anyone having to screenshot the red box. No personal details are sent:
// just the error, where in the game it happened, and the browser.
// If the player isn't signed in yet, reports wait on this device and go out later.
import { account, fb, onAccountChange } from './firebase.js';
import { getItem, setItem } from './storage.js';

export const BUILD = '2026-12-08b';
const sentThisSession = new Set();
let sentCount = 0;
let embedded = false;
try { embedded = window.self !== window.top; } catch (e) { embedded = true; }

function queue() { try { return JSON.parse(getItem('cc3d_crashq') || '[]') || []; } catch (e) { return []; } }
function saveQueue(q) { setItem('cc3d_crashq', JSON.stringify(q.slice(-5))); }

function col() {
    return fb.db ? fb.db.collection('artifacts').doc(fb.appId).collection('public').doc('data').collection('crashes') : null;
}
async function send(report) {
    const c = col();
    if (!c || !account.user) return false;
    try {
        await c.add(Object.assign({}, report, { uid: account.user.uid, at: firebase.firestore.FieldValue.serverTimestamp() }));
        return true;
    } catch (e) {
        console.info('Crash report not sent:', e.code || e);
        return e.code === 'permission-denied'; // the rules don't allow it: don't keep retrying
    }
}
async function flush() {
    const q = queue();
    if (!q.length || !account.user) return;
    const left = [];
    for (const r of q) if (!(await send(r))) left.push(r);
    saveQueue(left);
}
onAccountChange(() => { flush(); });

// ctx: { state, level, hero, mode }
export function reportCrash(err, ctx) {
    try {
        const msg = String((err && err.message) || err || 'unknown').slice(0, 300);
        const key = msg + '|' + (ctx && ctx.state);
        if (sentThisSession.has(key) || sentCount >= 5) return;
        sentThisSession.add(key);
        sentCount++;
        const report = {
            msg,
            stack: String((err && err.stack) || '').split('\n').slice(0, 12).join('\n').slice(0, 1800),
            state: (ctx && ctx.state) || '', level: (ctx && ctx.level) || 0, hero: (ctx && ctx.hero) || '', mode: (ctx && ctx.mode) || '',
            build: BUILD, page: location.origin + location.pathname, embedded,
            ua: navigator.userAgent.slice(0, 220), screen: `${window.innerWidth}x${window.innerHeight}`,
            when: new Date().toISOString(),
        };
        send(report).then(ok => { if (!ok) { const q = queue(); q.push(report); saveQueue(q); } });
    } catch (e) { /* never let reporting itself crash the game */ }
}
// the latest reports, for the dev menu
export async function fetchCrashes(n) {
    const c = col();
    if (!c) return { error: 'offline' };
    try {
        const timeout = new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), 9000));
        const snap = await Promise.race([c.orderBy('at', 'desc').limit(n || 20).get(), timeout]);
        return { rows: snap.docs.map(d => d.data()) };
    } catch (e) { return { error: e.code || 'error' }; }
}
