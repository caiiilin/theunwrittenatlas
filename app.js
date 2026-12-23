/* The Unwritten Atlas — v06
   v05 with frames shaped for print: 0.9375 in × 0.55 in (75 : 44). The
   drawing space, the canvas and every saved PNG use that ratio, and the PNGs
   carry their dpi so design apps place them at exactly that size.

   v03's rules from "The Unwritten Atlas" document, now with the three
   finished character sheets:
   - Vegetablewar (Vincent): Rainbow boss. Her line changes color every turn.
     Abilities: Wave, Furious ascension.
   - Skeletron (Cailin): Bonethorns. Thorns along her line; on a roll that's a
     multiple of three, her lines glow and smoke. Abilities: Skeleshield, Limbthrow.
   - Rose (Dina): On a roll above 4, her line becomes an irregular wavy line.
     Abilities: Apple Bomb (scattered dots of different sizes), Intimidate.
   The world (the Responsive Atlas) keeps Stability, Openness and Memory and
   answers events with Reveal / Shift / Anchor / Remember.
   Each logged event runs: action → ability → character rule → world system →
   world variables → the changed world shapes everyone's next lines. */

// ---------- the characters ----------

const PLAYERS = [
  {
    id: 'P1', name: 'Vegetablewar', player: 'Vincent', color: '#8e5bd6',
    about: 'Lizard Bear Unicorn · Traveling spirit medium',
    attrs: { Might: 3, Mind: 1, Heart: 2 },
    abilities: [
      { id: 'Wave', hint: 'Gusts of wind from her arm horn push nearby lines along.' },
      { id: 'Furious ascension', hint: 'She leaves her vessel: a ghost of her line rises, reaches everyone, and her lines are protected.' },
    ],
    rule: { name: 'Rainbow boss', text: 'Whenever Vegetablewar starts a new turn, her visual system changes the color of their line.' },
  },
  {
    id: 'P2', name: 'Skeletron', player: 'Cailin', color: '#4f7a5a',
    about: 'Skeleton · Guard',
    attrs: { Might: 3, Mind: 1, Heart: 2 },
    abilities: [
      { id: 'Skeleshield', hint: 'A glowing bone shield protects one player. Their recent lines stop fading.', target: true },
      { id: 'Limbthrow', hint: 'She throws a piece of her line far away, along a dotted arc.' },
    ],
    rule: { name: 'Bonethorns', text: 'Thorns grow along her line. Whenever Skeletron rolls a multiple of three, her visual system glows and smokes.' },
  },
  {
    id: 'P3', name: 'Rose', player: 'Dina', color: '#d1495b',
    about: 'Himalayan Red Panda · Traveler',
    attrs: { Might: 2, Mind: 1, Heart: 3 },
    abilities: [
      { id: 'Apple Bomb', hint: 'Scattered dots of different sizes burst around her.' },
      { id: 'Intimidate', hint: 'Scares everything nearby: other lines are pushed away from her.' },
    ],
    rule: { name: 'Apple Bomb', text: 'Whenever Rose rolls a number larger than 4, her visual system creates an irregular wavy line.' },
  },
];

const WORLD_ID = 'W';
const WORLD_COLOR = '#3d405b';
const LINK_COLOR = '#8a8a8a';
const SMOKE_COLOR = '#9b9b9b';
const BONE_COLOR = '#cdbf98';

const ATTRS = ['Might', 'Mind', 'Heart'];

const ACTIONS = [
  { id: 'Move',   op: 'Extend',   attr: 'Might', hint: 'Travel or go somewhere. The line continues; the roll sets its length.' },
  { id: 'Decide', op: 'Branch',   attr: 'Mind',  hint: 'A meaningful choice. The line splits; Openness sets how many ways.' },
  { id: 'Attack', op: 'Distort',  attr: 'Might', hint: 'Fight or force something. The line zigzags; a failure disturbs earlier lines.' },
  { id: 'Help',   op: 'Connect',  attr: 'Heart', hint: 'Help another adventurer. Joins your lines, and their next roll gets +2.' },
  { id: 'Defend', op: 'Preserve', attr: 'Might', hint: 'Protect yourself or someone. Your recent lines stop fading.' },
];

const DIFFICULTIES = [
  { v: 8, label: 'Easy · 8' },
  { v: 12, label: 'Moderate · 12' },
  { v: 16, label: 'Hard · 16' },
  { v: 20, label: 'Very hard · 20' },
];

const VARS = [
  { id: 'stability', name: 'Stability', short: 'S', start: 5 },
  { id: 'openness',  name: 'Openness',  short: 'O', start: 3 },
  { id: 'memory',    name: 'Memory',    short: 'M', start: 2 },
];

const WORLD_OPS = [
  { id: 'Reveal',   hint: 'A route, place or crossing appears.', d: { openness: 1 } },
  { id: 'Shift',    hint: 'Disruption or instability bends nearby lines.', d: { stability: -1 } },
  { id: 'Anchor',   hint: 'Something repaired or stabilized. Lines are drawn toward it.', d: { stability: 1 } },
  { id: 'Remember', hint: 'A lasting consequence. This moment never fades.', d: { memory: 1 } },
];

// The drawing space has the same 75 : 44 ratio as the printed frame
// (0.9375 in × 0.55 in), so shapes keep their proportions when placed.
const W = 750, H = 440;
const STORE_KEY = 'unwritten-atlas-06';

const playerById = id => PLAYERS.find(p => p.id === id);
const nameOf = id => (id === WORLD_ID ? 'World' : playerById(id).name);
const colorOf = id => (id === WORLD_ID ? WORLD_COLOR : id === 'link' ? LINK_COLOR : playerById(id).color);
const abilityOf = (pid, aid) => playerById(pid)?.abilities.find(a => a.id === aid);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const clampX = v => clamp(v, 15, W - 15);
const clampY = v => clamp(v, 15, H - 15);
const $ = id => document.getElementById(id);

let state = loadState();

// ---------- events → geometry ----------

function seeded(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lerpAngle(a, b, f) {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * f;
}

function worldVars(events) {
  const w = {};
  VARS.forEach(v => { w[v.id] = v.start; });
  for (const ev of events) for (const v of VARS) w[v.id] = clamp(w[v.id] + (ev.d?.[v.id] || 0), 0, 10);
  return w;
}

// Rainbow boss: each of Vegetablewar's turns steps around the color wheel
function rainbow(turn) {
  return hslToHex((turn * 40) % 360, 70, 50);
}

function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}

