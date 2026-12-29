// Mobile 3D menu: a large dish preview, section icons on top and
// 3D dish pictures at the bottom.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RESTAURANT, CATEGORIES, ITEMS } from './menu.js';
import { buildDish } from './dishes.js';

const { PI, sin, cos, abs, min, max, random } = Math;
const clamp = THREE.MathUtils.clamp;
const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const money = (n) => n.toLocaleString('en-IN');

// ---------- food icons and section colours ----------
const ICONS = {
  omelette: '🍳', friedegg: '🥚', toast: '🍞', croissant: '🥐', benedict: '🍳', yoghurt: '🍨', platter: '🍽️',
  salad: '🥗', burger: '🍔', sandwich: '🥪', baguette: '🥖', pizza: '🍕', bread: '🧄', nachos: '🌮',
  wedges: '🥔', fries: '🍟', sausage: '🌭', fishchips: '🐟', hashbrown: '🥔', spaghetti: '🍝',
  cake: '🍰', icecream: '🍨', coffee: '☕', colddrink: '🍹', momo: '🥟',
};
const LOOK = {
  eggs: { icon: '🍳', color: '#f5a50b', bits: ['🥚', '🌶️', '🌽', '🧅'] },
  breakfast: { icon: '🥐', color: '#f97637', bits: ['🥐', '🍓', '🍯', '🥓'] },
  salads: { icon: '🥗', color: '#3faa4c', bits: ['🥬', '🍅', '🥒', '🥑'] },
  burgers: { icon: '🍔', color: '#e8522c', bits: ['🧀', '🍅', '🥬', '🧅'] },
  sandwich: { icon: '🥪', color: '#c98a2e', bits: ['🥬', '🧀', '🍅', '🥓'] },
  pizza: { icon: '🍕', color: '#dd3247', bits: ['🍅', '🍄', '🌿', '🫒'] },
  nibbles: { icon: '🍟', color: '#e0a100', bits: ['🥔', '🧂', '🌶️', '🧄'] },
  spaghetti: { icon: '🍝', color: '#12977f', bits: ['🍅', '🌿', '🧀', '🍄'] },
};
const lookOf = (cat) => ({ icon: '🍽️', color: cat.color, bits: ['🌿', '🍅'], ...LOOK[cat.id] });

const LIST = CATEGORIES.flatMap((c) => ITEMS.filter((i) => i.cat === c.id).map((i) => ({ ...i, category: c })));
const iconOf = (item) => item.icon || (item.opts?.kind === 'fruit' ? '🍓' : ICONS[item.model]) || '🍽️';

// ---------- 3D ----------
const canvas = $('#view');
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
} catch (err) {
  console.warn('3D is not available on this device', err);
  document.body.classList.add('flat');
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
let ground;
if (renderer) {
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.7;
  const sun = new THREE.DirectionalLight(0xfff0d8, 2);
  sun.position.set(3, 7, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 16 });
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  scene.add(sun);
  ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.28 }));
  ground.rotation.x = -PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
}

function fit(group) {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3();
  group.traverseVisible((o) => { if (o.isMesh) box.expandByObject(o, true); });
  return { size: box.getSize(new THREE.Vector3()), center: box.getCenter(new THREE.Vector3()), min: box.min };
}

function shadows(group) {
  group.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = !o.material.transparent;
    o.receiveShadow = true;
  });
}

// Give every model the same size, standing on the ground.
function frame(dish, model) {
  dish.inner.scale.setScalar(1);
  dish.inner.position.set(0, 0, 0);
  const { size, center, min: low } = fit(model);
  const s = 1.6 / max(Math.hypot(size.x, size.z) * 0.46, size.y * 0.75);
  dish.inner.scale.setScalar(s);
  dish.inner.position.set(-center.x * s, -low.y * s, -center.z * s);
  dish.height = size.y * s;
  shadows(dish.inner);
}

