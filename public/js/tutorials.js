// Tutorial instruction cards. Button names match whatever the player last used
// (keyboard, touch or a controller).
import { labels } from './controls.js';

function card(title, steps, goal) {
    return `<h2>${title}</h2><ol>${steps.map(x => `<li>${x}</li>`).join('')}</ol>`
        + `<div class="tut-goal">GOAL: ${goal}</div><div class="tut-go">${labels().go}</div>`;
}
export const doneCard = (word) => `<h2>${word}</h2><div class="tut-go">Drill complete! ${labels().go.replace('start', 'continue')}</div>`;
export function tutCard(type) {
    const L = labels();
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
        control: () => card('RIDE & STEER', [
            'Land on top of a drone <b>without</b> holding down. You\'ll ride it.',
            `While riding, <b>hold DOWN</b> to steer it toward the ground (${L.down}). Steer left and right to aim.`,
            'Hop off before it hits! Its crash blasts everything around it.',
        ], 'steer 3 drones into the ground.'),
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
        allievan: () => card('THE EXPRESS VAN', [
            'Listen for the <b>HONK HONK</b>. The Express Van never stops, and its lizard tower reaches the sky.',
            'You can\'t jump it and you can\'t outrun it. Ghost right before it hits.',
            'She jumps twice, too. Very elegantly.',
        ], 'ghost through 2 Express Vans.'),
    };
    return cards[type] ? cards[type]() : '';
}
