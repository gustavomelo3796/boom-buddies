// Make the arena / bomb / power-up pictures in the same 3D cartoon style as the characters.
// Skips pictures that already exist. Usage: node tools/makeart.mjs [group ...]   (groups: shared, park, beach, candy, snow, toy, lava)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const RAW = path.join(ROOT, 'art-raw', 'art');
const OUT = path.join(ROOT, 'assets', 'art');

const STYLE = 'Stylized 3D cartoon render for a colorful party video game, smooth soft-plastic toy-like materials, soft studio lighting, bright saturated colors, chunky cute shapes';
const OBJ = 'single game asset object, three-quarter top-down view (seen from the front and slightly above, showing the top face and the front face), centered, fills most of the frame, plain pure white background, no shadow on the ground';
const NEG_OBJ = 'phone, screen, device, frame, card, border, panel, text, letters, numbers, watermark, logo, blurry, photo, realistic, multiple objects, characters, people, ground shadow, scenery, floor, cropped';
const NEG_FLAT = 'text, letters, watermark, logo, blurry, photo, realistic, characters, people, objects, perspective, horizon, sky, vignette, frame, border';
const NEG_BG = 'HUD, game interface, buttons, icons, coins, stars, score, counters, numbers, menu, text, letters, watermark, logo, blurry, photo, realistic, characters, people, animals, frame, border, user interface';

// kind: obj (background removed, trimmed), tile (square texture), bg (wide scene)
const floor = (what) => ({ kind: 'tile', prompt: `Flat ground texture seen exactly straight from above (top-down orthographic), ${what}, even soft lighting, no objects standing up, fills the entire frame edge to edge. ${STYLE}.` });
const scene = (what) => ({ kind: 'bg', prompt: `Wide cheerful scenic illustration, landscape only, ${what}, soft depth of field, no characters, nothing in the center foreground. ${STYLE}.` });
const obj = (what) => ({ kind: 'obj', prompt: `${STYLE}. ${OBJ}: ${what}.` });

const GROUPS = {
  ui: {
    bg: scene('a bright colorful cartoon toy town playground seen from slightly above, with grass, little colorful houses, trees, balloons, confetti and blue sky, joyful party mood, soft blurred'),
    bot: obj('a cute friendly little round robot buddy head and body, white and light blue shiny plastic, big glowing cyan eyes, small antenna, smiling, front facing'),
    random: obj('a big shiny colorful toy dice with rounded corners showing rainbow colored dots'),
  },
  shared: {
    bomb: obj('a cute classic round cartoon bomb, glossy dark navy-black sphere with a soft white shine, a small silver metal cap on top and a short beige rope fuse sticking up that is NOT lit, no spark, no fire, no flame, a cute little smiling face'),
    block: obj('a heavy square steel block shaped like a cube, gray metal with big rivets on the corners and yellow-black warning stripes along the bottom'),
    blaster: obj('a colorful chunky toy water blaster seen from the side pointing to the right, pink body with turquoise tank and yellow trigger, cute and friendly, not realistic'),
    'item-bomb': obj('a power-up pickup: a rounded square glossy blue badge tile with a small round black cartoon bomb with a plus sign bubble on it, front facing'),
    'item-fire': obj('a power-up pickup: a rounded square glossy red-orange badge tile with a big bright yellow-orange cartoon flame on it, front facing'),
    'item-speed': obj('a power-up pickup: a rounded square glossy green badge tile with a white sneaker with little wings on it, front facing'),
    'item-kick': obj('a power-up pickup: a rounded square glossy purple badge tile with an orange boot kicking on it, front facing, nothing else around it'),
    'item-shield': obj('a power-up pickup: a rounded square glossy cyan badge tile with a shiny silver and blue shield on it, front facing'),
    'item-gun': obj('a power-up pickup: a rounded square glossy golden-yellow badge tile with a colorful pink and turquoise toy water pistol on it, front facing'),
  },
  park: {
    floor: floor('a lush bright green cartoon lawn with soft mowing stripes and a few tiny white and yellow flowers'),
    bg: scene('a sunny cartoon park with rolling green hills, round fluffy trees, flower beds, blue sky with puffy clouds'),
    pillar: obj('a square gray stone block shaped like a cube, rounded edges, with green moss and a little grass tuft on the top face'),
    wall: obj('a square trimmed green hedge shaped like a cube sitting on a short brown wooden base'),
    brick: obj('a wooden crate shaped like a cube, light brown planks with darker wood frame and small metal corner brackets'),
    bush: obj('a big round leafy green bush, very full and fluffy, with a couple of tiny flowers'),
  },
  beach: {
    floor: floor('smooth golden beach sand with tiny shells and soft ripples'),
    bg: scene('a bright tropical beach with turquoise sea, palm trees, a striped umbrella and blue sky'),
    pillar: obj('a square cube made of smooth gray beach rock with a little starfish on the top'),
    wall: obj('a plain square cube made of light driftwood planks with a thick rope wrapped around it, no writing, no sign'),
    brick: obj('a sandcastle block shaped like a cube with small tower battlements on top and a little flag'),
  },
  candy: {
    floor: floor('smooth plain pink strawberry frosting surface with tiny colorful sprinkles evenly spread, nothing placed on it, no cake, no fruit'),
    bg: scene('a candy land with lollipop trees, chocolate river, cotton candy clouds and gumdrop hills, pastel pink sky'),
    pillar: obj('a square cube made of pink and white striped hard candy, glossy'),
    wall: obj('a square cube made of a big glossy pink gummy block with white icing dripping on top'),
    brick: obj('a chocolate bar block shaped like a cube with square segments on the top face, milk chocolate brown, glossy'),
    jelly: obj('a flat round wobbly green jelly bounce pad, glossy translucent lime green gelatin cushion, low and wide'),
  },
  snow: {
    floor: floor('fresh soft white snow with gentle blue shading and a few sparkles'),
    bg: scene('a cozy snowy village with little wooden houses with snowy roofs, pine trees, falling snow, warm window lights'),
    pillar: obj('a square cube made of packed snow bricks like an igloo wall, white with light blue shading'),
    wall: obj('a square cube made of clear light blue ice, glossy with white frost on top'),
    brick: obj('a gift box shaped like a cube, red wrapping paper with a golden ribbon and bow on top'),
    ice: floor('slippery shiny pale blue ice with white scratches and reflections'),
  },
  toy: {
    floor: floor('a light blue play mat with a soft fabric texture and faint white dotted lines'),
    bg: scene('a giant colorful kids toy room with toy shelves, stuffed bears, building blocks and a window with daylight'),
    pillar: obj('a big yellow plastic toy building brick shaped like a cube with round studs on top'),
    wall: obj('a purple wooden toy block cube with rounded edges and a white star painted on the front'),
    brick: obj('a wooden alphabet toy block cube, colorful red blue and green painted faces with a big letter A on the front'),
  },
  lava: {
    floor: floor('dark gray metal factory floor plates with small rivets and faint orange glow at the seams'),
    bg: scene('a fun cartoon volcano factory with glowing orange lava pools, pipes, gears and smoke, dark red sky'),
    pillar: obj('a square dark metal cube block with bolts and orange glowing stripes on the edges'),
    wall: obj('a single square cube of dark volcanic rock with glowing orange lava cracks, floating alone on white'),
    brick: obj('a wooden barrel-sized cargo crate shaped like a cube, brown wood with dark metal bands, slightly scorched'),
    vent: obj('a flat square metal floor grate vent with dark slots and a red-orange glow inside, low and flat'),
  },
};

