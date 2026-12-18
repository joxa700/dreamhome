import { DOT, LETTER_PATHS, LOGO_VIEWBOX, ROOF_PATHS, ROOF_STROKE } from './logoData';

export const GOLD = '#b8975a';

/**
 * The DREAMHOME logo (roof + wordmark + gold dot) as inline SVG. The roof and
 * the letters take `currentColor`, so the tone is set by a text colour class
 * (dark ink on light grounds, ivory on dark / video grounds).
 */
export default function LogoSvg({ className = '', ...props }) {
  return (
    <svg viewBox={LOGO_VIEWBOX} aria-hidden="true" focusable="false" className={className} {...props}>
      <g fill="none" stroke="currentColor" strokeWidth={ROOF_STROKE} strokeLinejoin="miter" strokeMiterlimit="10">
        {ROOF_PATHS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g fill="currentColor">
        {LETTER_PATHS.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <circle cx={DOT.cx} cy={DOT.cy} r={DOT.r} fill={GOLD} />
    </svg>
  );
}
