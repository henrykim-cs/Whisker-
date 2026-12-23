import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

// Set when a device is too slow for constant motion: the cats then hold still between swipes.
let slow = false;
const slowed = new Set();
const crawl = () => { slow = true; slowed.forEach((f) => f()); };

// three.js is loaded after the page has painted. null = on its way, false = not available here.
let loading;
function load3D() {
  loading ??= (async () => {
    const fonts = Promise.all([document.fonts.load('40px "Bagel Fat One"'), document.fonts.load('600 40px "Wix Madefor Text Variable"')]);
    const [mod] = await Promise.all([import('../three/index.js'), Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))]).catch(() => {})]);
    const engine = new mod.Engine();
    engine.onCrawl = crawl;
    if (engine.crawling) crawl();
    return { ...mod, engine };
  })().catch(() => false);
  return loading;
}

export function use3D() {
  const [three, set] = useState(null);
  useEffect(() => { let on = true; load3D().then((v) => on && set(v)); return () => { on = false; }; }, []);
  return three;
}

const media = (query) => {
  const q = matchMedia(query);
  return [(cb) => { q.addEventListener('change', cb); return () => q.removeEventListener('change', cb); }, () => q.matches];
};
const [onDark, isDark] = media('(prefers-color-scheme: dark)');
const [onCalm, isCalm] = media('(prefers-reduced-motion: reduce)');

const watchTheme = (cb) => {
  const off = onDark(cb), m = new MutationObserver(cb);
  m.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => { off(); m.disconnect(); };
};
const readTheme = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : isDark(); };

export const useNight = () => useSyncExternalStore(watchTheme, readTheme);
const watchStill = (cb) => { const off = onCalm(cb); slowed.add(cb); return () => { off(); slowed.delete(cb); }; };
export const useStill = () => useSyncExternalStore(watchStill, () => isCalm() || slow);

// Puts one of the 3D scenes on a canvas and keeps it in step with night and reduced motion.
export function useScene(three, name, { night, wall, still }) {
  const canvas = useRef(null), [scene, set] = useState(null);
  useEffect(() => {
    if (!three || !canvas.current) return;
    const s = new three[name](canvas.current, { still });
    const off = three.engine.add(s);
    set(s);
    return () => { off(); s.dispose(); set(null); };
  }, [three, name]);
  useEffect(() => { scene?.setNight(night, wall); }, [scene, night, wall]);
  useEffect(() => { scene?.setStill(still); }, [scene, still]);
  return [canvas, scene];
}