function buildAtlas(events) {
  const rnd = seeded(11);
  const R = (a, b) => a + (b - a) * rnd();
  const world = {};
  VARS.forEach(v => { world[v.id] = v.start; });
  const marks = [], anchors = [], heads = {};
  PLAYERS.forEach((p, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
    heads[p.id] = { id: p.id, x: W / 2 + Math.cos(a) * 30, y: H / 2 + Math.sin(a) * 30, h: a, turns: 0, color: p.color };
  });
  let born = 0;
  const add = m => { m.born = born; marks.push(m); return m; };
  const linesOf = id => marks.filter(m => m.who === id && m.kind === 'line' && !m.smoke && !m.plain);
  const jitter = () => (10 - world.stability) * 1.2;   // low Stability → shakier lines

  events.forEach((ev, i) => {
    born = i;
    let loc;
    if (ev.actor === WORLD_ID) {
      // the world acts somewhere near the party
      const hs = Object.values(heads);
      const cx = hs.reduce((s, h) => s + h.x, 0) / hs.length;
      const cy = hs.reduce((s, h) => s + h.y, 0) / hs.length;
      loc = [clampX(cx + R(-120, 120)), clampY(cy + R(-120, 120))];
    } else {
      const c = heads[ev.actor];
      if (!c) return;
      playerTurn(ev, c);
      loc = [c.x, c.y];
      // player output → world: the world marks where the line ended
      const n = 1 + Math.floor(world.openness / 3);
      for (let k = 0; k < n; k++) add({ who: WORLD_ID, kind: 'dot', x: c.x + R(-18, 18), y: c.y + R(-18, 18), r: 1.6 });
    }
    if (ev.op) worldOp(ev.op, loc);
    for (const v of VARS) world[v.id] = clamp(world[v.id] + (ev.d?.[v.id] || 0), 0, 10);
  });

  return { marks, heads, anchors, world, count: events.length };

  // ----- one adventurer's turn -----
  function playerTurn(ev, c) {
    c.turns++;
    if (c.id === 'P1') c.color = rainbow(c.turns);   // Rainbow boss: a new color every turn
    const ok = ev.outcome !== 'fail';
    const roll = ev.roll ?? 10;
    const len = 15 + roll * 2.5;
    steerToAnchors(c);
    turnFromEdge(c);

    if (ev.action === 'Move') {
      if (!ok) c.h += R(-1, 1) * (1 + (10 - world.stability) / 10);
      add({ who: c.id, kind: 'line', pts: walk(c, roll === 20 ? len * 1.5 : len) });

    } else if (ev.action === 'Decide') {
      if (ok) {
        const n = clamp(2 + Math.floor(world.openness / 4), 2, 4);
        const spread = 0.3 + world.openness * 0.05;
        const ends = [];
        for (let b = 0; b < n; b++) {
          const t = { x: c.x, y: c.y, h: c.h - spread + (2 * spread * b) / (n - 1) };
          add({ who: c.id, kind: 'line', pts: walk(t, len * 0.7) });
          ends.push(t);
        }
        const pick = ends[Math.floor(R(0, ends.length))];
        c.x = pick.x; c.y = pick.y; c.h = pick.h;
      } else {
        const t = { x: c.x, y: c.y, h: c.h + (R(0, 1) < 0.5 ? -0.9 : 0.9) };
        const pts = walk(t, len * 0.3);
        add({ who: c.id, kind: 'line', pts });
        const [ex, ey] = pts[pts.length - 1], px = -Math.sin(t.h) * 5, py = Math.cos(t.h) * 5;
        add({ who: c.id, kind: 'line', pts: [[ex - px, ey - py], [ex + px, ey + py]] });
        c.h += R(-0.6, 0.6);
      }

    } else if (ev.action === 'Attack') {
      if (!ok) {
        c.h += R(-1, 1);
        linesOf(c.id).slice(-3).forEach(m => shake(m, 4 + roll * 0.4 + jitter()));
      }
      const amp = 3 + roll * 0.6 + jitter() * 0.5;
      const sx = c.x, sy = c.y, nx = -Math.sin(c.h), ny = Math.cos(c.h);
      const pts = [[sx, sy]];
      for (let k = 1; k <= 6; k++) {
        const f = k / 6, side = k < 6 ? (k % 2 ? 1 : -1) * amp : 0;
        pts.push([clampX(sx + Math.cos(c.h) * len * f + nx * side), clampY(sy + Math.sin(c.h) * len * f + ny * side)]);
      }
      [c.x, c.y] = pts[pts.length - 1];
      add({ who: c.id, kind: 'line', pts });

    } else if (ev.action === 'Help') {
      const o = heads[ev.target];
      if (o && o !== c) add({ who: 'link', kind: 'line', pts: [[c.x, c.y], [o.x, o.y]], dashed: !ok });

    } else if (ev.action === 'Defend') {
      add({ who: c.id, kind: 'line', pts: arcPoints(c.x, c.y, 6 + roll * 0.4, ok ? 1 : 0.6), preserved: true });
      if (ok) linesOf(c.id).slice(-4).forEach(m => { m.preserved = true; });
    }

    if (ev.ability) useAbility(ev, c);
    characterRule(ev, c);
  }

  // ----- special abilities (from the character sheets) -----
  function useAbility(ev, c) {
    const roll = ev.roll ?? 10;
    const ok = ev.outcome !== 'fail';

    if (ev.ability === 'Wave') {
      // gusts of wind push nearby lines along her heading
      const push = (ok ? 10 : 5) + roll * 0.6, rad = 130;
      const dx = Math.cos(c.h), dy = Math.sin(c.h);
      pushNearby(c, rad, (q, d) => { const f = (1 - d / rad) * push; q[0] += dx * f; q[1] += dy * f; });
      for (let k = -1; k <= 1; k++) {
        const ox = c.x - dy * k * 10, oy = c.y + dx * k * 10, pts = [];
        for (let s = 0; s <= 6; s++) {
          const t = s / 6, wob = Math.sin(t * Math.PI * 1.5) * 5;
          pts.push([clampX(ox + dx * (12 + t * 40) - dy * wob), clampY(oy + dy * (12 + t * 40) + dx * wob)]);
        }
        add({ who: c.id, kind: 'line', pts, w: 1, plain: true });
      }

    } else if (ev.ability === 'Furious ascension') {
      // her spirit leaves its vessel: a ghost of her line rises and reaches everyone
      const last = linesOf(c.id).slice(-1)[0];
      if (last) add({ who: c.id, kind: 'line', pts: last.pts.map(([x, y]) => [x, clampY(y - 28)]), w: 1.2, alpha: 0.35, plain: true });
      for (const o of Object.values(heads)) {
        if (o !== c) add({ who: c.id, kind: 'line', pts: [[c.x, clampY(c.y - 28)], [o.x, o.y]], w: 0.8, alpha: 0.5, plain: true });
      }
      for (let k = 0; k < 3; k++) add({ who: c.id, kind: 'line', pts: arcPoints(c.x, clampY(c.y - 28), 5 + k * 5, 1), w: 0.8, preserved: true, plain: true });
      linesOf(c.id).slice(-6).forEach(m => { m.preserved = true; });   // it protects her

    } else if (ev.ability === 'Skeleshield') {
      // a glowing bone shield around one player; their recent lines are protected
      const t = heads[ev.target] || c;
      const pts = [];
      for (let k = 0; k <= 20; k++) {
        const a = t.h - Math.PI * 0.6 + (k / 20) * Math.PI * 1.2;
        pts.push([t.x + Math.cos(a) * 13, t.y + Math.sin(a) * 13]);
      }
      add({ who: c.id, kind: 'line', pts, w: 3, color: BONE_COLOR, glow: true, preserved: true, plain: true });
      marks.filter(m => m.who === t.id && m.kind === 'line').slice(-4).forEach(m => { m.preserved = true; });

    } else if (ev.ability === 'Limbthrow') {
      // a piece of her line is thrown far away and keeps going on its own
      const last = linesOf(c.id).slice(-1)[0];
      const a = c.h + R(-0.8, 0.8), dist = 40 + roll * 4;
      const tx = clampX(c.x + Math.cos(a) * dist), ty = clampY(c.y + Math.sin(a) * dist);
      add({ who: c.id, kind: 'line', pts: arcBetween(c.x, c.y, tx, ty, 0.25), w: 0.8, dashed: true, plain: true });
      const limb = last ? copyShape(last.pts.slice(-4), 0.6, R(-1, 1), tx, ty) : [[tx, ty], [tx + 10, ty + 4]];
      add({ who: c.id, kind: 'line', pts: limb, w: 2 });

    } else if (ev.ability === 'Apple Bomb') {
      // scattered dots around her, in different sizes
      const n = 8 + Math.round(roll / 2), spread = 15 + roll * 2;
      for (let k = 0; k < n; k++) {
        const a = R(0, Math.PI * 2), d = Math.sqrt(R(0, 1)) * spread;
        add({ who: c.id, kind: 'dot', x: clampX(c.x + Math.cos(a) * d), y: clampY(c.y + Math.sin(a) * d), r: R(0.8, 2 + roll * 0.25) });
      }

    } else if (ev.ability === 'Intimidate') {
      // everything nearby backs away from her
      const rad = 140, push = 6 + roll * 0.8;
      pushNearby(c, rad, (q, d, dx, dy) => { const f = (1 - d / rad) * push; q[0] += (dx / d) * f; q[1] += (dy / d) * f; }, true);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        add({ who: c.id, kind: 'line', pts: [[c.x + Math.cos(a) * 10, c.y + Math.sin(a) * 10], [c.x + Math.cos(a) * 17, c.y + Math.sin(a) * 17]], w: 1.2, plain: true });
      }
    }
  }

  // ----- each character's signature rule -----
  function characterRule(ev, c) {
    const mine = marks.filter(m => m.born === born && m.who === c.id && m.kind === 'line' && !m.smoke && !m.plain);

    if (c.id === 'P1') {
      // Rainbow boss: everything she made this turn takes this turn's color
      marks.forEach(m => { if (m.born === born && m.who === c.id && !m.color) m.color = c.color; });

    } else if (c.id === 'P2') {
      // Bonethorns: thorns on her lines; a multiple of three glows and smokes
      mine.forEach(m => { m.thorns = true; });
      if (ev.roll != null && ev.roll % 3 === 0) {
        mine.forEach(m => { m.glow = true; });
        if (!mine.length) add({ who: c.id, kind: 'dot', x: c.x, y: c.y, r: 4, glow: true });
        for (let k = 0; k < 3; k++) {
          let x = c.x + R(-6, 6), y = c.y;
          const pts = [[x, y]], sway = R(0, Math.PI * 2);
          for (let s = 1; s <= 8; s++) { y -= 4 + R(0, 3); x += Math.sin(sway + s * 0.8) * 3; pts.push([clampX(x), clampY(y)]); }
          add({ who: c.id, kind: 'line', pts, w: 3, color: SMOKE_COLOR, alpha: 0.35, smoke: true });
        }
      }

    } else if (c.id === 'P3') {
      // a roll above 4 makes her line an irregular wavy line
      if (ev.roll != null && ev.roll > 4) {
        if (mine.length) mine.forEach(m => { m.pts = wavy(m.pts); });
        else add({ who: c.id, kind: 'line', pts: wavy(walk({ x: c.x, y: c.y, h: c.h + R(-0.5, 0.5) }, 20 + ev.roll * 1.5)) });
      }
    }
  }

  // ----- the Responsive Atlas -----
  function worldOp(op, [x, y]) {
    if (op === 'Reveal') {
      const n = 8 + world.openness * 2, r = 25 + world.openness * 4;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        add({ who: WORLD_ID, kind: 'dot', x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, r: 1.8 });
      }
    } else if (op === 'Shift') {
      const ang = (0.08 + (10 - world.stability) * 0.015) * (R(0, 1) < 0.5 ? -1 : 1), rad = 220;
      const turn = q => {
        const dx = q[0] - x, dy = q[1] - y, d = Math.hypot(dx, dy);
        if (d >= rad) return;
        const a = ang * (1 - d / rad), cs = Math.cos(a), sn = Math.sin(a);
        q[0] = clampX(x + dx * cs - dy * sn);
        q[1] = clampY(y + dx * sn + dy * cs);
      };
      for (const m of marks) {
        if (m.preserved) continue;
        if (m.kind === 'dot') { const q = [m.x, m.y]; turn(q); [m.x, m.y] = q; } else m.pts.forEach(turn);
      }
      for (const h of Object.values(heads)) { const q = [h.x, h.y]; turn(q); [h.x, h.y] = q; }
      const pts = [];
      for (let k = 0; k <= 30; k++) { const t = k / 30, a = t * Math.PI * 4 * Math.sign(ang), r = 3 + t * 20; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
      add({ who: WORLD_ID, kind: 'line', pts, w: 1 });
    } else if (op === 'Anchor') {
      anchors.push([x, y]);
      add({ who: WORLD_ID, kind: 'line', pts: [[x - 6, y - 6], [x + 6, y - 6], [x + 6, y + 6], [x - 6, y + 6], [x - 6, y - 6]], w: 1.2, preserved: true });
      add({ who: WORLD_ID, kind: 'line', pts: [[x - 12, y], [x + 12, y]], w: 1, preserved: true });
      add({ who: WORLD_ID, kind: 'line', pts: [[x, y - 12], [x, y + 12]], w: 1, preserved: true });
      for (const m of marks) {
        if (m.kind === 'line' && m.pts.some(q => Math.hypot(q[0] - x, q[1] - y) < 60)) m.preserved = true;
      }
    } else if (op === 'Remember') {
      for (const m of marks) if (m.born === born) m.preserved = true;
      add({ who: WORLD_ID, kind: 'line', pts: arcPoints(x, y, 10, 1), w: 1, preserved: true });
      add({ who: WORLD_ID, kind: 'line', pts: arcPoints(x, y, 16, 1), w: 1, preserved: true });
    }
  }

  // ----- helpers -----
  function walk(o, len) {
    const pts = [[o.x, o.y]], jit = jitter();
    const nx = -Math.sin(o.h), ny = Math.cos(o.h);
    for (let k = 1; k <= 4; k++) {
      const f = k / 4, j = k < 4 ? R(-jit, jit) : 0;
      pts.push([clampX(o.x + Math.cos(o.h) * len * f + nx * j), clampY(o.y + Math.sin(o.h) * len * f + ny * j)]);
    }
    [o.x, o.y] = pts[pts.length - 1];
    return pts;
  }
  // an irregular wavy version of a line; its ends stay where they were
  function wavy(pts) {
    const d = densify(pts, 4);
    const L = [0];
    for (let i = 1; i < d.length; i++) L.push(L[i - 1] + Math.hypot(d[i][0] - d[i - 1][0], d[i][1] - d[i - 1][1]));
    const total = L[L.length - 1] || 1;
    const amp = R(3, 7), freq = R(0.12, 0.3), phase = R(0, Math.PI * 2);
    return d.map((q, i) => {
      if (i === 0 || i === d.length - 1) return q;
      const a = Math.atan2(d[i + 1][1] - d[i - 1][1], d[i + 1][0] - d[i - 1][0]);
      const env = Math.sin((Math.PI * L[i]) / total);
      const off = env * amp * (Math.sin(phase + L[i] * freq) + 0.5 * Math.sin(phase * 1.7 + L[i] * freq * 2.3)) + R(-0.8, 0.8);
      return [clampX(q[0] - Math.sin(a) * off), clampY(q[1] + Math.cos(a) * off)];
    });
  }
  // move other players' (and optionally the world's) unprotected geometry near c
  function pushNearby(c, rad, fn, skipWorld = false) {
    const move = q => {
      const dx = q[0] - c.x, dy = q[1] - c.y, d = Math.hypot(dx, dy);
      if (d >= rad || d < 0.001) return;
      fn(q, d, dx, dy);
      q[0] = clampX(q[0]); q[1] = clampY(q[1]);
    };
    for (const m of marks) {
      if (m.preserved || m.who === c.id || (skipWorld && m.who === WORLD_ID)) continue;
      if (m.kind === 'dot') { const q = [m.x, m.y]; move(q); [m.x, m.y] = q; } else m.pts.forEach(move);
    }
  }
  function shake(m, a) {
    if (m.preserved) return;
    m.pts.forEach(q => { q[0] = clampX(q[0] + R(-a, a)); q[1] = clampY(q[1] + R(-a, a)); });
  }
  function steerToAnchors(c) {
    let best = null, bd = 260;
    for (const [ax, ay] of anchors) {
      const d = Math.hypot(ax - c.x, ay - c.y);
      if (d < bd && d > 10) { bd = d; best = [ax, ay]; }
    }
    if (best) c.h = lerpAngle(c.h, Math.atan2(best[1] - c.y, best[0] - c.x), 0.2);
  }
  function turnFromEdge(c) {
    if (c.x > 70 && c.x < W - 70 && c.y > 70 && c.y < H - 70) return;
    c.h = lerpAngle(c.h, Math.atan2(H / 2 - c.y, W / 2 - c.x), 0.7);
  }
}

