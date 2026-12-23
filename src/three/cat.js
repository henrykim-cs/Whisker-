import * as THREE from 'three';
import { catGeometry, headPoint, FACE } from './geometry.js';
import { furMaterial, furMesh } from './fur.js';
import { painter, paintTexture } from './coat.js';
import { Box, BOX } from './box.js';
import { EYES } from '../data/cats.js';

const { lerp, clamp, damp } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HEAD_Y = 2.62;

// Eyes: one glossy ball. Iris, pupil and both eyelids are drawn in the shader,
// so blinking, squinting and glaring are only a few numbers.
function eyeMaterial(side) {
  const m = new THREE.MeshStandardMaterial({ roughness: .22, metalness: 0 });
  const u = m.userData.u = {
    uIris: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uLid: { value: new THREE.Color() },
    uPupil: { value: .3 }, uUpper: { value: .85 }, uLower: { value: -1 }, uSlant: { value: 0 }, uSide: { value: side },
    uLook: { value: new THREE.Vector2() }, uGlow: { value: 1 }, uArch: { value: .3 },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBall;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBall = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vBall;
        uniform vec3 uIris, uDeep, uLid; uniform vec2 uLook;
        uniform float uPupil, uUpper, uLower, uSlant, uSide, uGlow, uArch;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 p = normalize(vBall);
        vec2 g = p.xy - uLook;
        float r = length(g);
        vec3 eye = mix(uIris, uDeep, smoothstep(.2, .78, r - g.y * .16));
        eye *= .93 + .1 * sin(atan(g.y, g.x) * 34.) * smoothstep(.2, .5, r);
        eye = mix(eye, uIris * 1.25, smoothstep(.05, -.6, g.y) * .55);
        eye = mix(eye, vec3(.045, .03, .035), smoothstep(.76, .86, r));
        float pupil = length(vec2(g.x / uPupil, g.y / .66));
        eye = mix(vec3(.018, .012, .02), eye, smoothstep(.9, 1.06, pupil));
        float up = uUpper + uSlant * p.x * uSide - uArch * p.x * p.x;
        float lo = uLower - max(.5, uArch) * p.x * p.x;
        eye *= mix(.45, 1., smoothstep(0., .42, up - p.y));
        eye = mix(eye, vec3(1.), smoothstep(.2, .165, length(p.xy - vec2(-.27, .3))));
        eye = mix(eye, vec3(1.), .8 * smoothstep(.1, .07, length(p.xy - vec2(.26, -.28))));
        float lid = max(smoothstep(-.012, .012, p.y - up), smoothstep(-.012, .012, lo - p.y));
        float lash = max(smoothstep(.085, .055, abs(p.y - up - .03)), smoothstep(.05, .03, abs(lo - p.y - .02)) * .7);
        diffuseColor.rgb = mix(uLid, vec3(.03, .015, .012), lash) * lid;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 1., lid);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = eye * (1. - lid) * uGlow;');
  };
  m.customProgramCacheKey = () => 'eye';
  return m;
}

const TAIL_SEG = 44, TAIL_RAD = 12, TAIL_LEN = 2.9;

