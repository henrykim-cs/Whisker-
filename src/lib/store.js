import { COATS, EYES, HOUSE_CATS, PATTERNS, WALLS } from '../data/cats.js';

// Everything is kept in this browser. Reading and writing can both fail
// (private windows, full storage), and the site has to work without them.

export function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

export function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

// 'wsLikes' is the key the first version of Whisker Swipe used, so old likes still count.
export function loadLikes() {
  const raw = load('wsLikes', {}), out = {};
  if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw)) if (Number.isFinite(v) && v > 0) out[k] = Math.floor(v);
  return out;
}

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const text = (v, max, fallback = '') => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : fallback);

export function tidyCat(c) {
  const age = Math.round(Number(c.age));
  return {
    own: true,
    name: text(c.name, 14, 'My cat'),
    age: Number.isFinite(age) ? Math.min(30, Math.max(0, age)) : 1,
    bio: text(c.bio, 60, 'The one and only.'),
    coat: has(COATS, c.coat) ? c.coat : 'ginger',
    pattern: has(PATTERNS, c.pattern) ? c.pattern : 'tabby',
    eyes: has(EYES, c.eyes) ? c.eyes : 'green',
    wall: has(WALLS, c.wall) ? c.wall : 'sky',
    box: [text(c.box?.[0], 14, 'Cat'), text(c.box?.[1], 34, 'One of a kind')],
    photo: typeof c.photo === 'string' && c.photo.startsWith('data:image/') ? c.photo : null,
  };
}

export function loadCats() {
  const raw = load('wsCats', []), taken = new Set(HOUSE_CATS.map((c) => c.name));
  if (!Array.isArray(raw)) return [];
  return raw.filter((c) => c && typeof c === 'object').map(tidyCat).filter((c) => !taken.has(c.name) && taken.add(c.name));
}

// Cats are told apart by name, so a second Luna becomes Luna 2.
export function freeName(name, taken) {
  if (!taken.includes(name)) return name;
  let n = 2;
  while (taken.includes(`${name.slice(0, 11)} ${n}`)) n++;
  return `${name.slice(0, 11)} ${n}`;
}
