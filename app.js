// "Choose and see": a botanical café menu with a live 3D dish turntable.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RESTAURANT, CATEGORIES, ITEMS } from './menu.js';
import { buildDish } from './dishes.js';
import './cafe.js';

const { PI, sin, abs, min, max } = Math;
const clamp = THREE.MathUtils.clamp;
const $ = (s) => document.querySelector(s);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(pointer: fine)').matches;
const money = (n) => n.toLocaleString('en-IN');

const LIST = CATEGORIES.flatMap((c) => ITEMS.filter((i) => i.cat === c.id).map((i) => ({ ...i, category: c })));
const two = (item) => typeof item.price === 'object';
const serves = (item, diet) => diet === 'all' || (two(item) ? true : item.veg === (diet === 'veg'));

let diet = 'all', query = '';
let visible = LIST.map((_, i) => i);
const priceRows = (item) => {
  if (!two(item)) return [['', item.price]];
  const all = [['Veg', item.price.veg, 'veg'], ['Non-veg', item.price.nonveg, 'nonveg']];
  return all.filter(([, , kind]) => diet === 'all' || diet === kind);
};

// SVG icon helper for small card/sheet controls.
const svgNS = 'http://www.w3.org/2000/svg';
function lineIcon(paths) {
  const s = document.createElementNS(svgNS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const p = document.createElementNS(svgNS, 'path');
    p.setAttribute('d', d);
    s.append(p);
  }
  return s;
}
const plusIcon = () => lineIcon(['M12 5v14M5 12h14']);
const minusIcon = () => lineIcon(['M5 12h14']);

function actionLabel(hint) {
  if (!hint) return 'Play effect';
  let text = hint.trim();
  text = text.replace(/^Tap\s+to\s+/i, '');
  text = text.replace(/^Tap\s+for\s+(?:a\s+|an\s+)?/i, '');
  text = text.replace(/\s+again\b/i, '');
  text = text.trim();
  if (!text) return 'Play effect';
  if (/^spin$/i.test(text)) return 'Spin dish';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// ---------- 3D stage ----------
const stage = $('#stage');
const canvas = $('#view');
const playBtn = $('#play-action');
const orderSheet = $('#order-sheet');

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
} catch (err) {
  console.warn('3D is not available on this device', err);
  document.body.classList.add('flat');
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
if (renderer) {
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.65;

  const hemi = new THREE.HemisphereLight(0xfff5e4, 0x162d22, 0.45);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffedd0, 2.1);
  sun.position.set(2.5, 7, 3.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 16 });
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  const rimLight = new THREE.DirectionalLight(0xffd28e, 0.85);
  rimLight.position.set(-3.2, 4.2, -3.8);
  scene.add(rimLight);

  // Walnut turntable with a brass edge and inner inlay ring.
  const wood = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.42 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9b36c, roughness: 0.25, metalness: 1 });
  const table = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.88, 0.14, 96), wood);
  table.position.y = -0.075;
  table.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.018, 8, 128), brass);
  rim.rotation.x = PI / 2;
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.76, 0.006, 8, 96), brass);
  innerRing.rotation.x = PI / 2;
  innerRing.position.y = 0.001;
  scene.add(table, rim, innerRing);
}

function fit(group) {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3();
  group.traverseVisible((o) => { if (o.isMesh) box.expandByObject(o, true); });
  return { size: box.getSize(new THREE.Vector3()), center: box.getCenter(new THREE.Vector3()), min: box.min };
}

// Give every model the same size, standing on the turntable.
function frame(dish, model) {
  dish.inner.scale.setScalar(1);
  dish.inner.position.set(0, 0, 0);
  const { size, center, min: low } = fit(model);
  const s = 1.6 / max(Math.hypot(size.x, size.z) * 0.46, size.y * 0.8);
  dish.inner.scale.setScalar(s);
  dish.inner.position.set(-center.x * s, -low.y * s, -center.z * s);
  dish.height = size.y * s;
  dish.inner.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = !o.material.transparent;
    o.receiveShadow = true;
  });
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
  const dish = { root, inner, anim: made.anim, hint: made.hint, tapAt: -1, duration: made.duration || DURATION, room: made.room || 0 };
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
      if (i === current) $('#play-label').textContent = actionLabel(dish.hint);
    }, undefined, () => console.warn(`Could not load ${item.glb}; showing the drawn dish instead.`));
  }
  return dish;
}

