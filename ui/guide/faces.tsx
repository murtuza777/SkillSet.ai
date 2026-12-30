/** Scout, drawn small: it flies over the page where the real one can not go. */
export const ScoutFace = () => (
  <svg className="face scout-face" viewBox="0 0 112 92" aria-hidden="true">
    <g stroke="#071d26" strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M36 40 20 31M76 40l16-9" fill="none" strokeWidth="9" /><path d="M36 40 20 31M76 40l16-9" fill="none" stroke="#fff6e0" strokeWidth="3.5" />
      <ellipse cx="19" cy="28" rx="16.5" ry="8" fill="#1d7f68" /><ellipse cx="93" cy="28" rx="16.5" ry="8" fill="#1d7f68" />
      <g className="blades"><path d="M8 29.500 30 26.500" stroke="#3ec6a4" strokeWidth="4" /></g><g className="blades"><path d="M82 26.500 104 29.500" stroke="#3ec6a4" strokeWidth="4" /></g>
      <path d="M47 71c-2 7-8 7-7 13M65 71c2 7 8 7 7 13" fill="none" />
      <path d="M36 87c0-6 8-6 8 0M68 87c0-6 8-6 8 0" fill="none" stroke="#3ec6a4" strokeWidth="5.500" />
      <rect x="49" y="8" width="14" height="12" rx="4" fill="#ff8a5c" />
      <circle cx="56" cy="46" r="28" fill="#fff6e0" /><circle cx="56" cy="47" r="18.500" fill="#071d26" />
    </g>
    <g className="look"><circle cx="56" cy="47" r="13.500" fill="#3ec6a4" /><circle cx="56" cy="47" r="7" fill="#071d26" /><circle cx="51" cy="41.500" r="3.800" fill="#fff" /></g>
  </svg>
);

/** Sana is only a voice, so the radio is what you see. It has a battery, and works in the dark. */
export const RadioFace = () => (
  <svg className="face radio-face" viewBox="0 0 112 92" aria-hidden="true">
    <g stroke="#071d26" strokeWidth="4.500" strokeLinejoin="round" strokeLinecap="round">
      <path d="M84 32 101 5" fill="none" strokeWidth="8" /><path d="M84 32 101 5" fill="none" stroke="#fff6e0" strokeWidth="3" /><path d="M34 32c0-16 44-16 44 0" fill="none" />
      <path d="M13 32h86l-3 54H16z" fill="#ffc83d" /><circle cx="40" cy="59" r="19" fill="#071d26" /><path d="M67 48h23M67 58h23" fill="none" strokeWidth="5" /><circle cx="79" cy="73" r="6" fill="#e4503a" />
    </g>
    <g fill="#fff6e0">{[[40, 59], [40, 49], [40, 69], [30, 59], [50, 59], [33, 52], [47, 52], [33, 66], [47, 66]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.600" />)}</g>
  </svg>
);

/** Your van, on the line that shows how far you are. */
export const VanFace = () => (
  <svg className="van-face" viewBox="0 0 64 40" aria-hidden="true">
    <g stroke="#071d26" strokeWidth="3.500" strokeLinejoin="round">
      <path d="M4 31V10q0-5 5-5h31q4 0 7 4l8 10q5 1 5 6v6z" fill="#ffc83d" /><path d="M36 11h4q2 0 4 3l4 6H36z" fill="#d5f2ff" /><path d="M10 11h18v8H10z" fill="#fff6e0" />
      <circle cx="17" cy="32" r="6" fill="#33505c" /><circle cx="48" cy="32" r="6" fill="#33505c" />
    </g>
  </svg>
);
