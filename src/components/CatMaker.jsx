import { useEffect, useMemo, useRef, useState } from 'react';
import { COATS, EYES, PATTERNS, WALLS } from '../data/cats.js';
import { load, save, tidyCat } from '../lib/store.js';
import { shrinkPhoto } from '../lib/photo.js';
import { useScene } from '../lib/hooks.js';
import { wallVars } from '../lib/wall.js';
import FlatCat from './FlatCat.jsx';

const BLANK = { name: '', age: '2', bio: '', coat: 'silver', pattern: 'tabby', eyes: 'amber', wall: 'mint', box0: '', box1: '', photo: null };
const pick = (o) => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; };
// an unsent form survives a reload, as long as what was stored still makes sense
const savedDraft = () => {
  const old = load('wsDraft', null) || {}, d = { ...BLANK };
  for (const k in d) if (typeof old[k] === 'string') d[k] = old[k];
  if (d.photo && !d.photo.startsWith('data:image/')) d.photo = null;
  return d;
};
const toDraft = (c) => ({ ...c, age: String(c.age), box0: c.box[0], box1: c.box[1] });
const toCat = (d) => tidyCat({ ...d, box: [d.box0, d.box1] });

export default function CatMaker({ three, night, still, own, onSave, onRemove }) {
  const [draft, setDraft] = useState(savedDraft);
  const [editing, setEditing] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const cat = useMemo(() => toCat(draft), [draft]);
  const [canvas, scene] = useScene(three, 'MakerScene', { night, wall: cat.wall, still });
  const turn = useRef(null), form = useRef(null);

  useEffect(() => { save('wsDraft', draft); }, [draft]);
  useEffect(() => { scene?.setCat(cat); }, [scene, cat.coat, cat.pattern, cat.eyes, cat.photo, cat.box[0], cat.box[1]]);

  const set = (k) => (e) => { const v = e.target.value; setNote(''); setDraft((d) => ({ ...d, [k]: v })); };
  const surprise = () => { setNote(''); setDraft((d) => ({ ...d, photo: null, coat: pick(COATS), pattern: pick(PATTERNS), eyes: pick(EYES), wall: pick(WALLS) })); scene?.cheer(); };

  const photo = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true); setNote('');
    try { const data = await shrinkPhoto(f); setDraft((d) => ({ ...d, photo: data })); }
    catch { setNote('That file didn’t open as a picture. Try a JPG or PNG.'); }
    setBusy(false);
  };

  const submit = (e) => {
    e.preventDefault();
    const { name, kept } = onSave(cat, editing);
    setDraft(BLANK); setEditing(null);
    setNote(kept ? `${name} is in the deck.` : `${name} is in the deck, but this browser’s storage is full, so ${name} will be gone when you close the page.`);
  };

  const spin = {
    onPointerDown: (e) => { turn.current = { x: e.clientX, from: scene?.turn || 0 }; e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      scene?.pointer((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1);
      if (turn.current) { const dx = e.clientX - turn.current.x; if (Math.abs(dx) > 4) turn.current.on = true; scene?.turnTo(turn.current.from + dx / 170); }
    },
    onPointerUp: () => { if (turn.current && !turn.current.on) scene?.cheer(); turn.current = null; scene?.turnTo(0); },
    onPointerCancel: () => { turn.current = null; scene?.turnTo(0); },
  };

  return (
    <section id="add-your-cat" className="maker" style={wallVars(cat.wall)}>
      <h2>Add your cat</h2>
      <div className="preview">
        <canvas ref={canvas} {...spin} hidden={three === false} role="img" aria-label="Preview of your cat in its box" />
        {three === false && <div className="flat"><FlatCat cat={cat} box /></div>}
        {three !== false && <p>Drag to turn your cat around.</p>}
      </div>

      <form className="label" onSubmit={submit} ref={form} autoComplete="off">
        <div className="cell name"><label htmlFor="cat-name">Name</label>
          <input id="cat-name" value={draft.name} onChange={set('name')} maxLength={14} placeholder="My cat" /></div>
        <div className="cell age"><label htmlFor="cat-age">Age</label>
          <input id="cat-age" type="number" inputMode="numeric" min="0" max="30" value={draft.age} onChange={set('age')} /></div>
        <div className="cell wide"><label htmlFor="cat-bio">About</label>
          <input id="cat-bio" value={draft.bio} onChange={set('bio')} maxLength={60} placeholder="The one and only." /></div>
        <div className="cell half"><label htmlFor="cat-box">Printed on the box</label>
          <input id="cat-box" value={draft.box0} onChange={set('box0')} maxLength={14} placeholder="Cat" /></div>
        <div className="cell half"><label htmlFor="cat-print">Small print</label>
          <input id="cat-print" value={draft.box1} onChange={set('box1')} maxLength={34} placeholder="One of a kind" /></div>

        {!draft.photo && (<>
          <Swatches className="wide" title="Coat" name="coat" options={COATS} value={draft.coat} onChange={set('coat')}
            paint={(o) => `linear-gradient(135deg, ${o.base} 0 58%, ${o.mark} 58%)`} />
          <fieldset className="cell wide"><legend>Markings</legend>
            <div className="chips">{Object.entries(PATTERNS).map(([k, label]) => (
              <label key={k}><input type="radio" name="pattern" value={k} checked={draft.pattern === k} onChange={set('pattern')} /><span>{label}</span></label>))}
            </div>
          </fieldset>
          <Swatches className="eyes" title="Eyes" name="eyes" options={EYES} value={draft.eyes} onChange={set('eyes')}
            paint={(o) => `radial-gradient(ellipse 14% 34%, #17100f 96%, transparent), radial-gradient(circle, ${o.iris} 20%, ${o.deep} 72%)`} />
        </>)}
        <Swatches className={draft.photo ? 'wide' : 'wall'} title="Wall" name="wall" options={WALLS} value={draft.wall} onChange={set('wall')}
          paint={(o) => `light-dark(${o.day}, ${o.night})`} flat />

        <div className="cell wide photo">
          <span>{draft.photo ? 'Your photo is in the box.' : 'Got a good picture?'}</span>
          <label className="line file">{busy ? 'Opening…' : draft.photo ? 'Change photo' : 'Use a photo instead'}
            <input type="file" accept="image/*" onChange={photo} id="cat-photo" /></label>
          {draft.photo && <button type="button" className="line" onClick={() => setDraft((d) => ({ ...d, photo: null }))}>Back to 3D</button>}
        </div>

        <div className="cell wide send">
          <button className="solid">{editing ? 'Save changes' : 'Put in the deck'}</button>
          {editing
            ? <button type="button" className="line" onClick={() => { setEditing(null); setDraft(BLANK); }}>Cancel</button>
            : <button type="button" className="line" onClick={surprise}>Surprise me</button>}
          <Barcode text={cat.name} />
        </div>
        <p className="note" role="status">{note}</p>
      </form>

      {own.length > 0 && (
        <ul className="own" aria-label="Cats you added">
          {own.map((c) => <Own key={c.name} cat={c} onRemove={() => { onRemove(c.name); if (editing === c.name) { setEditing(null); setDraft(BLANK); } }}
            onEdit={() => { setDraft(toDraft(c)); setEditing(c.name); setNote(''); form.current.scrollIntoView({ block: 'nearest' }); document.getElementById('cat-name').focus({ preventScroll: true }); }} />)}
        </ul>
      )}
    </section>
  );
}

