import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Bot, ChevronDown, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAccountMode } from "@/lib/account-mode";
import { MARKETS, useTickStream } from "@/lib/ticks";
import { placeTrade } from "@/lib/trading.functions";
import { walletQueryKey } from "@/lib/useWallet";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/bot")({
  head: () => ({
    meta: [
      { title: "Auto trading bot — Tick Trade" },
      {
        name: "description",
        content:
          "Run an automated tick trading bot with your own stake, strategy, take profit and stop loss limits.",
      },
      { property: "og:title", content: "Auto trading bot — Tick Trade" },
      {
        property: "og:description",
        content: "Set a strategy, limits and let the bot place tick contracts for you.",
      },
    ],
  }),
  component: BotPage,
});

type Strategy = "even" | "odd" | "over" | "under" | "differs" | "alternate" | "rise" | "fall";

const STRATEGIES: { id: Strategy; label: string }[] = [
  { id: "even", label: "Always Even" },
  { id: "odd", label: "Always Odd" },
  { id: "alternate", label: "Alternate Even/Odd" },
  { id: "over", label: "Over barrier" },
  { id: "under", label: "Under barrier" },
  { id: "differs", label: "Differs barrier" },
  { id: "rise", label: "Always Rise" },
  { id: "fall", label: "Always Fall" },
];

type LogRow = {
  id: number;
  label: string;
  digit: number;
  profit: number;
  won: boolean;
};

function contractFor(strategy: Strategy, barrier: number, index: number) {
  if (strategy === "even" || strategy === "odd") {
    return { contractType: "even_odd" as const, prediction: strategy, label: strategy };
  }
  if (strategy === "alternate") {
    const side = index % 2 === 0 ? "even" : "odd";
    return { contractType: "even_odd" as const, prediction: side, label: side };
  }
  if (strategy === "rise" || strategy === "fall") {
    return { contractType: "rise_fall" as const, prediction: strategy, label: strategy };
  }
  if (strategy === "differs") {
    return {
      contractType: "matches_differs" as const,
      prediction: `differs:${barrier}`,
      label: `differs ${barrier}`,
    };
  }
  return {
    contractType: "over_under" as const,
    prediction: `${strategy}:${barrier}`,
    label: `${strategy} ${barrier}`,
  };
}

