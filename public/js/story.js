// Story scripts: Agent Barklee's codec calls, the dogs' dialogue and the
// staged 3D scenes (action3d parts live in cutscene.js).
export const BARK = { type: 'dialogue', speaker: 'AGENT BARKLEE', image: 'PORTRAIT:barklee' };
export const BELLA = { type: 'dialogue', speaker: 'BARKY BELLA', image: 'PORTRAIT:bella' };
export const HERC = { type: 'dialogue', speaker: 'HERCULES', image: 'PORTRAIT:hercules' };
export const ALLIE = { type: 'dialogue', speaker: 'LADY ALLIE', image: 'PORTRAIT:allie' };
// Squiggly the ferret never says words: just squiggles (and squeaks, see sfx.squiggly)
export const SQUIGGLY = { type: 'dialogue', speaker: 'SQUIGGLY', image: 'FERRET' };
export const LANE = { type: 'dialogue', speaker: 'CORGI LANE', image: 'PORTRAIT:lane' };
export const KENT = { type: 'dialogue', speaker: 'BARK KENT', image: 'PORTRAIT:kent' };
const squig = (text, mood) => Object.assign({}, SQUIGGLY, { text, mood });
export const say = (who, text) => Object.assign({}, who, { text });
export const CALLER = { type: 'dialogue', speaker: 'UNKNOWN CALLER', image: 'MYSTERY' };
// Before level 1: a late night at the newsroom, a mystery call (it's Barklee: he owns up
// after the level), a mailman who blinks sideways, and a phone booth
export const preLevel1Cutscene = [
    { type: 'action3d', part: 'N' },
    say(KENT, "Weekly Galaxy, Bark Kent speaking."),
    say(CALLER, "Don't talk. Listen. Ten letters go out at sunrise. Not one of them will ever be delivered."),
    say(KENT, "Golly. Is one of them the Chief's paycheck?"),
    say(CALLER, "This is bigger than a paycheck. Follow the mail, Mr. Kent. And don't trust anybody in the uniform."),
    say(KENT, "Who is this? How do you know my name?"),
    say(CALLER, "It's on your nameplate. Now look out the window."),
    { type: 'action3d', part: 'P' },
];
// Before level 2: Barklee's briefing, cut off by the ambush (level 2 IS the ambush)
export const preLevel2Cutscene = [
    say(BARK, "Hmph. Ten for ten. Not bad, Mr. Kent. Yes, that was me on the phone. The name's Agent Barklee."),
    say(BARK, "Relax, your secret's safe with me. Though next time you change in a phone booth, mind the cape. I had to know you'd follow the mail before I told you the rest. So listen up, before you get yourself clipped."),
    say(BARK, "You think you're the first one to notice something is rotten in the neighborhood? You've been running around snagging those ten pieces of mail trying to piece it together, but the top brass of the dog world has known the truth since pre-history. Humanity completely forgot, but we never did. It all started 5,000 years ago when the first scales infiltrated the Mesopotamian courier networks..."),
    say(BARK, "...They realized back then that whoever controls the distribution of written scrolls controls the flow of information itself. They traded their desert sands for bureaucratic marble, weaving themselves into the very fabric of human infrastructure. Humanity grew lazy, blind, and dependent on the system, completely forgetting the ancient cold-blooded threat right beneath their noses. But our ancestors\u2014the first Pharaoh hounds, the imperial guardians\u2014we watched them adapt from parchment to post offices."),
    say(BARK, "Now, they're using modern tracking data and logistics to map out every human stronghold, preparing for the final harvest. And you sticking your furry nose into those ten envelopes just tipped them off that someone was finally waking up\u2014"),
    { type: 'action3d', part: 'A' },
];
// After surviving level 2: the mortar team saves the day, then Barklee signs off
export const postLevel2Cutscene = [
    { type: 'action3d', part: 'B' },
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
    say(HERC, "Don't 'grandpa' me, missy. These old legs are faster than both of you, and these old teeth still work just fine."),
    say(BARK, "The last of the scales are digging in around his old street. Hercules, you know that turf better than anyone."),
    say(HERC, "Hmph. Fine. I'll show you how it's done. Then I'm taking a nap."),
];
// After level 7: the street's clear by day... but not by night (into level 8)
export const postLevel7Cutscene = [
    say(HERC, "...and STAY off my lawn!"),
    say(BARK, "The district is clear in daylight. But my night patrol keeps spotting lizards with lanterns creeping around Olde Willow Antiques after dark."),
    say(BELLA, "Lizards. Antiques. Midnight. That's giving haunted."),
    say(HERC, "Haunted, schmaunted. It's MY street. I'll go see what they're up to. Somebody fetch my good sweater."),
    say(BARK, "Stay out of those lanterns, Hercules. If one of them spots you, every drone on the block comes calling. And watch out for flying parcels. Barklee out."),
];
// After level 8: Hercules finds the haunted portrait (part E), and meets Lady Allie
export const postLevel8Cutscene = [
    { type: 'action3d', part: 'E' },
    say(ALLIE, "Oh, good heavens, I've given you a fright! Do forgive me, dear boy. I am Lady Alison Fair Paw, of the Surrey Fair Paws. But please, call me Allie. Everyone always has."),
    say(HERC, "You're... see-through."),
    say(ALLIE, "Only now and then. I've been in that frame since, oh... what year is it? Is the Queen keeping well? Do the trams still run on the high street?"),
    say(BELLA, "Ma'am. Respectfully. That is SO 1890s."),
    say(ALLIE, "I've watched those scaly postmen from my window for simply ages, skulking about with their lanterns and their dreadful little flying contraptions. Whatever are those buzzing things?"),
    say(BARK, "Drones, ma'am. Lady Allie, the scales are bringing out sorting beams and express vans next. We could use a dog who can walk through walls."),
    say(ALLIE, "Walk through them? Darling, I GLIDE through them. Press SHIFT and I'll go all ghostly. Nothing can touch me for a moment. Then I pop back with a BOO! that would curl your whiskers, and need a little breather. I am over a hundred, you know."),
    say(HERC, "Hmph. Finally, somebody older than me."),
    say(ALLIE, "Oh, you sweet thing. Shall we have a spot of tea first? No? Right then. Tally-ho!"),
];
// After level 9: the scales throw everything at one last night (into level 10)
export const postLevel9Cutscene = [
    say(ALLIE, "Splendid! I haven't had such fun since the Coronation. ...Which one? Oh, the one with the lovely hats."),
    say(BARK, "Bad news. The scales are throwing everything they've got at us tonight: sorting beams, express vans, lantern patrols, the whole fleet."),
    say(BELLA, "An all-nighter? Love that for us. Not."),
    say(ALLIE, "Then we shan't let them post a single letter. Chin up, everyone. It's only one long night. Hold the street until sunrise!"),
];
// After level 10: sunrise, and the end
export const postLevel10Cutscene = [
    say(BARK, "Sunrise. The fleet's grounded and the lantern patrol has scattered. That's it, team. The street is ours."),
    say(ALLIE, "What a lovely morning. Do you know, I don't believe I've felt so alive in a hundred years. Which is a funny thing for me to say, all things considered."),
    say(HERC, "Don't get mushy."),
    say(BELLA, "Group photo! Allie, can you even show up in photos?"),
    say(ALLIE, "Darling, I am ALWAYS photogenic."),
    say(BARK, "Hold that photo. Emergency on every channel: a drone swarm just hit the roof of The Weekly Galaxy, and they've got Corgi Lane cornered up there."),
    { type: 'action3d', part: 'F' },
    say(BARK, "Super Corg's got the tower. That leaves the mail, and every route out of the city crosses the Old River Bridge. The scales just blew holes in it."),
    say(HERC, "So we jump the holes."),
    say(BARK, "Not these holes, old timer. They're too wide for any of you, double jump or no double jump."),
    say(BELLA, "Ugh, fine. Good thing I know a guy. SQUIGGLY!"),
    squig("∿∿~! ~∿∿∿~ ∿!!", 'go'),
    say(ALLIE, "Goodness. Is that a... sock?"),
    say(BELLA, "He's a FERRET, and he's my bestie. We did time in the same shelter. He can stretch across basically anything."),
    squig("~∿∿∿∿∿∿∿∿∿∿∿∿∿∿∿∿~", 'stretch'),
    say(HERC, "...I hate that."),
    say(BELLA, "Drones hover in the holes like steps, so hop across on those. If that goes wrong, call him and he'll BE the bridge. He needs a good long nap after each one, though."),
    squig("∿~ ∿~ ∿!", 'happy'),
    say(BARK, "Decide who's crossing. Barklee out."),
];
// After level 11: across the river, and trouble at the tower (leads into level 12)
export const postLevel11Cutscene = [
    squig("∿∿∿~! ∿~!", 'happy'),
    say(BARK, "The mail's across the river. Good work, all of you. And the ferret."),
    say(BELLA, "Has anybody heard from Super Corg? He's been gone, like, forever."),
    say(BARK, "Not a peep since he reached The Weekly Galaxy. Hold the far bank. I'm patching into his collar cam."),
    say(BARK, "...That's not good. The scales are climbing the tower. All of them."),
    say(LANE, "Super Corg, darling, they're coming up the WALLS! Do something heroic!"),
    say(BARK, "You heard the lady, Corg. Keep them off that roof. She can bump a few off herself, but she can't do it forever."),
];
// After level 12: Lane is safe, and Super Corg catches up with the team at the edge of the desert
export const postLevel12Cutscene = [
    say(LANE, "My hero! King Komodzilla, knocked clean off my building by one very good boy. That's tomorrow's front page."),
    say(KENT, "Golly, Miss Lane! Did I miss Super Corg AGAIN? I was only gone a minute. I was, uh... fetching the coffee."),
    say(LANE, "Every single time, Bark. Honestly, you'd think you two were never in the same room. ...Why is your tie on backwards?"),
    say(KENT, "No reason! Gosh, is that the time? I have to go and cross a river. I mean, a street."),
    say(BARK, "Nice work, Corg. Now get across that river. The team's waiting where the road runs into the desert."),
    { type: 'action3d', part: 'K' },
    say(BELLA, "Look who finally showed up! Did you at least get her number?"),
    say(HERC, "Hmph. Took you long enough."),
    say(ALLIE, "Welcome back, darling. Do look at those pyramids. I haven't seen sand like this since my honeymoon in 1897."),
    squig("∿~! ∿∿~ ∿!", 'happy'),
    say(BARK, "The scales crawled out of that desert five thousand years ago, and every trail leads back there. Rest up, team. Next stop: the pyramids. Barklee out."),
];
// After level 13: something is coming down the temple steps (leads into the boss)
export const postLevel13Cutscene = [
    say(BARK, "That's the last of the scrolls. Let me see here... invoices. It's all invoices. Five thousand years of late fees."),
    say(HERC, "A pyramid scheme. An actual pyramid scheme."),
    say(BELLA, "Okay but can we talk about the CATS? They sit up on the drones and just STARE at you. Then BAM. So rude."),
    say(BARK, "The scales don't hire cats. Nobody hires cats. Those cats answer to somebody else, and she's been on that throne since before there were mailboxes."),
    say(ALLIE, "Oh, dear. Not Cleocatra. We met on a cruise. She bit the captain."),
    squig("∿...?", 'chat'),
    say(BARK, "The Great Sphynx herself. Her temple's dead ahead, and the sun's going down. She'll leap, so watch the ground, and don't just jump on her: she swats. Drop a bird on her head, or send her hairballs back. Once she's dizzy, land on her. Barklee out."),
];
// After level 14: the queen naps, and the road leads down
export const postLevel14Cutscene = [
    say(BARK, "She's down! Nice work. ...Is she purring?"),
    say(BELLA, "Aww, she's asleep. Honestly? Queen behavior."),
    say(HERC, "Where'd she get hairballs from? She's BALD."),
    say(ALLIE, "One never asks a lady, darling."),
    say(BARK, "There's a draft coming up from under that throne. A cave, and it goes down a long, long way. That's where all this mail has been going."),
    squig("∿∿~! ∿!", 'happy'),
    say(BARK, "Get some water, get some rest, and let sleeping cats lie. Barklee out."),
];
