export type IndicatorId = "sma" | "ema" | "bollinger" | "rsi" | "macd" | "stochastic" | "atr";

export const INDICATORS: { id: IndicatorId; label: string; pane: "overlay" | "sub" }[] = [
  { id: "sma", label: "SMA 20", pane: "overlay" },
  { id: "ema", label: "EMA 10", pane: "overlay" },
  { id: "bollinger", label: "Bollinger", pane: "overlay" },
  { id: "rsi", label: "RSI 14", pane: "sub" },
  { id: "macd", label: "MACD", pane: "sub" },
  { id: "stochastic", label: "Stochastic", pane: "sub" },
  { id: "atr", label: "ATR 14", pane: "sub" },
];

/** Simple moving average. Values before the period are null. */
export function sma(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i]!;
    if (i >= period) sum -= values[i - period]!;
    out.push(i >= period - 1 ? sum / period : null);
  }
  return out;
}

/** Exponential moving average. */
export function ema(values: number[], period: number): (number | null)[] {
  const k = 2 / (period + 1);
  const out: (number | null)[] = [];
  let prev: number | null = null;
  for (let i = 0; i < values.length; i++) {
    const v = values[i]!;
    prev = prev === null ? v : v * k + prev * (1 - k);
    out.push(i >= period - 1 ? prev : null);
  }
  return out;
}

export function stdDev(values: number[], period: number): (number | null)[] {
  const means = sma(values, period);
  return means.map((m, i) => {
    if (m === null) return null;
    let acc = 0;
    for (let j = i - period + 1; j <= i; j++) acc += (values[j]! - m) ** 2;
    return Math.sqrt(acc / period);
  });
}

export function bollinger(values: number[], period = 20, mult = 2) {
  const mid = sma(values, period);
  const sd = stdDev(values, period);
  return {
    mid,
    upper: mid.map((m, i) => (m === null || sd[i] == null ? null : m + mult * sd[i]!)),
    lower: mid.map((m, i) => (m === null || sd[i] == null ? null : m - mult * sd[i]!)),
  };
}

/** Relative strength index, 0-100. */
export function rsi(values: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = [null];
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < values.length; i++) {
    const diff = values[i]! - values[i - 1]!;
    const up = Math.max(diff, 0);
    const down = Math.max(-diff, 0);
    if (i <= period) {
      gain += up / period;
      loss += down / period;
      out.push(i === period ? 100 - 100 / (1 + (loss === 0 ? 100 : gain / loss)) : null);
    } else {
      gain = (gain * (period - 1) + up) / period;
      loss = (loss * (period - 1) + down) / period;
      out.push(100 - 100 / (1 + (loss === 0 ? 100 : gain / loss)));
    }
  }
  return out;
}

export function macd(values: number[], fast = 12, slow = 26, signalPeriod = 9) {
  const f = ema(values, fast);
  const s = ema(values, slow);
  const line = values.map((_, i) => (f[i] == null || s[i] == null ? null : f[i]! - s[i]!));
  const defined = line.map((v) => v ?? 0);
  const sig = ema(defined, signalPeriod).map((v, i) => (line[i] == null ? null : v));
  const hist = line.map((v, i) => (v == null || sig[i] == null ? null : v - sig[i]!));
  return { line, signal: sig, hist };
}

/** Stochastic oscillator %K / %D over a price series. */
export function stochastic(values: number[], period = 14, smoothD = 3) {
  const k: (number | null)[] = values.map((_, i) => {
    if (i < period - 1) return null;
    const win = values.slice(i - period + 1, i + 1);
    const lo = Math.min(...win);
    const hi = Math.max(...win);
    return hi === lo ? 50 : ((values[i]! - lo) / (hi - lo)) * 100;
  });
  const d = sma(k.map((v) => v ?? 0), smoothD).map((v, i) => (k[i] == null ? null : v));
  return { k, d };
}

/** Average true range approximation on a tick (close-only) series. */
export function atr(values: number[], period = 14): (number | null)[] {
  const tr = values.map((v, i) => (i === 0 ? 0 : Math.abs(v - values[i - 1]!)));
  return sma(tr, period).map((v, i) => (i < period ? null : v));
}
