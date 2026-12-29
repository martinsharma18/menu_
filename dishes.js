// Procedural 3D dishes. Each builder returns { group, hint, anim(t, p, k) }.
//   t = time in seconds
//   p = tap-effect progress 0..1 (0 when idle)
//   k = effect strength, rises 0 -> 1 -> 0 over the tap
import * as THREE from 'three';

const { PI, sin, cos, abs, max, min } = Math;
const TAU = PI * 2;
export const V2 = (x, y) => new THREE.Vector2(x, y);

// Repeatable randomness so a dish looks the same every visit.
let seed = 1;
export const rnd = (a = 0, b = 1) => {
  seed = (seed * 16807) % 2147483647;
  return a + (seed / 2147483647) * (b - a);
};

export const mats = new Map();
export function mat(color, rough = 0.55, extra = {}) {
  const key = color + '|' + rough + JSON.stringify(extra);
  if (!mats.has(key)) {
    mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra }));
  }
  return mats.get(key);
}
export const glass = () => mat(0xffffff, 0.05, { transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });

export function add(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export const grp = (parent, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
export const cyl = (rt, rb, h, seg = 48, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
export const sph = (r, w = 24, h = 16) => new THREE.SphereGeometry(r, w, h);
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const torus = (r, t, a = TAU) => new THREE.TorusGeometry(r, t, 12, 64, a);
export const lathe = (pts, seg = 64) => new THREE.LatheGeometry(pts.map(([x, y]) => V2(x, y)), seg);
export const tube = (points, r, seg = 64) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), seg, r, 7, false);

// A disc with a slightly irregular edge (omelette, lettuce, sauce...).
export function blob(r, h, wobble, lobes) {
  const g = new THREE.CylinderGeometry(r, r, h, 72, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const d = Math.hypot(x, z);
    if (d < 0.001) continue;
    const a = Math.atan2(z, x);
    const s = 1 + wobble * sin(a * lobes) * (d / r);
    p.setXYZ(i, x * s, p.getY(i) + wobble * sin(a * lobes * 1.7) * (d / r) * 0.6, z * s);
  }
  g.computeVertexNormals();
  return g;
}

export function plate(parent, r = 1.45, color = 0xf7f3ec) {
  const side = { side: THREE.DoubleSide };
  add(parent, lathe([[0, 0], [r * 0.68, 0], [r * 0.82, 0.05], [r, 0.17], [r * 0.98, 0.2], [r * 0.8, 0.1], [0, 0.08]]), mat(color, 0.18, side));
  add(parent, torus(r * 0.93, 0.008), mat(0xc59a4a, 0.3, { metalness: 0.8 }), 0, 0.172).rotation.x = PI / 2;
}

export function scatter(parent, n, radius, y, geo, material, spin = true) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU), d = Math.sqrt(rnd()) * radius;
    const m = add(parent, geo, material, cos(a) * d, y + rnd(0, 0.03), sin(a) * d);
    if (spin) m.rotation.set(rnd(-0.4, 0.4), rnd(0, TAU), rnd(-0.4, 0.4));
    list.push(m);
  }
  return list;
}

// ---------- particles ----------
let dotTex;
function dot() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return (dotTex = new THREE.CanvasTexture(c));
}

export function particles(parent, n, color, size) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot(), color, transparent: true, depthWrite: false, opacity: 0 }));
    s.scale.setScalar(size);
    s.userData = { o: rnd(), a: rnd(0, TAU), r: rnd(0.1, 1), v: rnd(0.7, 1.3) };
    s.userData.noFit = true;
    parent.add(s);
    list.push(s);
  }
  return list;
}

export function steam(parent, y, radius = 0.6) {
  const list = particles(parent, 16, 0xffffff, 0.4);
  return (t, k) => {
    for (const s of list) {
      const u = s.userData;
      const life = (t * 0.22 * u.v + u.o) % 1;
      s.position.set(cos(u.a + life * 2) * u.r * radius, y + life * 1.3, sin(u.a + life * 2) * u.r * radius);
      s.scale.setScalar(0.2 + life * 0.55 + k * 0.25);
      s.material.opacity = sin(life * PI) * (0.14 + k * 0.4);
    }
  };
}

export function burst(parent, y, colors, size = 0.14) {
  const list = colors.flatMap((c) => particles(parent, 10, c, size));
  return (p, k) => {
    for (const s of list) {
      const u = s.userData;
      const d = p * (0.6 + u.r) * 1.3;
      s.position.set(cos(u.a) * d, y + sin(p * PI) * u.v * 0.9, sin(u.a) * d);
      s.material.opacity = k;
    }
  };
}

