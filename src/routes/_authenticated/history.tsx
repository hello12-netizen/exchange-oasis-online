import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({
    meta: [
      { title: "Trade and payment history — Tick Trade" },
      {
        name: "description",
        content: "Review every Tick Trade contract you have placed plus all deposits and withdrawals.",
      },
      { property: "og:title", content: "Your Tick Trade history" },
      { property: "og:description", content: "Every contract, deposit and withdrawal in one place." },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const trades = useQuery({
    queryKey: ["trades"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("trades")
        .select("id, market, contract_type, prediction, stake, payout, outcome, result_digit, account_mode, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

  const transactions = useQuery({
    queryKey: ["transactions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transactions")
        .select("id, kind, method, amount, status, reference, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="text-2xl font-bold">History</h1>

      <Tabs defaultValue="trades" className="mt-4">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="trades">Trades</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
        </TabsList>

        <TabsContent value="trades" className="mt-4 space-y-2">
          {trades.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {trades.data?.length === 0 && (
            <p className="text-sm text-muted-foreground">No trades yet. Place your first contract.</p>
          )}
          {trades.data?.map((t) => {
            const won = t.outcome === "won";
            const profit = Number(t.payout) - Number(t.stake);
            return (
              <div key={t.id} className="panel flex items-center justify-between p-3">
                <div>
                  <p className="text-sm font-semibold capitalize">
                    {t.prediction.replace(":", " ")} · {t.market}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(t.created_at).toLocaleString()} · digit {t.result_digit} ·{" "}
                    {t.account_mode}
                  </p>
                </div>
                <p className={cn("tabular text-sm font-bold", won ? "text-rise" : "text-fall")}>
                  {profit >= 0 ? "+" : "−"}${Math.abs(profit).toFixed(2)}
                </p>
              </div>
            );
          })}
        </TabsContent>

        <TabsContent value="payments" className="mt-4 space-y-2">
          {transactions.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {transactions.data?.length === 0 && (
            <p className="text-sm text-muted-foreground">No deposits or withdrawals yet.</p>
          )}
          {transactions.data?.map((tx) => (
            <div key={tx.id} className="panel flex items-center justify-between p-3">
              <div>
                <p className="text-sm font-semibold capitalize">
                  {tx.kind} · {tx.method}
                </p>
                <p className="text-xs text-muted-foreground">
                  {new Date(tx.created_at).toLocaleString()} · ref {tx.reference}
                </p>
              </div>
              <div className="text-right">
                <p className="tabular text-sm font-bold">${Number(tx.amount).toFixed(2)}</p>
                <p className="text-xs capitalize text-muted-foreground">{tx.status}</p>
              </div>
            </div>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
