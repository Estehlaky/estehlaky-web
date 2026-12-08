import { useMemo, type CSSProperties } from 'react';

const CX = 200;
const CY = 200;
const R = 150;
const SWEEP = 240; // degrees of scale, centred on "up"
const STEPS = 40;

/**
 * The brand's one expressive element: a meter dial. It is decorative, so it is hidden
 * from assistive tech. The needle sweeps once on load (skipped when motion is reduced).
 */
export function Gauge({ reading = 0.64 }: { reading?: number }) {
  const ticks = useMemo(
    () =>
      Array.from({ length: STEPS + 1 }, (_, i) => {
        const angle = ((-SWEEP / 2 + (i * SWEEP) / STEPS) * Math.PI) / 180;
        const major = i % 5 === 0;
        const inner = R - (major ? 26 : 13);
        return {
          i,
          major,
          hot: i >= 32,
          x1: CX + inner * Math.sin(angle),
          y1: CY - inner * Math.cos(angle),
          x2: CX + R * Math.sin(angle),
          y2: CY - R * Math.cos(angle),
        };
      }),
    [],
  );
  const needleAngle = -SWEEP / 2 + reading * SWEEP;

  return (
    <svg className="gauge" viewBox="0 0 400 300" aria-hidden="true" focusable="false">
      <path d="M49.3 287A174 174 0 1 1 350.7 287" className="gauge-ring" />
      {ticks.map((t) => (
        <line
          key={t.i}
          x1={t.x1}
          y1={t.y1}
          x2={t.x2}
          y2={t.y2}
          className={t.hot ? 'gauge-tick gauge-tick-hot' : t.major ? 'gauge-tick gauge-tick-major' : 'gauge-tick'}
        />
      ))}
      <g className="gauge-needle" style={{ '--needle': `${needleAngle}deg` } as CSSProperties}>
        <line x1={CX} y1={CY + 14} x2={CX} y2={CY - (R - 38)} />
      </g>
      <circle cx={CX} cy={CY} r="11" className="gauge-hub" />
      <circle cx={CX} cy={CY} r="4" className="gauge-hub-core" />
    </svg>
  );
}
