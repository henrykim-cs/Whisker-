import * as THREE from 'three';
import { Kitty } from './cat.js';
import { Photo } from './photo.js';
import { Box, BOX, drawPedestal } from './box.js';
import { addLights } from './lights.js';
import { catGeometry } from './geometry.js';
import { WALLS } from '../data/cats.js';

const { lerp, clamp, damp } = THREE.MathUtils;
const inOut = (k) => k * k * (3 - 2 * k);
const outBack = (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
const part = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const make = (cat, opts) => { const r = cat.photo ? new Photo() : new Kitty(opts); r.setCat(cat); return r; };

class Hearts {
  constructor(scene, n = 18) {
    this.mesh = new THREE.InstancedMesh(catGeometry().heart, new THREE.MeshStandardMaterial({ color: '#e2303f', roughness: .35, emissive: '#e2303f', emissiveIntensity: .25 }), n);
    this.mesh.frustumCulled = false;
    this.bits = Array.from({ length: n }, () => ({ life: 0 }));
    this.o = new THREE.Object3D();
    scene.add(this.mesh);
    this.update(0);
  }
  clear() { for (const b of this.bits) b.life = 0; }
  burst(x, y, z, dir = 0) {
    this.bits.forEach((b, i) => {
      const a = i / this.bits.length * Math.PI * 2 + Math.random();
      Object.assign(b, { life: 1, x, y, z, vx: Math.cos(a) * (1.2 + Math.random() * 1.6) + dir * 2.2, vy: 2.2 + Math.sin(a) * 1.5 + Math.random() * 1.6, vz: .4 + Math.random() * 1.4, s: .16 + Math.random() * .2, r: Math.random() * 6, vr: (Math.random() - .5) * 5 });
    });
  }
  update(dt) {
    let on = false;
    this.bits.forEach((b, i) => {
      if (b.life > 0) {
        on = true;
        b.life -= dt * 1.05; b.vy -= 2.6 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += b.vr * dt;
        this.o.position.set(b.x, b.y, b.z);
        this.o.rotation.set(0, b.r * .4, Math.sin(b.r) * .5);
        this.o.scale.setScalar(Math.max(.0001, b.s * Math.min(1, (1 - b.life) * 9, b.life * 5)));
      } else this.o.scale.setScalar(.0001);
      this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = on;
    return on;
  }
}

// What every scene has: lights, a floor that only shows shadows, night, and eyes that follow you.
class Room {
  constructor(canvas, { still = false, reach, wall = true } = {}) {
    this.canvas = canvas;
    this.still = still;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(24, 1, .5, 90);
    this.lights = addLights(this.scene, { reach });
    this.shade = new THREE.ShadowMaterial({ color: '#1a0f1c', opacity: .22 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), this.shade);
    floor.rotation.x = -Math.PI / 2; floor.position.z = 15 + (wall ? -2.3 : -15); floor.receiveShadow = true;
    this.scene.add(floor);
    // An invisible lid on the ground: it hides whatever dips below, and nothing else.
    const lid = new THREE.Mesh(floor.geometry, new THREE.MeshBasicMaterial({ colorWrite: false }));
    lid.rotation.copy(floor.rotation); lid.position.copy(floor.position); lid.position.y = -.004; lid.renderOrder = -1;
    this.scene.add(lid);
    if (wall) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), this.shade);
      w.position.set(0, 15, -2.3); w.receiveShadow = true;
      this.scene.add(w);
    }
    this.look = { x: 0, y: 0, until: 0, next: 0 };
    this.fur = 1; this.night = false;
  }
  setStill(v) { this.still = v; if (v) { this.look.x = this.look.y = 0; this.settle(); } this.wake?.(); }
  settle() {} // finish every animation at once
  setNight(night, wall) {
    this.night = night;
    const w = WALLS[wall] || WALLS.sky;
    this.lights.setNight(night, night ? w.night : w.day);
    this.shade.opacity = night ? .42 : .2;
    this.wake?.();
  }
  // where the viewer's pointer is, relative to the middle of the view, about -1 to 1
  pointer(x, y) { Object.assign(this.look, { x: clamp(x, -1.2, 1.2), y: clamp(y, -1, 1), until: performance.now() + 2600 }); if (!this.still) this.wake?.(); }
  // with no pointer to follow, a cat glances around by itself
  gaze(t) {
    const l = this.look;
    if (this.still) return;
    if (performance.now() > l.until && t > l.next) {
      l.next = t + 1.4 + Math.random() * 2.4;
      if (Math.random() < .45) l.x = l.y = 0; else { l.x = (Math.random() - .5) * 1.5; l.y = (Math.random() - .5) * .8; }
    }
  }
  setFur(k) { this.fur = k; for (const r of this.all()) r.setShells(k); }
  all() { return []; }
}

