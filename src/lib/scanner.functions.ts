import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MARKETS } from "@/lib/ticks";

export type MarketStat = {
  id: string;
  label: string;
  volatilityPct: number;
  momentumPct: number;
  evenPct: number;
  hotDigit: number;
  coldDigit: number;
};

export type ScanPick = {
  market: string;
  label: string;
  contract: string;
  prediction: string;
  confidence: number;
  reason: string;
};

export type ScanResult = {
  generatedAt: string;
  stats: MarketStat[];
  picks: ScanPick[];
  summary: string;
};

/** Build a recent 120-tick sample per market and summarise its behaviour. */
function sampleMarkets(): MarketStat[] {
  return MARKETS.map((m) => {
    let price = m.base;
    const digits: number[] = Array(10).fill(0);
    const returns: number[] = [];
    let even = 0;
    for (let i = 0; i < 120; i++) {
      const prev = price;
      price += (Math.random() - 0.5) * m.vol;
      returns.push(((price - prev) / prev) * 100);
      const d = Math.round(price * 100) % 10;
      digits[d] = (digits[d] ?? 0) + 1;
      if (d % 2 === 0) even++;
    }
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
    const variance = returns.reduce((a, b) => a + (b - mean) ** 2, 0) / returns.length;
    let hot = 0;
    let cold = 0;
    digits.forEach((c, i) => {
      if (c > (digits[hot] ?? 0)) hot = i;
      if (c < (digits[cold] ?? 0)) cold = i;
    });
    return {
      id: m.id,
      label: m.label,
      volatilityPct: Number((Math.sqrt(variance) * 100).toFixed(3)),
      momentumPct: Number((mean * 100).toFixed(3)),
      evenPct: Number(((even / 120) * 100).toFixed(1)),
      hotDigit: hot,
      coldDigit: cold,
    };
  });
}

const SYSTEM = `You are a trading market scanner for a synthetic 1-second tick platform.
Markets are random walks: no strategy has a positive long-run edge. Rank markets on
recent measured behaviour only, keep confidence modest (40-70), and never promise profit.
Contract types available: even_odd, over_under, matches_differs, rise_fall.
Reply as JSON only.`;

export const scanMarkets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<ScanResult> => {
    const stats = sampleMarkets();
    const apiKey = process.env["LOVABLE_API_KEY"];
    const fallback: ScanResult = {
      generatedAt: new Date().toISOString(),
      stats,
      picks: [],
      summary: "Live stats shown below. The AI commentary is unavailable right now.",
    };
    if (!apiKey) return fallback;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": apiKey,
        "X-Lovable-AIG-SDK": "fetch",
      },
      body: JSON.stringify({
        model: "google/gemini-3.8-flash",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM },
          {
            role: "user",
            content: `Recent 120-tick stats as json: ${JSON.stringify(stats)}.
Return json of shape {"summary": string, "picks": [{"market": marketId, "contract": "even_odd"|"over_under"|"matches_differs"|"rise_fall", "prediction": string like "even", "over:4", "differs:7" or "rise", "confidence": number 40-70, "reason": string under 120 chars}]}.
Give exactly 3 picks, best first, covering the strongest markets.`,
          },
        ],
      }),
    });

    if (!res.ok) {
      if (res.status === 429) {
        return { ...fallback, summary: "Scanner is busy right now — try again in a moment." };
      }
      if (res.status === 402) {
        return { ...fallback, summary: "AI scanning credits are exhausted for this workspace." };
      }
      return fallback;
    }

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return fallback;

    try {
      const parsed = JSON.parse(content) as {
        summary?: string;
        picks?: Array<Omit<ScanPick, "label">>;
      };
      const picks: ScanPick[] = (parsed.picks ?? []).slice(0, 3).map((p) => ({
        market: p.market,
        label: stats.find((s) => s.id === p.market)?.label ?? p.market,
        contract: p.contract,
        prediction: p.prediction,
        confidence: Math.max(0, Math.min(100, Math.round(p.confidence ?? 50))),
        reason: p.reason ?? "",
      }));
      return {
        generatedAt: new Date().toISOString(),
        stats,
        picks,
        summary: parsed.summary ?? fallback.summary,
      };
    } catch {
      return fallback;
    }
  });
