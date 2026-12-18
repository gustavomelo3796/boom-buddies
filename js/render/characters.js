import { assetList, hasAsset } from './manifest.js';
// Eight original cartoon characters (4 women, 3 men, 1 cute monster), each with 8 free outfits.
// Everything is drawn with Canvas paths: big heads, big eyes, thick outlines.

const OUT = '#2b1d14';

// outfit: [name, top, bottom, accent, hat, extra]
export const CHARACTERS = [
  {
    id: 'rosa', name: 'Rosa', role: 'Chef', gender: 'f', color: '#e8423f', skin: '#f6cfae', hair: '#5a2e18', hairStyle: 'curly', eyes: '#a0602a',
    outfits: [
      ['Head Chef', '#ffffff', '#3b3b46', '#e8423f', 'chef', 'scarf'],
      ['Pastry Queen', '#ffb3d1', '#ffffff', '#ff6fa5', 'chef', 'apron'],
      ['Pizza Party', '#e8423f', '#2f7d3b', '#ffffff', 'cap', 'apron'],
      ['BBQ Boss', '#7a4a2a', '#2c2c34', '#f2a33a', 'bandana', 'apron'],
      ['Sushi Master', '#22325f', '#22325f', '#e8423f', 'headband', 'belt'],
      ['Candy Cook', '#ff8fc8', '#7fd3ff', '#ffffff', 'bow', 'stripes'],
      ['Holiday Baker', '#d9282f', '#ffffff', '#2e8b3d', 'santa', 'scarf'],
      ['Royal Feast', '#7b3fb8', '#f2c14e', '#f2c14e', 'crown', 'cape'],
    ],
  },
  {
    id: 'nova', name: 'Nova', role: 'Astronaut', gender: 'f', color: '#dfe6ee', skin: '#ffe1cf', hair: '#e2582b', hairStyle: 'ponytail', eyes: '#2f6b3a',
    outfits: [
      ['Space Suit', '#eef2f6', '#c9d3dd', '#3f8de0', 'helmet', 'badge'],
      ['Mars Explorer', '#f08a3c', '#b85520', '#ffffff', 'helmet', 'belt'],
      ['Galaxy', '#1d2357', '#1d2357', '#ffd84a', 'visor', 'stars'],
      ['Moon Walker', '#b8c2cc', '#7f8a96', '#5be0ff', 'headphones', 'badge'],
      ['Jet Pilot', '#8a5a32', '#4a5d3a', '#f2d14b', 'pilot', 'scarf'],
      ['Rocket Girl', '#e33b48', '#ffffff', '#ffffff', 'beanie', 'stars'],
      ['Alien Friend', '#6fdc6a', '#2d7d2a', '#c57bff', 'antenna', 'none'],
      ['Star Captain', '#2a62c9', '#f2f2f2', '#ffd84a', 'tiara', 'cape'],
    ],
  },
  {
    id: 'dakota', name: 'Dakota', role: 'Cowgirl', gender: 'f', color: '#f28a1e', skin: '#f2c8a0', hair: '#8a4a1f', hairStyle: 'braids', eyes: '#4f8a3a',
    outfits: [
      ['Ranch Hand', '#f28a1e', '#3a5fa0', '#8a5a2b', 'cowboy', 'vest'],
      ['Rodeo Star', '#e8423f', '#3a5fa0', '#ff9fc6', 'cowboy', 'scarf'],
      ['Desert Rider', '#d8b98a', '#8a6a4a', '#c0392b', 'bandana', 'vest'],
      ['Sheriff', '#8a5a2b', '#3b3b46', '#f2c14e', 'cowboy', 'badge'],
      ['Country Singer', '#ff9fc6', '#ffffff', '#ffffff', 'cowboy', 'stars'],
      ['Farm Girl', '#3a5fa0', '#3a5fa0', '#e8423f', 'straw', 'stripes'],
      ['Winter Ranch', '#c94f3b', '#5a4632', '#f4e3c3', 'beanie', 'scarf'],
      ['Night Rider', '#2c2c34', '#2c2c34', '#9b59ff', 'cowboy', 'belt'],
    ],
  },
  {
    id: 'zuri', name: 'Zuri', role: 'Rock Star', gender: 'f', color: '#9b4dff', skin: '#ffdcc8', hair: '#a54ee8', hairStyle: 'afro', eyes: '#7a2fc0',
    outfits: [
      ['Purple Rock', '#9b4dff', '#2c2c34', '#ffd84a', 'headphones', 'stars'],
      ['Punk Spark', '#2c2c34', '#c0392b', '#38e07b', 'none', 'belt'],
      ['Disco Fever', '#f2c14e', '#ffffff', '#ff4fa3', 'none', 'stars'],
      ['Pop Idol', '#ff6fb5', '#ffffff', '#ffffff', 'bow', 'stripes'],
      ['Jazz Night', '#22325f', '#22325f', '#e8423f', 'beret', 'scarf'],
      ['Festival', '#3fd0c9', '#f28a1e', '#ff6fb5', 'flowers', 'none'],
      ['Golden Diva', '#e8b931', '#e8b931', '#ffffff', 'tiara', 'cape'],
      ['DJ Beats', '#13a89e', '#2c2c34', '#ffd84a', 'cap', 'badge'],
    ],
  },
  {
    id: 'marco', name: 'Marco', role: 'Pirate', gender: 'm', color: '#2f6fe0', skin: '#f3cba6', hair: '#3a2416', hairStyle: 'short', beard: 'beard', eyes: '#8a5a2a',
    outfits: [
      ['Captain', '#2f6fe0', '#2c2c34', '#f2c14e', 'tricorn', 'belt'],
      ['Sailor', '#ffffff', '#22325f', '#2f6fe0', 'sailor', 'stripes'],
      ['Ghost Pirate', '#9fc9b4', '#5d7d6e', '#d9f7e8', 'tricorn', 'scarf'],
      ['Beach Pirate', '#f28a1e', '#f2e3b3', '#38b06a', 'bandana', 'stars'],
      ['Treasure Hunter', '#8a6a4a', '#5a4632', '#f2c14e', 'straw', 'vest'],
      ['Navy Admiral', '#22325f', '#ffffff', '#f2c14e', 'tricorn', 'badge'],
      ['Red Beard', '#c0392b', '#2c2c34', '#2c2c34', 'bandana', 'vest'],
      ['Parrot Pal', '#38b06a', '#f2c14e', '#e8423f', 'cap', 'scarf'],
    ],
  },
  {
    id: 'walt', name: 'Walt', role: 'Grandpa Gardener', gender: 'm', color: '#3aa64a', skin: '#ffd9bf', hair: '#f4f4f4', hairStyle: 'bald', beard: 'mustache', eyes: '#3b5aa0',
    outfits: [
      ['Gardener', '#3aa64a', '#6b8fd0', '#f2d14b', 'straw', 'apron'],
      ['Fisherman', '#f2d14b', '#3a5fa0', '#f2d14b', 'beanie', 'vest'],
      ['Golf Day', '#ff9fc6', '#f4f4f4', '#3aa64a', 'cap', 'stripes'],
      ['Grill Master', '#ffffff', '#3b3b46', '#e8423f', 'chef', 'apron'],
      ['Cozy Sweater', '#c0392b', '#6b5a4a', '#f4f4f4', 'none', 'stripes'],
      ['Holiday Grandpa', '#d9282f', '#d9282f', '#ffffff', 'santa', 'belt'],
      ['Explorer', '#c9b38a', '#8a6a4a', '#3aa64a', 'straw', 'vest'],
      ['Wizard', '#5b3fb8', '#5b3fb8', '#ffd84a', 'wizard', 'stars'],
    ],
  },
  {
    id: 'kenji', name: 'Kenji', role: 'Ninja', gender: 'm', color: '#13a8a0', skin: '#ffe3c6', hair: '#26313d', hairStyle: 'spiky', eyes: '#3a7ad0',
    outfits: [
      ['Shadow', '#2c2c34', '#2c2c34', '#13a8a0', 'hood', 'belt'],
      ['Teal Ninja', '#13a8a0', '#0d6e69', '#2c2c34', 'hood', 'belt'],
      ['Karate Kid', '#ffffff', '#ffffff', '#2c2c34', 'headband', 'belt'],
      ['Red Samurai', '#c0392b', '#2c2c34', '#f2c14e', 'samurai', 'belt'],
      ['Street Style', '#8a929c', '#3a5fa0', '#e8423f', 'cap', 'badge'],
      ['Snow Ninja', '#f4f8ff', '#cfe0f2', '#5bb0ff', 'hood', 'belt'],
      ['Gold Dragon', '#e8b931', '#c0392b', '#c0392b', 'headband', 'stars'],
      ['Skater', '#38b06a', '#2c2c34', '#f2d14b', 'beanie', 'stripes'],
    ],
  },
  {
    id: 'sprout', name: 'Sprout', role: 'Cute Monster', gender: 'x', monster: true, color: '#5fcf4a', skin: '#6fd65a', hair: '#3aa63a', eyes: '#2b6a1f',
    outfits: [
      ['Fresh Sprout', '#6fd65a', '#c9f5a8', '#ff7aa8', 'none', 'none'],
      ['Berry Blob', '#ff7aa8', '#ffd0e2', '#ffd84a', 'bow', 'none'],
      ['Blueberry', '#5aa8ff', '#cfe6ff', '#ffffff', 'beanie', 'scarf'],
      ['Pumpkin Patch', '#ff9a3c', '#ffe0b8', '#3aa63a', 'straw', 'none'],
      ['Snowball', '#eef6ff', '#ffffff', '#5aa8ff', 'santa', 'scarf'],
      ['Lava Pup', '#ff5a4a', '#ffc2a8', '#ffd84a', 'samurai', 'belt'],
      ['Party Bean', '#ffd84a', '#fff3b8', '#9b4dff', 'party', 'stars'],
      ['Monster King', '#9b6bff', '#e2d4ff', '#ffd84a', 'crown', 'cape'],
    ],
  },
];