// ---------- helpers for dietary marks ----------
function mark(kind) {
  const m = el('i', `mark ${kind}`);
  m.setAttribute('role', 'img');
  m.setAttribute('aria-label', kind === 'veg' ? 'Vegetarian' : 'Non-vegetarian');
  return m;
}
const itemKinds = (item) => (two(item) ? ['veg', 'nonveg'] : [item.veg ? 'veg' : 'nonveg']);

// ---------- selection ----------
let current = -1, leaving = null, changedAt = 0;
let spin = 0.5, spinV = 0, pitch = 0.46, zoom = 1, held = false, autoPlayed = false;
const DURATION = 2400, SWAP = 700;

const cardOf = new Map();
const tabOf = new Map();
const sectionOf = new Map();

function setActiveTab(catId) {
  for (const [cat, tab] of tabOf) {
    const on = cat === catId;
    if (on && !tab.classList.contains('on')) {
      const cats = $('#cats');
      const targetLeft = tab.offsetLeft - cats.clientWidth / 2 + tab.offsetWidth / 2;
      cats.scrollTo({ left: max(0, targetLeft), behavior: calm ? 'auto' : 'smooth' });
    }
    tab.classList.toggle('on', on);
  }
}

function updateCounter() {
  const counter = $('#counter');
  if (!visible.length || current < 0) {
    counter.textContent = '0 / 0';
    return;
  }
  const at = visible.indexOf(current);
  counter.textContent = `${at >= 0 ? at + 1 : 0} / ${visible.length}`;
}

function showCaption() {
  if (current < 0 || !LIST[current]) return;
  const item = LIST[current];
  $('#kicker').textContent = item.category.name;
  $('#title').textContent = item.name;
  $('#desc').textContent = item.desc;
  $('#stage-marks').replaceChildren(...itemKinds(item).map(mark));
  $('#amount').replaceChildren(...priceRows(item).map(([label, value]) => {
    const line = el('div');
    if (label) line.append(el('small', null, label));
    line.append(`${RESTAURANT.currency} ${money(value)}`);
    return line;
  }));
  const at = visible.indexOf(current);
  $('#prev').disabled = at <= 0;
  $('#next').disabled = at < 0 || at >= visible.length - 1;
  updateCounter();
  if (renderer) {
    const dish = getDish(current);
    $('#play-label').textContent = actionLabel(dish.hint);
  }
}

function select(i) {
  if (i === current) return;
  leaving = current >= 0 && renderer ? getDish(current) : null;
  if (current >= 0) {
    const oldCard = cardOf.get(current);
    if (oldCard) {
      oldCard.dataset.selected = 'false';
      oldCard.querySelector('.card-main').setAttribute('aria-pressed', 'false');
    }
  }
  current = i;
  const item = LIST[i];
  const card = cardOf.get(i);
  if (card) {
    card.dataset.selected = 'true';
    card.querySelector('.card-main').setAttribute('aria-pressed', 'true');
  }
  setActiveTab(item.cat);

  changedAt = performance.now();
  spin = 0.5;
  spinV = 0;
  pitch = 0.46;
  zoom = 1;
  autoPlayed = false;
  if (renderer) {
    const dish = getDish(i);
    if (!calm && dish.room) {
      dish.tapAt = changedAt;
      autoPlayed = true;
    }
    playBtn.style.setProperty('--p', '0');
    playBtn.classList.remove('playing');
  }
  showCaption();
  const caption = $('#caption');
  caption.classList.remove('in');
  void caption.offsetWidth;
  caption.classList.add('in');
}

