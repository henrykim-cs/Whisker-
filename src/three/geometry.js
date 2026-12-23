import * as THREE from 'three';

// All cats share these shapes. Only paint and mood differ from cat to cat.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const unit = (x, y, z) => V(x, y, z).normalize();

// A soft bump on a unit sphere: 1 at `c`, fading out over roughly `w` radians.
export const bump = (d, c, w) => Math.exp(-(1 - d.dot(c)) / (w * w * .5));
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const FACE = {
  eye:    [unit(-.44, .0, .9), unit(.44, .0, .9)],
  cheek:  [unit(-.8, -.42, .46), unit(.8, -.42, .46)],
  pad:    [unit(-.17, -.36, .92), unit(.17, -.36, .92)],
  muzzle: unit(0, -.34, .94),
  chin:   unit(0, -.62, .8),
  bridge: unit(0, .12, .99),
  brow:   [unit(-.4, .36, .84), unit(.4, .36, .84)],
  ear:    [unit(-.6, .78, .08), unit(.6, .78, .08)],
  nose:   unit(0, -.2, .98),
};

export function headPoint(d, out = V(0, 0, 0)) {
  let r = 1;
  for (const i of [0, 1]) {
    r += .15 * bump(d, FACE.cheek[i], .52);
    r += .075 * bump(d, FACE.pad[i], .2);
    r -= .05 * bump(d, FACE.eye[i], .32);
    r += .03 * bump(d, FACE.brow[i], .24);
  }
  r += .1 * bump(d, FACE.muzzle, .34);
  r += .05 * bump(d, FACE.chin, .2);
  r -= .035 * bump(d, FACE.bridge, .22);
  return out.set(d.x * r * 1.12, d.y * r * .9, d.z * r * .93);
}

function bodyPoint(d, out = V(0, 0, 0)) {
  let r = 1;
  r += .16 * bump(d, unit(0, .25, 1), .5);
  return out.set(d.x * r * .92, d.y * r * 1.05, d.z * r * .72);
}

function pawPoint(d, out = V(0, 0, 0)) {
  // a rounded mitten: fuller at the front, toes pressed in slightly
  let r = 1 + .1 * bump(d, unit(0, -.1, 1), .7);
  const toes = Math.cos(d.x * 11.5) * .035 * smooth(.35, .8, d.z);
  r += toes;
  return out.set(d.x * r * .27, d.y * r * .2, d.z * r * .34);
}

function armPoint(d, out = V(0, 0, 0)) {
  return out.set(d.x * .21, d.y * .2, d.z * .5);
}

// Builds a deformed sphere with everything the fur shader needs:
//   aLen   how long the fur is at that spot
//   aComb  which way it lies
function shape(point, segW, segH, { len, comb }) {
  const n = (segW + 1) * (segH + 1);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const aLen = new Float32Array(n), aComb = new Float32Array(n * 3);
  const dir = (th, ph) => V(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph));
  const e = 1e-3, idx = [];
  let i = 0;
  for (let y = 0; y <= segH; y++) for (let x = 0; x <= segW; x++, i++) {
    const th = y / segH * Math.PI, ph = (x / segW - .5) * Math.PI * 2;
    const d = dir(th, ph), p = point(d);
    const t = Math.min(Math.PI - .02, Math.max(.02, th));
    const a = point(dir(t + e, ph)).sub(point(dir(t - e, ph)));
    const b = point(dir(t, ph + e)).sub(point(dir(t, ph - e)));
    const nn = a.cross(b).normalize();
    if (nn.dot(d) < 0) nn.negate();
    p.toArray(pos, i * 3); nn.toArray(nor, i * 3);
    uv[i * 2] = x / segW; uv[i * 2 + 1] = 1 - y / segH;
    aLen[i] = len(d, p);
    const c = comb(d, p); c.addScaledVector(nn, -c.dot(nn)); c.toArray(aComb, i * 3);
    if (y < segH && x < segW) {
      const k = i, m = i + segW + 1;
      idx.push(k, m, k + 1, m, m + 1, k + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aLen', new THREE.BufferAttribute(aLen, 1));
  g.setAttribute('aComb', new THREE.BufferAttribute(aComb, 3));
  g.setIndex(idx);
  return g;
}

// One ear: a shallow scoop with rounded tip. Colours: 1 = fur side, 0 = pink inside.
function earShape() {
  const H = .78, W = .47, segV = 20, segU = 28;
  const n = (segU + 1) * (segV + 1);
  const pos = new Float32Array(n * 3), aLen = new Float32Array(n), aComb = new Float32Array(n * 3), side = new Float32Array(n), up = new Float32Array(n);
  const idx = []; let i = 0;
  for (let v = 0; v <= segV; v++) for (let u = 0; u <= segU; u++, i++) {
    const t = v / segV, a = u / segU * Math.PI * 2;
    const w = W * Math.pow(1 - Math.pow(t * .985, 1.35), .72); // rounded triangle outline
    const back = Math.sin(a) > 0;
    const depth = (back ? .62 : .4) * w;
    const x = Math.cos(a) * w, y = t * H - .06 * Math.abs(Math.cos(a)) * (1 - t);
    const z = -Math.abs(Math.sin(a)) * depth - .1 * t * t;
    pos.set([x, y, z], i * 3);
    const edge = Math.abs(Math.cos(a));
    side[i] = back ? 1 : smooth(.8, .94, edge);
    up[i] = t;
    aLen[i] = side[i] * (.5 - .25 * t);
    aComb.set([Math.cos(a) * .25, 1, back ? -.2 : .1], i * 3);
    if (v < segV && u < segU) { const m = i + segU + 1; idx.push(i, i + 1, m, m, i + 1, m + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aLen', new THREE.BufferAttribute(aLen, 1));
  g.setAttribute('aComb', new THREE.BufferAttribute(aComb, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal;
  for (let k = 0; k < n; k++) if (!(Math.hypot(N.getX(k), N.getY(k), N.getZ(k)) > .5)) N.setXYZ(k, 0, 1, 0);
  g.userData = { side, up };
  return g;
}

function noseShape() {
  const s = new THREE.Shape();
  s.moveTo(0, -.075);
  s.bezierCurveTo(.03, -.07, .12, .005, .115, .04);
  s.bezierCurveTo(.11, .075, .04, .07, 0, .06);
  s.bezierCurveTo(-.04, .07, -.11, .075, -.115, .04);
  s.bezierCurveTo(-.12, .005, -.03, -.07, 0, -.075);
  const g = new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: true, bevelSize: .022, bevelThickness: .035, bevelSegments: 5, curveSegments: 12 });
  g.center();
  return g;
}

const onHead = (x, y, lift) => {
  const d = unit(x, y, Math.sqrt(Math.max(.05, 1 - x * x - y * y)));
  return headPoint(d).multiplyScalar(1 + lift);
};

function mouthShape() {
  const lift = .034;
  const mid = [[0, -.265], [0, -.3], [0, -.335]];
  const right = [[0, -.335], [.05, -.385], [.115, -.4], [.175, -.375], [.215, -.325]];
  const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => onHead(x, y, lift))), 18, r, 6);
  return [tube(mid, .011), tube(right, .013), tube(right.map(([x, y]) => [-x, y]), .013)];
}

function whiskerShape() {
  const out = [];
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const a = onHead(s * (.27 + .02 * k), -.3 - .055 * k, .02);
    const b = a.clone().add(V(s * .62, .1 - .1 * k, .1));
    const c = a.clone().add(V(s * 1.12, .04 - .19 * k, -.12));
    out.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, b, c), 14, .0065, 4));
  }
  return out;
}

