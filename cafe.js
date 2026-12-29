// Café dishes and the pouring effects (coffee, milk, ice, sugar, syrup).
// Each pouring dish is complete when idle (p = 0). While p runs 0..1 it is
// built up again from empty, step by step.
import * as THREE from 'three';
import {
  builders, rnd, mat, glass, add, grp, cyl, sph, box, torus, lathe, tube, blob, plate, scatter,
  particles, steam, burst, hopper, sausageLink,
} from './dishes.js';

const { PI, sin, cos, abs, min, max, sign } = Math;
const TAU = PI * 2;
const clamp01 = (v) => max(0, min(1, v));
// Progress of one step that runs from a to b.
const step = (p, a, b) => clamp01((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const both = { side: THREE.DoubleSide };

// A material of its own, so its colour can change during a pour.
const own = (color, rough = 0.2, opacity = 1) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });

// ---------- pouring tools ----------
// A small jug that tips over and sends a stream down to (x, surfaceY, z).
function jug(parent, color, { x = 0, z = 0, height = 2.35, side = 1, width = 0.055 } = {}) {
  const g = grp(parent, x + side * 0.55, height, z);
  const tip = grp(g);
  const steel = mat(0xd5dae0, 0.22, { metalness: 0.9, side: THREE.DoubleSide });
  add(tip, lathe([[0, -0.3], [0.27, -0.3], [0.3, -0.05], [0.22, 0.22], [0.27, 0.32]], 32), steel);
  add(tip, torus(0.17, 0.035), steel, side * 0.3, 0);
  add(tip, cyl(0.21, 0.21, 0.02, 24), mat(color, 0.15), 0, 0.2);
  const stream = add(parent, cyl(width, width * 0.75, 1, 12), mat(color, 0.12), x, 0, z);
  const drops = particles(parent, 10, color, 0.11);
  g.visible = stream.visible = false;

  // q: 0..1 over the whole pour. surfaceY: where the stream lands.
  return (q, surfaceY, t) => {
    const active = q > 0 && q < 1;
    g.visible = active;
    const flowing = q > 0.18 && q < 0.85;
    stream.visible = flowing;
    drops.forEach((d, i) => {
      const u = d.userData, life = (t * 3 + u.o) % 1;
      d.position.set(x + cos(u.a) * life * 0.25, surfaceY + sin(life * PI) * 0.22, z + sin(u.a) * life * 0.25);
      d.material.opacity = flowing ? 1 - life : 0;
    });
    if (!active) return;
    const inOut = min(1, q / 0.18, (1 - q) / 0.15);
    g.scale.setScalar(max(0.01, inOut));
    tip.rotation.z = side * step(q, 0.02, 0.2) * (1 - step(q, 0.85, 0.98)) * 1.15;
    const top = height - 0.02;
    const head = step(q, 0.18, 0.3), tail = step(q, 0.75, 0.85);
    const from = lerp(top, surfaceY, tail), to = lerp(top, surfaceY, head);
    stream.scale.set(1 + sin(t * 24) * 0.12, max(0.001, from - to), 1 + cos(t * 19) * 0.12);
    stream.position.set(x + sin(t * 17) * 0.008, (from + to) / 2, z);
  };
}

// Things that fall into the cup or glass: sugar cubes, ice, cookies...
// home = [x, y, z] where each piece rests. splash colour is optional.
function dropper(parent, pieces, { splash, from = 2.7, vanish = false } = {}) {
  const home = pieces.map((m) => ({ p: m.position.clone(), r: m.rotation.clone() }));
  const drops = splash ? particles(parent, 14, splash, 0.1) : [];
  if (vanish) pieces.forEach((m) => (m.visible = false));
  return (p, a, b) => {
    let hit = 0, at = null;
    const slot = (b - a) / pieces.length;
    pieces.forEach((m, i) => {
      const q = p > 0 ? step(p, a + i * slot, a + i * slot + slot * 1.4) : 1;
      const h = home[i];
      m.visible = q > 0 && !(vanish && q >= 1);
      m.position.set(h.p.x, lerp(from, h.p.y, q * q), h.p.z);
      m.rotation.set(h.r.x + (1 - q) * 4, h.r.y + (1 - q) * 3, h.r.z);
      const after = p > 0 ? step(p, a + i * slot + slot * 1.4, a + i * slot + slot * 2.6) : 0;
      if (after > 0 && after < 1) { hit = after; at = h.p; }
    });
    drops.forEach((d) => {
      const u = d.userData;
      if (!at) { d.material.opacity = 0; return; }
      d.position.set(at.x + cos(u.a) * hit * (0.2 + u.r * 0.35), at.y + sin(hit * PI) * u.v * 0.4, at.z + sin(u.a) * hit * (0.2 + u.r * 0.35));
      d.material.opacity = 1 - hit;
    });
  };
}

