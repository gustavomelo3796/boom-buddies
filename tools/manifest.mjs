// Write assets/manifest.json: the list of picture files that exist, so the game only asks for those.
// Run after adding pictures: node tools/manifest.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const ASSETS = path.join(ROOT, 'assets');
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(png|jpg)$/.test(e.name) && !/\.full\./.test(e.name)) files.push(path.relative(ASSETS, p).split(path.sep).join('/'));
  }
})(ASSETS);
files.sort();
fs.writeFileSync(path.join(ASSETS, 'manifest.json'), JSON.stringify(files, null, 0) + '\n');
console.log(`${files.length} pictures listed`);
