// GRANDMA'S POND PANIC — all art drawn in code: big cartoon shapes,
// saturated colours, thick outlines. No images, no libraries.
// The one-glance gag: every fish wears a stolen hat; bosses wear a stack.
// Revision 2: hat stack scaled up so all five stolen hats read at
// thumbnail size, clear of the banner.

export const W = 1280, H = 720;
const INK = '#26324a';

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
export function pill(c, x, y, w, h, fill) {
  rr(c, x, y, w, h, h / 2);
  c.fillStyle = fill; c.fill();
  c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
}
export function text(c, s, x, y, size, fill = '#fff', align = 'center', weight = 900) {
  c.font = `${weight} ${size}px Verdana, system-ui, sans-serif`;
  c.textAlign = align; c.textBaseline = 'middle';
  c.lineWidth = Math.max(3, size / 7); c.strokeStyle = INK; c.lineJoin = 'round';
  c.strokeText(s, x, y); c.fillStyle = fill; c.fillText(s, x, y);
}
function ellipse(c, x, y, rx, ry, fill, rot = 0) {
  c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fillStyle = fill; c.fill();
  c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
}

// ---------- hats (the whole point) ----------
export function drawHat(c, kind, x, y, s, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  c.lineWidth = 4 / s * 1.6; c.strokeStyle = INK; c.lineJoin = 'round';
  const band = (col) => { c.fillStyle = col; };
  switch (kind % 6) {
    case 0: // top hat
      band('#2b2b3a'); rr(c, -34, -58, 68, 58, 6); c.fill(); c.stroke();
      band('#e63946'); c.fillRect(-34, -16, 68, 13); c.strokeRect(-34, -16, 68, 13);
      band('#2b2b3a'); ellipse(c, 0, 0, 52, 11, '#2b2b3a'); break;
    case 1: // sun bonnet
      ellipse(c, 0, -6, 54, 15, '#ffd166');
      c.beginPath(); c.arc(0, -8, 34, Math.PI, 0); c.closePath();
      band('#ff8fab'); c.fill(); c.stroke();
      ellipse(c, 30, -34, 11, 11, '#e63946'); ellipse(c, 30, -34, 5, 5, '#ffe14d'); break;
    case 2: // party cone
      c.beginPath(); c.moveTo(-30, 0); c.lineTo(0, -78); c.lineTo(30, 0); c.closePath();
      band('#9b6bff'); c.fill(); c.stroke();
      band('#ffe14d'); c.beginPath(); c.moveTo(-19, -26); c.lineTo(19, -26);
      c.lineTo(12, -44); c.lineTo(-12, -44); c.closePath(); c.fill(); c.stroke();
      ellipse(c, 0, -82, 11, 11, '#ff5d5d'); break;
    case 3: // crown
      c.beginPath();
      c.moveTo(-38, 0); c.lineTo(-38, -34); c.lineTo(-19, -14); c.lineTo(0, -44);
      c.lineTo(19, -14); c.lineTo(38, -34); c.lineTo(38, 0); c.closePath();
      band('#ffc300'); c.fill(); c.stroke();
      ellipse(c, -19, -8, 6, 6, '#e63946'); ellipse(c, 0, -10, 7, 7, '#4da3ff');
      ellipse(c, 19, -8, 6, 6, '#7ee06b'); break;
    case 4: // pirate tricorn
      c.beginPath(); c.moveTo(-56, 2); c.quadraticCurveTo(0, -52, 56, 2);
      c.quadraticCurveTo(0, -16, -56, 2); c.closePath();
      band('#3a2a4a'); c.fill(); c.stroke();
      ellipse(c, 0, -22, 13, 12, '#fff'); ellipse(c, -5, -24, 3.4, 4, INK);
      ellipse(c, 5, -24, 3.4, 4, INK); break;
    default: // chef toque
      ellipse(c, -20, -34, 22, 20, '#ffffff'); ellipse(c, 20, -34, 22, 20, '#ffffff');
      ellipse(c, 0, -46, 26, 24, '#ffffff');
      band('#f1fa8c'); rr(c, -30, -24, 60, 24, 5); c.fill(); c.stroke(); break;
  }
  c.restore();
}