// Falling grains (sugar, spice, seasoning).
function sprinkle(parent, color, { y = 2.4, to = 0.8, radius = 0.45, size = 0.07, n = 40 } = {}) {
  const list = particles(parent, n, color, size);
  return (q, t) => {
    for (const s of list) {
      const u = s.userData, life = (t * 1.6 * u.v + u.o) % 1;
      s.position.set(cos(u.a) * u.r * radius, lerp(y, to, life), sin(u.a) * u.r * radius);
      s.material.opacity = q > 0 && q < 1 ? min(1, sin(q * PI) * 2) : 0;
    }
  };
}

function swirlCream(parent, y, r = 0.45) {
  const g = grp(parent, 0, y);
  const white = mat(0xfffaf0, 0.55);
  [[r, 0], [r * 0.75, 0.15], [r * 0.5, 0.29], [r * 0.27, 0.4]].forEach(([s, h], i) => {
    const ring = add(g, torus(s * 0.75, s * 0.33), white, 0, h);
    ring.rotation.set(PI / 2 + 0.08, 0, i);
  });
  add(g, new THREE.ConeGeometry(r * 0.22, r * 0.55, 20), white, 0, 0.55);
  return g;
}
const grow = (node, q) => {
  node.visible = q > 0.001;
  node.scale.setScalar(max(0.001, q < 1 ? q * (1 + sin(q * PI) * 0.25) : 1));
};

function cookie(parent, x, y, z) {
  const c = grp(parent, x, y, z);
  const dark = mat(0x1c100b, 0.7);
  for (const h of [-0.055, 0.055]) add(c, cyl(0.19, 0.19, 0.055, 28), dark, 0, h);
  add(c, cyl(0.17, 0.17, 0.05, 28), mat(0xfbf3e4, 0.5));
  add(c, torus(0.12, 0.012), dark, 0, 0.085).rotation.x = PI / 2;
  return c;
}

// ---------- hot drinks ----------
// shape: profile of the vessel. inner(y): its inside radius at height y.
const VESSELS = {
  espresso: { profile: [[0, 0], [0.34, 0], [0.5, 0.2], [0.58, 0.68], [0.52, 0.69], [0.45, 0.24], [0, 0.1]], lo: 0.14, hi: 0.6, r: [0.4, 0.515], handle: [0.6, 0.38, 0.19] },
  cup: { profile: [[0, 0], [0.5, 0], [0.78, 0.3], [0.9, 0.95], [0.83, 0.96], [0.71, 0.34], [0, 0.11]], lo: 0.16, hi: 0.88, r: [0.6, 0.82], handle: [0.93, 0.56, 0.29] },
  mug: { profile: [[0, 0], [0.6, 0], [0.66, 0.08], [0.69, 1.3], [0.62, 1.31], [0.59, 0.14], [0, 0.12]], lo: 0.17, hi: 1.2, r: [0.57, 0.615], handle: [0.7, 0.68, 0.34] },
  kulhad: { profile: [[0, 0], [0.36, 0], [0.5, 0.3], [0.62, 1.05], [0.55, 1.06], [0.44, 0.34], [0, 0.12]], lo: 0.18, hi: 0.96, r: [0.38, 0.54], handle: null },
  glass: { profile: null, lo: 0.1, hi: 1.12, r: [0.44, 0.53], handle: null },
};

