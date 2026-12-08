import { useId } from 'react';

export interface ChartPoint {
  /** Timestamp in ms. */
  t: number;
  y: number;
}

interface LineChartProps {
  points: ChartPoint[];
  formatY: (n: number) => string;
  /** Two short date labels for the start and end of the time axis. */
  xLabels: [string, string];
  /** A sentence describing the chart for assistive technology. */
  label: string;
}

const W = 640;
const H = 220;
const PAD = { top: 14, right: 16, bottom: 30, left: 64 };

/** A small dependency-free line chart. The data is also listed in full beside it, so this is a visual summary. */
export function LineChart({ points, formatY, xLabels, label }: LineChartProps) {
  const gradient = useId();
  if (points.length === 0) return null;

  const sorted = [...points].sort((a, b) => a.t - b.t);
  const ys = sorted.map((p) => p.y);
  let min = Math.min(...ys);
  let max = Math.max(...ys);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const t0 = sorted[0].t;
  const t1 = sorted[sorted.length - 1].t;
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (t: number) => PAD.left + (t1 === t0 ? innerW / 2 : ((t - t0) / (t1 - t0)) * innerW);
  const y = (v: number) => PAD.top + innerH - ((v - min) / (max - min)) * innerH;

  const line = sorted.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.t).toFixed(1)} ${y(p.y).toFixed(1)}`).join(' ');
  const area = `${line} L${x(t1).toFixed(1)} ${PAD.top + innerH} L${x(t0).toFixed(1)} ${PAD.top + innerH} Z`;
  const ticks = [min, (min + max) / 2, max];

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((v) => (
        <g key={v}>
          <line className="chart-grid" x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} />
          <text className="chart-text" x={PAD.left - 10} y={y(v) + 4} textAnchor="end">
            {formatY(v)}
          </text>
        </g>
      ))}
      {sorted.length > 1 && <path d={area} fill={`url(#${gradient})`} />}
      {sorted.length > 1 && <path className="chart-line" d={line} />}
      {sorted.length <= 40 &&
        sorted.map((p) => <circle key={p.t} className="chart-dot" cx={x(p.t)} cy={y(p.y)} r="3.5" />)}
      <text className="chart-text" x={PAD.left} y={H - 8} textAnchor="start">
        {xLabels[0]}
      </text>
      <text className="chart-text" x={W - PAD.right} y={H - 8} textAnchor="end">
        {xLabels[1]}
      </text>
    </svg>
  );
}
