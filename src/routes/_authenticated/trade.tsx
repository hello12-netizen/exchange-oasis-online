import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { ChevronDown, Loader2, Minus, Plus } from "lucide-react";
import { DigitStats } from "@/components/DigitStats";
import {
  CANDLE_INTERVALS,
  CHART_TYPES,
  IndicatorPane,
  TickChart,
  type CandleInterval,
  type ChartType,
} from "@/components/TickChart";
import { INDICATORS, type IndicatorId } from "@/lib/indicators";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAccountMode } from "@/lib/account-mode";
import { lastDigit, MARKETS, useTickStream } from "@/lib/ticks";
import { placeTrade } from "@/lib/trading.functions";
import { formatMoney, useWallet, walletQueryKey } from "@/lib/useWallet";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/trade")({
  head: () => ({
    meta: [
      { title: "Trade ticks — Tick Trade" },
      {
        name: "description",
        content:
          "Trade Even/Odd, Over/Under and Matches/Differs contracts on live synthetic tick markets with instant settlement.",
      },
      { property: "og:title", content: "Trade ticks on Tick Trade" },
      { property: "og:description", content: "Live tick markets with one-second contracts." },
    ],
  }),
  component: TradePage,
});

type ContractType = "matches_differs" | "even_odd" | "over_under" | "rise_fall";

const TABS: { id: ContractType; label: string }[] = [
  { id: "matches_differs", label: "Matches" },
  { id: "even_odd", label: "Even/Odd" },
  { id: "over_under", label: "Over/Under" },
  { id: "rise_fall", label: "Rise/Fall" },
];

const QUICK_STAKES = [1, 5, 10, 25, 50, 100];
const EDGE = 0.976;

function payoutFor(contract: ContractType, side: "a" | "b", barrier: number) {
  const chance =
    contract === "rise_fall" || contract === "even_odd"
      ? 0.5
      : contract === "over_under"
        ? side === "a"
          ? (9 - barrier) / 10
          : barrier / 10
        : side === "a"
          ? 0.1
          : 0.9;
  return chance > 0 ? EDGE / chance : 0;
}