// The swipe screen.
export class SwipeScene extends Room {
  constructor(canvas, opts) {
    super(canvas, opts);
    this.rigs = new Map();
    this.gone = [];
    this.now = null;
    this.hearts = new Hearts(this.scene);
    this.pull = 0;
    this.pads = { top: 150, bottom: 170 };
  }
  all() { return [...this.rigs.values()]; }

  rig(cat) {
    let r = this.rigs.get(cat.name);
    if (r && r instanceof Photo !== !!cat.photo) { this.drop(cat.name); r = null; }
    if (!r) {
      r = make(cat, { shells: 20 });
      r.setShells(this.fur); r.onload = () => this.wake?.();
      this.rigs.set(cat.name, r);
    } else if (r.data !== cat) r.setCat(cat);
    return r;
  }
  drop(name) {
    const r = this.rigs.get(name);
    if (!r) return;
    this.scene.remove(r.group); r.dispose(); this.rigs.delete(name);
    this.gone = this.gone.filter((a) => a.rig !== r);
    if (this.now?.rig === r) this.now = null;
  }

  // how: 'drop' (from above), 'left' or 'right' (coming back after an undo)
  show(cat, how = 'drop') {
    if (this.empty) this.empty.group.visible = false;
    if (!cat) { this.#showEmpty(); return; }
    const rig = this.rig(cat);
    if (this.now && this.now.rig !== rig) this.scene.remove(this.now.rig.group);
    this.gone = this.gone.filter((a) => a.rig !== rig);
    this.now = { rig, how, t: this.still ? 9 : this.gone.length && how === 'drop' ? -.17 : 0, x: 0 };
    rig.s.happy = 0;
    this.scene.add(rig.group);
    this.pull = 0;
    this.wake?.();
  }
  #showEmpty() {
    if (this.now) this.scene.remove(this.now.rig.group);
    this.now = null;
    if (!this.empty) {
      this.empty = new Box();
      this.empty.print(['Empty', 'Every cat is out of the box']);
      this.scene.add(this.empty.group);
    }
    this.empty.group.visible = true;
    this.emptyT = this.still ? 9 : 0;
    this.wake?.();
  }
  prepare(cat) { if (cat) this.rig(cat); }

  // px the box has been dragged; full is the distance that counts as a swipe
  drag(px, full) { if (this.now) { this.held = true; this.now.x = px * this.unit; this.pull = clamp(px / full, -1, 1); this.wake?.(); } }
  release() { this.held = false; this.wake?.(); }

  leave(dir) {
    const a = this.now;
    if (!a) return;
    this.now = null; this.held = false; this.pull = 0;
    if (this.still) { this.scene.remove(a.rig.group); this.wake?.(); return; }
    this.gone.push({ rig: a.rig, dir, t: 0, x0: a.x, r0: a.rig.group.rotation.z });
    if (dir > 0) { a.rig.boop(); this.hearts.burst(a.x, 3.1, 1.1, 1); }
    this.wake?.();
  }
  pet() { if (this.now && !this.still) { this.now.rig.boop(); this.wake?.(); } }
  settle() {
    if (this.now) this.now.t = 9;
    this.emptyT = 9;
    for (const a of this.gone) this.scene.remove(a.rig.group);
    this.gone = []; this.hearts.clear();
  }

