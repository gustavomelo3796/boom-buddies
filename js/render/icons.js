// Power-up icons made to be read at a glance: one colour and one big simple symbol each.
const OUT = '#241a3a';
export const ITEM_COLORS = { bomb: '#2f7bff', fire: '#f0431f', speed: '#12b45a', kick: '#9a45f5', shield: '#12b5d8', gun: '#ff4f93', pet: '#f2a900' };
/** 'pet0'..'pet4' are one kind of power-up in 5 colours. */
export const itemKind = t => t.startsWith('pet') ? 'pet' : t;

const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

/** Draws an icon filling a size×size square at (x, y). */
export function drawItemIcon(g, type, x, y, size) {
  type = itemKind(type);
  g.save();
  g.translate(x, y); g.scale(size / 100, size / 100);
  g.lineJoin = g.lineCap = 'round';
  rr(g, 2, 2, 96, 96, 20); g.fillStyle = '#fff'; g.fill();
  rr(g, 9, 9, 82, 82, 14); g.fillStyle = ITEM_COLORS[type] || '#888'; g.fill();
  g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.ellipse(50, 8, 62, 34, 0, 0, 7); g.fill(); g.restore();
  g.strokeStyle = OUT; g.lineWidth = 5;
  const shape = (fill) => { g.fillStyle = fill; g.fill(); g.stroke(); };
  switch (type) {
    case 'bomb':
      g.beginPath(); g.moveTo(58, 34); g.quadraticCurveTo(66, 18, 78, 24); g.strokeStyle = '#ffd84a'; g.lineWidth = 6; g.stroke();
      g.strokeStyle = OUT; g.lineWidth = 4; g.beginPath(); g.arc(46, 57, 25, 0, 7); shape('#2b2f4d');
      g.beginPath(); g.ellipse(37, 47, 8, 5, -0.7, 0, 7); g.fillStyle = '#fff'; g.fill();
      g.beginPath(); g.arc(79, 24, 6, 0, 7); g.fillStyle = '#ff8a1a'; g.fill();
      g.lineWidth = 15; g.strokeStyle = OUT; g.beginPath(); g.moveTo(74, 59); g.lineTo(74, 81); g.moveTo(63, 70); g.lineTo(85, 70); g.stroke();
      g.lineWidth = 8; g.strokeStyle = '#fff'; g.stroke();
      break;
    case 'fire':
      g.beginPath(); g.moveTo(52, 14); g.bezierCurveTo(56, 32, 80, 40, 77, 62); g.bezierCurveTo(75, 80, 62, 87, 50, 87); g.bezierCurveTo(34, 87, 22, 76, 23, 60);
      g.bezierCurveTo(24, 48, 32, 44, 33, 33); g.bezierCurveTo(40, 38, 42, 42, 42, 47); g.bezierCurveTo(50, 38, 53, 27, 52, 14); g.closePath(); shape('#ffd42e');
      g.beginPath(); g.moveTo(51, 50); g.bezierCurveTo(54, 60, 65, 62, 63, 72); g.bezierCurveTo(62, 80, 56, 83, 50, 83); g.bezierCurveTo(42, 83, 36, 78, 37, 70); g.bezierCurveTo(38, 63, 49, 60, 51, 50); g.fillStyle = '#fff7cf'; g.fill();
      break;
    case 'speed':
      g.beginPath(); g.moveTo(60, 13); g.lineTo(24, 56); g.lineTo(46, 56); g.lineTo(38, 87); g.lineTo(77, 42); g.lineTo(54, 42); g.closePath(); shape('#ffe62e');
      break;
    case 'kick':
      g.beginPath(); g.moveTo(34, 17); g.lineTo(60, 17); g.lineTo(59, 47); g.quadraticCurveTo(62, 54, 74, 56); g.quadraticCurveTo(86, 59, 85, 72); g.lineTo(32, 72); g.closePath(); shape('#ffb02e');
      rr(g, 29, 71, 58, 12, 5); shape('#fff');
      g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(15, 38); g.lineTo(25, 38); g.moveTo(13, 53); g.lineTo(24, 53); g.moveTo(15, 68); g.lineTo(23, 68); g.stroke();
      break;
    case 'shield':
      g.beginPath(); g.moveTo(50, 13); g.quadraticCurveTo(64, 24, 81, 24); g.bezierCurveTo(82, 56, 72, 76, 50, 88); g.bezierCurveTo(28, 76, 18, 56, 19, 24); g.quadraticCurveTo(36, 24, 50, 13); g.closePath(); shape('#fff');
      g.beginPath(); g.moveTo(50, 26); g.quadraticCurveTo(60, 33, 70, 34); g.bezierCurveTo(69, 56, 63, 67, 50, 75); g.closePath(); g.fillStyle = '#12b5d8'; g.fill();
      break;
    case 'pet':
      for (const s of [-1, 1]) {
        g.save(); g.translate(50 + s * 11, 46); g.rotate(s * 0.42); g.beginPath(); g.ellipse(0, -17, 8.5, 22, 0, 0, 7); shape('#fff');
        g.beginPath(); g.ellipse(0, -14, 3.6, 13, 0, 0, 7); g.fillStyle = '#ffb0a0'; g.fill(); g.restore();
      }
      g.beginPath(); g.ellipse(50, 61, 28, 23, 0, 0, 7); shape('#fff');
      g.fillStyle = OUT; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(50 + s * 11, 56, 4, 6, 0, 0, 7); g.fill(); }
      g.beginPath(); g.ellipse(50, 65, 5, 3.5, 0, 0, 7); g.fill();
      g.lineWidth = 3.5; g.beginPath(); g.arc(45, 70, 5, 0.2, 2.6); g.stroke(); g.beginPath(); g.arc(55, 70, 5, 0.5, 2.9); g.stroke();
      g.fillStyle = '#ff9d9d'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(50 + s * 19, 66, 4.5, 3, 0, 0, 7); g.fill(); }
      break;
    case 'gun':
      rr(g, 28, 46, 19, 38, 7); shape('#2b6fff');
      rr(g, 15, 27, 56, 25, 9); shape('#ffd42e');
      rr(g, 69, 31, 15, 17, 5); shape('#fff');
      g.beginPath(); g.arc(34, 39, 6, 0, 7); g.fillStyle = '#2b6fff'; g.fill();
      break;
  }
  g.restore();
}