function arcPoints(x, y, r, frac) {
  const pts = [], n = Math.max(6, Math.round(28 * frac));
  for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2 * frac; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  return pts;
}

function arcBetween(x0, y0, x1, y1, bend) {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0;
  const cx = mx - dy * bend, cy = my + dx * bend, pts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16, u = 1 - t;
    pts.push([u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]);
  }
  return pts;
}

function densify(pts, step) {
  const out = [pts[0].slice()];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return out;
}

function copyShape(pts, scale, rot, x, y) {
  const [ox, oy] = pts[0], cs = Math.cos(rot), sn = Math.sin(rot);
  return pts.map(([px, py]) => {
    const dx = (px - ox) * scale, dy = (py - oy) * scale;
    return [clampX(x + dx * cs - dy * sn), clampY(y + dx * sn + dy * cs)];
  });
}

// ---------- p5 drawing ----------

function setup() {
  const [w, h] = atlasSize();
  createCanvas(w, h).parent('canvas-holder');
  noLoop();
  buildPanel();
  refreshAll();
}

// the on-screen canvas: as wide as fits, at the frame's 75 : 44 ratio
function atlasSize() {
  const w = Math.max(300, Math.floor(Math.min($('canvas-holder').clientWidth, (window.innerHeight - 150) * W / H)));
  return [w, Math.round((w * H) / W)];
}