  resize(w, h) {
    const { top, bottom } = this.pads, tall = 4.25, wide = 4.1;
    this.unit = Math.max(tall / Math.max(120, h - top - bottom), wide / w); // world units in one pixel
    const mid = h / 2 * this.unit - bottom * this.unit - .04, dist = h * this.unit / 2 / Math.tan(this.camera.fov * Math.PI / 360);
    this.camera.aspect = w / h;
    this.camera.position.set(0, mid + dist * .085, dist);
    this.camera.lookAt(0, mid, 0);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.edge = w * this.unit / 2 + 2.6;
    const p = new THREE.Vector3(0, 0, -2.3).project(this.camera);
    this.onHorizon?.((1 - p.y) / 2 * h);
  }

  update(dt, t) {
    this.gaze(t);
    const l = this.look, common = { lookX: l.x, lookY: l.y, still: this.still };
    let moving = !this.still;
    const a = this.now;
    if (a) {
      const g = a.rig.group;
      a.t += dt;
      a.rig.night = +this.night;
      let y = 0, squash = 0, x = a.x, close = 0, tilt = 0;
      if (a.how === 'drop') {
        const f = part(a.t, 0, .23);
        y = 6.2 * (1 - f * f);
        squash = f < 1 ? -.05 : .13 * Math.sin(part(a.t, .23, .4) * Math.PI);
        close = 1 - inOut(part(a.t, .24, .37));
        a.rig.pop = a.t < .27 ? 0 : outBack(part(a.t, .27, .6));
      } else {
        const s = a.how === 'left' ? -1 : 1, f = part(a.t, 0, .38), e = 1 - (1 - f) ** 3;
        x += s * this.edge * (1 - e);
        close = s < 0 ? 1 - inOut(part(a.t, .3, .45)) : 0;
        tilt = -s * .16 * (1 - e);
        a.rig.pop = s < 0 ? (a.t < .32 ? 0 : outBack(part(a.t, .32, .68))) : 1;
      }
      if (!this.held) { a.x = dt ? damp(a.x, 0, 13, dt) : 0; this.pull = dt ? damp(this.pull, 0, 13, dt) : 0; }
      g.position.set(x, y + Math.abs(a.x) * .05, 0);
      g.rotation.set(0, a.x * .07, -a.x * .055 + tilt);
      g.scale.set(1 + squash * .5, 1 - squash, 1 + squash * .5);
      a.rig.box.close = close;
      a.rig.update(dt, t, { ...common, drag: this.pull, wind: clamp(a.x * .2, -1, 1) });
      if (a.t < 1 || Math.abs(a.x) > .002) moving = true;
    }
    for (const b of this.gone) {
      b.t += dt;
      const like = b.dir > 0, k = part(b.t, like ? .05 : .12, like ? .46 : .42), g = b.rig.group;
      const e = k * k;
      g.position.set(lerp(b.x0, b.dir * (this.edge + 1), e), like ? Math.sin(Math.min(1, b.t / .46) * Math.PI) * .85 : 0, 1.4 * Math.min(1, k * 3));
      g.rotation.set(0, b.dir * .2 * e, lerp(b.r0, like ? -.3 : .24, e));
      g.scale.setScalar(1);
      const duck = like ? 0 : inOut(part(b.t, 0, .13));
      b.rig.box.close = like ? 0 : inOut(part(b.t, .05, .16));
      b.rig.pop = 1;
      b.rig.update(dt, t, { ...common, drag: b.dir, duck, wind: b.dir });
      if (k >= 1) this.scene.remove(g);
      moving = true;
    }
    this.gone = this.gone.filter((b) => b.t < (b.dir > 0 ? .46 : .42));
    if (this.empty?.group.visible) {
      this.emptyT += dt;
      const f = part(this.emptyT, 0, .3);
      this.empty.group.position.y = 5 * (1 - f * f);
      this.empty.close = 0;
      if (f < 1) moving = true;
    }
    return this.hearts.update(dt) || moving;
  }
  dispose() { for (const n of [...this.rigs.keys()]) this.drop(n); this.empty?.dispose(); }
}

