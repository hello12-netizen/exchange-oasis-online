import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const walletQueryKey = ["wallet"] as const;

export function useWallet(enabled = true) {
  return useQuery({
    queryKey: walletQueryKey,
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wallets")
        .select("real_balance, demo_balance, currency")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function formatMoney(value: number | string | null | undefined) {
  const n = Number(value ?? 0);
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