function windowResized() {
  resizeCanvas(...atlasSize());
}

function draw() {
  background('#fbfaf7');
  const A = buildAtlas(shownEvents());
  const fade = (10 - A.world.memory) * 0.012;   // low Memory → old lines fade faster
  push();
  scale(width / W);
  strokeCap(ROUND);
  strokeJoin(ROUND);
  for (const m of A.marks) {
    let a = m.preserved ? 1 : Math.max(0.12, 1 - (A.count - 1 - m.born) * fade);
    if (m.erased) a *= 0.15;
    a *= m.alpha ?? 1;
    const col = m.color || colorOf(m.who);
    drawingContext.globalAlpha = a;
    drawingContext.shadowBlur = m.glow ? 12 * (width / W) : 0;   // glow keeps its size at any export resolution
    drawingContext.shadowColor = m.glow ? col : 'transparent';
    if (m.kind === 'dot') {
      noStroke();
      fill(col);
      circle(m.x, m.y, m.r * 2);
      continue;
    }
    noFill();
    stroke(col);
    const base = m.w ?? (m.who === WORLD_ID || m.who === 'link' ? 1 : 2);
    const w = m.preserved && m.who !== WORLD_ID ? base * 1.3 : base;
    strokeWeight(w);
    drawingContext.setLineDash(m.dashed ? [4, 5] : []);
    beginShape();
    for (const q of m.pts) vertex(q[0], q[1]);
    endShape();
    if (m.thorns) {
      strokeWeight(Math.max(1, w * 0.6));
      drawThorns(m.pts, w);
    }
  }
  drawingContext.globalAlpha = 1;
  drawingContext.shadowBlur = 0;
  drawingContext.setLineDash([]);
  noStroke();
  for (const p of PLAYERS) {
    const h = A.heads[p.id];
    fill(h.color);
    circle(h.x, h.y, 7);
  }
  pop();
}

// Bonethorns: spikes along the line, alternating sides and leaning forward
function drawThorns(pts, w) {
  let carry = 6, side = 1;
  const len = 4 + w;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const L = Math.hypot(x1 - x0, y1 - y0);
    if (!L) continue;
    const ux = (x1 - x0) / L, uy = (y1 - y0) / L;
    let d = carry;
    while (d < L) {
      const bx = x0 + ux * d, by = y0 + uy * d;
      line(bx, by, bx - uy * side * len + ux * len * 0.6, by + ux * side * len + uy * len * 0.6);
      side = -side;
      d += 9;
    }
    carry = d - L;
  }
}

// ---------- the panel ----------

const form = { actor: 'P1', action: 'Move', ability: '', op: null, d: { stability: 0, openness: 0, memory: 0 } };

