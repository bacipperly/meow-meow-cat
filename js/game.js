'use strict';
// Meow Meow Cat: game design by Amelia, built with Dad.
const W = 1024, H = 768;
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const $top = document.getElementById('top');
const $center = document.getElementById('center');
const $pad = document.getElementById('pad');
const $actions = document.getElementById('actions');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b, x, y) => Math.hypot(a - x, b - y);

// ---------------------------------------------------------------- view
let view = { s: 1, ox: 0, oy: 0, dpr: 1 };
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth, h = window.innerHeight;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const s = Math.min(w / W, h / H);
  view = { s, ox: (w - W * s) / 2, oy: (h - H * s) / 2, dpr };
}
window.addEventListener('resize', resize);
resize();
const toWorld = (e) => [(e.clientX - view.ox) / view.s, (e.clientY - view.oy) / view.s];

// ---------------------------------------------------------------- state
const G = {
  scene: 'title', t: 0,
  me: 'Lola',
  place: null, // 'inside' | 'outside'
  camX: 0,
  cats: [],
  lola: null, // Lola at home
  overlay: null,
  seq: null,
  cake: 'lit',
  items: { inside: [], outside: [] },
  pin: { ang: 0, av: 0, hits: 0, need: 10, broken: false, t: 0, drop: 0 },
  candy: 0,
  musicOn: true,
  selectBack: null, selectHi: 0,
  arcade: null,
  drive: null,
  book: 0,
};
function makeCat(name) {
  return { name, x: 512, y: 600, dir: 1, walk: 0, moving: false, bubble: null, bubbleT: 0, mouthT: 0, z: 0, jz: 0, jvz: 0, bph: Math.random() * 6, seed: Math.random() * 10, target: null, wait: Math.random() * 3, meowT: 6 + Math.random() * 10, replyT: 0, slice: 0, swingT: 0, auto: null, stuck: 0 };
}
G.cats = CAT_NAMES.map(makeCat);
G.lola = makeCat('Lola');
const me = () => G.cats.find(c => c.name === G.me);

function say(c, str, t = 1.6) { c.bubble = str; c.bubbleT = t; }
function catMeow(c, vol = 0.35) {
  say(c, 'Meow!', 1.2); c.mouthT = 0.5;
  Sound.meow(CATS[c.name].pitch * (0.95 + Math.random() * 0.1), 0, vol);
}

// ---------------------------------------------------------------- particles
let parts = [];
function addPart(p) { parts.push(Object.assign({ vx: 0, vy: 0, g: 0, life: 1, age: 0, size: 10, rot: 0, vr: 0, col: '#fff', screen: false }, p)); }
const Game = {
  confetti(x, y, n, screen = true) {
    for (let i = 0; i < n; i++) addPart({ type: 'conf', x: x + rand(-60, 60), y, vx: rand(-320, 320), vy: rand(-560, -120), g: 700, life: rand(1.4, 2.4), size: rand(6, 11), col: pick(PARTY), vr: rand(-10, 10), screen });
  },
};
function updateParts(dt) {
  for (const p of parts) {
    p.age += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    if (p.type === 'heart') p.x += Math.sin(p.age * 4 + p.size) * 30 * dt;
    if (p.orbit) { const o = p.orbit; o.a += dt * 2; p.x = o.c.x + Math.cos(o.a) * o.r; p.y = o.c.y - 60 + Math.sin(o.a) * o.r * 0.6 - p.age * 20; }
  }
  parts = parts.filter(p => p.age < p.life);
}
function drawParts(screen) {
  for (const p of parts) {
    if (p.screen !== screen) continue;
    const a = clamp(1 - (p.age / p.life - 0.7) / 0.3, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    if (p.type === 'conf') { ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col; ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); }
    else if (p.type === 'heart') heart(ctx, p.x, p.y, p.size * Math.min(1, p.age * 4), p.col, 2.5);
    else if (p.type === 'smoke') { ctx.globalAlpha = a * 0.6; circ(ctx, p.x, p.y, p.size * (1 + p.age), '#ccc', 0); }
    else if (p.type === 'puff') { ctx.globalAlpha = a * 0.8; circ(ctx, p.x, p.y, p.size * (1 + p.age * 2), '#e8f6ff', 2); }
    else if (p.type === 'crumb') circ(ctx, p.x, p.y, p.size, p.col, 0);
    else if (p.type === 'star') star(ctx, p.x, p.y, p.size, p.col, 2, 5, 0.5, p.rot);
    else if (p.type === 'note') drawNote(ctx, p.x, p.y, p.col);
    else if (p.type === 'text') text(ctx, p.str, p.x, p.y, p.size, p.col);
    ctx.restore();
  }
}

// ---------------------------------------------------------------- places
// Solids are rectangles the cats' feet can't enter. Zones are spots where an action button shows up.
const PLACES = {
  house: {
    w: 1024, bounds: { x0: 50, x1: 974, y0: 260, y1: 740 },
    spawn: { x: 512, y: 640 },
    solids: [{ x: 367, y: 430, w: 290, h: 50 }, { x: 770, y: 440, w: 140, h: 40 }],
    zones: [
      { id: 'book', x: 150, y: 290, r: 95, label: 'Read a book', cls: 'play' },
      { id: 'tv', x: 512, y: 300, r: 95, label: 'Watch TV', cls: 'play' },
      { id: 'color', x: 840, y: 520, r: 90, label: 'Color', cls: 'play' },
      { id: 'door', x: 900, y: 290, r: 80, label: 'Go to the party!', cls: 'go' },
    ],
  },
  inside: {
    w: 1024, bounds: { x0: 40, x1: 984, y0: 240, y1: 740 },
    spawn: { x: 512, y: 650 },
    cake: { x: 512, y: 340 },
    cupcakes: { x: 230, y: 340, w: 170 },
    presents: { x: 330, y: 580 },
    cabinets: [['dino', 770], ['ghost', 860], ['battle', 950]], cabY: 250,
    pizza: { x: 730, y: 580 },
  },
  outside: {
    w: 1700, bounds: { x0: 30, x1: 1670, y0: 330, y1: 745 },
    spawn: { x: 850, y: 600 },
    cake: { x: 850, y: 440 },
    cupcakes: { x: 600, y: 640, w: 160 },
    presents: { x: 1100, y: 650 },
    cabinets: [['dino', 470], ['ghost', 560], ['battle', 650]], cabY: 330,
    tree: { x: 140, y: 560 },
    pinata: { x: 300, y: 364 }, pinZoneY: 640,
    bounce: { x: 1290, y: 470, w: 270, h: 130 },
  },
};
(function buildPartyPlaces() {
  for (const k of ['inside', 'outside']) {
    const P = PLACES[k];
    P.solids = [];
    P.zones = [];
    const tableSolid = (x, y, w) => P.solids.push({ x: x - w / 2, y: y - 36, w, h: 50 });
    tableSolid(P.cake.x, P.cake.y, 240);
    tableSolid(P.cupcakes.x, P.cupcakes.y, P.cupcakes.w);
    P.zones.push({ id: 'cupcake', x: P.cupcakes.x, y: P.cupcakes.y + 60, r: 100, label: 'Eat a cupcake', cls: 'go' });
    P.solids.push({ x: P.presents.x - 75, y: P.presents.y - 45, w: 150, h: 55 });
    P.zones.push({ id: 'presents', x: P.presents.x, y: P.presents.y + 40, r: 110, label: 'Open presents', cls: 'go', when: () => !G.opened });
    for (const [kind, x] of P.cabinets) {
      P.solids.push({ x: x - 38, y: P.cabY - 40, w: 76, h: 46 });
      P.zones.push({ id: 'arcade-' + kind, x, y: P.cabY + 45, r: 50, label: 'Play ' + CABINETS[kind].title.toLowerCase().replace(/\b\w/g, m => m.toUpperCase()), cls: 'play' });
    }
    if (P.pizza) P.solids.push({ x: P.pizza.x - 70, y: P.pizza.y - 45, w: 140, h: 50 });
    if (P.tree) {
      P.solids.push({ x: P.tree.x - 24, y: P.tree.y - 22, w: 48, h: 28 });
      P.zones.push({ id: 'hit', x: P.pinata.x, y: P.pinZoneY, r: 110, label: 'Hit! <span class=k>Space</span>', cls: 'hit', when: () => !G.pin.broken && G.pin.drop <= 0 });
    }
    if (P.bounce) { const b = P.bounce; P.zones.push({ id: 'jump', rect: b, label: 'Jump! <span class=k>Space</span>', cls: 'jump' }); }
  }
})();
const PLACE = () => PLACES[G.scene === 'house' ? 'house' : G.place];

function blocked(P, x, y) {
  const b = P.bounds;
  if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) return true;
  for (const s of P.solids) if (x > s.x - 14 && x < s.x + s.w + 14 && y > s.y - 6 && y < s.y + s.h + 6) return true;
  return false;
}
function moveCat(c, dx, dy, dt, speed, P) {
  if (!dx && !dy) { c.moving = false; return false; }
  const l = Math.hypot(dx, dy); dx /= l; dy /= l;
  const nx = c.x + dx * speed * dt, ny = c.y + dy * speed * dt;
  let moved = false;
  if (!blocked(P, nx, c.y)) { c.x = nx; moved = true; }
  if (!blocked(P, c.x, ny)) { c.y = ny; moved = true; }
  if (Math.abs(dx) > 0.2) c.dir = dx > 0 ? 1 : -1;
  c.moving = moved; if (moved) c.walk += dt * 12;
  return moved;
}
function inBounce(c) {
  const b = PLACES.outside.bounce;
  return G.place === 'outside' && c.x > b.x + 8 && c.x < b.x + b.w - 8 && c.y > b.y + 8 && c.y < b.y + b.h;
}
function freeSpot(P) {
  for (let i = 0; i < 30; i++) {
    let x, y;
    if (P.bounce && Math.random() < 0.2) { x = rand(P.bounce.x + 30, P.bounce.x + P.bounce.w - 30); y = rand(P.bounce.y + 30, P.bounce.y + P.bounce.h - 10); }
    else { x = rand(P.bounds.x0 + 20, P.bounds.x1 - 20); y = rand(P.bounds.y0 + 20, P.bounds.y1 - 20); }
    if (!blocked(P, x, y)) return { x, y };
  }
  return { x: P.spawn.x, y: P.spawn.y };
}
function nearZone(c, P) {
  let best = null, bd = 1e9;
  for (const z of P.zones || []) {
    if (z.when && !z.when()) continue;
    if (z.rect) { if (z.id === 'jump' && inBounce(c)) return z; continue; }
    const d = dist(c.x, c.y, z.x, z.y);
    if (d < z.r && d < bd) { bd = d; best = z; }
  }
  return best;
}