function run(script, args, tries = 3) {
  for (let k = 1; k <= tries; k++) {
    try {
      return execFileSync('node', [path.join(ROOT, 'tools', script), ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) {
      const msg = String(e.stderr || e.message);
      console.log(`  ! ${script} failed (try ${k}): ${msg.slice(0, 300).replace(/\s+/g, ' ')}`);
      if (/quota|exceeded|GPU limit|Too Many/i.test(msg)) throw new Error('QUOTA');
      if (k === tries) throw e;
    }
  }
}

const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);

const only = process.argv.slice(2);
try {
  for (const [group, jobs] of Object.entries(GROUPS)) {
    if (only.length && !only.includes(group)) continue;
    for (const [name, job] of Object.entries(jobs)) {
      const ext = job.kind === 'bg' ? 'jpg' : 'png';
      const out = path.join(OUT, group, `${name}.${ext}`);
      if (fs.existsSync(out)) continue;
      const raw = path.join(RAW, `${group}-${name}.png`);
      console.log(`${group}/${name} …`);
      fs.mkdirSync(path.dirname(raw), { recursive: true });
      fs.mkdirSync(path.dirname(out), { recursive: true });
      if (!fs.existsSync(raw)) {
        const aspect = job.kind === 'bg' ? '16:9' : '1:1';
        const neg = job.kind === 'obj' ? NEG_OBJ : job.kind === 'tile' ? NEG_FLAT : NEG_BG;
        run('genimage.mjs', [raw, job.prompt, '0', aspect, neg]);
      }
      if (job.kind === 'obj') {
        const tmp = out.replace(/\.png$/, '.full.png');
        run('nobg.mjs', [raw, tmp]);
        ff(['-i', tmp, '-vf', 'scale=256:-1', '-pix_fmt', 'rgba', out]);
        fs.unlinkSync(tmp);
      } else if (job.kind === 'tile') {
        ff(['-i', raw, '-vf', 'scale=512:512', out]);
      } else {
        ff(['-i', raw, '-vf', 'scale=1280:-1', '-q:v', '4', out]);
      }
      console.log(`  ✓ ${path.relative(ROOT, out)}`);
    }
    console.log(`GROUP ${group} DONE`);
  }
  console.log('ALL DONE');
} catch (e) {
  if (e.message === 'QUOTA') console.log('STOPPED: the daily GPU limit was reached. Run again later to continue.');
  else { console.log('STOPPED: ' + e.message); process.exitCode = 1; }
}