function buildPanel() {
  // character sheets
  $('characters').innerHTML = PLAYERS.map(p => `
    <div class="char">
      <b style="color:${p.color}">${p.name}</b> <span class="who">${p.player}</span>
      <p class="about">${p.about}</p>
      <p class="attrs">${ATTRS.map(a => `${a} +${p.attrs[a]}`).join(' · ')}</p>
      <p class="rule"><b>${p.rule.name}.</b> ${p.rule.text}</p>
      <ul>${p.abilities.map(a => `<li><b>${a.id}:</b> ${a.hint}</li>`).join('')}</ul>
    </div>`).join('');
  $('setup').open = state.events.length === 0;

  // event form
  $('actor-seg').innerHTML = [...PLAYERS, { id: WORLD_ID, name: 'World', color: WORLD_COLOR }]
    .map(p => `<button type="button" data-actor="${p.id}" style="--c:${p.color}"><i></i>${p.name}</button>`).join('');
  $('action-seg').innerHTML = ACTIONS
    .map(a => `<button type="button" data-action="${a.id}">${a.id}<small>${a.op}</small></button>`).join('');
  $('dc').innerHTML = DIFFICULTIES.map(d => `<option value="${d.v}">${d.label}</option>`).join('');
  $('dc').value = '12';
  $('deltas').innerHTML = VARS.map(v => `
    <div class="delta">
      <span>${v.name}</span>
      <button type="button" data-var="${v.id}" data-step="-1" aria-label="${v.name} down">−</button>
      <output id="d-${v.id}">0</output>
      <button type="button" data-var="${v.id}" data-step="1" aria-label="${v.name} up">+</button>
    </div>`).join('');

  $('actor-seg').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    form.actor = b.dataset.actor;
    form.ability = '';
    resetWorldResponse();
    refreshForm();
  };
  $('action-seg').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    form.action = b.dataset.action;
    $('attr').dataset.want = ACTIONS.find(a => a.id === form.action).attr;
    refreshForm();
  };
  $('ability-seg').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    form.ability = b.dataset.ability;
    refreshForm();
  };
  $('op-seg').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    form.op = b.dataset.op || null;
    const op = WORLD_OPS.find(o => o.id === form.op);
    VARS.forEach(v => { form.d[v.id] = op?.d[v.id] || 0; });
    refreshForm();
  };
  $('deltas').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    form.d[b.dataset.var] = clamp(form.d[b.dataset.var] + Number(b.dataset.step), -3, 3);
    refreshForm();
  };
  ['roll', 'dc', 'attr', 'target'].forEach(id => { $(id).oninput = refreshForm; });
  $('roll-btn').onclick = () => { $('roll').value = 1 + Math.floor(Math.random() * 20); refreshForm(); };
  $('turn-form').onsubmit = logEvent;

  $('undo').onclick = () => { state.events.pop(); saveState(); refreshAll(); };
  $('clear').onclick = () => {
    if (state.events.length && confirm(`Clear all ${state.events.length} events? Save a screenshot first if you want to keep the drawing.`)) {
      state.events = []; saveState(); refreshAll();
    }
  };
  $('event-list').onclick = e => {
    const b = e.target.closest('.del'); if (!b) return;
    state.events.splice(Number(b.dataset.i), 1);
    saveState(); refreshAll();
  };
  $('shot').onclick = () => { if (!exporting) saveOneFrame(); };
  $('frame-size').innerHTML = FRAME_DPI.map(f => `<option value="${f.dpi}">${f.label}</option>`).join('');
  $('frame-size').value = '800';
  $('frames').onclick = () => (exporting ? (exportCancelled = true) : saveAllFrames());
  $('video').onclick = () => (exporting ? (exportCancelled = true) : saveVideo());
  $('replay').onclick = () => (replayTimer ? stopReplay() : startReplay());
  $('scrub').oninput = e => {
    stopReplay();
    const v = Number(e.target.value);
    upto = v >= state.events.length ? null : v;
    renderFrame();
  };
  $('simulate').onclick = () => {
    if (state.events.length && !confirm(`Replace your ${state.events.length} logged events with a simulated ${SIM_TURNS}-turn campaign?`)) return;
    state.events = simulateCampaign(SIM_TURNS);
    $('setup').open = false;
    saveState();
    refreshAll();
  };
  $('attr').dataset.want = 'Might';
}

// ---------- simulated campaign ----------
// Plays a random campaign by the same rules: players take turns in order,
// the World acts about one event in seven, the helper +2 carries forward, and
// each character uses their own abilities about one turn in five.

const SIM_TURNS = 265;

function simulateCampaign(n) {
  const events = [];
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const weighted = pairs => {
    let r = Math.random() * pairs.reduce((s, p) => s + p[1], 0);
    for (const [v, w] of pairs) { if ((r -= w) < 0) return v; }
    return pairs[0][0];
  };
  // world responses lean back toward the middle so the variables keep moving
  const worldResponse = () => {
    const op = pick(WORLD_OPS);
    const d = { ...op.d };
    if (Math.random() < 0.6) {
      const now = worldVars(events);
      const v = VARS.map(x => x.id).sort((a, b) => Math.abs(now[b] - 5) - Math.abs(now[a] - 5) || Math.random() - 0.5)[0];
      const down = Math.random() < (now[v] > 5 ? 0.85 : now[v] < 5 ? 0.15 : 0.5);
      d[v] = (d[v] || 0) + (down ? -1 : 1);
      if (!d[v]) delete d[v];
    }
    return { op: op.id, d };
  };

  let turn = 0;
  while (events.length < n) {
    if (Math.random() < 0.14) {
      events.push({ actor: WORLD_ID, ...worldResponse(), note: '' });
      continue;
    }
    const p = PLAYERS[turn++ % PLAYERS.length];
    const action = weighted([['Move', 35], ['Decide', 20], ['Attack', 20], ['Help', 15], ['Defend', 10]]);
    const attr = Math.random() < 0.75 ? ACTIONS.find(a => a.id === action).attr : pick(ATTRS);
    const mod = p.attrs[attr];
    const roll = Math.random() < 0.15 ? null : 1 + Math.floor(Math.random() * 20);
    const dc = weighted([[8, 15], [12, 55], [16, 25], [20, 5]]);
    const helper = roll === null ? null : pendingHelp(p.id, events);
    const bonus = helper ? 2 : 0;
    const total = roll === null ? null : roll + mod + bonus;
    const ability = Math.random() < 0.2 ? pick(p.abilities) : null;
    let target;
    if (action === 'Help') target = pick(PLAYERS.filter(o => o !== p)).id;
    else if (ability?.target) target = pick(PLAYERS).id;
    const ev = {
      actor: p.id, action, target,
      roll, attr, mod, bonus, helpedBy: helper || undefined, dc, total,
      outcome: resolve(roll, total, dc),
      ability: ability ? ability.id : '',
      op: null, d: {}, note: '',
    };
    if (Math.random() < 0.2) Object.assign(ev, worldResponse());
    events.push(ev);
  }
  return events;
}

function resetWorldResponse() {
  form.op = null;
  VARS.forEach(v => { form.d[v.id] = 0; });
}