export const SLOT_COLORS = ['#ff4d4d', '#3d9bff', '#ffd23f', '#3ccf6a'];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
// Toon shading: every filled shape gets a soft dark edge bottom-right and a light edge top-left.
let shadePx = 0;
function fs(ctx, fill, lw = 3) {
  ctx.fillStyle = fill; ctx.fill();
  if (shadePx > 0 && typeof fill === 'string') {
    ctx.save();
    ctx.clip();
    ctx.lineWidth = 14; ctx.strokeStyle = fill;
    ctx.shadowColor = 'rgba(40,20,60,.32)'; ctx.shadowBlur = shadePx * 1.6;
    ctx.shadowOffsetX = -shadePx; ctx.shadowOffsetY = -shadePx * 1.3;
    ctx.stroke();
    ctx.shadowColor = 'rgba(255,255,255,.45)'; ctx.shadowBlur = shadePx * 1.2;
    ctx.shadowOffsetX = shadePx * 0.7; ctx.shadowOffsetY = shadePx * 0.9;
    ctx.stroke();
    ctx.restore();
  }
  ctx.lineWidth = lw * 1.15; ctx.strokeStyle = OUT; ctx.stroke();
}
function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
function ellipse(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}
export { shade };

const HEAD_Y = -80, HEAD_R = 31;

// ---------- hair ----------
function hairBack(ctx, ch, view) {
  const c = ch.hair;
  switch (ch.hairStyle) {
    case 'afro':
      circle(ctx, 0, HEAD_Y - 6, 44); fs(ctx, c);
      break;
    case 'curly':
      for (const [x, y, r] of [[-30, -78, 12], [30, -78, 12], [-26, -62, 10], [26, -62, 10]]) { circle(ctx, x, y, r); fs(ctx, c, 2.5); }
      break;
    case 'ponytail':
      if (view !== 'front') { ellipse(ctx, view === 'back' ? 0 : -30, -66, 11, 22); fs(ctx, c); }
      break;
    case 'braids':
      if (view === 'back') { for (const x of [-16, 16]) { rr(ctx, x - 6, -80, 12, 44, 6); fs(ctx, c); } }
      break;
  }
}

function hairFront(ctx, ch, view) {
  const c = ch.hair;
  ctx.save();
  switch (ch.hairStyle) {
    case 'afro':
      if (view === 'back') { circle(ctx, 0, HEAD_Y - 4, 40); fs(ctx, c); break; }
      ctx.beginPath(); ctx.arc(0, HEAD_Y - 2, 33, Math.PI * 1.05, Math.PI * 1.95); ctx.quadraticCurveTo(0, HEAD_Y - 18, -32, HEAD_Y - 10); fs(ctx, c);
      break;
    case 'curly':
      if (view === 'back') { circle(ctx, 0, HEAD_Y, 33); fs(ctx, c); break; }
      for (const [x, y, r] of [[-22, -102, 12], [-6, -108, 13], [12, -106, 12], [25, -96, 11], [-30, -90, 10], [30, -86, 9]]) { circle(ctx, x, y, r); fs(ctx, c, 2.5); }
      break;
    case 'ponytail':
      if (view === 'back') { circle(ctx, 0, HEAD_Y - 2, 32); fs(ctx, c); break; }
      ctx.beginPath(); ctx.arc(0, HEAD_Y, 33, Math.PI * 1.0, Math.PI * 2.0); ctx.quadraticCurveTo(12, HEAD_Y - 20, -8, HEAD_Y - 14); ctx.quadraticCurveTo(-24, HEAD_Y - 8, -33, HEAD_Y + 4); fs(ctx, c);
      if (view === 'front') { ellipse(ctx, 34, -70, 8, 18); fs(ctx, c); }
      break;
    case 'braids':
      if (view === 'back') { circle(ctx, 0, HEAD_Y - 2, 32); fs(ctx, c); break; }
      ctx.beginPath(); ctx.arc(0, HEAD_Y, 33, Math.PI * 1.0, Math.PI * 2.0); ctx.quadraticCurveTo(0, HEAD_Y - 22, -33, HEAD_Y); fs(ctx, c);
      for (const x of [-34, 34]) {
        for (let k = 0; k < 4; k++) { ellipse(ctx, x, -70 + k * 9, 7, 6); fs(ctx, c, 2.5); }
        circle(ctx, x, -36, 4); fs(ctx, ch.outfitAccent || '#e8423f', 2);
      }
      break;
    case 'short':
      if (view === 'back') { ctx.beginPath(); ctx.arc(0, HEAD_Y, 33, Math.PI * 0.9, Math.PI * 2.1); fs(ctx, c); break; }
      ctx.beginPath(); ctx.arc(0, HEAD_Y, 33, Math.PI * 1.05, Math.PI * 1.95); ctx.quadraticCurveTo(10, HEAD_Y - 24, -32, HEAD_Y - 8); fs(ctx, c);
      break;
    case 'spiky':
      if (view === 'back') { circle(ctx, 0, HEAD_Y - 2, 32); fs(ctx, c); }
      ctx.beginPath();
      ctx.moveTo(-33, HEAD_Y - 4);
      const pts = [[-36, -114], [-20, -106], [-12, -124], [2, -108], [14, -124], [20, -104], [36, -114], [33, HEAD_Y - 4]];
      for (const [x, y] of pts) ctx.lineTo(x, y);
      ctx.quadraticCurveTo(0, HEAD_Y - 16, -33, HEAD_Y - 4); fs(ctx, c);
      break;
    case 'flattop':
      if (view === 'back') { ctx.beginPath(); ctx.arc(0, HEAD_Y, 33, Math.PI * 0.95, Math.PI * 2.05); fs(ctx, c); }
      ctx.beginPath(); ctx.moveTo(-31, HEAD_Y - 8); ctx.lineTo(-29, -118); ctx.quadraticCurveTo(0, -124, 29, -118); ctx.lineTo(31, HEAD_Y - 8);
      ctx.quadraticCurveTo(0, HEAD_Y - 20, -31, HEAD_Y - 8); fs(ctx, c);
      break;
    case 'bald':
      ellipse(ctx, -31, -78, 8, 12); fs(ctx, c, 2.5);
      ellipse(ctx, 31, -78, 8, 12); fs(ctx, c, 2.5);
      if (view === 'back') { ctx.beginPath(); ctx.arc(0, -72, 30, Math.PI * 0.1, Math.PI * 0.9); fs(ctx, c, 2.5); }
      break;
  }
  ctx.restore();
}

