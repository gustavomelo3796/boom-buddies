# Boom Buddies — Design

Working title: **Boom Buddies** (original name; can be changed).

## Intent and why
A 4-player online party game for the user's family (user, wife, family) to play together from a link, mostly on phones. Gameplay follows the classic grid-and-bombs arena genre as shown in the reference videos (`example/*.mp4`). All characters, art, names and music are original — no copying of Bomberman's look, characters or assets.

## Goals
- Play online, 2–4 humans, from a link; works on phone (landscape, touch) and PC (keyboard).
- Room system: host creates a room → gets a 4-letter code → others join with the code.
- Bots fill empty seats (2 humans → up to 2 bots, 3 humans → 1 bot). One bot level.
- 8 original cartoon human characters × 8 free outfits each.
- At least 5 arenas, randomly picked each round (or host picks one).
- Brick layout and power-up placement randomized every round.

## Non-goals
- No accounts, logins, currency, shop or prices (all outfits free).
- No bot difficulty levels.
- No native app store app (phone "Add to Home Screen" instead).
- No public matchmaking with strangers.

## Anti-goals
- Dead players must NOT keep playing (no throwing bombs from outside the arena). Dead = spectator until next round.
- Must not require the family to install anything or create accounts.

## Constraints
- Hosted free on **GitHub Pages** (user has a GitHub account). Static files only, no game server.
- Networking: **peer-to-peer via WebRTC using PeerJS** and its free public signaling server. The room creator's device is the host and runs the authoritative simulation; clients send inputs and render the state the host broadcasts.
- If the host leaves, the match ends (everyone returns to the menu).

## Approaches considered
1. **Static site + P2P (PeerJS), host-authoritative** — chosen by user. Free, nothing to maintain; quality depends on the host's connection.
2. Node WebSocket server on a free cloud plan — steadier, but another account and cold starts. Rejected by user.
3. Turn-based/lockstep sync — rejected: fragile on mobile networks.

## How it's built (builder's calls, stated to user)
- Plain HTML5 Canvas + vanilla JavaScript (ES modules), no build step, so GitHub Pages serves the folder as-is. PeerJS loaded from a CDN.
- Characters, outfits, tiles and effects drawn in code (layered vector drawing), so 64 character/outfit combos are cheap to make and look consistent. Sound effects synthesized with Web Audio.
- Simulation at fixed 60 ticks/s on the host; state snapshots ~20/s to clients; clients interpolate. Local player input is sent every change.

## Game rules
- Grid 15×13: border wall, solid pillars on every even/even cell, breakable bricks filling ~65–75% of remaining cells (random each round), corners kept clear (L-shaped safe space) for 4 spawn points.
- Bombs: 2.5 s fuse, cross-shaped blast, chain reactions, blast stops at walls/bricks (destroys the first brick it hits).
- Start stats: 1 bomb, range 2, base speed.
- Power-ups are hidden under random bricks every round (53 of 100 bricks, about 1 in 2), random type each time:
  - Stacking (user decision): Bomb Up (+1 bomb, no limit), Fire Up (+1 range, no limit — past ~14 it already crosses the whole arena), Speed Up (max 3), Kick (walk into a bomb to slide it; one is enough, extra ones do nothing), Shield, Gun (see below). No skull/curse and no Full Fire (user decisions).
  - Power-ups on the floor are destroyed by blasts.
- **Shield** (user decision): absorbs one hit that would kill you (blast or gunshot). When it breaks, you're invulnerable for 1 s (blinking). Lasts 30 s and blinks for the last 5 (user decision). Doesn't stack: max one shield; picking one up while shielded starts the 30 s again. Shown as a bubble around the character.
- **Gun** (user decision): gives 2 shots. A shot travels fast in a straight line in the direction the character faces. It kills the first player it hits (or breaks their shield) or breaks the first brick it hits; stops at walls/pillars. While you hold shots, the bomb button fires instead of dropping a bomb (user decision); after the 2nd shot it goes back to dropping bombs. The button icon changes to a gun while armed. Guns don't stack (user decision): picking one up while you still have shots uses it up with no effect. *Builder's calls:* a shot that hits a bomb sets it off; shots left shown on the button and next to the player's portrait.
- **Rarity** (user decision: shield and gun are harder to find than normal power-ups). Chance per brick (user decision): Bomb, Fire, Speed, Kick 1 in 10 each; Shield 1 in 20; Gun and rabbit 1 in 25 each.
- **Rabbit to ride** (user decision): as fast as 5 speed upgrades, kicks bombs, and dies instead of its rider when hit (then 1 s invulnerable). A shield is used up first. Five of our own designs, random: light blue with Christmas cap, black with boxing gloves and a champion belt, blue with sunglasses and a leather jacket, pink ballerina with a layered tutu, ballet slippers and a tiara, yellow with flower crown and pearls. All keep the pointed tail with a coloured tip (user decision; a round fluffy tail was tried and rejected). The closing walls still kill.
- **Bot levels** (user decision): Normal (default), Hard, Extreme (the original full-strength bot). Picked by the host in the room.
- **Phone camera** (user decision): never zooms: the whole arena stays in view, as big as the screen height allows. Player cards in the side columns.
- **Ice** shows moving light, glints and a snowy edge; players slide in a surfing pose with ice chips (user decision).
- **Controller Settings** (user decision): on phones the arrow pad and bomb button can be placed and sized anywhere from the home screen; they are locked during a game.
- Round: 2:00 timer (user decision), then the DEATHMATCH starts at once: blocks drop in a spiral from the edges inward (~26 s to fill the arena) until one player is left or the arena is full; being hit kills.
- Death: hit by a blast = out for the round, becomes spectator. Last one alive wins the round; if everyone dies at once, draw. When every real player is out, the round ends at once and one of the bots left wins it (user decision: no waiting).
- Match: best of 3 (host can pick 3 or 5). Round wins shown as stars next to each player.
- Each round picks a random arena (unless host fixed one).