// a successful Help gives the target +2 on their next roll
function pendingHelp(pid, events = state.events) {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.actor === pid && e.roll != null) return null;
    if (e.action === 'Help' && e.target === pid && e.outcome !== 'fail') return e.actor;
  }
  return null;
}

function readRoll() {
  const t = $('roll').value.trim();
  if (t === '') return null;
  const n = Number(t);
  return Number.isInteger(n) && n >= 1 && n <= 20 ? n : NaN;
}

function resolve(roll, total, dc) {
  if (roll === null) return 'auto';
  if (roll === 20) return 'success';
  if (roll === 1) return 'fail';
  return total >= dc ? 'success' : 'fail';
}

function refreshForm() {
  const isWorld = form.actor === WORLD_ID;
  document.querySelectorAll('#actor-seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.actor === form.actor)));
  $('player-fields').hidden = isWorld;

  if (!isWorld) {
    const p = playerById(form.actor);
    document.querySelectorAll('#action-seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.action === form.action)));
    $('action-hint').textContent = ACTIONS.find(a => a.id === form.action).hint;

    // this character's two abilities
    $('ability-seg').innerHTML = [{ id: '' }, ...p.abilities]
      .map(a => `<button type="button" data-ability="${a.id}" aria-pressed="${form.ability === a.id}">${a.id || 'None'}</button>`).join('');
    const ab = abilityOf(form.actor, form.ability);
    $('ability-hint').textContent = ab ? ab.hint : '';

    // a target is needed for Help (another adventurer) or Skeleshield (anyone)
    const help = form.action === 'Help';
    const needsTarget = help || ab?.target;
    $('target-row').hidden = !needsTarget;
    $('target-label').textContent = help ? 'Helping' : 'Shielding';
    if (needsTarget) {
      const keep = $('target').value;
      const options = help ? PLAYERS.filter(o => o.id !== form.actor) : PLAYERS;
      $('target').innerHTML = options.map(o => `<option value="${o.id}">${o.name}</option>`).join('');
      if (options.some(o => o.id === keep)) $('target').value = keep;
    }

    const want = $('attr').dataset.want || $('attr').value || 'Might';
    $('attr').innerHTML = ATTRS.map(a => `<option value="${a}">${a} +${p.attrs[a]}</option>`).join('');
    $('attr').value = want;
    $('attr').dataset.want = '';

    const roll = readRoll();
    const helper = pendingHelp(form.actor);
    if (roll === null) {
      $('calc').innerHTML = 'No roll: it just works.';
    } else if (Number.isNaN(roll)) {
      $('calc').innerHTML = '';
    } else {
      const mod = p.attrs[$('attr').value], bonus = helper ? 2 : 0, total = roll + mod + bonus, dc = Number($('dc').value);
      const out = resolve(roll, total, dc);
      const nat = roll === 20 ? ' (natural 20)' : roll === 1 ? ' (natural 1)' : '';
      $('calc').innerHTML = `${roll} + ${mod} ${$('attr').value}${bonus ? ` + 2 help from ${nameOf(helper)}` : ''} = <b>${total}</b> vs ${dc} → ` +
        `<span class="${out === 'success' ? 'ok' : 'no'}">${out === 'success' ? 'Success' : 'Failure'}${nat}</span>`;
    }
    if (helper && roll === null) $('calc').innerHTML += ` ${nameOf(helper)}'s +2 is waiting for the next roll.`;
    // say when the character's own rule will fire
    const rule = ruleNote(form.actor, roll);
    if (rule) $('calc').innerHTML += `<span class="rule-note">${rule}</span>`;
  }

  const ops = isWorld ? WORLD_OPS : [{ id: '', hint: '' }, ...WORLD_OPS];
  $('op-seg').innerHTML = ops.map(o => `<button type="button" data-op="${o.id}" aria-pressed="${(form.op || '') === o.id}">${o.id || 'None'}</button>`).join('');
  $('op-seg').classList.toggle('four', isWorld);
  const op = WORLD_OPS.find(o => o.id === form.op);
  $('op-hint').textContent = op ? op.hint : isWorld ? 'What does the world do?' : 'Optional: did the world change?';
  VARS.forEach(v => { $('d-' + v.id).textContent = (form.d[v.id] > 0 ? '+' : '') + form.d[v.id]; });
  $('msg').textContent = '';
}

function ruleNote(pid, roll) {
  if (pid === 'P1') return 'Rainbow boss: her line takes a new color this turn.';
  if (pid === 'P2' && Number.isInteger(roll) && roll % 3 === 0) return `Bonethorns: ${roll} is a multiple of three, so her lines glow and smoke.`;
  if (pid === 'P3' && Number.isInteger(roll) && roll > 4) return `${roll} is larger than 4, so her line turns irregular and wavy.`;
  return '';
}

function logEvent(e) {
  e.preventDefault();
  const note = $('note').value.trim();
  const d = {};
  VARS.forEach(v => { if (form.d[v.id]) d[v.id] = form.d[v.id]; });
  let ev;

  if (form.actor === WORLD_ID) {
    if (!form.op) { $('msg').textContent = 'Choose what the world does.'; return; }
    ev = { actor: WORLD_ID, op: form.op, d, note };
  } else {
    const roll = readRoll();
    if (Number.isNaN(roll)) { $('msg').textContent = 'The d20 roll should be 1–20, or blank if no roll was needed.'; return; }
    const p = playerById(form.actor);
    const attr = $('attr').value;
    const mod = p.attrs[attr];
    const helper = roll === null ? null : pendingHelp(form.actor);
    const bonus = helper ? 2 : 0;
    const dc = Number($('dc').value);
    const total = roll === null ? null : roll + mod + bonus;
    const ab = abilityOf(form.actor, form.ability);
    ev = {
      actor: form.actor, action: form.action,
      target: form.action === 'Help' || ab?.target ? $('target').value : undefined,
      roll, attr, mod, bonus, helpedBy: helper || undefined, dc, total,
      outcome: resolve(roll, total, dc),
      ability: form.ability,
      op: form.op, d, note,
    };
  }

  state.events.push(ev);
  saveState();

  $('roll').value = '';
  $('note').value = '';
  form.ability = '';
  resetWorldResponse();
  if (form.actor !== WORLD_ID) {
    const i = PLAYERS.findIndex(p => p.id === form.actor);
    form.actor = PLAYERS[(i + 1) % PLAYERS.length].id;
  }
  refreshAll();
  $('roll').focus();
}

function refreshAll() {
  refreshForm();
  renderList();
  renderFrame();
}

// ---------- replay ----------
// `upto` is how many events are shown; null means all of them (the latest turn).

let upto = null;
let replayTimer = null;

function shownEvents() {
  return upto == null ? state.events : state.events.slice(0, upto);
}

function renderFrame() {
  renderWorld();
  renderReplay();
  redraw();
}

function renderReplay() {
  const n = state.events.length, at = upto ?? n;
  $('scrub').max = n;
  $('scrub').value = at;
  $('scrub-label').textContent = `${at} / ${n}`;
}

// Replay from the start (or resume if paused partway). A whole campaign takes about 20 seconds.
function startReplay() {
  const n = state.events.length;
  if (!n) return;
  if (upto == null) upto = 0;
  $('replay').textContent = 'Pause';
  renderFrame();
  replayTimer = setInterval(() => {
    upto++;
    if (upto >= n) { upto = null; stopReplay(); }
    renderFrame();
  }, clamp(Math.round(20000 / n), 40, 400));
}

function stopReplay() {
  if (replayTimer) clearInterval(replayTimer);
  replayTimer = null;
  $('replay').textContent = 'Replay';
}

// ---------- frames for print: 0.9375 in × 0.55 in ----------
// Every saved PNG has the frame's 75 : 44 ratio and carries its resolution
// (dpi) inside the file, so design apps (InDesign, Illustrator, Photoshop,
// Affinity) place it at exactly 0.9375 × 0.55 inches.

const FRAME_IN = { w: 0.9375, h: 0.55 };
const FRAME_DPI = [
  { dpi: 400, label: '375 × 220 px · 400 dpi' },
  { dpi: 800, label: '750 × 440 px · 800 dpi' },
  { dpi: 1600, label: '1500 × 880 px · 1600 dpi' },
];
const framePixels = dpi => [Math.round(FRAME_IN.w * dpi), Math.round(FRAME_IN.h * dpi)];

// --- PNG resolution: replace any pHYs chunk with one that says `dpi` ---
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
async function pngWithDpi(blob, dpi) {
  const src = new Uint8Array(await blob.arrayBuffer());
  const view = new DataView(src.buffer);
  const ppm = Math.round(dpi / 0.0254);           // pixels per metre
  const chunk = new Uint8Array(21);
  const cv = new DataView(chunk.buffer);
  cv.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4);         // "pHYs"
  cv.setUint32(8, ppm);
  cv.setUint32(12, ppm);
  chunk[16] = 1;                                  // unit: metre
  cv.setUint32(17, crc32(chunk.subarray(4, 17)));
  const parts = [src.subarray(0, 8)];             // PNG signature
  let i = 8;
  while (i < src.length) {
    const len = view.getUint32(i);
    const type = String.fromCharCode(...src.subarray(i + 4, i + 8));
    const end = i + 12 + len;
    if (type !== 'pHYs') parts.push(src.subarray(i, end));
    if (type === 'IHDR') parts.push(chunk);
    i = end;
  }
  return new Blob(parts, { type: 'image/png' });
}

// Draw at print resolution while the canvas keeps its size on screen,
// run `work(canvas)`, then put the screen canvas back.
const atPrintSize = (dpi, work) => atPixelSize(...framePixels(dpi), work);

async function atPixelSize(pw, ph, work) {
  const canvas = drawingContext.canvas;
  const shown = [width, height], density = pixelDensity();
  pixelDensity(1);
  resizeCanvas(pw, ph);
  canvas.style.width = shown[0] + 'px';
  canvas.style.height = shown[1] + 'px';
  try {
    return await work(canvas);
  } finally {
    pixelDensity(density);
    resizeCanvas(...atlasSize());
  }
}

const canvasPng = (canvas, dpi) =>
  new Promise(res => canvas.toBlob(res, 'image/png')).then(b => pngWithDpi(b, dpi));

function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// Save screenshot: the frame on screen, at print size
async function saveOneFrame() {
  const dpi = Number($('frame-size').value);
  const at = upto ?? state.events.length;
  const blob = await atPrintSize(dpi, async canvas => { renderFrame(); return canvasPng(canvas, dpi); });
  renderFrame();
  downloadBlob(blob, `unwritten-atlas-frame-${String(at).padStart(4, '0')}.png`);
}

// ---------- save all frames ----------
// Frame 1 (after the first event) through frame N (the whole session) as
// frame-0001.png, frame-0002.png, …
// Chrome and Edge: you pick a folder and a new "atlas-frames-…" folder is made
// inside it. Other browsers: the frames download together as one .zip.

let exporting = false;
let exportCancelled = false;

function exportFolderName() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `atlas-frames-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

function setExportStatus(text) { $('frames-status').textContent = text; }

async function saveAllFrames(dirOverride) {
  const n = state.events.length;
  if (!n) { setExportStatus('Log or simulate some events first.'); return; }
  const dpi = Number($('frame-size').value);
  const [pw, ph] = framePixels(dpi);
  const folder = exportFolderName();

  // where the frames go
  let dir = null, zip = null;
  if (dirOverride) {
    dir = await dirOverride.getDirectoryHandle(folder, { create: true });
  } else if (window.showDirectoryPicker) {
    try {
      const parent = await window.showDirectoryPicker({ id: 'atlas-frames', mode: 'readwrite' });
      dir = await parent.getDirectoryHandle(folder, { create: true });
    } catch (err) {
      if (err.name !== 'AbortError') setExportStatus(`Couldn't open that folder: ${err.message}`);
      return;
    }
  } else if (window.JSZip) {
    zip = new JSZip();
  } else {
    setExportStatus("This browser can't save to a folder. Try Chrome, or check your internet connection for the .zip fallback.");
    return;
  }

  stopReplay();
  exporting = true;
  exportCancelled = false;
  $('frames').textContent = 'Cancel';
  const lock = ['replay', 'scrub', 'shot', 'simulate', 'undo', 'clear', 'frame-size', 'video', 'video-length'];
  lock.forEach(id => { $(id).disabled = true; });

  let saved = 0;
  try {
    await atPrintSize(dpi, async canvas => {
      for (let k = 1; k <= n && !exportCancelled; k++) {
        upto = k;
        renderFrame();
        const blob = await canvasPng(canvas, dpi);
        const name = `frame-${String(k).padStart(4, '0')}.png`;
        if (dir) {
          const file = await dir.getFileHandle(name, { create: true });
          const out = await file.createWritable();
          await out.write(blob);
          await out.close();
        } else {
          zip.file(name, blob);
        }
        saved = k;
        setExportStatus(`Saving frame ${k} of ${n}…`);
      }
    });
    if (zip && saved) {
      setExportStatus('Packing the .zip…');
      downloadBlob(await zip.generateAsync({ type: 'blob' }), folder + '.zip');
    }
    const where = dir ? `the folder “${folder}”` : `${folder}.zip`;
    setExportStatus(exportCancelled
      ? `Stopped. ${saved} of ${n} frames were saved to ${where}.`
      : `Saved ${saved} frames (${pw} × ${ph} px, 0.9375 × 0.55 in) to ${where}.`);
  } catch (err) {
    setExportStatus(`Saving stopped after ${saved} frames: ${err.message}`);
  } finally {
    exporting = false;
    $('frames').textContent = 'Save all frames';
    lock.forEach(id => { $(id).disabled = false; });
    upto = null;
    renderFrame();
  }
  return saved;
}

