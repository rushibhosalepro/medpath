import { Check, ChevronRight, Copy, ExternalLink, Repeat2 } from "lucide-react";
import { useId, useState } from "react";
import type { Finding, Severity } from "@/lib/medpath/contracts";
import { sayToPharmacist } from "@/lib/medpath/say";
import { PathGraph } from "./PathGraph";

const SEVERITY: Record<Severity, { label: string; badge: string }> = {
  high: { label: "High", badge: "bg-sev-high-soft text-sev-high" },
  moderate: { label: "Moderate", badge: "bg-sev-moderate-soft text-sev-moderate" },
  low: { label: "Low", badge: "bg-sev-low-soft text-sev-low" },
  unrated: { label: "Unrated", badge: "bg-sev-unrated-soft text-sev-unrated" },
};

const RULE_LABEL: Record<Finding["rule"], string> = {
  R1: "Blocked enzyme",
  R2: "Sped-up enzyme",
  R3: "Stacked blockers",
  R4: "Every exit blocked",
  R5: "Listed pair",
};

function sourceLabel(url: string): string {
  if (url.includes("ddinter")) return "DDInter";
  if (url.includes("dailymed")) return "Drug label (DailyMed)";
  if (url.includes("healthcare-professionals")) return "FDA: CYP examples";
  if (url.includes("fda.gov")) return "FDA: substrates and inducers";
  return url;
}

export function FindingCard({ finding, defaultOpen = false }: { finding: Finding; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [showCypher, setShowCypher] = useState(false);
  const [copied, setCopied] = useState(false);
  const panelId = useId();
  const cypherId = useId();
  const sev = SEVERITY[finding.severity];
  const say = sayToPharmacist(finding);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(say);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: the sentence is still on screen to select */
    }
  };

  return (
    <li
      className={`list-none overflow-hidden rounded-[14px] bg-card ${
        open ? "border-2 border-primary" : "border border-border hover:border-primary"
      }`}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 px-5 py-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${sev.badge}`}>
          {sev.label}
        </span>
        <span className="min-w-0 flex-1 text-base font-bold leading-snug">{finding.title}</span>
        <ChevronRight
          className={`size-5 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-90" : ""}`}
          aria-hidden
        />
        <span className="sr-only">{open ? "Hide the path" : "Show the path"}</span>
      </button>
      {open && (
        <div id={panelId} className="space-y-4 px-5 pb-5">
          <p className="text-[15px] leading-relaxed text-foreground/85">{finding.summary}</p>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border border-border bg-background px-2.5 py-0.5 text-muted-foreground">
              {RULE_LABEL[finding.rule]}
            </span>
            {finding.ddinterLevel && finding.rule !== "R5" && (
              <span className="rounded-full border border-border bg-background px-2.5 py-0.5 text-muted-foreground">
                DDInter also lists it: {finding.ddinterLevel}
              </span>
            )}
          </div>
          <div className="rounded-lg border border-border bg-background p-3">
            <PathGraph finding={finding} />
          </div>
          <div className="flex items-start gap-4 rounded-lg bg-accent px-5 py-4">
            <div className="min-w-0 flex-1">
              <p className="mb-1 text-[13px] font-bold text-primary">Say this to the pharmacist</p>
              <p className="font-serif text-lg font-semibold leading-snug">&ldquo;{say}&rdquo;</p>
            </div>
            <button
              type="button"
              onClick={copy}
              className="no-print inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-5 text-[15px] font-bold text-primary-foreground hover:opacity-90"
            >
              {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          {finding.alternatives.length > 0 && (
            <div className="rounded-lg border border-border bg-card p-4">
              <p className="flex items-center gap-2 text-sm font-bold">
                <Repeat2 className="size-4 text-primary" aria-hidden />
                Ask about swapping {finding.victimName}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Same drug class, and not cleared by {finding.enzymes.join(" or ")}:
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {finding.alternatives.map((alt) => (
                  <li key={alt.id} className="list-none rounded-full bg-accent px-3 py-1 text-sm font-semibold text-accent-foreground">
                    {alt.name}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">
                Only a prescriber can change a medicine. Take this to your pharmacist or doctor.
              </p>
            </div>
          )}
          {finding.rule !== "R5" && finding.alternatives.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No same-class alternative in this dataset avoids {finding.enzymes.join(", ")}. Ask your pharmacist about
              options.
            </p>
          )}
          <div className="no-print flex flex-wrap items-center gap-3 text-[13px]">
            <button
              type="button"
              role="switch"
              aria-checked={showCypher}
              aria-controls={cypherId}
              onClick={() => setShowCypher((v) => !v)}
              className="flex items-center gap-2 text-muted-foreground"
            >
              <span className={`flex h-[18px] w-8 items-center rounded-full p-0.5 ${showCypher ? "bg-primary" : "bg-border"}`}>
                <span
                  className={`block size-[14px] rounded-full bg-card transition-transform ${showCypher ? "translate-x-[14px]" : ""}`}
                />
              </span>
              Show Cypher
            </button>
            <span className="ml-auto flex flex-wrap gap-2">
              {finding.sourceUrls.map((url) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-0.5 text-xs hover:border-primary"
                >
                  {sourceLabel(url)}
                  <ExternalLink className="size-3" aria-hidden />
                </a>
              ))}
            </span>
          </div>
          {showCypher && (
            <div id={cypherId} className="space-y-3">
              {finding.cypher.map((q) => (
                <div key={q.name}>
                  <p className="mb-1 font-mono text-xs text-muted-foreground">queries/{q.name}</p>
                  <pre className="overflow-x-auto rounded-lg bg-foreground p-3 text-xs leading-relaxed text-background">
                    <code>{q.text}</code>
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </li>
  );
}
