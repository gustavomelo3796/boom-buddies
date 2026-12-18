// Stamps the game with a version number, so phones never mix old and new files. Runs by itself before the tests (npm test).
// When the code or the styles changed: adds 1, writes version.json, and lists every script in index.html as file.js?v=NUMBER.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
const root = path.resolve(import.meta.dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const scripts = fs.readdirSync(path.join(root, 'js'), { recursive: true }).map(f => 'js/' + f.replaceAll('\\', '/')).filter(f => f.endsWith('.js')).sort();
const unstamp = html => html.replace(/[ \t]*<!-- version -->[\s\S]*?<!-- \/version -->\n/, '').replace(/(js\/main\.js|css\/style\.css)(\?v=\d+)?"/g, '$1"');
const page = unstamp(read('index.html')), hash = createHash('sha1');
for (const t of [page, read('css/style.css'), ...scripts.map(f => f + read(f))]) hash.update(t);
const now = hash.digest('hex').slice(0, 12), old = fs.existsSync(path.join(root, 'version.json')) ? JSON.parse(read('version.json')) : { v: 20 };
const v = old.hash === now ? old.v : old.v + 1;
const map = { imports: Object.fromEntries(scripts.map(f => ['./' + f, `./${f}?v=${v}`])) };
const block = `  <!-- version -->\n  <meta name="version" content="${v}">\n  <script type="importmap">${JSON.stringify(map)}</script>\n  <!-- /version -->\n`;
const out = page.replace('js/main.js"', `js/main.js?v=${v}"`).replace('css/style.css"', `css/style.css?v=${v}"`).replace('</head>', block + '</head>');
if (out !== read('index.html')) fs.writeFileSync(path.join(root, 'index.html'), out);
fs.writeFileSync(path.join(root, 'version.json'), JSON.stringify({ v, hash: now }) + '\n');
console.log(`version ${v}`);