builders.hot = (g, o) => {
  const v = VESSELS[o.vessel || 'cup'];
  const saucer = !['mug', 'glass'].includes(o.vessel);
  if (saucer) plate(g, o.vessel === 'espresso' ? 1.0 : 1.3, o.vessel === 'kulhad' ? 0x8a5a3a : 0xf7f3ec);
  else add(g, cyl(1.0, 1.0, 0.08), mat(0xa9713c, 0.7), 0, 0.04);
  const cup = grp(g, 0, saucer ? 0.1 : 0.09);
  const china = mat(o.china || 0xf7f3ec, o.vessel === 'kulhad' ? 0.85 : 0.16, both);
  if (o.vessel === 'glass') {
    add(cup, cyl(0.58, 0.47, 1.3, 48, true), glass(), 0, 0.66);
    add(cup, torus(0.58, 0.02), mat(0xffffff, 0.05, { transparent: true, opacity: 0.6 }), 0, 1.31).rotation.x = PI / 2;
    add(cup, cyl(0.47, 0.47, 0.06), glass(), 0, 0.04);
  } else {
    add(cup, lathe(v.profile), china);
    if (v.handle) add(cup, torus(v.handle[2], v.handle[2] * 0.27), china, v.handle[0], v.handle[1]);
  }

  // The drink: a surface disc (china hides the rest) or a full column (glass).
  const liquid = own(o.color, 0.18, o.vessel === 'glass' ? 0.82 : 1);
  const column = o.vessel === 'glass'
    ? add(cup, cyl(1, 0.86, 1), liquid)
    : add(cup, cyl(1, 1, 0.025, 48), liquid);
  const radius = (y) => lerp(v.r[0], v.r[1], step(y, v.lo, v.hi));
  const setLevel = (amount) => {
    const y = lerp(v.lo, v.hi, amount), r = radius(y) - 0.008;
    column.visible = amount > 0.01;
    if (o.vessel === 'glass') {
      column.scale.set(r, max(0.001, y - v.lo), r);
      column.position.y = (y + v.lo) / 2;
    } else {
      column.scale.set(r, 1, r);
      column.position.y = y;
    }
    return y;
  };

  const surface = grp(cup, 0, v.hi + 0.016);
  const R = v.r[1];
  if (o.foam) add(surface, blob(R * 0.97, 0.035, 0.012, 9), mat(o.foam, 0.6));
  if (o.art) {
    const s = new THREE.Shape();
    s.moveTo(0, -0.5);
    s.bezierCurveTo(-0.9, 0.05, -0.45, 0.7, 0, 0.26);
    s.bezierCurveTo(0.45, 0.7, 0.9, 0.05, 0, -0.5);
    const art = add(surface, new THREE.ShapeGeometry(s, 24), mat(o.art, 0.45), 0, 0.022);
    art.rotation.x = -PI / 2;
    art.scale.setScalar(R * 0.85);
  }
  if (o.dust) scatter(surface, 45, R * 0.55, 0.03, sph(0.018, 6, 4), mat(o.dust, 0.8), false);
  if (o.cream) swirlCream(surface, 0.04, R * 0.8);
  if (o.marsh) {
    for (let i = 0; i < 6; i++) add(surface, cyl(0.11, 0.11, 0.13, 16), mat(0xffeef0, 0.7), cos(i) * R * 0.55, 0.07, sin(i * 1.4) * R * 0.55).rotation.set(rnd(0, 1), 0, rnd(0, 1));
  }
  if (o.choc) for (let i = -2; i <= 2; i++) add(surface, box(R * 1.4, 0.015, 0.025), mat(0x35160a, 0.15), 0, o.cream ? 0.42 - abs(i) * 0.08 : 0.04, i * R * 0.22).rotation.y = i * 0.35;

  // Extras beside the cup.
  if (o.beans) {
    for (let i = 0; i < 5; i++) {
      const b = add(g, sph(0.11), mat(0x4a2411, 0.35), -0.95 + i * 0.14, 0.2, 0.55 + (i % 2) * 0.2);
      b.scale.set(1.3, 0.7, 0.9);
      b.rotation.y = i;
    }
  }
  if (o.spices) {
    for (let i = 0; i < 2; i++) add(g, cyl(0.055, 0.055, 0.75, 12), mat(0x8a4b22, 0.7), -0.85, 0.17 + i * 0.03, 0.45 + i * 0.16).rotation.set(0, 0.4 + i * 0.3, PI / 2);
    for (let i = 0; i < 5; i++) add(g, sph(0.075), mat(0x9bb36a, 0.7), 0.7 + i * 0.1, 0.17, 0.75 - (i % 2) * 0.13).scale.y = 1.4;
  }

  // Sugar cubes sink into the drink and dissolve.
  const cubes = Array.from({ length: o.sugar || 0 }, (_, i) => {
    const m = add(cup, box(0.17, 0.17, 0.17), mat(0xffffff, 0.5), (i - (o.sugar - 1) / 2) * 0.22, v.hi - 0.12, (i % 2) * 0.14 - 0.07);
    m.rotation.set(rnd(0, 1), rnd(0, 1), 0);
    return m;
  });
  const sugar = cubes.length ? dropper(cup, cubes, { splash: o.milk || o.color, vanish: true, from: 2.4 }) : null;

  const spoon = grp(cup, 0, v.hi);
  const steel = mat(0xdde1e6, 0.2, { metalness: 1 });
  add(spoon, cyl(0.035, 0.035, 1.25, 10), steel, 0, 0.5);
  add(spoon, sph(0.13), steel, 0, -0.14).scale.set(1, 1.2, 0.35);
  spoon.visible = false;

  const poured = cup.position.y;
  const main = jug(g, o.color, { side: -1, height: poured + v.hi + 1.05 });
  const milk = o.milk ? jug(g, o.milk, { side: 1, height: poured + v.hi + 1.05 }) : null;
  const vapour = steam(g, poured + v.hi + 0.1, v.r[1] * 0.6);
  const mixed = new THREE.Color(o.mixed || o.milk || o.color);
  const base = new THREE.Color(o.color);

  return {
    group: g,
    duration: 6200,
    room: 0.3,
    hint: o.milk ? 'Tap to pour again: coffee, milk, sugar'.replace('coffee', o.pourName || 'coffee') : 'Tap to pour again',
    anim(t, p) {
      const on = p > 0;
      const q1 = on ? step(p, 0.02, 0.42) : 0;
      const q2 = on && milk ? step(p, 0.36, 0.66) : 0;
      const first = step(q1, 0.3, 0.85), second = step(q2, 0.3, 0.85);
      const amount = on ? (milk ? first * 0.55 + second * 0.45 : first) : 1;
      const y = setLevel(amount);
      liquid.color.copy(base).lerp(mixed, on ? second : 1);
      main(q1, poured + max(v.lo, y), t);
      milk?.(q2, poured + max(v.lo, y), t);
      sugar?.(on ? p : 1.5, 0.62, 0.74);
      const stir = on ? step(p, 0.73, 0.88) : 0;
      spoon.visible = stir > 0 && stir < 1;
      if (spoon.visible) {
        const a = stir * TAU * 4, lift = 1 - min(1, stir / 0.15, (1 - stir) / 0.15);
        spoon.position.set(cos(a) * v.r[1] * 0.45, v.hi + lift * 1.2, sin(a) * v.r[1] * 0.45);
        spoon.rotation.set(sin(a) * -0.28, 0, cos(a) * -0.28);
      }
      grow(surface, on ? step(p, 0.86, 0.98) : 1);
      surface.rotation.y = on ? (1 - step(p, 0.86, 1)) * 4 : 0;
      vapour(t, on ? step(p, 0.5, 0.9) : 0.25);
    },
  };
};