// ---------- the fish (huge, expressive, wearing hats) ----------
export function drawFish(c, x, y, s, sp, opts = {}) {
  const { flip = 1, rot = 0, hatStack = 1, mouth = 0.6, hook = false } = opts;
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s * flip, s);
  c.lineJoin = 'round';
  // tail
  c.beginPath(); c.moveTo(-118, 0); c.lineTo(-196, -74); c.quadraticCurveTo(-168, 0, -196, 74);
  c.closePath(); c.fillStyle = sp.belly; c.fill();
  c.lineWidth = 6; c.strokeStyle = INK; c.stroke();
  // body
  c.beginPath();
  c.moveTo(-140, 0);
  c.quadraticCurveTo(-60, -108, 60, -92);
  c.quadraticCurveTo(168, -70, 178, 0);
  c.quadraticCurveTo(168, 74, 56, 96);
  c.quadraticCurveTo(-64, 112, -140, 0);
  c.closePath(); c.fillStyle = sp.color; c.fill(); c.stroke();
  // belly
  c.beginPath(); c.ellipse(30, 52, 108, 44, 0, 0, Math.PI * 2);
  c.fillStyle = sp.belly; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1;
  // stripes
  c.strokeStyle = 'rgba(38,50,74,.35)'; c.lineWidth = 13;
  for (const sx of [-58, -8, 42]) {
    c.beginPath(); c.moveTo(sx, -84); c.quadraticCurveTo(sx + 26, 0, sx, 86); c.stroke();
  }
  // fin (waving cheekily)
  c.beginPath(); c.moveTo(-6, 26); c.quadraticCurveTo(-64, 96, -118, 84);
  c.quadraticCurveTo(-70, 30, -34, 8); c.closePath();
  c.fillStyle = sp.belly; c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
  // dorsal fin
  c.beginPath(); c.moveTo(-40, -88); c.quadraticCurveTo(6, -140, 58, -92);
  c.quadraticCurveTo(8, -72, -40, -88); c.closePath();
  c.fillStyle = sp.belly; c.fill(); c.stroke();
  // gill + cheek
  c.beginPath(); c.arc(88, 2, 56, -1.15, 1.15);
  c.lineWidth = 5; c.strokeStyle = 'rgba(38,50,74,.5)'; c.stroke();
  ellipse(c, 118, 34, 20, 13, 'rgba(255,110,150,.75)');
  // eye: big, smug, looking at grandma
  ellipse(c, 116, -34, 27, 31, '#ffffff');
  ellipse(c, 104, -30, 12, 15, INK);
  ellipse(c, 100, -38, 4.5, 5.5, '#ffffff');
  c.beginPath(); c.moveTo(88, -70); c.quadraticCurveTo(118, -84, 146, -66);
  c.lineWidth = 8; c.strokeStyle = INK; c.stroke(); // raised brow
  // mouth: open grin, hook in the corner when hooked
  c.beginPath();
  c.moveTo(128, 30);
  c.quadraticCurveTo(178, 30 + mouth * 30, 172, 6 + mouth * 8);
  c.quadraticCurveTo(150, 52 + mouth * 26, 128, 30);
  c.closePath(); c.fillStyle = '#7a1f2b'; c.fill();
  c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
  c.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) { // teeth
    const tx = 138 + i * 10;
    c.beginPath(); c.moveTo(tx, 34 + i * 2); c.lineTo(tx + 5, 48 + i * 2);
    c.lineTo(tx + 10, 34 + i * 2); c.closePath(); c.fill();
  }
  if (hook) {
    c.beginPath(); c.arc(176, 2, 13, Math.PI * 0.9, Math.PI * 2.15);
    c.lineWidth = 6; c.strokeStyle = '#cfd8e3'; c.stroke();
  }
  // THE HAT STACK — the gag, worn at a jaunty angle, big enough to read
  let hy = -92;
  for (let i = 0; i < hatStack; i++) {
    drawHat(c, (sp.id ?? 0) + i * 2 + (i === hatStack - 1 && hatStack > 2 ? 3 : 0),
      58 + Math.sin(i * 1.7) * 16, hy, 1.32 - i * 0.09, Math.sin(i * 2.3) * 0.17 - 0.08);
    hy -= 62;
  }
  c.restore();
}

