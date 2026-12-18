import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

test('every script is listed with the current version, and the stamp is stable', () => {
  const html = fs.readFileSync('index.html', 'utf8'), { v } = JSON.parse(fs.readFileSync('version.json', 'utf8'));
  const { imports } = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/)[1]);
  const files = fs.readdirSync('js', { recursive: true }).map(f => './js/' + f.replaceAll('\\', '/')).filter(f => f.endsWith('.js')).sort();
  assert.deepEqual(Object.keys(imports), files);
  for (const [k, to] of Object.entries(imports)) assert.equal(to, k + '?v=' + v);
  assert.ok(html.includes(`js/main.js?v=${v}"`) && html.includes(`css/style.css?v=${v}"`) && html.includes(`name="version" content="${v}"`));
  assert.ok(html.indexOf('importmap') < html.indexOf('type="module"'));
  assert.equal(execFileSync('node', ['tools/version.mjs'], { encoding: 'utf8' }).trim(), 'version ' + v);
});
