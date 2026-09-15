import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Exchange rate used to convert the USD trading balance into the KES charged on M-Pesa. */
export const KES_PER_USD = 130;

const startSchema = z.object({
  amountUsd: z.number().positive().max(10000),
  phone: z.string().trim().min(9).max(15),
});

const statusSchema = z.object({ reference: z.string().trim().min(3).max(40) });

/** Converts 07XXXXXXXX / +2547XXXXXXXX / 7XXXXXXXX into Daraja's 2547XXXXXXXX format. */
function normalisePhone(raw: string) {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("254")) return digits;
  if (digits.startsWith("0")) return `254${digits.slice(1)}`;
  if (digits.length === 9) return `254${digits}`;
  return digits;
}

function darajaBase() {
  return process.env["MPESA_ENV"] === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";
}

async function darajaToken() {
  const key = process.env["MPESA_CONSUMER_KEY"];
  const secret = process.env["MPESA_CONSUMER_SECRET"];
  if (!key || !secret) throw new Error("M-Pesa is not configured yet.");

  const res = await fetch(`${darajaBase()}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${btoa(`${key}:${secret}`)}` },
  });
  if (!res.ok) throw new Error("Could not reach M-Pesa. Please try again.");
  const json = (await res.json()) as { access_token?: string };
  if (!json.access_token) throw new Error("M-Pesa rejected the credentials.");
  return json.access_token;
}

/** Sends an STK push to the customer's phone and records a pending deposit. */
export const startMpesaDeposit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => startSchema.parse(data))
  .handler(async ({ data, context }) => {
    const shortcode = process.env["MPESA_SHORTCODE"];
    const passkey = process.env["MPESA_PASSKEY"];
    const callbackUrl = process.env["MPESA_CALLBACK_URL"];
    if (!shortcode || !passkey || !callbackUrl) throw new Error("M-Pesa is not configured yet.");

    const phone = normalisePhone(data.phone);
    if (!/^2547\d{8}$/.test(phone) && !/^2541\d{8}$/.test(phone)) {
      throw new Error("Enter a valid Safaricom number, for example 0712345678.");
    }

    const amountUsd = Math.round(data.amountUsd * 100) / 100;
    const amountKes = Math.max(1, Math.round(amountUsd * KES_PER_USD));

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error: insertError } = await supabaseAdmin
      .from("transactions")
      .insert({
        user_id: context.userId,
        kind: "deposit",
        method: "mpesa",
        amount: amountUsd,
        status: "pending",
        details: { phone, amount_kes: amountKes, provider: "daraja" },
      })
      .select("id, reference")
      .single();
    if (insertError || !row) throw new Error("Could not start the deposit.");

    const stamp = new Date()
      .toISOString()
      .replace(/[-:TZ.]/g, "")
      .slice(0, 14);
    const password = btoa(`${shortcode}${passkey}${stamp}`);

    const res = await fetch(`${darajaBase()}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${await darajaToken()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: stamp,
        TransactionType: "CustomerPayBillOnline",
        Amount: amountKes,
        PartyA: phone,
        PartyB: shortcode,
        PhoneNumber: phone,
        CallBackURL: callbackUrl,
        AccountReference: row.reference,
        TransactionDesc: `Tick Trade deposit ${row.reference}`,
      }),
    });

    const payload = (await res.json()) as {
      CheckoutRequestID?: string;
      ResponseCode?: string;
      errorMessage?: string;
      ResponseDescription?: string;
    };

    if (!res.ok || payload.ResponseCode !== "0" || !payload.CheckoutRequestID) {
      await supabaseAdmin
        .from("transactions")
        .update({
          status: "failed",
          details: {
            phone,
            amount_kes: amountKes,
            provider: "daraja",
            error: payload.errorMessage ?? payload.ResponseDescription ?? "STK push rejected",
          },
        })
        .eq("id", row.id);
      throw new Error(payload.errorMessage ?? "M-Pesa could not send the payment prompt.");
    }

    await supabaseAdmin
      .from("transactions")
      .update({
        details: {
          phone,
          amount_kes: amountKes,
          provider: "daraja",
          checkout_request_id: payload.CheckoutRequestID,
        },
      })
      .eq("id", row.id);

    return { reference: row.reference, amountKes, phone };
  });

/** Lets the deposit screen poll until the callback confirms or rejects the payment. */
export const checkMpesaDeposit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => statusSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("transactions")
      .select("status, amount, details")
      .eq("reference", data.reference)
      .eq("user_id", context.userId)
      .maybeSingle();

    const details = (row?.details ?? {}) as { error?: string };
    return {
      status: row?.status ?? "pending",
      amount: Number(row?.amount ?? 0),
      error: details.error ?? null,
    };
  });