// ---------------------------------------------------------------- input
const keys = {};
const pad = { up: false, down: false, left: false, right: false };
function input() {
  return {
    left: !!(keys.ArrowLeft || keys.KeyA || pad.left),
    right: !!(keys.ArrowRight || keys.KeyD || pad.right),
    up: !!(keys.ArrowUp || keys.KeyW || pad.up),
    down: !!(keys.ArrowDown || keys.KeyS || pad.down),
  };
}
window.addEventListener('keydown', (e) => {
  Sound.init();
  document.body.classList.add('has-kbd');
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  const first = !keys[e.code];
  keys[e.code] = true;
  if (first) onKey(e.code);
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; clearPad(); });

let padId = null;
function clearPad() { pad.up = pad.down = pad.left = pad.right = false; padId = null; showPad(); }
function padFrom(e) {
  const r = $pad.getBoundingClientRect();
  const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const dz = r.width * 0.1;
  pad.left = dx < -dz && Math.abs(dy) < Math.abs(dx) * 2.4;
  pad.right = dx > dz && Math.abs(dy) < Math.abs(dx) * 2.4;
  pad.up = dy < -dz && Math.abs(dx) < Math.abs(dy) * 2.4;
  pad.down = dy > dz && Math.abs(dx) < Math.abs(dy) * 2.4;
  showPad();
}
function showPad() { for (const b of $pad.children) b.classList.toggle('down', !!pad[b.dataset.dir]); }
$pad.addEventListener('pointerdown', (e) => { e.preventDefault(); Sound.init(); padId = e.pointerId; try { $pad.setPointerCapture(e.pointerId); } catch (_) { } padFrom(e); });
$pad.addEventListener('pointermove', (e) => { if (e.pointerId === padId) padFrom(e); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) $pad.addEventListener(ev, (e) => { if (e.pointerId === padId) clearPad(); });

// HUD buttons: rebuilt only when what they show changes.
function setButtons(el, list) {
  const sig = list.map(b => b.id + '|' + b.label + '|' + (b.cls || '')).join('#');
  if (el._sig === sig) return;
  el._sig = sig;
  el.innerHTML = list.map(b => `<button data-id="${b.id}" class="${b.cls || ''}">${b.label}</button>`).join('');
}
for (const el of [$top, $center, $actions]) {
  el.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    e.preventDefault(); Sound.init();
    b.classList.add('down');
    doAction(b.dataset.id);
  });
  const up = (e) => { const b = e.target.closest && e.target.closest('button'); if (b) b.classList.remove('down'); };
  el.addEventListener('pointerup', up); el.addEventListener('pointerleave', up, true); el.addEventListener('pointercancel', up);
}

// Canvas taps (choosing a cat, presents, coloring)
let painting = null;
cv.addEventListener('pointerdown', (e) => {
  e.preventDefault(); Sound.init();
  const [x, y] = toWorld(e);
  if (G.overlay && G.overlay.type === 'color') { colorDown(x, y, e.pointerId); return; }
  tap(x, y);
});
cv.addEventListener('pointermove', (e) => { if (painting && painting.id === e.pointerId) { const [x, y] = toWorld(e); colorMove(x, y); } });
for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, (e) => { if (painting && painting.id === e.pointerId) painting = null; });

function onKey(code) {
  if (code === 'Escape') {
    if (G.overlay && G.overlay.type !== 'presents') return doAction('close');
    if (G.scene === 'arcade') return doAction('exit');
    if (G.scene === 'select' && G.selectBack) return doAction('selBack');
  }
  if (G.scene === 'title' && (code === 'Enter' || code === 'Space')) return doAction('play');
  if (G.scene === 'select') {
    if (code === 'ArrowLeft' || code === 'KeyA') G.selectHi = (G.selectHi + 4) % 5;
    if (code === 'ArrowRight' || code === 'KeyD') G.selectHi = (G.selectHi + 1) % 5;
    if (code === 'Enter' || code === 'Space') chooseCat(CAT_NAMES[G.selectHi]);
    return;
  }
  if (G.scene === 'where') { if (code === 'KeyI' || code === 'ArrowLeft') doAction('inside'); if (code === 'KeyO' || code === 'ArrowRight') doAction('outside'); return; }
  if (G.overlay) {
    const o = G.overlay;
    if (o.type === 'presents' && (code === 'Enter' || code === 'Space')) { const b = o.boxes.find(b => !b.open); if (b) openBox(b); else if (o.doneT > 0.6) doAction('presentsDone'); }
    if (o.type === 'book') { if (code === 'ArrowRight' || code === 'Space' || code === 'Enter') doAction('next'); if (code === 'ArrowLeft') doAction('prev'); }
    if (o.type === 'tv' && (code === 'Space' || code === 'Enter')) doAction('channel');
    return;
  }
  if (G.scene === 'arcade') {
    if (code === 'Space') G.arcade.act('bop');
    if (code === 'ArrowUp' || code === 'KeyW') G.arcade.act('jump');
    if (code === 'Enter' && G.arcade.over) G.arcade.act('again');
    return;
  }
  if (G.scene === 'drive') { if (code === 'Space' || code === 'KeyH') doAction('honk'); if (code === 'Enter') doAction('skip'); return; }
  if (G.seq) return;
  if (G.scene === 'party' || G.scene === 'house') {
    if (code === 'KeyM') doAction('meow');
    const z = nearZone(G.scene === 'house' ? G.lola : me(), PLACE());
    if (code === 'Space') { if (z && (z.id === 'hit' || z.id === 'jump')) doAction(z.id); else if (G.scene === 'party' && G.place === 'outside' && nearPinata()) doAction('hit'); else if (z) doAction(z.id); }
    if (code === 'Enter' && z) doAction(z.id);
    if (G.scene === 'party') {
      if (code === 'KeyB') doAction('sing');
      if (code === 'KeyC') doAction('changeCat');
      if (code === 'KeyO' || code === 'KeyI') doAction('switchPlace');
    }
  }
}

// ---------------------------------------------------------------- actions
function doAction(id) {
  if (G.scene === 'arcade' && id !== 'exit') { if (G.arcade) G.arcade.act(id); return; }
  const c = G.scene === 'house' ? G.lola : me();
  switch (id) {
    case 'play': Sound.fx.cheer(); goHouse(); break;
    case 'meow': catMeow(c); for (const o of G.scene === 'party' ? G.cats : []) if (o !== c && dist(o.x, o.y, c.x, c.y) < 340) o.replyT = rand(0.4, 1.2); break;
    case 'door': case 'goParty': startDrive(); break;
    case 'book': Sound.fx.page(); G.overlay = { type: 'book', book: G.book, page: 0, t: 0 }; G.book = (G.book + 1) % BOOKS.length; break;
    case 'tv': Sound.fx.tv(); G.overlay = { type: 'tv', ch: 0, t: 0 }; break;
    case 'color': openColor(); break;
    case 'next': if (G.overlay?.type === 'book') { const o = G.overlay; if (o.page < BOOKS[o.book].pages.length - 1) { o.page++; Sound.fx.page(); } else doAction('close'); } break;
    case 'prev': if (G.overlay?.type === 'book' && G.overlay.page > 0) { G.overlay.page--; Sound.fx.page(); } break;
    case 'otherBook': Sound.fx.page(); G.overlay = { type: 'book', book: G.book, page: 0, t: 0 }; G.book = (G.book + 1) % BOOKS.length; break;
    case 'channel': Sound.fx.tv(); G.overlay.ch = (G.overlay.ch + 1) % 3; G.overlay.t = 0; break;
    case 'close': if (G.overlay && G.overlay.type !== 'presents') { G.overlay = null; Sound.fx.click(); } break;
    case 'newPic': Sound.fx.page(); G.overlay.pic = (G.overlay.pic + 1) % COLOR_PICS.length; clearPaint(); break;
    case 'clearPic': Sound.fx.whoosh(); clearPaint(); break;
    case 'honk': Sound.fx.honk(); if (G.drive) G.drive.honk = 0.6; break;
    case 'skip': if (G.drive) G.drive.t = 99; break;
    case 'inside': case 'outside': Sound.fx.pop(); enterPlace(id); break;
    case 'switchPlace': Sound.fx.pop(); enterPlace(G.place === 'inside' ? 'outside' : 'inside'); break;
    case 'changeCat': G.selectBack = 'party'; G.selectHi = CAT_NAMES.indexOf(G.me); G.scene = 'select'; Sound.stopMusic(); break;
    case 'selBack': G.scene = 'party'; syncMusic(); break;
    case 'home': Sound.stopMusic(); goHouse(true); break;
    case 'sing': startSing(); break;
    case 'music': G.musicOn = !G.musicOn; syncMusic(); break;
    case 'cupcake':
      Sound.fx.chomp(); setTimeout(Sound.fx.yum, 250); say(c, 'Yum!'); c.mouthT = 0.6;
      for (let i = 0; i < 8; i++) addPart({ type: 'crumb', x: c.x + rand(-15, 15), y: c.y - 50, vx: rand(-80, 80), vy: rand(-150, 0), g: 500, life: 0.8, size: rand(2, 4), col: pick(['#ffb3d1', '#7fd3ff', '#fff']) });
      break;
    case 'presents': if (!G.opened) openPresents(false); break;
    case 'presentsDone': finishPresents(); break;
    case 'hit': hitPinata(); break;
    case 'jump': if (inBounce(c) && c.jz <= 1) { c.jvz = 560; Sound.fx.boing(); if (Math.random() < 0.4) say(c, 'Wheee!', 1); } break;
    case 'exit': exitArcade(); break;
    default:
      if (id.startsWith('arcade-')) startArcade(id.slice(7));
      else if (G.scene === 'arcade' && G.arcade) G.arcade.act(id);
  }
}

