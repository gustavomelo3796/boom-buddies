// The list of pictures that exist (assets/manifest.json, written by tools/manifest.mjs).
// Resolves to a Set of paths, or null if there is no list (then everything is tried).
export const assetList = typeof fetch === 'undefined' ? Promise.resolve(null)
  : fetch('assets/manifest.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(a => a && new Set(a)).catch(() => null);
export const hasAsset = (list, p) => !list || list.has(p);
