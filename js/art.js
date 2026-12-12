'use strict';
// Drawing helpers: simple shapes with thick black outlines, like a marker drawing.
const OUT = '#1a1a1a';
const RED = '#e8323c';
const PARTY = ['#ff4fa3', '#ffd23f', '#3fa9ff', '#2ecc71', '#a463f2', '#ff8c42', '#ff5e5e', '#7fd3ff'];
const FONT = '"Chalkboard SE", "Comic Sans MS", "Marker Felt", ui-rounded, system-ui, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else {
    r = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
}
function fs(ctx, fill, lw = 4) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
}
function ell(ctx, x, y, rx, ry, fill, lw = 4) { ctx.beginPath(); ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), 0, 0, Math.PI * 2); fs(ctx, fill, lw); }
function circ(ctx, x, y, r, fill, lw = 4) { ell(ctx, x, y, r, r, fill, lw); }
function box(ctx, x, y, w, h, r, fill, lw = 4) { rr(ctx, x, y, w, h, r); fs(ctx, fill, lw); }
function poly(ctx, pts, fill, lw = 4) {
  ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath(); fs(ctx, fill, lw);
}
function line(ctx, x1, y1, x2, y2, col = OUT, lw = 4) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.stroke();
}
function heart(ctx, x, y, s, fill, lw = 3) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 20, s / 20);
  ctx.beginPath(); ctx.moveTo(0, 10);
  ctx.bezierCurveTo(-20, -3, -11, -20, 0, -8);
  ctx.bezierCurveTo(11, -20, 20, -3, 0, 10);
  ctx.closePath(); fs(ctx, fill, lw ? lw * 20 / s : 0);
  ctx.restore();
}
function star(ctx, x, y, r, fill, lw = 3, pts = 5, inner = 0.5, rot = 0) {
  const a = [];
  for (let i = 0; i < pts * 2; i++) {
    const rad = i % 2 ? r * inner : r, ang = rot - Math.PI / 2 + i * Math.PI / pts;
    a.push(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad);
  }
  poly(ctx, a, fill, lw);
}
function text(ctx, str, x, y, size, fill = '#fff', stroke = OUT, align = 'center') {
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineWidth = Math.max(3, size / 6); ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y); }
  ctx.fillStyle = fill; ctx.fillText(str, x, y);
}
function bubble(ctx, str, x, y, size = 22) {
  ctx.font = `bold ${size}px ${FONT}`;
  const w = ctx.measureText(str).width + 26, h = size + 20;
  box(ctx, x - w / 2, y - h, w, h, 16, '#fff', 3.5);
  poly(ctx, [x - 8, y - 2, x + 8, y - 2, x, y + 12], '#fff', 0);
  line(ctx, x - 8, y, x, y + 12, OUT, 3.5); line(ctx, x + 8, y, x, y + 12, OUT, 3.5);
  text(ctx, str, x, y - h / 2, size, OUT, null);
}

// ---------------- Cats ----------------
const CAT_NAMES = ['Lola', 'George', 'Sophia', 'Aiden', 'Pearl'];
const CATS = {
  Lola: { patch: true, hat: '#ff4fa3', hat2: '#ffd23f', pitch: 1.25, about: 'The birthday girl' },
  George: { ears: '#1a1a1a', tail: '#1a1a1a', hat: '#3fa9ff', hat2: '#fff275', pitch: 0.85, about: 'Black ears' },
  Sophia: { spots: true, tail: '#1a1a1a', hat: '#a463f2', hat2: '#7cf29c', pitch: 1.12, about: 'Black spots' },
  Aiden: { body: '#2a2a2a', hat: '#2ecc71', hat2: '#ff8c42', pitch: 0.95, about: 'Black coat' },
  Pearl: { head: '#2a2a2a', body: '#2a2a2a', paws: '#2a2a2a', muzzle: true, hat: '#ffd23f', hat2: '#ff5e5e', pitch: 1.4, about: 'All black' },
};

