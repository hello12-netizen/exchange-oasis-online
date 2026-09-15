import { createFileRoute } from "@tanstack/react-router";

type CallbackItem = { Name: string; Value?: string | number };

/**
 * Safaricom Daraja STK push callback. Daraja does not sign its callbacks, so the
 * payment is matched by CheckoutRequestID against a pending deposit we created,
 * and a shared secret path token is required when configured.
 */
export const Route = createFileRoute("/api/public/mpesa-callback")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expectedToken = process.env["MPESA_CALLBACK_TOKEN"];
        if (expectedToken) {
          const token = new URL(request.url).searchParams.get("token");
          if (token !== expectedToken) return new Response("Forbidden", { status: 403 });
        }

        let body: {
          Body?: {
            stkCallback?: {
              CheckoutRequestID?: string;
              ResultCode?: number;
              ResultDesc?: string;
              CallbackMetadata?: { Item?: CallbackItem[] };
            };
          };
        };
        try {
          body = await request.json();
        } catch {
          return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
        }

        const cb = body.Body?.stkCallback;
        const checkoutId = cb?.CheckoutRequestID;
        if (!checkoutId) return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data: tx } = await supabaseAdmin
          .from("transactions")
          .select("id, user_id, amount, status, details")
          .eq("kind", "deposit")
          .eq("method", "mpesa")
          .eq("details->>checkout_request_id", checkoutId)
          .maybeSingle();

        // Unknown or already-settled deposits are ignored (Daraja retries callbacks).
        if (!tx || tx.status !== "pending") {
          return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
        }

        const details = (tx.details ?? {}) as Record<string, unknown>;

        if (cb?.ResultCode !== 0) {
          await supabaseAdmin
            .from("transactions")
            .update({
              status: "failed",
              details: { ...details, error: cb?.ResultDesc ?? "Payment was not completed." },
            })
            .eq("id", tx.id);
          return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
        }

        const items = cb.CallbackMetadata?.Item ?? [];
        const receipt = items.find((i) => i.Name === "MpesaReceiptNumber")?.Value;

        const { data: wallet } = await supabaseAdmin
          .from("wallets")
          .select("real_balance")
          .eq("user_id", tx.user_id)
          .maybeSingle();
        if (!wallet) return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });

        const credited = Math.round((Number(wallet.real_balance) + Number(tx.amount)) * 100) / 100;

        const { error: walletError } = await supabaseAdmin
          .from("wallets")
          .update({ real_balance: credited, updated_at: new Date().toISOString() })
          .eq("user_id", tx.user_id);
        if (walletError) return new Response("Retry", { status: 500 });

        await supabaseAdmin
          .from("transactions")
          .update({
            status: "completed",
            details: { ...details, mpesa_receipt: receipt ?? null },
          })
          .eq("id", tx.id);

        return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
      },
    },
  },
});
