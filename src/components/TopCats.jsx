import { useEffect, useRef, useState } from 'react';
import { wallVars } from '../lib/wall.js';
import { useScene } from '../lib/hooks.js';
import FlatCat from './FlatCat.jsx';

export default function TopCats({ three, night, still, ranked, likes, onClear }) {
  const wall = ranked[0]?.wall || 'butter';
  const [canvas, scene] = useScene(three, 'PodiumScene', { night, wall, still });
  const [sure, setSure] = useState(false);
  const most = ranked.length ? likes[ranked[0].name] : 0;

  useEffect(() => { scene?.setCats(ranked.slice(0, 3)); }, [scene, ranked]);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 4000); return () => clearTimeout(t); }, [sure]);

  const at = (e) => { const r = e.currentTarget.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1]; };

  return (
    <section id="top-cats" className="top" style={wallVars(wall)}>
      <h2>Your top cats</h2>
      <div className={ranked.length ? 'podium' : 'podium bare'}>
        <canvas ref={canvas} hidden={three === false} role="img"
          aria-label={ranked.length ? `Podium: ${ranked.slice(0, 3).map((c, i) => `${i + 1}. ${c.name}`).join(', ')}` : 'Three empty podium crates'}
          onPointerMove={(e) => e.pointerType === 'mouse' && scene?.pointer(...at(e))} onClick={(e) => scene?.pet(at(e)[0])} />
        {three === false && <div className="flat-podium">{ranked.slice(0, 3).map((c) => <FlatCat key={c.name} cat={c} box />)}</div>}
      </div>
      {ranked.length ? (
        <div className="ranks">
          <ol>
            {ranked.map((c, i) => (
              <li key={c.name}>
                <b className="place">{i + 1}</b>
                <Face three={three} cat={c} />
                <span className="who">{c.name}<i className="bar" style={{ '--part': likes[c.name] / most }} /></span>
                <span className="count">{likes[c.name]} {likes[c.name] === 1 ? 'like' : 'likes'}</span>
              </li>
            ))}
          </ol>
          <button type="button" className="line" onClick={() => { if (sure) onClear(); setSure(!sure); }}>{sure ? 'Tap again to clear every like' : 'Clear likes'}</button>
        </div>
      ) : (
        <div className="ranks none">
          <p>No likes yet. Like a cat and it climbs up here.</p>
          <a className="solid" href="#swipe">Start swiping</a>
        </div>
      )}
    </section>
  );
}

// Small portraits are drawn once per cat, one at a time, when the browser has a moment.
const faces = new WeakMap();
let line = Promise.resolve();

function Face({ three, cat }) {
  const slot = useRef(null);
  useEffect(() => {
    if (!three || cat.photo) return;
    let on = true;
    const put = (c) => { if (on && slot.current) { const x = slot.current.getContext('2d'); x.clearRect(0, 0, 144, 144); x.drawImage(c, 0, 0); } };
    if (faces.has(cat)) put(faces.get(cat));
    else line = line.then(() => new Promise((r) => (window.requestIdleCallback || setTimeout)(r))).then(() => {
      if (!faces.has(cat)) faces.set(cat, three.portrait(three.engine, cat));
      put(faces.get(cat));
    }).catch(() => {});
    return () => { on = false; };
  }, [three, cat]);
  return (
    <span className="face" style={wallVars(cat.wall)} aria-hidden="true">
      {cat.photo ? <img src={cat.photo} alt="" /> : three === false ? <FlatCat cat={cat} /> : <canvas ref={slot} width="144" height="144" />}
    </span>
  );
}