// ---------- save the replay as an MP4 ----------
// Renders the replay frame by frame (so it never skips or stutters, however
// slow the computer) and encodes it as an H.264 MP4 with the browser's own
// video encoder. The video starts on a blank page, adds the events evenly over
// the chosen length, then holds on the finished drawing for 2 seconds.

const VIDEO_W = 1500, VIDEO_H = 880;   // 75 : 44, the same shape as the frames
const VIDEO_FPS = 30;
const VIDEO_HOLD = 2;                  // seconds on the final frame

function setVideoStatus(text) { $('video-status').textContent = text; }

async function pickVideoCodec() {
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) {
    try {
      const { supported } = await VideoEncoder.isConfigSupported({ codec, width: VIDEO_W, height: VIDEO_H, bitrate: 10_000_000, framerate: VIDEO_FPS });
      if (supported) return codec;
    } catch (_) { /* try the next profile */ }
  }
  return null;
}

async function saveVideo() {
  const n = state.events.length;
  if (!n) { setVideoStatus('Log or simulate some events first.'); return; }
  if (!window.Mp4Muxer) { setVideoStatus("The MP4 tool didn't load. Check your internet connection and reload the page."); return; }
  if (!window.VideoEncoder) { setVideoStatus("This browser can't make MP4 files. Try Chrome or Edge."); return; }
  const codec = await pickVideoCodec();
  if (!codec) { setVideoStatus("This browser can't encode H.264 video. Try Chrome or Edge."); return; }

  const seconds = Number($('video-length').value);
  const playFrames = seconds * VIDEO_FPS;
  const total = playFrames + VIDEO_HOLD * VIDEO_FPS;

  stopReplay();
  exporting = true;
  exportCancelled = false;
  $('video').textContent = 'Cancel';
  const lock = ['replay', 'scrub', 'shot', 'simulate', 'undo', 'clear', 'frames', 'frame-size', 'video-length'];
  lock.forEach(id => { $(id).disabled = true; });

  const muxer = new Mp4Muxer.Muxer({
    target: new Mp4Muxer.ArrayBufferTarget(),
    video: { codec: 'avc', width: VIDEO_W, height: VIDEO_H, frameRate: VIDEO_FPS },
    fastStart: 'in-memory',
  });
  let encodeError = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: e => { encodeError = e; },
  });
  encoder.configure({ codec, width: VIDEO_W, height: VIDEO_H, bitrate: 10_000_000, framerate: VIDEO_FPS });

  try {
    await atPixelSize(VIDEO_W, VIDEO_H, async canvas => {
      let shownAt = -1;
      for (let f = 0; f < total && !exportCancelled; f++) {
        if (encodeError) throw encodeError;
        // which event this video frame shows: 0 (blank) at the start, all n at the end
        const at = Math.min(n, Math.floor((f * n) / (playFrames - 1)));
        if (at !== shownAt) { upto = at; renderFrame(); shownAt = at; }
        const frame = new VideoFrame(canvas, { timestamp: Math.round((f * 1e6) / VIDEO_FPS), duration: Math.round(1e6 / VIDEO_FPS) });
        encoder.encode(frame, { keyFrame: f % (VIDEO_FPS * 2) === 0 });
        frame.close();
        while (encoder.encodeQueueSize > 8) await new Promise(r => setTimeout(r, 5));
        if (f % 15 === 0) {
          setVideoStatus(`Making the video… ${Math.round((100 * f) / total)}%`);
          await new Promise(r => setTimeout(r, 0));   // let the page update
        }
      }
    });
    await encoder.flush();
    if (encodeError) throw encodeError;
    if (exportCancelled) {
      setVideoStatus('Stopped. No video was saved.');
    } else {
      muxer.finalize();
      downloadBlob(new Blob([muxer.target.buffer], { type: 'video/mp4' }), `unwritten-atlas-replay-${n}-events.mp4`);
      setVideoStatus(`Saved a ${seconds + VIDEO_HOLD}-second MP4 (${VIDEO_W} × ${VIDEO_H}, ${VIDEO_FPS} fps).`);
    }
  } catch (err) {
    setVideoStatus(`The video stopped: ${err.message}`);
  } finally {
    if (encoder.state !== 'closed') encoder.close();
    exporting = false;
    $('video').textContent = 'Save MP4';
    lock.forEach(id => { $(id).disabled = false; });
    upto = null;
    renderFrame();
  }
}

