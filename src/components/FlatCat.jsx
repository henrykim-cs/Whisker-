import { COATS, EYES } from '../data/cats.js';

// The drawn version, for browsers that can't show 3D.
export default function FlatCat({ cat, box = false }) {
  if (cat.photo) return <img className="flat-photo" src={cat.photo} alt={cat.name} />;
  const c = COATS[cat.coat], e = EYES[cat.eyes], p = cat.pattern;
  const fur = p === 'patches' ? '#fbf7f0' : p === 'points' ? c.light : c.base;
  const ear = p === 'points' ? c.mark : p === 'patches' ? c.base : c.base;
  return (
    <svg viewBox={box ? '10 14 180 200' : '20 20 160 152'} role="img" aria-label={`Drawing of ${cat.name}`}>
      <path d="M45 96 48 32 92 60Z" fill={ear} /><path d="M155 96 152 32 108 60Z" fill={p === 'patches' ? '#3b302e' : ear} />
      <path d="M55 74 56 48 77 62ZM145 74 144 48 123 62Z" fill="#f4a3a6" />
      <ellipse cx="100" cy="106" rx="62" ry="53" fill={fur} />
      {p === 'patches' && <path d="M40 92C46 64 72 52 98 53 92 78 74 96 40 100Z" fill={c.base} />}
      {p === 'points' && <ellipse cx="100" cy="114" rx="36" ry="33" fill={c.mark} opacity=".9" />}
      {(p === 'tabby' || p === 'tuxedo') && <ellipse cx="100" cy="132" rx="34" ry="24" fill={c.light} />}
      {p === 'tabby' && <path d="M100 55v20M84 57l4 17M116 57l-4 17M41 100l16 3M159 100l-16 3" stroke={c.mark} strokeWidth="6" strokeLinecap="round" />}
      {[76, 124].map((x) => <g key={x}><circle cx={x} cy="105" r="13" fill={e.iris} stroke="#2a1a16" strokeWidth="2" /><ellipse cx={x} cy="105" rx="5" ry="11" fill="#140d10" /><circle cx={x - 4} cy="99" r="3.5" fill="#fff" /></g>)}
      <path d="M93 121h14l-7 8Z" fill={p === 'points' ? '#4a3029' : '#e8717f'} />
      <path d="M100 129q-6 11-15 4M100 129q6 11 15 4" fill="none" stroke={p === 'points' ? '#e7b19f' : '#5a3630'} strokeWidth="2.5" strokeLinecap="round" />
      {box && (<g>
        <path d="M30 150h140v58H30z" fill="#d19a58" /><path d="M30 150 14 172l6 4 14-18ZM170 150l16 22-6 4-14-18Z" fill="#b98347" />
        <path d="M30 192h140v9H30z" fill="#e2303f" />
        <text x="40" y="180" fontSize="19" fill="#54301a" style={{ fontFamily: 'var(--display)' }}>{cat.box[0]}</text>
        <ellipse cx="72" cy="152" rx="14" ry="10" fill={p === 'points' ? c.mark : fur} /><ellipse cx="128" cy="152" rx="14" ry="10" fill={p === 'points' ? c.mark : fur} />
      </g>)}
    </svg>
  );
}
