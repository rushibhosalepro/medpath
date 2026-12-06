import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Loader2, Plus, Printer, RotateCcw, ShieldCheck, Wrench, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Disclaimer } from "@/components/medpath/Disclaimer";
import { FindingCard } from "@/components/medpath/FindingCard";
import { FullGraph, type GraphLayout } from "@/components/medpath/FullGraph";
import { HowItWorks } from "@/components/medpath/HowItWorks";
import { HowRelate } from "@/components/medpath/HowRelate";
import { MedPicker } from "@/components/medpath/MedPicker";
import { createMedpathClient, type MedpathClient } from "@/lib/medpath/client";
import type { Finding, MechanismEdge, Medicine } from "@/lib/medpath/contracts";
import { DEMO_LISTS } from "@/lib/medpath/demo-lists";
import { affectedBy, verdictFor } from "@/lib/medpath/say";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MedPath: find the hidden path between your medicines" },
      {
        name: "description",
        content:
          "Your medicines may be safe alone. Together, they may not be. MedPath traces the liver-enzyme path between them and shows it, running entirely in your browser.",
      },
      { property: "og:title", content: "MedPath: find the hidden path between your medicines" },
      {
        property: "og:description",
        content: "Drug A blocks the liver enzyme that clears Drug B. See the path, the sources and the Cypher behind it.",
      },
    ],
  }),
  component: Index,
});

const STORAGE_KEY = "medpath.list.v1";

const QUICK_ADD: { id: string; label: string }[] = [
  { id: "grapefruit_juice", label: "Grapefruit juice" },
  { id: "st_johns_wort", label: "St John's wort" },
  { id: "curcumin", label: "Turmeric" },
  { id: "tobacco_smoke", label: "Tobacco" },
  { id: "caffeine", label: "Coffee or tea" },
  { id: "melatonin", label: "Melatonin" },
];


function loadSaved(): Medicine[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (m): m is Medicine => !!m && typeof m.id === "string" && typeof m.name === "string" && Array.isArray(m.synonyms),
    );
  } catch {
    return [];
  }
}

type Status = "loading" | "ready" | "error";

const KIND_NOTE: Record<Medicine["kind"], string> = {
  drug: "",
  food: "food",
  supplement: "supplement",
  exposure: "exposure",
};