function TradePage() {
  const [marketId, setMarketId] = useState<string>(MARKETS[0]!.id);
  const [contract, setContract] = useState<ContractType>("even_odd");
  const [barrier, setBarrier] = useState(5);
  const [stake, setStake] = useState(10);
  const [pending, setPending] = useState<"a" | "b" | null>(null);
  const [chartType, setChartType] = useState<ChartType>("area");
  const [candleInterval, setCandleInterval] = useState<CandleInterval>("1m");
  const [activeIndicators, setActiveIndicators] = useState<IndicatorId[]>([]);

  const toggleIndicator = (id: IndicatorId) =>
    setActiveIndicators((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );

  const { market, ticks, latest, change, digitPercents } = useTickStream(marketId);
  const { mode } = useAccountMode();
  const queryClient = useQueryClient();
  const runTrade = useServerFn(placeTrade);
  const { data: wallet } = useWallet();
  const balance = Number((mode === "real" ? wallet?.real_balance : wallet?.demo_balance) ?? 0);

  const currentDigit = latest ? lastDigit(latest.price) : 0;
  const up = change >= 0;

  const sides =
    contract === "rise_fall"
      ? { a: { label: "Rise", prediction: "rise" }, b: { label: "Fall", prediction: "fall" } }
      : contract === "even_odd"
        ? { a: { label: "Even", prediction: "even" }, b: { label: "Odd", prediction: "odd" } }
        : contract === "over_under"
          ? {
              a: { label: `Over ${barrier}`, prediction: `over:${barrier}` },
              b: { label: `Under ${barrier}`, prediction: `under:${barrier}` },
            }
          : {
              a: { label: `Matches ${barrier}`, prediction: `matches:${barrier}` },
              b: { label: `Differs ${barrier}`, prediction: `differs:${barrier}` },
            };

  const submit = async (side: "a" | "b") => {
    if (!latest) return;
    if (stake > balance) {
      toast.error(
        mode === "real"
          ? `Your real balance is $${formatMoney(balance)}. Lower the stake or deposit first.`
          : `Your demo balance is $${formatMoney(balance)}. Lower the stake to keep trading.`,
      );
      return;
    }
    setPending(side);
    try {
      const result = await runTrade({
        data: {
          accountMode: mode,
          market: market.label,
          contractType: contract,
          prediction: sides[side].prediction,
          stake,
          entryPrice: Math.round(latest.price * 100) / 100,
        },
      });
      await queryClient.invalidateQueries({ queryKey: walletQueryKey });
      await queryClient.invalidateQueries({ queryKey: ["trades"] });
      if (result.won) {
        toast.success(`Won $${result.profit.toFixed(2)} — last digit was ${result.digit}`);
      } else {
        toast.error(`Lost $${result.stake.toFixed(2)} — last digit was ${result.digit}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The trade could not be placed.");
    } finally {
      setPending(null);
    }
  };

  const needsBarrier = contract !== "even_odd";

  return (
    <div className="mx-auto w-full max-w-2xl px-3 pb-6">
      <div className="mt-3 grid grid-cols-4 gap-1 rounded-xl bg-surface p-1">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setContract(tab.id)}
            className={cn(
              "rounded-lg py-2 text-xs font-medium transition-colors sm:text-sm",
              contract === tab.id
                ? "bg-surface-2 text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section className="panel mt-3 p-3">
        <div className="mb-2 flex items-center justify-between">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="flex items-center gap-2 rounded-lg bg-surface px-3 py-1.5">
                <span className="text-sm font-semibold">{market.label}</span>
                <ChevronDown className="size-4 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="max-h-72 overflow-y-auto">
              {MARKETS.map((m) => (
                <DropdownMenuItem key={m.id} onClick={() => setMarketId(m.id)}>
                  {m.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="text-right">
            <p className="tabular text-sm font-semibold">{latest?.price.toFixed(2) ?? "—"}</p>
            <p className={cn("tabular text-xs", up ? "text-rise" : "text-fall")}>
              {up ? "+" : ""}
              {change.toFixed(2)}%
            </p>
          </div>
        </div>

        {(chartType === "candle" || chartType === "hollow" || chartType === "bar") && (
          <div className="mb-2 flex gap-1" role="group" aria-label="Candle time interval">
            {CANDLE_INTERVALS.map((interval) => (
              <Button
                key={interval.id}
                type="button"
                size="sm"
                variant="ghost"
                aria-pressed={candleInterval === interval.id}
                title={`${interval.description} candle interval`}
                onClick={() => setCandleInterval(interval.id)}
                className={cn(
                  "h-7 px-2.5 text-xs",
                  candleInterval === interval.id
                    ? "bg-primary/15 text-primary ring-1 ring-primary"
                    : "bg-surface text-muted-foreground",
                )}
              >
                {interval.label}
              </Button>
            ))}
          </div>
        )}

        <div className="mb-2 flex gap-1 overflow-x-auto">
          {CHART_TYPES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setChartType(c.id)}
              className={cn(
                "shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                chartType === c.id
                  ? "bg-primary/15 text-primary ring-1 ring-primary"
                  : "bg-surface text-muted-foreground hover:text-foreground",
              )}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="mb-2 flex gap-1 overflow-x-auto">
          {INDICATORS.map((ind) => (
            <button
              key={ind.id}
              type="button"
              onClick={() => toggleIndicator(ind.id)}
              aria-pressed={activeIndicators.includes(ind.id)}
              className={cn(
                "shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                activeIndicators.includes(ind.id)
                  ? "bg-rise/15 text-rise ring-1 ring-rise"
                  : "bg-surface text-muted-foreground hover:text-foreground",
              )}
            >
              {ind.label}
            </button>
          ))}
        </div>

        <TickChart
          ticks={ticks}
          up={up}
          type={chartType}
          candleInterval={candleInterval}
          indicators={activeIndicators}
        />

        {INDICATORS.filter((i) => i.pane === "sub" && activeIndicators.includes(i.id)).map((i) => (
          <div key={i.id} className="mt-2">
            <IndicatorPane ticks={ticks} indicator={i.id} />
          </div>
        ))}

        <div className="mt-3">
          <DigitStats
            percents={digitPercents}
            currentDigit={currentDigit}
            selectable={needsBarrier}
            selected={needsBarrier ? barrier : null}
            onSelect={setBarrier}
          />
          {needsBarrier && (
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Tap a digit to set your barrier
            </p>
          )}
        </div>
      </section>

      <section className="panel mt-3 p-3">
        <p className="text-center text-[11px] font-semibold tracking-widest text-primary">STAKE</p>
        <div className="mt-1 flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            aria-label="Lower stake"
            onClick={() => setStake((s) => Math.max(1, Math.round((s - 1) * 100) / 100))}
          >
            <Minus className="size-4" />
          </Button>
          <input
            type="number"
            min={1}
            step={1}
            value={stake}
            onChange={(e) => setStake(Math.max(1, Number(e.target.value)))}
            className="tabular w-full bg-transparent text-center text-2xl font-bold outline-none"
            aria-label="Stake amount"
          />
          <Button
            variant="outline"
            size="icon"
            aria-label="Raise stake"
            onClick={() => setStake((s) => Math.round((s + 1) * 100) / 100)}
          >
            <Plus className="size-4" />
          </Button>
        </div>

        <div className="mt-3 grid grid-cols-6 gap-1.5">
          {QUICK_STAKES.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setStake(q)}
              className={cn(
                "rounded-lg py-1.5 text-xs font-medium transition-colors",
                stake === q ? "bg-primary/15 text-primary ring-1 ring-primary" : "bg-surface text-muted-foreground",
              )}
            >
              ${q}
            </button>
          ))}
        </div>
      </section>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <TradeButton
          tone="rise"
          label={sides.a.label}
          payout={stake * payoutFor(contract, "a", barrier)}
          multiplier={payoutFor(contract, "a", barrier)}
          loading={pending === "a"}
          disabled={pending !== null}
          onClick={() => submit("a")}
        />
        <TradeButton
          tone="fall"
          label={sides.b.label}
          payout={stake * payoutFor(contract, "b", barrier)}
          multiplier={payoutFor(contract, "b", barrier)}
          loading={pending === "b"}
          disabled={pending !== null}
          onClick={() => submit("b")}
        />
      </div>

      <p className="mt-4 text-center text-xs text-muted-foreground">
        Trading on the {mode === "real" ? "real" : "demo"} account. Contracts settle on the next tick.
      </p>
    </div>
  );
}

function TradeButton({
  tone,
  label,
  payout,
  multiplier,
  loading,
  disabled,
  onClick,
}: {
  tone: "rise" | "fall";
  label: string;
  payout: number;
  multiplier: number;
  loading: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex items-center justify-between rounded-xl px-4 py-4 text-left transition-opacity disabled:opacity-60",
        tone === "rise" ? "bg-rise text-rise-foreground" : "bg-fall text-fall-foreground",
      )}
    >
      <span>
        <span className="block text-lg font-bold">{label}</span>
        <span className="block text-xs opacity-80">
          {((multiplier - 1) * 100).toFixed(1)}% payout
        </span>
      </span>
      {loading ? (
        <Loader2 className="size-5 animate-spin" />
      ) : (
        <span className="tabular text-sm font-bold">${payout.toFixed(2)}</span>
      )}
    </button>
  );
}
