# Whisker Swipe

Cat Tinder. Swipe through furry 3D cats in cardboard boxes, see your favourites on a podium, and add your own cat.
Built with React, three.js and Vite. There is no backend: likes, added cats and photos are saved in the visitor's browser.

## Run it

```bash
npm install
npm run dev      # local preview
npm run build    # finished site, in dist/
```

## Put it on Wix

1. Run `npm run build`.
2. Open https://www.wix.com/headless/drop and drag in the `dist` folder.
3. The site goes live straight away. Sign in to Wix from that page to keep it.

The build uses relative paths and `#section` links only, so it works on any static host.

## Where things are

| Path | What it does |
| --- | --- |
| `src/App.jsx` | The deck (swipe, undo, restart), likes, added cats |
| `src/components/SwipeDeck.jsx` | The swipe screen: dragging, buttons, arrow keys |
| `src/components/TopCats.jsx` | Podium and ranking |
| `src/components/CatMaker.jsx` | The form for adding or editing a cat |
| `src/components/FlatCat.jsx` | Drawn cats for browsers without WebGL |
| `src/data/cats.js` | The six starter cats and every colour option |
| `src/three/geometry.js` | The shapes of a cat, as functions on a sphere |
| `src/three/coat.js` | Which colour the fur is at each spot (tabby, tuxedo, patches, points) |
| `src/three/fur.js` | Shell fur shader |
| `src/three/cat.js` | One cat: eyes, blinking, ears, tail, poses |
| `src/three/scenes.js` | Swipe, podium and preview scenes |
| `src/three/engine.js` | One WebGL renderer shared by every canvas, with automatic quality |

To add a starter cat, copy an entry in `src/data/cats.js`.