// ---------- category scroll-spy ----------
let spyLockUntil = 0;
let spyRaf = 0;
function updateScrollSpy() {
  spyRaf = 0;
  if (performance.now() < spyLockUntil) return;
  const menu = $('#menu');
  const topLine = menu.scrollTop + 80;
  let activeCat = null;
  for (const cat of CATEGORIES) {
    const section = sectionOf.get(cat.id);
    if (!section || section.hidden) continue;
    if (activeCat === null) activeCat = cat.id;
    if (section.offsetTop <= topLine) activeCat = cat.id;
    else break;
  }
  if (menu.scrollTop + menu.clientHeight >= menu.scrollHeight - 4) {
    for (const cat of CATEGORIES) {
      const section = sectionOf.get(cat.id);
      if (section && !section.hidden) activeCat = cat.id;
    }
  }
  if (activeCat) setActiveTab(activeCat);
}

$('#menu').addEventListener('scroll', () => {
  if (!spyRaf) spyRaf = requestAnimationFrame(updateScrollSpy);
}, { passive: true });
for (const type of ['pointerdown', 'wheel']) {
  $('#menu').addEventListener(type, () => { spyLockUntil = 0; }, { passive: true });
}

// ---------- order shortlist (picks) ----------
const picks = new Map(); // key -> { index, variant, label, price, qty }

function activePickMeta(i) {
  const item = LIST[i];
  if (!two(item)) {
    return { key: item.id, variant: null, label: '', price: item.price };
  }
  const variant = diet === 'nonveg' ? 'nonveg' : 'veg';
  return {
    key: `${item.id}:${variant}`,
    variant,
    label: variant === 'veg' ? 'Veg' : 'Non-veg',
    price: item.price[variant],
  };
}

function itemPickTotal(i) {
  const item = LIST[i];
  if (!two(item)) return picks.get(item.id)?.qty || 0;
  const meta = activePickMeta(i);
  return picks.get(meta.key)?.qty || 0;
}

function changePick(i, delta, explicitKey = null) {
  const item = LIST[i];
  let key, variant, label, price;
  if (explicitKey && picks.has(explicitKey)) {
    ({ variant, label, price } = picks.get(explicitKey));
    key = explicitKey;
  } else {
    ({ key, variant, label, price } = activePickMeta(i));
  }
  const existing = picks.get(key);
  const nextQty = (existing?.qty || 0) + delta;
  if (nextQty <= 0) picks.delete(key);
  else picks.set(key, { index: i, variant, label, price, qty: nextQty });

  if (delta > 0 && i !== current) select(i);
  renderCardPick(i);
  renderOrderState();
}

function renderCardPick(i) {
  const card = cardOf.get(i);
  if (!card) return;
  const slot = card.querySelector('.card-pick');
  const item = LIST[i];
  const qty = itemPickTotal(i);
  if (qty <= 0) {
    const add = el('button', 'add-btn');
    add.type = 'button';
    add.setAttribute('aria-label', `Add ${item.name}`);
    add.append(plusIcon());
    add.onclick = () => changePick(i, 1);
    slot.replaceChildren(add);
    return;
  }
  const stepper = el('div', 'stepper');
  const dec = el('button');
  dec.type = 'button';
  dec.setAttribute('aria-label', `Remove one ${item.name}`);
  dec.append(minusIcon());
  dec.onclick = () => changePick(i, -1);

  const count = el('span', null, String(qty));
  count.setAttribute('aria-live', 'polite');

  const inc = el('button');
  inc.type = 'button';
  inc.setAttribute('aria-label', `Add one more ${item.name}`);
  inc.append(plusIcon());
  inc.onclick = () => changePick(i, 1);

  stepper.append(dec, count, inc);
  slot.replaceChildren(stepper);
}

