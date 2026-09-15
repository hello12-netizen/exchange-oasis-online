import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Bitcoin, CreditCard, Loader2, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestDeposit } from "@/lib/money.functions";
import { checkMpesaDeposit, KES_PER_USD, startMpesaDeposit } from "@/lib/mpesa.functions";
import { walletQueryKey } from "@/lib/useWallet";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/deposit")({
  head: () => ({
    meta: [
      { title: "Deposit funds — Tick Trade" },
      {
        name: "description",
        content: "Top up your Tick Trade account with M-Pesa, USDT (TRC20) or a bank card.",
      },
      { property: "og:title", content: "Deposit funds to Tick Trade" },
      { property: "og:description", content: "M-Pesa, USDT and card top-ups for your trading account." },
    ],
  }),
  component: DepositPage,
});

const METHODS = [
  {
    id: "mpesa" as const,
    name: "M-Pesa",
    blurb: "Instant mobile money · paid on your phone",
    icon: Smartphone,
    field: "M-Pesa phone number",
    placeholder: "07XX XXX XXX",
  },
  {
    id: "usdt" as const,
    name: "USDT (TRC20)",
    blurb: "Cryptocurrency · auto-credited",
    icon: Bitcoin,
    field: "Your TRC20 wallet address",
    placeholder: "T...",
  },
  {
    id: "card" as const,
    name: "Card",
    blurb: "Visa, Mastercard",
    icon: CreditCard,
    field: "Name on card",
    placeholder: "Full name",
  },
];

function DepositPage() {
  const [method, setMethod] = useState<(typeof METHODS)[number]["id"] | null>(null);
  const [amount, setAmount] = useState(20);
  const [account, setAccount] = useState("");
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState<string | null>(null);
  const submitDeposit = useServerFn(requestDeposit);
  const startMpesa = useServerFn(startMpesaDeposit);
  const checkMpesa = useServerFn(checkMpesaDeposit);
  const queryClient = useQueryClient();

  const selected = METHODS.find((m) => m.id === method);

  const pollMpesa = async (reference: string) => {
    setWaiting(reference);
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const state = await checkMpesa({ data: { reference } });
      if (state.status === "completed") {
        await queryClient.invalidateQueries({ queryKey: walletQueryKey });
        await queryClient.invalidateQueries({ queryKey: ["transactions"] });
        toast.success(`Payment received — $${state.amount.toFixed(2)} added to your balance.`);
        setWaiting(null);
        setAccount("");
        setMethod(null);
        return;
      }
      if (state.status === "failed") {
        toast.error(state.error ?? "The M-Pesa payment was not completed.");
        setWaiting(null);
        return;
      }
    }
    toast.message("Still waiting for M-Pesa. Your balance updates as soon as the payment clears.");
    setWaiting(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!method) return;
    setBusy(true);
    try {
      if (method === "mpesa") {
        const res = await startMpesa({ data: { amountUsd: amount, phone: account } });
        toast.success(`Check your phone: approve KES ${res.amountKes} to fund your account.`);
        await queryClient.invalidateQueries({ queryKey: ["transactions"] });
        void pollMpesa(res.reference);
        return;
      }
      const row = await submitDeposit({ data: { method, amount, account } });
      await queryClient.invalidateQueries({ queryKey: ["transactions"] });
      toast.success(`Deposit request ${row.reference} recorded. We'll confirm once payment clears.`);
      setAccount("");
      setMethod(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The deposit could not be started.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md px-4 py-6">
      <h1 className="text-2xl font-bold">Deposit funds</h1>
      <p className="mt-1 text-sm text-muted-foreground">Choose your payment method</p>

      <div className="mt-6 space-y-3">
        {METHODS.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMethod(m.id)}
            className={cn(
              "panel flex w-full items-center gap-4 p-4 text-left transition-colors",
              method === m.id ? "ring-1 ring-primary" : "hover:bg-surface",
            )}
          >
            <span className="flex size-11 items-center justify-center rounded-xl bg-surface-2">
              <m.icon className="size-5 text-primary" />
            </span>
            <span className="flex-1">
              <span className="block font-semibold">{m.name}</span>
              <span className="block text-xs text-muted-foreground">{m.blurb}</span>
            </span>
          </button>
        ))}
      </div>

      {selected && (
        <form onSubmit={submit} className="panel mt-6 space-y-4 p-4">
          <div className="space-y-2">
            <Label htmlFor="amount">Amount (USD)</Label>
            <Input
              id="amount"
              type="number"
              min={1}
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="account">{selected.field}</Label>
            <Input
              id="account"
              required
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              placeholder={selected.placeholder}
            />
          </div>
          <Button type="submit" className="w-full" size="lg" disabled={busy || waiting !== null}>
            {(busy || waiting !== null) && <Loader2 className="size-4 animate-spin" />}
            {method === "mpesa"
              ? waiting
                ? "Waiting for your M-Pesa PIN…"
                : `Pay KES ${Math.max(1, Math.round(amount * KES_PER_USD))} with M-Pesa`
              : "Request deposit"}
          </Button>
          <p className="text-xs text-muted-foreground">
            {method === "mpesa"
              ? "A payment request pops up on your phone. Enter your M-Pesa PIN and your balance updates automatically."
              : "Your request is recorded with a reference code. Funds appear in your real account once the payment is confirmed."}
          </p>
        </form>
      )}

      <p className="mt-6 text-center text-xs text-muted-foreground">
        Secure · Instant · 24/7 support
      </p>
    </div>
  );
}