// ---------- face ----------
// Huge round cartoon eyes: white, coloured iris ring, big pupil, big shine.
function bigEyes(ctx, irisColor, lashes, blink, y) {
  for (const x of [-13, 13]) {
    if (blink) {
      ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.quadraticCurveTo(x, y + 6, x + 10, y);
      ctx.lineWidth = 3.5; ctx.strokeStyle = OUT; ctx.stroke();
      continue;
    }
    ellipse(ctx, x, y, 10.5, 12.5); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.stroke();
    ellipse(ctx, x + 1.5, y + 2, 6.5, 7.5); ctx.fillStyle = irisColor; ctx.fill();
    ellipse(ctx, x + 1.5, y + 2, 4, 5); ctx.fillStyle = '#111'; ctx.fill();
    circle(ctx, x + 3.5, y - 1, 2.2); ctx.fillStyle = '#fff'; ctx.fill();
    if (lashes) {
      ctx.beginPath(); ctx.ellipse(x, y, 11, 13, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.lineWidth = 4.5; ctx.strokeStyle = OUT; ctx.stroke();
      const s = Math.sign(x);
      ctx.beginPath(); ctx.moveTo(x + s * 9, y - 8); ctx.lineTo(x + s * 15, y - 11); ctx.lineWidth = 3.5; ctx.stroke();
    }
  }
}

function face(ctx, ch, blink) {
  const f = ch.gender === 'f';
  bigEyes(ctx, ch.eyes, f, blink, -78);
  // brows
  ctx.strokeStyle = ch.hairStyle === 'bald' ? '#cfcfcf' : shade(ch.hair, -10); ctx.lineCap = 'round';
  ctx.lineWidth = f ? 4 : 6.5;
  ctx.beginPath(); ctx.moveTo(-22, -97); ctx.quadraticCurveTo(-14, -102, -5, -97);
  ctx.moveTo(5, -97); ctx.quadraticCurveTo(14, -104, 22, -99); ctx.stroke();
  // cheeks
  ctx.globalAlpha = 0.35; ctx.fillStyle = '#ff6f7f';
  ellipse(ctx, -23, -62, 6, 3.5); ctx.fill(); ellipse(ctx, 23, -62, 6, 3.5); ctx.fill();
  ctx.globalAlpha = 1;
  // mouth
  ctx.beginPath(); ctx.moveTo(-9, -60); ctx.quadraticCurveTo(1, -51, 11, -62);
  ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.stroke();
  
  // facial hair
  if (ch.beard === 'beard') {
    ctx.beginPath(); ctx.moveTo(-28, -72); ctx.quadraticCurveTo(-26, -42, 0, -44); ctx.quadraticCurveTo(26, -42, 28, -72);
    ctx.quadraticCurveTo(14, -58, 0, -60); ctx.quadraticCurveTo(-14, -58, -28, -72); fs(ctx, ch.hair, 2.5);
    ctx.beginPath(); ctx.moveTo(-6, -58); ctx.quadraticCurveTo(0, -54, 6, -58); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  } else if (ch.beard === 'mustache') {
    ctx.beginPath(); ctx.moveTo(0, -66); ctx.quadraticCurveTo(-10, -72, -18, -62); ctx.quadraticCurveTo(-8, -63, 0, -62);
    ctx.quadraticCurveTo(8, -63, 18, -62); ctx.quadraticCurveTo(10, -72, 0, -66); fs(ctx, ch.hair, 2);
  }
  if (ch.glasses) {
    ctx.lineWidth = 3; ctx.strokeStyle = '#1a1a1a';
    rr(ctx, -23, -91, 20, 20, 5); ctx.stroke(); rr(ctx, 3, -91, 20, 20, 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-3, -82); ctx.lineTo(3, -82); ctx.stroke();
  }
}

// ---------- hats ----------
function hat(ctx, type, o, view) {
  const a = o.accent, t = o.top;
  switch (type) {
    case 'chef':
      rr(ctx, -24, -122, 48, 22, 4); fs(ctx, '#ffffff');
      for (const [x, r] of [[-16, 14], [0, 17], [16, 14]]) { circle(ctx, x, -130, r); fs(ctx, '#ffffff'); }
      rr(ctx, -24, -112, 48, 12, 3); fs(ctx, '#ffffff');
      break;
    case 'cap':
      ctx.beginPath(); ctx.arc(0, -98, 30, Math.PI, 0); ctx.closePath(); fs(ctx, a);
      if (view !== 'back') { ellipse(ctx, view === 'side' ? 24 : 0, -98, view === 'side' ? 22 : 30, 7); fs(ctx, shade(a, -30)); }
      circle(ctx, 0, -127, 4); fs(ctx, shade(a, -30), 2);
      break;
    case 'cowboy':
      ellipse(ctx, 0, -104, 50, 11); fs(ctx, shade(a, -10));
      ctx.beginPath(); ctx.moveTo(-26, -106); ctx.quadraticCurveTo(-28, -140, -8, -136); ctx.quadraticCurveTo(0, -128, 8, -136);
      ctx.quadraticCurveTo(28, -140, 26, -106); ctx.closePath(); fs(ctx, a);
      rr(ctx, -26, -114, 52, 7, 3); fs(ctx, shade(t, 10), 2);
      break;
    case 'helmet':
      ctx.globalAlpha = 0.35; circle(ctx, 0, HEAD_Y, 42); ctx.fillStyle = '#bfefff'; ctx.fill(); ctx.globalAlpha = 1;
      circle(ctx, 0, HEAD_Y, 42); ctx.lineWidth = 4; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, HEAD_Y, 42, Math.PI * 0.15, Math.PI * 0.85); ctx.lineWidth = 9; ctx.strokeStyle = a; ctx.stroke();
      ctx.beginPath(); ctx.arc(-14, -100, 10, Math.PI, Math.PI * 1.5); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke();
      break;
    case 'visor':
      rr(ctx, -34, -96, 68, 20, 9); fs(ctx, a);
      ctx.globalAlpha = 0.6; rr(ctx, -28, -92, 56, 12, 6); ctx.fillStyle = '#fff'; ctx.fill(); ctx.globalAlpha = 1;
      break;
    case 'goggles':
      rr(ctx, -34, -104, 68, 8, 4); fs(ctx, '#333', 2);
      for (const x of [-13, 13]) { circle(ctx, x, -102, 11); fs(ctx, a); circle(ctx, x - 3, -105, 3); ctx.fillStyle = '#fff'; ctx.fill(); }
      break;
    case 'headphones':
      ctx.beginPath(); ctx.arc(0, HEAD_Y - 4, 37, Math.PI * 1.05, Math.PI * 1.95); ctx.lineWidth = 7; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = a; ctx.stroke();
      for (const x of [-35, 35]) { rr(ctx, x - 8, -92, 16, 26, 7); fs(ctx, a); }
      break;
    case 'pilot':
      ctx.beginPath(); ctx.arc(0, -86, 34, Math.PI, 0); ctx.closePath(); fs(ctx, '#7a4a2a');
      rr(ctx, -30, -106, 60, 12, 5); fs(ctx, '#5b3a22', 2);
      for (const x of [-13, 13]) { circle(ctx, x, -100, 9); fs(ctx, a, 2.5); }
      break;
    case 'beanie':
      ctx.beginPath(); ctx.arc(0, -96, 32, Math.PI, 0); ctx.closePath(); fs(ctx, a);
      rr(ctx, -33, -102, 66, 12, 5); fs(ctx, shade(a, -35));
      circle(ctx, 0, -130, 8); fs(ctx, shade(a, 40), 2.5);
      break;
    case 'antenna':
      for (const x of [-12, 12]) {
        ctx.beginPath(); ctx.moveTo(x, -108); ctx.lineTo(x * 1.8, -136); ctx.lineWidth = 3; ctx.strokeStyle = OUT; ctx.stroke();
        circle(ctx, x * 1.8, -138, 6); fs(ctx, a, 2.5);
      }
      ctx.beginPath(); ctx.arc(0, -100, 22, Math.PI, 0); ctx.lineWidth = 5; ctx.strokeStyle = a; ctx.stroke();
      break;
    case 'tiara':
      ctx.beginPath(); ctx.moveTo(-20, -106); ctx.lineTo(-14, -120); ctx.lineTo(-7, -110); ctx.lineTo(0, -126); ctx.lineTo(7, -110); ctx.lineTo(14, -120); ctx.lineTo(20, -106); ctx.closePath(); fs(ctx, '#f7d34a', 2.5);
      circle(ctx, 0, -114, 3.5); ctx.fillStyle = '#ff4fa3'; ctx.fill();
      break;
    case 'crown':
      ctx.beginPath(); ctx.moveTo(-24, -104); ctx.lineTo(-26, -132); ctx.lineTo(-13, -118); ctx.lineTo(0, -136); ctx.lineTo(13, -118); ctx.lineTo(26, -132); ctx.lineTo(24, -104); ctx.closePath(); fs(ctx, '#f7d34a');
      for (const x of [-12, 0, 12]) { circle(ctx, x, -111, 3.5); ctx.fillStyle = x ? '#3d9bff' : '#e8423f'; ctx.fill(); }
      break;
    case 'bandana':
      ctx.beginPath(); ctx.arc(0, -90, 33, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); fs(ctx, a);
      for (const [x, y] of [[-14, -106], [4, -112], [16, -100], [-2, -98]]) { circle(ctx, x, y, 2.5); ctx.fillStyle = '#fff'; ctx.fill(); }
      if (view !== 'front') { ctx.beginPath(); ctx.moveTo(-28, -92); ctx.lineTo(-44, -84); ctx.lineTo(-38, -98); ctx.closePath(); fs(ctx, a, 2.5); }
      break;
    case 'headband':
      rr(ctx, -34, -102, 68, 10, 5); fs(ctx, a);
      if (view !== 'front') { ctx.beginPath(); ctx.moveTo(-30, -98); ctx.lineTo(-48, -88); ctx.lineTo(-44, -96); ctx.lineTo(-50, -104); ctx.closePath(); fs(ctx, a, 2.5); }
      break;
    case 'bow':
      ctx.save(); ctx.translate(20, -108);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-16, -11); ctx.lineTo(-16, 11); ctx.closePath(); fs(ctx, a, 2.5);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(16, -11); ctx.lineTo(16, 11); ctx.closePath(); fs(ctx, a, 2.5);
      circle(ctx, 0, 0, 5); fs(ctx, shade(a, -30), 2.5);
      ctx.restore();
      break;
    case 'santa':
      ctx.beginPath(); ctx.moveTo(-30, -102); ctx.quadraticCurveTo(-6, -150, 34, -126); ctx.quadraticCurveTo(14, -122, 30, -102); ctx.closePath(); fs(ctx, '#d9282f');
      rr(ctx, -33, -108, 66, 12, 6); fs(ctx, '#ffffff');
      circle(ctx, 36, -126, 7); fs(ctx, '#ffffff', 2.5);
      break;
    case 'straw':
      ellipse(ctx, 0, -104, 48, 11); fs(ctx, '#f2d27a');
      ctx.beginPath(); ctx.arc(0, -104, 25, Math.PI, 0); ctx.closePath(); fs(ctx, '#f2d27a');
      rr(ctx, -25, -112, 50, 7, 3); fs(ctx, a, 2);
      break;
    case 'tricorn':
      ctx.beginPath(); ctx.moveTo(-44, -104); ctx.quadraticCurveTo(-30, -140, 0, -138); ctx.quadraticCurveTo(30, -140, 44, -104);
      ctx.quadraticCurveTo(0, -116, -44, -104); fs(ctx, '#2c2c34');
      ctx.beginPath(); ctx.moveTo(-38, -108); ctx.quadraticCurveTo(0, -120, 38, -108); ctx.lineWidth = 3; ctx.strokeStyle = a; ctx.stroke();
      if (view !== 'back') { // skull-free emblem: a star
        star(ctx, 0, -124, 6, a);
      }
      break;
    case 'sailor':
      ellipse(ctx, 0, -106, 30, 9); fs(ctx, '#ffffff');
      ctx.beginPath(); ctx.arc(0, -108, 20, Math.PI, 0); ctx.closePath(); fs(ctx, '#ffffff');
      rr(ctx, -20, -112, 40, 6, 3); fs(ctx, a, 2);
      break;
    case 'beret':
      ellipse(ctx, 6, -108, 34, 13); fs(ctx, a);
      circle(ctx, 6, -122, 3.5); fs(ctx, a, 2);
      break;
    case 'flowers':
      for (const [x, y, c] of [[-26, -102, '#ff6fb5'], [-12, -112, '#ffd84a'], [4, -115, '#ff8a3c'], [20, -110, '#a46bff'], [30, -98, '#ff6fb5']]) {
        for (let k = 0; k < 5; k++) { const ang = k * 1.256; circle(ctx, x + Math.cos(ang) * 5, y + Math.sin(ang) * 5, 4.2); fs(ctx, c, 1.5); }
        circle(ctx, x, y, 3); ctx.fillStyle = '#fff6b0'; ctx.fill();
      }
      break;
    case 'hood':
      ctx.beginPath(); ctx.arc(0, HEAD_Y, 35, 0, Math.PI * 2); fs(ctx, t);
      if (view !== 'back') {
        // eye opening
        rr(ctx, -26, -94, 52, 26, 12); ctx.fillStyle = o.skin; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = OUT; ctx.stroke();
      }
      rr(ctx, -35, -104, 70, 8, 4); fs(ctx, a, 2);
      break;
    case 'samurai':
      ctx.beginPath(); ctx.arc(0, -92, 36, Math.PI, 0); ctx.closePath(); fs(ctx, '#2c2c34');
      ctx.beginPath(); ctx.moveTo(-14, -120); ctx.lineTo(-30, -146); ctx.lineTo(-6, -126); ctx.moveTo(14, -120); ctx.lineTo(30, -146); ctx.lineTo(6, -126); fs(ctx, a, 2.5);
      rr(ctx, -40, -96, 80, 9, 4); fs(ctx, a, 2);
      break;
    case 'tophat':
      ellipse(ctx, 0, -106, 38, 8); fs(ctx, '#2c2c34');
      rr(ctx, -22, -150, 44, 46, 4); fs(ctx, '#2c2c34');
      rr(ctx, -22, -118, 44, 8, 2); fs(ctx, a, 2);
      break;
    case 'wizard':
      ellipse(ctx, 0, -104, 44, 10); fs(ctx, t);
      ctx.beginPath(); ctx.moveTo(-28, -106); ctx.quadraticCurveTo(-4, -150, 14, -168); ctx.quadraticCurveTo(10, -140, 28, -106); ctx.closePath(); fs(ctx, t);
      star(ctx, -2, -128, 7, a);
      break;
    case 'party':
      ctx.beginPath(); ctx.moveTo(-18, -106); ctx.lineTo(4, -158); ctx.lineTo(20, -104); ctx.closePath(); fs(ctx, a);
      for (const y of [-120, -136]) { circle(ctx, 2, y, 3); ctx.fillStyle = '#fff'; ctx.fill(); }
      circle(ctx, 4, -160, 6); fs(ctx, '#ffd84a', 2);
      break;
  }
}