const cache = new Map();
function getDish(i) {
  if (cache.has(i)) return cache.get(i);
  const item = LIST[i];
  const made = buildDish(item.model, item.opts, item.id);
  made.anim(0, 0, 0);
  const root = new THREE.Group(), inner = new THREE.Group();
  inner.add(made.group);
  root.add(inner);
  root.visible = false;
  scene.add(root);
  const dish = { root, inner, anim: made.anim, hint: made.hint, tapAt: -1 };
  frame(dish, made.group);
  cache.set(i, dish);

  if (item.glb) {
    new GLTFLoader().load(item.glb, (gltf) => {
      const model = gltf.scene, holder = new THREE.Group();
      holder.add(model);
      const { size, center, min: low } = fit(model);
      model.position.set(-center.x, -low.y, -center.z);
      const base = 2.8 / max(size.x, size.y, size.z);
      holder.scale.setScalar(base);
      inner.clear();
      inner.add(holder);
      dish.anim = (t, p, k) => {
        holder.rotation.y = p * PI * 2;
        holder.position.y = k * 0.6;
        holder.scale.setScalar(base * (1 + k * 0.12));
      };
      dish.hint = 'Tap to spin';
      frame(dish, holder);
      thumbQueue.push(i);
    }, undefined, () => console.warn(`Could not load ${item.glb}; showing the drawn dish instead.`));
  }
  return dish;
}

// ---------- state ----------
let current = -1, leaving = null, changedAt = 0, direction = 1;
let spin = 0.5, spinV = 0, pitch = 0.5, zoom = 1, held = false, autoPlayed = false;
const DURATION = 2400, SWAP = 650;


function mark(kind) {
  const m = el('i', `mark ${kind}`);
  m.setAttribute('role', 'img');
  m.setAttribute('aria-label', kind === 'veg' ? 'Vegetarian' : 'Non-vegetarian');
  return m;
}
const kinds = (item) => (typeof item.price === 'object' ? ['veg', 'nonveg'] : [item.veg ? 'veg' : 'nonveg']);
const rows = (price) => (typeof price === 'number' ? [['', price]] : [['Veg', price.veg], ['Non-veg', price.nonveg]]);

function letters(text) {
  let n = 0;
  return text.split(' ').flatMap((word, w) => {
    const span = el('span', 'word');
    span.setAttribute('aria-hidden', 'true');
    for (const ch of word) {
      const letter = el('span', 'ch', ch);
      letter.style.setProperty('--i', n++);
      span.append(letter);
    }
    return w ? [' ', span] : [span];
  });
}

function floaters(bits) {
  const spots = [[7, 20], [82, 24], [10, 70], [80, 68]];
  $('#floaters').replaceChildren(...spots.map(([x, y], i) => {
    const f = el('span', 'float', bits[i % bits.length]);
    f.style.cssText = `left:${x}%;top:${y}%;--size:${1.3 + (i % 3) * 0.3}rem;--time:${2.2 + i * 0.45}s;--delay:${-i * 0.7}s`;
    return f;
  }));
}

function pop(item) {
  if (calm) return;
  const icons = [iconOf(item), ...lookOf(item.category).bits, '✨'];
  for (let i = 0; i < 12; i++) {
    const p = el('span', 'pop', icons[i % icons.length]);
    const a = (i / 12) * PI * 2, d = 110 + random() * 70;
    p.style.cssText = `--x:${cos(a) * d}px;--y:${sin(a) * d}px;--r:${(random() - 0.5) * 360}deg`;
    p.addEventListener('animationend', () => p.remove());
    $('#floaters').append(p);
  }
}

function centre(strip, node) {
  strip.scrollTo({ left: node.offsetLeft - strip.clientWidth / 2 + node.offsetWidth / 2, behavior: calm ? 'auto' : 'smooth' });
}

let thumbQueue = [];
const pictures = new Map(); // finished 3D pictures
function buildStrip(cat) {
  thumbQueue = [];
  $('#strip').replaceChildren(...LIST.map((item, i) => [item, i]).filter(([item]) => item.cat === cat).map(([item, i], n) => {
    const b = el('button', 'thumb');
    b.dataset.i = i;
    b.style.setProperty('--i', n);
    b.setAttribute('aria-label', item.name);
    const c = pictures.get(i) || el('canvas');
    if (pictures.has(i)) b.classList.add('ready');
    else thumbQueue.push(i);
    b.append(c, el('span', null, iconOf(item)));
    b.onclick = () => show(i);
    return b;
  }));
}

