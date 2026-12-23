// The six house cats, plus every option the cat maker offers.

export const COATS = {
  ginger:  { label: 'Ginger',  base: '#f0a04e', mark: '#c25f18', light: '#ffeed8', nose: '#e8808a' },
  cream:   { label: 'Cream',   base: '#f3dcb4', mark: '#cf9f62', light: '#fffaf0', nose: '#e58f93' },
  white:   { label: 'White',   base: '#f7f3ec', mark: '#d6cabb', light: '#ffffff', nose: '#f08fa0' },
  silver:  { label: 'Silver',  base: '#b7bfc7', mark: '#66707b', light: '#f3f5f6', nose: '#c9808a' },
  grey:    { label: 'Grey',    base: '#808c99', mark: '#525d69', light: '#cfd6dc', nose: '#5b5560' },
  brown:   { label: 'Brown',   base: '#a5754d', mark: '#55341f', light: '#f0dcc0', nose: '#8a4a42' },
  black:   { label: 'Black',   base: '#34313b', mark: '#17151c', light: '#fbf8f2', nose: '#3a2c30' },
};

export const PATTERNS = {
  plain:   'Plain',
  tabby:   'Tabby',
  tuxedo:  'Tuxedo',
  patches: 'Patches',
  points:  'Points',
};

export const EYES = {
  green:  { label: 'Green',  iris: '#8fd14a', deep: '#3b7d2c' },
  amber:  { label: 'Amber',  iris: '#ffc233', deep: '#c26a08' },
  blue:   { label: 'Blue',   iris: '#7cc8f7', deep: '#2563b4' },
  copper: { label: 'Copper', iris: '#e5873a', deep: '#7e3210' },
  lemon:  { label: 'Lemon',  iris: '#e6e755', deep: '#8f9a1d' },
};

// Every cat brings its own wall. Text on it is a deep (or, at night, pale) tone of the same colour.
export const WALLS = {
  sky:    { label: 'Sky',    day: '#86cbf4', ink: '#0c3f66', night: '#17405f', glow: '#cdeaff' },
  mint:   { label: 'Mint',   day: '#83dbb9', ink: '#0b4a3a', night: '#13493d', glow: '#c9f5e4' },
  butter: { label: 'Butter', day: '#ffd34e', ink: '#5c3500', night: '#4f3b10', glow: '#ffebb0' },
  pink:   { label: 'Pink',   day: '#ff9fb8', ink: '#780d36', night: '#5a1e38', glow: '#ffd6e1' },
  lilac:  { label: 'Lilac',  day: '#c6b3f7', ink: '#3a2285', night: '#37296a', glow: '#e6ddff' },
  orange: { label: 'Orange', day: '#ff9d62', ink: '#661f00', night: '#632e1a', glow: '#ffdcc6' },
};

// mood: lid 0 (wide awake) to 1 (asleep), slant > 0 is grumpy, pupil is its width in daylight
export const HOUSE_CATS = [
  { name: 'Mochi',  age: 2, bio: 'Professional box sitter.',
    coat: 'ginger', pattern: 'tabby',   eyes: 'green',  wall: 'sky',
    mood: { lid: .04, slant: 0,   pupil: .42 }, box: ['Boxes', '12 small boxes, 1 big box'] },
  { name: 'Kimchi', age: 3, bio: 'Spicy at 3 a.m.',
    coat: 'ginger', pattern: 'patches', eyes: 'amber',  wall: 'mint',
    mood: { lid: .2,  slant: .34, pupil: .2  }, box: ['Hot sauce', '24 bottles, extra hot'] },
  { name: 'Pixel',  age: 1, bio: 'Walks on your keyboard. Ships bugs.',
    coat: 'black',  pattern: 'tuxedo',  eyes: 'green',  wall: 'butter',
    mood: { lid: 0,   slant: 0,   pupil: .56 }, box: ['Keyboard', '104 keys, quiet switches'] },
  { name: 'Tofu',   age: 5, bio: 'Soft, white, unbothered.',
    coat: 'white',  pattern: 'plain',   eyes: 'blue',   wall: 'pink',
    mood: { lid: .34, slant: 0,   pupil: .24 }, box: ['Glassware', 'Fragile, do not drop'] },
  { name: 'Boba',   age: 4, bio: 'Will trade affection for treats.',
    coat: 'brown',  pattern: 'points',  eyes: 'blue',   wall: 'lilac',
    mood: { lid: 0,   slant: -.16, pupil: .6 }, box: ['Cat treats', 'Family size, 48 packs'] },
  { name: 'Nimbus', age: 7, bio: 'Senior napper. Do not disturb.',
    coat: 'grey',   pattern: 'plain',   eyes: 'amber',  wall: 'orange',
    mood: { lid: .52, slant: -.1, pupil: .3  }, box: ['Pillows', 'Extra soft, 2 pack'] },
];