// Draws a cat standing with its feet at (x, y).
// o: {dir, t, walk, moving, z, scale, hat, mouth, blinkSeed, tool:'stick'|'pillow', swing (0..1), sit}
function drawCat(ctx, name, x, y, o = {}) {
  const d = CATS[name] || CATS.Lola;
  const s = o.scale || 1, t = o.t || 0, seed = o.seed || 0;
  const head = d.head || '#fff', body = d.body || '#fff';
  const ears = d.ears || head, tail = d.tail || body, paws = d.paws || '#fff';
  const dark = head !== '#fff';
  const z = o.z || 0;
  ctx.save();
  ctx.translate(x, y);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.beginPath(); ctx.ellipse(0, 0, 28 * s * Math.max(0.5, 1 - z / 160), 8 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, -z);
  ctx.scale(s * (o.dir < 0 ? -1 : 1), s);
  const walk = o.walk || 0;
  const bob = o.moving ? Math.abs(Math.sin(walk)) * 3 : Math.sin(t * 2 + seed) * 0.8;
  // tail
  const tw = Math.sin(t * 3 + seed) * 6;
  ctx.beginPath(); ctx.moveTo(-16, -18); ctx.quadraticCurveTo(-46, -24, -38 + tw, -58);
  ctx.lineCap = 'round'; ctx.strokeStyle = OUT; ctx.lineWidth = 14; ctx.stroke();
  ctx.strokeStyle = tail; ctx.lineWidth = 7; ctx.stroke();
  // feet
  const l1 = o.moving ? Math.sin(walk) * 5 : 0;
  ell(ctx, -12 + l1 * 0.6, -5, 9, 6, paws, 3.5);
  ell(ctx, 12 - l1 * 0.6, -5, 9, 6, paws, 3.5);
  ctx.translate(0, -bob);
  // body
  ell(ctx, 0, -27, 24, 21, body);
  if (d.spots) { ell(ctx, -15, -38, 7, 6, OUT, 0); ell(ctx, 17, -30, 6, 7, OUT, 0); }
  ell(ctx, 0, -23, 13, 12, RED, 3);
  // front paws
  ell(ctx, -10, -9 + (o.moving ? -l1 * 0.4 : 0), 7, 6, paws, 3);
  if (!o.tool) ell(ctx, 10, -9 + (o.moving ? l1 * 0.4 : 0), 7, 6, paws, 3);
  // head
  const hy = -62;
  const earW = Math.sin(t * 1.3 + seed) > 0.97 ? 3 : 0;
  poly(ctx, [-31, hy, -27 - earW, hy - 42, -5, hy - 22], ears);
  poly(ctx, [31, hy, 27 + earW, hy - 42, 5, hy - 22], ears);
  poly(ctx, [-24, hy - 12, -24 - earW, hy - 33, -12, hy - 22], dark || ears !== '#fff' ? '#ff9aa8' : '#ffc2cc', 0);
  poly(ctx, [24, hy - 12, 24 + earW, hy - 33, 12, hy - 22], dark || ears !== '#fff' ? '#ff9aa8' : '#ffc2cc', 0);
  ell(ctx, 0, hy, 32, 26, head);
  if (d.muzzle) ell(ctx, 0, hy + 10, 15, 10, '#fff', 0);
  if (d.patch) ell(ctx, 12, hy - 3, 11, 10, OUT, 0);
  if (d.spots) { ell(ctx, -16, hy - 15, 9, 7, OUT, 0); ell(ctx, 4, hy - 21, 6, 4, OUT, 0); }
  // eyes
  const blink = ((t + seed * 1.7) % 3.9) < 0.13;
  for (const ex of [-12, 12]) {
    if (blink) { line(ctx, ex - 5, hy - 3, ex + 5, hy - 3, d.patch && ex > 0 ? '#fff' : (dark ? '#fff' : OUT), 3); continue; }
    if (dark) ell(ctx, ex, hy - 3, 7, 8, '#fff', 0);
    ell(ctx, ex, hy - 3, 4.5, 6, d.patch && ex > 0 ? '#000' : OUT, 0);
    circ(ctx, ex - 1.5, hy - 5.5, 1.8, '#fff', 0);
    if (d.patch && ex > 0) { ctx.beginPath(); ctx.ellipse(ex, hy - 3, 6, 7.5, 0, 0, 7); ctx.strokeStyle = '#555'; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
  // cheeks, nose, mouth, whiskers
  ell(ctx, -21, hy + 7, 6.5, 4.5, RED, 0);
  ell(ctx, 21, hy + 7, 6.5, 4.5, RED, 0);
  poly(ctx, [-3.5, hy + 5, 3.5, hy + 5, 0, hy + 8.5], OUT, 1.5);
  const mc = dark && !d.muzzle ? '#fff' : OUT;
  if (o.mouth) {
    ell(ctx, 0, hy + 13, 5, 3 + 4 * o.mouth, '#8b1a1a', 2.5);
  } else {
    ctx.beginPath(); ctx.moveTo(-6, hy + 11); ctx.quadraticCurveTo(-3, hy + 15, 0, hy + 10.5); ctx.quadraticCurveTo(3, hy + 15, 6, hy + 11);
    ctx.strokeStyle = mc; ctx.lineWidth = 2.5; ctx.stroke();
  }
  const wc = dark ? '#fff' : OUT;
  for (const sx of [-1, 1]) {
    line(ctx, sx * 22, hy + 3, sx * 40, hy - 1, wc, 2);
    line(ctx, sx * 22, hy + 8, sx * 41, hy + 9, wc, 2);
  }
  // party hat
  if (o.hat) {
    ctx.save(); ctx.translate(7, hy - 22); ctx.rotate(0.18);
    ctx.save(); ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.lineTo(0, -38); ctx.closePath();
    ctx.fillStyle = d.hat; ctx.fill(); ctx.clip();
    for (let i = -40; i < 10; i += 11) { ctx.beginPath(); ctx.moveTo(-20, i); ctx.lineTo(20, i - 14); ctx.lineWidth = 4; ctx.strokeStyle = d.hat2; ctx.stroke(); }
    ctx.restore();
    poly(ctx, [-14, 0, 14, 0, 0, -38], null, 3.5);
    circ(ctx, 0, -40, 6, d.hat2, 3);
    ctx.restore();
  }
  // held stick or pillow
  if (o.tool) {
    const sw = o.swing || 0;
    const ang = -0.9 - Math.sin(sw * Math.PI) * 1.2 + (sw > 0 ? (1 - sw) * 0 : 0);
    ctx.save(); ctx.translate(12, -30); ctx.rotate(ang + (sw > 0.5 ? (sw - 0.5) * 3 : 0));
    if (o.tool === 'stick') {
      box(ctx, -4, -62, 8, 66, 4, '#b5793c', 3);
      line(ctx, -2, -50, 2, -45, '#7a4f22', 2);
    } else {
      box(ctx, -18, -62, 36, 50, 14, '#9ad7ff', 3.5);
      line(ctx, -8, -46, 8, -46, '#fff', 3);
    }
    ell(ctx, 0, 0, 7, 6, paws, 3);
    ctx.restore();
  }
  ctx.restore();
}

// ---------------- Party things ----------------
function drawBalloon(ctx, x, y, col, t, len = 70) {
  const bx = x + Math.sin(t * 1.5 + x) * 4, by = y - len + Math.sin(t * 2 + x * 0.1) * 3;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 8, y - len / 2, bx, by + 22);
  ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
  ell(ctx, bx, by, 19, 23, col, 3.5);
  poly(ctx, [bx - 5, by + 25, bx + 5, by + 25, bx, by + 20], col, 2.5);
  ell(ctx, bx - 7, by - 8, 4, 7, 'rgba(255,255,255,.6)', 0);
}
function drawBalloonBunch(ctx, x, y, t, cols) {
  cols.forEach((c, i) => drawBalloon(ctx, x + (i - (cols.length - 1) / 2) * 22, y, c, t + i, 70 + (i % 2) * 22));
  box(ctx, x - 7, y - 6, 14, 10, 3, '#888', 2.5);
}
// table: front edge at y, top surface above it
function drawTable(ctx, x, y, w, cloth = '#fff', trim = '#ff8fc7') {
  box(ctx, x - w / 2, y - 34, w, 34, 10, cloth, 4);
  box(ctx, x - w / 2 + 2, y - 6, w - 4, 34, 6, cloth, 4);
  for (let i = 0; i < w - 10; i += 20) ell(ctx, x - w / 2 + 12 + i, y + 28, 9, 6, trim, 2.5);
}
function drawCake(ctx, x, y, state, t) {
  if (state === 'none') {
    ell(ctx, x, y, 66, 16, '#fff', 3.5);
    for (let i = 0; i < 6; i++) circ(ctx, x - 30 + i * 12, y - 2 + (i % 2) * 4, 2.5, '#ffb3d1', 0);
    return;
  }
  ell(ctx, x, y, 70, 17, '#fff', 3.5);
  // bottom tier
  box(ctx, x - 56, y - 52, 112, 50, 12, '#ffb3d1', 4);
  ctx.beginPath(); ctx.moveTo(x - 54, y - 42);
  for (let i = 0; i <= 8; i++) { const xx = x - 54 + i * 13.5; ctx.quadraticCurveTo(xx - 7, y - (i % 2 ? 26 : 34), xx, y - 42); }
  ctx.lineTo(x + 54, y - 50); ctx.lineTo(x - 54, y - 50); ctx.closePath(); fs(ctx, '#fff', 0);
  // top tier
  box(ctx, x - 38, y - 86, 76, 38, 10, '#fff7fb', 4);
  const sp = PARTY;
  for (let i = 0; i < 14; i++) box(ctx, x - 30 + (i * 37) % 60, y - 80 + (i * 13) % 28, 6, 3, 1.5, sp[i % sp.length], 0);
  for (let i = 0; i < 5; i++) circ(ctx, x - 44 + i * 22, y - 18, 4, RED, 2);
  if (state === 'sliced') {
    line(ctx, x, y - 86, x, y, OUT, 3); line(ctx, x - 38, y - 70, x + 38, y - 20, OUT, 3); line(ctx, x + 38, y - 70, x - 38, y - 20, OUT, 3);
    return;
  }
  // candles
  for (let i = 0; i < 5; i++) {
    const cx = x - 28 + i * 14;
    box(ctx, cx - 3.5, y - 108, 7, 24, 2, PARTY[(i + 2) % PARTY.length], 2.5);
    if (state === 'lit') {
      const f = Math.sin(t * 18 + i * 2) * 1.5;
      ell(ctx, cx + f * 0.3, y - 117, 5, 9 + f, '#ffb020', 2);
      ell(ctx, cx, y - 114, 2.5, 4, '#fff6a0', 0);
    } else line(ctx, cx, y - 108, cx, y - 113, OUT, 2);
  }
}
function drawSlice(ctx, x, y, amt) {
  ell(ctx, x, y, 20, 7, '#fff', 3);
  if (amt <= 0) return;
  const w = 26 * amt;
  poly(ctx, [x - 13, y - 2, x - 13 + w, y - 2, x - 13 + w, y - 16, x - 13, y - 24], '#ffb3d1', 3);
  line(ctx, x - 13, y - 24, x - 13 + w, y - 16, '#fff', 4);
}
function drawCupcake(ctx, x, y, col) {
  poly(ctx, [x - 13, y - 20, x + 13, y - 20, x + 9, y, x - 9, y], '#7fd3ff', 3);
  line(ctx, x - 4, y - 18, x - 3, y - 2, OUT, 1.5); line(ctx, x + 4, y - 18, x + 3, y - 2, OUT, 1.5);
  ell(ctx, x, y - 24, 15, 10, col, 3);
  ell(ctx, x, y - 32, 9, 7, col, 3);
  circ(ctx, x, y - 41, 4, RED, 2);
}
function drawPresent(ctx, x, y, w, h, col, rib, lid = 0) {
  box(ctx, x - w / 2, y - h, w, h, 4, col, 4);
  box(ctx, x - 5, y - h, 10, h, 0, rib, 0);
  line(ctx, x - 5, y - h, x - 5, y, OUT, 2); line(ctx, x + 5, y - h, x + 5, y, OUT, 2);
  ctx.save(); ctx.translate(x, y - h - lid * 40); ctx.rotate(-lid * 0.6);
  box(ctx, -w / 2 - 5, -12, w + 10, 14, 4, col, 4);
  box(ctx, -5, -12, 10, 14, 0, rib, 0);
  ell(ctx, -10, -18, 10, 7, rib, 3); ell(ctx, 10, -18, 10, 7, rib, 3); circ(ctx, 0, -16, 5, rib, 3);
  ctx.restore();
}
function drawPresentPile(ctx, x, y) {
  drawPresent(ctx, x - 40, y, 56, 44, '#3fa9ff', '#ffd23f');
  drawPresent(ctx, x + 36, y, 50, 54, '#ff4fa3', '#fff');
  drawPresent(ctx, x - 4, y + 12, 44, 36, '#2ecc71', '#ff5e5e');
  drawPresent(ctx, x + 2, y - 46, 38, 30, '#a463f2', '#7fd3ff');
}

const CABINETS = {
  dino: { col: '#2ecc71', title: 'DINO MAZE' },
  ghost: { col: '#a463f2', title: 'GHOST HOUSE' },
  battle: { col: '#ff5e5e', title: 'CAT BATTLE' },
};
function drawCabinet(ctx, x, y, kind, t) {
  const c = CABINETS[kind];
  poly(ctx, [x - 38, y, x + 38, y, x + 38, y - 130, x + 30, y - 150, x - 30, y - 150, x - 38, y - 130], c.col, 4);
  box(ctx, x - 32, y - 146, 64, 20, 5, '#ffd23f', 3);
  text(ctx, c.title, x, y - 136, 9.5, OUT, null);
  box(ctx, x - 28, y - 118, 56, 46, 6, '#16203a', 3.5);
  // tiny screen animation
  ctx.save(); rr(ctx, x - 26, y - 116, 52, 42, 5); ctx.clip();
  const p = (t * 0.6) % 1;
  if (kind === 'dino') { line(ctx, x - 20, y - 90, x + 20, y - 90, '#2ecc71', 3); line(ctx, x, y - 112, x, y - 90, '#2ecc71', 3); drawDino(ctx, x - 18 + p * 36, y - 82, 0.25, 1, t); }
  if (kind === 'ghost') drawGhost(ctx, x + Math.sin(t * 2) * 12, y - 92, 0.35, t);
  if (kind === 'battle') { circ(ctx, x - 10 + Math.sin(t * 4) * 4, y - 92, 7, '#fff', 2); circ(ctx, x + 10 - Math.sin(t * 4) * 4, y - 92, 7, '#333', 2); star(ctx, x, y - 104, 5, '#ffd23f', 1); }
  ctx.restore();
  box(ctx, x - 32, y - 70, 64, 22, 4, '#333', 3);
  circ(ctx, x - 14, y - 59, 5, RED, 2); circ(ctx, x + 6, y - 59, 4, '#3fa9ff', 2); circ(ctx, x + 18, y - 59, 4, '#ffd23f', 2);
  box(ctx, x - 12, y - 40, 24, 14, 3, '#222', 2.5);
}
function drawPizzaTable(ctx, x, y) {
  ell(ctx, x, y - 20, 70, 26, '#ff8c42', 4);
  box(ctx, x - 6, y - 10, 12, 30, 3, '#888', 3);
  ell(ctx, x, y - 24, 44, 15, '#f7c873', 3.5);
  ell(ctx, x, y - 25, 36, 11, '#ff5e5e', 0);
  for (let i = 0; i < 6; i++) circ(ctx, x - 24 + i * 10, y - 26 + (i % 2) * 5, 3.5, '#c0392b', 1.5);
  line(ctx, x - 36, y - 25, x + 36, y - 25, '#f7c873', 2); line(ctx, x, y - 36, x, y - 14, '#f7c873', 2);
}
function drawTree(ctx, x, y, t) {
  box(ctx, x - 22, y - 170, 44, 170, 12, '#a0683a', 4);
  // branch toward the right for the piñata
  poly(ctx, [x + 10, y - 150, x + 160, y - 196, x + 166, y - 182, x + 14, y - 128], '#a0683a', 4);
  for (const [dx, dy, r] of [[-50, -190, 55], [30, -230, 65], [90, -200, 50], [-10, -260, 55], [-70, -240, 45], [70, -260, 45]])
    circ(ctx, x + dx + Math.sin(t + dx) * 1.5, y + dy, r, '#3dbb5a', 4);
  for (const [dx, dy] of [[-40, -200], [40, -250], [-20, -270], [80, -210]]) circ(ctx, x + dx, y + dy, 6, RED, 2);
}
function drawPinata(ctx, x, y, ang, hits, need) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  line(ctx, 0, 0, 0, 44, OUT, 3);
  ctx.translate(0, 92); ctx.scale(1.2, 1.2);
  const cols = ['#ff4fa3', '#ffd23f', '#3fa9ff', '#2ecc71', '#a463f2'];
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
    poly(ctx, [Math.cos(a - 0.35) * 20, Math.sin(a - 0.35) * 20, Math.cos(a) * 50, Math.sin(a) * 50, Math.cos(a + 0.35) * 20, Math.sin(a + 0.35) * 20], cols[i], 3.5);
    for (let k = 0; k < 3; k++) line(ctx, Math.cos(a) * (28 + k * 7) - 4, Math.sin(a) * (28 + k * 7), Math.cos(a) * (28 + k * 7) + 4, Math.sin(a) * (28 + k * 7), '#fff', 2);
  }
  circ(ctx, 0, 0, 26, '#ff8c42', 3.5);
  ell(ctx, -8, -3, 3, 4, OUT, 0); ell(ctx, 8, -3, 3, 4, OUT, 0);
  ctx.beginPath(); ctx.arc(0, 4, 8, 0.2, Math.PI - 0.2); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
  // cracks
  const cr = Math.floor(hits / need * 5);
  for (let i = 0; i < cr; i++) {
    const a = i * 1.3;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); ctx.lineTo(Math.cos(a + 0.3) * 18, Math.sin(a + 0.3) * 18); ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.5; ctx.stroke();
  }
  ctx.restore();
}
function drawBounceBack(ctx, b, t) {
  const { x, y, w, h } = b; const wob = Math.sin(t * 4) * 2;
  // back wall + towers
  box(ctx, x - 14, y - 150 + wob, 44, 170, 18, '#ffd23f', 4);
  box(ctx, x + w - 30, y - 150 + wob, 44, 170, 18, '#ffd23f', 4);
  circ(ctx, x + 8, y - 160 + wob, 20, '#ff4fa3', 4); circ(ctx, x + w - 8, y - 160 + wob, 20, '#ff4fa3', 4);
  box(ctx, x + 20, y - 110 + wob, w - 40, 120, 16, '#3fa9ff', 4);
  for (let i = 0; i < 5; i++) box(ctx, x + 30 + i * (w - 70) / 4 - 12, y - 128 + wob, 24, 26, 10, '#3fa9ff', 4);
  text(ctx, 'BOUNCE!', x + w / 2, y - 70 + wob, 30, '#ffd23f');
  // floor
  box(ctx, x - 6, y, w + 12, h, 20, '#ff5e5e', 4);
  for (let i = 1; i < 4; i++) line(ctx, x + 10, y + i * h / 4, x + w - 10, y + i * h / 4, '#ff8f87', 3);
}
function drawBounceFront(ctx, b, t) {
  const { x, y, w, h } = b; const wob = Math.sin(t * 4 + 1) * 2;
  ctx.save(); ctx.globalAlpha = 0.45;
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  for (let i = 0; i <= w; i += 16) { ctx.beginPath(); ctx.moveTo(x + i, y + h - 70 + wob); ctx.lineTo(x + i, y + h); ctx.stroke(); }
  for (let j = 0; j <= 70; j += 16) { ctx.beginPath(); ctx.moveTo(x, y + h - 70 + j + wob); ctx.lineTo(x + w, y + h - 70 + j + wob); ctx.stroke(); }
  ctx.restore();
  box(ctx, x - 14, y + h - 80 + wob, 30, 90, 14, '#2ecc71', 4);
  box(ctx, x + w - 16, y + h - 80 + wob, 30, 90, 14, '#2ecc71', 4);
  box(ctx, x - 10, y + h - 10, w + 20, 26, 13, '#ffd23f', 4);
}
function drawSpeaker(ctx, x, y, t) {
  box(ctx, x - 26, y - 80, 52, 80, 8, '#333', 4);
  const p = 1 + Math.max(0, Math.sin(t * 13)) * 0.12;
  circ(ctx, x, y - 26, 15 * p, '#555', 3); circ(ctx, x, y - 26, 5, '#999', 2);
  circ(ctx, x, y - 62, 8 * p, '#555', 3);
}
function drawNote(ctx, x, y, col) {
  ell(ctx, x, y, 7, 5.5, col, 2.5); line(ctx, x + 6, y, x + 6, y - 24, OUT, 3);
  line(ctx, x + 6, y - 24, x + 16, y - 18, OUT, 3);
}
function drawCandy(ctx, x, y, col, kind = 0) {
  if (kind === 1) { line(ctx, x, y, x, y - 18, '#fff', 4); line(ctx, x, y, x, y - 18, OUT, 1); circ(ctx, x, y - 24, 9, col, 3); ctx.beginPath(); ctx.arc(x, y - 24, 4, 0, 5); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); return; }
  poly(ctx, [x - 16, y - 12, x - 8, y - 7, x - 16, y - 2], col, 2.5);
  poly(ctx, [x + 16, y - 12, x + 8, y - 7, x + 16, y - 2], col, 2.5);
  ell(ctx, x, y - 7, 10, 7, col, 3);
  line(ctx, x - 3, y - 11, x + 3, y - 3, '#fff', 2);
}
function drawToy(ctx, kind, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (kind === 'ball') {
    circ(ctx, 0, -16, 16, '#fff', 3.5);
    ctx.save(); ctx.beginPath(); ctx.arc(0, -16, 15, 0, 7); ctx.clip();
    box(ctx, -18, -36, 12, 40, 0, RED, 0); box(ctx, 6, -36, 12, 40, 0, '#3fa9ff', 0);
    ctx.restore(); circ(ctx, 0, -16, 16, null, 3.5);
  } else if (kind === 'doll') {
    poly(ctx, [-14, 0, 14, 0, 6, -26, -6, -26], '#ff8fc7', 3);
    circ(ctx, 0, -36, 11, '#ffdcb5', 3);
    ell(ctx, 0, -44, 12, 6, '#8b4a1f', 0); ell(ctx, -10, -34, 4, 9, '#8b4a1f', 0); ell(ctx, 10, -34, 4, 9, '#8b4a1f', 0);
    circ(ctx, -4, -36, 1.6, OUT, 0); circ(ctx, 4, -36, 1.6, OUT, 0);
    ctx.beginPath(); ctx.arc(0, -33, 3, 0.3, 2.8); ctx.strokeStyle = OUT; ctx.lineWidth = 1.5; ctx.stroke();
    circ(ctx, 9, -48, 4, '#ffd23f', 1.5);
  } else if (kind === 'teddy') {
    ell(ctx, 0, -14, 14, 14, '#b5793c', 3);
    circ(ctx, -11, -44, 6, '#b5793c', 3); circ(ctx, 11, -44, 6, '#b5793c', 3);
    circ(ctx, 0, -34, 13, '#b5793c', 3);
    ell(ctx, 0, -30, 6, 4.5, '#e8c39e', 0);
    circ(ctx, -5, -37, 1.8, OUT, 0); circ(ctx, 5, -37, 1.8, OUT, 0); circ(ctx, 0, -31, 1.8, OUT, 0);
    ell(ctx, 0, -14, 7, 7, '#e8c39e', 0);
    poly(ctx, [-6, -22, 6, -22, 0, -19], RED, 1.5);
  } else if (kind === 'house') {
    box(ctx, -22, -32, 44, 32, 3, '#fff7d6', 3);
    poly(ctx, [-27, -30, 27, -30, 0, -54], '#ff5e5e', 3);
    box(ctx, -5, -16, 10, 16, 2, '#a463f2', 2);
    box(ctx, -17, -26, 9, 8, 1, '#7fd3ff', 2); box(ctx, 8, -26, 9, 8, 1, '#7fd3ff', 2);
  }
  ctx.restore();
}

