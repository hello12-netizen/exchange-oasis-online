import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { requestWithdrawal } from "@/lib/money.functions";
import { formatMoney, useWallet, walletQueryKey } from "@/lib/useWallet";

export const Route = createFileRoute("/_authenticated/withdraw")({
  head: () => ({
    meta: [
      { title: "Withdraw funds — Tick Trade" },
      {
        name: "description",
        content: "Cash out your Tick Trade profits to M-Pesa, a USDT wallet or your bank card.",
      },
      { property: "og:title", content: "Withdraw from Tick Trade" },
      { property: "og:description", content: "Cash out to M-Pesa, USDT or card." },
    ],
  }),
  component: WithdrawPage,
});

function WithdrawPage() {
  const [method, setMethod] = useState<"mpesa" | "usdt" | "card">("mpesa");
  const [amount, setAmount] = useState(10);
  const [account, setAccount] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: wallet } = useWallet();
  const submitWithdrawal = useServerFn(requestWithdrawal);
  const queryClient = useQueryClient();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const row = await submitWithdrawal({ data: { method, amount, account } });
      await queryClient.invalidateQueries({ queryKey: walletQueryKey });
      await queryClient.invalidateQueries({ queryKey: ["transactions"] });
      toast.success(`Withdrawal ${row.reference} submitted for review.`);
      setAccount("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "The withdrawal could not be started.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md px-4 py-6">
      <h1 className="text-2xl font-bold">Withdraw funds</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Real balance: <span className="tabular text-foreground">$ {formatMoney(wallet?.real_balance)}</span>
      </p>

      <form onSubmit={submit} className="panel mt-6 space-y-4 p-4">
        <div className="space-y-2">
          <Label htmlFor="method">Payout method</Label>
          <Select value={method} onValueChange={(v) => setMethod(v as typeof method)}>
            <SelectTrigger id="method">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mpesa">M-Pesa</SelectItem>
              <SelectItem value="usdt">USDT (TRC20)</SelectItem>
              <SelectItem value="card">Card</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="wamount">Amount (USD)</Label>
          <Input
            id="wamount"
            type="number"
            min={1}
            step="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="waccount">
            {method === "mpesa" ? "M-Pesa phone number" : method === "usdt" ? "TRC20 wallet address" : "Card details reference"}
          </Label>
          <Input
            id="waccount"
            required
            value={account}
            onChange={(e) => setAccount(e.target.value)}
            placeholder={method === "mpesa" ? "07XX XXX XXX" : "T..."}
          />
        </div>

        <Button type="submit" className="w-full" size="lg" disabled={busy}>
          {busy && <Loader2 className="size-4 animate-spin" />}
          Request withdrawal
        </Button>
        <p className="text-xs text-muted-foreground">
          The amount is held from your real balance while the payout is reviewed.
        </p>
      </form>
    </div>
  );
}