class Tail {
  constructor(shared, shells) {
    const n = (TAIL_SEG + 1) * (TAIL_RAD + 1), g = this.g = new THREE.BufferGeometry(), idx = [];
    for (const [k, size] of [['position', 3], ['normal', 3], ['color', 3], ['aComb', 3], ['aRest', 3], ['aLen', 1]]) {
      const a = new THREE.BufferAttribute(new Float32Array(n * size), size);
      if (['position', 'normal', 'aComb'].includes(k)) a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, a);
    }
    g.attributes.aLen.array.fill(.8);
    for (let s = 0, i = 0; s <= TAIL_SEG; s++) for (let r = 0; r <= TAIL_RAD; r++, i++) {
      const q = r / TAIL_RAD * Math.PI * 2;
      g.attributes.aRest.setXYZ(i, Math.cos(q) * .15, s / TAIL_SEG * TAIL_LEN, Math.sin(q) * .15);
    }
    for (let s = 0; s < TAIL_SEG; s++) for (let r = 0; r < TAIL_RAD; r++) {
      const a = s * (TAIL_RAD + 1) + r, b = a + TAIL_RAD + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    g.setIndex(idx);
    this.mesh = furMesh(g, furMaterial({ vertexColors: true, shared, density: 30 }), shells);
  }
  paint(fn) {
    const c = new THREE.Color(), a = this.g.attributes.color;
    for (let s = 0, i = 0; s <= TAIL_SEG; s++) {
      const k = fn(s / TAIL_SEG);
      c.setRGB(k[0] / 255, k[1] / 255, k[2] / 255, THREE.SRGBColorSpace);
      for (let r = 0; r <= TAIL_RAD; r++, i++) a.setXYZ(i, c.r, c.g, c.b);
    }
    a.needsUpdate = true;
  }
  // Rebuilt every frame from one curve: up from behind the box, with a hook at the end.
  sway(t, amount, puff) {
    const { position: P, normal: N, aComb: C } = this.g.attributes;
    let x = .78, y = .62, z = -.6; const ds = TAIL_LEN / TAIL_SEG;
    for (let s = 0, i = 0; s <= TAIL_SEG; s++) {
      const k = s / TAIL_SEG;
      const a = .74 - 1.5 * k + 2.9 * k * k * k + amount * k * (.42 * Math.sin(t * 1.5 - k * 2.6) + .5 * k * Math.sin(t * 2.3 - k * 3.4));
      const tx = Math.sin(a), ty = Math.cos(a);
      const end = Math.min(1, (1 - k) / .07);
      const rad = (.15 - .035 * k) * Math.sqrt(1 - (1 - end) ** 2) * puff;
      for (let r = 0; r <= TAIL_RAD; r++, i++) {
        const q = r / TAIL_RAD * Math.PI * 2, cq = Math.cos(q), sq = Math.sin(q);
        const nx = ty * cq, ny = -tx * cq, nz = sq;
        P.setXYZ(i, x + nx * rad, y + ny * rad, z + nz * rad);
        N.setXYZ(i, nx, ny, nz);
        C.setXYZ(i, tx * 1.1, ty * 1.1, 0);
      }
      x += tx * ds; y += ty * ds; z += ds * .06;
    }
    P.needsUpdate = N.needsUpdate = C.needsUpdate = true;
  }
}

// A cat, its box, and every pose they can take together.
export class Kitty {
  constructor({ shells = 20, paint = 512 } = {}) {
    const G = catGeometry();
    this.paintW = paint;
    this.shared = { uLength: { value: .21 }, uSway: { value: V(0, 0, 0) } };
    const shared = this.shared;
    this.group = new THREE.Group();
    this.box = new Box();
    this.group.add(this.box.group);

    const cat = this.cat = new THREE.Group();
    this.group.add(cat);

    this.headMat = furMaterial({ shared }); this.bodyMat = furMaterial({ shared, density: 30 });
    this.body = furMesh(G.body, this.bodyMat, Math.round(shells * .7));
    this.body.position.set(0, 1.12, -.05);
    cat.add(this.body);

    const head = this.head = new THREE.Group();
    head.position.set(0, HEAD_Y, .12);
    this.skull = furMesh(G.head, this.headMat, shells);
    head.add(this.skull);
    cat.add(head);

    // ears
    this.ears = [0, 1].map((i) => {
      const s = i ? 1 : -1, geo = G.ear.clone();
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
      const pivot = new THREE.Group(), mesh = furMesh(geo, furMaterial({ vertexColors: true, shared, density: 38 }), Math.round(shells * .5));
      mesh.children[0].material.side = THREE.DoubleSide;
      pivot.position.copy(headPoint(FACE.ear[i])).multiplyScalar(.9);
      pivot.add(mesh); head.add(pivot);
      return { pivot, geo, s };
    });

    // eyes
    const rim = this.rimMat = new THREE.MeshStandardMaterial({ color: '#2a1a16', roughness: .6 });
    this.eyes = [0, 1].map((i) => {
      const at = headPoint(FACE.eye[i]), fwd = FACE.eye[i].clone().add(V(0, 0, 1.3)).normalize();
      const g = new THREE.Group();
      g.position.copy(at).addScaledVector(fwd, -.165);
      g.quaternion.setFromUnitVectors(V(0, 0, 1), fwd);
      const mat = eyeMaterial(i ? 1 : -1), ball = new THREE.Mesh(G.eye, mat), ring = new THREE.Mesh(G.eye, rim);
      ball.scale.setScalar(.31); ring.scale.setScalar(.338); ring.position.z = -.052;
      g.add(ball, ring); head.add(g);
      return { g, ring, u: mat.userData.u };
    });

    this.noseMat = new THREE.MeshStandardMaterial({ roughness: .38 });
    const nose = new THREE.Mesh(G.nose, this.noseMat);
    nose.position.copy(headPoint(FACE.nose)).add(V(0, .015, .035)); nose.rotation.x = -.12;
    this.lineMat = new THREE.MeshStandardMaterial({ roughness: .9 });
    this.whiskerMat = new THREE.MeshStandardMaterial({ roughness: .5 });
    head.add(nose, ...G.mouth.map((g) => new THREE.Mesh(g, this.lineMat)));
    this.whiskers = G.whiskers.map((g) => new THREE.Mesh(g, this.whiskerMat));
    head.add(...this.whiskers);

    // front legs, hooked over the edge of the box
    this.toeMat = new THREE.MeshStandardMaterial({ roughness: 1 });
    this.limbs = [0, 1].map((i) => {
      const s = i ? 1 : -1, g = new THREE.Group();
      const mat = furMaterial({ shared, density: 40 }), armMat = furMaterial({ shared, density: 34 });
      const paw = furMesh(G.paw, mat, Math.round(shells * .45)), arm = furMesh(G.arm, armMat, Math.round(shells * .45));
      arm.position.set(-s * .03, -.03, -.42); arm.rotation.x = -.1;
      paw.rotation.x = .3;
      const toes = new THREE.Group(); toes.rotation.copy(paw.rotation);
      toes.add(...G.toes.map((t) => new THREE.Mesh(t, this.toeMat)));
      g.add(paw, arm, toes); cat.add(g);
      return { g, mat, armMat, s, i };
    });

    this.tail = new Tail(shared, Math.round(shells * .6));
    cat.add(this.tail.mesh);

    // blend targets, eased every frame
    this.s = { yaw: 0, pitch: 0, roll: 0, flat: 0, wide: 0, happy: 0, squash: 0, vs: 0 };
    this.blinkAt = 1.2; this.blink = 0;
    this.mood = { lid: 0, slant: 0, pupil: .3 };
    this.night = 0;
    this.pop = 1;
    this.update(0, 0, {});
  }