// ---------- cold drinks ----------
builders.cold = (g, o) => {
  add(g, cyl(1.05, 1.05, 0.07), mat(0xa9713c, 0.75), 0, 0.035);
  add(g, cyl(0.68, 0.54, 1.95, 48, true), glass(), 0, 1.07);
  add(g, cyl(0.54, 0.54, 0.08), glass(), 0, 0.12);
  add(g, torus(0.68, 0.022), mat(0xffffff, 0.05, { transparent: true, opacity: 0.65 }), 0, 2.05).rotation.x = PI / 2;

  const liquid = own(o.color, 0.12, o.clear ? 0.55 : 0.93);
  const column = add(g, cyl(0.55, 0.515, 1), liquid);
  const base = new THREE.Color(o.color), mixed = new THREE.Color(o.mixed || o.color);

  const ice = Array.from({ length: o.ice ?? 5 }, (_, i) => {
    const m = add(g, box(0.3, 0.3, 0.3), mat(0xe8f7ff, 0.03, { transparent: true, opacity: 0.6, depthWrite: false }),
      cos(i * 2.4) * 0.22, 0.95 + i * 0.22, sin(i * 2.4) * 0.22);
    m.rotation.set(rnd(0, 1.5), rnd(0, 1.5), rnd(0, 1));
    return m;
  });
  const dropIce = dropper(g, ice, { splash: o.clear ? 0xffffff : o.color, from: 3.1 });

  const top = 1.78;
  const cream = o.cream ? swirlCream(g, top + 0.02, 0.6) : null;
  if (cream && o.drizzle) {
    for (let i = -2; i <= 2; i++) add(cream, box(0.62 - abs(i) * 0.1, 0.022, 0.03), mat(o.drizzle, 0.15), 0, 0.42 - abs(i) * 0.09, i * 0.13).rotation.y = i * 0.5;
  }
  const extras = [];
  if (o.oreo) extras.push(cookie(g, -0.28, 2.5, 0.12), cookie(g, 0.25, 2.62, -0.1));
  extras.forEach((c, i) => c.rotation.set(0.9, 0, i ? -0.5 : 0.6));
  const dropExtras = extras.length ? dropper(g, extras, { from: 3.4 }) : null;

  const rim = grp(g, -0.64, 2.06);
  if (o.lemon) {
    add(rim, cyl(0.36, 0.36, 0.07), mat(0xf4d03f, 0.4)).rotation.x = PI / 2;
    add(rim, cyl(0.3, 0.3, 0.085), mat(0xfff59d, 0.3)).rotation.x = PI / 2;
    for (let i = 0; i < 6; i++) add(rim, box(0.56, 0.018, 0.095), mat(0xffffff, 0.4)).rotation.z = (i * PI) / 6;
  }
  const mint = grp(g, 0.18, top + 0.06, 0.2);
  if (o.mint) {
    for (let i = 0; i < 5; i++) {
      const leaf = add(mint, sph(0.15), mat(0x2e9e44, 0.55), cos(i * 1.3) * 0.14, i * 0.025, sin(i * 1.3) * 0.14);
      leaf.scale.set(1.4, 0.2, 0.8);
      leaf.rotation.y = -i * 1.3;
    }
  }
  if (o.beans) for (let i = 0; i < 5; i++) add(g, sph(0.1), mat(0x4a2411, 0.35), -0.85 + i * 0.13, 0.14, 0.62 + (i % 2) * 0.16).scale.set(1.3, 0.7, 0.9);

  const straw = grp(g, 0.24, 1.6, -0.08);
  add(straw, cyl(0.055, 0.055, 2.2, 16), mat(o.straw || 0x2b2d6e, 0.3));
  straw.rotation.z = -0.22;

  const cubes = o.sugar ? [0, 1, 2].map((i) => add(g, box(0.15, 0.15, 0.15), mat(0xffffff, 0.5), (i - 1) * 0.2, 1.2, 0.1)) : [];
  const sugar = cubes.length ? dropper(g, cubes, { splash: 0xffffff, vanish: true, from: 3 }) : null;

  const main = jug(g, o.pour || o.color, { side: -1, height: 2.85, width: 0.065 });
  const second = o.second ? jug(g, o.second, { side: 1, height: 2.85 }) : null;
  const bubbles = particles(g, o.fizz ? 34 : 12, 0xffffff, 0.07);

  return {
    group: g,
    duration: 6200,
    room: 0.22,
    hint: 'Tap to pour again over ice',
    anim(t, p) {
      const on = p > 0;
      dropIce(on ? p : 1.5, 0.02, 0.24);
      const q1 = on ? step(p, 0.24, 0.6) : 0;
      const q2 = on && second ? step(p, 0.52, 0.76) : 0;
      const a = step(q1, 0.3, 0.85), b = step(q2, 0.3, 0.85);
      const amount = on ? (second ? a * 0.65 + b * 0.35 : a) : 1;
      const h = max(0.001, amount * (top - 0.18));
      column.visible = amount > 0.01;
      column.scale.set(1 + amount * 0.09, h, 1 + amount * 0.09);
      column.position.y = 0.17 + h / 2;
      liquid.color.copy(base).lerp(mixed, on ? b : 1);
      main(q1, 0.18 + h, t);
      second?.(q2, 0.18 + h, t);
      if (on) ice.forEach((m, i) => { if (p > 0.3 && p < 0.9) m.position.y += sin(t * 5 + i) * 0.03; });
      sugar?.(on ? p : 1.5, 0.6, 0.72);
      if (cream) grow(cream, on ? step(p, 0.74, 0.86) : 1);
      dropExtras?.(on ? p : 1.5, 0.84, 0.92);
      const s = on ? step(p, 0.78, 0.9) : 1;
      straw.visible = s > 0;
      straw.position.y = 1.6 + (1 - s) * 1.8;
      grow(rim, on ? step(p, 0.84, 0.94) : 1);
      grow(mint, on ? step(p, 0.86, 0.96) : 1);
      for (const bubble of bubbles) {
        const u = bubble.userData, life = (t * (o.fizz ? 0.55 : 0.18) * u.v + u.o) % 1;
        bubble.position.set(cos(u.a) * u.r * 0.45, 0.2 + life * h, sin(u.a) * u.r * 0.45);
        bubble.material.opacity = amount > 0.1 ? 0.75 : 0;
      }
    },
  };
};

