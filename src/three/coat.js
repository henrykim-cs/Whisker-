import * as THREE from 'three';
import { bump, smooth, FACE } from './geometry.js';
import { COATS } from '../data/cats.js';

// Paints a cat. Each function answers one question: what colour is the fur at this spot?

const unit = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const band = (x, at, w) => smooth(w, w * .45, Math.abs(x - at));
// cheap wobble so edges look like fur, not like a vector drawing
const wob = (d, f) => Math.sin(d.x * f + 1.3 * Math.sin(d.y * f * 1.7)) * Math.sin(d.y * f * .9 + d.z * f * 1.1);

const LEFT = unit(-.62, .52, .5), RIGHT = unit(.78, .5, .1), SPOT = unit(.62, -.38, .7);

export function painter(cat) {
  const c = COATS[cat.coat] || COATS.ginger;
  const base = rgb(c.base), mark = rgb(c.mark), light = rgb(c.light);
  const white = rgb('#fbf7f0'), dark = rgb(cat.coat === 'black' ? '#d9772c' : '#3b302e');
  const pale = mix(base, light, .74); // a points cat is mostly light, with the colour at the edges
  const p = cat.pattern;
  const muzzle = (d) => Math.min(1, 1.15 * bump(d, FACE.muzzle, .46) + .8 * bump(d, FACE.chin, .4));

  const head = {
    plain: (d) => mix(base, light, .5 * muzzle(d)),
    tabby: (d) => {
      let k = mix(base, light, .92 * smooth(.25, .75, muzzle(d)));
      k = mix(k, light, .55 * Math.max(bump(d, FACE.brow[0], .17), bump(d, FACE.brow[1], .17)));
      const w = wob(d, 9) * .02, ax = Math.abs(d.x);
      // the M on the forehead, running back over the crown
      const fan = ax / (.62 + .5 * smooth(.2, .9, d.y)) + w;
      const crown = smooth(.36, .47, d.y + w) * smooth(-.95, -.5, d.z);
      let s = Math.max(band(fan, 0, .062), band(fan, .24, .066), band(fan, .47, .06)) * crown;
      s = Math.max(s, band(d.y + .55 * (ax - .2) + w, .43, .045) * smooth(.62, .5, ax) * smooth(.12, .2, ax) * smooth(.3, .6, d.z));
      // two swipes from the corner of each eye
      const cheek = smooth(.62, .72, ax) * smooth(-.75, -.2, d.z);
      s = Math.max(s, band(d.y + .3 * (ax - .7) + w, -.02, .055) * cheek, band(d.y + .25 * (ax - .7) + w, -.27, .055) * cheek);
      return mix(k, mark, s * .95);
    },
    tuxedo: (d) => {
      const w = wob(d, 8) * .035;
      const half = .035 + .62 * smooth(.3, -.5, d.y);
      const blaze = smooth(half + .035, half - .035, Math.abs(d.x) + w) * smooth(-.05, .25, d.z) * smooth(.62, .5, d.y);
      return mix(base, light, blaze);
    },
    patches: (d) => {
      const w = wob(d, 6) * .14 + wob(d, 13) * .05;
      let k = white;
      k = mix(k, base, smooth(.42, .5, bump(d, LEFT, .78) + w * .6));
      k = mix(k, dark, smooth(.42, .5, bump(d, RIGHT, .8) + w * .5));
      k = mix(k, base, smooth(.5, .58, bump(d, SPOT, .3) + w * .4));
      return k;
    },
    points: (d) => {
      const m = smooth(.22, .72, bump(d, unit(0, -.14, .99), .74));
      return mix(pale, mark, m * .94);
    },
  }[p] || (() => base);

  const body = {
    plain: () => base,
    tabby: (d) => {
      const s = band(((d.y * 4.2 + wob(d, 4) * .25) % 1 + 1) % 1, .5, .2) * smooth(.25, .5, Math.abs(d.x));
      return mix(mix(base, light, .85 * bump(d, unit(0, .4, .92), .5)), mark, s);
    },
    tuxedo: (d) => mix(base, light, smooth(.05, .3, d.z) * smooth(.66, .54, Math.abs(d.x) + wob(d, 7) * .04)),
    patches: (d) => mix(white, base, smooth(.5, .62, bump(d, unit(-.8, .2, .5), .7) + wob(d, 6) * .1)),
    points: (d) => mix(pale, light, .5 * bump(d, unit(0, .4, .92), .6)),
  }[p] || (() => base);

  // t runs from the shoulder (0) to the toes (1); side is 0 for the left paw, 1 for the right
  const limb = {
    plain: () => base,
    tabby: (t) => mix(mix(base, light, smooth(.72, .9, t) * .8), mark, band((t * 3.1) % 1, .5, .17) * smooth(.8, .62, t)),
    tuxedo: () => light,
    patches: (t, side) => (side ? white : mix(base, white, smooth(.76, .86, t))),
    points: (t) => mix(pale, mark, smooth(.1, .75, t)),
  }[p] || (() => base);

  const tail = {
    plain: () => base,
    tabby: (s) => mix(base, mark, Math.max(band((s * 6.5) % 1, .5, .24), smooth(.86, .92, s))),
    tuxedo: (s) => mix(base, light, smooth(.86, .9, s)),
    patches: (s) => (s < .38 ? dark : s < .74 ? base : white),
    points: (s) => mix(pale, mark, smooth(0, .45, s)),
  }[p] || (() => base);

  const ear = {
    plain: () => base, tuxedo: () => base,
    tabby: (side, t) => mix(base, mark, .55 * smooth(.35, 1, t)),
    patches: (side) => (side ? dark : base),
    points: () => mark,
  }[p] || (() => base);

  const lid = { patches: (side) => (side ? white : base), points: () => mix(pale, mark, .8), tuxedo: () => base, plain: () => base, tabby: () => base }[p];

  return { head, body, limb, tail, ear, lid: (side) => lid(side), nose: rgb(p === 'patches' ? '#ef8f98' : p === 'points' ? '#4a3029' : p === 'tuxedo' ? '#f0929c' : c.nose), base, mark, light };
}

// Bakes a paint function onto the skin of a sphere-like part.
export function paintTexture(fn, w, h, old) {
  const data = old ? old.image.data : new Uint8Array(w * h * 4);
  const d = new THREE.Vector3();
  for (let y = 0, i = 0; y < h; y++) {
    const th = (1 - (y + .5) / h) * Math.PI, st = Math.sin(th), ct = Math.cos(th);
    for (let x = 0; x < w; x++, i += 4) {
      const ph = ((x + .5) / w - .5) * Math.PI * 2;
      const k = fn(d.set(st * Math.sin(ph), ct, st * Math.cos(ph)));
      data[i] = k[0]; data[i + 1] = k[1]; data[i + 2] = k[2]; data[i + 3] = 255;
    }
  }
  if (old) { old.needsUpdate = true; return old; }
  const t = new THREE.DataTexture(data, w, h);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
