import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, ArrowLeft, Check, Loader2, CreditCard, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { getMyProfile } from "@/lib/user.functions";
import { initPaystackCheckout } from "@/lib/payments.functions";

const profileQuery = queryOptions({ queryKey: ["profile"], queryFn: () => getMyProfile() });

export const Route = createFileRoute("/_authenticated/pay")({
  head: () => ({
    meta: [{ title: "Unlock access — DetectByMichele" }, { name: "description", content: "Pay GHS 20 once for lifetime access." }],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(profileQuery);
  },
  component: PayPage,
});

function PayPage() {
  const { data: profile } = useSuspenseQuery(profileQuery);
  const navigate = useNavigate();
  const init = useServerFn(initPaystackCheckout);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile?.has_paid || profile?.is_admin) {
      navigate({ to: "/analyze", replace: true });
    }
  }, [profile, navigate]);

  async function startPayment() {
    setBusy(true);
    try {
      const res = await init({});
      if (res.alreadyPaid) {
        navigate({ to: "/analyze", replace: true });
        return;
      }
      window.location.href = res.authorization_url;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to start payment.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link to="/dashboard" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="h-4 w-4 text-primary" /> DetectByMichele
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-6 py-14">
        <div className="rounded-2xl border border-border bg-card p-8 shadow-sm">
          <p className="text-sm font-medium text-primary">Lifetime access</p>
          <h1 className="mt-1 text-4xl font-bold">GHS 20 <span className="text-base font-normal text-muted-foreground">· one-time</span></h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Pay once. Scan as many documents as you like — forever.
          </p>

          <ul className="mt-6 space-y-2 text-sm">
            {[
              "Unlimited AI-content scans",
              "PDF, Word, PowerPoint & plain text",
              "Per-scan recommendations and next steps",
              "Scan history saved to your account",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check className="h-4 w-4 text-primary" /> {item}
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-1">
              <CreditCard className="h-3 w-3" /> Visa · Mastercard
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-1">
              <Smartphone className="h-3 w-3" /> MTN · Telecel · AirtelTigo
            </span>
          </div>

          <button
            onClick={startPayment}
            disabled={busy}
            className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {busy ? "Redirecting to Paystack…" : "Pay GHS 20 with Paystack"}
          </button>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Secure checkout by Paystack. You'll be redirected to complete payment.
          </p>
        </div>
      </main>
    </div>
  );
}