function renderWorld() {
  const w = worldVars(shownEvents());
  $('world').innerHTML = VARS.map(v => {
    const val = w[v.id];
    const tag = val >= 7 ? 'high' : val <= 3 ? 'low' : '';
    return `<div class="meter">
      <span>${v.name}</span>
      <span class="bar"><span style="width:${val * 10}%"></span></span>
      <span class="val">${val}</span>
      <span class="tag">${tag}</span>
    </div>`;
  }).join('');
}

function deltaText(d) {
  return VARS.filter(v => d?.[v.id]).map(v => `${v.short}${d[v.id] > 0 ? '+' : '−'}${Math.abs(d[v.id])}`).join(' ');
}

function renderList() {
  $('count').textContent = state.events.length ? `${state.events.length}` : '';
  if (!state.events.length) {
    $('event-list').innerHTML = '<li class="empty">No events yet.</li>';
    return;
  }
  $('event-list').innerHTML = state.events.map((ev, i) => {
    let what, result = '';
    if (ev.actor === WORLD_ID) {
      what = `<b style="color:${WORLD_COLOR}">World</b> ${ev.op}`;
    } else {
      const showTarget = ev.target && (ev.action === 'Help' || abilityOf(ev.actor, ev.ability)?.target);
      what = `<b style="color:${colorOf(ev.actor)}">${nameOf(ev.actor)}</b> ${ev.action}` +
        `${ev.ability ? ` <span class="ab">★ ${escapeHtml(ev.ability)}</span>` : ''}` +
        `${showTarget ? ' → ' + nameOf(ev.target) : ''}`;
      result = ev.roll == null
        ? '<span class="res">–</span>'
        : `<span class="res ${ev.outcome === 'success' ? 'ok' : 'no'}" title="d20 ${ev.roll} + ${ev.mod}${ev.bonus ? ' + 2' : ''} vs ${ev.dc}">${ev.total}/${ev.dc}</span>`;
      if (ev.op) what += ` · ${ev.op}`;
    }
    const world = deltaText(ev.d);
    return `<li>
      <span class="n">${i + 1}</span>
      <span>${what}${world ? ` <span class="wd">${world}</span>` : ''}${ev.note ? `<span class="note">${escapeHtml(ev.note)}</span>` : ''}</span>
      ${result || '<span></span>'}
      <button type="button" class="del" data-i="${i}" aria-label="Delete event ${i + 1}">×</button>
    </li>`;
  }).reverse().join('');
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// ---------- keep the session if the page is refreshed ----------

function saveState() {
  // any change to the log ends a replay and jumps back to the latest turn
  stopReplay();
  upto = null;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (_) { /* storage blocked */ }
}

function loadState() {
  const fresh = { events: [] };
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (raw && Array.isArray(raw.events)) fresh.events = raw.events.filter(e => e && (e.actor === WORLD_ID || playerById(e.actor)));
    return fresh;
  } catch (_) {
    return fresh;
  }
}