// Three cats on three crates, tallest in the middle.
const PLACES = [{ x: 0, h: 1.95 }, { x: -3.35, h: 1.25 }, { x: 3.35, h: .7 }];

export class PodiumScene extends Room {
  constructor(canvas, opts) {
    super(canvas, { ...opts, reach: 9, wall: false });
    this.rigs = new Map(); this.spots = [];
    this.crates = PLACES.map((p, i) => {
      const m = new THREE.MeshStandardMaterial({ map: drawPedestal(i + 1, BOX.w + .3, p.h), roughness: .95 });
      const side = new THREE.MeshStandardMaterial({ color: '#c08e58', roughness: .95 }), top = new THREE.MeshStandardMaterial({ color: '#d9ab74', roughness: .95 });
      const c = new THREE.Mesh(new THREE.BoxGeometry(BOX.w + .3, p.h, BOX.d + .3), [side, side, top, side, m, side]);
      c.position.set(p.x, p.h / 2, 0); c.castShadow = c.receiveShadow = true;
      this.scene.add(c);
      return c;
    });
    this.hearts = new Hearts(this.scene, 10);
  }
  all() { return [...this.rigs.values()].map((s) => s.rig); }
  setCats(cats) {
    const names = new Set(cats.map((c) => c.name));
    for (const [n, s] of this.rigs) if (!names.has(n)) { this.scene.remove(s.rig.group); s.rig.dispose(); this.rigs.delete(n); }
    cats.forEach((cat, i) => {
      const at = PLACES[i];
      let s = this.rigs.get(cat.name);
      if (s && s.rig instanceof Photo !== !!cat.photo) { this.scene.remove(s.rig.group); s.rig.dispose(); s = null; }
      if (!s) {
        const rig = make(cat, { shells: 11, paint: 256 });
        rig.setShells(this.fur); rig.onload = () => this.wake?.();
        s = { rig, x: at.x, y: at.h, t: this.still ? 9 : -.12 * i };
        this.scene.add(rig.group); this.rigs.set(cat.name, s);
      } else if (s.rig.data !== cat) s.rig.setCat(cat);
      if (s.at && s.at !== at) { s.hop = this.still ? 1 : 0; s.fx = s.x; s.fy = s.y; }
      s.at = at;
    });
    this.wake?.();
  }
  settle() { for (const s of this.rigs.values()) { s.t = 9; s.hop = 1; } this.hearts.clear(); }
  pet(x) {
    let best; for (const s of this.rigs.values()) if (!best || Math.abs(s.x - x * this.halfW) < Math.abs(best.x - x * this.halfW)) best = s;
    if (best && !this.still) { best.rig.boop(); this.hearts.burst(best.x, best.y + 3.1, 1.1); this.wake?.(); }
  }
  resize(w, h) {
    // the canvas runs wider than its column so shadows can fall off the edge; frame the column
    const wide = 10.4, tall = this.rigs.size ? 6.7 : 2.5, unit = Math.max(tall / h, wide / this.canvas.parentElement.clientWidth), mid = h * unit / 2 - .28, dist = h * unit / 2 / Math.tan(this.camera.fov * Math.PI / 360);
    this.halfW = w * unit / 2;
    this.camera.aspect = w / h;
    this.camera.position.set(0, mid + dist * .07, dist); this.camera.lookAt(0, mid, 0);
    this.camera.updateProjectionMatrix();
  }
  update(dt, t) {
    this.gaze(t);
    let moving = !this.still;
    for (const s of this.rigs.values()) {
      s.t += dt;
      const { x, h } = s.at;
      if (s.hop < 1) {
        s.hop = Math.min(1, s.hop + dt * 2.2);
        const e = inOut(s.hop);
        s.x = lerp(s.fx, x, e); s.y = lerp(s.fy, h, e) + Math.sin(e * Math.PI) * 1.5;
        moving = true;
      } else { s.x = x; s.y = h; }
      const f = part(s.t, 0, .3);
      s.rig.group.position.set(s.x, s.y + 7 * (1 - f * f), 0);
      s.rig.box.close = 1 - inOut(part(s.t, .3, .45));
      s.rig.pop = s.t < .34 ? 0 : outBack(part(s.t, .34, .7));
      s.rig.night = +this.night;
      s.rig.update(dt, t + s.x, { lookX: this.look.x - s.x * .13, lookY: this.look.y, still: this.still });
      if (s.t < 1) moving = true;
    }
    return this.hearts.update(dt) || moving;
  }
  dispose() { for (const s of this.rigs.values()) s.rig.dispose(); }
}

