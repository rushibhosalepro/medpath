import { useEffect, useState } from "react";
import type { GraphLayout } from "@/components/medpath/FullGraph";
import { createMedpathClient } from "./client";
import type { MechanismEdge, PairEdge } from "./contracts";

export interface CompleteGraph {
  status: "loading" | "ready" | "error";
  error: string;
  edges: MechanismEdge[];
  pairs: PairEdge[];
  layout: GraphLayout | null;
  catalogCount: number | null;
}

/** Starts its own Relate worker and reads the whole graph out of it. Browser only; the worker is stopped on unmount. */
export function useCompleteGraph(): CompleteGraph {
  const [state, setState] = useState<CompleteGraph>({
    status: "loading",
    error: "",
    edges: [],
    pairs: [],
    layout: null,
    catalogCount: null,
  });

  useEffect(() => {
    const client = createMedpathClient();
    let cancelled = false;
    (async () => {
      try {
        const info = await client.ready;
        const [edges, pairs, layout] = await Promise.all([
          client.graph(),
          client.pairs(),
          fetch(`${import.meta.env.BASE_URL}graph-layout.json`).then((r) => {
            if (!r.ok) throw new Error(`Could not load the graph layout (HTTP ${r.status}).`);
            return r.json() as Promise<GraphLayout>;
          }),
        ]);
        if (!cancelled) setState({ status: "ready", error: "", edges, pairs, layout, catalogCount: info.catalogCount });
      } catch (error) {
        if (!cancelled)
          setState((s) => ({ ...s, status: "error", error: error instanceof Error ? error.message : String(error) }));
      }
    })();
    return () => {
      cancelled = true;
      client.terminate();
    };
  }, []);

  return state;
}