// ---------------- Lola's house ----------------
function drawBookshelf(ctx, x, y) {
  box(ctx, x - 70, y - 170, 140, 170, 6, '#c98b4f', 4);
  for (let r = 0; r < 3; r++) {
    const sy = y - 160 + r * 52;
    box(ctx, x - 60, sy, 120, 44, 2, '#8a5a2e', 2);
    for (let i = 0; i < 7; i++) {
      const h = 34 + ((i * 7 + r * 3) % 9);
      box(ctx, x - 56 + i * 16, sy + 44 - h, 13, h, 2, PARTY[(i + r * 2) % PARTY.length], 2);
    }
  }
}
function drawTV(ctx, x, y, t, on) {
  box(ctx, x - 80, y - 40, 160, 40, 6, '#8a5a2e', 4);
  box(ctx, x - 90, y - 150, 180, 110, 10, '#333', 4);
  box(ctx, x - 80, y - 141, 160, 92, 6, on ? '#7fd3ff' : '#1f2b3a', 3);
  if (on) { circ(ctx, x - 30 + Math.sin(t * 2) * 30, y - 95, 12, '#ffd23f', 2); star(ctx, x + 40, y - 115, 10, '#ff4fa3', 2, 5, 0.5, t); }
  else { line(ctx, x - 60, y - 130, x - 40, y - 110, 'rgba(255,255,255,.2)', 4); }
}
function drawCouch(ctx, x, y) {
  box(ctx, x - 130, y - 80, 260, 60, 20, '#ff8fc7', 4);
  box(ctx, x - 120, y - 40, 240, 40, 12, '#ff6fb4', 4);
  box(ctx, x - 145, y - 60, 40, 64, 16, '#ff8fc7', 4);
  box(ctx, x + 105, y - 60, 40, 64, 16, '#ff8fc7', 4);
  line(ctx, x, y - 38, x, y - 4, OUT, 3);
}
function drawColorTable(ctx, x, y) {
  box(ctx, x - 70, y - 48, 140, 36, 8, '#ffd23f', 4);
  box(ctx, x - 62, y - 14, 10, 24, 2, '#c98b4f', 3); box(ctx, x + 52, y - 14, 10, 24, 2, '#c98b4f', 3);
  ctx.save(); ctx.translate(x - 10, y - 32); ctx.rotate(-0.1);
  box(ctx, -26, -14, 52, 26, 2, '#fff', 2.5);
  circ(ctx, -6, -1, 7, null, 2); heart(ctx, 12, 0, 10, RED, 1.5);
  ctx.restore();
  for (let i = 0; i < 4; i++) { ctx.save(); ctx.translate(x + 30 + i * 8, y - 30); ctx.rotate(0.4); box(ctx, -2.5, -12, 5, 22, 1, PARTY[i], 1.5); ctx.restore(); }
}
function drawDoor(ctx, x, y, col = '#c98b4f') {
  box(ctx, x - 50, y - 150, 100, 150, 8, col, 4);
  box(ctx, x - 38, y - 138, 76, 56, 6, 'rgba(255,255,255,.25)', 2.5);
  circ(ctx, x + 32, y - 70, 6, '#ffd23f', 2.5);
}
function drawWindow(ctx, x, y, w, h, t) {
  box(ctx, x - w / 2, y - h / 2, w, h, 8, '#bfe9ff', 4);
  circ(ctx, x - w / 4 + Math.sin(t * 0.2) * 5, y - h / 6, 10, '#fff', 0);
  line(ctx, x, y - h / 2, x, y + h / 2, OUT, 4); line(ctx, x - w / 2, y, x + w / 2, y, OUT, 4);
  poly(ctx, [x - w / 2 - 10, y - h / 2 - 6, x - w / 2 + 18, y - h / 2 - 6, x - w / 2 + 8, y + h / 2, x - w / 2 - 10, y + h / 2], '#ff8fc7', 3);
  poly(ctx, [x + w / 2 + 10, y - h / 2 - 6, x + w / 2 - 18, y - h / 2 - 6, x + w / 2 - 8, y + h / 2, x + w / 2 + 10, y + h / 2], '#ff8fc7', 3);
}