// ---------------------------------------------------------------- scenes: flow
function goHouse(fromParty) {
  G.scene = 'house'; G.overlay = null; G.seq = null; G.camX = 0;
  const L = G.lola; L.x = fromParty ? 900 : 512; L.y = fromParty ? 310 : 600; L.dir = -1;
  if (fromParty) say(L, "I'm home!");
}
function startDrive() {
  G.overlay = null;
  G.scene = 'drive'; G.drive = { t: 0, dist: 0, honk: 0 };
  Sound.fx.engine(1.2);
}
function chooseCat(name) {
  Sound.meow(CATS[name].pitch);
  G.me = name;
  if (G.selectBack === 'party') { G.scene = 'party'; say(me(), "It's me, " + name + '!'); syncMusic(); }
  else G.scene = 'where';
  G.selectBack = null;
}
function enterPlace(place) {
  const first = !G.place;
  G.place = place; G.scene = 'party'; G.overlay = null;
  const P = PLACES[place];
  const others = G.cats.filter(c => c !== me());
  const p = me(); p.x = P.spawn.x; p.y = P.spawn.y; p.dir = 1; p.target = null; p.jz = 0; p.jvz = 0; p.z = 0;
  others.forEach((c, i) => { const s = freeSpot(P); c.x = s.x; c.y = s.y; c.target = null; c.wait = rand(0.2, 2); c.jz = 0; c.jvz = 0; });
  G.camX = clamp(p.x - W / 2, 0, P.w - W);
  if (first) G.opened = false;
  if (first || G.cake === 'none') G.cake = 'lit';
  say(p, place === 'outside' ? 'Party outside!' : 'Party inside!');
  syncMusic();
}
function syncMusic() {
  if (G.scene === 'party' && G.place === 'outside' && G.musicOn && !G.seq) Sound.startMusic();
  else Sound.stopMusic();
}
function startArcade(kind) {
  Sound.fx.sparkle(); Sound.stopMusic();
  G.arcade = kind === 'dino' ? new DinoMaze() : kind === 'ghost' ? new GhostHouse(G.me) : new CatBattle(G.me);
  G.arcadeKind = kind;
  G.scene = 'arcade';
}
function exitArcade() { G.scene = 'party'; G.arcade = null; parts = parts.filter(p => !p.screen); syncMusic(); }

// ---------------------------------------------------------------- Happy Birthday
function startSing() {
  if (G.seq || G.overlay || G.scene !== 'party') return;
  const P = PLACES[G.place], c = P.cake;
  G.cake = 'lit'; G.seq = { phase: 'gather', t: 0, line: -1, syl: -1 };
  Sound.stopMusic();
  const slots = [[c.x - 175, c.y + 40], [c.x + 175, c.y + 40], [c.x - 105, c.y + 140], [c.x + 105, c.y + 140]];
  let i = 0;
  for (const cat of G.cats) {
    cat.jz = 0; cat.jvz = 0; cat.target = null;
    if (cat.name === 'Lola') cat.auto = { x: c.x, y: c.y + 70 };
    else { const s = slots[i++]; cat.auto = { x: s[0], y: s[1] }; }
  }
  say(me(), "Let's sing!", 1.4);
}
function updateSeq(dt) {
  const S = G.seq, P = PLACES[G.place], c = P.cake;
  S.t += dt;
  const lola = G.cats.find(k => k.name === 'Lola');
  for (const cat of G.cats) cat.z = 0;
  if (S.phase === 'gather') {
    let all = true;
    for (const cat of G.cats) {
      const a = cat.auto, d = dist(cat.x, cat.y, a.x, a.y);
      if (d > 4) { all = false; const sp = Math.min(260 * dt, d); cat.x += (a.x - cat.x) / d * sp; cat.y += (a.y - cat.y) / d * sp; cat.moving = true; cat.walk += dt * 12; if (Math.abs(a.x - cat.x) > 2) cat.dir = a.x > cat.x ? 1 : -1; }
      else { cat.moving = false; cat.dir = cat.x < c.x - 10 ? 1 : cat.x > c.x + 10 ? -1 : cat.dir; }
    }
    if (all || S.t > 5) {
      for (const cat of G.cats) { cat.x = cat.auto.x; cat.y = cat.auto.y; cat.moving = false; cat.dir = cat.x < c.x - 10 ? 1 : cat.x > c.x + 10 ? -1 : 1; }
      S.phase = 'sing'; S.t = 0;
      S.song = Sound.singHappyBirthday();
    }
  } else if (S.phase === 'sing') {
    const song = S.song, c0 = Sound.clock();
    const el = song.audioStart !== null && c0 !== null ? c0 - song.audioStart : S.t;
    S.line = -1;
    for (const ev of song.events) if (el >= ev.t) { S.line = ev.li; S.syl = ev.si; }
    if (el >= song.total) { S.phase = 'blow'; S.t = 0; S.line = -1; }
    if (S.line >= 0) {
      for (const cat of G.cats) cat.mouthT = 0.15;
      if (Math.random() < dt * 14) addPart({ type: 'heart', x: G.camX + rand(20, W - 20), y: rand(300, 760), vy: rand(-90, -50), life: rand(2.5, 4), size: rand(16, 30), col: pick([RED, '#ff8fc7', '#ff4fa3', '#ffc2e2']) });
      if (Math.random() < dt * 7) addPart({ type: 'heart', x: lola.x, y: lola.y, orbit: { c: lola, a: rand(0, 6.28), r: rand(55, 95) }, life: 2.2, size: rand(14, 22), col: pick([RED, '#ff4fa3']) });
    }
  } else if (S.phase === 'blow') {
    lola.mouthT = S.t < 0.7 ? 0.2 : 0;
    if (S.t > 0.25 && !S.puffed) { S.puffed = true; Sound.fx.puff(); for (let i = 0; i < 8; i++) addPart({ type: 'puff', x: lola.x + rand(-6, 6), y: lola.y - 60, vx: rand(-30, 30), vy: rand(-140, -80), life: 0.6, size: 6 }); }
    if (S.t > 0.6 && G.cake === 'lit') {
      G.cake = 'out';
      for (let i = 0; i < 5; i++) addPart({ type: 'smoke', x: c.x - 28 + i * 14, y: c.y - 14 - 116, vy: -40, vx: rand(-10, 10), life: 1.4, size: 5 });
    }
    if (S.t > 1.1 && !S.yay) {
      S.yay = true; Sound.fx.cheer(); Game.confetti(c.x, c.y - 160, 70, false);
      for (const cat of G.cats) say(cat, cat.name === 'Lola' ? 'Thank you!' : 'Yay!', 1.4);
    }
    if (S.t > 2.6) { S.phase = 'cut'; S.t = 0; G.cake = 'sliced'; Sound.fx.whoosh(); }
  } else if (S.phase === 'cut') {
    if (S.t > 1.0) { S.phase = 'eat'; S.t = 0; G.cake = 'none'; for (const cat of G.cats) { cat.slice = 1; } Sound.fx.pop(); }
  } else if (S.phase === 'eat') {
    S.chomp = (S.chomp || 0) - dt;
    if (S.chomp <= 0) { S.chomp = 0.5; Sound.fx.chomp(); }
    for (const cat of G.cats) {
      cat.slice = Math.max(0, 1 - S.t / 3.2);
      cat.mouthT = Math.sin(S.t * 10) > 0 ? 0.1 : 0;
      if (Math.random() < dt * 4) addPart({ type: 'crumb', x: cat.x + rand(-12, 12), y: cat.y - 50, vx: rand(-60, 60), vy: rand(-100, 0), g: 500, life: 0.7, size: rand(2, 3.5), col: '#ffb3d1' });
    }
    if (S.t > 1.2 && !S.yum) { S.yum = true; for (const cat of G.cats) say(cat, pick(['Yum!', 'Nom nom!', 'Yummy!']), 1.3); }
    if (S.t > 3.6) { for (const cat of G.cats) cat.slice = 0; S.phase = 'presents'; S.t = 0; openPresents(true); }
  }
}

// ---------------------------------------------------------------- presents
const TOYS = [['ball', 'A ball!'], ['doll', 'A doll!'], ['teddy', 'A teddy bear!'], ['house', 'A toy house!']];
function openPresents(fromSeq) {
  G.overlay = {
    type: 'presents', fromSeq, t: 0, doneT: 0,
    boxes: TOYS.map(([kind, name], i) => ({ kind, name, x: 212 + i * 200, y: 500, col: ['#3fa9ff', '#ff4fa3', '#2ecc71', '#a463f2'][i], rib: ['#ffd23f', '#fff', '#ff5e5e', '#7fd3ff'][i], open: 0 })),
  };
  Sound.fx.sparkle();
}
function openBox(b) {
  if (b.open) return;
  b.open = 0.001; Sound.fx.pop(); setTimeout(Sound.fx.sparkle, 180);
  Game.confetti(b.x, b.y - 100, 25);
}
function finishPresents() {
  const o = G.overlay; if (!o) return;
  G.overlay = null; G.opened = true;
  parts = parts.filter(p => !p.screen);
  const P = PLACES[G.place], items = G.items[G.place];
  for (let i = items.length - 1; i >= 0; i--) if (items[i].kind !== 'candy' && items[i].fromPresent) items.splice(i, 1);
  TOYS.forEach(([kind], i) => items.push({ kind, x: P.presents.x - 120 + i * 80, y: P.presents.y + 70 + (i % 2) * 20, z: 60, vz: 200, vx: rand(-40, 40), vy: 0, fromPresent: true, age: 0 }));
  const lola = G.cats.find(k => k.name === 'Lola');
  say(lola, 'I love my presents!', 2);
  if (G.seq) { G.seq = null; for (const c of G.cats) c.auto = null; }
  syncMusic();
}

// ---------------------------------------------------------------- piñata
function nearPinata() { const p = me(); return G.place === 'outside' && dist(p.x, p.y, PLACES.outside.pinata.x, PLACES.outside.pinZoneY) < 140; }
function hitPinata() {
  const p = me(), pin = G.pin, P = PLACES.outside;
  p.swingT = 0.3; Sound.fx.whoosh();
  if (!nearPinata() || pin.broken || pin.drop > 0) return;
  {
    pin.hits++; pin.av += (p.x < P.pinata.x ? 1 : -1) * 2.4;
    Sound.fx.thwack();
    for (let i = 0; i < 6; i++) addPart({ type: 'conf', x: P.pinata.x + rand(-30, 30), y: P.pinata.y + 95, vx: rand(-200, 200), vy: rand(-300, -50), g: 700, life: 1.2, size: 8, col: pick(PARTY), vr: 8 });
    addPart({ type: 'text', str: 'Whack!', x: P.pinata.x + rand(-30, 30), y: P.pinata.y + 40, vy: -60, life: 0.7, size: 26, col: '#ffd23f' });
    if (pin.hits >= pin.need) breakPinata();
  }
}
function breakPinata() {
  const pin = G.pin, P = PLACES.outside, items = G.items.outside;
  pin.broken = true; pin.t = 0;
  Sound.fx.crash();
  Game.confetti(P.pinata.x, P.pinata.y + 95, 70, false);
  for (let i = 0; i < 16; i++) items.push({ kind: 'candy', ck: i % 3 === 0 ? 1 : 0, col: pick(PARTY), x: P.pinata.x + rand(-40, 40), y: rand(570, 720), z: 120, vz: rand(100, 350), vx: rand(-220, 220), vy: rand(-60, 60), age: 0 });
  for (const kind of ['ball', 'teddy', 'doll']) items.push({ kind, small: true, x: P.pinata.x + rand(-40, 40), y: rand(580, 710), z: 120, vz: rand(150, 300), vx: rand(-160, 160), vy: rand(-40, 40), age: 0 });
  // keep the yard tidy
  while (items.length > 60) items.shift();
  for (const c of G.cats) say(c, c === me() ? 'I did it!' : pick(['Candy!', 'Yay!', 'Toys!']), 1.6);
}
function updatePinata(dt) {
  const pin = G.pin;
  pin.av += -pin.ang * 28 * dt; pin.av *= Math.pow(0.4, dt); pin.ang += pin.av * dt;
  pin.ang = clamp(pin.ang, -0.9, 0.9);
  if (pin.broken) { pin.t += dt; if (pin.t > 6) { pin.broken = false; pin.hits = 0; pin.drop = 1; pin.ang = 0; pin.av = 0; Sound.fx.sparkle(); } }
  if (pin.drop > 0) pin.drop = Math.max(0, pin.drop - dt * 1.2);
}

