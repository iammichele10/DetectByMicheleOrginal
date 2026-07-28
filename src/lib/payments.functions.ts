import { createServerFn } from "@tanstack/react-start";
import { requireFirebaseAuth } from "@/integrations/firebase/auth-middleware";

const PRICE_KOBO = 20 * 100; // 20 GHS in pesewas

export const initPaystackCheckout = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    // Skip payment for admins / already-paid users
    const profileSnap = await context.db.collection("profiles").doc(context.userId).get();
    const profile = profileSnap.data();
    if (!profile) throw new Error("Profile not found");
    if (profile.has_paid || profile.is_admin) {
      return { alreadyPaid: true as const };
    }

    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) throw new Error("Payments are not configured yet.");

    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const origin =
      getRequestHeader("origin") ??
      (getRequestHeader("referer")
        ? new URL(getRequestHeader("referer")!).origin
        : "");
    const callback_url = `${origin}/pay/callback`;

    const reference = `aidet_${context.userId.slice(0, 8)}_${Date.now()}`;

    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: profile.email,
        amount: PRICE_KOBO,
        currency: "GHS",
        reference,
        callback_url,
        channels: ["card", "mobile_money"],
        metadata: {
          user_id: context.userId,
          product: "DetectByMichele lifetime access",
        },
      }),
    });
    const body = (await res.json()) as {
      status: boolean;
      message?: string;
      data?: { authorization_url: string; reference: string };
    };
    if (!res.ok || !body.status || !body.data) {
      throw new Error(body.message ?? "Failed to start payment.");
    }

    // Doc ID = the Paystack reference, so the webhook and verify step can upsert by reference.
    await context.db.collection("payments").doc(body.data.reference).set({
      user_id: context.userId,
      reference: body.data.reference,
      amount_kobo: PRICE_KOBO,
      currency: "GHS",
      status: "pending",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    return { alreadyPaid: false as const, authorization_url: body.data.authorization_url };
  });

export const verifyPaystackReference = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((input: unknown) => {
    const parsed = typeof input === "object" && input !== null ? (input as { reference?: unknown }) : {};
    if (typeof parsed.reference !== "string" || parsed.reference.length < 4) {
      throw new Error("Invalid reference");
    }
    return { reference: parsed.reference };
  })
  .handler(async ({ data, context }) => {
    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) throw new Error("Payments are not configured yet.");

    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(data.reference)}`,
      { headers: { Authorization: `Bearer ${secret}` } },
    );
    const body = (await res.json()) as {
      status: boolean;
      data?: { status: string; amount: number; channel?: string };
    };
    if (!res.ok || !body.status || !body.data) {
      return { paid: false as const };
    }
    const paid = body.data.status === "success";
    if (paid) {
      const { adminDb } = await import("@/integrations/firebase/admin.server");
      await adminDb
        .collection("payments")
        .doc(data.reference)
        .set(
          { status: "success", channel: body.data.channel ?? null, updated_at: new Date().toISOString() },
          { merge: true },
        );
      await adminDb
        .collection("profiles")
        .doc(context.userId)
        .set({ has_paid: true, updated_at: new Date().toISOString() }, { merge: true });
    }
    return { paid };
  });
