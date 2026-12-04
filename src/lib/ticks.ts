import { useEffect, useRef, useState } from "react";

export type Tick = { t: number; price: number };

export const MARKETS = [
  { id: "vol10_1s", label: "Vol 10 (1s)", base: 9500, vol: 4.5 },
  { id: "vol25_1s", label: "Vol 25 (1s)", base: 2400, vol: 2.6 },
  { id: "vol50_1s", label: "Vol 50 (1s)", base: 310, vol: 0.9 },
  { id: "vol75_1s", label: "Vol 75 (1s)", base: 1280, vol: 3.1 },
  { id: "vol100_1s", label: "Vol 100 (1s)", base: 780, vol: 2.2 },
  { id: "vol10", label: "Volatility 10", base: 6200, vol: 1.1 },
  { id: "vol15_1s", label: "Vol 15 (1s)", base: 4100, vol: 1.8 },
  { id: "vol25", label: "Volatility 25", base: 2750, vol: 1.6 },
  { id: "vol30_1s", label: "Vol 30 (1s)", base: 1950, vol: 2.4 },
  { id: "vol50", label: "Volatility 50", base: 245, vol: 0.6 },
  { id: "vol75", label: "Volatility 75", base: 4350, vol: 2.8 },
  { id: "vol90_1s", label: "Vol 90 (1s)", base: 1620, vol: 3.6 },
  { id: "vol100", label: "Volatility 100", base: 1580, vol: 3.4 },
  { id: "vol150_1s", label: "Vol 150 (1s)", base: 990, vol: 5.2 },
  { id: "vol200_1s", label: "Vol 200 (1s)", base: 1450, vol: 6.4 },
  { id: "vol250_1s", label: "Vol 250 (1s)", base: 870, vol: 7.5 },
  { id: "vol300_1s", label: "Vol 300 (1s)", base: 1120, vol: 8.8 },
] as const;

const DEFAULT_MARKET = MARKETS[0]!;

export function lastDigit(price: number) {
  return Math.round(price * 100) % 10;
}

// Retain two hours of one-second prices for minute-based chart candles.
const MAX_TICKS = 2 * 60 * 60;

/** Simulated live tick feed. One tick per second, random walk around the market base. */
export function useTickStream(marketId: string) {
  const market = MARKETS.find((m) => m.id === marketId) ?? DEFAULT_MARKET;
  const [ticks, setTicks] = useState<Tick[]>([]);
  const [digitCounts, setDigitCounts] = useState<number[]>(() => Array(10).fill(100));
  const priceRef = useRef(market.base);

  useEffect(() => {
    priceRef.current = market.base;
    const seed: Tick[] = [];
    const now = Date.now();
    for (let i = MAX_TICKS; i > 0; i--) {
      priceRef.current += (Math.random() - 0.5) * market.vol;
      seed.push({ t: now - i * 1000, price: priceRef.current });
    }
    setTicks(seed);
    setDigitCounts(Array.from({ length: 10 }, () => 80 + Math.floor(Math.random() * 40)));

    const id = setInterval(() => {
      priceRef.current += (Math.random() - 0.5) * market.vol;
      const tick = { t: Date.now(), price: priceRef.current };
      setTicks((prev) => [...prev.slice(-(MAX_TICKS - 1)), tick]);
      setDigitCounts((prev) => {
        const next = [...prev];
        const d = lastDigit(tick.price);
        next[d] = (next[d] ?? 0) + 1;
        return next;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [market.base, market.vol, market.id]);

  const latest = ticks[ticks.length - 1];
  const previous = ticks[ticks.length - 2];
  const total = digitCounts.reduce((a, b) => a + b, 0) || 1;

  return {
    market,
    ticks,
    latest,
    change: latest && previous ? ((latest.price - previous.price) / previous.price) * 100 : 0,
    digitPercents: digitCounts.map((c) => (c / total) * 100),
  };
}
