import * as THREE from 'three';

// The cardboard box. Everything printed on it is drawn on a 2D canvas.

export const BOX = { w: 2.7, h: 1.3, d: 1.9 };
const KRAFT = '#cf9f66', INK = '#54301a', TAPE = '#e2303f';

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// small repeatable random numbers, so the cardboard looks the same on every load
const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function kraft(x, w, h, seed = 7) {
  x.fillStyle = KRAFT;
  x.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let i = 0; i < w * h / 260; i++) {
    x.strokeStyle = r() > .5 ? `rgba(255,232,196,${.05 + r() * .13})` : `rgba(98,58,24,${.04 + r() * .11})`;
    x.lineWidth = .6 + r();
    const px = r() * w, py = r() * h, a = r() * 6.3, l = 3 + r() * 13;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l * .5); x.stroke();
  }
  // faint ribs where the corrugation shows through
  for (let i = 0; i < w; i += 11) { x.fillStyle = 'rgba(98,58,24,.035)'; x.fillRect(i, 0, 5, h); }
}

const texture = (c) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

function fit(x, text, font, size, max) {
  do { x.font = `${size}px ${font}`; size -= 2; } while (size > 20 && x.measureText(text).width > max);
}

function arrowsUp(x, px, py, s) {
  x.save(); x.translate(px, py); x.scale(s, s); x.lineWidth = 9; x.lineCap = 'round'; x.lineJoin = 'round';
  for (const o of [0, 46]) {
    x.beginPath(); x.moveTo(o, 74); x.lineTo(o, 10); x.moveTo(o - 16, 28); x.lineTo(o, 8); x.lineTo(o + 16, 28); x.stroke();
  }
  x.beginPath(); x.moveTo(-22, 92); x.lineTo(68, 92); x.stroke();
  x.restore();
}

export function drawPrint(c, [title, line]) {
  const x = c.getContext('2d'), w = c.width, h = c.height;
  kraft(x, w, h, 11 + title.length);
  x.globalAlpha = .88;
  x.fillStyle = x.strokeStyle = INK;
  x.textBaseline = 'alphabetic';
  fit(x, title, '"Bagel Fat One", system-ui, sans-serif', 168, 700);
  x.fillText(title, 62, 268);
  x.font = '600 38px "Wix Madefor Text Variable", system-ui, sans-serif';
  x.fillText(line, 68, 326, 700);
  arrowsUp(x, 862, 176, 1.32);
  x.globalAlpha = 1;
  // printed tape around the bottom of the box
  x.fillStyle = TAPE;
  x.fillRect(0, 376, w, 66);
  x.fillStyle = 'rgba(255,255,255,.16)';
  x.fillRect(0, 376, w, 7);
  x.fillStyle = '#fff';
  x.font = '34px "Bagel Fat One", system-ui, sans-serif';
  for (let i = -40; i < w; i += 236) x.fillText('Cat inside', i, 421);
}

// The crates under the winners, with their place printed on the front.
export function drawPedestal(place, w, h) {
  const c = canvas(768, Math.round(768 * h / w)), x = c.getContext('2d');
  kraft(x, c.width, c.height, 31 + place);
  x.globalAlpha = .88; x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `${Math.min(260, c.height * .82)}px "Bagel Fat One", system-ui, sans-serif`;
  x.fillText(place, c.width / 2, c.height * .53);
  return texture(c);
}

let shared;
function parts() {
  if (shared) return shared;
  const side = canvas(512, 256); kraft(side.getContext('2d'), 512, 256);
  const flute = canvas(512, 16), f = flute.getContext('2d');
  f.fillStyle = '#e3bd8a'; f.fillRect(0, 0, 512, 16);
  f.strokeStyle = '#8d5c31'; f.lineWidth = 2.4; f.beginPath();
  for (let i = 0; i <= 512; i++) f.lineTo(i, 8 + Math.sin(i / 512 * Math.PI * 2 * 34) * 5);
  f.stroke();
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: .95, ...o });
  shared = {
    kraft: std({ map: texture(side) }),
    inner: std({ map: texture(side), color: '#b08a66' }),
    edge: std({ map: texture(flute) }),
    tape: std({ color: TAPE, roughness: .5 }),
  };
  return shared;
}

const wall = (w, h, d, mats) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  m.castShadow = m.receiveShadow = true;
  return m;
};

export class Box {
  constructor() {
    const { w, h, d } = BOX, t = .055, { kraft: k, inner, edge, tape } = parts();
    this.group = new THREE.Group();
    this.canvas = canvas(1024, 493);
    this.face = new THREE.MeshStandardMaterial({ map: texture(this.canvas), roughness: .95 });
    // face order in three.js: right, left, top, bottom, front, back
    const front = wall(w, h, t, [k, k, edge, k, this.face, inner]); front.position.set(0, h / 2, d / 2);
    const back = wall(w, h, t, [k, k, edge, k, inner, k]); back.position.set(0, h / 2, -d / 2);
    const left = wall(t, h, d - t, [inner, k, edge, k, k, k]); left.position.set(-w / 2, h / 2, 0);
    const right = wall(t, h, d - t, [k, inner, edge, k, k, k]); right.position.set(w / 2, h / 2, 0);
    const floor = wall(w, t, d, inner); floor.position.y = t / 2;
    this.group.add(front, back, left, right, floor);
    for (const s of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(d + t, .174), tape);
      strip.position.set(s * (w / 2 + t / 2 + .003), h * (1 - 409 / 493), 0);
      strip.rotation.y = s * Math.PI / 2;
      strip.receiveShadow = true;
      this.group.add(strip);
    }
    const flap = (fw, fl, axis, at) => {
      const pivot = new THREE.Group(), m = wall(axis === 'x' ? fl : fw, t * .8, axis === 'x' ? fw : fl, [edge, edge, k, inner, edge, edge]);
      pivot.position.set(...at); pivot.add(m); this.group.add(pivot);
      return [pivot, m];
    };
    const [r, rm] = flap(d - .04, .62, 'x', [w / 2, h, 0]); rm.position.x = .31;
    const [l, lm] = flap(d - .04, .62, 'x', [-w / 2, h, 0]); lm.position.x = -.31;
    const [b, bm] = flap(w - .04, .95, 'z', [0, h, -d / 2]); bm.position.z = -.475;
    const [f, fm] = flap(w - .16, .92, 'z', [0, h - .01, d / 2 - .03]); fm.position.z = .46;
    this.flaps = { r, l, b, f };
    this.close = 0;
  }
  print(lines) { drawPrint(this.canvas, lines); this.face.map.needsUpdate = true; }
  // 0 = open, 1 = shut
  set close(v) {
    const { r, l, b, f } = this.flaps, lerp = THREE.MathUtils.lerp;
    this._close = v;
    r.rotation.z = lerp(-.82, Math.PI, v);
    l.rotation.z = lerp(.7, -Math.PI, v);
    b.rotation.x = lerp(.98, Math.PI, v);
    f.rotation.x = lerp(Math.PI / 2 + .02, Math.PI, v);
  }
  get close() { return this._close; }
  dispose() { this.face.map.dispose(); this.face.dispose(); this.group.traverse((o) => o.geometry?.dispose()); }
}