// ---------------------------------------------------------------- items (candy and toys on the ground)
function updateItems(dt) {
  if (!G.place) return;
  const P = PLACES[G.place], items = G.items[G.place];
  const p = me();
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    it.age = (it.age || 0) + dt;
    it.vz = (it.vz || 0) - 1100 * dt; it.z = (it.z || 0) + it.vz * dt;
    if (it.z < 0) { it.z = 0; it.vz = Math.abs(it.vz) > 120 ? -it.vz * 0.4 : 0; }
    const f = Math.pow(it.z > 0 ? 0.6 : 0.08, dt);
    it.vx *= f; it.vy *= f;
    let nx = it.x + it.vx * dt, ny = it.y + it.vy * dt;
    if (blocked(P, nx, it.y)) it.vx *= -0.6; else it.x = nx;
    if (blocked(P, it.x, ny)) it.vy *= -0.6; else it.y = ny;
    for (const c of G.cats) {
      const d = dist(c.x, c.y, it.x, it.y);
      if (d < 30 && it.z < 20) {
        if (it.kind === 'candy' && c === p && it.age > 0.6) {
          items.splice(i, 1); G.candy++; Sound.fx.yum();
          addPart({ type: 'text', str: '+1 candy', x: it.x, y: it.y - 40, vy: -70, life: 0.9, size: 22, col: '#ffd23f' });
          break;
        }
        if (it.kind !== 'candy' && c.moving) {
          const push = it.kind === 'ball' ? 420 : 160;
          const dx = (it.x - c.x) / (d || 1), dy = (it.y - c.y) / (d || 1);
          it.vx = dx * push; it.vy = dy * push * 0.7;
          if (it.kind === 'ball' && it.z === 0) { it.vz = 220; Sound.fx.boing(); }
        }
      }
    }
  }
}
function drawItem(it) {
  const s = it.small ? 0.75 : 1;
  ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(it.x, it.y, 16 * s, 5, 0, 0, 7); ctx.fill();
  if (it.kind === 'candy') drawCandy(ctx, it.x, it.y - it.z, it.col, it.ck);
  else drawToy(ctx, it.kind, it.x, it.y - it.z, s);
}

// ---------------------------------------------------------------- update
function updateCatCommon(c, dt) {
  c.bubbleT -= dt; if (c.bubbleT <= 0) c.bubble = null;
  c.mouthT = Math.max(0, c.mouthT - dt);
  c.swingT = Math.max(0, c.swingT - dt);
  // bounce house
  if (c.jz > 0 || c.jvz > 0) { c.jvz -= 1500 * dt; c.jz += c.jvz * dt; if (c.jz <= 0) { c.jz = 0; c.jvz = 0; } }
  if (inBounce(c)) { c.bph += dt * 7; c.z = Math.abs(Math.sin(c.bph)) * 20 + c.jz; }
  else c.z = c.jz;
  if (c.replyT > 0) { c.replyT -= dt; if (c.replyT <= 0) catMeow(c, 0.22); }
}
function updateNPC(c, dt, P) {
  if (c.target) {
    const d = dist(c.x, c.y, c.target.x, c.target.y);
    const moved = moveCat(c, c.target.x - c.x, c.target.y - c.y, dt, 120, P);
    c.stuck = moved ? 0 : c.stuck + dt;
    if (d < 8 || c.stuck > 0.6) { c.target = null; c.moving = false; c.wait = rand(1, 4); }
  } else {
    c.moving = false; c.wait -= dt;
    if (c.wait <= 0) c.target = freeSpot(P);
    else if (inBounce(c) && Math.random() < dt * 0.3) { c.jvz = 480; }
  }
  c.meowT -= dt;
  if (c.meowT <= 0) {
    c.meowT = rand(9, 18);
    const onScreen = c.x > G.camX && c.x < G.camX + W;
    if (onScreen) catMeow(c, 0.16);
  }
}
function update(dt) {
  G.t += dt;
  updateParts(dt);
  const inp = input();
  if (G.scene === 'house') {
    const L = G.lola; updateCatCommon(L, dt);
    if (!G.overlay) moveCat(L, (inp.right ? 1 : 0) - (inp.left ? 1 : 0), (inp.down ? 1 : 0) - (inp.up ? 1 : 0), dt, 230, PLACES.house);
    else { L.moving = false; G.overlay.t += dt; }
  } else if (G.scene === 'drive') {
    const D = G.drive; D.t += dt; D.honk = Math.max(0, D.honk - dt);
    const v = D.t < 7 ? 420 : Math.max(0, 420 * (1 - (D.t - 7) / 2));
    D.dist += v * dt;
    if (D.t > 9.8) { G.drive = null; G.selectBack = null; G.selectHi = 0; G.scene = 'select'; Sound.fx.cheer(); }
  } else if (G.scene === 'party') {
    const P = PLACES[G.place];
    for (const c of G.cats) updateCatCommon(c, dt);
    if (G.overlay) { G.overlay.t += dt; updatePresents(dt); for (const c of G.cats) c.moving = false; }
    else if (G.seq) updateSeq(dt);
    else {
      const p = me();
      moveCat(p, (inp.right ? 1 : 0) - (inp.left ? 1 : 0), (inp.down ? 1 : 0) - (inp.up ? 1 : 0), dt, 230, P);
      for (const c of G.cats) if (c !== p) updateNPC(c, dt, P);
    }
    updateItems(dt);
    if (G.place === 'outside') {
      updatePinata(dt);
      if (Sound.musicPlaying && Math.random() < dt * 3) { const sx = pick([1070, 1200]); addPart({ type: 'note', x: sx + rand(-20, 20), y: 240, vy: -60, vx: rand(-20, 20), life: 1.6, col: pick(PARTY) }); }
    }
    // camera
    const focus = G.seq ? P.cake : me();
    const tx = clamp(focus.x - W / 2, 0, P.w - W);
    G.camX += (tx - G.camX) * Math.min(1, dt * 6);
  } else if (G.scene === 'arcade') {
    G.arcade.update(dt, inp);
  }
}
function updatePresents(dt) {
  const o = G.overlay; if (!o || o.type !== 'presents') return;
  for (const b of o.boxes) if (b.open) b.open = Math.min(1, b.open + dt * 2.5);
  if (o.boxes.every(b => b.open >= 1)) {
    if (!o.doneT) { Sound.fx.cheer(); say(G.cats.find(k => k.name === 'Lola'), 'Thank you!', 2); }
    o.doneT += dt;
  }
}

// ---------------------------------------------------------------- taps on the canvas
function tap(x, y) {
  if (G.scene === 'select') {
    for (let i = 0; i < 5; i++) { const cx = 132 + i * 190; if (Math.abs(x - cx) < 85 && y > 340 && y < 640) { G.selectHi = i; chooseCat(CAT_NAMES[i]); return; } }
  }
  if (G.overlay && G.overlay.type === 'presents') {
    for (const b of G.overlay.boxes) if (Math.abs(x - b.x) < 80 && y > b.y - 160 && y < b.y + 20) { openBox(b); return; }
  }
  if (G.overlay && G.overlay.type === 'book') { if (x > 512) doAction('next'); else doAction('prev'); }
  if (G.scene === 'drive' && G.drive) { doAction('honk'); }
}

// ---------------------------------------------------------------- HUD
function hud() {
  const top = [], acts = [], center = [];
  let padOn = false;
  const kb = (k) => `<span class=k>${k}</span>`;
  if (G.scene === 'title') center.push({ id: 'play', label: 'Play!', cls: 'big' });
  else if (G.scene === 'house') {
    if (G.overlay) {
      const o = G.overlay;
      if (o.type === 'book') center.push({ id: 'prev', label: '◀ Back', cls: 'sm' }, { id: 'next', label: 'Next ▶' }, { id: 'otherBook', label: 'Other book', cls: 'sm' }, { id: 'close', label: 'Close', cls: 'sm' });
      if (o.type === 'tv') center.push({ id: 'channel', label: 'Change channel' }, { id: 'close', label: 'Turn off', cls: 'sm' });
      if (o.type === 'color') center.push({ id: 'newPic', label: 'New picture' }, { id: 'clearPic', label: 'Clear', cls: 'sm' }, { id: 'close', label: 'Done', cls: 'sm' });
    } else {
      top.push({ id: 'goParty', label: 'Go to the party! 🚗', cls: 'sing' });
      padOn = true;
      acts.push({ id: 'meow', label: 'Meow! ' + kb('M'), cls: 'meow' });
      const z = nearZone(G.lola, PLACES.house);
      if (z) acts.push({ id: z.id, label: z.label + ' ' + kb('Enter'), cls: z.cls });
    }
  } else if (G.scene === 'drive') {
    top.push({ id: 'honk', label: 'Honk! 📯 <span class=k>Space</span>', cls: 'sing' }, { id: 'skip', label: 'Skip ⏩' });
  } else if (G.scene === 'select') {
    if (G.selectBack) center.push({ id: 'selBack', label: 'Back', cls: 'sm' });
  } else if (G.scene === 'where') {
    center.push({ id: 'inside', label: 'Inside 🎂', cls: 'big inside' }, { id: 'outside', label: 'Outside 🌳', cls: 'big outside' });
  } else if (G.scene === 'party') {
    if (G.overlay) {
      const o = G.overlay;
      if (o.type === 'presents' && o.doneT > 0.6) center.push({ id: 'presentsDone', label: 'Back to the party!', cls: 'big' });
    } else if (!G.seq) {
      top.push({ id: 'home', label: '🏠 Home', cls: 'home' }, { id: 'changeCat', label: '🐱 Change cat ' + kb('C'), cls: 'cat' },
        { id: 'switchPlace', label: G.place === 'inside' ? '🌳 Go outside' : '🎂 Go inside', cls: 'place' },
        { id: 'sing', label: '🎂 Sing Happy Birthday ' + kb('B'), cls: 'sing' });
      if (G.place === 'outside') top.push({ id: 'music', label: G.musicOn ? '🎵 Music on' : '🔇 Music off' });
      padOn = true;
      acts.push({ id: 'meow', label: 'Meow! ' + kb('M'), cls: 'meow' });
      const z = nearZone(me(), PLACES[G.place]);
      if (z) acts.push({ id: z.id, label: z.label + (z.id.startsWith('arcade') || z.id === 'cupcake' || z.id === 'presents' ? ' ' + kb('Enter') : ''), cls: z.cls });
    }
  } else if (G.scene === 'arcade') {
    top.push({ id: 'exit', label: '⬅ Back to the party ' + kb('Esc'), cls: 'exit' });
    padOn = true;
    for (const a of G.arcade.actions()) acts.push(a);
  }
  setButtons($top, top); setButtons($actions, acts); setButtons($center, center);
  $pad.classList.toggle('hidden', !padOn);
  if (!padOn && padId !== null) clearPad();
}