function Own({ cat, onEdit, onRemove }) {
  const [sure, setSure] = useState(false);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 4000); return () => clearTimeout(t); }, [sure]);
  return (
    <li><b>{cat.name}</b>
      <button type="button" className="line" onClick={onEdit} aria-label={`Edit ${cat.name}`}>Edit</button>
      <button type="button" className="line" onClick={() => (sure ? onRemove() : setSure(true))} aria-label={`Remove ${cat.name}`}>{sure ? 'Tap again to remove' : 'Remove'}</button>
    </li>
  );
}

function Swatches({ className, title, name, options, value, onChange, paint, flat }) {
  return (
    <fieldset className={`cell ${className}`}><legend>{title}</legend>
      <div className="swatches">{Object.entries(options).map(([k, o]) => (
        <label key={k} title={o.label}>
          <input type="radio" name={name} value={k} checked={value === k} onChange={onChange} aria-label={o.label} />
          <span style={flat ? { backgroundColor: paint(o) } : { background: paint(o) }} />
        </label>))}
      </div>
    </fieldset>
  );
}

// Stripes made from the letters of the name.
function Barcode({ text }) {
  const bars = [];
  let x = 0;
  for (const ch of `*${text}*`) {
    const n = ch.codePointAt(0);
    for (let i = 0; i < 4; i++) { const w = 1 + (n >> i * 2 & 3) * .8, gap = 1 + (n >> i & 1) * 1.6; bars.push(<rect key={x} x={x} width={w} height="34" />); x += w + gap; }
  }
  return <svg className="barcode" viewBox={`0 0 ${x} 34`} preserveAspectRatio="none" aria-hidden="true">{bars}</svg>;
}
