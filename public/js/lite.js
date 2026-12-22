// Phones and tablets get smaller pictures: iPhones close a page that uses too much memory
// (the game seems to restart by itself), and their screens can't show the difference.
// ?lite=1 or ?lite=0 (testing) sets it by hand.
const asked = new URLSearchParams(location.search).get('lite');
const touch = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);   // (iPads say they're Macs)
export const LITE = asked !== null ? asked !== '0' : touch;

// A canvas to draw a w x h picture on; on a phone it is really half that size.
export function pictureCanvas(w, h) {
    const k = LITE ? 0.5 : 1, c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext('2d');
    if (LITE) g.scale(c.width / w, c.height / h);
    return [c, g];
}
// On a phone, swaps a loaded texture's picture for one at most `max` across.
export async function shrinkMap(tex, max) {
    const img = tex && tex.image;
    if (!LITE || !img || !(img.width > max)) return;
    const c = document.createElement('canvas');
    c.width = max; c.height = Math.round(img.height * max / img.width);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    let small = c;
    try { if (img.close) { small = await createImageBitmap(c); c.width = c.height = 0; } } catch (e) { small = c; }
    tex.image = small;
    tex.needsUpdate = true;
    if (img.close) img.close();
}
// Runs `job` on every item, only a few at a time, so they aren't all in memory at once.
export async function fewAtATime(items, job) {
    const left = [...items];
    await Promise.all(Array.from({ length: LITE ? 3 : 8 }, async () => { while (left.length) await job(left.shift()); }));
}