// ---------------------------------------------------------------- drawing: shared
function catOpts(c, extra = {}) {
  return Object.assign({ t: G.t, walk: c.walk, moving: c.moving, dir: c.dir, z: c.z, seed: c.seed, mouth: c.mouthT > 0 ? 0.6 + 0.4 * Math.sin(G.t * 20) : 0 }, extra);
}
function drawWorldCats(list, hats) {
  // returns drawable entries for depth sorting
  return list.map(c => ({
    y: c.y, d: () => {
      let tool = null, swing = 0;
      if (c === me() && G.scene === 'party' && G.place === 'outside' && !G.seq && dist(c.x, c.y, PLACES.outside.pinata.x, PLACES.outside.pinZoneY) < 230) { tool = 'stick'; swing = c.swingT > 0 ? 1 - c.swingT / 0.3 : 0; }
      drawCat(ctx, c.name, c.x, c.y, catOpts(c, { hat: hats, tool, swing }));
      if (c.slice > 0 || (G.seq && G.seq.phase === 'eat')) drawSlice(ctx, c.x + c.dir * 4, c.y + 8, c.slice);
    },
  }));
}
function drawBubblesAndMarker(list, marker) {
  for (const c of list) {
    const top = c.y - c.z - (G.scene === 'party' ? 150 : 115);
    if (c === marker && !G.seq) {
      const b = Math.sin(G.t * 5) * 4;
      poly(ctx, [c.x - 10, top - 6 + b, c.x + 10, top - 6 + b, c.x, top + 8 + b], '#ffd23f', 3);
    }
    if (c.bubble) bubble(ctx, c.bubble, c.x, top - 10, 22);
  }
}

// ---------------------------------------------------------------- drawing: title
function drawTitle() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffc2e2'); g.addColorStop(1, '#ff8fc7');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { ctx.fillStyle = PARTY[i % PARTY.length]; ctx.save(); ctx.translate((i * 137) % W, (i * 89 + G.t * 30 * (1 + i % 3)) % H); ctx.rotate(i + G.t); ctx.fillRect(-5, -2.5, 10, 5); ctx.restore(); }
  drawBalloonBunch(ctx, 110, 330, G.t, ['#ff4fa3', '#ffd23f', '#3fa9ff']);
  drawBalloonBunch(ctx, 914, 330, G.t + 2, ['#2ecc71', '#a463f2', '#ff5e5e']);
  text(ctx, 'Meow Meow Cat', W / 2, 150, 96, '#fff');
  text(ctx, "Lola's birthday party", W / 2, 240, 40, '#ffd23f');
  CAT_NAMES.forEach((n, i) => drawCat(ctx, n, 232 + i * 140, 520 + Math.sin(G.t * 3 + i) * 6, { t: G.t, hat: true, scale: 1.25, seed: i * 2, dir: i < 2 ? 1 : -1 }));
  text(ctx, 'Game design by Amelia · built with Dad', W / 2, 720, 22, '#fff');
}

// ---------------------------------------------------------------- drawing: Lola's house
function drawHouse() {
  ctx.fillStyle = '#ffe3f1'; ctx.fillRect(0, 0, W, 240);
  for (let x = 0; x < W; x += 48) { ctx.fillStyle = (x / 48) % 2 ? '#ffd0e8' : '#ffe3f1'; ctx.fillRect(x, 0, 48, 240); }
  box(ctx, -10, 226, W + 20, 18, 0, '#fff', 4);
  ctx.fillStyle = '#e0a66b'; ctx.fillRect(0, 244, W, H);
  for (let y = 244; y < H; y += 44) { line(ctx, 0, y, W, y, '#c98b4f', 3); for (let x = ((y / 44) % 2) * 90; x < W; x += 180) line(ctx, x, y, x, y + 44, '#c98b4f', 3); }
  drawWindow(ctx, 320, 120, 120, 100, G.t); drawWindow(ctx, 700, 120, 120, 100, G.t);
  heart(ctx, 512, 40, 30, RED, 3);
  ell(ctx, 512, 610, 300, 90, '#a8e6ff', 5); ell(ctx, 512, 610, 240, 66, null, 3);
  const L = G.lola;
  const props = [
    { y: 240, d: () => drawBookshelf(ctx, 150, 240) },
    { y: 245, d: () => drawTV(ctx, 512, 245, G.t, G.overlay && G.overlay.type === 'tv') },
    { y: 240, d: () => drawDoor(ctx, 900, 240, '#ff8fc7') },
    { y: 478, d: () => drawCouch(ctx, 512, 478) },
    { y: 478, d: () => drawColorTable(ctx, 840, 478) },
    { y: L.y, d: () => drawCat(ctx, 'Lola', L.x, L.y, catOpts(L)) },
  ];
  props.sort((a, b) => a.y - b.y).forEach(p => p.d());
  text(ctx, "Lola's house", 160, 30, 26, '#fff');
  box(ctx, 860, 74, 80, 30, 8, '#fff', 3); text(ctx, 'PARTY →', 900, 89, 16, OUT, null);
  drawBubblesAndMarker([L], null);
}

// ---------------------------------------------------------------- drawing: the drive
function drawDrive() {
  const D = G.drive, d = D.dist;
  const g = ctx.createLinearGradient(0, 0, 0, 500); g.addColorStop(0, '#7fd3ff'); g.addColorStop(1, '#d6f3ff');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  circ(ctx, 880, 110, 50, '#ffd23f', 4);
  for (let i = 0; i < 5; i++) drawCloud(ctx, ((i * 300 - d * 0.1) % 1500 + 1500) % 1500 - 200, 90 + (i % 2) * 60, 0.9);
  for (let i = 0; i < 8; i++) { const x = ((i * 260 - d * 0.25) % 2080 + 2080) % 2080 - 300; ell(ctx, x, 470, 220, 120, '#8fe3a0', 4); }
  ctx.fillStyle = '#5fd17a'; ctx.fillRect(0, 460, W, 80);
  const px = 760 + (3360 - d);
  for (let i = 0; i < 10; i++) {
    const x = ((i * 240 - d * 0.6) % 2400 + 2400) % 2400 - 200;
    if (Math.abs(x - px) < 260) continue;
    if (i % 3 === 0) drawTree(ctx, x - 60, 500, G.t);
    else drawHouseFront(ctx, x, 500, PARTY[(i * 3) % PARTY.length], ['#ff5e5e', '#a463f2', '#3fa9ff'][i % 3]);
  }
  // party place arrives at the end
  if (px < 1400) {
    drawHouseFront(ctx, px, 500, '#ffc2e2', '#ff4fa3');
    box(ctx, px - 90, 300, 180, 40, 10, '#ffd23f', 4); text(ctx, 'PARTY!', px, 320, 26, OUT, null);
    drawBalloonBunch(ctx, px - 100, 500, G.t, ['#ff4fa3', '#3fa9ff', '#ffd23f']);
    drawBalloonBunch(ctx, px + 100, 500, G.t + 1, ['#2ecc71', '#a463f2', '#ff5e5e']);
  }
  ctx.fillStyle = '#555'; ctx.fillRect(0, 540, W, 160);
  ctx.fillStyle = '#5fd17a'; ctx.fillRect(0, 700, W, 68);
  for (let i = 0; i < 12; i++) { const x = ((i * 120 - d) % 1440 + 1440) % 1440 - 120; box(ctx, x, 612, 60, 10, 4, '#fff', 0); }
  const carX = D.t < 1.5 ? -200 + 580 * (1 - Math.pow(1 - D.t / 1.5, 3)) : 380;
  drawCar(ctx, carX, 660, D.t < 9 ? G.t : 0, 'Lola');
  if (D.honk > 0) text(ctx, 'Beep beep!', carX + 150, 520, 34, '#ffd23f');
  text(ctx, D.t < 8.6 ? 'Driving to the party!' : "We're here!", W / 2, 120, 50, '#fff');
}

// ---------------------------------------------------------------- drawing: choose a cat / inside or outside
function drawSelect() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffe3f1'); g.addColorStop(1, '#ffc2e2');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 9; i++) drawBalloon(ctx, 60 + i * 113, 200, PARTY[i % PARTY.length], G.t + i, 80 + (i % 2) * 30);
  text(ctx, G.selectBack ? 'Who do you want to be now?' : "Lola's here! Who do you want to be?", W / 2, 260, 42, '#fff');
  CAT_NAMES.forEach((n, i) => {
    const x = 132 + i * 190, hi = i === G.selectHi;
    if (hi) box(ctx, x - 85, 360, 170, 280, 26, 'rgba(255,255,255,.75)', 4);
    drawCat(ctx, n, x, 560 + (hi ? Math.sin(G.t * 6) * 4 : 0), { t: G.t, scale: 1.5, hat: true, seed: i * 2, dir: 1 });
    text(ctx, n, x, 600, 30, hi ? '#ffd23f' : '#fff');
    text(ctx, CATS[n].about, x, 630, 15, OUT, null);
  });
  text(ctx, 'Tap a cat', W / 2, 700, 24, '#fff');
}
function drawWhere() {
  ctx.fillStyle = '#ffc2e2'; ctx.fillRect(0, 0, W / 2, H);
  ctx.fillStyle = '#9fe3ff'; ctx.fillRect(W / 2, 0, W / 2, 380); ctx.fillStyle = '#5fd17a'; ctx.fillRect(W / 2, 380, W / 2, H);
  line(ctx, W / 2, 0, W / 2, H, OUT, 5);
  text(ctx, 'Where do you want to party?', W / 2, 90, 44, '#fff');
  drawTable(ctx, 256, 420, 200); drawCake(ctx, 256, 410, 'lit', G.t);
  drawBalloonBunch(ctx, 90, 420, G.t, ['#ff4fa3', '#ffd23f']);
  drawCabinet(ctx, 420, 430, 'dino', G.t);
  drawTree(ctx, 600, 470, G.t);
  drawPinata(ctx, 760, 260, Math.sin(G.t * 2) * 0.2, 0, 10);
  drawBounceBack(ctx, { x: 820, y: 400, w: 170, h: 70 }, G.t);
  drawBounceFront(ctx, { x: 820, y: 400, w: 170, h: 70 }, G.t);
  drawCat(ctx, G.me, 512, 600, { t: G.t, hat: true, scale: 1.4 });
}

