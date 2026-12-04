import { useMemo } from "react";
import type { Tick } from "@/lib/ticks";
import { atr, bollinger, ema, macd, rsi, sma, stochastic, type IndicatorId } from "@/lib/indicators";

export type ChartType = "area" | "line" | "candle" | "hollow" | "bar";

export const CHART_TYPES: { id: ChartType; label: string }[] = [
  { id: "area", label: "Area" },
  { id: "line", label: "Line" },
  { id: "candle", label: "Candles" },
  { id: "hollow", label: "Hollow candles" },
  { id: "bar", label: "Bars (OHLC)" },
];

export const CANDLE_INTERVALS = [
  { id: "1m", label: "1 min", intervalMs: 60_000, description: "1-minute" },
  { id: "5m", label: "5 min", intervalMs: 300_000, description: "5-minute" },
  { id: "15m", label: "15 min", intervalMs: 900_000, description: "15-minute" },
] as const;

export type CandleInterval = (typeof CANDLE_INTERVALS)[number]["id"];

type Props = {
  ticks: Tick[];
  up: boolean;
  height?: number;
  type?: ChartType;
  candleInterval?: CandleInterval;
  indicators?: IndicatorId[];
};

type Candle = { t: number; o: number; h: number; l: number; c: number };

function toCandles(ticks: Tick[], interval: CandleInterval): Candle[] {
  const out: Candle[] = [];
  const intervalMs = CANDLE_INTERVALS.find((item) => item.id === interval)?.intervalMs ?? 60_000;

  for (const tick of ticks) {
    const bucket = Math.floor(tick.t / intervalMs) * intervalMs;
    const current = out[out.length - 1];

    if (!current || current.t !== bucket) {
      out.push({ t: bucket, o: tick.price, h: tick.price, l: tick.price, c: tick.price });
      continue;
    }

    current.h = Math.max(current.h, tick.price);
    current.l = Math.min(current.l, tick.price);
    current.c = tick.price;
  }

  return out;
}

const EMPTY: IndicatorId[] = [];