function renderOrderState() {
  let count = 0;
  let total = 0;
  for (const entry of picks.values()) {
    count += entry.qty;
    total += entry.qty * entry.price;
  }
  const tray = $('#tray');
  tray.hidden = count === 0;
  $('#tray-count').textContent = `${count} ${count === 1 ? 'item' : 'items'}`;
  $('#tray-total').textContent = `${RESTAURANT.currency} ${money(total)}`;
  $('#sheet-total').textContent = `${RESTAURANT.currency} ${money(total)}`;

  const sheetList = $('#sheet-list');
  if (!count) {
    sheetList.replaceChildren(el('p', 'sheet-empty', 'No items selected yet'));
    if (orderSheet.open) orderSheet.close();
    return;
  }

  const rows = [];
  for (const [key, entry] of picks) {
    const item = LIST[entry.index];
    const row = el('div', 'sheet-row');
    const info = el('div', 'sheet-row-info');
    info.append(el('div', 'sheet-row-name', item.name));
    const metaText = entry.label
      ? `${entry.label} · ${RESTAURANT.currency} ${money(entry.price)}`
      : `${RESTAURANT.currency} ${money(entry.price)}`;
    info.append(el('div', 'sheet-row-meta', metaText));

    const end = el('div', 'sheet-row-end');
    const stepper = el('div', 'stepper');
    const dec = el('button');
    dec.type = 'button';
    dec.setAttribute('aria-label', `Remove one ${item.name}`);
    dec.append(minusIcon());
    dec.onclick = () => changePick(entry.index, -1, key);

    const qtyEl = el('span', null, String(entry.qty));
    const inc = el('button');
    inc.type = 'button';
    inc.setAttribute('aria-label', `Add one more ${item.name}`);
    inc.append(plusIcon());
    inc.onclick = () => changePick(entry.index, 1, key);

    stepper.append(dec, qtyEl, inc);
    const sum = el('div', 'sheet-row-sum', `${RESTAURANT.currency} ${money(entry.qty * entry.price)}`);
    end.append(stepper, sum);
    row.append(info, end);
    rows.push(row);
  }
  sheetList.replaceChildren(...rows);
}

// ---------- menu list ----------
function buildList() {
  for (const cat of CATEGORIES) {
    const dishes = LIST.map((item, i) => [item, i]).filter(([item]) => item.cat === cat.id);
    if (!dishes.length) continue;

    const section = el('section');
    const head = el('div', 'section-head');
    head.append(el('h3', null, cat.name), el('span', 'sec-count'));
    const grid = el('div', 'section-grid');

    for (const [item, i] of dishes) {
      const card = el('div', 'card');
      card.dataset.selected = 'false';

      const main = el('button', 'card-main');
      main.type = 'button';
      main.setAttribute('aria-pressed', 'false');

      const top = el('span', 'card-top');
      const marks = el('span', 'marks');
      marks.append(...itemKinds(item).map(mark));
      top.append(marks, el('span', 'dish', item.name), el('span', 'viewing-tag', '3D'));

      const desc = el('span', 'card-desc', item.desc);
      main.append(top, desc);

      // Click once to view in 3D without jumping scroll; click active card to replay animation.
      main.onclick = () => (i === current ? play() : select(i));

      const foot = el('div', 'card-foot');
      const price = el('span', 'card-price');
      const pick = el('div', 'card-pick');
      foot.append(price, pick);
      foot.onclick = (e) => {
        if (!e.target.closest('.card-pick')) (i === current ? play() : select(i));
      };

      card.append(main, foot);
      grid.append(card);
      cardOf.set(i, card);
      renderCardPick(i);
    }

    section.append(head, grid);
    $('#list').append(section);
    sectionOf.set(cat.id, section);

    const tab = el('button');
    tab.type = 'button';
    tab.append(el('span', 'cat-name', cat.name), el('span', 'cat-count'));
    tab.onclick = () => {
      const sectionEl = sectionOf.get(cat.id);
      const target = visible.find((i) => LIST[i].cat === cat.id);
      spyLockUntil = performance.now() + 650;
      setActiveTab(cat.id);
      if (sectionEl) {
        $('#menu').scrollTo({ top: sectionEl.offsetTop, behavior: calm ? 'auto' : 'smooth' });
      }
      if (target !== undefined) select(target);
    };
    $('#cats').append(tab);
    tabOf.set(cat.id, tab);
  }
}