  setCat(cat) {
    this.data = cat;
    const print = cat.box.join('|'), coat = `${cat.coat}|${cat.pattern}|${cat.eyes}`;
    if (print !== this.printed) { this.box.print(cat.box); this.printed = print; }
    this.mood = { lid: .05, slant: 0, pupil: .4, ...cat.mood };
    if (coat === this.painted) return;
    this.painted = coat;
    const P = painter(cat), w = this.paintW, col = (m, k) => m.setRGB(k[0] / 255, k[1] / 255, k[2] / 255, THREE.SRGBColorSpace);
    this.headMat.map = paintTexture(P.head, w, w / 2, this.headMat.map);
    this.bodyMat.map = paintTexture(P.body, w / 2, w / 4, this.bodyMat.map);
    for (const l of this.limbs) {
      // along a paw or an arm, z runs from the shoulder to the toes
      l.mat.map = paintTexture((d) => P.limb(.72 + .28 * d.z, l.i), 32, 32, l.mat.map);
      l.armMat.map = paintTexture((d) => P.limb(.36 + .34 * d.z, l.i), 32, 32, l.armMat.map);
    }
    this.tail.paint(P.tail);
    const c = new THREE.Color(), pink = new THREE.Color('#f2a6a4'), deep = new THREE.Color('#c96f74');
    this.ears.forEach(({ geo }, i) => {
      const { side, up } = geo.userData, a = geo.attributes.color;
      for (let k = 0; k < side.length; k++) {
        const fur = col(new THREE.Color(), P.ear(i, up[k]));
        c.copy(deep).lerp(pink, Math.min(1, up[k] * 2.2)).lerp(fur, side[k]);
        a.setXYZ(k, c.r, c.g, c.b);
      }
      a.needsUpdate = true;
    });
    const eye = EYES[cat.eyes] || EYES.green;
    this.eyes.forEach(({ u }, i) => { u.uIris.value.set(eye.iris); u.uDeep.value.set(eye.deep); col(u.uLid.value, P.lid(i)); });
    col(this.noseMat.color, P.nose);
    col(this.toeMat.color, P.limb(1, 1).map((v) => v * .42));
    const m = P.head(FACE.muzzle), darkMuzzle = m[0] + m[1] + m[2] < 330;
    this.lineMat.color.set(darkMuzzle ? '#d99a86' : '#5a3630');
    const pale = ['white', 'cream'].includes(cat.coat) || cat.pattern === 'patches';
    this.whiskerMat.color.set(pale ? '#b9a596' : '#fffaf2');
  }

  boop() { this.s.vs = -4.2; this.s.happy = 1.25; }

