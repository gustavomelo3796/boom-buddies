// Generate a character picture with a public Hugging Face image Space.
// Usage: node tools/genimage.mjs <out.png> "<prompt>" [seed|0] [aspect] [negative]
import fs from 'node:fs';
import path from 'node:path';
import { authHeaders } from './hf.mjs';

const SPACE = 'https://mcp-tools-qwen-image.hf.space';
const [out, prompt, seedArg0, aspect = '3:4', negArg] = process.argv.slice(2);
const seedArg = seedArg0 && seedArg0 !== '0' ? seedArg0 : '';
if (!out || !prompt) { console.error('usage: node tools/genimage.mjs out.png "prompt" [seed]'); process.exit(1); }

const negative = negArg || 'text, watermark, logo, blurry, low resolution, cropped feet, cropped head, weapon, props in hands, photo, realistic, multiple characters, ground shadow, background scenery';
const seed = seedArg ? Number(seedArg) : 0;
const body = { data: [prompt, seed, !seedArg, aspect, negative, 4, 20] };

const start = await fetch(`${SPACE}/gradio_api/call/generate_image`, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders }, body: JSON.stringify(body),
});
if (!start.ok) { console.error('start failed', start.status, await start.text()); process.exit(1); }
const { event_id } = await start.json();

const res = await fetch(`${SPACE}/gradio_api/call/generate_image/${event_id}`, { headers: authHeaders });
const text = await res.text();
const done = text.split('\n\n').find(b => b.startsWith('event: complete'));
if (!done) { console.error('generation failed:\n' + text.slice(0, 800)); process.exit(1); }
const data = JSON.parse(done.split('\ndata: ')[1]);
const img = data[0];
const url = img.url || `${SPACE}/gradio_api/file=${img.path}`;
const bin = await fetch(url, { headers: authHeaders });
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.from(await bin.arrayBuffer()));
console.log(JSON.stringify({ out, seed: data[1] }));