function applyFilters() {
  visible = [];
  const catCounts = new Map();
  LIST.forEach((item, i) => {
    const match = serves(item, diet) && (!query || `${item.name} ${item.desc} ${item.category.name}`.toLowerCase().includes(query));
    const card = cardOf.get(i);
    card.hidden = !match;
    card.querySelector('.card-price').textContent = priceRows(item).map(([, v]) => `${RESTAURANT.currency} ${money(v)}`).join(' / ');
    if (two(item)) renderCardPick(i);
    if (match) {
      visible.push(i);
      catCounts.set(item.cat, (catCounts.get(item.cat) || 0) + 1);
    }
  });

  for (const cat of CATEGORIES) {
    const n = catCounts.get(cat.id) || 0;
    const section = sectionOf.get(cat.id);
    const tab = tabOf.get(cat.id);
    if (section) {
      section.hidden = n === 0;
      section.querySelector('.sec-count').textContent = `${n} ${n === 1 ? 'item' : 'items'}`;
    }
    if (tab) {
      tab.hidden = n === 0;
      tab.querySelector('.cat-count').textContent = String(n);
    }
  }

  $('#clear-search').hidden = query.length === 0;
  $('#empty').hidden = visible.length > 0;

  if (!visible.length) {
    updateCounter();
    $('#prev').disabled = true;
    $('#next').disabled = true;
    return;
  }

  const next = visible.includes(current) ? current : visible[0];
  if (next !== current) select(next);
  else showCaption();
}

for (const button of $('#diet').children) {
  button.onclick = () => {
    diet = button.dataset.diet;
    for (const b of $('#diet').children) b.setAttribute('aria-pressed', String(b === button));
    applyFilters();
  };
}

$('#search').oninput = (e) => {
  query = e.target.value.trim().toLowerCase();
  applyFilters();
};

$('#clear-search').onclick = () => {
  $('#search').value = '';
  query = '';
  applyFilters();
  $('#search').focus();
};

$('#reset-filters').onclick = () => {
  diet = 'all';
  query = '';
  $('#search').value = '';
  for (const b of $('#diet').children) b.setAttribute('aria-pressed', String(b.dataset.diet === 'all'));
  applyFilters();
};

// ---------- order dialog controls ----------
$('#open-tray').onclick = () => {
  if (picks.size > 0 && !orderSheet.open) orderSheet.showModal();
};
$('#close-sheet').onclick = () => orderSheet.close();
$('#done-sheet').onclick = () => orderSheet.close();
$('#clear-sheet').onclick = () => {
  const affected = new Set([...picks.values()].map((entry) => entry.index));
  picks.clear();
  for (const i of affected) renderCardPick(i);
  renderOrderState();
};
orderSheet.addEventListener('click', (e) => {
  if (e.target === orderSheet) orderSheet.close();
});

// ---------- fullscreen & navigation ----------
function open() {
  if (!renderer || stage.classList.contains('full')) return;
  stage.classList.add('full');
  history.pushState({ full: true }, '');
  changedAt = performance.now();
  autoPlayed = false;
}

function close() {
  stage.classList.remove('full');
  zoom = 1;
}

addEventListener('popstate', close);
$('#expand').onclick = open;
$('#shrink').onclick = () => history.back();

function resetView() {
  spin = 0.5;
  spinV = 0;
  pitch = 0.46;
  zoom = 1;
}
$('#reset-view').onclick = resetView;
canvas.addEventListener('dblclick', resetView);

function step(by) {
  const next = visible[visible.indexOf(current) + by];
  if (next === undefined) return;
  spyLockUntil = performance.now() + 650;
  select(next);
  cardOf.get(next)?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
}
$('#prev').onclick = () => step(-1);
$('#next').onclick = () => step(1);

addEventListener('keydown', (e) => {
  const inInput = e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA';
  if (inInput) {
    if (e.key === 'Escape') {
      if (e.target.value) {
        e.target.value = '';
        query = '';
        applyFilters();
      }
      e.target.blur();
    }
    return;
  }
  if (orderSheet.open) return;
  if (e.key === 'ArrowRight') step(1);
  else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === 'Escape' && stage.classList.contains('full')) history.back();
  else if (e.key === '/') {
    e.preventDefault();
    $('#search').focus();
  } else if (e.key === 'f' || e.key === 'F') {
    if (stage.classList.contains('full')) history.back();
    else open();
  } else if (e.key === ' ' && e.target === document.body) {
    e.preventDefault();
    play();
  }
});

