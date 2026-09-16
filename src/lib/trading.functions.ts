import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const EDGE = 0.976; // 2.4% house edge -> 95.2% profit on even/odd

const placeTradeSchema = z.object({
  accountMode: z.enum(["demo", "real"]),
  market: z.string().min(1).max(40),
  contractType: z.enum(["even_odd", "over_under", "matches_differs", "rise_fall"]),
  prediction: z.string().min(1).max(20),
  stake: z.number().positive().max(50000),
  entryPrice: z.number().positive(),
});

/** Win probability for a prediction, plus a validator. Returns null when invalid. */
function winChance(contractType: string, prediction: string): number | null {
  if (contractType === "rise_fall") {
    return prediction === "rise" || prediction === "fall" ? 0.5 : null;
  }
  if (contractType === "even_odd") {
    return prediction === "even" || prediction === "odd" ? 0.5 : null;
  }
  const [kind, raw] = prediction.split(":");
  const digit = Number(raw);
  if (!Number.isInteger(digit) || digit < 0 || digit > 9) return null;

  if (contractType === "over_under") {
    if (kind === "over") return digit <= 8 ? (9 - digit) / 10 : null;
    if (kind === "under") return digit >= 1 ? digit / 10 : null;
    return null;
  }
  if (contractType === "matches_differs") {
    if (kind === "matches") return 0.1;
    if (kind === "differs") return 0.9;
  }
  return null;
}

function didWin(contractType: string, prediction: string, digit: number) {
  if (contractType === "even_odd") {
    return prediction === "even" ? digit % 2 === 0 : digit % 2 === 1;
  }
  const [kind, raw] = prediction.split(":");
  const barrier = Number(raw);
  if (kind === "over") return digit > barrier;
  if (kind === "under") return digit < barrier;
  if (kind === "matches") return digit === barrier;
  return digit !== barrier;
}

function randomDigit() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0]! % 10;
}

export const placeTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => placeTradeSchema.parse(data))
  .handler(async ({ data, context }) => {
    const chance = winChance(data.contractType, data.prediction);
    if (chance === null) throw new Error("That contract is not available.");

    const stake = Math.round(data.stake * 100) / 100;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: wallet, error: walletError } = await supabaseAdmin
      .from("wallets")
      .select("real_balance, demo_balance")
      .eq("user_id", context.userId)
      .maybeSingle();

    if (walletError) throw new Error("Could not read your balance.");
    if (!wallet) throw new Error("No wallet found for this account.");

    const balance = Number(data.accountMode === "real" ? wallet.real_balance : wallet.demo_balance);
    if (stake > balance) throw new Error("Not enough funds in this account.");

    const digit = randomDigit();
    const exitPrice = Math.round((data.entryPrice + (Math.random() - 0.5) * 6) * 100) / 100;
    const won =
      data.contractType === "rise_fall"
        ? data.prediction === "rise"
          ? exitPrice > data.entryPrice
          : exitPrice < data.entryPrice
        : didWin(data.contractType, data.prediction, digit);
    const multiplier = EDGE / chance;
    const payout = won ? Math.round(stake * multiplier * 100) / 100 : 0;
    const resultDigit =
      data.contractType === "rise_fall" ? Math.round(exitPrice * 100) % 10 : digit;
    const newBalance = Math.round((balance - stake + payout) * 100) / 100;

    const balanceUpdate =
      data.accountMode === "real"
        ? { real_balance: newBalance, updated_at: new Date().toISOString() }
        : { demo_balance: newBalance, updated_at: new Date().toISOString() };

    const { error: updateError } = await supabaseAdmin
      .from("wallets")
      .update(balanceUpdate)
      .eq("user_id", context.userId);
    if (updateError) throw new Error("Could not update your balance.");

    const { error: tradeError } = await supabaseAdmin.from("trades").insert({
      user_id: context.userId,
      account_mode: data.accountMode,
      market: data.market,
      contract_type: data.contractType,
      prediction: data.prediction,
      stake,
      payout,
      entry_price: data.entryPrice,
      exit_price: exitPrice,
      result_digit: resultDigit,
      outcome: won ? "won" : "lost",
      settled_at: new Date().toISOString(),
    });
    if (tradeError) throw new Error("Trade could not be recorded.");

    return {
      won,
      digit: resultDigit,
      payout,
      stake,
      profit: Math.round((payout - stake) * 100) / 100,
      balance: newBalance,
      multiplier: Math.round(multiplier * 1000) / 1000,
    };
  });
