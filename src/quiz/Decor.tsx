import type { CSSProperties, ReactNode } from "react";

// Christmas bits drifting down behind every quiz screen. Each is drawn in a 48x48 box.

const starPoints = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 8.5 : 20;
  const a = -Math.PI / 2 + (i * Math.PI) / 5;
  return `${(24 + r * Math.cos(a)).toFixed(1)},${(24 + r * Math.sin(a)).toFixed(1)}`;
}).join(" ");

const ornament = (color: string) => (
  <>
    <circle cx="24" cy="6" r="3" fill="none" stroke="#d9c27a" strokeWidth="2" />
    <rect x="20" y="8" width="8" height="6" rx="1.5" fill="#d9c27a" />
    <circle cx="24" cy="29" r="16" fill={color} />
    <path
      d="M9 26 Q24 35 39 26"
      fill="none"
      stroke="#fff"
      strokeOpacity="0.55"
      strokeWidth="2.5"
    />
    <ellipse
      cx="18"
      cy="23"
      rx="3"
      ry="5"
      fill="#fff"
      opacity="0.45"
      transform="rotate(-25 18 23)"
    />
  </>
);

const CANE = "M30 44 V17 a9 9 0 0 0 -18 0 v3";
const candyCane = (
  <>
    <path d={CANE} fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
    <path d={CANE} fill="none" stroke="#e5484d" strokeWidth="8" strokeDasharray="5 6" />
  </>
);

const star = <polygon points={starPoints} fill="#ffd93d" />;

const snowman = (
  <>
    <circle cx="24" cy="34" r="12" fill="#f4f7fb" />
    <circle cx="24" cy="17" r="8.5" fill="#f4f7fb" />
    <rect x="17" y="2" width="14" height="8" rx="1.5" fill="#23272e" />
    <rect x="13" y="9" width="22" height="2.6" rx="1.3" fill="#23272e" />
    <circle cx="21" cy="16" r="1.3" fill="#23272e" />
    <circle cx="27" cy="16" r="1.3" fill="#23272e" />
    <path d="M24 18.5 l7 1.8 -7 1.4z" fill="#ff8a3d" />
    <path d="M16 24 q8 4 16 0 v3.2 q-8 4 -16 0z" fill="#e5484d" />
    <circle cx="24" cy="31" r="1.4" fill="#23272e" />
    <circle cx="24" cy="37" r="1.4" fill="#23272e" />
  </>
);

const snowflake = (
  <g stroke="#bfe3ff" strokeWidth="2.6" strokeLinecap="round" fill="none">
    {[0, 60, 120].map((angle) => (
      <path
        key={angle}
        transform={`rotate(${angle} 24 24)`}
        d="M24 5 V43 M24 11 l-4 -4 M24 11 l4 -4 M24 37 l-4 4 M24 37 l4 4"
      />
    ))}
  </g>
);

const gift = (
  <>
    <rect x="8" y="19" width="32" height="24" rx="2" fill="#2fbf71" />
    <rect x="6" y="14" width="36" height="8" rx="2" fill="#35d07f" />
    <rect x="21" y="14" width="6" height="29" fill="#ffd93d" />
    <path
      d="M24 14 c-10 -12 -16 0 0 0 c10 -12 16 0 0 0"
      fill="none"
      stroke="#ffd93d"
      strokeWidth="3"
    />
  </>
);

const tree = (
  <>
    <rect x="21" y="38" width="6" height="8" fill="#6b4226" />
    <path d="M24 5 L36 23 H12 Z M24 15 L41 39 H7 Z" fill="#2fa35f" />
    <circle cx="20" cy="30" r="2" fill="#e5484d" />
    <circle cx="29" cy="33" r="2" fill="#ffd93d" />
    <circle cx="25" cy="19" r="2" fill="#6ec6ff" />
  </>
);

const SHAPES: ReactNode[] = [
  ornament("#e5484d"),
  candyCane,
  star,
  snowman,
  snowflake,
  ornament("#f0c650"),
  gift,
  tree,
  ornament("#6ec6ff"),
  snowflake,
];

// Spread across the width, each with its own size, speed and starting point. Fixed numbers
// rather than random ones, so nothing jumps when the screen redraws.
const PIECES = Array.from({ length: 20 }, (_, i) => {
  const dur = 14 + ((i * 7) % 11);
  return {
    x: (i * 37 + 5) % 100,
    size: 26 + ((i * 13) % 22),
    dur,
    delay: -((i * 5.3) % dur),
    shape: SHAPES[i % SHAPES.length],
  };
});

export default function Decor() {
  return (
    <div className="qz-decor" aria-hidden="true">
      {PIECES.map((piece, i) => (
        <span
          key={i}
          className="qz-piece"
          style={
            {
              "--x": `${piece.x}%`,
              "--size": `${piece.size}px`,
              "--dur": `${piece.dur}s`,
              "--delay": `${piece.delay}s`,
            } as CSSProperties
          }
        >
          <svg viewBox="0 0 48 48">{piece.shape}</svg>
        </span>
      ))}
    </div>
  );
}
