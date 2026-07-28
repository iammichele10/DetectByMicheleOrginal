import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, Check, Loader2, X } from "lucide-react";
import { verifyPaystackReference } from "@/lib/payments.functions";

export const Route = createFileRoute("/pay/callback")({
  head: () => ({
    meta: [{ title: "Confirming payment — DetectByMichele" }, { name: "description", content: "We're confirming your Paystack payment." }],
  }),
  component: PayCallback,
});

function PayCallback() {
  const navigate = useNavigate();
  const verify = useServerFn(verifyPaystackReference);
  const [state, setState] = useState<"checking" | "ok" | "failed">("checking");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("reference") ?? params.get("trxref");
    if (!ref) {
      setState("failed");
      return;
    }
    (async () => {
      try {
        const r = await verify({ data: { reference: ref } });
        setState(r.paid ? "ok" : "failed");
        if (r.paid) setTimeout(() => navigate({ to: "/analyze", replace: true }), 1500);
      } catch {
        setState("failed");
      }
    })();
  }, [navigate, verify]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-10 text-center shadow-sm">
        <div className="mb-4 flex items-center justify-center gap-2 text-sm font-semibold">
          <Sparkles className="h-4 w-4 text-primary" /> DetectByMichele
        </div>
        {state === "checking" && (
          <>
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
            <p className="mt-4 text-lg font-semibold">Confirming your payment…</p>
          </>
        )}
        {state === "ok" && (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary/15">
              <Check className="h-7 w-7 text-primary" />
            </div>
            <p className="mt-4 text-lg font-semibold">You're in!</p>
            <p className="mt-1 text-sm text-muted-foreground">Redirecting to the analyzer…</p>
          </>
        )}
        {state === "failed" && (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-destructive/15">
              <X className="h-7 w-7 text-destructive" />
            </div>
            <p className="mt-4 text-lg font-semibold">Payment didn't complete</p>
            <p className="mt-1 text-sm text-muted-foreground">Nothing was charged. You can try again.</p>
            <Link
              to="/pay"
              className="mt-6 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Try again
            </Link>
          </>
        )}
      </div>
    </div>
  );
}