function star(ctx, x, y, r, color) {
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const ang = -Math.PI / 2 + k * Math.PI / 5, rad = k % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad);
  }
  ctx.closePath(); fs(ctx, color, 1.5);
}

// ---------- body ----------
function body(ctx, o, view, walk) {
  const swing = Math.sin(walk) * 6;
  // legs + shoes
  for (const [x, s] of [[-9, swing], [9, -swing]]) {
    rr(ctx, x - 7, -26 + Math.max(0, s) * 0.3, 14, 22, 5); fs(ctx, o.bottom);
    ellipse(ctx, x + (view === 'side' ? 5 : 0), -4 + s * 0.15, 12.5, 7.5); fs(ctx, '#4a3328');
  }
  // torso
  rr(ctx, -21, -52, 42, 32, 12); fs(ctx, o.top);
  extra(ctx, o, view);
  // arms
  for (const [x, s] of [[-24, -swing], [24, swing]]) {
    if (view === 'side' && x < 0) continue;
    rr(ctx, x - 6, -50 + s * 0.4, 12, 22, 6); fs(ctx, o.extra === 'labcoat' ? '#ffffff' : o.top);
    circle(ctx, x, -26 + s * 0.4, 9); fs(ctx, o.skin, 2.5);
  }
}

function extra(ctx, o, view) {
  const a = o.accent;
  ctx.save();
  rr(ctx, -21, -52, 42, 32, 12); ctx.clip();
  switch (o.extra) {
    case 'apron': if (view !== 'back') { rr(ctx, -13, -46, 26, 30, 4); fs(ctx, a, 2); } break;
    case 'scarf': rr(ctx, -21, -54, 42, 9, 4); fs(ctx, a, 2); break;
    case 'belt': rr(ctx, -22, -30, 44, 6, 2); fs(ctx, a, 2); break;
    case 'vest': if (view !== 'back') { for (const x of [-21, 7]) { rr(ctx, x, -52, 14, 34, 3); fs(ctx, a, 2); } } break;
    case 'stripes': ctx.fillStyle = a; for (let y = -48; y < -20; y += 8) ctx.fillRect(-21, y, 42, 3.5); break;
    case 'stars': if (view !== 'back') { star(ctx, -8, -40, 6, a); star(ctx, 9, -30, 4.5, a); } break;
    case 'badge': if (view !== 'back') { circle(ctx, -9, -42, 5); fs(ctx, a, 2); } break;
    case 'labcoat':
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-21, -52, 12, 34); ctx.fillRect(9, -52, 12, 34);
      if (view !== 'back') { ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(-4, -40); ctx.lineTo(0, -28); ctx.lineTo(4, -40); ctx.closePath(); ctx.fillStyle = a; ctx.fill(); }
      break;
  }
  ctx.restore();
  if (o.extra === 'cape') {
    ctx.save(); ctx.globalCompositeOperation = 'destination-over';
    ctx.beginPath(); ctx.moveTo(-20, -50); ctx.lineTo(-28, -8); ctx.lineTo(28, -8); ctx.lineTo(20, -50); ctx.closePath(); fs(ctx, a);
    ctx.restore();
  }
}