// ---------- pouring sauce over desserts ----------
function withSauce(dish, color, { y = 1.0, spread = 0.62, x = 0, z = 0 } = {}) {
  const g = dish.group;
  const puddle = grp(g, x, y, z);
  const sauce = mat(color, 0.1);
  add(puddle, blob(spread, 0.035, 0.22, 6), sauce);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9, len = 0.14 + (i % 3) * 0.09;
    add(puddle, new THREE.CapsuleGeometry(0.045, len, 4, 10), sauce, cos(a) * spread * 0.95, -len / 2, sin(a) * spread * 0.95);
  }
  const pour = jug(g, color, { x, z, side: -1, height: y + 1.15, width: 0.05 });
  const inner = dish.anim;
  return {
    group: g,
    duration: 4800,
    room: 0.22,
    hint: 'Tap to pour the sauce',
    anim(t, p, k) {
      inner(t, 0, 0);
      const on = p > 0;
      const q = on ? step(p, 0.08, 0.72) : 0;
      grow(puddle, on ? step(q, 0.28, 0.9) : 1);
      puddle.scale.y = 1;
      pour(q, y + 0.02, t);
    },
  };
}

// ---------- desserts ----------
builders.brownie = (g) => {
  plate(g);
  const choc = mat(0x3d1f0f, 0.75), crust = mat(0x52301a, 0.55);
  [[-0.32, 0.3, 0.05, 0.15], [0.3, 0.3, -0.18, -0.3], [0, 0.65, -0.06, 0.45]].forEach(([x, y, z, r]) => {
    const b = grp(g, x, y, z);
    add(b, box(0.75, 0.34, 0.75), choc);
    add(b, box(0.76, 0.04, 0.76), crust, 0, 0.18);
    scatter(b, 10, 0.3, 0.2, box(0.08, 0.05, 0.06), mat(0xc99a5b, 0.7));
    b.rotation.y = r;
  });
  add(g, sph(0.32, 32, 20), mat(0xf8e7b8, 0.7), 0.72, 0.42, 0.55);
  const vapour = steam(g, 0.9, 0.4);
  return withSauce({ group: g, anim: (t) => vapour(t, 0.3) }, 0x2a0f04, { y: 0.87, spread: 0.36, z: -0.06 });
};