// ---------------- Car and road ----------------
function drawCar(ctx, x, y, t, driverName) {
  const b = Math.sin(t * 20) * 1.5;
  ctx.save(); ctx.translate(x, y + b);
  // cabin + window with Lola
  poly(ctx, [-60, -60, -36, -112, 52, -112, 80, -60], '#ff4fa3', 4);
  box(ctx, -38, -104, 112, 42, 10, '#bfe9ff', 3.5);
  ctx.save(); rr(ctx, -38, -104, 112, 42, 10); ctx.clip();
  drawCat(ctx, driverName, 32, -14, { t, scale: 0.75, hat: true, dir: 1 });
  ctx.restore();
  box(ctx, -38, -104, 112, 42, 10, null, 3.5);
  box(ctx, -120, -66, 240, 56, 22, '#ff4fa3', 4);
  box(ctx, 98, -50, 22, 14, 5, '#fff275', 3);
  box(ctx, -122, -48, 14, 14, 5, RED, 3);
  line(ctx, -10, -60, -10, -14, OUT, 3);
  heart(ctx, -60, -38, 16, '#fff', 2);
  ctx.restore();
  for (const wx of [-72, 72]) {
    ctx.save(); ctx.translate(x + wx, y); ctx.rotate(t * 12);
    circ(ctx, 0, 0, 24, '#333', 4); circ(ctx, 0, 0, 10, '#ccc', 3); line(ctx, -9, 0, 9, 0, OUT, 3);
    ctx.restore();
  }
}
function drawHouseFront(ctx, x, y, col, roof) {
  box(ctx, x - 70, y - 110, 140, 110, 4, col, 4);
  poly(ctx, [x - 84, y - 106, x + 84, y - 106, x, y - 170], roof, 4);
  box(ctx, x - 16, y - 54, 32, 54, 4, '#c98b4f', 3);
  box(ctx, x - 56, y - 90, 30, 28, 3, '#bfe9ff', 3); box(ctx, x + 26, y - 90, 30, 28, 3, '#bfe9ff', 3);
}
function drawBush(ctx, x, y) { circ(ctx, x - 18, y - 16, 20, '#3dbb5a', 3.5); circ(ctx, x + 18, y - 16, 20, '#3dbb5a', 3.5); circ(ctx, x, y - 28, 22, '#3dbb5a', 3.5); }
function drawCloud(ctx, x, y, s = 1) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); circ(ctx, -30, 0, 22, '#fff', 3); circ(ctx, 30, 0, 22, '#fff', 3); circ(ctx, 0, -12, 30, '#fff', 3); box(ctx, -32, -4, 64, 26, 12, '#fff', 0); line(ctx, -40, 21, 40, 21, OUT, 3); ctx.restore(); }

