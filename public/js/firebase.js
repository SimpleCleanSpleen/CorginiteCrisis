// Same Firebase project as the 2D game (corginitecrisis): Google login,
// anonymous fallback, and level progress shared with the 2D version.
/* global firebase */
import { getItem, setItem } from './storage.js';
const appId = 'corginitecrisis';
const firebaseConfig = {
    apiKey: "AIzaSyAOqB43_yhJpGV05MByUxrDj1GZEIYMyUk",
    authDomain: "corginitecrisis.firebaseapp.com",
    projectId: "corginitecrisis",
    storageBucket: "corginitecrisis.firebasestorage.app",
    messagingSenderId: "1037190707756",
    appId: "1:1037190707756:web:b872118364ea07f8c22f89"
};
const DEV_EMAIL = 'jeremygobrecht@gmail.com';

let auth = null, db = null, provider = null;
export const account = { user: null, isDev: false, maxLevelBeaten: 0, trainingDone: getItem('cc3d_training') === '1' };
const listeners = [];
export function onAccountChange(fn) { listeners.push(fn); }
const emit = () => listeners.forEach(fn => { try { fn(account); } catch (e) { console.warn(e); } });

function progressDoc(uid) {
    return db.collection('artifacts').doc(appId).collection('users').doc(uid).collection('gameData').doc('progress');
}

export function initFirebase() {
    if (typeof firebase === 'undefined') { console.warn('Firebase SDK not loaded'); return; }
    try {
        const app = firebase.initializeApp(firebaseConfig);
        auth = firebase.auth(app);
        db = firebase.firestore(app);
        provider = new firebase.auth.GoogleAuthProvider();
    } catch (e) { console.warn('Firebase init failed:', e.message); return; }

    auth.onAuthStateChanged(async (user) => {
        if (!user) {
            try { await auth.signInAnonymously(); } catch (e) { console.warn('Auth init issue:', e); }
            return;
        }
        account.user = user;
        account.isDev = !user.isAnonymous && user.email === DEV_EMAIL;
        emit();
        try {
            const snap = await progressDoc(user.uid).get();
            account.maxLevelBeaten = snap.exists ? (snap.data().maxLevelBeaten || 0) : 0;
            // anyone who has already beaten a level has clearly done their training
            if (snap.exists && (snap.data().trainingDone || account.maxLevelBeaten >= 1)) account.trainingDone = true;
            emit();
        } catch (e) { console.warn('Fetch progress issue:', e); }
    });
}

export async function saveProgress(levelBeat) {
    account.maxLevelBeaten = Math.max(account.maxLevelBeaten, levelBeat);
    emit();
    if (!account.user || !db) return;
    try {
        await progressDoc(account.user.uid).set({ maxLevelBeaten: account.maxLevelBeaten }, { merge: true });
    } catch (e) { console.warn('Save progress issue:', e); }
}

export async function toggleLogin() {
    if (!auth || !provider) return;
    if (account.user && !account.user.isAnonymous) {
        try { await auth.signOut(); await auth.signInAnonymously(); } catch (e) { console.warn('Logout failed:', e); }
    } else {
        try { await auth.signInWithPopup(provider); } catch (e) { console.warn('Login failed:', e); }
    }
}

export async function saveTrainingDone() {
    account.trainingDone = true;
    setItem('cc3d_training', '1');
    emit();
    if (!account.user || !db) return;
    try { await progressDoc(account.user.uid).set({ trainingDone: true }, { merge: true }); } catch (e) { console.warn('Save training issue:', e); }
}
