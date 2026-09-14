import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Radar, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { scanMarkets } from "@/lib/scanner.functions";
import type { ScanResult } from "@/lib/scanner.functions";

export const Route = createFileRoute("/_authenticated/scanner")({
  head: () => ({
    meta: [
      { title: "AI market scanner — Tick Trade" },
      {
        name: "description",
        content:
          "Scan every synthetic volatility market with AI and see which market and entry point looks strongest right now.",
      },
      { property: "og:title", content: "AI market scanner — Tick Trade" },
      {
        property: "og:description",
        content: "AI ranking of volatility markets and suggested entry points on Tick Trade.",
      },
    ],
  }),
  component: ScannerPage,
});

function ScannerPage() {
  const run = useServerFn(scanMarkets);
  const scan = useMutation<ScanResult>({
    mutationFn: () => run({ data: undefined }) as Promise<ScanResult>,
    onError: () => toast.error("The scan didn't finish. Try again."),
  });

  const result = scan.data;

  return (
    <div className="px-4 py-5">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Radar className="size-5" />
        </span>
        <div>
          <h1 className="text-xl font-bold">AI market scanner</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Reads the last 120 ticks of every volatility market and suggests where the strongest
            entry looks right now.
          </p>
        </div>
      </div>

      <Button
        className="mt-5 w-full"
        size="lg"
        onClick={() => scan.mutate()}
        disabled={scan.isPending}
      >
        {scan.isPending && <Loader2 className="size-4 animate-spin" />}
        {scan.isPending ? "Scanning all markets…" : "Scan all markets"}
      </Button>

      {result && (
        <div className="mt-6 space-y-6">
          <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted-foreground">
            {result.summary}
          </p>

          {result.picks.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Top entries
              </h2>
              {result.picks.map((pick, i) => (
                <div
                  key={`${pick.market}-${i}`}
                  className="rounded-lg border border-border bg-surface p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold">{pick.label}</p>
                    <span className="tabular rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">
                      {pick.confidence}% confidence
                    </span>
                  </div>
                  <p className="mt-1 text-sm">
                    <span className="text-muted-foreground">{pick.contract.replace("_", " / ")}</span>{" "}
                    <span className="font-semibold">{pick.prediction}</span>
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">{pick.reason}</p>
                </div>
              ))}
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Market readings
            </h2>
            <div className="overflow-hidden rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead className="bg-surface text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Market</th>
                    <th className="px-3 py-2 text-right font-medium">Move</th>
                    <th className="px-3 py-2 text-right font-medium">Trend</th>
                    <th className="px-3 py-2 text-right font-medium">Even</th>
                  </tr>
                </thead>
                <tbody>
                  {result.stats.map((s) => (
                    <tr key={s.id} className="border-t border-border">
                      <td className="px-3 py-2">{s.label}</td>
                      <td className="tabular px-3 py-2 text-right">{s.volatilityPct}</td>
                      <td
                        className={`tabular px-3 py-2 text-right ${
                          s.momentumPct >= 0 ? "text-rise" : "text-fall"
                        }`}
                      >
                        {s.momentumPct > 0 ? "+" : ""}
                        {s.momentumPct}
                      </td>
                      <td className="tabular px-3 py-2 text-right">{s.evenPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <Button asChild variant="outline" className="w-full">
            <Link to="/trade">
              <TrendingUp className="size-4" />
              Go to trading
            </Link>
          </Button>

          <p className="text-xs text-muted-foreground">
            These markets are randomly generated. Scanner readings are informational only and never
            a guarantee of a winning trade.
          </p>
        </div>
      )}
    </div>
  );
}