  // o: lookX, lookY (-1..1), drag (-1..1), duck (0..1), still (no idle motion)
  update(dt, t, o) {
    const s = this.s, drag = o.drag || 0, no = Math.max(0, -drag), yes = Math.max(0, drag), idle = o.still ? 0 : 1;
    const ease = (k, to, sp) => { s[k] = dt ? damp(s[k], to, sp, dt) : to; };
    ease('yaw', clamp((o.lookX || 0) * .5, -.55, .55) - drag * .12, 7);
    ease('pitch', clamp((o.lookY || 0) * .3, -.3, .3) + no * .16, 7);
    ease('roll', -drag * .16, 8);
    ease('flat', no, 12);
    ease('wide', yes, 10);
    s.happy = Math.max(0, s.happy - dt * 1.1);
    for (let left = dt; left > 0; left -= .02) { const h = Math.min(left, .02); s.vs += (-s.squash * 210 - s.vs * 13) * h; s.squash += s.vs * h; }

    if (idle) {
      this.blinkAt -= dt;
      if (this.blinkAt < 0) { this.blink = 1; this.blinkAt = 1.8 + Math.random() * 3.6; }
      this.blink = Math.max(0, this.blink - dt * 6.5);
    } else this.blink = 0;
    const breath = idle * Math.sin(t * 2.1);

    const duck = Math.max(o.duck || 0, 1 - Math.min(1, this.pop));
    const over = Math.max(0, this.pop - 1);
    // a ducking cat has to fit between the walls of the box, so it also draws itself in
    const tuck = clamp(duck * 2.3, 0, 1);
    this.cat.position.set(0, -2.1 * duck + over * .9, -.24 * tuck);
    this.cat.scale.setScalar(1 - .25 * tuck);
    this.tail.mesh.scale.x = 1 - .64 * tuck;
    this.cat.visible = duck < .995;
    this.body.scale.set(1 + breath * .008, 1 + breath * .012, 1 + breath * .01);
    this.head.position.y = HEAD_Y + breath * .016 + s.squash * .5;
    this.head.rotation.set(s.pitch, s.yaw, s.roll + idle * Math.sin(t * .7) * .018);
    this.head.scale.set(1 - s.squash * .5, 1 + s.squash, 1 - s.squash * .5);

    const twitch = idle * Math.max(0, Math.sin(t * .9) - .985) * 20 * Math.sin(t * 40);
    for (const { pivot, s: e } of this.ears) {
      pivot.rotation.set(-.12 - s.flat * .5 + s.wide * .08, e * (.2 + s.flat * .35), -e * (.3 + s.flat * .82 - s.wide * .1) + (e > 0 ? twitch * .12 : 0));
    }

    const m = this.mood, happy = Math.min(1, s.happy);
    const closed = Math.sin(Math.min(1, this.blink) * Math.PI);
    const lid = clamp(m.lid + s.flat * .34 - s.wide * .5, 0, 1);
    const shut = clamp(happy * 2.2, 0, 1); // a happy cat shuts its eyes into two little arches
    for (const { u, ring } of this.eyes) {
      u.uUpper.value = lerp(lerp(lerp(.92, -.2, lid), -.5, closed), .12, shut);
      u.uLower.value = lerp(-1.1, .13, shut);
      u.uArch.value = lerp(.3, .62, shut);
      ring.scale.setScalar(lerp(.338, .3, Math.max(shut, closed)));
      u.uSlant.value = lerp(m.slant + s.flat * .75 - s.wide * .2, 0, shut);
      u.uPupil.value = clamp(m.pupil + s.wide * .24 - s.flat * .1 + this.night * .3, .12, .7);
      u.uLook.value.set(s.yaw * .3, -s.pitch * .3);
      u.uGlow.value = 1 + this.night * .25;
    }
    for (const { g, s: e } of this.limbs) {
      // paws let go of the edge first and slip behind the front wall, so they never pass through it
      const off = clamp(duck * 5, 0, 1);
      g.position.set(e * .53, BOX.h + .115 + Math.sin(off * Math.PI) * .16, BOX.d / 2 + .045 - off * .8 - s.flat * .07);
    }
    this.tail.sway(t * idle, .55 + s.wide * .5, 1 + s.flat * .7);
    this.shared.uSway.value.set((o.wind || 0) * -.6, 0, 0);
  }

  setShells(k) { this.group.traverse((o) => o.userData.thin?.(k)); }

  dispose() {
    this.box.dispose();
    this.cat.traverse((o) => { if (o.material?.map) o.material.map.dispose(); o.material?.dispose?.(); });
    this.ears.forEach((e) => e.geo.dispose()); this.tail.g.dispose();
  }
}
