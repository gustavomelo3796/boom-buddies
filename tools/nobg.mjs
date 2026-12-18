// Remove the background of a picture with a public Hugging Face Space.
// Usage: node tools/nobg.mjs <in.png> <out.png>
import fs from 'node:fs';
import path from 'node:path';
import { authHeaders } from './hf.mjs';

const SPACE = 'https://not-lain-background-removal.hf.space';
const [inp, out] = process.argv.slice(2);
if (!inp || !out) { console.error('usage: node tools/nobg.mjs in.png out.png'); process.exit(1); }

const form = new FormData();
form.append('files', new Blob([fs.readFileSync(inp)], { type: 'image/png' }), path.basename(inp));
const up = await fetch(`${SPACE}/gradio_api/upload`, { method: 'POST', body: form, headers: authHeaders });
if (!up.ok) { console.error('upload failed', up.status, await up.text()); process.exit(1); }
const [remotePath] = await up.json();

const start = await fetch(`${SPACE}/gradio_api/call/png`, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders },
  body: JSON.stringify({ data: [{ path: remotePath, meta: { _type: 'gradio.FileData' } }] }),
});
if (!start.ok) { console.error('start failed', start.status, await start.text()); process.exit(1); }
const { event_id } = await start.json();
const text = await (await fetch(`${SPACE}/gradio_api/call/png/${event_id}`, { headers: authHeaders })).text();
const done = text.split('\n\n').find(b => b.startsWith('event: complete'));
if (!done) { console.error('failed:\n' + text.slice(0, 800)); process.exit(1); }
const file = JSON.parse(done.split('\ndata: ')[1])[0];
const url = file.url || `${SPACE}/gradio_api/file=${file.path}`;
const bin = await fetch(url, { headers: authHeaders });
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.from(await bin.arrayBuffer()));
console.log(JSON.stringify({ out }));
