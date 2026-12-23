import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { HOUSE_CATS } from './data/cats.js';
import { freeName, loadCats, loadLikes, save } from './lib/store.js';
import { use3D, useNight, useStill } from './lib/hooks.js';
import { wallVars } from './lib/wall.js';
import SwipeDeck from './components/SwipeDeck.jsx';
import TopCats from './components/TopCats.jsx';
import CatMaker from './components/CatMaker.jsx';

const names = (cats) => cats.map((c) => c.name);

const shuffled = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

// queue: cats still to come, by name. past: what was swiped, newest last.
// how: which way the next cat enters the stage.
function deckReducer(deck, act) {
  const { queue, past } = deck;
  switch (act.type) {
    case 'swipe': return { queue: queue.slice(1), past: [...past, { name: queue[0], dir: act.dir }], how: 'drop' };
    case 'undo': { const last = past.at(-1); return last ? { queue: [last.name, ...queue], past: past.slice(0, -1), how: last.dir < 0 ? 'left' : 'right' } : deck; }
    case 'restart': return { queue: act.names, past: [], how: 'drop' };
    case 'first': { const rest = (l, k) => l.filter((v) => k(v) !== act.name && k(v) !== act.was); return { queue: [act.name, ...rest(queue, (v) => v)], past: rest(past, (v) => v.name), how: 'drop' }; }
    case 'remove': return { queue: queue.filter((n) => n !== act.name), past: past.filter((p) => p.name !== act.name), how: 'drop' };
    default: return deck;
  }
}

export default function App() {
  const three = use3D(), night = useNight(), still = useStill();
  const [own, setOwn] = useState(loadCats);
  const [likes, setLikes] = useState(loadLikes);
  const cats = useMemo(() => [...own, ...HOUSE_CATS], [own]);
  const [deck, act] = useReducer(deckReducer, null, () => ({ queue: names(cats), past: [], how: 'drop' }));
  const [say, setSay] = useState('');

  const find = (name) => cats.find((c) => c.name === name) || null;
  const cat = find(deck.queue[0]), last = deck.past.at(-1);
  const wall = (cat || find(last?.name) || cats[0]).wall;
  const ranked = useMemo(() => cats.filter((c) => likes[c.name]).sort((a, b) => likes[b.name] - likes[a.name]), [cats, likes]);

  useEffect(() => { save('wsLikes', likes); }, [likes]);
  // a link straight to a section arrives before that section exists
  useEffect(() => { if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' }); }, []);

  const tally = (name, by) => setLikes((l) => { const n = (l[name] || 0) + by, { [name]: _, ...rest } = l; return n > 0 ? { ...rest, [name]: n } : rest; });

  const swipe = useCallback((dir) => {
    const name = deck.queue[0], next = find(deck.queue[1]);
    act({ type: 'swipe', dir });
    if (dir > 0) tally(name, 1);
    setSay(`${dir > 0 ? 'Liked' : 'Passed on'} ${name}. ${next ? `Next: ${next.name}. ${next.bio}` : 'That was the last cat.'}`);
  }, [deck, cats]);

  const undo = () => {
    act({ type: 'undo' });
    if (last.dir > 0) tally(last.name, -1);
    setSay(`${last.name} is back.`);
  };

  const saveCat = (made, was) => {
    const name = freeName(made.name, names(cats).filter((n) => n !== was)), fresh = { ...made, name };
    const list = was ? own.map((c) => (c.name === was ? fresh : c)) : [fresh, ...own];
    const kept = save('wsCats', list);
    setOwn(list);
    setLikes((l) => { const { [name]: _, ...rest } = l; return was && l[was] ? (({ [was]: n, ...r }) => ({ ...r, [name]: n }))(l) : rest; });
    act({ type: 'first', name, was });
    document.getElementById('swipe').scrollIntoView();
    return { name, kept };
  };

  const removeCat = (name) => {
    const list = own.filter((c) => c.name !== name);
    save('wsCats', list);
    setOwn(list);
    setLikes(({ [name]: _, ...rest }) => rest);
    act({ type: 'remove', name });
  };

  return (<>
    <header style={wallVars(wall)}>
      <h1><a href="#swipe">Whisker Swipe</a></h1>
      <nav><a href="#top-cats">Top cats</a><a href="#add-your-cat">Add your cat</a></nav>
    </header>
    <main>
      <SwipeDeck {...{ three, night, still, cat, wall }} next={find(deck.queue[1])} how={deck.how}
        seen={deck.past.length} total={deck.past.length + deck.queue.length} canUndo={!!last}
        onSwipe={swipe} onUndo={undo} onRestart={() => act({ type: 'restart', names: shuffled(names(cats)) })} />
      <div className="flute" />
      <TopCats {...{ three, night, still, ranked, likes }} onClear={() => setLikes({})} />
      <div className="flute" />
      <CatMaker {...{ three, night, still, own }} onSave={saveCat} onRemove={removeCat} />
    </main>
    <div className="flute" />
    <footer>
      <p>Whisker Swipe is just for fun. The six starter cats are made up and modelled in code. Your likes, your cats and your photos stay in this browser and are never uploaded.</p>
      <nav><a href="#swipe">Swipe</a><a href="#top-cats">Top cats</a><a href="#add-your-cat">Add your cat</a></nav>
    </footer>
    <div className="tape" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <span key={i}>Cat inside</span>)}</div>
    <p className="sr" aria-live="polite">{say}</p>
  </>);
}
