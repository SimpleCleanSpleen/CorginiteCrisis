// Story scripts: Agent Barklee's codec calls, the dogs' dialogue and the
// staged 3D scenes (action3d parts live in cutscene.js).
export const BARK = { type: 'dialogue', speaker: 'AGENT BARKLEE', image: 'assets/agentBarklee.png' };
export const BELLA = { type: 'dialogue', speaker: 'BARKY BELLA', image: 'PORTRAIT:bella' };
export const HERC = { type: 'dialogue', speaker: 'HERCULES', image: 'PORTRAIT:hercules' };
export const say = (who, text) => Object.assign({}, who, { text });
// Before level 2: Barklee's call, cut off by the ambush (level 2 IS the ambush)
export const preLevel2Cutscene = [
    say(BARK, "Hmph. So you're the 'Super Corg' I've been hearing about. You can call me Agent Barklee, and you need to listen up before you get yourself clipped."),
    say(BARK, "You think you're the first one to notice something is rotten in the neighborhood? You've been running around snagging those ten pieces of mail trying to piece it together, but the top brass of the dog world has known the truth since pre-history. Humanity completely forgot, but we never did\u2014"),
    { type: 'action3d', part: 'A' },
];
// After surviving level 2: the mortar team saves the day, then Barklee explains
export const postLevel2Cutscene = [
    { type: 'action3d', part: 'B' },
    say(BARK, "Well, you know what they look like now. No time to celebrate, kid\u2014it all started 5,000 years ago when the first scales infiltrated the Mesopotamian courier networks..."),
    say(BARK, "...They realized back then that whoever controls the distribution of written scrolls controls the flow of information itself. They traded their desert sands for bureaucratic marble, weaving themselves into the very fabric of human infrastructure. Humanity grew lazy, blind, and dependent on the system, completely forgetting the ancient cold-blooded threat right beneath their noses. But our ancestors\u2014the first Pharaoh hounds, the imperial guardians\u2014we watched them adapt from parchment to post offices."),
    say(BARK, "Now, they're using modern tracking data and logistics to map out every human stronghold, preparing for the final harvest. You sticking your furry nose into those ten envelopes tipped them off that someone was finally waking up."),
    say(BARK, "That little ambush was just a taste of what's coming, and my tennis-ball mortar team won't always be around to bail you out. If you want to shut down this conspiracy for good, your next stop is the main sorting facility downtown. I'll keep this channel open, but from here on out, every mailman you see is a potential predator. Barklee out."),
];
// After level 3: Super Corg rescues Barky Bella
export const postLevel3Cutscene = [
    { type: 'action3d', part: 'C' },
    say(BARK, "Kid, meet Barky Bella. The scales had her crated up for 'processing'. Bad move on their part."),
    say(BELLA, "Yaaas, FINALLY. Those lizards were so not it. Twelve hours in a box with zero snacks? Unforgivable."),
    say(BARK, "Bella can't fly or dash like you, Corg, but she's got a double jump and the loudest mouth in the district. Bella, you're on point for the next sector."),
    say(BELLA, "Jump twice to get some air, hit SHIFT and I'll tell 'em exactly how I feel. Slay. Bork. Let's go."),
];

// After level 4: Bella heads into the night ambush
export const postLevel4Cutscene = [
    say(BARK, "Nice work, Bella. Bad news: the sun's going down and the scales are swarming the sorting district - trucks and all."),
    say(BELLA, "Lizards in the dark? Ew. Fine. I'll keep them busy."),
    say(BARK, "Hold out until my mortar team is in range. Use those drones - and that mouth. Barklee out."),
];
// After level 5: the boss shows up
export const postLevel5Cutscene = [
    say(BELLA, "And THAT is how it's done. Periodt."),
    say(BARK, "Don't get comfortable. Every drone in the city just turned around at once. Something big is calling them home."),
    say(BARK, "Satellite's got it: a flying saucer, full of parcels. The Postmaster General himself - the oldest scale in the service - is at the controls."),
    say(BELLA, "A UFO run by a lizard in a mailman hat? That's so extra."),
    say(BELLA, "Corg's wiped out from all that flying. Guess it's my turn. Wait - how do I get up THERE? I can't fly."),
    say(BARK, "He's got delivery drones buzzing around him. Hop on one, then jump off it and land on that saucer - hard. Stomp it."),
    say(BARK, "When he slams into the street, jump before he lands, then get on top of him while he's dizzy. And use that mouth on his packages. Go!"),
];
// After the boss: the wreck, and a very grumpy surprise inside it (part D), then Hercules
export const postLevel6Cutscene = [
    { type: 'action3d', part: 'D' },
    say(HERC, "Took you long enough. Do you know how long I've been in that sack? Three days. No sweater heater. No soft blanket. Nothing."),
    say(BARK, "Well, I'll be. Hercules. Fourteen years of barking at every mail carrier on Elm Street..."),
    say(HERC, "Fourteen years of everybody saying 'he's just a grumpy old dog.' Well, who's grumpy NOW? I told you. I TOLD ALL OF YOU. The mailman is a LIZARD."),
    say(BELLA, "Okay grandpa, we get it. You were right. Iconic, honestly."),
    say(HERC, "Don't 'grandpa' me, missy. These old legs are faster than both of you, and I've got exactly two good hearts left. I'm not wasting either of 'em."),
    say(BARK, "The last of the scales are digging in around his old street. Hercules, you know that turf better than anyone."),
    say(HERC, "Hmph. Fine. I'll show you how it's done. Then I'm taking a nap."),
];
// After level 7: the (for now) ending
export const postLevel7Cutscene = [
    say(HERC, "...and STAY off my lawn!"),
    say(BARK, "The district is clear and the mail is safe. Corg, Bella, Hercules - you are, officially, the goodest dogs."),
    say(BELLA, "Group photo. Now. Hercules, smile."),
    say(HERC, "I AM smiling."),
    say(BARK, "Rest up. The Postmaster General had a lot of friends, and they're not going to like this. To be continued..."),
];
