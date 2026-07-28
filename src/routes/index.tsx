import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { FileText, Sparkles, ShieldCheck, Zap } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DetectByMichele — Scan documents for AI content in seconds" },
      { name: "description", content: "Upload a PDF, Word doc, PowerPoint, or paste text and instantly see an AI-likelihood score with tailored recommendations. One-time payment, lifetime access." },
      { property: "og:title", content: "DetectByMichele" },
      { property: "og:description", content: "Detect AI-generated writing and get actionable next steps to sound more human." },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2 font-semibold">
            <Sparkles className="h-5 w-5 text-primary" />
            <span>DetectByMichele</span>
          </div>
          <Link
            to="/auth"
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6">
        <section className="py-20 text-center">
          <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-xs text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-primary"></span>
            One-time payment · Lifetime access
          </div>
          <h1 className="mx-auto max-w-3xl text-5xl font-bold tracking-tight sm:text-6xl">
            Is it written by AI? <span className="text-primary">Find out in seconds.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Upload a PDF, Word doc, PowerPoint, or paste any text. Get an AI-likelihood
            score, the signals we noticed, and clear recommendations to make writing sound
            more human.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              to="/auth"
              className="rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Get started — GHS 20
            </Link>
            <a
              href="#how"
              className="rounded-md border border-border bg-card px-6 py-3 text-sm font-medium hover:bg-accent"
            >
              How it works
            </a>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Pay with Visa, Mastercard, MTN, Telecel or AirtelTigo Mobile Money.
          </p>
        </section>

        <section id="how" className="grid gap-6 pb-20 sm:grid-cols-3">
          {[
            { icon: FileText, title: "Upload or paste", body: "PDF, DOCX, PPTX or plain text. Up to 10MB." },
            { icon: Zap, title: "Instant analysis", body: "AI reads the writing and rates it 0–100% likely AI." },
            { icon: ShieldCheck, title: "Actionable next steps", body: "Specific rewrites and edits to sound more human." },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-xl border border-border bg-card p-6">
              <Icon className="mb-3 h-6 w-6 text-primary" />
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{body}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-border py-6">
        <div className="mx-auto max-w-6xl px-6 text-center text-xs text-muted-foreground">
          DetectByMichele — heuristic AI-content analysis. Not a certified detector.
        </div>
      </footer>
    </div>
  );
}
