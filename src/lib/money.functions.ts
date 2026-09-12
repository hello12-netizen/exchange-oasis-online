import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const depositSchema = z.object({
  method: z.enum(["mpesa", "usdt", "card"]),
  amount: z.number().positive().max(100000),
  account: z.string().trim().min(3).max(120),
});

const withdrawSchema = z.object({
  method: z.enum(["mpesa", "usdt", "card"]),
  amount: z.number().positive().max(100000),
  account: z.string().trim().min(3).max(120),
});

/**
 * Records a deposit request. Money is NOT moved here — a licensed payment
 * provider must confirm the payment before the balance changes.
 */
export const requestDeposit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => depositSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const amount = Math.round(data.amount * 100) / 100;

    const { data: row, error } = await supabaseAdmin
      .from("transactions")
      .insert({
        user_id: context.userId,
        kind: "deposit",
        method: data.method,
        amount,
        status: "pending",
        details: { account: data.account },
      })
      .select("reference, amount, method, status")
      .single();

    if (error) throw new Error("Could not create the deposit request.");
    return row;
  });

/** Records a withdrawal request and reserves the amount from the real balance. */
export const requestWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => withdrawSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const amount = Math.round(data.amount * 100) / 100;

    const { data: wallet, error: walletError } = await supabaseAdmin
      .from("wallets")
      .select("real_balance")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (walletError || !wallet) throw new Error("Could not read your balance.");

    const balance = Number(wallet.real_balance);
    if (amount > balance) throw new Error("You do not have that much in your real account.");

    const { error: updateError } = await supabaseAdmin
      .from("wallets")
      .update({ real_balance: Math.round((balance - amount) * 100) / 100 })
      .eq("user_id", context.userId);
    if (updateError) throw new Error("Could not reserve the amount.");

    const { data: row, error } = await supabaseAdmin
      .from("transactions")
      .insert({
        user_id: context.userId,
        kind: "withdrawal",
        method: data.method,
        amount,
        status: "pending",
        details: { account: data.account },
      })
      .select("reference, amount, method, status")
      .single();

    if (error) throw new Error("Could not create the withdrawal request.");
    return row;
  });