export function outfitOf(charIdx, outfitIdx) {
  const ch = CHARACTERS[charIdx % CHARACTERS.length];
  const [name, top, bottom, accent, hatType, ex] = ch.outfits[outfitIdx % 8];
  return { ch, o: { name, top, bottom, accent, hat: hatType, extra: ex, skin: ch.skin } };
}

/**
 * Draw a character standing with feet at (x, y). size = tile size in px.
 * dir: 'down' | 'up' | 'left' | 'right'. t: time in seconds. opts: { moving, headOnly }
 */
function renderCharacter(ctx, charIdx, outfitIdx, x, y, size, dir = 'down', t = 0, opts = {}) {
  const { ch, o } = outfitOf(charIdx, outfitIdx);
  if (ch.monster) return drawMonster(ctx, ch, o, x, y, size, dir, t, opts);
  const view = dir === 'up' ? 'back' : dir === 'down' ? 'front' : 'side';
  const sc = size / 100 * 1.12;
  const walk = opts.walk || 0;
  const bob = opts.walk ? Math.abs(Math.sin(walk)) * 3 : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir === 'left' ? -sc : sc, sc);
  ctx.translate(0, -bob);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const chx = { ...ch, outfitAccent: o.accent };
  if (!opts.headOnly) {
    if (o.extra === 'cape' && view === 'back') { ctx.beginPath(); ctx.moveTo(-22, -52); ctx.lineTo(-30, -6); ctx.lineTo(30, -6); ctx.lineTo(22, -52); ctx.closePath(); fs(ctx, o.accent); }
    ctx.save(); ctx.scale(0.85, 0.85); body(ctx, o, view, walk); ctx.restore();
  }
  // Big cartoon head: scaled up around the neck.
  ctx.translate(0, -44); ctx.scale(1.14, 1.14); ctx.translate(0, 56);
  hairBack(ctx, chx, view);
  // head
  if (view === 'side') ctx.translate(4, 0);
  ellipse(ctx, -31, -78, 6, 8); fs(ctx, ch.skin, 2.5);
  ellipse(ctx, 31, -78, 6, 8); fs(ctx, ch.skin, 2.5);
  circle(ctx, 0, HEAD_Y, HEAD_R); fs(ctx, ch.skin);
  if (view !== 'back') {
    ctx.save();
    if (view === 'side') { ctx.translate(8, 0); ctx.scale(0.85, 1); }
    const blink = !!opts.blink;
    face(ctx, chx, blink);
    ctx.restore();
  }
  const hiddenHair = o.hat === 'hood' || o.hat === 'helmet';
  if (o.hat !== 'hood') hairFront(ctx, chx, view);
  if (hiddenHair && o.hat === 'hood' && view !== 'back') { // redraw eyes over the hood opening
    hat(ctx, 'hood', o, view);
    ctx.save(); if (view === 'side') { ctx.translate(8, 0); ctx.scale(0.85, 1); }
    bigEyes(ctx, ch.eyes, false, !!opts.blink, -80);
    ctx.restore();
  } else hat(ctx, o.hat, o, view);
  ctx.restore();
}

const cache = new Map();
const WALK_FRAMES = 6;
/**
 * Draw a character with feet at (x, y). size = tile size in px. dir: 'down'|'up'|'left'|'right'.
 * t: time in seconds (animation). opts: { moving, headOnly }
 * Poses are rendered once into small canvases and reused.
 */
