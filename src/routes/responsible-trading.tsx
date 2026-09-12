import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/responsible-trading")({
  head: () => ({
    meta: [
      { title: "Responsible trading — Tick Trade" },
      {
        name: "description",
        content:
          "Tick Trade's risk warning and responsible trading guidance: trade only what you can afford to lose and set your own limits.",
      },
      { property: "og:title", content: "Responsible trading at Tick Trade" },
      { property: "og:description", content: "Risk warning and practical limits for short-term traders." },
    ],
  }),
  component: ResponsiblePage,
});

function ResponsiblePage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-2xl px-5 py-12">
        <Link to="/" className="text-sm text-muted-foreground">
          ← Back home
        </Link>
        <h1 className="mt-6 text-3xl font-bold">Responsible trading</h1>

        <div className="mt-6 space-y-5 text-sm leading-relaxed text-muted-foreground">
          <p className="rounded-xl border border-fall/40 bg-fall/10 p-4 text-foreground">
            Short-term contracts are high risk. You can lose your entire stake on a single tick. Never
            trade money you need for rent, food, school fees or debt repayments.
          </p>

          <h2 className="text-lg font-semibold text-foreground">Practise first</h2>
          <p>
            Your demo account carries $10,000 of practice funds. Use it until your strategy is
            consistently profitable over hundreds of contracts, not a lucky handful.
          </p>

          <h2 className="text-lg font-semibold text-foreground">Set a loss limit</h2>
          <p>
            Decide before you start how much you are willing to lose in a session, and stop when you
            reach it. Chasing losses with bigger stakes is the fastest way to empty an account.
          </p>

          <h2 className="text-lg font-semibold text-foreground">Keep stakes small</h2>
          <p>
            Experienced traders rarely risk more than 1–2% of their balance on one contract. A run of
            losses is normal even with a sound strategy.
          </p>

          <h2 className="text-lg font-semibold text-foreground">Take breaks</h2>
          <p>
            Tick markets move every second. Fatigue leads to impulsive trades. Step away regularly.
          </p>

          <h2 className="text-lg font-semibold text-foreground">Need to stop?</h2>
          <p>
            If trading stops feeling like a choice, withdraw your balance and contact us through the
            help centre so we can close your account. Support for problem gambling is available from
            your national helpline.
          </p>
        </div>
      </div>
    </div>
  );
}
