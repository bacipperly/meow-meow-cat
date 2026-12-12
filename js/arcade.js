'use strict';
// Three little arcade games. Each has update(dt, input), draw(ctx, t), actions(), act(id).

function rand(a, b) { return a + Math.random() * (b - a); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

// ---------------- Dino maze ----------------
class DinoMaze {
  constructor() { this.level = 0; this.newMaze(); }
  newMaze() {
    const L = Math.min(this.level, 4);
    this.cols = 6 + L * 2; this.rows = 4 + L * 2;
    const cells = [];
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) cells.push({ c, r, w: [1, 1, 1, 1], v: false }); // N E S W
    const at = (c, r) => cells[r * this.cols + c];
    const stack = [at(0, 0)]; stack[0].v = true;
    const D = [[0, -1, 0, 2], [1, 0, 1, 3], [0, 1, 2, 0], [-1, 0, 3, 1]];
    while (stack.length) {
      const cur = stack[stack.length - 1];
      const n = D.map(([dc, dr, a, b]) => ({ n: (cur.c + dc >= 0 && cur.c + dc < this.cols && cur.r + dr >= 0 && cur.r + dr < this.rows) ? at(cur.c + dc, cur.r + dr) : null, a, b })).filter(x => x.n && !x.n.v);
      if (!n.length) { stack.pop(); continue; }
      const { n: nx, a, b } = pick(n);
      cur.w[a] = 0; nx.w[b] = 0; nx.v = true; stack.push(nx);
    }
    this.cells = cells; this.at = at;
    this.cs = Math.floor(Math.min(860 / this.cols, 500 / this.rows));
    this.ox = 512 - this.cols * this.cs / 2; this.oy = 450 - this.rows * this.cs / 2;
    this.p = { c: 0, r: 0, x: 0, y: 0, dir: 1 }; this.cool = 0; this.won = 0; this.trail = [[0, 0]];
  }
  update(dt, inp) {
    const p = this.p;
    p.x += (p.c - p.x) * Math.min(1, dt * 14); p.y += (p.r - p.y) * Math.min(1, dt * 14);
    if (this.won) { this.won += dt; if (this.won > 2.4) { this.level++; this.newMaze(); } return; }
    this.cool -= dt;
    if (this.cool > 0) return;
    const tries = [[inp.up, 0, -1, 0], [inp.right, 1, 0, 1], [inp.down, 0, 1, 2], [inp.left, -1, 0, 3]];
    for (const [on, dc, dr, wi] of tries) {
      if (!on) continue;
      if (!this.at(p.c, p.r).w[wi]) {
        p.c += dc; p.r += dr; if (dc) p.dir = dc; this.cool = 0.17; Sound.fx.step();
        this.trail.push([p.c, p.r]);
        if (p.c === this.cols - 1 && p.r === this.rows - 1) { this.won = 0.001; Sound.fx.win(); Game.confetti(512, 300, 60); }
      } else this.cool = 0.05;
      break;
    }
  }
  draw(ctx, t) {
    const g = ctx.createLinearGradient(0, 0, 0, 768); g.addColorStop(0, '#8fe3a0'); g.addColorStop(1, '#3dbb5a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 768);
    for (let i = 0; i < 12; i++) { const x = (i * 97) % 1024, y = 700 + (i % 3) * 20; poly(ctx, [x, y, x + 20, y - 40, x + 40, y], '#2a9c46', 3); }
    text(ctx, `Dino Maze  ·  Level ${this.level + 1}`, 512, 120, 34, '#fff');
    const { cs, ox, oy } = this;
    box(ctx, ox - 10, oy - 10, this.cols * cs + 20, this.rows * cs + 20, 14, '#f7e3a8', 5);
    for (const [c, r] of this.trail) circ(ctx, ox + c * cs + cs / 2, oy + r * cs + cs / 2, cs * 0.08, '#e0c070', 0);
    // goal nest
    const gx = ox + (this.cols - 0.5) * cs, gy = oy + (this.rows - 0.5) * cs;
    ell(ctx, gx, gy + cs * 0.15, cs * 0.35, cs * 0.18, '#b5793c', 3);
    ell(ctx, gx, gy, cs * 0.17, cs * 0.22, '#fff', 3); circ(ctx, gx - 4, gy - 4, cs * 0.04, '#7fd3ff', 0); circ(ctx, gx + 5, gy + 4, cs * 0.04, '#ff8fc7', 0);
    ctx.strokeStyle = '#1f6b34'; ctx.lineWidth = Math.max(5, cs * 0.12); ctx.lineCap = 'round';
    ctx.beginPath();
    for (const cell of this.cells) {
      const x = ox + cell.c * cs, y = oy + cell.r * cs;
      if (cell.w[0]) { ctx.moveTo(x, y); ctx.lineTo(x + cs, y); }
      if (cell.w[1]) { ctx.moveTo(x + cs, y); ctx.lineTo(x + cs, y + cs); }
      if (cell.w[2]) { ctx.moveTo(x, y + cs); ctx.lineTo(x + cs, y + cs); }
      if (cell.w[3]) { ctx.moveTo(x, y); ctx.lineTo(x, y + cs); }
    }
    ctx.stroke();
    const p = this.p;
    drawDino(ctx, ox + p.x * cs + cs / 2 - p.dir * cs * 0.08, oy + p.y * cs + cs * 0.82, cs / 150, p.dir, this.cool > 0 ? t : 0);
    if (this.won) { text(ctx, 'You found the nest!', 512, 384, 56, '#ffd23f'); }
  }
  actions() { return []; }
  act() { }
}

// ---------------- Ghost house ----------------
class GhostHouse {
  constructor(catName) { this.cat = catName; this.round = 0; this.reset(); }
  reset() {
    const n = 4 + Math.min(this.round, 4);
    this.p = { x: 512, y: 600, dir: 1, walk: 0, moving: false };
    this.ghosts = [];
    for (let i = 0; i < n; i++) this.ghosts.push({ x: rand(100, 924), y: rand(200, 480), vx: rand(-60, 60), vy: rand(-60, 60), ph: rand(0, 6), caught: 0 });
    this.done = 0; this.boo = [];
  }
  update(dt, inp) {
    const p = this.p, sp = 240;
    let dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0), dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
    p.moving = !!(dx || dy);
    if (p.moving) { const l = Math.hypot(dx, dy); p.x += dx / l * sp * dt; p.y += dy / l * sp * dt; p.walk += dt * 12; if (dx) p.dir = dx; }
    p.x = Math.max(60, Math.min(964, p.x)); p.y = Math.max(200, Math.min(730, p.y));
    for (const g of this.ghosts) {
      if (g.caught) { g.caught += dt; continue; }
      g.ph += dt;
      if (Math.random() < dt * 0.8) { g.vx = rand(-70, 70); g.vy = rand(-70, 70); }
      const ddx = g.x - p.x, ddy = (g.y + 40) - p.y, d = Math.hypot(ddx, ddy);
      let fx = 0, fy = 0;
      if (d < 180) { fx = ddx / d * 95; fy = ddy / d * 95; }
      g.x += (g.vx + fx) * dt; g.y += (g.vy + fy) * dt;
      if (g.x < 70 || g.x > 954) { g.vx *= -1; g.x = Math.max(70, Math.min(954, g.x)); }
      if (g.y < 170 || g.y > 660) { g.vy *= -1; g.y = Math.max(170, Math.min(660, g.y)); }
      if (d < 60) { g.caught = 0.001; Sound.fx.ghost(); this.boo.push({ x: g.x, y: g.y, t: 0 }); }
    }
    for (const b of this.boo) b.t += dt;
    this.boo = this.boo.filter(b => b.t < 1);
    const left = this.ghosts.filter(g => !g.caught).length;
    if (!left && !this.done) { this.done = 0.001; Sound.fx.win(); Game.confetti(512, 300, 50); }
    if (this.done) { this.done += dt; if (this.done > 2.6) { this.round++; this.reset(); } }
  }
  draw(ctx, t) {
    ctx.fillStyle = '#5b3a8c'; ctx.fillRect(0, 0, 1024, 768);
    for (let x = 0; x < 1024; x += 64) { ctx.fillStyle = (x / 64) % 2 ? '#664399' : '#5b3a8c'; ctx.fillRect(x, 0, 64, 190); }
    ctx.fillStyle = '#7a5230'; ctx.fillRect(0, 190, 1024, 578);
    for (let y = 190; y < 768; y += 40) line(ctx, 0, y, 1024, y, '#5e3d22', 3);
    // spooky (but friendly) furniture
    box(ctx, 120, 50, 110, 120, 8, '#d9b25a', 5); box(ctx, 134, 64, 82, 92, 4, '#a3d9a5', 3); circ(ctx, 175, 100, 18, '#fff', 3);
    box(ctx, 800, 40, 70, 150, 10, '#8a5a2e', 4); circ(ctx, 835, 80, 24, '#fff7d6', 3); line(ctx, 835, 80, 835, 64, OUT, 3); line(ctx, 835, 80, 846, 84, OUT, 3);
    box(ctx, 420, 100, 180, 70, 30, '#a463f2', 4);
    for (const [x, y] of [[300, 120], [700, 120]]) { box(ctx, x - 5, y, 10, 60, 2, '#ffd23f', 2); ell(ctx, x, y - 8, 5, 10, '#ffb020', 2); }
    for (const g of this.ghosts) if (!g.caught) drawGhost(ctx, g.x, g.y, 0.9, t + g.ph, Math.hypot(g.x - this.p.x, g.y + 40 - this.p.y) < 180);
    const p = this.p;
    drawCat(ctx, this.cat, p.x, p.y, { t, walk: p.walk, moving: p.moving, dir: p.dir, seed: 1 });
    // flashlight darkness
    const r = 200;
    const gr = ctx.createRadialGradient(p.x, p.y - 50, 50, p.x, p.y - 50, r);
    gr.addColorStop(0, 'rgba(10,0,30,0)'); gr.addColorStop(1, 'rgba(10,0,30,0.86)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 1024, 768);
    // ghost eyes peek in the dark so you can find them
    for (const g of this.ghosts) if (!g.caught) { const by = g.y + Math.sin((t + g.ph) * 3) * 4 - 18; ell(ctx, g.x - 10, by, 4, 6, 'rgba(255,255,255,.75)', 0); ell(ctx, g.x + 10, by, 4, 6, 'rgba(255,255,255,.75)', 0); }
    for (const b of this.boo) text(ctx, 'Got you!', b.x, b.y - 40 - b.t * 40, 26, '#fff');
    // jar counter
    const caught = this.ghosts.filter(g => g.caught).length;
    text(ctx, `Ghost House  ·  Caught ${caught} of ${this.ghosts.length}`, 512, 120, 32, '#fff');
    if (this.done) text(ctx, 'You caught all the ghosts!', 512, 384, 50, '#ffd23f');
  }
  actions() { return []; }
  act() { }
}

// ---------------- Cat battle (a friendly pillow fight) ----------------
class CatBattle {
  constructor(catName) {
    this.names = [catName, pick(CAT_NAMES.filter(n => n !== catName))];
    this.reset();
  }
  reset() {
    this.f = this.names.map((n, i) => ({ name: n, x: i ? 700 : 324, h: 0, vy: 0, vx: 0, dir: i ? -1 : 1, score: 0, bop: 0, hitT: 0, cool: 1.2, walk: 0, moving: false, cpu: i === 1 }));
    this.over = 0; this.fx = [];
  }
  bop(a) {
    if (a.bop > 0 || this.over) return;
    a.bop = 0.38; Sound.fx.whoosh();
    a.hitDone = false;
  }
  update(dt, inp) {
    const G_ = 1900, GROUND = 600;
    const [me, cpu] = this.f;
    if (!this.over) {
      const dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      me.moving = !!dx && me.hitT <= 0;
      if (me.hitT <= 0) { me.x += dx * 270 * dt; if (dx) me.dir = dx; }
      if (inp.up && me.h <= 0) this.jump(me);
      // computer cat: slower and a bit sleepy so kids can win
      cpu.cool -= dt;
      const d = me.x - cpu.x;
      cpu.moving = false;
      if (cpu.hitT <= 0) {
        cpu.dir = Math.sign(d) || cpu.dir;
        if (Math.abs(d) > 100) { cpu.x += Math.sign(d) * 150 * dt; cpu.moving = true; }
        else if (Math.abs(d) < 60) { cpu.x -= Math.sign(d) * 100 * dt; cpu.moving = true; }
        if (Math.abs(d) < 120 && cpu.cool <= 0) { this.bop(cpu); cpu.cool = rand(1.0, 1.8); }
        if (Math.random() < dt * 0.4 && cpu.h <= 0) this.jump(cpu);
      }
    }
    for (const a of this.f) {
      const o = a === me ? cpu : me;
      a.walk += a.moving ? dt * 12 : 0;
      a.vy += G_ * dt; a.h -= a.vy * dt; if (a.h <= 0) { a.h = 0; a.vy = 0; }
      a.x += a.vx * dt; a.vx *= Math.pow(0.02, dt);
      a.x = Math.max(110, Math.min(914, a.x));
      a.hitT -= dt;
      if (a.bop > 0) {
        a.bop -= dt;
        if (!a.hitDone && a.bop < 0.22) {
          a.hitDone = true;
          const ddx = o.x - a.x;
          if (Math.sign(ddx) === a.dir && Math.abs(ddx) < 125 && Math.abs(o.h - a.h) < 90 && o.hitT <= 0) {
            o.hitT = 0.45; o.vx = a.dir * 520; o.vy = -380; o.h = Math.max(o.h, 1);
            a.score++; Sound.fx.bop();
            this.fx.push({ x: o.x, y: GROUND - o.h - 70, t: 0 });
            if (a.score >= 5) { this.over = 0.001; this.winner = a.name; Sound.fx.win(); Game.confetti(512, 300, 70); }
          }
        }
      }
    }
    // keep them from overlapping
    if (Math.abs(me.x - cpu.x) < 50 && Math.abs(me.h - cpu.h) < 40) { const s = Math.sign(me.x - cpu.x) || 1; me.x += s * 2; cpu.x -= s * 2; }
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter(f => f.t < 0.8);
    if (this.over) this.over += dt;
  }
  jump(a) { a.vy = -680; a.h = 0.1; Sound.fx.boing(); }
  draw(ctx, t) {
    const g = ctx.createLinearGradient(0, 0, 0, 768); g.addColorStop(0, '#ff9ad0'); g.addColorStop(1, '#ffd27a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 768);
    for (let i = 0; i < 6; i++) { ctx.save(); ctx.globalAlpha = 0.25; poly(ctx, [100 + i * 170, 0, 60 + i * 170 + Math.sin(t + i) * 40, 600, 160 + i * 170 + Math.sin(t + i) * 40, 600], '#fff', 0); ctx.restore(); }
    // crowd of balloons
    for (let i = 0; i < 10; i++) drawBalloon(ctx, 60 + i * 100, 470, PARTY[i % PARTY.length], t + i, 90 + (i % 3) * 25);
    box(ctx, 60, 600, 904, 60, 20, '#3fa9ff', 5);
    box(ctx, 90, 640, 844, 128, 0, '#2a7fd0', 0);
    for (const a of this.f) {
      drawCat(ctx, a.name, a.x, 600, { t, z: a.h, dir: a.dir, walk: a.walk, moving: a.moving, hat: true, tool: 'pillow', swing: a.bop > 0 ? 1 - a.bop / 0.38 : 0, mouth: a.hitT > 0 ? 1 : 0, seed: a.cpu ? 2 : 0 });
    }
    for (const f of this.fx) { for (let i = 0; i < 5; i++) star(ctx, f.x + Math.cos(i * 1.26) * 30 * (1 + f.t), f.y + Math.sin(i * 1.26) * 30 * (1 + f.t), 10, '#ffd23f', 2.5); text(ctx, 'Bop!', f.x, f.y - 50 - f.t * 30, 30, '#fff'); }
    // score
    const [me, cpu] = this.f;
    text(ctx, 'Cat Battle  ·  First to 5 bops', 512, 120, 30, '#fff');
    text(ctx, `${me.name} ${me.score}`, 200, 180, 34, '#fff');
    text(ctx, `${cpu.name} ${cpu.score}`, 824, 180, 34, '#fff');
    for (let i = 0; i < 5; i++) { heart(ctx, 130 + i * 34, 220, 22, i < me.score ? RED : '#fff', 2.5); heart(ctx, 754 + i * 34, 220, 22, i < cpu.score ? RED : '#fff', 2.5); }
    if (this.over) { text(ctx, `${this.winner} wins!`, 512, 330, 60, '#ffd23f'); text(ctx, 'Good game, friends!', 512, 400, 36, '#fff'); }
  }
  actions() {
    if (this.over > 0.8) return [{ id: 'again', label: 'Play again', cls: 'go' }];
    return [{ id: 'bop', label: 'Bop! <span class=k>Space</span>', cls: 'hit', down: true }, { id: 'jump', label: 'Jump <span class=k>↑</span>', cls: 'jump', down: true }];
  }
  act(id) {
    if (id === 'bop') this.bop(this.f[0]);
    if (id === 'jump' && this.f[0].h <= 0 && !this.over) this.jump(this.f[0]);
    if (id === 'again') this.reset();
  }
}