function toeShape() {
  return [-1, 1].map((s) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
    [[.02, .92], [-.18, .97], [-.36, .92]].map(([y, z]) => pawPoint(unit(s * .27, y, z)).multiplyScalar(1.09))), 8, .009, 5));
}

export function heartShape() {
  const s = new THREE.Shape();
  s.moveTo(0, -.5);
  s.bezierCurveTo(-.2, -.3, -.55, -.08, -.55, .2);
  s.bezierCurveTo(-.55, .5, -.15, .56, 0, .26);
  s.bezierCurveTo(.15, .56, .55, .5, .55, .2);
  s.bezierCurveTo(.55, -.08, .2, -.3, 0, -.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: .14, bevelEnabled: true, bevelSize: .08, bevelThickness: .1, bevelSegments: 4, curveSegments: 14 });
  g.center();
  return g;
}

let cache;
export function catGeometry() {
  if (cache) return cache;
  const nose = FACE.nose;
  const head = shape(headPoint, 84, 56, {
    // short on the face, a ruff on the cheeks, none around eyes and nose
    len: (d) => {
      let l = .62 + .95 * (bump(d, FACE.cheek[0], .5) + bump(d, FACE.cheek[1], .5));
      l += .35 * smooth(-.3, -.9, d.y);
      l -= .38 * bump(d, FACE.muzzle, .5);
      l -= .2 * bump(d, unit(0, .5, .86), .5);
      for (const e of FACE.eye) l *= 1 - Math.min(1, 1.5 * bump(d, e, .35));
      l *= 1 - Math.min(1, 1.2 * bump(d, nose, .17));
      return Math.max(0, l);
    },
    comb: (d) => d.clone().sub(nose).normalize().multiplyScalar(1.15).add(V(0, -.18, 0)),
  });
  const body = shape(bodyPoint, 56, 36, {
    len: (d) => (.9 + .5 * bump(d, unit(0, .35, .94), .6)) * smooth(-.7, -.2, d.y),
    comb: () => V(0, -1.25, .1),
  });
  const paw = shape(pawPoint, 32, 20, { len: () => .3, comb: () => V(0, -.3, .9) });
  const arm = shape(armPoint, 24, 16, { len: () => .45, comb: () => V(0, -.35, .9) });
  cache = {
    head, body, paw, arm, ear: earShape(), nose: noseShape(), mouth: mouthShape(), whiskers: whiskerShape(), toes: toeShape(),
    eye: new THREE.SphereGeometry(1, 40, 28), ball: new THREE.SphereGeometry(1, 24, 16), heart: heartShape(),
  };
  return cache;
}
