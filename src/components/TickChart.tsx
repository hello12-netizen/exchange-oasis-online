import { useMemo } from "react";
import type { Tick } from "@/lib/ticks";

type Props = { ticks: Tick[]; up: boolean; height?: number };

export function TickChart({ ticks, up, height = 240 }: Props) {
  const { path, area, lastX, lastY, labels, min, max } = useMemo(() => {
    const w = 1000;
    const h = height;
    const prices = ticks.map((t) => t.price);
    const lo = Math.min(...prices);
    const hi = Math.max(...prices);
    const pad = (hi - lo) * 0.15 || 1;
    const min = lo - pad;
    const max = hi + pad;
    const x = (i: number) => (i / Math.max(ticks.length - 1, 1)) * (w - 90);
    const y = (p: number) => h - 24 - ((p - min) / (max - min)) * (h - 48);

    const d = ticks.map((t, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(t.price).toFixed(1)}`).join(" ");
    const lastIndex = ticks.length - 1;

    return {
      path: d,
      area: ticks.length ? `${d} L${x(lastIndex).toFixed(1)},${h} L0,${h} Z` : "",
      lastX: ticks.length ? x(lastIndex) : 0,
      lastY: ticks.length ? y(ticks[lastIndex]!.price) : 0,
      labels: [0, 0.25, 0.5, 0.75, 1].map((f) => ({
        value: max - f * (max - min),
        y: 24 + f * (h - 48),
      })),
      min,
      max,
    };
  }, [ticks, height]);

  if (!ticks.length) {
    return <div className="h-[240px] w-full animate-pulse rounded-xl bg-surface" />;
  }

  const stroke = up ? "var(--color-rise)" : "var(--color-fall)";
  const last = ticks[ticks.length - 1]!;

  return (
    <svg
      viewBox={`0 0 1000 ${height}`}
      className="h-[240px] w-full grid-glow rounded-xl"
      preserveAspectRatio="none"
      role="img"
      aria-label={`Live price chart, currently ${last.price.toFixed(2)}`}
    >
      <defs>
        <linearGradient id="tickfill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>

      {labels.map((l) => (
        <text
          key={l.value}
          x="998"
          y={l.y}
          textAnchor="end"
          className="fill-muted-foreground"
          style={{ fontSize: 16, fontVariantNumeric: "tabular-nums" }}
        >
          {l.value.toFixed(2)}
        </text>
      ))}

      <path d={area} fill="url(#tickfill)" />
      <path d={path} fill="none" stroke={stroke} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />

      <line
        x1="0"
        x2="1000"
        y1={lastY}
        y2={lastY}
        stroke={stroke}
        strokeDasharray="6 8"
        strokeWidth="1"
        opacity="0.5"
      />
      <circle cx={lastX} cy={lastY} r="5" fill={stroke} />
      <g transform={`translate(${Math.min(lastX + 10, 830)}, ${lastY - 14})`}>
        <rect width="160" height="28" rx="6" fill={stroke} />
        <text x="80" y="19" textAnchor="middle" style={{ fontSize: 16, fontWeight: 600 }} fill="black">
          {last.price.toFixed(2)}
        </text>
      </g>
      <title>{`Range ${min.toFixed(2)} – ${max.toFixed(2)}`}</title>
    </svg>
  );
}