builders.chococake = (g) => withSauce(builders.cake(g), 0x2a0f04, { y: 0.96, spread: 0.6 });

builders.sundae = (g) => withSauce(builders.icecream(g), 0x3a1606, { y: 2.24, spread: 0.3 });

builders.cheesecake = (g) => {
  plate(g);
  const slice = grp(g, 0, 0.12, -0.75);
  const wedge = (r, h) => new THREE.CylinderGeometry(r, r, h, 24, 1, false, -0.46, 0.92);
  const layers = [[1.6, 0.14, 0xb9813f, 0.09], [1.58, 0.44, 0xfbe7b0, 0.38], [1.59, 0.06, 0xc0142f, 0.63]];
  for (const [r, h, c, y] of layers) {
    add(slice, wedge(r, h), mat(c, c === 0xc0142f ? 0.12 : 0.65), 0, y);
    for (const side of [-1, 1]) add(slice, box(0.02, h, r), mat(c, 0.65), sin(side * 0.459) * r / 2, y, cos(side * 0.459) * r / 2).rotation.y = side * 0.459;
  }
  for (const [x, z] of [[-0.28, 1.25], [0.25, 1.15], [0, 0.85]]) {
    add(slice, sph(0.14), mat(0xd81b35, 0.2), x, 0.76, z).scale.y = 1.15;
    add(slice, sph(0.06), mat(0x2f8f2f), x, 0.91, z).scale.set(1.5, 0.3, 1.5);
  }
  return withSauce({ group: g, anim: () => {} }, 0xb00f28, { y: 0.8, spread: 0.3, z: 0.25 });
};

builders.waffles = (g) => {
  plate(g, 1.55);
  const dough = mat(0xe2a24a, 0.6), edge = mat(0xf0b85c, 0.55);
  [[0, 0.24, 0], [0.08, 0.47, 0.35]].forEach(([x, y, r]) => {
    const w = grp(g, x, y, 0);
    add(w, box(1.45, 0.12, 1.45), dough);
    for (let i = -2; i <= 2; i++) {
      add(w, box(0.09, 0.09, 1.45), edge, i * 0.34, 0.08);
      add(w, box(1.45, 0.09, 0.09), edge, 0, 0.08, i * 0.34);
    }
    w.rotation.y = r;
  });
  const fruit = [[-0.5, 0.3], [0.52, -0.35], [0.45, 0.42], [-0.35, -0.48]].map(([x, z], i) => add(g, sph(0.14), mat(i % 2 ? 0x3d2a7a : 0xd81b45, 0.2), x, 0.66, z));
  const hop = hopper(fruit);
  const sugar = sprinkle(g, 0xffffff, { to: 0.7, radius: 0.7 });
  const dish = withSauce({ group: g, anim: () => hop(0) }, 0xb96a06, { y: 0.63, spread: 0.45 });
  const inner = dish.anim;
  dish.hint = 'Tap for syrup and sugar';
  dish.anim = (t, p, k) => {
    inner(t, p, k);
    hop(step(p, 0.68, 0.95));
    sugar(step(p, 0.65, 0.98), t);
  };
  return dish;
};

builders.pancakes = (g) => {
  plate(g);
  for (let i = 0; i < 4; i++) {
    add(g, blob(0.85 - i * 0.015, 0.15, 0.025, 7), mat(0xe8ae58, 0.65), rnd(-0.05, 0.05), 0.22 + i * 0.165, rnd(-0.05, 0.05));
    add(g, cyl(0.78, 0.78, 0.155, 48), mat(0xc9822f, 0.55), 0, 0.22 + i * 0.165).scale.set(1, 0.9, 1);
  }
  const butter = add(g, box(0.28, 0.13, 0.28), mat(0xffe27a, 0.3), 0.05, 0.92, 0);
  butter.rotation.y = 0.5;
  return withSauce({ group: g, anim: () => {} }, 0xa65a05, { y: 0.8, spread: 0.55 });
};

