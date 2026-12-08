// Medals, personal bests and the online leaderboard.
//
// Medal for a cleared level: GOLD with no hits, SILVER with one, BRONZE otherwise;
// finishing slower than the level's par time drops it one step.
// Leaderboards (one per level) rank by "score": for timed levels that's seconds
// plus 5 per hit, for survival levels it's hits taken (fewer is better).
import { LEVELS } from './config.js';
import { account, fb, progressRef } from './firebase.js';
import { getItem, setItem } from './storage.js';

export const MEDALS = ['bronze', 'silver', 'gold'];
const rankOf = (m) => MEDALS.indexOf(m);

export function medalFor(level, time, hits) {
    const cfg = LEVELS[level] || {};
    let tier = hits === 0 ? 2 : hits === 1 ? 1 : 0;
    if (cfg.par && time > cfg.par) tier = Math.max(0, tier - 1);
    return MEDALS[tier];
}
export function runScore(level, time, hits) {
    const cfg = LEVELS[level] || {};
    return cfg.survive ? hits : Math.round((time + hits * 5) * 10) / 10;
}
export function fmtTime(sec) {
    if (sec == null || !isFinite(sec)) return '--:--';
    const m = Math.floor(sec / 60), s = sec - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}

// best per level on this device: { [level]: { medal, time, hits, score } }
let records = {};
try { records = JSON.parse(getItem('cc3d_records') || '{}') || {}; } catch (e) { records = {}; }
const better = (a, b) => !b || rankOf(a.medal) > rankOf(b.medal) || (rankOf(a.medal) === rankOf(b.medal) && a.score < b.score);
export function bestFor(level) { return records[level] || null; }
// fold in records saved to the player's account (from another device)
export function mergeCloudRecords(cloud) {
    if (!cloud) return;
    let changed = false;
    for (const [lvl, r] of Object.entries(cloud)) {
        if (r && MEDALS.includes(r.medal) && better(r, records[lvl])) { records[lvl] = r; changed = true; }
    }
    if (changed) setItem('cc3d_records', JSON.stringify(records));
}

// Save a cleared run. Returns { medal, score, newBest, prevBest }.
export function recordRun(level, time, hits, hero) {
    const run = { medal: medalFor(level, time, hits), time: Math.round(time * 10) / 10, hits, score: runScore(level, time, hits), hero };
    const prev = records[level] || null;
    const newBest = better(run, prev);
    if (newBest) {
        records[level] = run;
        setItem('cc3d_records', JSON.stringify(records));
        const ref = progressRef();
        if (ref) ref.set({ records: { [level]: run } }, { merge: true }).catch(e => console.info('Saving record failed:', e.code || e));
    }
    return Object.assign({ newBest, prevBest: prev }, run);
}

// ------------------------------------------------------------ leaderboard
function boardRef(level) {
    const db = fb.db;
    if (!db) return null;
    return db.collection('artifacts').doc(fb.appId).collection('public').doc('data')
        .collection('leaderboards').doc('L' + level).collection('scores');
}
// first name + last initial; never the email
export function publicName(user) {
    const n = (user && user.displayName) || '';
    const parts = n.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'Mystery Pup';
    return (parts[0] + (parts.length > 1 ? ' ' + parts[parts.length - 1][0] + '.' : '')).slice(0, 24);
}
export const canSubmit = () => !!(account.user && !account.user.isAnonymous && fb.db);

// Post a run if it beats the player's current leaderboard entry.
export async function submitScore(level, run) {
    if (!canSubmit()) return { ok: false, reason: 'signin' };
    const ref = boardRef(level).doc(account.user.uid);
    try {
        const cur = await ref.get();
        if (cur.exists && cur.data().score <= run.score) return { ok: true, improved: false };
        await ref.set({
            name: publicName(account.user), score: run.score, time: run.time, hits: run.hits, medal: run.medal,
            hero: run.hero || 'corgi', at: firebase.firestore.FieldValue.serverTimestamp(),
        });
        return { ok: true, improved: true };
    } catch (e) {
        return { ok: false, reason: e.code || 'error' };
    }
}
// Top 10 for a level: { rows: [...], mine } or { error }
export async function fetchLeaderboard(level) {
    const col = boardRef(level);
    if (!col) return { error: 'offline' };
    try {
        const timeout = new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), 9000));
        const snap = await Promise.race([col.orderBy('score').limit(10).get(), timeout]);
        const rows = snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
        return { rows, mine: account.user ? account.user.uid : null };
    } catch (e) {
        return { error: e.code || 'error' };
    }
}
