import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, Loader2 } from "lucide-react";
import { FullGraph } from "@/components/medpath/FullGraph";
import { useCompleteGraph } from "@/lib/medpath/use-graph";
import graphMechanisms from "../../queries/graph-mechanisms.cypher?raw";
import graphPairs from "../../queries/graph-pairs.cypher?raw";

export const Route = createFileRoute("/graph")({
  head: () => ({
    meta: [
      { title: "The complete MedPath graph" },
      {
        name: "description",
        content:
          "Every medicine, the liver enzymes that clear it, and every DDInter drug pair, read from the Relate store and drawn in your browser.",
      },
      { property: "og:title", content: "The complete MedPath graph" },
      { property: "og:description", content: "Medicines, liver enzymes and drug pairs in one Relate graph." },
    ],
  }),
  component: GraphPage,
});

function GraphPage() {
  const graph = useCompleteGraph();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto max-w-[1500px] px-4 py-6">
        <Link to="/" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Back to MedPath
        </Link>
        <h1 className="mt-3 font-serif text-[30px] font-bold leading-tight sm:text-[38px]">
          The complete MedPath graph
        </h1>
        <p className="mt-1 max-w-3xl text-[15px] text-muted-foreground">
          Everything in the Relate store that MedPath reasons over. Each dot is a medicine, supplement or food. Each
          pill is a liver enzyme. Red lines block an enzyme, amber lines speed it up, dashed lines show which enzyme
          clears the item, and the purple haze is every drug pair DDInter lists directly.
        </p>
        <div className="mt-5">
          {graph.status === "error" ? (
            <p role="alert" className="rounded-[14px] border border-sev-high/30 bg-sev-high-soft p-4 text-sm">
              The graph could not load: {graph.error}
            </p>
          ) : graph.layout && graph.edges.length > 0 ? (
            <FullGraph
              edges={graph.edges}
              pairs={graph.pairs}
              layout={graph.layout}
              listIds={[]}
              svgHeight="max(560px, calc(100vh - 230px))"
            />
          ) : (
            <p className="flex items-center gap-2 rounded-[14px] border border-border bg-card p-6 text-sm text-muted-foreground" role="status">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Reading the graph from Relate...
            </p>
          )}
        </div>
        <details className="mt-4 rounded-lg border border-border bg-card p-3 text-sm">
          <summary className="cursor-pointer font-medium">Cypher used to draw it</summary>
          <pre className="mt-2 overflow-x-auto rounded bg-muted p-3 text-xs">{graphMechanisms.trim()}</pre>
          <pre className="mt-2 overflow-x-auto rounded bg-muted p-3 text-xs">{graphPairs.trim()}</pre>
        </details>
      </main>
    </div>
  );
}