// ---------- snacks ----------
function lump(parent, r, color, bumps, x, y, z) {
  const geo = sph(r, 20, 14);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const a = pos.getX(i) / r, b = pos.getY(i) / r, c = pos.getZ(i) / r;
    const s = 1 + bumps * sin(a * 7 + x * 9) * sin(b * 8 + z * 7) * sin(c * 6 + 1);
    pos.setXYZ(i, a * r * s, b * r * s, c * r * s);
  }
  geo.computeVertexNormals();
  return add(parent, geo, mat(color, 0.75), x, y, z);
}
function dip(g, color, x = 0.95, z = 0.55) {
  add(g, cyl(0.3, 0.23, 0.22), mat(0xf7f3ec, 0.2), x, 0.24, z);
  add(g, cyl(0.26, 0.26, 0.03), mat(color, 0.2), x, 0.35, z);
}
const snack = (g, pieces, hint, extra) => {
  const hop = hopper(pieces), vapour = steam(g, 0.55, 0.7);
  return { group: g, hint, anim(t, p, k) { hop(p); extra?.(t, p, k); vapour(t, k + 0.2); } };
};

builders.peri = (g) => {
  const fries = builders.fries(g);
  const spice = sprinkle(g, 0xe8391a, { y: 2.9, to: 1.4, radius: 0.6, size: 0.09, n: 55 });
  const inner = fries.anim;
  scatter(g, 70, 0.34, 1.75, sph(0.018, 6, 4), mat(0xd62f12, 0.6), false).forEach((m) => (m.position.x -= 0.15));
  return { group: g, hint: 'Tap to shake on the peri peri', anim(t, p, k) { inner(t, p, k); spice(p, t); } };
};
builders.nuggets = (g) => {
  plate(g);
  const list = [[-0.55, -0.2], [0, -0.45], [0.5, -0.3], [-0.35, 0.3], [0.2, 0.15], [-0.1, -0.05]].map(([x, z], i) => {
    const m = lump(g, 0.3, 0xd9922b, 0.13, x, i === 5 ? 0.52 : 0.27, z);
    m.scale.set(1.15, 0.68, 0.92);
    m.rotation.y = i * 1.7;
    return m;
  });
  dip(g, 0xb3160f);
  return snack(g, list, 'Tap to toss the nuggets');
};
builders.cheeseballs = (g) => {
  plate(g);
  const list = [[-0.5, 0.29, -0.2], [0.05, 0.29, -0.45], [0.55, 0.29, -0.15], [-0.2, 0.29, 0.3], [0.33, 0.29, 0.28], [0.04, 0.68, -0.08]].map(([x, y, z]) => lump(g, 0.27, 0xf0a829, 0.06, x, y, z));
  dip(g, 0xf6e7b0);
  return snack(g, list, 'Tap to bounce the cheese balls');
};
builders.pakoda = (g) => {
  plate(g);
  const list = [];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.2, d = i < 7 ? 0.62 : 0.24;
    const m = lump(g, 0.25, i % 2 ? 0xc98a1d : 0xd9a02a, 0.45, cos(a) * d, i < 7 ? 0.27 : 0.55, sin(a) * d);
    m.scale.y = 0.75;
    list.push(m);
    for (let j = 0; j < 4; j++) add(m, box(0.13, 0.025, 0.035), mat(j % 2 ? 0x3f7d2a : 0xf1d0a0, 0.6), cos(j * 2) * 0.17, 0.19, sin(j * 2) * 0.17).rotation.y = j;
  }
  dip(g, 0x4f8a22);
  return snack(g, list, 'Tap to toss the pakoda');
};
builders.onionrings = (g) => {
  plate(g);
  const list = [[-0.45, 0.24, 0.05], [0.42, 0.24, -0.25], [0.05, 0.24, 0.5], [0, 0.46, -0.05], [-0.1, 0.68, 0.08]].map(([x, y, z], i) => {
    const m = add(g, torus(0.4 - (i % 3) * 0.04, 0.13), mat(i % 2 ? 0xe5a233 : 0xd68f22, 0.8), x, y, z);
    m.rotation.set(PI / 2 + (i > 2 ? 0.2 : 0), 0, i);
    return m;
  });
  dip(g, 0xe58a3a, 1.0, 0.6);
  const home = list.map((m) => m.position.y);
  const vapour = steam(g, 0.7);
  return {
    group: g, hint: 'Tap to stack the rings',
    anim(t, p, k) {
      list.forEach((m, i) => { m.position.y = home[i] + k * i * 0.36; m.rotation.z = i + p * TAU; });
      vapour(t, k + 0.2);
    },
  };
};
builders.chickensausage = (g) => {
  plate(g);
  const list = [-0.45, 0, 0.45].map((z, i) => sausageLink(g, i * 0.08 - 0.1, 0.32, z));
  dip(g, 0xb3160f, 0.9, 0.7);
  return snack(g, list, 'Tap to sizzle');
};

// ---------- noodles, pasta and rice ----------
const bowl = (g, color) =>
  add(g, lathe([[0, 0], [0.7, 0], [1.2, 0.22], [1.45, 0.62], [1.39, 0.64], [1.12, 0.3], [0, 0.16]]), mat(color, 0.22, both));