function Index() {
  const clientRef = useRef<MedpathClient | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [catalogCount, setCatalogCount] = useState<number | null>(null);
  const [meds, setMeds] = useState<Medicine[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState("");
  const [mechanismEdges, setMechanismEdges] = useState<MechanismEdge[]>([]);
  const [layout, setLayout] = useState<GraphLayout | null>(null);
  const [view, setView] = useState<"graph" | "answer">("graph");
  const hadFindings = useRef(false);
  const ticket = useRef(0);

  useEffect(() => {
    const client = createMedpathClient();
    clientRef.current = client;
    client.ready
      .then((info) => {
        setCatalogCount(info.catalogCount);
        setStatus("ready");
        fetch(`${import.meta.env.BASE_URL}graph-layout.json`)
          .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
          .then((l: GraphLayout) => setLayout(l))
          .catch((error: Error) => console.error("Could not load the graph layout:", error));
        client
          .graph()
          .then(setMechanismEdges)
          .catch((error: Error) => {
            console.error("Could not load the graph view:", error);
            setMechanismEdges([]);
          });
      })
      .catch((error: Error) => {
        setErrorMessage(error.message);
        setStatus("error");
      });
    setMeds(loadSaved());
    setHydrated(true);
    return () => {
      client.terminate();
      clientRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(meds));
    } catch {
      /* private mode: the list simply won't persist */
    }
  }, [meds, hydrated]);

  const idsKey = meds.map((m) => m.id).join(",");
  useEffect(() => {
    const client = clientRef.current;
    if (status !== "ready" || !client) return;
    const myTicket = ++ticket.current;
    if (meds.length < 2) {
      setFindings([]);
      setAnalyzing(false);
      setAnalysisError("");
      return;
    }
    setAnalyzing(true);
    setAnalysisError("");
    client
      .analyze(meds.map((m) => m.id))
      .then((result) => {
        if (myTicket !== ticket.current) return;
        setFindings(result);
        setAnalyzing(false);
      })
      .catch((error: Error) => {
        if (myTicket !== ticket.current) return;
        setFindings([]);
        setAnalysisError(error.message);
        setAnalyzing(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, status]);

  const search = useCallback((query: string) => clientRef.current!.search(query), []);
  const addMedicine = (medicine: Medicine) =>
    setMeds((current) => (current.some((m) => m.id === medicine.id) ? current : [...current, medicine]));
  const removeMedicine = (id: string) => setMeds((current) => current.filter((m) => m.id !== id));

  const findById = async (id: string): Promise<Medicine | undefined> => {
    const client = clientRef.current;
    if (!client) return undefined;
    const hits = await client.search(id.replace(/_/g, " "));
    return hits.find((m) => m.id === id);
  };

  const quickAdd = async (id: string) => {
    try {
      const found = await findById(id);
      if (found) addMedicine(found);
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : "Could not add that item.");
    }
  };

  const loadDemo = async (ids: string[]) => {
    try {
      const found = await Promise.all(ids.map(findById));
      setMeds(found.filter((m): m is Medicine => !!m));
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : "Could not load that list.");
    }
  };

  // Show the graph first. Switch to the answer the first time a list produces warnings.
  useEffect(() => {
    if (findings.length > 0 && !hadFindings.current) setView("answer");
    hadFindings.current = findings.length > 0;
  }, [findings.length]);

  const toggleById = (id: string) => {
    if (meds.some((m) => m.id === id)) removeMedicine(id);
    else void quickAdd(id);
  };

  const ready = status === "ready";
  const verdict = verdictFor(findings);
  const affected = affectedBy(findings);
  const highTone = verdict.tone === "high";
  const enzymeCount = new Set(mechanismEdges.map((e) => e.enzyme)).size;
  const stats = [
    { value: catalogCount ?? "--", label: "medicines, supplements and foods" },
    { value: enzymeCount || "--", label: "liver enzymes" },
    { value: mechanismEdges.length || "--", label: "sourced enzyme edges" },
    { value: "0", label: "servers or API keys" },
  ];
  const blocked = DEMO_LISTS.find((d) => d.id === "blocked-routes");

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="no-print border-b border-border bg-card">
        <div className="mx-auto max-w-[1180px] px-4 pb-8 pt-6">
          <nav className="flex items-center justify-between text-[15px]">
            <span className="flex items-center gap-2 font-bold tracking-[0.06em] text-primary">
              <Wrench className="size-[17px]" aria-hidden /> MEDPATH
            </span>
            <span className="flex gap-5 font-semibold text-muted-foreground">
              <a href="#how-it-works" className="hover:text-foreground">
                How it works
              </a>
              <a href="#relate" className="hover:text-foreground">
                How we use Relate
              </a>
            </span>
          </nav>
          <div className="mt-8 flex flex-col items-start gap-8 lg:flex-row lg:gap-12">
            <div className="flex-1">
              <h1 className="font-serif text-[34px] font-bold leading-[1.1] sm:text-[46px]">
                Your medicines may be safe alone. Together, they may not be.
              </h1>
              <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">
                MedPath traces how one medicine affects the enzymes that process another, uncovering hidden interaction risks that pairwise checks can miss.</p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                {blocked && (
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => {
                      void loadDemo(blocked.ids);
                      document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="inline-flex h-12 items-center rounded-full bg-primary px-6 text-base font-bold text-primary-foreground hover:opacity-90 disabled:opacity-60"
                  >
                    See how MedPath finds hidden risks
                  </button>
                )}
                <a
                  href="#workspace"
                  className="inline-flex h-12 items-center rounded-full border border-border bg-card px-6 text-base font-bold hover:border-primary"
                >
                  Check my medicine list
                </a>
              </div>
              <ul className="mt-5 flex flex-wrap gap-2">
                {["FDA + DDInter data", "Runs in your browser", "Your list never leaves your device", "No sign-up"].map(
                  (chip) => (
                    <li key={chip} className="rounded-full border border-border bg-card px-2.5 py-0.5 text-xs">
                      {chip}
                    </li>
                  ),
                )}
              </ul>
            </div>
            <div
              className="w-full shrink-0 rounded-[14px] border border-border bg-background p-5 lg:w-[340px]"
              aria-label="Example: clarithromycin blocks CYP3A4, which clears simvastatin"
            >
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                A path a pair lookup misses
              </p>
              <div className="flex items-center justify-between text-[13px] font-bold">
                <span className="rounded-full border border-border bg-card px-2.5 py-1">Clarithromycin</span>
                <span className="rounded-full border border-border bg-card px-2.5 py-1">Simvastatin</span>
              </div>
              <div className="mt-1 flex justify-between px-6 text-[11px] font-semibold">
                <span className="text-sev-high">blocks &#8600;</span>
                <span className="text-primary">&#8601; clears</span>
              </div>
              <div className="mx-auto mt-1 w-fit rounded-full bg-sev-high-soft px-3 py-1 text-[13px] font-bold text-sev-high">
                Liver enzyme CYP3A4
              </div>
              <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
                Simvastatin is cleared by CYP3A4. Clarithromycin blocks it, so simvastatin builds up.{" "}
                <b className="text-foreground">The enzyme in the middle is the explanation.</b>
              </p>
            </div>
          </div>
          <dl className="mt-8 grid grid-cols-2 gap-4 border-t border-border pt-6 sm:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label}>
                <dt className="sr-only">{s.label}</dt>
                <dd className="font-serif text-3xl font-bold text-primary">{s.value}</dd>
                <dd className="text-sm text-muted-foreground">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      <main id="workspace" className="mx-auto max-w-[1180px] scroll-mt-4 px-4 py-8">
        <div className="grid items-start gap-8 lg:grid-cols-[400px_minmax(0,1fr)]">
          <section
            aria-labelledby="list-heading"
            className="no-print rounded-[14px] border border-border bg-card p-5 lg:sticky lg:top-4"
          >
            <h2 id="list-heading" className="mb-4 font-serif text-[24px] font-bold">
              1. Your list
            </h2>
            {status === "error" ? (
              <div role="alert" className="rounded-xl border border-sev-high/30 bg-sev-high-soft p-4 text-sm">
                <p className="font-semibold text-sev-high">The interaction graph could not start.</p>
                <p className="mt-1 text-foreground/80">{errorMessage || "Unknown error."}</p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mt-3 inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                >
                  <RotateCcw className="size-4" aria-hidden /> Reload
                </button>
              </div>
            ) : (
              <MedPicker
                disabled={!ready}
                catalogCount={catalogCount}
                selectedIds={meds.map((m) => m.id)}
                search={search}
                onPick={addMedicine}
              />
            )}
            {status === "loading" && (
              <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground" role="status">
                <Loader2 className="size-4 animate-spin" aria-hidden /> Loading the interaction graph...
              </p>
            )}

            {meds.length > 0 && (
              <div className="mt-4">
                <ul className="flex flex-wrap gap-2 text-[14px] font-semibold" aria-label="Medicines on your list">
                  {meds.map((m) => (
                    <li
                      key={m.id}
                      className="flex items-center gap-2 rounded-full border border-border bg-background py-1.5 pl-3 pr-1.5"
                    >
                      {m.name}
                      {KIND_NOTE[m.kind] && (
                        <span className="text-xs font-normal text-muted-foreground">{KIND_NOTE[m.kind]}</span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeMedicine(m.id)}
                        aria-label={`Remove ${m.name}`}
                        className="grid size-6 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <X className="size-3.5" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 flex items-center justify-between text-sm text-muted-foreground">
                  {meds.length} added
                  <button type="button" onClick={() => setMeds([])} className="underline-offset-2 hover:text-foreground hover:underline">
                    Clear
                  </button>
                </p>
              </div>
            )}

            {ready && (
              <div className="mt-4">
                <p className="mb-2 text-sm text-muted-foreground">Common foods &amp; supplements</p>
                <div className="flex flex-wrap gap-2 text-sm">
                  {QUICK_ADD.filter((q) => !meds.some((m) => m.id === q.id)).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => quickAdd(q.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-dashed border-primary px-3 py-1 font-semibold text-primary hover:bg-primary/10"
                    >
                      <Plus className="size-3.5" aria-hidden />
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {ready && (
              <div className="mt-5 border-t border-border pt-4">
                <p className="mb-2 text-sm text-muted-foreground">No list handy? Try one:</p>
                <ul className="flex flex-col gap-1.5">
                  {DEMO_LISTS.map((demo) => (
                    <li key={demo.id}>
                      <button
                        type="button"
                        onClick={() => loadDemo(demo.ids)}
                        className="w-full rounded-lg border border-transparent px-2 py-1.5 text-left text-sm hover:border-border hover:bg-background"
                      >
                        <span className="font-semibold text-primary">{demo.label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section aria-labelledby="results-heading" aria-live="polite" className="min-w-0">
            <h2 id="results-heading" className="mb-5 font-serif text-[24px] font-bold">
              2. What MedPath found
            </h2>
            <div role="tablist" aria-label="Result view" className="no-print mb-4 inline-flex rounded-full border border-border bg-card p-1 text-sm font-semibold">
              {(
                [
                  ["graph", "The graph"],
                  ["answer", findings.length > 0 ? `Answer (${findings.length})` : "Answer"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={view === key}
                  onClick={() => setView(key)}
                  className={`rounded-full px-4 py-1.5 ${view === key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {view === "graph" && (
              <div className="no-print">
                {layout && mechanismEdges.length > 0 ? (
                  <FullGraph edges={mechanismEdges} layout={layout} listIds={meds.map((m) => m.id)} onToggle={toggleById} />
                ) : (
                  <p className="flex items-center gap-2 rounded-[14px] border border-border bg-card p-6 text-sm text-muted-foreground" role="status">
                    <Loader2 className="size-4 animate-spin" aria-hidden /> Drawing the graph...
                  </p>
                )}
                <p className="mt-3 text-sm text-muted-foreground">
                  This is the graph MedPath reasons over, stored in Relate. Click any dot to add it to your list; its
                  edges light up. Two medicines are risky together when a path joins them through an enzyme.
                </p>
              </div>
            )}
            <div hidden={view === "graph"}>
            {meds.length < 2 && (
              <div className="rounded-[14px] border border-dashed border-border bg-card/60 p-8 text-center">
                <p className="font-serif text-xl font-semibold">
                  {meds.length === 0 ? "Your answer appears here." : "Add one more to compare."}
                </p>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                  {meds.length === 0
                    ? "Add two or more medicines on the left, or try an example. Each warning comes with the path behind it."
                    : "Interactions are only found between items on the list."}
                </p>
              </div>
            )}
            {meds.length >= 2 && analyzing && findings.length === 0 && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                <Loader2 className="size-4 animate-spin" aria-hidden /> Checking paths...
              </p>
            )}
            {analysisError && (
              <p role="alert" className="rounded-[14px] border border-sev-high/30 bg-sev-high-soft p-4 text-sm">
                Something went wrong while checking this list: {analysisError}
              </p>
            )}
            {meds.length >= 2 && !analyzing && !analysisError && findings.length === 0 && (
              <div className="rounded-[14px] border border-border bg-card p-6">
                <p className="flex items-center gap-2 font-semibold">
                  <ShieldCheck className="size-5 text-primary" aria-hidden />
                  No interaction paths found for this list.
                </p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  That only means nothing matched in this dataset of liver-enzyme and DDInter interactions. It does not
                  mean the combination is safe. Ask your pharmacist.
                </p>
              </div>
            )}

            {findings.length > 0 && (
              <>
                <div
                  className={`rounded-[14px] border-l-[6px] px-6 py-6 ${
                    highTone ? "border-sev-high bg-sev-high-soft" : "border-sev-moderate bg-sev-moderate-soft"
                  }`}
                >
                  <div className="flex flex-col items-start gap-4 sm:flex-row sm:gap-6">
                    <div className="flex-1">
                      <p
                        className={`mb-3 flex items-center gap-2 text-[13px] font-bold uppercase tracking-[0.12em] ${
                          highTone ? "text-sev-high" : "text-sev-moderate"
                        }`}
                      >
                        <AlertTriangle className="size-4" aria-hidden />
                        {verdict.eyebrow}
                      </p>
                      <p className="font-serif text-[30px] font-bold leading-[1.12] sm:text-[34px]">{verdict.headline}</p>
                      <p className="mt-3 text-[15px] font-bold">Don&apos;t stop any medicine on your own.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="no-print mt-1 inline-flex shrink-0 items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-sm font-semibold hover:border-primary"
                    >
                      <Printer className="size-4" aria-hidden /> Print for the pharmacist
                    </button>
                  </div>
                  <p className="mb-2 mt-5 text-[13px] font-bold">Who&apos;s affected</p>
                  <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {affected.slice(0, 6).map((a) => (
                      <li key={a.id} className="rounded-lg bg-card px-4 py-3">
                        <p className="text-[15px] font-bold">{a.name}</p>
                        <p
                          className={`text-[13px] font-semibold ${
                            a.severity === "high" ? "text-sev-high" : "text-sev-moderate"
                          }`}
                        >
                          {a.note}
                        </p>
                      </li>
                    ))}
                  </ul>
                  {affected.length > 6 && (
                    <p className="mt-2 text-xs text-muted-foreground">and {affected.length - 6} more in the warnings below.</p>
                  )}
                </div>
                <p className="mb-3 mt-8 text-[15px] font-semibold">Warnings ({findings.length})</p>
                <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                  {findings.map((finding, index) => (
                    <FindingCard key={finding.id} finding={finding} defaultOpen={index === 0} />
                  ))}
                </ul>
              </>
            )}
            </div>
            <div className="mt-6">
              <Disclaimer />
            </div>
          </section>
        </div>
      </main>

      <HowItWorks />
      <HowRelate edges={mechanismEdges} listIds={meds.map((m) => m.id)} catalogCount={catalogCount} layout={layout} />

      <footer className="no-print border-t border-border bg-card">
        <div className="mx-auto max-w-[1180px] space-y-2 px-4 py-6 text-xs leading-relaxed text-muted-foreground">
          <p>
            Data:{" "}
            <a
              className="underline"
              href="https://www.fda.gov/drugs/drug-interactions-labeling/drug-development-and-drug-interactions-table-substrates-inhibitors-and-inducers"
              target="_blank"
              rel="noreferrer noopener"
            >
              FDA table of substrates, inhibitors and inducers
            </a>{" "}
            and{" "}
            <a className="underline" href="https://ddinter.scbdd.com/" target="_blank" rel="noreferrer noopener">
              DDInter
            </a>{" "}
            (CC BY-NC-SA 4.0). Graph engine: Relate by Neo4j, compiled to WebAssembly.
          </p>
          <p>Informational only, not medical advice. Out of scope: dosing, kidney or liver adjustment, pharmacogenomics, and effects such as QT prolongation.</p>
        </div>
      </footer>
    </div>
  );
}