export function drawCharacter(ctx, charIdx, outfitIdx, x, y, size, dir = 'down', t = 0, opts = {}) {
  const pic = pictureFor(charIdx, outfitIdx);
  if (pic) return drawPicture(ctx, charIdx, outfitIdx, x, y, size, dir, t, opts);
  if (opts.dead != null) { // drawn characters: spin away
    const k = opts.dead;
    ctx.save(); ctx.globalAlpha *= 1 - k;
    ctx.translate(x, y - size * 0.6 - k * size); ctx.rotate(k * 6); ctx.translate(-x, -(y - size * 0.6 - k * size));
    drawCharacter(ctx, charIdx, outfitIdx, x, y - k * size * 0.6, size, 'down', t, {});
    ctx.restore(); return;
  }
  const px = Math.max(8, Math.round(size));
  const frame = opts.moving ? Math.floor(t * 14 / (Math.PI * 2) * WALK_FRAMES) % WALK_FRAMES : -1;
  const blink = (t % 4) < 0.12 && !opts.moving;
  const key = charIdx + '|' + outfitIdx + '|' + dir + '|' + frame + '|' + blink + '|' + (opts.headOnly ? 1 : 0) + '|' + px;
  let spr = cache.get(key);
  if (!spr) {
    if (cache.size > 1500) cache.clear();
    const dpr = (typeof devicePixelRatio === 'number' ? Math.min(devicePixelRatio, 2) : 1);
    const w = Math.ceil(px * 2.2), h = Math.ceil(px * 2.4);
    const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(Math.ceil(w * dpr), Math.ceil(h * dpr)) : Object.assign(document.createElement('canvas'), { width: Math.ceil(w * dpr), height: Math.ceil(h * dpr) });
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    shadePx = Math.max(1, px * 0.035 * dpr);
    renderCharacter(g, charIdx, outfitIdx, w / 2, h * 0.94, px, dir, 0, { headOnly: opts.headOnly, walk: frame >= 0 ? (frame / WALK_FRAMES) * Math.PI * 2 + 0.3 : 0, blink });
    shadePx = 0;
    spr = { c, w, h };
    cache.set(key, spr);
  }
  const idle = opts.moving ? 0 : Math.sin(t * 2.5) * size * 0.012;
  ctx.drawImage(spr.c, x - spr.w / 2, y - spr.h * 0.94 - idle, spr.w, spr.h);
}

// ---------- picture characters ----------
// Drop PNGs at assets/characters/<id>/<1-8>.png (e.g. assets/characters/rosa/3.png).
// Each picture replaces the drawn version of that outfit. White or plain backgrounds are removed.
const pictures = new Map(); // key "ci|oi" -> { c, w, h } trimmed canvas
// RULE: every character is the same size. Each picture is scaled so it fills the same amount of space (not just the same
// height, which made wide ones look bigger), and no character is ever taller than PIC_MAX. All views share one scale.
const PIC_FILL = 0.875, PIC_MAX = 1.58; // in tiles, before PLAYER_SIZE (draw.js) sets the size on the board

export function pictureOutfits(ci) {
  const list = [];
  for (let oi = 0; oi < 8; oi++) if (pictures.has(ci + '|' + oi)) list.push(oi);
  return list;
}

async function loadPictures() {
  if (typeof Image === 'undefined' || typeof document === 'undefined') return;
  const list = await assetList;
  CHARACTERS.forEach((ch, ci) => {
    for (let oi = 0; oi < 8; oi++) for (const view of ['', '-back', '-side']) {
      if (!hasAsset(list, `characters/${ch.id}/${oi + 1}${view}.png`)) continue;
      const img = new Image();
      img.onload = () => {
        const pic = preparePicture(img);
        if (pic) { pictures.set(ci + '|' + oi + view, pic); cache.clear(); dispatchEvent(new Event('bb-art')); }
      };
      img.src = `assets/characters/${ch.id}/${oi + 1}${view}.png`;
    }
  });
}

// Remove a plain background (flood fill from the edges) and trim to the character.
function preparePicture(img) {
  const max = 512;
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const W0 = Math.round(img.width * k), H0 = Math.round(img.height * k);
  const c = document.createElement('canvas'); c.width = W0; c.height = H0;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, W0, H0);
  const data = g.getImageData(0, 0, W0, H0), d = data.data;
  const at = (x, y) => (y * W0 + x) * 4;
  const corner = at(0, 0);
  if (d[corner + 3] > 200) { // opaque background: flood-fill it away
    const br = d[corner], bg = d[corner + 1], bb = d[corner + 2];
    const seen = new Uint8Array(W0 * H0);
    const stack = [];
    for (let x = 0; x < W0; x++) stack.push(x, 0, x, H0 - 1);
    for (let y = 0; y < H0; y++) stack.push(0, y, W0 - 1, y);
    while (stack.length) {
      const y = stack.pop(), x = stack.pop();
      if (x < 0 || y < 0 || x >= W0 || y >= H0) continue;
      const i = y * W0 + x;
      if (seen[i]) continue;
      seen[i] = 1;
      const p = i * 4;
      if (Math.abs(d[p] - br) + Math.abs(d[p + 1] - bg) + Math.abs(d[p + 2] - bb) > 60) continue;
      d[p + 3] = 0;
      stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
    }
    g.putImageData(data, 0, 0);
  }
  // trim
  let x0 = W0, y0 = H0, x1 = -1, y1 = -1;
  for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) {
    if (d[at(x, y) + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return null;
  let solid = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 60) solid++;
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  const pic = { c: out, w: out.width, h: out.height, fill: Math.sqrt(solid) / out.height }; // fill: how bulky it is for its height
  Object.assign(pic, findLegs(out));
  pic.face = findFace(out);
  pic.white = silhouette(out, '#ffffff');
  return pic;
}

function pictureFor(ci, oi, view = '') {
  const k = (ci % CHARACTERS.length) + '|' + (oi % 8);
  return (view && pictures.get(k + view)) || pictures.get(k) || null;
}

// Find where the two legs separate: the see-through gap between the feet, followed up to the crotch.
function findLegs(c) {
  const w = c.width, h = c.height;
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const solid = (x, y) => d[(y * w + x) * 4 + 3] > 40;
  const yb = Math.floor(h * 0.965);
  let best = -1;
  for (let x = Math.floor(w * 0.3); x < w * 0.7; x++) if (!solid(x, yb) && (best < 0 || Math.abs(x - w / 2) < Math.abs(best - w / 2))) best = x;
  if (best >= 0) {
    let a = best, b = best;
    while (a > 0 && !solid(a - 1, yb)) a--;
    while (b < w - 1 && !solid(b + 1, yb)) b++;
    const split = Math.round((a + b) / 2);
    let y = yb;
    while (y > h * 0.55 && !solid(split, y)) y--;
    if (y < h * 0.93 && b - a < w * 0.5) return { split, hip: y + 1, legs: true };
  }
  return { split: Math.round(w / 2), hip: Math.round(h * 0.86), legs: false };
}

// Find the face: the block of skin-coloured pixels in the top part of the picture.
// Returns a square crop { x, y, s } (centre + size) for portraits.
function findFace(c) {
  const w = c.width, h = c.height, top = Math.floor(h * 0.62);
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, top).data;
  const rows = new Array(top).fill(0), sumX = new Array(top).fill(0);
  for (let y = 0; y < top; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
    if (d[i + 3] < 200 || r < 170) continue;
    const gr = g / r, br = b / r;
    if (gr > 0.68 && gr < 0.92 && br > 0.6 && br < 0.88 && r > g && g > b) { rows[y]++; sumX[y] += x; }
  }
  const peak = Math.max(...rows);
  if (peak < w * 0.08) return null; // no skin (the monster): use the default crop
  // Grow one connected band of skin rows out from the fullest row (skips hands/neck lower down).
  const py = rows.indexOf(peak), lim = peak * 0.25, gap = Math.max(3, h * 0.01);
  let y0 = py, y1 = py, miss = 0;
  for (let y = py - 1; y >= 0; y--) { if (rows[y] > lim) { y0 = y; miss = 0; } else if (++miss > gap) break; }
  miss = 0;
  for (let y = py + 1; y < top; y++) { if (rows[y] > lim) { y1 = y; miss = 0; } else if (++miss > gap) break; }
  let n = 0, sx = 0;
  for (let y = y0; y <= y1; y++) { n += rows[y]; sx += sumX[y]; }
  const fh = y1 - y0 + 1;
  return { x: sx / n, y: y0 + fh * 0.42, s: Math.min(h * 0.5, Math.max(w * 0.42, fh * 2.2)) };
}