function toppings(g, n, radius, y, chicken) {
  const list = [];
  const colors = [0xf2801f, 0x3f9a3a, 0xd9362a, 0xe7efd0];
  for (let i = 0; i < n; i++) {
    const meat = chicken && i % 3 === 0;
    const geo = meat ? box(0.2, 0.15, 0.18) : box(0.3, 0.035, 0.07);
    const d = Math.sqrt(rnd()) * radius, a = rnd(0, TAU);
    const m = add(g, geo, mat(meat ? 0xd9a066 : colors[i % 4], 0.45), cos(a) * d, y - d * 0.18 + rnd(0, 0.12), sin(a) * d);
    m.rotation.set(rnd(-0.4, 0.4), rnd(0, TAU), rnd(-0.4, 0.4));
    list.push(m);
  }
  return list;
}

builders.chowmein = (g, o) => {
  bowl(g, 0x8f1f1f);
  const noodle = mat(0xe8b348, 0.3);
  for (let i = 0; i < 46; i++) {
    let a = rnd(0, TAU);
    const r = rnd(0.2, 1.0), y = 0.34 + rnd(0, 0.42) * (1 - r * 0.6);
    const pts = [];
    for (let j = 0; j < 7; j++) {
      pts.push(vec(cos(a) * r * rnd(0.75, 1.1), y + rnd(-0.05, 0.12), sin(a) * r * rnd(0.75, 1.1)));
      a += rnd(0.3, 0.7);
    }
    add(g, tube(pts, 0.025, 40), noodle);
  }
  const bits = toppings(g, 36, 0.9, 0.82, o.chicken);
  const sticks = grp(g, 0.1, 1.9, 0);
  for (const x of [-0.09, 0.09]) add(sticks, cyl(0.035, 0.018, 1.7, 10), mat(0x7a4a24, 0.45), x, 0.4).rotation.z = -x;
  const strands = [-0.06, 0, 0.06].map((x) => add(sticks, cyl(0.022, 0.022, 1, 8), noodle, x, -0.5));
  sticks.visible = false;
  const hop = hopper(bits), vapour = steam(g, 0.9, 0.8);
  return {
    group: g, hint: 'Tap to lift the noodles',
    anim(t, p, k) {
      sticks.visible = p > 0;
      sticks.position.y = 1.1 + k * 1.05;
      strands.forEach((s) => { s.scale.y = max(0.01, k * 1.05); s.position.y = -0.4 - (k * 1.05) / 2; });
      hop(step(p, 0.3, 1));
      vapour(t, k + 0.3);
    },
  };
};

builders.pasta = (g, o) => {
  bowl(g, 0x263238);
  const list = [];
  for (let i = 0; i < 70; i++) {
    const d = Math.sqrt(rnd()) * 0.95, a = rnd(0, TAU);
    const penne = grp(g, cos(a) * d, 0.34 + rnd(0, 0.45) * (1 - d * 0.7), sin(a) * d);
    add(penne, cyl(0.075, 0.075, 0.36, 12, true), mat(o.color, 0.28, both));
    add(penne, cyl(0.05, 0.05, 0.362, 12, true), mat(0xd9a94a, 0.6, both));
    penne.rotation.set(PI / 2 + rnd(-0.5, 0.5), 0, rnd(0, TAU));
    list.push(penne);
  }
  scatter(g, 14, 0.7, 0.86, sph(0.09), mat(o.bits, 0.4));
  add(g, sph(0.16), mat(0x2f8f2f, 0.5), 0, 0.96).scale.set(1.5, 0.2, 0.85);
  const hop = hopper(list.filter((_, i) => i % 3 === 0));
  const dish = withSauce({ group: g, anim: () => {} }, o.color, { y: 0.85, spread: 0.34 });
  const inner = dish.anim;
  dish.hint = 'Tap to pour the sauce';
  dish.anim = (t, p, k) => { inner(t, p, k); hop(step(p, 0.7, 1)); };
  return dish;
};

builders.friedrice = (g) => {
  bowl(g, 0x1f4e5f);
  const n = 900;
  const rice = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.028, 0.08, 3, 6), mat(0xf4dc9c, 0.55), n);
  const m = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const d = Math.sqrt(rnd()) * 1.12, a = rnd(0, TAU);
    m.position.set(cos(a) * d, 0.26 + rnd(0.45, 1) * (1 - (d / 1.2) ** 2) * 0.62, sin(a) * d);
    m.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
    m.updateMatrix();
    rice.setMatrixAt(i, m.matrix);
  }
  rice.computeBoundingBox();
  g.add(rice);
  const bits = toppings(g, 34, 0.85, 0.94, true);
  const hop = hopper(bits), vapour = steam(g, 1.0, 0.8);
  return {
    group: g, hint: 'Tap to toss the rice',
    anim(t, p, k) {
      hop(p);
      rice.position.y = k * 0.25;
      rice.rotation.y = p * TAU;
      vapour(t, k + 0.3);
    },
  };
};