// ---------------------------------------------------------------- drawing: the party
function drawInsideBG() {
  ctx.fillStyle = '#c9b6ff'; ctx.fillRect(0, 0, W, 230);
  for (let x = 0; x < W; x += 60) { ctx.fillStyle = (x / 60) % 2 ? '#b9a2ff' : '#c9b6ff'; ctx.fillRect(x, 0, 60, 230); }
  box(ctx, -10, 214, W + 20, 18, 0, '#fff', 4);
  for (let y = 232; y < H; y += 64) for (let x = 0; x < W; x += 64) { ctx.fillStyle = ((x + y) / 64) % 2 < 1 ? '#fff4c2' : '#ffe08a'; ctx.fillRect(x, y, 64, 64); }
  // streamers
  for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo(i * 128, 8); ctx.quadraticCurveTo(i * 128 + 64, 60, i * 128 + 128, 8); ctx.strokeStyle = PARTY[i % PARTY.length]; ctx.lineWidth = 8; ctx.stroke(); }
  // banner
  const letters = 'HAPPY BIRTHDAY LOLA!';
  for (let i = 0; i < letters.length; i++) {
    const x = 210 + i * 23, y = 112 + Math.sin(i / letters.length * Math.PI) * 22;
    if (letters[i] === ' ') continue;
    poly(ctx, [x - 11, y - 14, x + 11, y - 14, x, y + 18], PARTY[i % PARTY.length], 2.5);
    text(ctx, letters[i], x, y - 4, 15, '#fff', OUT);
  }
  drawWindow(ctx, 90, 130, 110, 100, G.t);
  box(ctx, 770, 30, 180, 44, 14, '#16203a', 4);
  text(ctx, 'ARCADE', 860, 52, 28, Math.sin(G.t * 6) > 0 ? '#ffd23f' : '#ff8fc7', null);
}
function drawOutsideBG() {
  const P = PLACES.outside;
  const g = ctx.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, '#7fd3ff'); g.addColorStop(1, '#d6f3ff');
  ctx.fillStyle = g; ctx.fillRect(0, 0, P.w, 320);
  circ(ctx, 1500, 80, 46, '#ffd23f', 4);
  for (let i = 0; i < 6; i++) drawCloud(ctx, (i * 330 + G.t * 8) % (P.w + 200) - 100, 60 + (i % 2) * 50, 0.8);
  // party house
  box(ctx, 690, 60, 320, 250, 6, '#ffc2e2', 5);
  poly(ctx, [670, 66, 1030, 66, 850, -30], '#ff4fa3', 5);
  box(ctx, 810, 210, 80, 100, 8, '#c98b4f', 4);
  box(ctx, 720, 110, 70, 60, 6, '#bfe9ff', 4); box(ctx, 910, 110, 70, 60, 6, '#bfe9ff', 4);
  box(ctx, 770, 30, 160, 40, 10, '#ffd23f', 4); text(ctx, 'PARTY!', 850, 50, 24, OUT, null);
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(690 + i * 53, 70); ctx.quadraticCurveTo(690 + i * 53 + 26, 100, 690 + i * 53 + 53, 70); ctx.strokeStyle = PARTY[i]; ctx.lineWidth = 7; ctx.stroke(); }
  // fence + grass
  ctx.fillStyle = '#5fd17a'; ctx.fillRect(0, 300, P.w, H);
  for (let x = 0; x < P.w; x += 40) if (x < 680 || x > 1020) { box(ctx, x + 4, 230, 26, 74, 6, '#fff', 3); }
  for (let x = 0; x < P.w; x += 40) if (x < 680 || x > 1020) line(ctx, x, 255, x + 40, 255, OUT, 3);
  // sidewalks
  ctx.fillStyle = '#d9d9d9'; ctx.fillRect(0, 312, P.w, 36); ctx.fillRect(810, 312, 80, H);
  ctx.strokeStyle = '#b0b0b0'; ctx.lineWidth = 3;
  for (let x = 0; x < P.w; x += 60) { ctx.beginPath(); ctx.moveTo(x, 312); ctx.lineTo(x, 348); ctx.stroke(); }
  for (let y = 348; y < H; y += 60) { ctx.beginPath(); ctx.moveTo(810, y); ctx.lineTo(890, y); ctx.stroke(); }
  line(ctx, 0, 312, P.w, 312, OUT, 3); line(ctx, 0, 348, 810, 348, OUT, 3); line(ctx, 890, 348, P.w, 348, OUT, 3);
  line(ctx, 810, 348, 810, H, OUT, 3); line(ctx, 890, 348, 890, H, OUT, 3);
  // flowers
  for (let i = 0; i < 40; i++) { const x = (i * 211) % P.w, y = 380 + (i * 97) % 380; if (x > 800 && x < 900) continue; for (let k = 0; k < 5; k++) circ(ctx, x + Math.cos(k * 1.26) * 6, y + Math.sin(k * 1.26) * 6, 4, PARTY[i % PARTY.length], 1.5); circ(ctx, x, y, 3, '#ffd23f', 1.5); }
  // arcade awning
  box(ctx, 410, 150, 300, 40, 10, '#16203a', 4);
  text(ctx, 'ARCADE', 560, 170, 26, Math.sin(G.t * 6) > 0 ? '#ffd23f' : '#ff8fc7', null);
  for (let i = 0; i < 6; i++) poly(ctx, [410 + i * 50, 190, 460 + i * 50, 190, 435 + i * 50, 214], i % 2 ? '#fff' : RED, 3);
}
function partyProps() {
  const P = PLACES[G.place], t = G.t, list = [];
  const c = P.cake;
  list.push({ y: c.y + 28, d: () => { drawTable(ctx, c.x, c.y, 240, '#fff', '#ff8fc7'); drawCake(ctx, c.x, c.y - 16, G.cake, t); } });
  const cu = P.cupcakes;
  list.push({ y: cu.y + 28, d: () => { drawTable(ctx, cu.x, cu.y, cu.w, '#fff7d6', '#7fd3ff'); for (let i = 0; i < 4; i++) drawCupcake(ctx, cu.x - cu.w / 2 + 30 + i * (cu.w - 60) / 3, cu.y - 12, PARTY[i]); } });
  if (!G.opened) list.push({ y: P.presents.y, d: () => drawPresentPile(ctx, P.presents.x, P.presents.y) });
  else list.push({ y: P.presents.y, d: () => { for (let i = 0; i < 3; i++) { box(ctx, P.presents.x - 60 + i * 44, P.presents.y - 30, 38, 30, 3, ['#3fa9ff', '#ff4fa3', '#2ecc71'][i], 3); } } });
  for (const [kind, x] of P.cabinets) list.push({ y: P.cabY, d: () => drawCabinet(ctx, x, P.cabY, kind, t) });
  if (P.pizza) list.push({ y: P.pizza.y, d: () => drawPizzaTable(ctx, P.pizza.x, P.pizza.y) });
  if (G.place === 'inside') {
    list.push({ y: 300, d: () => drawBalloonBunch(ctx, 60, 300, t, ['#ff4fa3', '#ffd23f', '#3fa9ff']) });
    list.push({ y: 470, d: () => drawBalloonBunch(ctx, 985, 470, t + 3, ['#2ecc71', '#a463f2', '#ff5e5e']) });
  } else {
    const tr = P.tree, pin = G.pin;
    list.push({ y: tr.y, d: () => drawTree(ctx, tr.x, tr.y, t) });
    list.push({
      y: 560, d: () => {
        if (pin.broken) { line(ctx, P.pinata.x, P.pinata.y, P.pinata.x, P.pinata.y + 70, OUT, 3); return; }
        drawPinata(ctx, P.pinata.x, P.pinata.y - pin.drop * 260, pin.ang, pin.hits, pin.need);
      },
    });
    const b = P.bounce;
    list.push({ y: b.y, d: () => drawBounceBack(ctx, b, t) });
    list.push({ y: b.y + b.h + 1, d: () => drawBounceFront(ctx, b, t) });
    list.push({ y: 330, d: () => drawSpeaker(ctx, 1070, 330, Sound.musicPlaying ? t : 0) });
    list.push({ y: 330, d: () => drawSpeaker(ctx, 1200, 330, Sound.musicPlaying ? t : 0) });
    list.push({ y: 700, d: () => drawBalloonBunch(ctx, 1640, 700, t, ['#ff4fa3', '#ffd23f', '#3fa9ff']) });
    list.push({ y: 420, d: () => drawBalloonBunch(ctx, 40, 420, t + 2, ['#2ecc71', '#a463f2']) });
  }
  for (const it of G.items[G.place]) list.push({ y: it.y, d: () => drawItem(it) });
  return list;
}
function drawParty() {
  const P = PLACES[G.place];
  ctx.save();
  ctx.translate(-Math.round(G.camX), 0);
  if (G.place === 'inside') drawInsideBG(); else drawOutsideBG();
  const list = partyProps().concat(drawWorldCats(G.cats, true));
  list.sort((a, b) => a.y - b.y).forEach(p => p.d());
  drawParts(false);
  drawBubblesAndMarker(G.cats, me());
  ctx.restore();
  // lyrics
  const S = G.seq;
  if (S && S.phase === 'sing' && S.line >= 0) drawLyrics(S.line, S.syl);
  if (G.place === 'outside' && G.candy > 0 && !G.overlay) { drawCandy(ctx, W - 130, 120, '#ff4fa3'); text(ctx, '× ' + G.candy, W - 80, 112, 26, '#fff'); }
}
function drawLyrics(li, si) {
  const syl = Sound.HB_LINES[li];
  ctx.font = `bold 40px ${FONT}`;
  const parts_ = syl.map((s, i) => s + (['Hap', 'birth', 'Lo'].includes(s) ? '-' : (i < syl.length - 1 ? ' ' : '')));
  const total = parts_.reduce((w, p) => w + ctx.measureText(p).width, 0);
  box(ctx, W / 2 - total / 2 - 30, 120, total + 60, 74, 24, 'rgba(255,255,255,.92)', 4);
  let x = W / 2 - total / 2;
  parts_.forEach((p, i) => {
    const w = ctx.measureText(p).width;
    text(ctx, p, x, 158 - (i === si ? 6 : 0), 40, i === si ? '#ff4fa3' : i < si ? '#a463f2' : '#999', null, 'left');
    x += w;
  });
  heart(ctx, W / 2 - total / 2 - 60, 157, 30, RED, 3); heart(ctx, W / 2 + total / 2 + 60, 157, 30, RED, 3);
}

