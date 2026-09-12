import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Copy, Gift } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/referrals")({
  head: () => ({
    meta: [
      { title: "Refer and earn — Tick Trade" },
      {
        name: "description",
        content: "Share your Tick Trade invite link and earn a share of every friend's trading volume.",
      },
      { property: "og:title", content: "Refer friends to Tick Trade" },
      { property: "og:description", content: "Earn from every friend you bring to Tick Trade." },
    ],
  }),
  component: ReferralsPage,
});

function ReferralsPage() {
  const [origin] = useState(() => (typeof window === "undefined" ? "" : window.location.origin));

  const profile = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("referral_code, display_name")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const link = profile.data ? `${origin}/auth?ref=${profile.data.referral_code}` : "";

  return (
    <div className="mx-auto w-full max-w-md px-4 py-6">
      <span className="flex size-12 items-center justify-center rounded-xl bg-primary/15">
        <Gift className="size-6 text-primary" />
      </span>
      <h1 className="mt-4 text-2xl font-bold">Refer &amp; earn</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Invite a friend and earn 10% of the trading fees they generate, for life.
      </p>

      <div className="panel mt-6 p-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Your code
        </p>
        <p className="tabular mt-1 text-2xl font-bold text-primary">
          {profile.data?.referral_code ?? "…"}
        </p>

        <p className="mt-4 break-all rounded-lg bg-surface p-3 text-xs text-muted-foreground">
          {link || "Loading your invite link…"}
        </p>

        <Button
          className="mt-3 w-full"
          disabled={!link}
          onClick={() => {
            navigator.clipboard.writeText(link);
            toast.success("Invite link copied");
          }}
        >
          <Copy className="size-4" />
          Copy invite link
        </Button>
      </div>
    </div>
  );
}
