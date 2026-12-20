// Make every character picture: outfit 1 from text for all characters first, then outfits 2-8 by editing outfit 1 (same face).
// Skips pictures that already exist, so it can be re-run after a pause or a daily limit.
// Usage: node tools/makeall.mjs [characterId ...] [first]   (first: only outfit 1)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const RAW = path.join(ROOT, 'art-raw');
const OUT = path.join(ROOT, 'assets', 'characters');

const STYLE = 'Stylized 3D cartoon character for a colorful mobile party game, chunky cute proportions: big head, small body, large expressive eyes, bold eyebrows, confident friendly smile. Smooth soft-plastic toy-like materials, soft studio lighting, bright saturated colors. Full body, standing straight, facing the viewer, arms relaxed at sides, empty hands, both feet visible, centered, nothing cropped. Plain pure white background.';

const CHARS = {
  rosa: ['A cheerful young woman chef with big bouncy curly brown hair, light skin with rosy cheeks, brown eyes', [
    'classic white chef jacket, tall puffy white chef hat, red neck scarf, dark gray pants, black shoes',
    'pastel pink chef jacket with a white apron, pink chef hat, white pants, pink shoes',
    'red t-shirt with a white apron with a pizza print, green pants, red cap worn backwards, no chef hat',
    'brown shirt, black apron, orange bandana on the head, dark pants, no chef hat',
    'navy blue Japanese chef outfit, red headband, red sash belt, no chef hat',
    'pink-and-white striped shirt, light blue overalls, a big pink bow in the hair, no chef hat',
    'red Christmas sweater with green trim, a Santa hat, white pants',
    'purple royal robe with gold trim, a small golden crown, short gold cape, no chef hat',
  ]],
  nova: ['An adventurous young woman astronaut with a bright orange-red ponytail, light skin with freckles, green eyes', [
    'white and silver space suit with blue stripes, round clear glass helmet, mission badge on the chest',
    'orange space suit with white details, round clear glass helmet, utility belt',
    'dark navy suit covered in little yellow stars, a yellow visor over the eyes, no helmet',
    'light gray moon suit, big cyan headphones, chest badge, no helmet',
    'brown leather pilot jacket, olive green pants, old-style aviator cap with goggles, yellow scarf, no helmet',
    'red jacket with white rocket patches, white pants, red-and-white beanie, no helmet',
    'green jumpsuit, a headband with two bouncy purple antennae, no helmet',
    'blue captain uniform with gold buttons, a short white cape, a small silver tiara with a star, no helmet',
  ]],
  dakota: ['A spunky young cowgirl with two long auburn braids, light tan skin, green eyes', [
    'orange plaid shirt, brown leather vest, blue jeans, brown cowboy hat, brown boots',
    'red shirt with a pink neck scarf, blue jeans, pink cowboy hat, white boots',
    'sand-colored shirt, red bandana tied on the head, brown vest, brown pants, no cowboy hat',
    'brown shirt with a shiny gold star badge, dark pants, tan cowboy hat',
    'sparkly pink fringe jacket covered in little stars, white pants, white cowboy hat',
    'denim overalls over a striped red shirt, straw hat',
    'warm red wool coat, brown pants, cream knit beanie, cream scarf, no cowboy hat',
    'black shirt and black pants, purple belt, black cowboy hat',
  ]],
  zuri: ['A fun young woman rock star with a huge round fluffy purple puff of hair, light skin, purple eyes', [
    'purple t-shirt with yellow stars, black pants, big yellow headphones',
    'black jacket with green lightning bolts, red pants, studded belt, no headphones',
    'shiny gold sequin top, white bell-bottom pants, pink star-shaped sunglasses, no headphones',
    'pink-and-white striped top, white skirt over leggings, big white bow in the hair, no headphones',
    'navy suit with a red scarf, red beret, no headphones',
    'turquoise top, orange pants, colorful flower crown, no headphones',
    'golden dress, white cape, small sparkling tiara, no headphones',
    'teal hoodie, black pants, yellow cap, no headphones',
  ]],
  marco: ['A jolly pirate man with a thick short dark-brown beard and messy dark hair, light skin, brown eyes', [
    'long blue captain coat with gold buttons, black pants, black three-cornered pirate hat with a gold star, wide belt, black boots',
    'white-and-blue striped sailor shirt, navy pants, white sailor cap, no pirate hat',
    'pale mint-green glowing coat, gray pants, faded gray three-cornered pirate hat, friendly not scary',
    'orange Hawaiian shirt with green leaves, cream shorts, green bandana, no pirate hat',
    'brown explorer shirt, brown vest, wide straw hat, no pirate hat',
    'navy admiral jacket with gold medals, white pants, black three-cornered pirate hat with gold trim',
    'red shirt, black vest, black pants, red bandana, no pirate hat',
    'green shirt, yellow pants, red cap, and a small friendly cartoon parrot sitting on one shoulder, no pirate hat',
  ]],
  walt: ['A sweet bald grandpa with fluffy white hair on the sides, a big bushy white mustache, light skin with rosy cheeks, blue eyes', [
    'green shirt, blue overalls, yellow gardening apron, straw hat',
    'bright yellow raincoat, blue pants, yellow rain hat, no straw hat',
    'pink polo shirt with green stripes, white pants, green golf cap, no straw hat',
    'white shirt, red apron, white chef hat, no straw hat',
    'red sweater with white stripes, brown pants, slippers, no hat',
    'red holiday suit with white fluffy trim and black belt, Santa hat',
    'khaki explorer shirt and shorts, green vest, safari hat',
    'long purple wizard robe with yellow stars, tall pointy purple wizard hat',
  ]],
  kenji: ['An energetic young ninja man with spiky dark hair, light skin, blue eyes, determined friendly look', [
    'black ninja suit with a teal belt, black hood and face mask showing only the eyes',
    'teal ninja suit, dark belt, teal hood and face mask showing only the eyes',
    'white karate uniform, black belt, red headband, no hood, no mask, spiky hair visible',
    'red samurai armor with gold details, black samurai helmet with two golden horns, no mask',
    'gray hoodie, blue jeans, red cap, sneakers, no mask',
    'white ninja suit, light blue belt, white hood and mask showing only the eyes',
    'golden martial-arts jacket with a red dragon pattern, red pants, red headband, no mask, no hood',
    'green-and-black striped shirt, black pants, yellow beanie, no mask',
  ]],
  // Replaced Sprout the monster (user decision).
  bella: ['A graceful cheerful young woman ballerina with long blonde balayage hair (dark ash-brown roots at the parting melting into bright creamy blonde lengths, bright blonde face-framing strands, big loose beachy waves, falling over both shoulders), light skin with rosy cheeks, blue eyes', [
    'pink ballerina outfit: pink long-sleeved ballet bodice with a small satin bow, layered fluffy pink tulle tutu skirt, light pink tights, pink ballet slippers with ribbons around the ankles, a small pink satin bow in the hair',
    'white swan ballerina outfit with soft feather details, white tutu, white tights, white ballet slippers, small silver tiara',
    'lavender ballerina outfit with tiny sparkles, lavender tutu, white tights, lavender ballet slippers, flower crown',
    'sky blue ballerina outfit with snowflake details, blue tutu, white tights, white ballet slippers, small crystal tiara',
    'cozy dance practice outfit: pink wrap sweater, gray leggings, pink leg warmers, ballet slippers, hair in a loose ponytail',
    'red holiday ballerina outfit with white fluffy trim, red tutu, white tights, red ballet slippers, Santa hat',
    'mint green fairy ballerina outfit with leaf details, green tutu, white tights, small sparkly fairy wings',
    'golden royal ballerina outfit, gold and cream tutu, cream tights, gold ballet slippers, small golden crown',
  ]],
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

function finish(rawFile, outFile) {
  const tmp = outFile.replace(/\.png$/, '.full.png');
  run('nobg.mjs', [rawFile, tmp]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-vf', 'scale=-1:512', '-pix_fmt', 'rgba', outFile]);
  fs.unlinkSync(tmp);
}

const VIEWS = {
  back: 'Show this exact same character seen from directly behind (back view): we see the back of the head, hair and outfit, standing straight, arms relaxed at sides, both feet visible, same size, same proportions, same 3D cartoon style. Plain pure white background.',
  side: 'Show this exact same character in side profile view, facing to the RIGHT (nose and toes pointing to the right edge of the image), walking pose with one leg forward and one leg back, arms relaxed, full body, both feet visible, same face, same outfit, same proportions, same 3D cartoon style. Plain pure white background.',
};

let only = process.argv.slice(2);
const viewsMode = only.includes('views');
const LAST = only.includes('first') ? 1 : 8;
only = only.filter(a => a !== 'views' && a !== 'first');
fs.mkdirSync(RAW, { recursive: true });
if (viewsMode) {
  // Back + side view for every outfit picture that exists (outfit 1 of all characters first).
  try {
    for (let n = 1; n <= LAST; n++) for (const id of Object.keys(CHARS)) {
      if (only.length && !only.includes(id)) continue;
      const rawFront = path.join(RAW, `${id}-${n}.png`);
      if (!fs.existsSync(path.join(OUT, id, `${n}.png`)) || !fs.existsSync(rawFront)) continue;
      for (const [view, instr] of Object.entries(VIEWS)) {
        const out = path.join(OUT, id, `${n}-${view}.png`);
        if (fs.existsSync(out)) continue;
        const raw = path.join(RAW, `${id}-${n}-${view}.png`);
        console.log(`${id} ${n} ${view} …`);
        if (!fs.existsSync(raw)) run('editimage.mjs', [rawFront, raw, instr]);
        finish(raw, out);
        console.log(`  ✓ ${path.relative(ROOT, out)}`);
      }
    }
    console.log('ALL DONE');
  } catch (e) {
    if (e.message === 'QUOTA') console.log('STOPPED: the daily GPU limit was reached. Run again later to continue.');
    else { console.log('STOPPED: ' + e.message); process.exitCode = 1; }
  }
  process.exit();
}
try {
  // Outfit 1 for every character first, then outfit 2 for all, and so on.
  for (let n = 1; n <= LAST; n++) for (const [id, [base, outfits]] of Object.entries(CHARS)) {
    if (only.length && !only.includes(id)) continue;
    const raw1 = path.join(RAW, `${id}-1.png`);
    {
      const raw = path.join(RAW, `${id}-${n}.png`);
      const out = path.join(OUT, id, `${n}.png`);
      if (fs.existsSync(out)) continue;
      console.log(`${id} ${n}/8 …`);
      if (!fs.existsSync(raw)) {
        if (n === 1) run('genimage.mjs', [raw, `${STYLE} ${base}, wearing ${outfits[0]}.`]);
        else run('editimage.mjs', [raw1, raw, `Keep exactly the same character, face, hair, body shape, pose, size and 3D cartoon style. Only change the outfit: ${outfits[n - 1]}. Plain pure white background.`]);
      }
      finish(raw, out);
      console.log(`  ✓ ${path.relative(ROOT, out)}`);
    }
    if (id === Object.keys(CHARS).at(-1)) console.log(`ROUND ${n} DONE`);
  }
  console.log('ALL DONE');
} catch (e) {
  if (e.message === 'QUOTA') console.log('STOPPED: the free daily GPU limit was reached. Run again later to continue.');
  else { console.log('STOPPED: ' + e.message); process.exitCode = 1; }
}
