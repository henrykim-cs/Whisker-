import { WALLS } from '../data/cats.js';

export const wallVars = (key) => {
  const w = WALLS[key] || WALLS.sky;
  return { '--wall': `light-dark(${w.day}, ${w.night})`, '--ink': `light-dark(${w.ink}, ${w.glow})` };
};