function silhouette(c, color) {
  const o = document.createElement('canvas'); o.width = c.width; o.height = c.height;
  const g = o.getContext('2d'); g.drawImage(c, 0, 0);
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = color; g.fillRect(0, 0, o.width, o.height);
  return o;
}

const ease = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);

function drawPicture(ctx, ci, oi, x, y, size, dir, t, opts) {
  const view = dir === 'up' ? '-back' : (dir === 'left' || dir === 'right') ? '-side' : '';
  const pic = pictureFor(ci, oi, view);
  const hasView = view && pictures.has((ci % CHARACTERS.length) + '|' + (oi % 8) + view);
  const side = dir === 'left' || dir === 'right';
  const face = dir === 'left' ? -1 : 1;
  const front = pictureFor(ci, oi);
  const h = size * Math.min(PIC_MAX, PIC_FILL / front.fill), sc = h / pic.h, w = pic.w * sc;
  const mon = CHARACTERS[ci % CHARACTERS.length].monster;

  // ---- pose ----
  const lvl = opts.speed || 0, run = lvl >= 2;
  // m: how much of a walk we are in (eases in when starting, out when stopping)
  const m = opts.moveK != null ? opts.moveK : opts.moving ? 1 : 0;
  // Phase follows the distance walked (it only ever counts up, so steps never play backwards).
  const stride = run ? 1.15 : 0.95; // squares per full cycle (2 steps)
  const ph = opts.walkDist != null ? opts.walkDist / stride * Math.PI * 2 : t * (9 + lvl * 2);
  const legs = [ // [thigh angle, knee bend, lift] for the left and right leg of the picture
    { a: 0, k: 0, l: 0, squash: 0 },
    { a: 0, k: 0, l: 0, squash: 0 },
  ];
  let bob = 0, rot = 0, sx = 1, sy = 1, dx = 0, flash = 0, alpha = 1, headY = 0, headRot = 0;
  for (let n = 0; n < 2; n++) {
    const q = ph + n * Math.PI, sn = Math.sin(q), cs = Math.cos(q);
    if (side) {
      const A = run ? 0.62 : 0.46;
      legs[n].a = sn * A * m;                                   // thigh swings forward/back
      legs[n].k = Math.max(0, cs) * (run ? 0.95 : 0.7) * m;     // knee bends while the foot travels forward
      legs[n].l = Math.max(0, cs) * h * 0.02 * m;
    } else {
      const up = Math.max(0, sn);                               // facing camera: knee comes up toward us
      legs[n].l = up * h * (run ? 0.075 : 0.055) * m;
      legs[n].squash = up * (run ? 0.3 : 0.22) * m;
      legs[n].a = (n ? -1 : 1) * up * 0.06 * m;
    }
  }
  // body: lowest when the feet are apart, highest as they pass; leans into the walk
  const b2 = (Math.cos(2 * ph) + 1) / 2;
  bob = b2 * h * (run ? 0.045 : 0.03) * m;
  sy = 1 + (b2 - 0.5) * 0.04 * m; sx = 1 - (b2 - 0.5) * 0.025 * m;
  rot = side ? face * (run ? 0.13 : 0.055) * m : Math.sin(ph) * (run ? 0.035 : 0.025) * m;
  // the head follows the body a moment later
  headY = (Math.cos(2 * ph - 1.1) + 1) / 2 * h * 0.008 * m;
  headRot = 0; // head stays lined up with the body (a separate tilt looked disconnected)
  // standing still: breathing and a gentle weight shift
  const idle = 1 - m;
  if (idle > 0) {
    const br = Math.sin(t * 2.4) * 0.018 * idle;
    sx *= 1 - br * 0.6; sy *= 1 + br;
    rot += Math.sin(t * 1.3) * 0.02 * idle;
    headY += (Math.sin(t * 2.4 - 0.7) + 1) * h * 0.004 * idle;
  }
  // quick turn when changing direction
  if (opts.turn != null && opts.turn < 1) {
    const k = ease(opts.turn);
    sx *= 0.8 + 0.2 * k; bob += Math.sin(Math.PI * k) * h * 0.03;
  }
  const act = opts.act;
  if (act && act[0] === 'place') { // dip down, put the bomb down, come back up
    const k = 1 - act[1] / 14, c = Math.sin(Math.PI * k);
    sy *= 1 - 0.2 * c; sx *= 1 + 0.1 * c; headY -= c * h * 0.03;
    rot += (side ? face * 0.25 : 0) * c;
    for (const L of legs) { L.a *= 1 - c; L.l *= 1 - c; L.k = Math.max(L.k * (1 - c), side ? 0.5 * c : 0); L.squash = Math.max(L.squash * (1 - c), side ? 0 : 0.18 * c); }
  } else if (act && act[0] === 'kick') { // wind up, then a quick kick
    const k = 1 - act[1] / 18;
    const swing = k < 0.35 ? -ease(k / 0.35) * 0.55 : k < 0.55 ? -0.55 + ease((k - 0.35) / 0.2) * 1.55 : 1.0 * (1 - ease((k - 0.55) / 0.45));
    const L = legs[1];
    if (side) { L.a = swing; L.k = k < 0.35 ? 0.9 * ease(k / 0.35) : 0.1; L.l = 0; }
    else { L.l = Math.max(0, swing) * h * 0.08; L.squash = Math.max(0, swing) * 0.25; }
    legs[0].a = 0; legs[0].k = 0; legs[0].l = 0; legs[0].squash = 0;
    rot -= (side ? face : 0) * 0.16 * Math.max(0, swing);
  } else if (act && act[0] === 'shot') { // recoil
    const c = Math.pow(act[1] / 14, 2);
    const fx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    dx = -fx * c * size * 0.14; rot -= fx * 0.12 * c;
    if (!fx) sy *= 1 - 0.06 * c;
  }
  if (opts.dead != null) { // knocked back, fall over, fade away
    const k = opts.dead;
    bob = k < 0.2 ? Math.sin(Math.PI * k / 0.2) * h * 0.18 : 0;
    flash = k < 0.25 ? 0.6 + 0.4 * Math.sin(k * 90) : 0;
    const lie = ease((k - 0.18) / 0.3);
    rot = (side ? -face : 1) * lie * 1.45;
    alpha = k > 0.72 ? Math.max(0, 1 - (k - 0.72) / 0.28) : 1;
    for (const L of legs) { L.a = 0; L.k = 0; L.l = 0; L.squash = 0; }
    sx = 1; sy = 1; headY = 0; headRot = 0;
    if (k < 0.2) { legs[0].a = 0.4 * Math.sin(Math.PI * k / 0.2); legs[1].a = -0.4 * Math.sin(Math.PI * k / 0.2); }
  }

  // ---- draw ----
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x + dx, y - bob);
  ctx.rotate(rot);
  ctx.scale(sx * (dir === 'left' ? -1 : 1), sy);
  const top = -h;
  const ov = Math.round(pic.h * 0.05);
  const legTop = Math.max(0, pic.hip - ov);
  const legH = pic.h - legTop;
  const kneeY = legTop + Math.round(legH * 0.5);
  const drawLeg = (sx0, sw, L) => {
    if (sw <= 0) return;
    const lx = -w / 2 + sx0 * sc, hy = top + legTop * sc, pxh = lx + sw * sc / 2;
    const thighH = (kneeY - legTop) * sc, shinH = (pic.h - kneeY) * sc;
    ctx.save();
    ctx.translate(pxh, hy - L.l);
    ctx.rotate(-L.a);
    if (L.squash) ctx.scale(1, 1 - L.squash); // knee toward the camera: leg looks shorter
    // thigh
    ctx.drawImage(pic.c, sx0, legTop, sw, kneeY - legTop + 1, -sw * sc / 2, 0, sw * sc, thighH + sc);
    // shin, bent back at the knee
    ctx.translate(0, thighH);
    ctx.rotate(L.k);
    ctx.drawImage(pic.c, sx0, kneeY, sw, pic.h - kneeY, -sw * sc / 2, 0, sw * sc, shinH);
    ctx.restore();
  };
  // back leg first (the left-hand one in the picture), then the front one
  drawLeg(0, pic.split, legs[0]);
  drawLeg(pic.split, pic.w - pic.split, legs[1]);
  // body, then the head on top so it can move a little on its own
  const f = !mon && pic.face;
  const neck = f ? Math.min(pic.hip - ov, Math.round(f.y + f.s * 0.3)) : 0;
  if (neck > pic.h * 0.15) {
    const ov2 = Math.round(pic.h * 0.03);
    ctx.drawImage(pic.c, 0, neck - ov2, pic.w, pic.hip - neck + ov2, -w / 2, top + (neck - ov2) * sc, w, (pic.hip - neck + ov2) * sc);
    ctx.save();
    const nx = -w / 2 + f.x * sc, ny = top + neck * sc;
    ctx.translate(nx, ny + headY); ctx.rotate(headRot); ctx.translate(-nx, -ny);
    ctx.drawImage(pic.c, 0, 0, pic.w, neck, -w / 2, top, w, neck * sc);
    ctx.restore();
  } else ctx.drawImage(pic.c, 0, 0, pic.w, pic.hip, -w / 2, top, w, pic.hip * sc);
  if (dir === 'up' && !hasView) { ctx.globalAlpha *= 0.18; ctx.drawImage(silhouette(pic.c, '#000'), -w / 2, top, w, h); }
  if (flash) { ctx.globalAlpha = flash * alpha; ctx.drawImage(pic.white, -w / 2, top, w, h); }
  ctx.restore();
}