// ---------- Grandma Mabel (big, leaning into the fight) ----------
export function drawGranny(c, x, y, s, lean = 0, mood = 'fight') {
  c.save(); c.translate(x, y); c.scale(s, s); c.rotate(lean);
  c.lineJoin = 'round'; c.strokeStyle = INK;
  // dress (floral, obviously)
  c.beginPath();
  c.moveTo(-52, 150); c.quadraticCurveTo(-58, 30, -30, -34);
  c.quadraticCurveTo(0, -52, 34, -34);
  c.quadraticCurveTo(60, 40, 56, 150); c.closePath();
  c.fillStyle = '#ff6b9d'; c.fill(); c.lineWidth = 5; c.stroke();
  c.fillStyle = '#ffe14d';
  for (const [fx, fy] of [[-26, 30], [18, 62], [-8, 104], [30, 118], [-36, 84]]) {
    for (let p = 0; p < 5; p++) {
      const a = p / 5 * Math.PI * 2;
      c.beginPath(); c.arc(fx + Math.cos(a) * 8, fy + Math.sin(a) * 8, 6, 0, Math.PI * 2); c.fill();
    }
    c.beginPath(); c.arc(fx, fy, 4.5, 0, Math.PI * 2);
    c.fillStyle = '#e63946'; c.fill(); c.fillStyle = '#ffe14d';
  }
  // apron
  c.beginPath(); c.moveTo(-30, 8); c.lineTo(32, 8); c.lineTo(40, 132); c.lineTo(-36, 132);
  c.closePath(); c.fillStyle = '#fff7e6'; c.fill(); c.lineWidth = 4; c.stroke();
  // legs + slippers
  c.fillStyle = '#ffd9b3';
  rr(c, -34, 148, 20, 44, 8); c.fill(); c.stroke();
  rr(c, 14, 148, 20, 44, 8); c.fill(); c.stroke();
  ellipse(c, -26, 198, 24, 11, '#9b6bff'); ellipse(c, 28, 198, 24, 11, '#9b6bff');
  // arm reaching to the rod (front), fist shaking (back)
  c.lineCap = 'round';
  c.beginPath(); c.moveTo(28, -18); c.quadraticCurveTo(86, 2, 118, -34);
  c.lineWidth = 21; c.strokeStyle = '#ff6b9d'; c.stroke();
  c.beginPath(); c.moveTo(28, -18); c.quadraticCurveTo(86, 2, 118, -34);
  c.lineWidth = 5; c.strokeStyle = INK; c.globalAlpha = 0.25; c.stroke(); c.globalAlpha = 1;
  ellipse(c, 122, -38, 15, 15, '#ffd9b3');
  c.beginPath(); c.moveTo(-30, -14); c.quadraticCurveTo(-84, -34, -92, -88);
  c.lineWidth = 21; c.strokeStyle = '#ff6b9d'; c.stroke();
  ellipse(c, -94, -96, 16, 16, '#ffd9b3'); // shaking fist: "MY HAT!"
  // head
  ellipse(c, 4, -96, 47, 50, '#ffd9b3');
  // grey bun + hair sweep
  ellipse(c, -34, -140, 27, 25, '#e8ecf4');
  c.beginPath(); c.arc(4, -104, 47, Math.PI * 1.02, Math.PI * 1.98);
  c.quadraticCurveTo(4, -138, -43, -104); c.closePath();
  c.fillStyle = '#e8ecf4'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
  drawHat(c, 1, 16, -138, 0.62, 0.22); // her one remaining bonnet, askew
  // glasses + eyes
  c.lineWidth = 4.5; c.strokeStyle = INK;
  c.beginPath(); c.arc(-14, -96, 17, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.arc(26, -96, 17, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.moveTo(3, -96); c.lineTo(9, -96); c.stroke();
  ellipse(c, -10, -94, 4.6, 6, INK); ellipse(c, 30, -94, 4.6, 6, INK);
  // brows: furious (fight) / delighted (catch)
  c.lineWidth = 6; c.lineCap = 'round';
  c.beginPath();
  if (mood === 'fight') {
    c.moveTo(-30, -122); c.lineTo(-2, -112); c.moveTo(44, -122); c.lineTo(14, -112);
  } else {
    c.moveTo(-30, -116); c.quadraticCurveTo(-14, -126, 0, -116);
    c.moveTo(12, -116); c.quadraticCurveTo(28, -126, 42, -116);
  }
  c.stroke();
  // nose, cheeks, mouth
  ellipse(c, 8, -78, 8, 10, '#ffc79b');
  ellipse(c, -28, -70, 12, 8, 'rgba(255,110,150,.7)');
  ellipse(c, 42, -70, 12, 8, 'rgba(255,110,150,.7)');
  c.beginPath();
  if (mood === 'fight') { // open shout
    c.ellipse(8, -52, 15, 17, 0, 0, Math.PI * 2);
    c.fillStyle = '#7a1f2b'; c.fill(); c.lineWidth = 4; c.stroke();
    c.fillStyle = '#fff'; c.fillRect(-4, -68, 24, 8);
  } else { // huge grin
    c.arc(8, -62, 22, 0.15 * Math.PI, 0.85 * Math.PI);
    c.lineWidth = 6; c.stroke();
  }
  c.restore();
}

// ---------- pond backdrop ----------
export function drawPond(c, t, mode = 0) {
  const night = mode === 5;
  const sky = c.createLinearGradient(0, 0, 0, 430);
  if (night) { sky.addColorStop(0, '#1b2450'); sky.addColorStop(1, '#4a3a78'); }
  else { sky.addColorStop(0, '#57c8ff'); sky.addColorStop(0.7, '#aee9ff'); sky.addColorStop(1, '#e8fbff'); }
  c.fillStyle = sky; c.fillRect(0, 0, W, 440);
  if (night) {
    ellipse(c, 1130, 92, 46, 46, '#fff3b0');
    ellipse(c, 1112, 80, 40, 40, '#3a2f66');
    c.fillStyle = '#fff';
    for (let i = 0; i < 60; i++) {
      const sx = (i * 197) % W, sy = (i * 89) % 300;
      c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + i);
      c.fillRect(sx, sy, 3.4, 3.4);
    }
    c.globalAlpha = 1;
  } else {
    // sun with a grin
    ellipse(c, 1158, 96, 58, 58, '#ffe14d');
    c.strokeStyle = '#ffb340'; c.lineWidth = 9; c.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + t * 0.12;
      c.beginPath();
      c.moveTo(1158 + Math.cos(a) * 70, 96 + Math.sin(a) * 70);
      c.lineTo(1158 + Math.cos(a) * 92, 96 + Math.sin(a) * 92);
      c.stroke();
    }
    ellipse(c, 1140, 86, 6, 8, INK); ellipse(c, 1176, 86, 6, 8, INK);
    c.beginPath(); c.arc(1158, 98, 24, 0.15 * Math.PI, 0.85 * Math.PI);
    c.lineWidth = 6; c.strokeStyle = INK; c.stroke();
    // clouds
    for (const [cx, cy, cs] of [[210, 84, 1], [560, 58, 0.75], [880, 110, 0.9]]) {
      const x = cx + Math.sin(t * 0.18 + cx) * 16;
      ellipse(c, x, cy, 66 * cs, 30 * cs, '#ffffff');
      ellipse(c, x - 44 * cs, cy + 8 * cs, 42 * cs, 23 * cs, '#ffffff');
      ellipse(c, x + 48 * cs, cy + 8 * cs, 46 * cs, 24 * cs, '#ffffff');
    }
  }
  // rolling hills + a cottage with a hat-shaped roof, because of course
  c.beginPath(); c.moveTo(0, 440);
  c.quadraticCurveTo(240, 300, 520, 392);
  c.quadraticCurveTo(820, 300, 1280, 408);
  c.lineTo(1280, 440); c.closePath();
  c.fillStyle = night ? '#2e5d4b' : '#69c24a'; c.fill();
  c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
  c.save(); c.translate(1052, 318);
  rr(c, -52, 0, 104, 74, 6); c.fillStyle = '#fff3d6'; c.fill();
  c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
  drawHat(c, 0, 0, 4, 1.35, -0.05); // roof = top hat
  rr(c, -14, 30, 28, 44, 12); c.fillStyle = '#b5651d'; c.fill(); c.stroke();
  ellipse(c, -32, 26, 12, 12, '#ffe14d'); ellipse(c, 32, 26, 12, 12, '#ffe14d');
  c.restore();
  // trees
  for (const [tx, ty, ts] of [[86, 392, 1], [420, 404, 0.8], [700, 388, 0.95], [1236, 400, 0.85]]) {
    c.fillStyle = '#8a5a2b'; rr(c, tx - 9 * ts, ty - 58 * ts, 18 * ts, 62 * ts, 7);
    c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    ellipse(c, tx, ty - 96 * ts, 52 * ts, 48 * ts, night ? '#2f7d5c' : '#3fae4a');
    ellipse(c, tx - 38 * ts, ty - 70 * ts, 36 * ts, 32 * ts, night ? '#2f7d5c' : '#57c256');
    ellipse(c, tx + 38 * ts, ty - 70 * ts, 36 * ts, 32 * ts, night ? '#2f7d5c' : '#57c256');
    ellipse(c, tx - 16 * ts, ty - 100 * ts, 7, 7, '#ff5d5d');
    ellipse(c, tx + 22 * ts, ty - 82 * ts, 7, 7, '#ff5d5d');
  }
  // water
  const wat = c.createLinearGradient(0, 428, 0, H);
  if (night) { wat.addColorStop(0, '#2a4d8f'); wat.addColorStop(1, '#16294f'); }
  else { wat.addColorStop(0, '#2fc4e8'); wat.addColorStop(0.5, '#1293c9'); wat.addColorStop(1, '#0b6ea8'); }
  c.fillStyle = wat; c.fillRect(0, 428, W, H - 428);
  c.beginPath(); c.moveTo(0, 428);
  for (let x = 0; x <= W; x += 32) c.lineTo(x, 428 + Math.sin(x / 46 + t * 2.4) * 5);
  c.lineWidth = 5; c.strokeStyle = night ? '#7fb2ff' : '#dff8ff'; c.stroke();
  // sparkle rows
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 4; c.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = (i * 173 + Math.sin(t * 1.6 + i * 2.1) * 22 + W) % W;
    const y = 462 + (i * 61) % 238;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 26 + (i % 4) * 9, y); c.stroke();
  }
  // lily pads, one with a frog wearing a leaf hat
  for (const [lx, ly, ls] of [[520, 640, 1], [760, 676, 0.8], [1120, 648, 1.1], [380, 686, 0.7]]) {
    c.beginPath(); c.ellipse(lx, ly, 52 * ls, 17 * ls, 0, 0.35, Math.PI * 2 - 0.35);
    c.lineTo(lx, ly); c.closePath();
    c.fillStyle = '#3fae4a'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    ellipse(c, lx + 20 * ls, ly - 8 * ls, 10 * ls, 9 * ls, '#ff8fab');
  }
  c.save(); c.translate(1120, 622);
  ellipse(c, 0, 8, 30, 22, '#7ee06b');
  ellipse(c, -13, -14, 10, 11, '#ffffff'); ellipse(c, 13, -14, 10, 11, '#ffffff');
  ellipse(c, -13, -14, 4.6, 5.6, INK); ellipse(c, 13, -14, 4.6, 5.6, INK);
  c.beginPath(); c.arc(0, 2, 15, 0.2 * Math.PI, 0.8 * Math.PI);
  c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
  drawHat(c, 2, 4, -22, 0.42, 0.18);
  c.restore();
  // reeds at the edges
  c.lineCap = 'round';
  for (const rx of [26, 58, 1216, 1250]) {
    for (let i = 0; i < 4; i++) {
      const sway = Math.sin(t * 1.8 + rx + i) * 7;
      c.beginPath(); c.moveTo(rx + i * 13, 720);
      c.quadraticCurveTo(rx + i * 13 + sway, 600, rx + i * 13 + sway * 1.8, 512 + i * 22);
      c.lineWidth = 8; c.strokeStyle = '#2f9e44'; c.stroke();
    }
    ellipse(c, rx + 18, 540, 9, 30, '#8a5a2b');
  }
  // the dock
  c.save();
  c.fillStyle = '#b07a3f';
  for (let i = 0; i < 5; i++) {
    rr(c, 30 + i * 4, 556 + i * 26, 330 - i * 14, 24, 5);
    c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
  }
  c.fillStyle = '#8a5a2b';
  rr(c, 64, 640, 26, 80, 6); c.fill(); c.stroke();
  rr(c, 300, 640, 26, 80, 6); c.fill(); c.stroke();
  // hat rack on the dock: the scoreboard that matters
  c.fillStyle = '#8a5a2b'; rr(c, 52, 372, 14, 190, 6); c.fill(); c.stroke();
  rr(c, 14, 404, 92, 12, 6); c.fill(); c.stroke();
  rr(c, 14, 462, 92, 12, 6); c.fill(); c.stroke();
  drawHat(c, 0, 34, 402, 0.52, -0.1); drawHat(c, 3, 82, 402, 0.5, 0.12);
  drawHat(c, 5, 34, 460, 0.5, 0.08); drawHat(c, 2, 84, 460, 0.48, -0.14);
  c.restore();
}