function show(i) {
  i = clamp(i, 0, LIST.length - 1);
  if (i === current) return;
  const item = LIST[i], look = lookOf(item.category), previous = LIST[current];
  direction = i > current ? 1 : -1;
  leaving = current >= 0 && renderer ? getDish(current) : null;
  current = i;
  changedAt = performance.now();
  spin = 0.5;
  spinV = 0;
  pitch = 0.5;
  zoom = 1;
  autoPlayed = false;

  document.documentElement.style.setProperty('--accent', look.color);
  if (previous?.cat !== item.cat) {
    buildStrip(item.cat);
    floaters(look.bits);
    $('#word').textContent = item.category.name;
    for (const b of $('#cats').children) {
      const on = b.dataset.cat === item.cat;
      b.classList.toggle('on', on);
      if (on) centre($('#cats'), b);
    }
  }
  for (const b of $('#strip').children) {
    const on = Number(b.dataset.i) === i;
    b.classList.toggle('on', on);
    b.setAttribute('aria-current', on);
    if (on) centre($('#strip'), b);
  }

  $('#marks').replaceChildren(...kinds(item).map(mark));
  $('#kicker').textContent = item.category.name;
  $('#title').setAttribute('aria-label', item.name);
  $('#title').replaceChildren(...letters(item.name));
  $('#desc').textContent = item.desc;
  $('#prices').replaceChildren(...rows(item.price).map(([label, value]) => {
    const p = el('div', 'price');
    if (label) p.append(el('em', null, label));
    p.append(el('small', null, RESTAURANT.currency), el('b', null, money(value)));
    return p;
  }));
  $('#count').textContent = `${i + 1}/${LIST.length}`;
  $('#prev').disabled = i === 0;
  $('#next').disabled = i === LIST.length - 1;
  $('#hint').textContent = renderer ? getDish(i).hint : '';
}

function play() {
  if (current < 0) return;
  if (renderer) getDish(current).tapAt = performance.now();
  autoPlayed = true;
  pop(LIST[current]);
  navigator.vibrate?.(12);
}

// Draw one dish picture per frame for the strip at the bottom.
function drawThumb(now) {
  const i = thumbQueue.shift();
  if (i === undefined) return;
  const node = $(`#strip [data-i="${i}"]`);
  const ratio = renderer.getPixelRatio();
  const css = min(96, canvas.clientWidth, canvas.clientHeight), px = Math.floor(css * ratio);
  if (!node || px < 1) return;
  const dish = getDish(i);
  for (const d of cache.values()) d.root.visible = d === dish;
  dish.anim(now / 1000, 0, 0);
  dish.root.position.set(0, 0, 0);
  dish.root.rotation.set(0, 0.6, 0);
  dish.root.scale.setScalar(1);
  camera.aspect = 1;
  camera.updateProjectionMatrix();
  look(8.4, 0.6, dish.height);
  renderer.setViewport(0, 0, css, css);
  renderer.setScissor(0, 0, css, css);
  renderer.setScissorTest(true);
  renderer.render(scene, camera);
  const c = node.querySelector('canvas');
  c.width = c.height = px;
  c.getContext('2d').drawImage(canvas, 0, canvas.height - px, px, px, 0, 0, px, px);
  pictures.set(i, c);
  node.classList.add('ready');
  renderer.setScissorTest(false);
}

function look(distance, angle, height) {
  const y = min(height, 2.4) * 0.45;
  camera.position.set(0, y + sin(angle) * distance, cos(angle) * distance);
  camera.lookAt(0, y, 0);
}

const ease = (t) => 1 - (1 - t) ** 3;
const overshoot = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = min(0.05, (now - last) / 1000);
  last = now;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const size = renderer.getSize(new THREE.Vector2());
  if (size.x !== w || size.y !== h) renderer.setSize(w, h, false);
  drawThumb(now);

  const t = now / 1000, age = now - changedAt;
  const s = calm ? 1 : min(1, age / SWAP);
  if (!held) {
    spin += spinV + (calm ? 0 : dt * 0.45);
    spinV *= 0.92;
  }
  if (!autoPlayed && !calm && !held && age > 1000) play();

  const dish = getDish(current);
  for (const d of cache.values()) d.root.visible = d === dish || (d === leaving && s < 1);
  let p = 0;
  if (dish.tapAt >= 0) {
    p = (now - dish.tapAt) / DURATION;
    if (p >= 1) { p = 0; dish.tapAt = -1; }
  }
  const k = sin(PI * p);
  dish.anim(t, p, k);

  // New dish swoops in from one side while the old one leaves by the other.
  const float = calm ? 0 : (sin(t * 1.6) + 1) * 0.04;
  dish.root.position.set(direction * (1 - overshoot(s)) * 5, float + (1 - ease(s)) * 1.2, 0);
  dish.root.rotation.set(0, spin + direction * (1 - ease(s)) * PI * 2, direction * (1 - ease(s)) * -0.35);
  dish.root.scale.setScalar(0.5 + 0.5 * overshoot(s));
  if (leaving && leaving !== dish && s < 1) {
    leaving.tapAt = -1;
    leaving.anim(t, 0, 0);
    leaving.root.position.set(-direction * ease(s) * 5.5, 0, -ease(s) * 2);
    leaving.root.rotation.y += dt * 8;
    leaving.root.scale.setScalar(1 - ease(s) * 0.6);
  }

  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const half = THREE.MathUtils.degToRad(camera.fov / 2);
  const distance = (1.55 / sin(half) / min(1, (w / h) * 1.08)) * (1 + k * 0.2) / zoom;
  look(distance, pitch, dish.height + k * 1.2);
  renderer.setViewport(0, 0, w, h);
  renderer.setScissorTest(false);
  renderer.render(scene, camera);
}

