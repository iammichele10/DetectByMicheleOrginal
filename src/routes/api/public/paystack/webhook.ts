import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";

// Recipient details for automatic payout to admin's Telecel MoMo
const TELECEL_ACCOUNT_NUMBER = "0506354194";
const TELECEL_BANK_CODE = "MTN"; // Paystack Ghana MoMo codes; Telecel uses "VOD" (formerly Vodafone Cash). See below.
// Paystack Ghana MoMo bank codes: MTN=MTN, VOD=Vodafone/Telecel Cash, ATL=AirtelTigo.
// (Vodafone Cash rebranded to Telecel Cash but the Paystack bank code remains "VOD".)
const TELECEL_BANK_CODE_ACTUAL = "VOD";

export const Route = createFileRoute("/api/public/paystack/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env.PAYSTACK_SECRET_KEY;
        if (!secret) return new Response("not configured", { status: 500 });

        const signature = request.headers.get("x-paystack-signature") ?? "";
        const raw = await request.text();
        const expected = createHmac("sha512", secret).update(raw).digest("hex");
        const sig = Buffer.from(signature, "utf8");
        const exp = Buffer.from(expected, "utf8");
        if (sig.length !== exp.length || !timingSafeEqual(sig, exp)) {
          return new Response("bad signature", { status: 401 });
        }

        let event: any;
        try {
          event = JSON.parse(raw);
        } catch {
          return new Response("bad json", { status: 400 });
        }

        if (event?.event !== "charge.success") {
          return new Response("ignored", { status: 200 });
        }

        const reference = event.data?.reference as string | undefined;
        const channel = event.data?.channel as string | undefined;
        const amount = event.data?.amount as number | undefined;
        const userId = event.data?.metadata?.user_id as string | undefined;
        if (!reference || !userId) return new Response("missing fields", { status: 400 });

        const { adminDb } = await import("@/integrations/firebase/admin.server");

        await adminDb
          .collection("payments")
          .doc(reference)
          .set(
            {
              user_id: userId,
              reference,
              amount_kobo: amount ?? 0,
              currency: "GHS",
              status: "success",
              channel: channel ?? null,
              paystack_data: event.data,
              updated_at: new Date().toISOString(),
            },
            { merge: true },
          );

        await adminDb
          .collection("profiles")
          .doc(userId)
          .set({ has_paid: true, updated_at: new Date().toISOString() }, { merge: true });

        // Fire-and-log automatic transfer to admin's Telecel MoMo
        try {
          await triggerTransfer({
            secret,
            reference,
            amountKobo: amount ?? 0,
          });
        } catch (e) {
          await adminDb
            .collection("payments")
            .doc(reference)
            .set({ transfer_error: e instanceof Error ? e.message : String(e) }, { merge: true });
        }

        return new Response("ok", { status: 200 });
      },
    },
  },
});

async function triggerTransfer(opts: { secret: string; reference: string; amountKobo: number }) {
  const { adminDb } = await import("@/integrations/firebase/admin.server");

  // Create or reuse a Paystack transfer recipient for the admin's Telecel MoMo
  const createRecipient = await fetch("https://api.paystack.co/transferrecipient", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${opts.secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      type: "mobile_money",
      name: "DetectByMichele Admin",
      account_number: TELECEL_ACCOUNT_NUMBER,
      bank_code: TELECEL_BANK_CODE_ACTUAL,
      currency: "GHS",
    }),
  });
  const recipientBody = (await createRecipient.json()) as {
    status: boolean;
    message?: string;
    data?: { recipient_code: string };
  };
  if (!createRecipient.ok || !recipientBody.status || !recipientBody.data) {
    throw new Error(`Recipient error: ${recipientBody.message ?? "unknown"}`);
  }

  // Send the transfer (Paystack Ghana requires two-factor / OTP on transfers by default;
  // once "Disable OTP" is on for the account, this call goes through automatically).
  const transfer = await fetch("https://api.paystack.co/transfer", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${opts.secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      source: "balance",
      amount: opts.amountKobo,
      recipient: recipientBody.data.recipient_code,
      reason: `Auto-payout for ${opts.reference}`,
      reference: `xfer_${opts.reference}`,
    }),
  });
  const xferBody = (await transfer.json()) as {
    status: boolean;
    message?: string;
    data?: { status?: string; reference?: string };
  };
  if (!transfer.ok || !xferBody.status) {
    throw new Error(`Transfer error: ${xferBody.message ?? "unknown"}`);
  }

  await adminDb
    .collection("payments")
    .doc(opts.reference)
    .set(
      {
        transfer_status: xferBody.data?.status ?? "queued",
        transfer_reference: xferBody.data?.reference ?? null,
      },
      { merge: true },
    );
}

// Silence "unused var" -- reserved for future use if we add MTN direct.
void TELECEL_BANK_CODE;