export function splash(c, x, y, s, t) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.strokeStyle = '#eafcff'; c.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    const len = 44 + Math.sin(t * 9 + i * 2.4) * 16 + (i % 3) * 12;
    c.lineWidth = 7 - (i % 3);
    c.beginPath(); c.moveTo(Math.cos(a) * 26, Math.sin(a) * 8);
    c.quadraticCurveTo(Math.cos(a) * len * 0.7, Math.sin(a) * len - 26,
      Math.cos(a) * len, Math.sin(a) * len * 0.35 + 16);
    c.stroke();
  }
  for (let i = 0; i < 14; i++) {
    const a = Math.PI + (i / 13) * Math.PI;
    const d = 58 + ((i * 37) % 46);
    ellipse(c, Math.cos(a) * d, Math.sin(a) * d * 0.62 - 18, 6.5, 8.5, '#c9f2ff');
  }
  c.beginPath(); c.ellipse(0, 6, 96, 17, 0, 0, Math.PI * 2);
  c.lineWidth = 6; c.strokeStyle = 'rgba(234,252,255,.9)'; c.stroke();
  c.beginPath(); c.ellipse(0, 8, 140, 24, 0, 0, Math.PI * 2);
  c.lineWidth = 4; c.strokeStyle = 'rgba(234,252,255,.55)'; c.stroke();
  c.restore();
}

export function flyingHat(c, x, y, kind, s, rot) {
  c.save();
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 4; c.setLineDash([2, 13]);
  c.lineCap = 'round';
  c.beginPath(); c.arc(x, y + 58, 62, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
  c.setLineDash([]);
  drawHat(c, kind, x, y, s, rot);
  c.restore();
}

export { rr, ellipse, INK };
