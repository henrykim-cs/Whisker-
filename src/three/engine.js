import * as THREE from 'three';

// One WebGL renderer draws every 3D view on the page, one after another, and each finished
// frame is copied into that view's own 2D canvas. That keeps it to a single WebGL context,
// shares every shader and texture, and lets the canvases scroll like ordinary images.

const LEVELS = [{ res: 1, fur: 1 }, { res: .8, fur: .7 }, { res: .62, fur: .5 }];

export class Engine {
  constructor() {
    this.gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.gl.setPixelRatio(1);
    this.gl.setClearColor(0, 0);
    this.gl.toneMapping = THREE.NeutralToneMapping;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.setScissorTest(true);
    this.w = this.h = 0;
    this.views = new Set();
    this.level = 0;
    this.gaps = [];
    this.time = 0;
    // No graphics card at work: go straight to the lightest settings.
    const ctx = this.gl.getContext(), info = ctx.getExtension('WEBGL_debug_renderer_info');
    this.crawling = /swiftshader|llvmpipe|software|basic render/i.test(ctx.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : ctx.RENDERER) || '');
    if (this.crawling) this.level = LEVELS.length - 1;
  }

  // view: { canvas, scene, camera, resize(w, h), update(dt, t) -> still moving?, setFur(k) }
  add(view) {
    view.ctx = view.canvas.getContext('2d');
    view.dirty = true;
    const size = new ResizeObserver(() => { view.sized = false; view.dirty = true; this.wake(); });
    const seen = new IntersectionObserver(([e]) => { view.visible = e.isIntersecting; view.dirty = true; this.wake(); }, { rootMargin: '80px' });
    size.observe(view.canvas); seen.observe(view.canvas);
    this.views.add(view);
    view.setFur?.(LEVELS[this.level].fur);
    view.wake = () => { view.dirty = true; this.wake(); };
    return () => { size.disconnect(); seen.disconnect(); this.views.delete(view); };
  }

  wake() {
    if (this.raf) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  frame = (now) => {
    this.raf = 0;
    const gap = this.last ? now - this.last : 16;
    this.last = now;
    const dt = Math.min(gap, 100) / 1000;
    this.time += dt;
    let busy = false;
    for (const v of this.views) {
      if (!v.visible) continue;
      if (!v.sized) this.#size(v);
      if (!v.w) continue;
      const moving = v.update(dt, this.time);
      if (moving || v.dirty) this.#draw(v);
      v.dirty = false;
      busy ||= moving;
    }
    if (busy) { this.#watch(gap); this.raf = requestAnimationFrame(this.frame); }
  };

  #size(v) {
    const r = v.canvas.getBoundingClientRect();
    v.sized = true;
    v.w = Math.round(r.width); v.h = Math.round(r.height);
    if (!v.w || !v.h) { v.w = 0; return; }
    let s = Math.min(2, Math.max(1.25, devicePixelRatio || 1)) * LEVELS[this.level].res;
    s = Math.min(s, Math.sqrt(3.4e6 / (v.w * v.h)));
    v.pw = Math.round(v.w * s); v.ph = Math.round(v.h * s);
    v.canvas.width = v.pw; v.canvas.height = v.ph;
    v.resize(v.w, v.h);
  }

  #draw(v) {
    this.#render(v.scene, v.camera, v.pw, v.ph);
    v.ctx.clearRect(0, 0, v.pw, v.ph);
    v.ctx.drawImage(this.gl.domElement, 0, this.h - v.ph, v.pw, v.ph, 0, 0, v.pw, v.ph);
  }

  #render(scene, camera, w, h) {
    if (w > this.w || h > this.h) {
      this.w = Math.max(w, this.w); this.h = Math.max(h, this.h);
      this.gl.setSize(this.w, this.h, false);
    }
    this.gl.setViewport(0, 0, w, h);
    this.gl.setScissor(0, 0, w, h);
    this.gl.clear();
    this.gl.render(scene, camera);
  }

  // A single picture of a scene, for the small portraits in the list.
  snapshot(scene, camera, size) {
    this.#render(scene, camera, size, size);
    const c = Object.assign(document.createElement('canvas'), { width: size, height: size });
    c.getContext('2d').drawImage(this.gl.domElement, 0, this.h - size, size, size, 0, 0, size, size);
    return c;
  }

  // If this device can't keep up, draw fewer pixels and thinner fur. If even that crawls,
  // give up idle motion, so the page stays quick to answer. The median ignores one-off hiccups.
  #watch(gap) {
    if (gap > 3000) { this.gaps = []; return; } // just back from another tab
    const g = this.gaps, last = LEVELS.length - 1;
    g.push(gap);
    if (g.length < 40 && !(g.length > 2 && g.reduce((a, b) => a + b) > 1500)) return;
    const typical = g.sort((a, b) => a - b)[g.length >> 1];
    this.gaps = [];
    if (typical < 27) return;
    if (this.level < last) {
      this.level = typical > 80 ? last : this.level + 1;
      for (const v of this.views) { v.sized = false; v.setFur?.(LEVELS[this.level].fur); }
    } else if (typical > 60 && !this.crawling) { this.crawling = true; this.onCrawl?.(); }
  }
}