// ---------------------------------------------------------------- overlays: presents
function drawPresentsOverlay() {
  const o = G.overlay;
  ctx.fillStyle = 'rgba(40,0,40,.55)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'Help Lola open her presents!', W / 2, 150, 46, '#ffd23f');
  text(ctx, 'Tap each present', W / 2, 205, 26, '#fff');
  for (const b of o.boxes) {
    const lid = b.open ? Math.min(1, b.open * 1.6) : 0;
    if (b.open) {
      const rise = Math.min(1, b.open * 1.3);
      for (let i = 0; i < 8; i++) { ctx.save(); ctx.globalAlpha = 0.4 * rise; star(ctx, b.x + Math.cos(i * 0.785 + G.t) * 70, b.y - 160 + Math.sin(i * 0.785 + G.t) * 50, 8, '#ffd23f', 0); ctx.restore(); }
      drawToy(ctx, b.kind, b.x, b.y - 60 - rise * 90, 1.6 + rise * 0.6);
    }
    drawPresent(ctx, b.x, b.y, 130, 100 * (b.open ? 0.9 : 1), b.col, b.rib, lid);
    if (b.open >= 1) text(ctx, b.name, b.x, b.y + 46, 26, '#fff');
    else if (!b.open) text(ctx, '?', b.x, b.y - 50, 40, '#fff');
  }
  const lola = G.cats.find(k => k.name === 'Lola');
  drawCat(ctx, 'Lola', 90, 740, { t: G.t, hat: true, scale: 1.3, mouth: o.doneT > 0 && o.doneT < 1.5 ? 0.7 : 0 });
  if (lola.bubble) bubble(ctx, lola.bubble, 120, 560, 24);
  drawParts(true);
}

// ---------------------------------------------------------------- overlays: books
const BOOKS = [
  {
    title: 'Five Little Cats', pages: [
      ['Five Little Cats', (x, y) => { CAT_NAMES.forEach((n, i) => drawCat(ctx, n, x - 120 + i * 60, y + 70, { t: G.t, scale: 0.6, hat: true, seed: i })); }],
      ['One little cat says meow.', (x, y) => drawCat(ctx, 'Lola', x, y + 90, { t: G.t, scale: 1.3, mouth: Math.sin(G.t * 3) > 0 ? 0.7 : 0 })],
      ['Two little cats say meow, meow.', (x, y) => { drawCat(ctx, 'Lola', x - 60, y + 80, { t: G.t, scale: 1 }); drawCat(ctx, 'George', x + 60, y + 80, { t: G.t, scale: 1, dir: -1 }); }],
      ['Three little cats find a ball.', (x, y) => { ['Lola', 'Sophia', 'Aiden'].forEach((n, i) => drawCat(ctx, n, x - 90 + i * 90, y + 70, { t: G.t, scale: 0.8, seed: i })); drawToy(ctx, 'ball', x, y + 120); }],
      ['Four little cats eat some cake.', (x, y) => { drawCake(ctx, x, y + 30, 'lit', G.t); ['George', 'Sophia', 'Aiden', 'Pearl'].forEach((n, i) => drawCat(ctx, n, x - 120 + i * 80, y + 130, { t: G.t, scale: 0.6, seed: i })); }],
      ['Five little cats have a party! The End.', (x, y) => { CAT_NAMES.forEach((n, i) => drawCat(ctx, n, x - 120 + i * 60, y + 90 + Math.sin(G.t * 6 + i) * 6, { t: G.t, scale: 0.6, hat: true, seed: i })); heart(ctx, x, y - 70, 40, RED); }],
    ],
  },
  {
    title: 'The Red Balloon', pages: [
      ['The Red Balloon', (x, y) => drawBalloon(ctx, x, y + 120, RED, G.t, 150)],
      ['Pip had a big red balloon.', (x, y) => { drawCat(ctx, 'Pearl', x - 40, y + 120, { t: G.t }); drawBalloon(ctx, x - 20, y + 80, RED, G.t, 120); }],
      ['Whoosh! The wind took it up, up, up!', (x, y) => { drawBalloon(ctx, x + 40, y - 20 - Math.sin(G.t) * 10, RED, G.t, 60); drawCloud(ctx, x - 60, y + 40, 0.7); drawCat(ctx, 'Pearl', x - 60, y + 140, { t: G.t, scale: 0.7, mouth: 0.8 }); }],
      ['It landed in a tall green tree.', (x, y) => { drawTree(ctx, x - 40, y + 150, G.t); drawBalloon(ctx, x + 60, y - 40, RED, G.t, 40); }],
      ['A kind bird brought it back. The End.', (x, y) => { drawCat(ctx, 'Pearl', x - 40, y + 130, { t: G.t, mouth: 0.4 }); drawBalloon(ctx, x - 20, y + 90, RED, G.t, 120); ell(ctx, x + 70, y - 60 + Math.sin(G.t * 3) * 6, 18, 12, '#7fd3ff', 3); poly(ctx, [x + 84, y - 62, x + 98, y - 58, x + 84, y - 54], '#ffd23f', 2); }],
    ],
  },
  {
    title: 'Goodnight, Moon Cat', pages: [
      ['Goodnight, Moon Cat', (x, y) => { circ(ctx, x, y + 20, 70, '#fff6a0', 4); ell(ctx, x - 22, y + 10, 8, 3, OUT, 0); ell(ctx, x + 22, y + 10, 8, 3, OUT, 0); }],
      ['The sky was dark and the stars came out.', (x, y) => { ctx.fillStyle = '#2b2b6b'; ctx.fillRect(x - 170, y - 130, 340, 300); for (let i = 0; i < 12; i++) star(ctx, x - 150 + (i * 53) % 300, y - 110 + (i * 37) % 250, 8 + Math.sin(G.t * 3 + i) * 2, '#ffd23f', 2); }],
      ['A little cat looked up and waved.', (x, y) => { ctx.fillStyle = '#2b2b6b'; ctx.fillRect(x - 170, y - 130, 340, 300); circ(ctx, x + 90, y - 70, 34, '#fff6a0', 3); drawCat(ctx, 'Aiden', x - 40, y + 150, { t: G.t, scale: 1.1 }); }],
      ['The moon smiled and said, "Sleep tight!"', (x, y) => { ctx.fillStyle = '#2b2b6b'; ctx.fillRect(x - 170, y - 130, 340, 300); circ(ctx, x, y + 10, 80, '#fff6a0', 4); ctx.beginPath(); ctx.arc(x, y + 20, 30, 0.3, 2.8); ctx.strokeStyle = OUT; ctx.lineWidth = 4; ctx.stroke(); ell(ctx, x - 26, y - 10, 8, 3, OUT, 0); ell(ctx, x + 26, y - 10, 8, 3, OUT, 0); }],
      ['Goodnight, little cat. The End.', (x, y) => { ctx.fillStyle = '#2b2b6b'; ctx.fillRect(x - 170, y - 130, 340, 300); drawCat(ctx, 'Aiden', x, y + 150, { t: 1.3 * 0 + 0.05, scale: 1.2 }); text(ctx, 'z z z', x + 80, y - 20 - Math.sin(G.t * 2) * 8, 30, '#fff'); }],
    ],
  },
];
function wrapText(str, x, y, maxW, size, col) {
  ctx.font = `bold ${size}px ${FONT}`;
  const words = str.split(' '), lines = [];
  let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  lines.push(cur);
  lines.forEach((l, i) => text(ctx, l, x, y + (i - (lines.length - 1) / 2) * size * 1.3, size, col, null));
}
function drawBookOverlay() {
  const o = G.overlay, b = BOOKS[o.book], [str, pic] = b.pages[o.page];
  ctx.fillStyle = 'rgba(60,30,10,.6)'; ctx.fillRect(0, 0, W, H);
  box(ctx, 92, 110, 840, 500, 26, '#a0683a', 5);
  box(ctx, 112, 126, 396, 466, 14, '#fffaf0', 4);
  box(ctx, 516, 126, 396, 466, 14, '#fffaf0', 4);
  line(ctx, 512, 130, 512, 590, OUT, 5);
  ctx.save(); rr(ctx, 116, 130, 388, 458, 12); ctx.clip(); pic(310, 330); ctx.restore();
  wrapText(str, 714, 340, 340, o.page === 0 ? 44 : 36, OUT);
  text(ctx, o.page === 0 ? 'Tap Next to read' : `${o.page} / ${b.pages.length - 1}`, 714, 560, 18, '#a0683a', null);
}