export function TickChart({
  ticks,
  up,
  height = 240,
  type = "area",
  candleInterval = "1m",
  indicators = EMPTY,
}: Props) {
  const candleMode = type === "candle" || type === "hollow" || type === "bar";
  const candleIntervalName =
    CANDLE_INTERVALS.find((item) => item.id === candleInterval)?.description ?? "1-minute";

  const model = useMemo(() => {
    const w = 1000;
    const h = height;
    const candles = candleMode ? toCandles(ticks, candleInterval) : [];

    const prices = candleMode
      ? candles.flatMap((c) => [c.h, c.l])
      : ticks.map((t) => t.price);
    const lo = prices.length ? Math.min(...prices) : 0;
    const hi = prices.length ? Math.max(...prices) : 1;
    const pad = (hi - lo) * 0.15 || 1;
    const min = lo - pad;
    const max = hi + pad;

    const plotW = w - 90;
    const y = (p: number) => h - 24 - ((p - min) / (max - min)) * (h - 48);
    const x = (i: number, n: number) => (i / Math.max(n - 1, 1)) * plotW;

    const d = ticks
      .map((t, i) => `${i === 0 ? "M" : "L"}${x(i, ticks.length).toFixed(1)},${y(t.price).toFixed(1)}`)
      .join(" ");
    const lastIndex = ticks.length - 1;

    const slot = plotW / Math.max(candles.length, 1);
    const bodyW = Math.max(Math.min(slot * 0.62, 26), 3);

    const series = ticks.map((t) => t.price);
    const toPath = (vals: (number | null)[]) => {
      let out = "";
      let started = false;
      vals.forEach((v, i) => {
        if (v == null) return;
        out += `${started ? "L" : "M"}${x(i, vals.length).toFixed(1)},${y(v).toFixed(1)} `;
        started = true;
      });
      return out.trim();
    };

    const overlays: { key: string; d: string; color: string; dash?: string }[] = [];
    if (indicators.includes("sma")) {
      overlays.push({ key: "sma", d: toPath(sma(series, 20)), color: "var(--color-primary)" });
    }
    if (indicators.includes("ema")) {
      overlays.push({
        key: "ema",
        d: toPath(ema(series, 10)),
        color: "var(--color-muted-foreground)",
      });
    }
    if (indicators.includes("bollinger")) {
      const bb = bollinger(series, 20, 2);
      overlays.push(
        { key: "bb-u", d: toPath(bb.upper), color: "var(--color-primary)", dash: "4 6" },
        { key: "bb-m", d: toPath(bb.mid), color: "var(--color-primary)", dash: "2 6" },
        { key: "bb-l", d: toPath(bb.lower), color: "var(--color-primary)", dash: "4 6" },
      );
    }

    return {
      candles,
      slot,
      bodyW,
      y,
      overlays,
      path: d,
      area: ticks.length ? `${d} L${x(lastIndex, ticks.length).toFixed(1)},${h} L0,${h} Z` : "",
      lastX: ticks.length ? x(lastIndex, ticks.length) : 0,
      lastY: ticks.length ? y(ticks[lastIndex]!.price) : 0,
      labels: [0, 0.25, 0.5, 0.75, 1].map((f) => ({
        value: max - f * (max - min),
        y: 24 + f * (h - 48),
      })),
      min,
      max,
    };
  }, [ticks, height, candleMode, candleInterval, indicators]);

  if (!ticks.length) {
    return <div className="h-[240px] w-full animate-pulse rounded-xl bg-surface" />;
  }

  const stroke = up ? "var(--color-rise)" : "var(--color-fall)";
  const last = ticks[ticks.length - 1]!;
  const { candles, slot, bodyW, y, labels, min, max, path, area, lastX, lastY, overlays } = model;

  return (
    <svg
      viewBox={`0 0 1000 ${height}`}
      className="h-[240px] w-full grid-glow rounded-xl"
      preserveAspectRatio="none"
      role="img"
      aria-label={`Live ${candleMode ? `${candleIntervalName} candle` : "price"} chart, currently ${last.price.toFixed(2)}`}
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

      {type === "area" && <path d={area} fill="url(#tickfill)" />}

      {(type === "area" || type === "line") && (
        <path d={path} fill="none" stroke={stroke} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      )}

      {candleMode &&
        candles.map((c, i) => {
          const cx = i * slot + slot / 2;
          const rising = c.c >= c.o;
          const color = rising ? "var(--color-rise)" : "var(--color-fall)";
          const top = y(Math.max(c.o, c.c));
          const bottom = y(Math.min(c.o, c.c));
          const bodyH = Math.max(bottom - top, 1);

          if (type === "bar") {
            return (
              <g key={i} stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke">
                <line x1={cx} x2={cx} y1={y(c.h)} y2={y(c.l)} />
                <line x1={cx - bodyW / 2} x2={cx} y1={y(c.o)} y2={y(c.o)} />
                <line x1={cx} x2={cx + bodyW / 2} y1={y(c.c)} y2={y(c.c)} />
              </g>
            );
          }

          const hollow = type === "hollow" && rising;
          return (
            <g key={i}>
              <line
                x1={cx}
                x2={cx}
                y1={y(c.h)}
                y2={y(c.l)}
                stroke={color}
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
              <rect
                x={cx - bodyW / 2}
                y={top}
                width={bodyW}
                height={bodyH}
                fill={hollow ? "transparent" : color}
                stroke={color}
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            </g>
          );
        })}

      {overlays.map((o) => (
        <path
          key={o.key}
          d={o.d}
          fill="none"
          stroke={o.color}
          strokeWidth="1.5"
          strokeDasharray={o.dash}
          opacity="0.9"
          vectorEffect="non-scaling-stroke"
        />
      ))}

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
      {!candleMode && <circle cx={lastX} cy={lastY} r="5" fill={stroke} />}
      <g transform={`translate(${Math.min(candleMode ? 830 : lastX + 10, 830)}, ${lastY - 14})`}>
        <rect width="160" height="28" rx="6" fill={stroke} />
        <text x="80" y="19" textAnchor="middle" style={{ fontSize: 16, fontWeight: 600 }} fill="black">
          {last.price.toFixed(2)}
        </text>
      </g>
      <title>{`${candleMode ? `${candleIntervalName} candles · ` : ""}Range ${min.toFixed(2)} – ${max.toFixed(2)}`}</title>
    </svg>
  );
}

