import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { wallVars } from '../lib/wall.js';
import { useScene } from '../lib/hooks.js';
import { Back, Cross, Heart } from './Icons.jsx';
import FlatCat from './FlatCat.jsx';

const HEADER = 60;

export default function SwipeDeck({ three, night, still, cat, next, how, wall, seen, total, canUndo, onSwipe, onUndo, onRestart }) {
  const room = useRef(null), foot = useRef(null), flat = useRef(null), press = useRef(null);
  const [canvas, scene] = useScene(three, 'SwipeScene', { night, wall, still });
  const [moved, setMoved] = useState(false);

  // lay the 3D cat out between the name on the wall and the controls
  useLayoutEffect(() => {
    const el = room.current;
    const fit = () => {
      const w = el.clientWidth, h = el.clientHeight, name = Math.min(h * .36, w * .34);
      el.style.setProperty('--name-room', `${name}px`);
      if (scene) {
        scene.pads = { top: HEADER + name * (w > 860 ? .4 : .62), bottom: foot.current.offsetHeight + (w > 860 ? 34 : 18) };
        scene.onHorizon = (y) => el.style.setProperty('--horizon', `${Math.round(y)}px`);
        scene.sized = false; scene.wake();
      }
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el); ro.observe(foot.current);
    return () => ro.disconnect();
  }, [scene]);

  useEffect(() => {
    if (!scene) return;
    scene.show(cat, how);
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 300));
    const id = idle(() => scene.prepare(next));
    return () => (window.cancelIdleCallback || clearTimeout)(id);
  }, [scene, cat]);

  const pull = (px, full) => {
    room.current.style.setProperty('--pull', Math.max(-1, Math.min(1, px / full)));
    if (scene) px ? scene.drag(px, full) : scene.release();
    else if (flat.current) flat.current.style.transform = px ? `translateX(${px}px) rotate(${px / 22}deg)` : '';
  };

  const swipe = useCallback((dir) => {
    if (!cat) return;
    room.current.style.setProperty('--pull', 0);
    scene?.leave(dir);
    setMoved(true);
    onSwipe(dir);
  }, [cat, scene, onSwipe]);

  useEffect(() => {
    const key = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input, textarea, select')) return;
      const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key], r = room.current.getBoundingClientRect();
      if (!dir || r.bottom < innerHeight * .4) return;
      e.preventDefault();
      swipe(dir);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [swipe]);

  const reach = () => Math.min(150, room.current.clientWidth * .3);
  const on = {
    onPointerDown: (e) => { if (!e.button && cat) press.current = { x: e.clientX, at: performance.now(), id: e.pointerId }; },
    onPointerMove: (e) => {
      const r = room.current.getBoundingClientRect(), p = press.current;
      if (e.pointerType === 'mouse' || p) scene?.pointer((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1.05);
      if (!p) return;
      const dx = e.clientX - p.x;
      if (!p.on && Math.abs(dx) > 6) { p.on = true; e.currentTarget.setPointerCapture(p.id); }
      if (p.on) pull(dx, reach());
    },
    onPointerUp: (e) => {
      const p = press.current;
      press.current = null;
      if (!p) return;
      const dx = e.clientX - p.x, speed = Math.abs(dx) / Math.max(1, performance.now() - p.at);
      if (!p.on) scene?.pet();
      else if (Math.abs(dx) > reach() * .62 || (speed > .55 && Math.abs(dx) > 36)) swipe(Math.sign(dx));
      else pull(0, 1);
    },
    onPointerCancel: () => { if (press.current) { press.current = null; pull(0, 1); } },
  };

  return (
    <section id="swipe" className="room" ref={room} style={wallVars(wall)} aria-label="Swipe on cats">
      <div className="floor" aria-hidden="true" />
      <svg className="sun" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M8 6 34 2 46 50 20 57ZM37 1.5 63 -2.5 75 42 49 49ZM21 61 47 54 59 100 32 100ZM50 53 76 46 90 100 62 100Z" />
      </svg>
      <BigName text={cat ? cat.name : 'That’s all'} />
      <canvas ref={canvas} className="stage" {...on} role="img" aria-label={cat ? `${cat.name}, a cat in a cardboard box` : 'An empty cardboard box'} hidden={three === false} />
      {three === false && cat && <div className="flat stage" {...on} key={cat.name} ref={flat}><FlatCat cat={cat} box /></div>}
      <div className="deck-foot" ref={foot}>
        {cat ? (<>
          <p className="bio">{cat.age ? `Age ${cat.age}. ` : 'Kitten. '}{cat.bio}</p>
          <div className="controls">
            <button type="button" className="round nope" onClick={() => swipe(-1)}><i><Cross /></i>Nope</button>
            <button type="button" className="round undo" onClick={onUndo} disabled={!canUndo}><i><Back /></i>Undo</button>
            <button type="button" className="round like" onClick={() => swipe(1)}><i><Heart /></i>Like</button>
          </div>
          <p className="hint">
            {seen + 1} of {total}
            {!moved && <><span className="mouse">. Drag the box, or press the arrow keys.</span><span className="touch">. Swipe the box, or tap a button.</span></>}
          </p>
        </>) : (<>
          <p className="bio">You’ve met all {total} cats.</p>
          <div className="after">
            <button type="button" className="solid" onClick={onRestart}>Swipe again</button>
            <a className="line" href="#add-your-cat">Add your cat</a>
            {canUndo && <button type="button" className="line" onClick={onUndo}>Undo</button>}
          </div>
        </>)}
      </div>
    </section>
  );
}

// The name, painted as large as the wall allows. The cat stands in front of it.
function BigName({ text }) {
  const box = useRef(null), span = useRef(null);
  useLayoutEffect(() => {
    const fit = () => {
      span.current.style.fontSize = '100px';
      const wide = span.current.offsetWidth / 100, b = box.current;
      span.current.style.fontSize = `${Math.min(b.clientWidth / wide, b.clientHeight * 1.12)}px`;
    };
    fit();
    let on = true;
    document.fonts?.ready.then(() => on && fit());
    const ro = new ResizeObserver(fit);
    ro.observe(box.current);
    return () => { on = false; ro.disconnect(); };
  }, [text]);
  return <h2 className="bigname" ref={box}><span ref={span} key={text}>{text}</span></h2>;
}
