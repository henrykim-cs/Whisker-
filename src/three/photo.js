import * as THREE from 'three';
import { Box, BOX } from './box.js';

const { lerp, damp } = THREE.MathUtils;
const W = 1.92, H = 2.36, R = .12;

// A cat that arrived as a photo: a printed picture standing up in its box.
// It answers to the same calls as Kitty, so the scenes don't care which one they hold.
export class Photo {
  constructor() {
    this.group = new THREE.Group();
    this.box = new Box();
    this.cat = new THREE.Group();
    this.group.add(this.box.group, this.cat);
    const s = new THREE.Shape(), x = -W / 2, y = -H / 2;
    s.moveTo(x + R, y); s.lineTo(x + W - R, y); s.quadraticCurveTo(x + W, y, x + W, y + R);
    s.lineTo(x + W, y + H - R); s.quadraticCurveTo(x + W, y + H, x + W - R, y + H);
    s.lineTo(x + R, y + H); s.quadraticCurveTo(x, y + H, x, y + H - R); s.lineTo(x, y + R); s.quadraticCurveTo(x, y, x + R, y);
    const paper = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .04, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#fffdf8', roughness: .7 }));
    paper.castShadow = paper.receiveShadow = true;
    this.mat = new THREE.MeshStandardMaterial({ roughness: .45 });
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(W - .2, H - .2), this.mat);
    pic.position.z = .044; pic.receiveShadow = true;
    this.cat.add(paper, pic);
    this.pop = 1; this.night = 0; this.s = { yaw: 0, pitch: 0, roll: 0, bounce: 0, vb: 0 };
    this.update(0, 0, {});
  }
  setCat(cat) {
    this.data = cat;
    this.box.print(cat.box);
    this.mat.map?.dispose();
    const tex = this.mat.map = new THREE.TextureLoader().load(cat.photo, () => {
      const a = tex.image.width / tex.image.height, want = (W - .2) / (H - .2);
      if (a > want) { tex.repeat.set(want / a, 1); tex.offset.set((1 - want / a) / 2, 0); }
      else { tex.repeat.set(1, a / want); tex.offset.set(0, (1 - a / want) * .62); }
      this.onload?.();
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    this.mat.needsUpdate = true;
  }
  boop() { this.s.vb = 5; }
  update(dt, t, o) {
    const s = this.s, drag = o.drag || 0, ease = (k, to) => { s[k] = dt ? damp(s[k], to, 7, dt) : to; };
    ease('yaw', (o.lookX || 0) * .4 - drag * .1); ease('pitch', (o.lookY || 0) * .16); ease('roll', -drag * .12);
    for (let left = dt; left > 0; left -= .02) { const h = Math.min(left, .02); s.vb += (-s.bounce * 160 - s.vb * 11) * h; s.bounce += s.vb * h; }
    const duck = Math.max(o.duck || 0, 1 - Math.min(1, this.pop)), over = Math.max(0, this.pop - 1);
    this.cat.position.set(0, lerp(2.24, .1, duck) + over * .8 + s.bounce * .4, .1);
    this.cat.rotation.set(-.06 + s.pitch, s.yaw, s.roll + (o.still ? 0 : Math.sin(t * 1.1) * .025));
    this.cat.visible = duck < .995 && BOX.h > 0;
  }
  setShells() {}
  dispose() { this.box.dispose(); this.mat.map?.dispose(); this.cat.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }
}
