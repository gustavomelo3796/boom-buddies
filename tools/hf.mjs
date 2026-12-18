// Shared Hugging Face helpers: optional token from HF_TOKEN or a private .hf-token file in your user folder (preferred, outside OneDrive) or the project folder.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
function readToken() {
  if (process.env.HF_TOKEN) return process.env.HF_TOKEN.trim();
  for (const f of [path.join(os.homedir(), '.hf-token'), path.join(ROOT, '.hf-token')]) {
    try { return fs.readFileSync(f, 'utf8').trim(); } catch { /* try next */ }
  }
  return '';
}
const token = readToken();
export const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};
export const hasToken = !!token;