// ---------- dishes ----------
export const builders = {
  omelette(g) {
    plate(g);
    const egg = grp(g, 0, 0.14);
    add(egg, blob(0.9, 0.12, 0.05, 7), mat(0xf6c445, 0.5));
    const flap = grp(egg, 0, 0.07);
    const half = new THREE.CylinderGeometry(0.88, 0.88, 0.09, 48, 1, false, -PI / 2, PI);
    add(flap, half, mat(0xf2b731, 0.45));
    const bits = [[0xd8402f, 0.08], [0x3f8f3a, 0.06], [0xf4e6ee, 0.07]];
    for (const [c, s] of bits) scatter(egg, 12, 0.75, 0.12, box(s, 0.035, s), mat(c));
    for (const x of [-0.85, -0.6]) add(g, sph(0.17), mat(0xd8402f, 0.25), x, 0.24, 0.85);
    const st = steam(g, 0.3);
    return {
      group: g, hint: 'Tap to fold and flip',
      anim(t, p, k) {
        egg.position.y = 0.14 + k * 0.9;
        egg.rotation.x = p * TAU;
        flap.position.y = 0.07 + k * 0.25;
        flap.rotation.x = -k * 0.7;
        st(t, k);
      },
    };
  },

  toast(g) {
    plate(g);
    const slices = [0, 1, 2].map((i) => {
      const s = grp(g, 0, 0.2 + i * 0.21);
      add(s, box(1.2, 0.17, 1.2), mat(0xb9712d, 0.75));
      add(s, box(1.06, 0.19, 1.06), mat(0xe6ad52, 0.65));
      s.rotation.y = i * 0.35 - 0.3;
      return s;
    });
    const top = grp(g, 0, 0.77);
    add(top, box(0.3, 0.12, 0.3), mat(0xffe58a, 0.35));
    const honey = mat(0xc9790b, 0.12, { transparent: true, opacity: 0.85 });
    add(top, blob(0.42, 0.04, 0.2, 5), honey, 0, -0.07);
    for (let i = 0; i < 6; i++) {
      add(top, sph(0.1), mat(i % 2 ? 0x4a3b82 : 0xc92b46, 0.3), cos(i) * 0.42, 0.01, sin(i) * 0.42);
    }
    const drops = particles(g, 14, 0xffa915, 0.12);
    return {
      group: g, hint: 'Tap to pour honey',
      anim(t, p, k) {
        slices.forEach((s, i) => (s.position.y = 0.2 + i * 0.21 + k * i * 0.2));
        top.position.y = 0.77 + k * 0.6;
        for (const d of drops) {
          const life = (t * 1.4 + d.userData.o) % 1;
          d.position.set(cos(d.userData.a) * 0.1, 2.6 - life * (1.8 - k * 0.6), sin(d.userData.a) * 0.1);
          d.material.opacity = k;
        }
      },
    };
  },

  salad(g, o) {
    add(g, lathe([[0, 0], [0.6, 0], [1.05, 0.25], [1.32, 0.72], [1.26, 0.74], [1.0, 0.32], [0, 0.14]]),
      mat(0x2f5d62, 0.2, { side: THREE.DoubleSide }));
    const veg = [];
    const greens = [0x5aa832, 0x78c043, 0x3f8a2a];
    for (let i = 0; i < 34; i++) {
      const m = add(g, blob(rnd(0.22, 0.36), 0.02, 0.18, 6), mat(greens[i % 3], 0.6),
        rnd(-0.7, 0.7), rnd(0.35, 0.72), rnd(-0.7, 0.7));
      m.rotation.set(rnd(-0.7, 0.7), rnd(0, TAU), rnd(-0.7, 0.7));
      veg.push(m);
    }
    for (let i = 0; i < 7; i++) {
      veg.push(add(g, sph(0.15), mat(0xe0382b, 0.2), cos(i * 0.9) * rnd(0.3, 0.85), rnd(0.72, 0.86), sin(i * 0.9) * rnd(0.3, 0.85)));
    }
    for (let i = 0; i < 6; i++) {
      const c = grp(g, cos(i * 1.1 + 0.5) * 0.55, 0.82, sin(i * 1.1 + 0.5) * 0.55);
      add(c, cyl(0.2, 0.2, 0.06), mat(0x2f7d32));
      add(c, cyl(0.17, 0.17, 0.07), mat(0xd6efb4));
      c.rotation.set(rnd(-0.5, 0.5), 0, rnd(-0.5, 0.5));
      veg.push(c);
    }
    const extra = { fruit: [0xffa31a, 0xffd84d, 0x8e44ad, 0xff4d6d, 0x9bdc4a], caesar: [0xd99a4a, 0xf6e7c1], tuna: [0xd9a79a, 0xc98f80] }[o.kind];
    if (extra) {
      for (let i = 0; i < 24; i++) {
        const c = extra[i % extra.length];
        const geo = o.kind === 'fruit' ? sph(rnd(0.11, 0.17)) : box(0.2, 0.14, 0.2);
        const m = add(g, geo, mat(c, 0.4), rnd(-0.75, 0.75), rnd(0.82, 0.98), rnd(-0.75, 0.75));
        m.rotation.set(rnd(0, 3), rnd(0, 3), 0);
        veg.push(m);
      }
    }
    const home = veg.map((m) => ({ p: m.position.clone(), r: m.rotation.clone(), lift: rnd(0.4, 1.4) }));
    return {
      group: g, hint: 'Tap to toss the salad',
      anim(t, p, k) {
        veg.forEach((m, i) => {
          const h = home[i];
          m.position.set(h.p.x * (1 + k * 0.25), h.p.y + k * h.lift, h.p.z * (1 + k * 0.25));
          m.rotation.x = h.r.x + p * TAU * (i % 2 ? 1 : -1);
        });
      },
    };
  },

  momo(g, o) {
    const wood = mat(0xc8934f, 0.7, { side: THREE.DoubleSide });
    if (o.jhol) {
      add(g, lathe([[0, 0], [0.8, 0], [1.3, 0.25], [1.48, 0.55], [1.42, 0.57], [1.2, 0.3], [0, 0.15]]),
        mat(0x262b33, 0.25, { side: THREE.DoubleSide }));
      add(g, cyl(1.26, 1.2, 0.08), mat(0xd9661f, 0.12), 0, 0.3);
    } else {
      add(g, cyl(1.4, 1.4, 0.45, 56, true), wood, 0, 0.23);
      add(g, cyl(1.36, 1.36, 0.05), wood, 0, 0.1);
      for (const y of [0.05, 0.43]) add(g, torus(1.41, 0.045), mat(0x8c5a2b), 0, y).rotation.x = PI / 2;
      add(g, blob(1.15, 0.02, 0.07, 9), mat(0x6fa84a), 0, 0.14);
    }
    // Pleated dumpling: a squashed sphere with ridges twisting to a top knot.
    const geo = sph(0.32, 40, 24);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const up = max(0, y / 0.32);
      const a = Math.atan2(z, x);
      const s = (1 + 0.11 * sin(a * 11 + up * 3) * up) * (1 - 0.35 * up * up);
      pos.setXYZ(i, x * s, y > 0 ? y * 0.9 + up ** 6 * 0.1 : y * 0.55, z * s);
    }
    geo.computeVertexNormals();
    const skin = mat(o.green ? 0xbcd683 : 0xf3e3c6, 0.45);
    const y0 = o.jhol ? 0.42 : 0.33;
    const momos = [];
    for (let i = 0; i < 8; i++) {
      const centre = i === 7;
      const a = (i / 7) * TAU;
      const m = add(g, geo, skin, centre ? 0 : cos(a) * 0.8, y0, centre ? 0 : sin(a) * 0.8);
      m.rotation.y = rnd(0, TAU);
      momos.push(m);
    }
    const achar = grp(g, 1.35, o.jhol ? 0.5 : 0.4, 0.9);
    add(achar, cyl(0.3, 0.22, 0.26), mat(0xf7f3ec, 0.2));
    add(achar, cyl(0.26, 0.26, 0.03), mat(0xc3341c, 0.25), 0, 0.13);
    const st = steam(g, 0.6, 0.9);
    const spice = o.jhol ? burst(g, 0.4, [0xff7a1a, 0xffd23f]) : null;
    return {
      group: g, hint: o.jhol ? 'Tap to splash the jhol' : 'Tap to make them hop',
      anim(t, p, k) {
        momos.forEach((m, i) => {
          const q = max(0, min(1, p * 1.6 - i * 0.075));
          m.position.y = y0 + sin(q * PI) * 0.8 + (o.jhol ? sin(t * 2 + i) * 0.025 : 0);
          m.scale.y = 1 + sin(q * TAU) * 0.18;
        });
        spice?.(p, k);
        st(t, k);
      },
    };
  },

  burger(g, o) {
    plate(g);
    const layers = [];
    const layer = (y) => {
      const l = grp(g, 0, y);
      layers.push({ l, y });
      return l;
    };
    const bun = mat(0xd58a32, 0.5);
    add(layer(0.2), lathe([[0, 0], [0.78, 0], [0.9, 0.1], [0.86, 0.22], [0, 0.22]]), bun);
    add(layer(0.46), blob(0.93, 0.05, 0.1, 9), mat(0x6cb33f, 0.6));
    const patty = layer(0.61);
    add(patty, blob(0.86, 0.23, 0.025, 11), mat(o.veg ? 0x7f9430 : o.crispy ? 0xd98a24 : 0x5a2f1b, 0.85));
    scatter(patty, 30, 0.75, 0.11, sph(0.05, 8, 6), mat(o.veg ? 0xf2801f : o.crispy ? 0xf0aa3c : 0x3b1d10, 0.8));
    const cheese = layer(0.75);
    add(cheese, box(1.3, 0.045, 1.3), mat(0xffbb22, 0.35)).rotation.y = PI / 4;
    const tom = layer(0.85);
    for (const x of [-0.38, 0.38]) add(tom, cyl(0.45, 0.45, 0.1), mat(0xd93a2b, 0.3), x);
    const top = layer(0.95);
    add(top, lathe([[0, 0], [0.88, 0], [0.92, 0.14], [0.82, 0.36], [0.58, 0.52], [0.28, 0.6], [0, 0.62]]), bun);
    for (let i = 0; i < 45; i++) {
      const a = rnd(0, TAU), d = Math.sqrt(rnd()) * 0.7;
      const s = add(top, sph(0.035, 8, 6), mat(0xfbeecb), cos(a) * d, 0.62 - d * d * 0.4, sin(a) * d);
      s.scale.set(1.5, 0.6, 1);
      s.rotation.y = rnd(0, TAU);
    }
    return {
      group: g, hint: 'Tap to open the layers',
      anim(t, p, k) {
        layers.forEach(({ l, y }, i) => {
          l.position.y = y + k * i * 0.34;
          l.rotation.y = k * (i % 2 ? 0.6 : -0.6);
        });
      },
    };
  },

  sandwich(g, o) {
    plate(g);
    const tri = (size, h) => {
      const s = new THREE.Shape([V2(-size, -size * 0.55), V2(size, -size * 0.55), V2(0, size * 0.55)]);
      const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.02, bevelSegments: 2 });
      geo.rotateX(-PI / 2);
      return geo;
    };
    const stack = [[0.11, 0xe2a95a], [0.06, 0x62ad3a], [0.08, 0xd93a2b], [0.11, o.fill || 0xf1d29b], [0.09, o.fill2 || 0xfff3d6], [0.06, o.fill3 || 0xf2b731], [0.11, 0xe2a95a]];
    const halves = [-1, 1].map((side) => {
      const half = grp(g, 0, 0, side * 0.55);
      half.rotation.y = side > 0 ? PI : 0;
      let y = 0.16;
      const parts = stack.map(([h, c]) => {
        const m = add(half, tri(0.85, h), mat(c, 0.65), 0, y);
        const base = y;
        y += h + 0.03;
        return { m, base };
      });
      add(half, cyl(0.015, 0.015, 0.7, 8), mat(0xd9b57a), 0, y);
      parts.push({ m: add(half, sph(0.1), mat(0x6b8e23, 0.25), 0, y + 0.3), base: y + 0.3 });
      return { half, side, parts };
    });
    return {
      group: g, hint: 'Tap to see every filling',
      anim(t, p, k) {
        for (const { half, side, parts } of halves) {
          half.position.z = side * (0.55 + k * 0.35);
          parts.forEach(({ m, base }, i) => (m.position.y = base + k * i * 0.17));
        }
      },
    };
  },

  pizza(g, o) {
    add(g, cyl(1.55, 1.55, 0.09), mat(0xa9713c, 0.75), 0, 0.045);
    const N = 8, step = TAU / N;
    const slices = [];
    for (let i = 0; i < N; i++) {
      const s = grp(g, 0, 0.1);
      const wedge = (r, h) => new THREE.CylinderGeometry(r, r, h, 16, 1, false, i * step, step - 0.015);
      add(s, wedge(1.36, 0.1), mat(0xe6b066, 0.7), 0, 0.05);
      add(s, wedge(1.2, 0.03), mat(o.sauce || 0xc63a1e, 0.45), 0, 0.11);
      if (!o.noCheese) add(s, wedge(1.14, 0.035), mat(0xf7d774, 0.4), 0, 0.125);
      const crust = add(s, new THREE.TorusGeometry(1.29, 0.1, 10, 16, step - 0.03), mat(0xcd8a3a, 0.65), 0, 0.12);
      crust.rotation.set(-PI / 2, 0, i * step - PI / 2);
      const mid = i * step + step / 2;
      const put = (r, off, geo, material, y = 0.16) => {
        const m = add(s, geo, material, sin(mid + off) * r, y, cos(mid + off) * r);
        m.rotation.y = rnd(0, TAU);
        return m;
      };
      const tops = o.top || [['slab', 0xfff6df], ['leaf', 0x2f8f2f]];
      [[0.45, 0], [0.9, -0.22], [0.9, 0.22], [0.68, 0.1], [0.7, -0.16]].forEach(([r, off], j) => {
        const [kind, color] = tops[(j + i) % tops.length];
        const m = put(r, off, shapes[kind](), mat(color, 0.4));
        if (kind === 'leaf') m.scale.set(1.5, 0.22, 0.85);
        if (kind === 'ring') m.rotation.x = PI / 2;
        if (kind === 'mush') m.scale.set(1.2, 0.45, 0.9);
      });
      slices.push({ s, mid });
    }
    const cheese = particles(g, 18, 0xffe08a, 0.13);
    const st = steam(g, 0.35, 0.9);
    return {
      group: g, hint: 'Tap for a cheesy slice pull',
      anim(t, p, k) {
        const pick = slices[1];
        slices.forEach(({ s, mid }) => s.position.set(sin(mid) * k * 0.06, 0.1, cos(mid) * k * 0.06));
        pick.s.position.set(sin(pick.mid) * k * 0.85, 0.1 + k * 0.75, cos(pick.mid) * k * 0.85);
        cheese.forEach((c, i) => {
          const f = i / cheese.length;
          const d = 0.4 + f * k * 0.85;
          c.position.set(sin(pick.mid + (i % 3 - 1) * 0.2) * d, 0.24 + f * k * 0.75 - sin(f * PI) * 0.12,
            cos(pick.mid + (i % 3 - 1) * 0.2) * d);
          c.material.opacity = min(1, k * 3);
        });
        st(t, k);
      },
    };
  },

  spaghetti(g, o) {
    plate(g);
    const nest = grp(g, 0, 0.12);
    const pasta = mat(o.pasta || 0xf0c862, 0.35);
    for (let i = 0; i < 34; i++) {
      const pts = [];
      let a = rnd(0, TAU);
      const r = rnd(0.25, 0.85), y = rnd(0, 0.45) * (1 - r * 0.6);
      for (let j = 0; j < 7; j++) {
        pts.push(new THREE.Vector3(cos(a) * r * rnd(0.75, 1.1), y + rnd(0, 0.14), sin(a) * r * rnd(0.75, 1.1)));
        a += rnd(0.4, 0.8);
      }
      add(nest, tube(pts, 0.028, 48), pasta);
    }
    const sauce = mat(o.sauce || 0xc22d17, 0.3);
    add(nest, blob(0.42, 0.1, 0.15, 6), sauce, 0, 0.45);
    for (let i = 0; i < 5; i++) add(nest, sph(0.13), mat(o.bits || 0x7b2d14, 0.6), cos(i * 1.3) * 0.33, 0.55, sin(i * 1.3) * 0.33);
    add(nest, sph(0.13), mat(0x2f8f2f), 0, 0.66).scale.set(1.5, 0.25, 0.9);
    const fork = grp(g, 0.15, 1.5);
    const steel = mat(0xdfe3e8, 0.2, { metalness: 1 });
    add(fork, cyl(0.045, 0.06, 1.1, 12), steel, 0, 0.55);
    add(fork, box(0.28, 0.1, 0.05), steel);
    for (let i = -1.5; i <= 1.5; i++) add(fork, cyl(0.022, 0.012, 0.5, 8), steel, i * 0.075, -0.28);
    const roll = add(fork, torus(0.14, 0.06), pasta, 0, -0.4);
    roll.rotation.x = PI / 2;
    const cheese = burst(g, 1.1, [0xfff2c4], 0.09);
    const st = steam(g, 0.6);
    return {
      group: g, hint: 'Tap to twirl the fork',
      anim(t, p, k) {
        fork.position.y = 2.3 - min(1, k * 2.5) * 1.35 + max(0, p - 0.65) * 1.2;
        fork.rotation.set(0, p * TAU * 4, 0.35 - k * 0.3);
        fork.visible = p > 0;
        roll.scale.setScalar(0.4 + min(1, p * 1.6));
        nest.rotation.y = k * 0.7;
        cheese(p, k);
        st(t, k);
      },
    };
  },

  fries(g) {
    plate(g);
    const carton = grp(g, -0.15, 0.1);
    const red = mat(0xc8231c, 0.45, { side: THREE.DoubleSide });
    const cup = add(carton, new THREE.CylinderGeometry(0.72, 0.48, 0.95, 4, 1, true), red, 0, 0.48);
    cup.rotation.y = PI / 4;
    add(carton, box(0.66, 0.05, 0.66), red, 0, 0.03);
    add(carton, torus(0.17, 0.035), mat(0xffcc33), 0, 0.5, 0.45);
    const list = [];
    for (let i = 0; i < 46; i++) {
      const x = rnd(-0.34, 0.34), z = rnd(-0.34, 0.34);
      const m = add(carton, box(0.09, rnd(0.7, 1.05), 0.09), mat(i % 3 ? 0xf7c53d : 0xe9a92a, 0.6), x, rnd(0.8, 1.0), z);
      m.rotation.set(z * 0.55, rnd(0, 1), -x * 0.55);
      list.push({ m, x, z, y: m.position.y, rx: m.rotation.x, rz: m.rotation.z, lift: rnd(0.4, 1.5) });
    }
    add(g, cyl(0.32, 0.25, 0.22), mat(0xf7f3ec, 0.2), 0.9, 0.2, 0.55);
    add(g, cyl(0.28, 0.28, 0.03), mat(0xb3160f, 0.2), 0.9, 0.31, 0.55);
    const salt = burst(g, 1.6, [0xffffff], 0.07);
    return {
      group: g, hint: 'Tap to shake the fries',
      anim(t, p, k) {
        carton.rotation.z = sin(p * TAU * 4) * k * 0.16;
        for (const f of list) {
          f.m.position.set(f.x * (1 + k), f.y + k * f.lift, f.z * (1 + k));
          f.m.rotation.x = f.rx + k * f.lift;
          f.m.rotation.z = f.rz - k * f.x * 2;
        }
        salt(p, k);
      },
    };
  },

  bread(g, o) {
    plate(g);
    const list = [];
    for (let i = 0; i < 5; i++) {
      const s = grp(g, (i - 2) * 0.4, 0.55);
      const slice = grp(s);
      add(slice, cyl(0.52, 0.52, 0.2), mat(0xb8742f, 0.7));
      add(slice, cyl(0.45, 0.45, 0.22), mat(0xf3d38b, 0.55));
      scatter(slice, 9, 0.34, 0.11, box(0.07, 0.015, 0.05), mat(0x3f8a2a));
      if (o.bruschetta) {
        for (let j = 0; j < 14; j++) {
          add(slice, box(0.11, 0.09, 0.11), mat(j % 4 ? 0xd9301f : 0xf2e6ee, 0.3), rnd(-0.28, 0.28), 0.16, rnd(-0.28, 0.28)).rotation.y = rnd(0, 3);
        }
        add(slice, sph(0.11), mat(0x2f8f2f, 0.5), 0, 0.23).scale.set(1.5, 0.25, 0.8);
      }
      if (!o.bruschetta) {
        slice.rotation.z = -PI / 2 + 0.55;
        slice.scale.z = 1.25;
      }
      list.push({ s, i });
    }
    const st = steam(g, 0.8, 0.8);
    if (o.bruschetta) {
      // Laid flat so the topping shows.
      const spots = [[-0.7, -0.45], [0.35, -0.72], [0.02, 0.02], [-0.38, 0.74], [0.72, 0.38]];
      const place = () => list.forEach(({ s, i }) => s.position.set(spots[i][0], 0.25, spots[i][1]));
      place();
      const hop = hopper(list.map(({ s }) => s));
      return { group: g, hint: 'Tap to flip the toasts', anim(t, p, k) { place(); hop(p); st(t, k); } };
    }
    return {
      group: g, hint: 'Tap to fan out the slices',
      anim(t, p, k) {
        for (const { s, i } of list) {
          s.position.set((i - 2) * (0.4 + k * 0.18), 0.55 + k * (1 - abs(i - 2) * 0.3), sin(i * 1.5) * k * 0.3);
          s.rotation.y = k * (i - 2) * 0.35;
        }
        st(t, k);
      },
    };
  },

  cake(g) {
    plate(g);
    const N = 8, step = TAU / N;
    const pieces = [];
    const sponge = mat(0x5b2d17, 0.8), cream = mat(0xf6e2c0, 0.5), choc = mat(0x2e140a, 0.18);
    for (let i = 0; i < N; i++) {
      const s = grp(g, 0, 0.12);
      const wedge = (r, h) => new THREE.CylinderGeometry(r, r, h, 12, 1, false, i * step, step - 0.001);
      // Inner cut faces so a pulled slice looks solid.
      const face = (a) => {
        [[0.12, sponge, 0.22], [0.265, cream, 0.07], [0.41, sponge, 0.22], [0.555, cream, 0.07], [0.67, sponge, 0.16]].forEach(([y, m, h]) => {
          add(s, box(0.012, h, 1), m, sin(a) * 0.5, y, cos(a) * 0.5).rotation.y = a;
        });
      };
      face(i * step);
      face(i * step + step - 0.001);
      for (const [y, m, h] of [[0.12, sponge, 0.22], [0.265, cream, 0.07], [0.41, sponge, 0.22], [0.555, cream, 0.07], [0.67, sponge, 0.16]]) {
        add(s, wedge(1.0, h), m, 0, y);
      }
      add(s, wedge(1.02, 0.09), choc, 0, 0.78);
      const mid = i * step + step / 2;
      add(s, sph(0.13), mat(0xfff4e2, 0.5), sin(mid) * 0.75, 0.86, cos(mid) * 0.75).scale.y = 0.75;
      add(s, sph(0.09), mat(0xb80f2e, 0.12), sin(mid) * 0.75, 0.99, cos(mid) * 0.75);
      pieces.push({ s, mid });
    }
    const spark = burst(g, 1.2, [0xffd23f, 0xff6fa5, 0x6fd3ff], 0.13);
    return {
      group: g, hint: 'Tap to cut a slice',
      anim(t, p, k) {
        const { s, mid } = pieces[0];
        s.position.set(sin(mid) * k * 0.75, 0.12 + k * 0.45, cos(mid) * k * 0.75);
        spark(p, k);
      },
    };
  },

  icecream(g) {
    add(g, lathe([[0, 0], [0.65, 0], [0.62, 0.07], [0.12, 0.14], [0.09, 0.55], [0.5, 0.75], [0.95, 1.2], [0.9, 1.22], [0.45, 0.82], [0, 0.72]]),
      mat(0xbfe4ea, 0.08, { transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
    const scoop = (color, x, y, z, r) => {
      const s = grp(g, x, y, z);
      add(s, sph(r, 40, 28), mat(color, 0.7));
      add(s, torus(r * 0.93, r * 0.13), mat(color, 0.75), 0, -r * 0.3).rotation.x = PI / 2;
      return { s, x, y, z };
    };
    const scoops = [scoop(0xf6e4b0, -0.38, 1.2, 0.1, 0.46), scoop(0xee7f9d, 0.4, 1.22, 0.05, 0.46), scoop(0x6b3a22, 0, 1.75, -0.02, 0.46)];
    const topping = scoops[2].s;
    add(topping, sph(0.13), mat(0xb80f2e, 0.1), 0, 0.53);
    add(topping, blob(0.3, 0.05, 0.25, 6), mat(0x351506, 0.1), 0, 0.42);
    add(topping, cyl(0.07, 0.07, 1.0, 16), mat(0xd9a45b, 0.7), 0.42, 0.45, -0.1).rotation.z = -0.55;
    const spark = burst(g, 2.0, [0xff5d8f, 0x5dd5ff, 0xffe14d], 0.11);
    return {
      group: g, hint: 'Tap to bounce the scoops',
      anim(t, p, k) {
        scoops.forEach((c, i) => {
          const q = max(0, min(1, p * 1.5 - i * 0.22));
          c.s.position.set(c.x * (1 + k * 0.6), c.y + sin(q * PI) * (0.4 + i * 0.2), c.z);
          c.s.scale.y = 1 - sin(q * PI * 3) * 0.14 * (1 - q);
        });
        spark(p, k);
      },
    };
  },

  coffee(g) {
    plate(g, 1.35);
    const cup = grp(g, 0, 0.1);
    const china = mat(0xf7f3ec, 0.15, { side: THREE.DoubleSide });
    add(cup, lathe([[0, 0], [0.5, 0], [0.76, 0.3], [0.85, 0.95], [0.79, 0.96], [0.7, 0.35], [0, 0.1]]), china);
    add(cup, torus(0.3, 0.085), china, 0.9, 0.55);
    const art = grp(cup, 0, 0.86);
    add(art, cyl(0.775, 0.775, 0.02), mat(0x9a5b2c, 0.3));
    const foam = mat(0xf7e6cb, 0.4);
    // Heart-shaped latte art.
    const h = new THREE.Shape();
    h.moveTo(0, -0.38);
    h.bezierCurveTo(-0.7, 0.05, -0.36, 0.55, 0, 0.2);
    h.bezierCurveTo(0.36, 0.55, 0.7, 0.05, 0, -0.38);
    add(art, new THREE.ShapeGeometry(h, 24), foam, 0, 0.013).rotation.x = -PI / 2;
    add(art, torus(0.58, 0.018), foam, 0, 0.012).rotation.x = PI / 2;
    for (let i = 0; i < 4; i++) {
      const b = add(g, sph(0.11), mat(0x4a2411, 0.35), -0.95 + i * 0.15, 0.22, 0.65 + (i % 2) * 0.18);
      b.scale.set(1.3, 0.7, 0.9);
      b.rotation.y = i;
    }
    const st = steam(g, 1.1, 0.45);
    return {
      group: g, hint: 'Tap to swirl the latte',
      anim(t, p, k) {
        cup.position.y = 0.1 + k * 0.55;
        cup.rotation.z = sin(p * TAU * 2) * k * 0.12;
        art.rotation.y = p * TAU * 3;
        st(t, k);
      },
    };
  },

  colddrink(g, o) {
    add(g, cyl(1.0, 1.0, 0.06), mat(0xb98b5a, 0.8), 0, 0.03);
    add(g, cyl(0.62, 0.52, 1.9, 48, true), glass(), 0, 1.02);
    add(g, torus(0.62, 0.02), mat(0xffffff, 0.05, { transparent: true, opacity: 0.6 }), 0, 1.97).rotation.x = PI / 2;
    const liquid = mat(o.berry ? 0xc2185b : 0xd4e157, 0.1, { transparent: true, opacity: 0.6, depthWrite: false });
    add(g, cyl(0.575, 0.51, 1.55), liquid, 0, 0.87);
    const ice = [];
    for (let i = 0; i < 5; i++) {
      const y = 0.75 + i * 0.23;
      const m = add(g, box(0.3, 0.3, 0.3), mat(0xeaf8ff, 0.05, { transparent: true, opacity: 0.55 }), rnd(-0.22, 0.22), y, rnd(-0.22, 0.22));
      m.rotation.set(rnd(0, 3), rnd(0, 3), 0);
      ice.push({ m, y });
    }
    const straw = add(g, cyl(0.05, 0.05, 2.3, 16), mat(o.berry ? 0x2b2d6e : 0xe53935, 0.3), 0.18, 1.55);
    straw.rotation.z = -0.2;
    const garnish = grp(g, -0.55, 1.98);
    if (o.berry) {
      for (let i = 0; i < 4; i++) add(garnish, sph(0.14), mat(i % 2 ? 0x3d2a7a : 0xd81b45, 0.2), i * 0.13 - 0.1, (i % 2) * 0.1, rnd(-0.1, 0.1));
    } else {
      add(garnish, cyl(0.34, 0.34, 0.07), mat(0xf4d03f, 0.4)).rotation.x = PI / 2;
      add(garnish, cyl(0.28, 0.28, 0.08), mat(0xfff59d, 0.3)).rotation.x = PI / 2;
      for (let i = 0; i < 3; i++) add(garnish, sph(0.13), mat(0x2e9e44), 0.3 + i * 0.09, 0.08 + (i % 2) * 0.09, -0.12).scale.set(1.5, 0.25, 0.9);
    }
    const bubbles = particles(g, 26, 0xffffff, 0.07);
    return {
      group: g, hint: 'Tap to make it fizz',
      anim(t, p, k) {
        for (const b of bubbles) {
          const u = b.userData;
          const life = (t * (0.25 + k) * u.v + u.o) % 1;
          b.position.set(cos(u.a) * u.r * 0.45, 0.15 + life * (1.5 + k * 1.3), sin(u.a) * u.r * 0.45);
          b.scale.setScalar(0.05 + k * 0.08);
          b.material.opacity = 0.7;
        }
        ice.forEach(({ m, y }, i) => {
          m.position.y = y + sin(t * 1.5 + i) * 0.03 + k * 0.3 * abs(sin(p * 14 + i));
          m.rotation.y = t * 0.2 + i + p * TAU;
        });
        straw.rotation.y = p * TAU;
        garnish.position.y = 1.98 + k * 0.5;
        garnish.rotation.y = p * TAU;
      },
    };
  },
};

export const shapes = {
  disc: () => cyl(0.14, 0.14, 0.035, 20),
  slab: () => cyl(0.17, 0.17, 0.02, 20),
  leaf: () => sph(0.11),
  chunk: () => box(0.17, 0.07, 0.15),
  ring: () => torus(0.11, 0.022),
  mush: () => sph(0.12, 16, 10),
};

// A piece of food that jumps when tapped.
export const hopper = (list) => {
  const home = list.map((m) => ({ y: m.position.y, r: m.rotation.y }));
  return (p) => list.forEach((m, i) => {
    const q = max(0, min(1, p * 1.7 - (i / list.length) * 0.7));
    m.position.y = home[i].y + sin(q * PI) * 0.85;
    m.rotation.y = home[i].r + q * TAU;
  });
};

function friedEgg(parent, x, y, z) {
  const e = grp(parent, x, y, z);
  add(e, blob(0.5, 0.06, 0.13, 5), mat(0xfffaf0, 0.35));
  add(e, sph(0.19), mat(0xffa914, 0.2), 0.04, 0.05).scale.y = 0.65;
  return e;
}
export function sausageLink(parent, x, y, z) {
  const m = add(parent, new THREE.CapsuleGeometry(0.15, 0.85, 8, 20), mat(0x9a3f1d, 0.3), x, y, z);
  m.rotation.z = PI / 2;
  const s = grp(parent, x, y, z);
  parent.remove(m);
  m.position.set(0, 0, 0);
  s.add(m);
  for (let i = -1; i <= 1; i++) add(s, box(0.04, 0.03, 0.26), mat(0x4a1b0a), i * 0.25, 0.14).rotation.y = 0.5;
  return s;
}
function croissantShape(parent, x, y, z) {
  const c = grp(parent, x, y, z);
  for (let i = -3; i <= 3; i++) {
    const r = 0.34 - abs(i) * 0.055;
    const m = add(c, sph(r), mat(i % 2 ? 0xc9751f : 0xe09a3a, 0.45), i * 0.17, 0, i * i * 0.05);
    m.scale.set(0.8, 0.75, 1.15);
    m.rotation.y = -i * 0.28;
  }
  return c;
}
function hashPatty(parent, x, y, z) {
  const h = grp(parent, x, y, z);
  add(h, box(0.85, 0.16, 0.55), mat(0xd99a2b, 0.8));
  scatter(h, 40, 0.3, 0.07, box(0.14, 0.03, 0.03), mat(0xf2bd4a, 0.7));
  return h;
}

Object.assign(builders, {
  friedegg(g) {
    plate(g);
    const items = [friedEgg(g, -0.45, 0.16, -0.2), friedEgg(g, 0.45, 0.17, 0.25), hashPatty(g, 0.4, 0.22, -0.6)];
    const hop = hopper(items), st = steam(g, 0.4);
    return { group: g, hint: 'Tap to flip the eggs', anim(t, p, k) { hop(p); st(t, k); } };
  },

  croissant(g, o) {
    plate(g);
    const base = croissantShape(g, 0, 0.4, 0);
    base.scale.setScalar(1.15);
    const layers = [base];
    if (o.filled) {
      const egg = grp(g, 0, 0.62);
      add(egg, blob(0.55, 0.14, 0.18, 7), mat(0xffd23f, 0.5));
      const leaf = grp(g, 0, 0.73);
      add(leaf, blob(0.62, 0.04, 0.15, 8), mat(0x62ad3a, 0.6));
      const lid = croissantShape(g, 0, 0.9, 0);
      lid.scale.set(1.1, 0.8, 1.1);
      layers.push(egg, leaf, lid);
    }
    const home = layers.map((l) => l.position.y);
    const st = steam(g, 0.7);
    return {
      group: g, hint: o.filled ? 'Tap to open it up' : 'Tap to lift it warm',
      anim(t, p, k) {
        layers.forEach((l, i) => { l.position.y = home[i] + k * (0.3 + i * 0.35); l.rotation.y = p * TAU; });
        st(t, k);
      },
    };
  },

  benedict(g) {
    plate(g);
    const stacks = [-0.55, 0.55].map((x) => {
      const s = grp(g, x, 0.15);
      const parts = [
        add(s, cyl(0.48, 0.5, 0.18), mat(0xd9a055, 0.7), 0, 0.09),
        add(s, blob(0.45, 0.07, 0.12, 6), mat(0xb5482f, 0.5), 0, 0.22),
        add(s, sph(0.34), mat(0xfffaf0, 0.3), 0, 0.42),
        add(s, sph(0.37, 32, 16), mat(0xffc52e, 0.15, { transparent: true, opacity: 0.88 }), 0, 0.5),
      ];
      parts[2].scale.y = 0.7;
      parts[3].scale.y = 0.45;
      add(s, sph(0.07), mat(0x2f8f2f), 0, 0.68).scale.set(1.6, 0.3, 0.8);
      return parts.map((m) => ({ m, y: m.position.y }));
    });
    const st = steam(g, 0.7), drip = burst(g, 0.8, [0xffc52e], 0.14);
    return {
      group: g, hint: 'Tap to lift the hollandaise',
      anim(t, p, k) {
        for (const s of stacks) s.forEach(({ m, y }, i) => (m.position.y = y + k * i * 0.3));
        drip(p, k);
        st(t, k);
      },
    };
  },

  yoghurt(g) {
    add(g, cyl(0.85, 0.85, 0.07), mat(0xb98b5a, 0.8), 0, 0.04);
    add(g, cyl(0.62, 0.55, 1.65, 48, true), glass(), 0, 0.92);
    const layers = [[0xe0a84e, 0.3], [0xfdf6ea, 0.35], [0xc92b56, 0.22], [0xfdf6ea, 0.35], [0xe0a84e, 0.2]];
    let y = 0.1;
    const parts = layers.map(([c, h]) => {
      const m = add(g, cyl(0.56, 0.54, h), mat(c, 0.55), 0, y + h / 2);
      const base = y + h / 2;
      y += h;
      return { m, base };
    });
    const fruit = [];
    for (let i = 0; i < 9; i++) {
      fruit.push(add(g, sph(0.13), mat([0xc92b46, 0x4a3b82, 0xffa31a][i % 3], 0.3), cos(i * 0.8) * 0.35, y + 0.08, sin(i * 0.8) * 0.35));
    }
    const hop = hopper(fruit), spark = burst(g, 1.9, [0xff6fa5, 0xffd23f], 0.1);
    return {
      group: g, hint: 'Tap to see the layers',
      anim(t, p, k) {
        hop(p);
        parts.forEach(({ m, base }, i) => (m.position.y = base + k * i * 0.2));
        for (const f of fruit) f.position.y += k;
        spark(p, k);
      },
    };
  },

  platter(g) {
    plate(g, 1.55);
    const items = [friedEgg(g, -0.55, 0.16, -0.35), sausageLink(g, 0.35, 0.3, -0.55), sausageLink(g, 0.45, 0.3, -0.2),
      hashPatty(g, -0.55, 0.22, 0.55)];
    const beans = grp(g, 0.55, 0.18, 0.45);
    for (let i = 0; i < 45; i++) add(beans, sph(0.075, 10, 8), mat(0xb8441f, 0.25), rnd(-0.35, 0.35), rnd(0, 0.14), rnd(-0.3, 0.3)).scale.x = 1.4;
    const tom = grp(g, 0, 0.3, 0.1);
    add(tom, sph(0.21), mat(0xd93a2b, 0.2));
    items.push(beans, tom);
    const hop = hopper(items), st = steam(g, 0.5, 0.9);
    return { group: g, hint: 'Tap for a breakfast dance', anim(t, p, k) { hop(p); st(t, k); } };
  },

  nachos(g) {
    add(g, lathe([[0, 0], [1.0, 0], [1.5, 0.3], [1.44, 0.32], [0.98, 0.08], [0, 0.08]]), mat(0x3b2a22, 0.4, { side: THREE.DoubleSide }));
    const chips = [];
    for (let i = 0; i < 42; i++) {
      const a = rnd(0, TAU), d = Math.sqrt(rnd()) * 1.0;
      const c = add(g, cyl(0.3, 0.3, 0.035, 3), mat(i % 3 ? 0xf2bc48 : 0xe0a02c, 0.7), cos(a) * d, 0.15 + (1 - d) * rnd(0.1, 0.5), sin(a) * d);
      c.rotation.set(rnd(-0.6, 0.6), rnd(0, TAU), rnd(-0.6, 0.6));
      chips.push(c);
    }
    for (const [color, n] of [[0xd9301f, 16], [0x6fae3a, 10], [0x2f6b1f, 8], [0xfffaf0, 6]]) {
      for (let i = 0; i < n; i++) add(g, color === 0xfffaf0 ? sph(0.13) : box(0.13, 0.09, 0.13), mat(color, 0.35), rnd(-0.6, 0.6), rnd(0.55, 0.75), rnd(-0.6, 0.6));
    }
    const hop = hopper(chips), drip = burst(g, 0.9, [0xffc52e, 0xd9301f], 0.12);
    return { group: g, hint: 'Tap to make the chips jump', anim(t, p, k) { hop(p); drip(p, k); } };
  },

  wedges(g) {
    plate(g);
    const list = [];
    for (let i = 0; i < 14; i++) {
      const w = grp(g, rnd(-0.6, 0.45), 0.25 + (i > 8 ? 0.25 : 0), rnd(-0.6, 0.45));
      add(w, new THREE.CylinderGeometry(0.34, 0.34, 0.24, 16, 1, false, 0, PI * 0.55), mat(0xf0b83c, 0.65));
      add(w, new THREE.TorusGeometry(0.34, 0.035, 8, 24, PI * 0.55), mat(0x9a6020, 0.8), 0, 0.11).rotation.set(PI / 2, 0, PI * -0.05);
      w.rotation.y = rnd(0, TAU);
      list.push(w);
    }
    add(g, cyl(0.3, 0.23, 0.22), mat(0xf7f3ec, 0.2), 0.95, 0.24, 0.5);
    add(g, cyl(0.26, 0.26, 0.03), mat(0xb3160f, 0.2), 0.95, 0.35, 0.5);
    const hop = hopper(list), st = steam(g, 0.5);
    return { group: g, hint: 'Tap to toss the wedges', anim(t, p, k) { hop(p); st(t, k); } };
  },

  sausage(g) {
    plate(g);
    const items = [-0.45, 0, 0.45].map((z, i) => sausageLink(g, i * 0.08 - 0.1, 0.32, z));
    add(g, blob(0.3, 0.03, 0.15, 5), mat(0xd9a213, 0.25), 0.85, 0.13, 0.55);
    const hop = hopper(items), st = steam(g, 0.45);
    return { group: g, hint: 'Tap to sizzle', anim(t, p, k) { hop(p); st(t, k); } };
  },

  fishchips(g) {
    plate(g, 1.55);
    const fish = [-0.35, 0.3].map((z, i) => {
      const f = grp(g, -0.35 + i * 0.15, 0.3 + i * 0.1, z);
      const body = add(f, sph(0.55), mat(0xd9952a, 0.75));
      body.scale.set(1.45, 0.34, 0.62);
      scatter(f, 30, 0.35, 0.14, sph(0.05, 8, 6), mat(0xe8ab3d, 0.8));
      f.rotation.y = 0.35 - i * 0.6;
      return f;
    });
    const chips = [];
    for (let i = 0; i < 26; i++) {
      const c = add(g, box(0.11, 0.11, rnd(0.6, 0.9)), mat(0xf7c53d, 0.6), rnd(0.45, 0.95), rnd(0.18, 0.5), rnd(-0.5, 0.5));
      c.rotation.set(rnd(-0.3, 0.3), rnd(0, TAU), 0);
      chips.push(c);
    }
    const lemon = grp(g, -0.1, 0.24, 0.95);
    add(lemon, new THREE.CylinderGeometry(0.28, 0.28, 0.2, 24, 1, false, 0, PI), mat(0xf4d03f, 0.35));
    const hop = hopper([...fish, lemon]), jump = hopper(chips), st = steam(g, 0.5, 0.8);
    return { group: g, hint: 'Tap to flip the fish', anim(t, p, k) { hop(p); jump(p); st(t, k); } };
  },

  hashbrown(g) {
    plate(g);
    const items = [hashPatty(g, -0.4, 0.22, -0.15), hashPatty(g, 0.35, 0.3, 0.2)];
    items.forEach((h, i) => { h.scale.setScalar(1.15); h.rotation.y = i * 1.1; });
    const hop = hopper(items), st = steam(g, 0.45);
    return { group: g, hint: 'Tap to flip them', anim(t, p, k) { hop(p); st(t, k); } };
  },

  baguette(g) {
    plate(g, 1.55);
    const part = (y, color, r, len, sy) => {
      const w = grp(g, 0, y);
      const m = add(w, new THREE.CapsuleGeometry(r, len, 8, 24), mat(color, 0.6));
      m.rotation.z = PI / 2;
      w.scale.y = sy;
      return { w, y };
    };
    const parts = [part(0.3, 0xd99a48, 0.34, 1.7, 0.55), part(0.47, 0x6cb33f, 0.36, 1.6, 0.18)];
    const veg = grp(g, 0, 0.58);
    for (let i = 0; i < 16; i++) {
      add(veg, box(0.2, 0.08, 0.5), mat([0xd93a2b, 0xffb020, 0x3f8f3a, 0x8e44ad][i % 4], 0.35), -0.9 + i * 0.12, rnd(0, 0.04), rnd(-0.08, 0.08)).rotation.y = rnd(-0.6, 0.6);
    }
    parts.push({ w: veg, y: 0.58 }, part(0.7, 0xffbb22, 0.3, 1.6, 0.12), part(0.9, 0xc9832f, 0.35, 1.7, 0.6));
    const st = steam(g, 1.0);
    return {
      group: g, hint: 'Tap to open the baguette',
      anim(t, p, k) {
        parts.forEach(({ w, y }, i) => (w.position.y = y + k * i * 0.32));
        st(t, k);
      },
    };
  },
});

export function buildDish(model, opts = {}, id = model) {
  seed = [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 2147483646, 7) + 1;
  const make = builders[model] || builders.salad;
  return make(new THREE.Group(), opts);
}