// The preview in the cat maker. Drag it to see the other side.
export class MakerScene extends Room {
  constructor(canvas, opts) { super(canvas, opts); this.yaw = 0; this.turn = 0; this.hearts = new Hearts(this.scene, 12); }
  all() { return this.rig ? [this.rig] : []; }
  setCat(cat) {
    if (this.rig && this.rig instanceof Photo !== !!cat.photo) { this.scene.remove(this.rig.group); this.rig.dispose(); this.rig = null; }
    if (!this.rig) {
      this.rig = make(cat, { shells: 20 });
      this.rig.setShells(this.fur); this.rig.onload = () => this.wake?.();
      this.scene.add(this.rig.group);
    } else this.rig.setCat(cat);
    this.wake?.();
  }
  turnTo(v) { this.turn = clamp(v, -1.15, 1.15); this.wake?.(); }
  cheer() { if (this.rig && !this.still) { this.rig.boop(); this.hearts.burst(0, 3.1, 1.1); this.wake?.(); } }
  resize(w, h) {
    const unit = Math.max(5.05 / h, 4.2 / this.canvas.parentElement.clientWidth), mid = h * unit / 2 - .62, dist = h * unit / 2 / Math.tan(this.camera.fov * Math.PI / 360);
    this.camera.aspect = w / h;
    this.camera.position.set(0, mid + dist * .085, dist); this.camera.lookAt(0, mid, 0);
    this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld();
    const p = new THREE.Vector3(0, 0, -2.3).project(this.camera);
    this.onHorizon?.((1 - p.y) / 2 * h);
  }
  update(dt, t) {
    this.gaze(t);
    this.yaw = dt ? damp(this.yaw, this.turn, 9, dt) : this.turn;
    if (this.rig) {
      this.rig.group.rotation.y = this.yaw; this.rig.night = +this.night;
      this.rig.update(dt, t, { lookX: this.look.x - this.yaw, lookY: this.look.y, still: this.still });
    }
    return this.hearts.update(dt) || !this.still || Math.abs(this.yaw - this.turn) > .002;
  }
  dispose() { this.rig?.dispose(); }
}

// A small head-and-paws portrait, drawn once.
export function portrait(engine, cat, size = 144) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, .5, 60);
  addLights(scene, { map: 512, reach: 3 });
  const rig = new Kitty({ shells: 12, paint: 256 });
  rig.setCat(cat); rig.update(0, 0, { still: true });
  rig.box.group.visible = false;
  for (const l of rig.limbs) l.g.visible = false;
  rig.tail.mesh.visible = false;
  scene.add(rig.group);
  cam.position.set(0, 2.95, 9.4); cam.lookAt(0, 2.72, 0);
  const c = engine.snapshot(scene, cam, size);
  rig.dispose();
  return c;
}
