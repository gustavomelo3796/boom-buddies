// mulberry32: small seeded random generator.
export function nextRand(stateObj) {
  stateObj.rs = (stateObj.rs + 0x6D2B79F5) >>> 0;
  let t = stateObj.rs;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function createRng(seed) {
  const st = { rs: seed >>> 0 };
  return () => nextRand(st);
}