loadPictures();

export function hasPicture(ci, oi) { return !!pictureFor(ci, oi); }

export function drawPortrait(ctx, charIdx, outfitIdx, cx, cy, size) {
  const pic = pictureFor(charIdx, outfitIdx);
  if (pic) { // top part of the picture = the head
    // Face sits roughly 20-55% down the picture (below hats and hair tops).
    const mon = CHARACTERS[charIdx % CHARACTERS.length].monster;
    const f = (!mon && pic.face) || { x: pic.w / 2, y: pic.h * (mon ? 0.4 : 0.36), s: pic.h * (mon ? 0.56 : 0.44) };
    const sw = f.s, sx = f.x - sw / 2, sy = f.y - sw / 2;
    ctx.drawImage(pic.c, sx, sy, sw, sw, cx - size / 2, cy, size, size);
    return;
  }
  // Head centred in a box of the given size.
  const ch = CHARACTERS[charIdx % CHARACTERS.length];
  if (ch.monster) drawCharacter(ctx, charIdx, outfitIdx, cx, cy + size * 1.0, size * 0.85, 'down', 1, { headOnly: true });
  else drawCharacter(ctx, charIdx, outfitIdx, cx, cy + size * 1.32, size * 0.92, 'down', 1, { headOnly: true });
}

// ---------- the cute monster ----------
function drawMonster(ctx, ch, o, x, y, size, dir, t, opts) {
  const view = dir === 'up' ? 'back' : dir === 'down' ? 'front' : 'side';
  const sc = size / 100 * 1.12;
  const walk = opts.walk || 0;
  const squish = opts.walk ? Math.sin(walk * 2) * 0.04 : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale((dir === 'left' ? -sc : sc) * (1 + squish), sc * (1 - squish));
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const body = o.top, belly = o.bottom;
  if (o.extra === 'cape') { ctx.beginPath(); ctx.moveTo(-30, -70); ctx.lineTo(-44, -6); ctx.lineTo(44, -6); ctx.lineTo(30, -70); ctx.closePath(); fs(ctx, o.accent); }
  if (!opts.headOnly) {
    const sw = Math.sin(walk) * 5;
    for (const [fx, s2] of [[-16, sw], [16, -sw]]) { ellipse(ctx, fx, -5 + Math.min(0, s2) * 0.4, 13, 8); fs(ctx, shade(body, -40)); }
    for (const ax of [-44, 44]) { if (view === 'side' && ax < 0) continue; ellipse(ctx, ax, -46 + (ax < 0 ? sw : -sw) * 0.5, 9, 14); fs(ctx, body); }
  }
  // sprout leaves on top
  const hatless = o.hat === 'none' || o.hat === 'bow';
  if (hatless) {
    ctx.beginPath(); ctx.moveTo(0, -100); ctx.lineTo(0, -116); ctx.lineWidth = 5; ctx.strokeStyle = OUT; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = '#3aa63a'; ctx.stroke();
    ctx.save(); ctx.translate(0, -116);
    for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sgn * 10, -16, sgn * 24, -8); ctx.quadraticCurveTo(sgn * 12, 4, 0, 0); fs(ctx, '#4cc23f', 2.5); }
    ctx.restore();
  }
  // round bean body
  ctx.beginPath();
  ctx.moveTo(0, -104);
  ctx.bezierCurveTo(30, -104, 44, -80, 44, -50);
  ctx.bezierCurveTo(44, -18, 28, -6, 0, -6);
  ctx.bezierCurveTo(-28, -6, -44, -18, -44, -50);
  ctx.bezierCurveTo(-44, -80, -30, -104, 0, -104);
  fs(ctx, body, 3.5);
  ctx.save(); ctx.clip();
  ellipse(ctx, -14, -86, 12, 6); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
  if (view !== 'back') { ellipse(ctx, view === 'side' ? 8 : 0, -26, 26, 20); ctx.fillStyle = belly; ctx.fill(); }
  // freckle spots
  ctx.fillStyle = shade(body, -25);
  for (const [sx, sy] of [[-30, -60], [32, -40], [-24, -30], [28, -76]]) { circle(ctx, sx, sy, 3.5); ctx.fill(); }
  ctx.restore();
  if (view !== 'back') {
    ctx.save(); if (view === 'side') { ctx.translate(10, 0); ctx.scale(0.85, 1); }
    bigEyes(ctx, ch.eyes, false, !!opts.blink, -66);
    // happy open mouth
    ctx.beginPath(); ctx.moveTo(-12, -46); ctx.quadraticCurveTo(0, -30, 12, -46); ctx.closePath(); fs(ctx, '#7a2030', 2.5);
    ellipse(ctx, 0, -38, 5, 3); ctx.fillStyle = '#ff7a8a'; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-7, -46, 4, 4); ctx.fillRect(3, -46, 4, 4);
    ctx.globalAlpha = 0.35; ctx.fillStyle = '#ff6f7f'; ellipse(ctx, -27, -50, 6, 3.5); ctx.fill(); ellipse(ctx, 27, -50, 6, 3.5); ctx.fill(); ctx.globalAlpha = 1;
    ctx.restore();
  }
  if (!opts.headOnly && (o.extra === 'scarf' || o.extra === 'belt' || o.extra === 'stars')) {
    if (o.extra === 'scarf') { rr(ctx, -32, -40, 64, 10, 5); fs(ctx, o.accent, 2.5); }
    if (o.extra === 'belt') { rr(ctx, -42, -24, 84, 8, 4); fs(ctx, o.accent, 2.5); }
    if (o.extra === 'stars' && view !== 'back') { star(ctx, -24, -24, 6, o.accent); star(ctx, 26, -20, 5, o.accent); }
  }
  if (o.hat !== 'none') { ctx.save(); ctx.translate(0, 8); hat(ctx, o.hat, o, view); ctx.restore(); }
  ctx.restore();
}
