// Tutorial instruction cards. Button names match whatever the player last used
// (keyboard, touch or a controller).
import { labels, DEVICES, DEVICE_NAMES } from './controls.js';

// folder tabs, one per input device, like the Controls screen (game.js switches them)
export function tutTabs(dev) {
    return `<div class="ctl-tabs tut-tabs" role="tablist">${DEVICES.map(d => `<button class="ctl-tab${d === dev ? ' active' : ''}" data-tab="${d}" role="tab">${d === 'keyboard' ? '⌨ ' : d === 'touch' ? '✋ ' : ''}${DEVICE_NAMES[d]}</button>`).join('')}</div>`;
}

let cardDev;   // the device tab being shown (see tutCard)
function card(title, steps, goal) {
    return `<h2>${title}</h2><ol>${steps.map(x => `<li>${x}</li>`).join('')}</ol>`
        + `<div class="tut-goal">GOAL: ${goal}</div><div class="tut-go">${labels(cardDev).go}</div>`;
}
export const doneCard = (word) => `<h2>${word}</h2><div class="tut-go">Drill complete! ${labels().go.replace('start', 'continue')}</div>`;
export function tutCard(type, dev) {
    cardDev = dev;
    const L = labels(dev), touch = dev === 'touch';
    const cards = {
        movement: () => card('FLY & MOVE', [
            `Press JUMP to flap upward: ${L.jump}. Keep pressing it to stay in the air.`,
            `Steer left and right: ${L.move}.`,
            'Fly into each envelope to grab it.',
        ], 'collect all the mail.'),
        sploot: () => card('SPLOOT BOMB', [
            'Fly up <b>above</b> a drone.',
            `As you fall onto it, <b>hold DOWN</b>: ${L.down}.`,
            'SPLOOT! The drone drops and explodes on the street, wiping out anything nearby.',
        ], 'sploot bomb 3 drones.'),
        groundbomb: () => card('GROUND BOMB', [
            'A sploot-bombed drone drops <b>straight down</b> and blows up whatever is on the street below.',
            'Sploot a drone just as it flies over the tennis-ball dummy.',
            'Carriers, bikers and lizards go down the same way!',
        ], 'blow up the dummy 3 times.'),
        health: () => card('HEALTH', [
            'Your hearts (top right) are your health. Every hit costs one.',
            'You\'re down to 1 heart. Grab bones to heal.',
        ], 'refill all your hearts.'),
        bellajump: () => card('DOUBLE JUMP', [
            `Bella can't fly. Press JUMP to hop: ${L.jump}.`,
            'Press JUMP <b>again in the air</b> for a flipping double jump.',
            'Landing on the ground, a drone or a truck gives her both jumps back.',
        ], 'grab the 3 envelopes hanging up high.'),
        bellashout: () => card('SHOUT', [
            `Shout with ${L.dash}.`,
            'Her words fly the way she\'s <b>facing</b>, left or right, and knock out carriers, bikes and drones.',
            'Jump first to shout at things in the air.',
        ], 'take out 3 targets.'),
        hercbite: () => card('CHUPACABRA BITE', [
            `Lunge with ${L.dash}. He bites whatever's in front of him, left or right.`,
            'Carriers, bikes, lizards and low drones all go down in one bite.',
            '<b>Every kill gives him a heart back.</b> He also jumps twice, like Bella.',
        ], 'bite 3 targets.'),
        allieghost: () => card('GHOSTING', [
            `Press ${L.dash} and Lady Allie goes <b>ghostly</b>: for a moment nothing can touch her.`,
            'Then she needs a breather before she can do it again, so <b>time it</b>.',
            'A Sorting Beam is far too tall to jump. Ghost just as it reaches you.',
        ], 'ghost through 3 Sorting Beams.'),
        allieboo: () => card('BOO!', [
            'When Lady Allie stops being a ghost, she comes back with a <b>BOO!</b> that knocks out everything close to her, on both sides.',
            `Press ${L.dash} to ghost, slip in among them, then press ${L.dash} <b>again</b> to BOO! early.`,
            'It scares carriers, bikes, lizards and drones. Vans and beams don\'t scare.',
        ], 'BOO! 3 targets.'),
        allievan: () => card('THE EXPRESS VAN', [
            'Listen for the <b>HONK HONK</b>. The Express Van never stops, and its lizard tower reaches the sky.',
            'You can\'t jump it and you can\'t outrun it. Ghost right before it hits.',
            'She jumps twice, too. Very elegantly.',
        ], 'ghost through 2 Express Vans.'),
        throwball: () => card('GRAB & THROW', [
            touch ? `Next to a tennis ball, ${L.dash} to <b>grab</b> it. Super Corg hovers right where he is.`
                : `<b>Hold ${L.dash}</b> next to a tennis ball to grab it. Super Corg hovers right where he is.`,
            touch ? '<b>Drag on the left side</b> to aim (up and down too, and diagonals), then <b>swipe up again</b> to throw.'
                : `Aim with ${L.move} (up and down too, and diagonals), then <b>let go</b> to throw.`,
            'Grab the ball on the left, then the one on the right. Then Corgi Lane tosses one up: catch it before it falls and throw it!',
        ], 'throw 3 tennis balls.'),
        throwenemy: () => card('THROW THE BAD GUYS', [
            touch ? `Lizards and drones can be grabbed the same way: ${L.dash} right next to one.` : `Lizards and drones can be grabbed the same way: <b>hold ${L.dash}</b> right next to one.`,
            (touch ? 'Aim and swipe up again to throw.' : 'Aim and let go.') + ' Whatever you throw knocks other enemies off the tower too.',
            'Lizards see a straight throw coming and jump aside. Bounce one off something to surprise them.',
        ], 'grab and throw 3 enemies (at least one lizard and one drone).'),
    };
    return cards[type] ? cards[type]() : '';
}