// ---------- touch & pointer interaction on 3D dish ----------
const points = new Map();
let moved = 0, gap = 0;
const spread = () => {
  const [a, b] = [...points.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
};

function play() {
  if (current < 0 || !renderer) return;
  getDish(current).tapAt = performance.now();
  autoPlayed = true;
  navigator.vibrate?.(10);
}
playBtn.onclick = play;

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
    zoom = clamp(zoom * (next / (gap || next)), 0.72, 1.85);
    gap = next;
    return;
  }
  spin += dx * 0.012;
  spinV = dx * 0.012;
  pitch = clamp(pitch + dy * 0.007, 0.1, 1.3);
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
  zoom = clamp(zoom * (1 - e.deltaY * 0.0012), 0.72, 1.85);
}, { passive: false });

// ---------- animation loop ----------
const ease = (t) => 1 - (1 - t) ** 3;
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = min(0.05, (now - last) / 1000);
  last = now;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h || current < 0) return;
  const size = renderer.getSize(new THREE.Vector2());
  if (size.x !== w || size.y !== h) renderer.setSize(w, h, false);

  const t = now / 1000, age = now - changedAt;
  const s = calm ? 1 : min(1, age / SWAP);
  if (!held) {
    spin += spinV + (calm ? 0 : dt * 0.35);
    spinV *= 0.92;
  }
  if (!autoPlayed && !calm && !held && age > 900) play();

  const dish = getDish(current);
  for (const d of cache.values()) d.root.visible = d === dish || (d === leaving && s < 0.45);
  let p = 0;
  if (dish.tapAt >= 0) {
    p = clamp((now - dish.tapAt) / dish.duration, 0.0001, 1);
    if (p >= 1) { p = 0; dish.tapAt = -1; }
  }
  playBtn.style.setProperty('--p', p.toFixed(3));
  playBtn.classList.toggle('playing', p > 0);

  const room = dish.room && p ? dish.room * min(1, p * 8, (1 - p) * 8) : 0;
  const k = dish.room ? 0 : sin(PI * p);
  dish.anim(t, p, dish.room ? sin(PI * p) : k);

  // Settle the new dish down while the previous sinks away.
  const arrive = ease(clamp((s - 0.25) / 0.75, 0, 1));
  dish.root.position.set(0, (1 - arrive) * 1.3, 0);
  dish.root.rotation.set(0, spin - (1 - arrive) * 1.8, 0);
  dish.root.scale.setScalar(max(0.001, arrive));
  if (leaving && leaving !== dish && s < 0.45) {
    const go = s / 0.45;
    leaving.anim(t, 0, 0);
    leaving.tapAt = -1;
    leaving.root.position.set(0, -go * 0.3, 0);
    leaving.root.scale.setScalar(max(0.001, 1 - go * go));
  }

  // Fit the turntable cleanly above the floating caption card.
  const full = stage.classList.contains('full');
  const captionH = $('#caption').offsetHeight || 0;
  const aspect = w / h;
  const half = THREE.MathUtils.degToRad(camera.fov / 2);
  const tan = Math.tan(half);
  const need = max(2.15 / (tan * aspect), (full ? 2.45 : 2.32) / tan);
  const distance = (need * (1 + k * 0.14 + room)) / zoom;
  const y = min(dish.height, 2.4) * 0.38 + k * 0.35 + room * 1.7;
  camera.aspect = aspect;
  camera.position.set(0, y + sin(pitch) * distance, Math.cos(pitch) * distance);
  camera.lookAt(0, y, 0);

  const compact = !full && h < 420;
  const offsetY = clamp((captionH / h) * (full ? 0.5 : compact ? 0.62 : 0.44), 0.04, 0.28);
  camera.setViewOffset(w, h, 0, h * offsetY, w, h);
  renderer.render(scene, camera);
}

// ---------- start ----------
document.title = `${RESTAURANT.name} — Menu`;
$('#name').textContent = RESTAURANT.name;
const table = new URLSearchParams(location.search).get('table');
const tagline = table ? `Table ${table}` : RESTAURANT.tagline;
$('#tagline').textContent = tagline;
$('#sheet-sub').textContent = table ? `${RESTAURANT.name} · Table ${table}` : RESTAURANT.name;
$('#note').textContent = RESTAURANT.note;
$('#hint').textContent = finePointer ? 'Drag to rotate · Scroll to zoom' : 'Drag to turn · Pinch to zoom';

buildList();
applyFilters();
renderOrderState();
if (renderer) requestAnimationFrame(loop);
