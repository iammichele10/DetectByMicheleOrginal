import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { Sparkles, FileText, LogOut, Plus, Crown } from "lucide-react";
import { getMyProfile, getMyScans } from "@/lib/user.functions";
import { signOutUser } from "@/integrations/firebase/client";
import { formatDistanceToNow } from "date-fns";

const profileQuery = queryOptions({ queryKey: ["profile"], queryFn: () => getMyProfile() });
const scansQuery = queryOptions({ queryKey: ["scans"], queryFn: () => getMyScans() });

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [{ title: "Dashboard — DetectByMichele" }, { name: "description", content: "Your recent AI-content scans." }],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(profileQuery),
      context.queryClient.ensureQueryData(scansQuery),
    ]);
  },
  component: Dashboard,
});

function Dashboard() {
  const navigate = useNavigate();
  const { data: profile } = useSuspenseQuery(profileQuery);
  const { data: scans } = useSuspenseQuery(scansQuery);

  const hasAccess = !!(profile?.has_paid || profile?.is_admin);

  async function signOut() {
    await signOutUser();
    navigate({ to: "/", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to="/dashboard" className="flex items-center gap-2 font-semibold">
            <Sparkles className="h-5 w-5 text-primary" />
            <span>DetectByMichele</span>
          </Link>
          <div className="flex items-center gap-3">
            {profile?.is_admin && (
              <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">
                <Crown className="h-3 w-3" /> Admin
              </span>
            )}
            <span className="hidden text-sm text-muted-foreground sm:inline">{profile?.email}</span>
            <button
              onClick={signOut}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        {!hasAccess && (
          <div className="mb-8 flex flex-col items-start justify-between gap-4 rounded-xl border border-primary/30 bg-accent/40 p-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-semibold">Unlock lifetime access</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Pay <strong>GHS 20</strong> once — scan unlimited documents forever.
              </p>
            </div>
            <Link
              to="/pay"
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Unlock — GHS 20
            </Link>
          </div>
        )}

        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Your scans</h1>
          <Link
            to="/analyze"
            className={
              hasAccess
                ? "inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
                : "inline-flex items-center gap-1.5 rounded-md bg-muted px-4 py-2 text-sm font-medium text-muted-foreground opacity-60"
            }
            disabled={!hasAccess}
          >
            <Plus className="h-4 w-4" /> New scan
          </Link>
        </div>

        <div className="mt-6 space-y-3">
          {scans.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
              <FileText className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">No scans yet.</p>
              {hasAccess && (
                <Link
                  to="/analyze"
                  className="mt-4 inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
                >
                  Run your first scan
                </Link>
              )}
            </div>
          ) : (
            scans.map((s) => (
              <div key={s.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">
                        {s.file_name ?? (s.source_type === "text" ? "Pasted text" : "Untitled")}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{s.excerpt}</p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(s.created_at), { addSuffix: true })} · {s.char_count.toLocaleString()} chars
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold tabular-nums text-primary">{s.ai_percentage}%</div>
                    <div className="text-xs text-muted-foreground">{s.verdict}</div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}