// ---------------------------------------------------------------- overlays: TV
function drawTVOverlay() {
  const o = G.overlay, t = o.t;
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, W, H);
  box(ctx, 140, 90, 744, 500, 30, '#333', 6);
  const sx = 170, sy = 116, sw = 684, sh = 420;
  ctx.save(); rr(ctx, sx, sy, sw, sh, 16); ctx.clip();
  if (o.ch === 0) { // Fish Friends
    const g = ctx.createLinearGradient(0, sy, 0, sy + sh); g.addColorStop(0, '#5fc8ff'); g.addColorStop(1, '#1d6fb8'); ctx.fillStyle = g; ctx.fillRect(sx, sy, sw, sh);
    for (let i = 0; i < 8; i++) { const bx = sx + (i * 97) % sw, by = sy + sh - ((t * 60 + i * 70) % sh); circ(ctx, bx, by, 6, 'rgba(255,255,255,.5)', 2); }
    for (let i = 0; i < 4; i++) {
      const dir = i % 2 ? -1 : 1, fx = sx + ((t * 90 * dir + i * 200) % (sw + 120) + sw + 120) % (sw + 120) - 60, fy = sy + 90 + i * 85 + Math.sin(t * 2 + i) * 15;
      ctx.save(); ctx.translate(fx, fy); ctx.scale(dir, 1);
      poly(ctx, [-30, 0, -55, -20, -55, 20], PARTY[i + 1], 3); ell(ctx, 0, 0, 38, 24, PARTY[i + 1], 3.5); circ(ctx, 18, -5, 6, '#fff', 2); circ(ctx, 20, -5, 3, OUT, 0);
      ctx.restore();
    }
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(sx + 60 + i * 120, sy + sh); ctx.quadraticCurveTo(sx + 60 + i * 120 + Math.sin(t * 2 + i) * 20, sy + sh - 60, sx + 60 + i * 120, sy + sh - 110); ctx.strokeStyle = '#2ecc71'; ctx.lineWidth = 10; ctx.stroke(); }
    text(ctx, 'Fish Friends', sx + sw / 2, sy + 40, 34, '#fff');
  } else if (o.ch === 1) { // Rainbow Hop
    ctx.fillStyle = '#bfe9ff'; ctx.fillRect(sx, sy, sw, sh);
    PARTY.slice(0, 6).forEach((c, i) => { ctx.beginPath(); ctx.arc(sx + sw / 2, sy + sh, 330 - i * 26, Math.PI, 0); ctx.strokeStyle = c; ctx.lineWidth = 26; ctx.stroke(); });
    ctx.fillStyle = '#5fd17a'; ctx.fillRect(sx, sy + sh - 60, sw, 60);
    for (let i = 0; i < 5; i++) { const hop = Math.abs(Math.sin(t * 4 + i)) * 120; circ(ctx, sx + 90 + i * 125, sy + sh - 85 - hop, 26, PARTY[i], 4); circ(ctx, sx + 82 + i * 125, sy + sh - 92 - hop, 4, OUT, 0); circ(ctx, sx + 98 + i * 125, sy + sh - 92 - hop, 4, OUT, 0); }
    text(ctx, 'Rainbow Hop', sx + sw / 2, sy + 40, 34, '#fff');
  } else { // Dance Party
    ctx.fillStyle = '#2b1b4b'; ctx.fillRect(sx, sy, sw, sh);
    for (let i = 0; i < 6; i++) { ctx.save(); ctx.globalAlpha = 0.3; poly(ctx, [sx + 60 + i * 120, sy, sx + 20 + i * 120 + Math.sin(t * 2 + i) * 60, sy + sh, sx + 120 + i * 120 + Math.sin(t * 2 + i) * 60, sy + sh], PARTY[i], 0); ctx.restore(); }
    CAT_NAMES.forEach((n, i) => drawCat(ctx, n, sx + 100 + i * 120, sy + sh - 30 - Math.abs(Math.sin(t * 5 + i)) * 30, { t, hat: true, dir: Math.sin(t * 2.5 + i) > 0 ? 1 : -1, mouth: Math.sin(t * 5) > 0 ? 0.6 : 0, seed: i }));
    text(ctx, 'Cat Dance Party', sx + sw / 2, sy + 40, 34, '#ffd23f');
  }
  if (t < 0.25) { for (let i = 0; i < 300; i++) { ctx.fillStyle = Math.random() > 0.5 ? '#fff' : '#555'; ctx.fillRect(sx + Math.random() * sw, sy + Math.random() * sh, 6, 4); } }
  ctx.restore();
  circ(ctx, 820, 563, 8, '#2ecc71', 2);
  text(ctx, `Channel ${o.ch + 1}`, 512, 563, 20, '#fff', null);
}

// ---------------------------------------------------------------- overlays: coloring
const paint = document.createElement('canvas'); paint.width = W; paint.height = H;
const pctx = paint.getContext('2d');
const PAPER = { x: 210, y: 110, w: 680, h: 500 };
const PALETTE = ['#e8323c', '#ff4fa3', '#ff8c42', '#ffd23f', '#2ecc71', '#3fa9ff', '#a463f2', '#8b4a1f', '#1a1a1a', '#ffffff'];
const COLOR_PICS = [
  (cx, cy) => { // cat face
    poly(ctx, [cx - 150, cy - 40, cx - 130, cy - 200, cx - 40, cy - 130], null, 7); poly(ctx, [cx + 150, cy - 40, cx + 130, cy - 200, cx + 40, cy - 130], null, 7);
    ell(ctx, cx, cy, 170, 140, null, 7); ell(ctx, cx - 60, cy - 20, 18, 26, OUT, 0); ell(ctx, cx + 60, cy - 20, 18, 26, OUT, 0);
    ell(ctx, cx - 100, cy + 40, 26, 18, null, 5); ell(ctx, cx + 100, cy + 40, 26, 18, null, 5);
    poly(ctx, [cx - 14, cy + 20, cx + 14, cy + 20, cx, cy + 34], OUT, 4);
    ctx.beginPath(); ctx.moveTo(cx - 30, cy + 55); ctx.quadraticCurveTo(cx - 15, cy + 75, cx, cy + 50); ctx.quadraticCurveTo(cx + 15, cy + 75, cx + 30, cy + 55); ctx.strokeStyle = OUT; ctx.lineWidth = 6; ctx.stroke();
    poly(ctx, [cx - 40, cy - 130, cx + 40, cy - 130, cx, cy - 230], null, 7); circ(ctx, cx, cy - 236, 14, null, 6);
  },
  (cx, cy) => { // cake
    ell(ctx, cx, cy + 170, 220, 30, null, 7);
    box(ctx, cx - 180, cy + 20, 360, 150, 20, null, 7);
    box(ctx, cx - 120, cy - 90, 240, 110, 20, null, 7);
    for (let i = 0; i < 5; i++) { box(ctx, cx - 90 + i * 45 - 9, cy - 160, 18, 70, 4, null, 6); ell(ctx, cx - 90 + i * 45, cy - 182, 11, 18, null, 5); }
    for (let i = 0; i < 6; i++) heart(ctx, cx - 140 + i * 56, cy + 100, 36, null, 5);
  },
  (cx, cy) => { // balloons
    for (const [dx, dy] of [[-120, -60], [0, -110], [120, -60]]) { ell(ctx, cx + dx, cy + dy, 80, 96, null, 7); ctx.beginPath(); ctx.moveTo(cx + dx, cy + dy + 96); ctx.quadraticCurveTo(cx + dx / 2 + 20, cy + 140, cx, cy + 200); ctx.strokeStyle = OUT; ctx.lineWidth = 5; ctx.stroke(); }
    star(ctx, cx - 200, cy + 150, 40, null, 6); star(ctx, cx + 200, cy + 150, 40, null, 6);
  },
  (cx, cy) => { // house and sun
    box(ctx, cx - 150, cy - 40, 300, 220, 6, null, 7); poly(ctx, [cx - 190, cy - 36, cx + 190, cy - 36, cx, cy - 200], null, 7);
    box(ctx, cx - 40, cy + 60, 80, 120, 6, null, 6); box(ctx, cx - 120, cy, 60, 50, 4, null, 6); box(ctx, cx + 60, cy, 60, 50, 4, null, 6);
    circ(ctx, cx + 260, cy - 150, 50, null, 6);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; line(ctx, cx + 260 + Math.cos(a) * 62, cy - 150 + Math.sin(a) * 62, cx + 260 + Math.cos(a) * 82, cy - 150 + Math.sin(a) * 82, OUT, 6); }
  },
];
function openColor() { Sound.fx.page(); G.overlay = { type: 'color', pic: 0, col: '#ff4fa3', t: 0 }; clearPaint(); }
function clearPaint() { pctx.clearRect(0, 0, W, H); }
function colorDown(x, y, id) {
  const o = G.overlay;
  for (let i = 0; i < PALETTE.length; i++) { const px = 120, py = 150 + i * 46; if (dist(x, y, px, py) < 22) { o.col = PALETTE[i]; Sound.fx.blip(); return; } }
  if (x > PAPER.x && x < PAPER.x + PAPER.w && y > PAPER.y && y < PAPER.y + PAPER.h) { painting = { id, x, y }; colorMove(x, y); }
}
function colorMove(x, y) {
  const o = G.overlay; if (!o || o.type !== 'color' || !painting) return;
  pctx.save(); pctx.beginPath(); pctx.rect(PAPER.x, PAPER.y, PAPER.w, PAPER.h); pctx.clip();
  pctx.strokeStyle = o.col; pctx.lineWidth = 30; pctx.lineCap = 'round'; pctx.lineJoin = 'round';
  pctx.beginPath(); pctx.moveTo(painting.x, painting.y); pctx.lineTo(x + 0.01, y); pctx.stroke();
  pctx.restore();
  if (Math.random() < 0.2) Sound.fx.scribble();
  painting.x = x; painting.y = y;
}
function drawColorOverlay() {
  const o = G.overlay;
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 30; i++) circ(ctx, (i * 173) % W, (i * 97) % H, 8, 'rgba(255,255,255,.4)', 0);
  box(ctx, PAPER.x, PAPER.y, PAPER.w, PAPER.h, 10, '#fff', 5);
  ctx.drawImage(paint, 0, 0, W, H);
  ctx.save(); rr(ctx, PAPER.x, PAPER.y, PAPER.w, PAPER.h, 10); ctx.clip();
  COLOR_PICS[o.pic](PAPER.x + PAPER.w / 2, PAPER.y + PAPER.h / 2 + 20);
  ctx.restore();
  box(ctx, PAPER.x, PAPER.y, PAPER.w, PAPER.h, 10, null, 5);
  box(ctx, 88, 118, 64, PALETTE.length * 46 + 18, 20, '#fff', 4);
  PALETTE.forEach((c, i) => { const py = 150 + i * 46; circ(ctx, 120, py, c === o.col ? 21 : 16, c, c === o.col ? 5 : 3); });
  text(ctx, "Lola's coloring", W / 2, 62, 36, '#fff');
}

// ---------------------------------------------------------------- frame
function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = G.scene === 'party' && G.place === 'outside' ? '#5fd17a' : G.scene === 'arcade' ? '#16203a' : '#ff8fc7';
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(view.dpr * view.s, 0, 0, view.dpr * view.s, view.dpr * view.ox, view.dpr * view.oy);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  if (G.scene === 'title') drawTitle();
  else if (G.scene === 'house') {
    if (G.overlay && G.overlay.type === 'color') drawColorOverlay();
    else { drawHouse(); if (G.overlay?.type === 'book') drawBookOverlay(); if (G.overlay?.type === 'tv') drawTVOverlay(); }
  } else if (G.scene === 'drive') drawDrive();
  else if (G.scene === 'select') drawSelect();
  else if (G.scene === 'where') drawWhere();
  else if (G.scene === 'party') { drawParty(); if (G.overlay?.type === 'presents') drawPresentsOverlay(); }
  else if (G.scene === 'arcade') G.arcade.draw(ctx, G.t);
  if (G.scene !== 'party' || !G.overlay) drawParts(true);
  ctx.restore();
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  try { update(dt); hud(); draw(); } catch (err) { console.error(err); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

document.addEventListener('visibilitychange', () => { if (document.hidden) Sound.stopMusic(); else syncMusic(); });
// Show keyboard hints when a mouse is used too
window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') document.body.classList.add('has-kbd'); }, true);

// handy for testing in the console
window.G = G; window.doAction = doAction;