// ---------------- Arcade sprites (our own characters) ----------------
function drawDino(ctx, x, y, s, dir, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s * (dir < 0 ? -1 : 1), s);
  const step = Math.sin(t * 12) * 4;
  ell(ctx, -14 + step, -6, 9, 8, '#2ecc71', 4); ell(ctx, 14 - step, -6, 9, 8, '#2ecc71', 4);
  ctx.beginPath(); ctx.moveTo(-28, -30); ctx.quadraticCurveTo(-58, -26, -62, -48); ctx.strokeStyle = OUT; ctx.lineWidth = 18; ctx.lineCap = 'round'; ctx.stroke(); ctx.strokeStyle = '#2ecc71'; ctx.lineWidth = 10; ctx.stroke();
  ell(ctx, 0, -30, 32, 26, '#2ecc71', 4);
  ell(ctx, 4, -24, 18, 16, '#d8ffb0', 0);
  for (let i = 0; i < 4; i++) poly(ctx, [-30 + i * 12, -50 + (i === 0 ? 8 : 0), -24 + i * 12, -62, -18 + i * 12, -52], '#ff5e5e', 3);
  ell(ctx, 30, -60, 26, 20, '#2ecc71', 4);
  circ(ctx, 36, -66, 7, '#fff', 3); circ(ctx, 38, -66, 3.5, OUT, 0);
  ell(ctx, 48, -52, 3, 2, OUT, 0);
  ctx.beginPath(); ctx.arc(36, -54, 10, 0.2, 1.4); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke();
  ell(ctx, 18, -54, 5, 3, '#ff9aa8', 0);
  ctx.restore();
}
function drawGhost(ctx, x, y, s, t, scared = false, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y + Math.sin(t * 3) * 4); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(-34, 10); ctx.lineTo(-34, -20); ctx.arc(0, -20, 34, Math.PI, 0); ctx.lineTo(34, 10);
  for (let i = 0; i < 4; i++) { const xx = 34 - i * 17; ctx.quadraticCurveTo(xx - 8.5, 26 + Math.sin(t * 6 + i) * 4, xx - 17, 10); }
  ctx.closePath(); fs(ctx, scared ? '#e6f4ff' : '#fff', 4);
  ell(ctx, -11, -20, 5, scared ? 8 : 7, OUT, 0); ell(ctx, 11, -20, 5, scared ? 8 : 7, OUT, 0);
  ell(ctx, -18, -8, 6, 4, '#ffb3d1', 0); ell(ctx, 18, -8, 6, 4, '#ffb3d1', 0);
  if (scared) ell(ctx, 0, -4, 5, 6, OUT, 0); else { ctx.beginPath(); ctx.arc(0, -8, 7, 0.2, Math.PI - 0.2); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.stroke(); }
  ctx.restore();
}