// ---------- touch ----------
const points = new Map();
let moved = 0, gap = 0;
const spread = () => {
  const [a, b] = [...points.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
};
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  points.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (points.size === 1) moved = 0;
  if (points.size === 2) { gap = spread(); moved = 99; }
  held = true;
  spinV = 0;
});
canvas.addEventListener('pointermove', (e) => {
  const prev = points.get(e.pointerId);
  if (!prev) return;
  const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
  points.set(e.pointerId, { x: e.clientX, y: e.clientY });
  moved += abs(dx) + abs(dy);
  if (points.size === 2) {
    const next = spread();
    zoom = clamp(zoom * (next / (gap || next)), 0.7, 2);
    gap = next;
    return;
  }
  spin += dx * 0.012;
  spinV = dx * 0.012;
  pitch = clamp(pitch + dy * 0.007, 0.08, 1.35);
});
const release = (e) => {
  if (!points.delete(e.pointerId)) return;
  held = points.size > 0;
  if (e.type === 'pointerup' && !points.size && moved < 8) play();
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoom = clamp(zoom * (e.deltaY > 0 ? 0.92 : 1.08), 0.7, 2);
}, { passive: false });

// Swipe the name card left or right to change dish.
let swipe = null;
$('#info').addEventListener('pointerdown', (e) => { swipe = { x: e.clientX, y: e.clientY }; });
addEventListener('pointerup', (e) => {
  if (!swipe) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  swipe = null;
  if (abs(dx) > 45 && abs(dx) > abs(dy)) show(current + (dx < 0 ? 1 : -1));
});
$('#prev').onclick = () => show(current - 1);
$('#next').onclick = () => show(current + 1);
$('#replay').onclick = play;
addEventListener('keydown', (e) => {
  if ($('#all').open) return;
  if (e.key === 'ArrowRight') show(current + 1);
  if (e.key === 'ArrowLeft') show(current - 1);
});

// ---------- header, section icons, full list ----------
document.title = `${RESTAURANT.name} — Menu`;
$('#name').textContent = RESTAURANT.name;
const table = new URLSearchParams(location.search).get('table');
$('#tagline').textContent = table ? `Table ${table} · ${RESTAURANT.tagline}` : RESTAURANT.tagline;
$('#note').textContent = RESTAURANT.note;

for (const cat of CATEGORIES) {
  const first = LIST.findIndex((i) => i.cat === cat.id);
  if (first < 0) continue;
  const look = lookOf(cat);
  const button = el('button', 'cat');
  button.dataset.cat = cat.id;
  button.append(el('i', null, look.icon), el('span', null, cat.name));
  button.onclick = () => show(first);
  $('#cats').append(button);

  const group = el('section');
  group.style.setProperty('--tint', look.color);
  group.append(el('h3', null, `${look.icon} ${cat.name}`));
  LIST.forEach((item, i) => {
    if (item.cat !== cat.id) return;
    const row = el('button', 'row');
    const name = el('span', 'nm');
    name.append(...kinds(item).map(mark), item.name);
    const price = rows(item.price).map(([l, v]) => `${l ? `${l} ` : ''}${RESTAURANT.currency} ${money(v)}`).join('\n');
    row.append(el('i', null, iconOf(item)), name, el('span', 'pr', price));
    row.onclick = () => { $('#all').close(); show(i); };
    group.append(row);
  });
  $('#list').append(group);
}
$('#open-all').onclick = () => $('#all').showModal();
$('#close-all').onclick = () => $('#all').close();

show(0);
if (renderer) requestAnimationFrame(loop);