function BotPage() {
  const [marketId, setMarketId] = useState<string>(MARKETS[0]!.id);
  const [strategy, setStrategy] = useState<Strategy>("even");
  const [barrier, setBarrier] = useState(5);
  const [stake, setStake] = useState(1);
  const [martingale, setMartingale] = useState(true);
  const [takeProfit, setTakeProfit] = useState(20);
  const [stopLoss, setStopLoss] = useState(20);
  const [maxTrades, setMaxTrades] = useState(20);

  const [running, setRunning] = useState(false);
  const [profit, setProfit] = useState(0);
  const [log, setLog] = useState<LogRow[]>([]);

  const runningRef = useRef(false);
  const { market, latest } = useTickStream(marketId);
  const latestRef = useRef(latest?.price ?? 0);
  latestRef.current = latest?.price ?? latestRef.current;

  const { mode } = useAccountMode();
  const queryClient = useQueryClient();
  const runTrade = useServerFn(placeTrade);

  useEffect(() => () => void (runningRef.current = false), []);

  const stop = (reason?: string) => {
    runningRef.current = false;
    setRunning(false);
    if (reason) toast.message(reason);
  };

  const start = async () => {
    if (!latestRef.current) {
      toast.error("Waiting for prices, try again in a second.");
      return;
    }
    runningRef.current = true;
    setRunning(true);
    setProfit(0);
    setLog([]);

    let currentStake = Math.max(1, stake);
    let net = 0;
    let placed = 0;

    while (runningRef.current && placed < maxTrades) {
      const { contractType, prediction, label } = contractFor(strategy, barrier, placed);
      try {
        const result = await runTrade({
          data: {
            accountMode: mode,
            market: market.label,
            contractType,
            prediction,
            stake: Math.round(currentStake * 100) / 100,
            entryPrice: Math.round(latestRef.current * 100) / 100,
          },
        });
        placed += 1;
        net = Math.round((net + result.profit) * 100) / 100;
        setProfit(net);
        setLog((prev) =>
          [{ id: placed, label, digit: result.digit, profit: result.profit, won: result.won }, ...prev].slice(0, 25),
        );
        currentStake = martingale && !result.won ? currentStake * 2 : Math.max(1, stake);
      } catch (err) {
        stop(err instanceof Error ? err.message : "The bot stopped.");
        break;
      }

      await queryClient.invalidateQueries({ queryKey: walletQueryKey });

      if (net >= takeProfit) {
        stop(`Take profit hit: +$${net.toFixed(2)}`);
        break;
      }
      if (net <= -stopLoss) {
        stop(`Stop loss hit: $${net.toFixed(2)}`);
        break;
      }
      await new Promise((r) => setTimeout(r, 1200));
    }

    await queryClient.invalidateQueries({ queryKey: ["trades"] });
    if (runningRef.current) stop(`Bot finished ${placed} trades.`);
  };

  const needsBarrier = strategy === "over" || strategy === "under" || strategy === "differs";

  return (
    <div className="mx-auto w-full max-w-2xl px-3 pb-6">
      <header className="mt-4 flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Bot className="size-5" />
        </span>
        <div>
          <h1 className="text-lg font-bold">Auto trading bot</h1>
          <p className="text-xs text-muted-foreground">
            Runs on your {mode === "real" ? "real" : "demo"} account until a limit is reached.
          </p>
        </div>
      </header>

      <section className="panel mt-3 space-y-3 p-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Market</span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="flex items-center gap-2 rounded-lg bg-surface px-3 py-1.5">
                <span className="text-sm font-semibold">{market.label}</span>
                <ChevronDown className="size-4 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {MARKETS.map((m) => (
                <DropdownMenuItem key={m.id} onClick={() => setMarketId(m.id)}>
                  {m.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Strategy</span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="flex items-center gap-2 rounded-lg bg-surface px-3 py-1.5">
                <span className="text-sm font-semibold">
                  {STRATEGIES.find((s) => s.id === strategy)?.label}
                </span>
                <ChevronDown className="size-4 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {STRATEGIES.map((s) => (
                <DropdownMenuItem key={s.id} onClick={() => setStrategy(s.id)}>
                  {s.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {needsBarrier && (
          <div>
            <p className="mb-1 text-sm text-muted-foreground">Barrier digit</p>
            <div className="grid grid-cols-10 gap-1">
              {Array.from({ length: 10 }, (_, d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setBarrier(d)}
                  className={cn(
                    "rounded-lg py-1.5 text-xs font-semibold",
                    barrier === d ? "bg-primary/15 text-primary ring-1 ring-primary" : "bg-surface text-muted-foreground",
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Stake ($)" value={stake} min={1} onChange={setStake} />
          <NumberField label="Max trades" value={maxTrades} min={1} onChange={setMaxTrades} />
          <NumberField label="Take profit ($)" value={takeProfit} min={1} onChange={setTakeProfit} />
          <NumberField label="Stop loss ($)" value={stopLoss} min={1} onChange={setStopLoss} />
        </div>

        <label className="flex items-center justify-between rounded-lg bg-surface px-3 py-2 text-sm">
          <span>Double stake after a loss (martingale)</span>
          <input
            type="checkbox"
            checked={martingale}
            onChange={(e) => setMartingale(e.target.checked)}
            className="size-4 accent-primary"
          />
        </label>

        {running ? (
          <Button variant="destructive" className="w-full" onClick={() => stop("Bot stopped.")}>
            <Square className="size-4" /> Stop bot
          </Button>
        ) : (
          <Button className="w-full" onClick={start}>
            <Play className="size-4" /> Start bot
          </Button>
        )}
      </section>

      <section className="panel mt-3 p-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Session profit</span>
          <span className={cn("tabular text-lg font-bold", profit >= 0 ? "text-rise" : "text-fall")}>
            {profit >= 0 ? "+" : "-"}${Math.abs(profit).toFixed(2)}
          </span>
        </div>

        <ul className="mt-3 space-y-1">
          {log.length === 0 && (
            <li className="py-6 text-center text-xs text-muted-foreground">
              No trades yet in this session.
            </li>
          )}
          {log.map((row) => (
            <li
              key={row.id}
              className="flex items-center justify-between rounded-lg bg-surface px-3 py-2 text-sm"
            >
              <span className="capitalize">{row.label}</span>
              <span className="text-xs text-muted-foreground">digit {row.digit}</span>
              <span className={cn("tabular font-semibold", row.won ? "text-rise" : "text-fall")}>
                {row.profit >= 0 ? "+" : "-"}${Math.abs(row.profit).toFixed(2)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-4 text-center text-xs text-muted-foreground">
        Automated trading can lose money quickly. Test on the demo account first.
      </p>
    </div>
  );
}

function NumberField({
  label,
  value,
  min,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-muted-foreground">{label}</span>
      <input
        type="number"
        min={min}
        value={value}
        onChange={(e) => onChange(Math.max(min, Number(e.target.value)))}
        className="tabular w-full rounded-lg bg-surface px-3 py-2 text-sm outline-none"
      />
    </label>
  );
}