## Arenas (6; same core grid rules, each with its own look AND its own mechanic — user decision)
1. **Sunny Park** — grass, hedges, wooden crates. *Mechanic: tall bushes* — a few grass patches where a player walking inside is hidden from the others (bombs still hit them).
2. **Beach** — sand, rocks, sandcastle bricks. *Mechanic: waves* — every ~20 s a warning shows on one side, then a wave floods the 2 outer lines on that side and knocks out everyone standing there (a shield saves you).
3. **Candy Land** — candy floor, chocolate bricks. *Mechanic: jelly pads* — stepping on one bounces you 2 tiles in your walking direction, over a bomb or brick.
4. **Snow Village** — snow, ice pillars, gift-box bricks. *Mechanic: ice patches* — on ice you keep sliding until you hit something or reach snow.
5. **Toy Room** — carpet, toy-block bricks. *Mechanic: toy train tracks* — conveyor lanes that slowly carry players and bombs along them.
6. **Lava Factory** — metal floor, crates. *Mechanic: lava vents* — a few vents glow for 1.5 s as a warning, then shoot a short flame that kills like a blast.
**Size rule:** all characters are the same size on the board: they fill the same amount of space and are at most a little more than one square.

Mechanic tiles are placed in fixed spots per arena so they're learnable; bricks and power-ups stay random.

## Screens
1. **Home**: title, Create Room, Join Room, name field.
2. **Lobby (Game Settings)**: room code big on screen + share/copy link (link contains the code); seat list P1–P4; host controls: Fill with bots (on/off), Rounds (3/5), Arena (each of the 6 or Random), Start.
3. **Character select**: 8 character heads across the top, big preview, 8 outfit tiles. Each player picks their own; duplicates allowed (outfits distinguish). Ready button.
4. **Match**: arena center, players' portraits + stars on the sides, timer top. Phone: arrow pad left (user decision: no joystick, the game has no diagonals), bomb button right, landscape required (rotate prompt). PC: arrows/WASD + Space.
5. **Results**: round winner, then match winner; Play Again (back to lobby with same room).

## Characters (8, original cartoon humans, each with 8 outfit variants)
Art style (user decision): cartoon humans in the spirit of classic animated films and TV cartoons (user's references: Toy Story, Powerpuff Girls, cartoon princesses) — big heads, big expressive eyes, simple bold shapes, thick outlines, bright flat colors with soft shading. Inspired by the style only: every character is original, not a copy of any existing one (e.g. our Cowgirl and Astronaut must clearly not look like existing film characters). Drawn as flat 2D vector art in code; a 3D animated-film look is out of reach without an artist or 3D models.

4 women and 4 men (user decision), each with a different signature color and a different skin tone and hair, for diversity (user decision):
- Women: Chef (red, medium-brown skin, curly hair), Astronaut (white/silver, light skin, red hair), Cowgirl (orange, tan skin, braids), Rock Star (purple, deep-brown skin, afro).
- Men: Pirate (blue, olive skin, beard), Grandpa Gardener (green, light skin, white mustache), Ninja (black/teal, East-Asian light skin), Scientist (yellow, dark skin, glasses).
Current cast (later user decisions): Rosa, Lila the fairy (red braid, flower crown, green eyes, yellow and mint petal dress, wings), Roxy the pop star (straight blonde hair, star clip, blue eyes, electric blue dress, headset), Luna the little witch (straight black hair, moon clip, silver grey eyes, purple hat and dress, striped socks), Marco, Walt, Kenji and Bella the ballerina (medium brown wavy hair ending at the chest, light amber brown eyes, big vivid pink bow, vivid pink ballet outfit; the user picked this look after trying blonde, balayage and light brown), who replaced the monster Sprout. Lila, Roxy and Luna share Bella's face and body and replaced Nova, Dakota and Zuri.
All pictures share one body pattern (user decision): big head about 40% of the height, short chunky body, big rounded feet; no slim or tall bodies.
Each has 8 outfits that change clothes, hats and accessories, all different (e.g. Pirate: captain, sailor, ghost pirate, beach…). Body shape, skin tone and face stay the character's own.

## Bots
One level: avoids blast zones (danger map from bomb timers), seeks bricks to blow up and power-ups, attacks players when close, avoids trapping itself (only drops a bomb if an escape path exists). Fires the gun when a player is in a clear straight line.

## Deployment
Repo on user's GitHub, GitHub Pages enabled on main branch. Builder provides step-by-step commands; the user does sign-ins/pushes or authorizes.

## Left to the builder
Exact numbers (speeds, timings), art details, sound design, network tuning, reconnection behavior.
