import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, ArrowLeft, Upload, FileText, Loader2, Download } from "lucide-react";
import { toast } from "sonner";
import { getMyProfile } from "@/lib/user.functions";
import { analyzeContent, humanizeScan, type AnalysisResult } from "@/lib/analyze.functions";

const profileQuery = queryOptions({ queryKey: ["profile"], queryFn: () => getMyProfile() });

export const Route = createFileRoute("/_authenticated/analyze")({
  head: () => ({
    meta: [{ title: "Analyze — DetectByMichele" }, { name: "description", content: "Detect AI-generated content in your document or text." }],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(profileQuery);
  },
  component: AnalyzePage,
});

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const idx = dataUrl.indexOf(",");
      resolve(idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function AnalyzePage() {
  const { data: profile } = useSuspenseQuery(profileQuery);
  const navigate = useNavigate();
  const analyze = useServerFn(analyzeContent);
  const humanize = useServerFn(humanizeScan);

  const [tab, setTab] = useState<"text" | "file">("text");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<(AnalysisResult & { char_count: number; id: string }) | null>(null);
  const [humanizing, setHumanizing] = useState(false);

  useEffect(() => {
    if (!profile?.has_paid && !profile?.is_admin) {
      navigate({ to: "/pay", replace: true });
    }
  }, [profile, navigate]);

  async function run() {
    setBusy(true);
    setResult(null);
    try {
      type AnalyzeInput =
        | { kind: "text"; text: string }
        | { kind: "file"; fileName: string; mimeType: string; base64: string };
      let payload: AnalyzeInput;
      if (tab === "text") {
        if (text.trim().length < 30) throw new Error("Please paste at least 30 characters.");
        payload = { kind: "text", text };
      } else {
        if (!file) throw new Error("Please choose a file.");
        if (file.size > 10 * 1024 * 1024) throw new Error("File too large (max 10 MB).");
        const base64 = await fileToBase64(file);
        payload = { kind: "file", fileName: file.name, mimeType: file.type ?? "", base64 };
      }
      const r = await analyze({ data: payload });
      setResult(r);
      toast.success("Analysis complete");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg === "PAYMENT_REQUIRED") {
        toast.error("Payment required");
        navigate({ to: "/pay", replace: true });
      } else {
        toast.error(msg);
      }
    } finally {
      setBusy(false);
    }
  }

  async function downloadHumanized(scanId: string) {
    setHumanizing(true);
    try {
      const r = await humanize({ data: { scanId } });
      const byteChars = atob(r.pdfBase64);
      const bytes = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i);
      const blob = new Blob([bytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = r.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Humanized PDF ready");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to generate PDF");
    } finally {
      setHumanizing(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <Link to="/dashboard" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to dashboard
          </Link>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="h-4 w-4 text-primary" /> DetectByMichele
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-10">
        <h1 className="text-3xl font-bold">New scan</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Upload a PDF, Word doc, PowerPoint, or paste text. We'll score how likely it is AI-generated.
        </p>

        <div className="mt-6 flex gap-2 border-b border-border">
          <TabBtn active={tab === "text"} onClick={() => setTab("text")}>Paste text</TabBtn>
          <TabBtn active={tab === "file"} onClick={() => setTab("file")}>Upload document</TabBtn>
        </div>

        {tab === "text" ? (
          <textarea
            className="mt-4 h-64 w-full resize-y rounded-xl border border-border bg-card p-4 text-sm outline-none focus:ring-2 focus:ring-ring"
            placeholder="Paste the text you want to check (at least 30 characters)…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        ) : (
          <label className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-card p-10 text-center hover:bg-accent/30">
            <Upload className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-medium">
              {file ? file.name : "Click to choose a file"}
            </p>
            <p className="text-xs text-muted-foreground">PDF, DOCX, PPTX, or TXT · up to 10 MB</p>
            <input
              type="file"
              accept=".pdf,.docx,.pptx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
        )}

        <div className="mt-6 flex justify-end">
          <button
            onClick={run}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {busy ? "Analyzing…" : "Run analysis"}
          </button>
        </div>

        {result && (
          <ResultPanel r={result} onHumanize={() => downloadHumanized(result.id)} humanizing={humanizing} />
        )}

        <p className="mt-8 text-xs text-muted-foreground">
          Heuristic analysis powered by AI. Not a certified detector — use as guidance, not proof.
        </p>
      </main>
    </div>
  );
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={
        "border-b-2 px-4 py-2 text-sm font-medium transition-colors " +
        (active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")
      }
    >
      {children}
    </button>
  );
}

function ResultPanel({
  r,
  onHumanize,
  humanizing,
}: {
  r: AnalysisResult & { char_count: number; id: string };
  onHumanize: () => void;
  humanizing: boolean;
}) {
  const color =
    r.ai_percentage >= 70 ? "text-destructive" : r.ai_percentage >= 40 ? "text-amber-600" : "text-primary";
  return (
    <div className="mt-8 rounded-2xl border border-border bg-card p-8">
      <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <div>
          <p className="text-sm text-muted-foreground">AI likelihood</p>
          <p className={"text-6xl font-bold tabular-nums " + color}>{r.ai_percentage}%</p>
          <p className="mt-1 text-sm font-medium">{r.verdict}</p>
        </div>
        <div className="text-right text-xs text-muted-foreground">
          <FileText className="ml-auto h-5 w-5" />
          <p>{r.char_count.toLocaleString()} characters analyzed</p>
        </div>
      </div>

      <Section title="Signals we noticed" items={r.signals} />
      <Section title="Recommendations" items={r.recommendations} />
      <Section title="What to do next" items={r.next_steps} />

      <div className="mt-8 flex flex-col items-start justify-between gap-3 rounded-xl border border-border bg-accent/30 p-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold">Want a more human-sounding version?</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            We'll rewrite this text to read more naturally and give you a downloadable PDF.
          </p>
        </div>
        <button
          onClick={onHumanize}
          disabled={humanizing}
          className="inline-flex shrink-0 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
        >
          {humanizing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {humanizing ? "Humanizing…" : "Humanize & Download PDF"}
        </button>
      </div>
    </div>
  );
}

function Section({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="mt-6">
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
        {items.map((it, i) => (
          <li key={i} className="flex gap-2">
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}