/** Sub-pane for oscillator style indicators (RSI, MACD, Stochastic, ATR). */
export function IndicatorPane({
  ticks,
  indicator,
  height = 90,
}: {
  ticks: Tick[];
  indicator: IndicatorId;
  height?: number;
}) {
  const model = useMemo(() => {
    const series = ticks.map((t) => t.price);
    const w = 1000;
    const plotW = w - 90;
    const x = (i: number, n: number) => (i / Math.max(n - 1, 1)) * plotW;

    let lines: { key: string; vals: (number | null)[]; color: string }[] = [];
    let bars: (number | null)[] | null = null;
    let lo = 0;
    let hi = 100;
    let guides: number[] = [];
    let label = "";

    if (indicator === "rsi") {
      lines = [{ key: "rsi", vals: rsi(series, 14), color: "var(--color-primary)" }];
      guides = [30, 70];
      label = "RSI 14";
    } else if (indicator === "stochastic") {
      const s = stochastic(series, 14, 3);
      lines = [
        { key: "k", vals: s.k, color: "var(--color-primary)" },
        { key: "d", vals: s.d, color: "var(--color-muted-foreground)" },
      ];
      guides = [20, 80];
      label = "Stochastic 14";
    } else if (indicator === "macd") {
      const m = macd(series);
      lines = [
        { key: "macd", vals: m.line, color: "var(--color-primary)" },
        { key: "signal", vals: m.signal, color: "var(--color-muted-foreground)" },
      ];
      bars = m.hist;
      const all = [...m.line, ...m.signal, ...m.hist].filter((v): v is number => v != null);
      const span = Math.max(...all.map((v) => Math.abs(v)), 0.01);
      lo = -span;
      hi = span;
      guides = [0];
      label = "MACD 12/26/9";
    } else {
      const vals = atr(series, 14);
      lines = [{ key: "atr", vals, color: "var(--color-primary)" }];
      const defined = vals.filter((v): v is number => v != null);
      lo = 0;
      hi = Math.max(...defined, 0.01) * 1.2;
      label = "ATR 14";
    }

    const y = (v: number) => height - 8 - ((v - lo) / (hi - lo || 1)) * (height - 20);
    const toPath = (vals: (number | null)[]) => {
      let out = "";
      let started = false;
      vals.forEach((v, i) => {
        if (v == null) return;
        out += `${started ? "L" : "M"}${x(i, vals.length).toFixed(1)},${y(v).toFixed(1)} `;
        started = true;
      });
      return out.trim();
    };

    return {
      label,
      paths: lines.map((l) => ({ key: l.key, color: l.color, d: toPath(l.vals) })),
      guides: guides.map((g) => ({ value: g, y: y(g) })),
      bars:
        bars?.map((v, i) => ({
          x: x(i, bars!.length),
          v,
          y0: y(0),
          y1: v == null ? y(0) : y(v),
        })) ?? [],
      barW: Math.max(plotW / Math.max(series.length, 1) - 1, 1),
      last: lines[0]?.vals[lines[0].vals.length - 1] ?? null,
    };
  }, [ticks, indicator, height]);

  return (
    <svg
      viewBox={`0 0 1000 ${height}`}
      className="w-full rounded-xl bg-surface"
      style={{ height }}
      preserveAspectRatio="none"
      role="img"
      aria-label={model.label}
    >
      {model.guides.map((g) => (
        <line
          key={g.value}
          x1="0"
          x2="910"
          y1={g.y}
          y2={g.y}
          stroke="currentColor"
          className="text-muted-foreground"
          strokeDasharray="4 8"
          strokeWidth="1"
          opacity="0.4"
        />
      ))}
      {model.bars.map((b, i) =>
        b.v == null ? null : (
          <rect
            key={i}
            x={b.x}
            y={Math.min(b.y0, b.y1)}
            width={model.barW}
            height={Math.max(Math.abs(b.y1 - b.y0), 1)}
            fill={b.v >= 0 ? "var(--color-rise)" : "var(--color-fall)"}
            opacity="0.55"
          />
        ),
      )}
      {model.paths.map((p) => (
        <path
          key={p.key}
          d={p.d}
          fill="none"
          stroke={p.color}
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <text
        x="998"
        y="18"
        textAnchor="end"
        className="fill-muted-foreground"
        style={{ fontSize: 15, fontVariantNumeric: "tabular-nums" }}
      >
        {model.label}
        {model.last != null ? ` ${model.last.toFixed(2)}` : ""}
      </text>
    </svg>
  );
}
