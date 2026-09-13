import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  Bitcoin,
  CreditCard,
  Gauge,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DigitStats } from "@/components/DigitStats";
import { TickChart } from "@/components/TickChart";
import { lastDigit, MARKETS, useTickStream } from "@/lib/ticks";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Tick Trade — Trade synthetic tick markets in seconds" },
      {
        name: "description",
        content:
          "Trade Even/Odd, Over/Under and Matches/Differs contracts on 24/7 synthetic indices. Practise with $10,000 demo funds, fund with M-Pesa, USDT or card.",
      },
      { property: "og:title", content: "Tick Trade — Trade ticks in seconds" },
      {
        property: "og:description",
        content:
          "One-second contracts on synthetic indices. Free demo account, M-Pesa and USDT funding, instant settlement.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { ticks, latest, change, digitPercents } = useTickStream(MARKETS[4]!.id);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <TrendingUp className="size-4" />
          </span>
          <span className="font-bold">Tick Trade</span>
          <nav className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/help">Help</Link>
            </Button>
            <Button size="sm" asChild>
              <Link to="/auth">Sign in</Link>
            </Button>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-5 pb-12 pt-14">
        <p className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1 text-xs text-muted-foreground">
          <span className="size-1.5 animate-pulse rounded-full bg-rise" />
          Markets open 24/7, including weekends
        </p>

        <h1 className="mt-5 max-w-2xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
          Trade the next tick.
          <span className="block text-primary">Settle in one second.</span>
        </h1>
        <p className="mt-4 max-w-xl text-muted-foreground">
          Even/Odd, Over/Under and Matches/Differs contracts on synthetic volatility indices. Start on
          a $10,000 demo account, then fund with M-Pesa, USDT or card when you're ready.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <Button size="lg" asChild>
            <Link to="/auth">
              Create free account
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>

        <div className="panel mt-12 p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">{MARKETS[4]!.label}</p>
              <p className="text-xs text-muted-foreground">Live simulated feed</p>
            </div>
            <div className="text-right">
              <p className="tabular text-lg font-bold">{latest?.price.toFixed(2) ?? "—"}</p>
              <p className={change >= 0 ? "tabular text-xs text-rise" : "tabular text-xs text-fall"}>
                {change >= 0 ? "+" : ""}
                {change.toFixed(2)}%
              </p>
            </div>
          </div>
          <TickChart ticks={ticks} up={change >= 0} />
          <div className="mt-4">
            <DigitStats percents={digitPercents} currentDigit={latest ? lastDigit(latest.price) : 0} />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-12">
        <h2 className="text-2xl font-bold">Built for fast hands</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: Zap,
              title: "One-second contracts",
              body: "Pick a side, set your stake, and know the result on the very next tick.",
            },
            {
              icon: Gauge,
              title: "Digit statistics",
              body: "Live last-digit distribution over the recent tick window, right under the chart.",
            },
            {
              icon: ShieldCheck,
              title: "Server-side settlement",
              body: "Balances and results are calculated on our servers and can't be edited from your browser.",
            },
          ].map((f) => (
            <div key={f.title} className="panel p-5">
              <f.icon className="size-5 text-primary" />
              <h3 className="mt-3 font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-12">
        <h2 className="text-2xl font-bold">Fund it your way</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            { icon: Smartphone, title: "M-Pesa", body: "Mobile money top-ups and payouts." },
            { icon: Bitcoin, title: "USDT (TRC20)", body: "Low-fee crypto deposits and withdrawals." },
            { icon: CreditCard, title: "Card", body: "Visa and Mastercard funding." },
          ].map((m) => (
            <div key={m.title} className="panel flex items-center gap-4 p-5">
              <m.icon className="size-5 text-primary" />
              <div>
                <h3 className="font-semibold">{m.title}</h3>
                <p className="text-sm text-muted-foreground">{m.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-16">
        <div className="panel flex flex-col items-start gap-4 p-8 sm:flex-row sm:items-center">
          <BarChart3 className="size-8 text-primary" />
          <div className="flex-1">
            <h2 className="text-xl font-bold">Practise before you risk a cent</h2>
            <p className="text-sm text-muted-foreground">
              Every account opens with $10,000 in demo funds on the same live markets.
            </p>
          </div>
          <Button asChild size="lg">
            <Link to="/auth">Start trading</Link>
          </Button>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-5xl px-5 py-10 text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">Risk warning</p>
          <p className="mt-2 max-w-3xl">
            Trading short-term contracts carries a high level of risk and you can lose your entire
            stake. Trade only with money you can afford to lose.
          </p>
          <div className="mt-5 flex flex-wrap gap-4">
            <Link to="/responsible-trading" className="hover:text-foreground">
              Responsible trading
            </Link>
            <Link to="/help" className="hover:text-foreground">
              Help centre
            </Link>
            <Link to="/auth" className="hover:text-foreground">
              Sign in
            </Link>
          </div>
          <p className="mt-6 text-xs">© {new Date().getFullYear()} Tick Trade</p>
        </div>
      </footer>
    </div>
  );
}
