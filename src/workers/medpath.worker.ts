/// <reference lib="webworker" />
// The whole graph lives here: Relate WASM, in memory, in a dedicated worker. Nothing is sent to a server.
import init, { RelateDb } from "@relate/relate-wasm";
import wasmUrl from "@relate/relate-wasm/relate_bg.wasm?url";

import type { MechanismEdge, Medicine, PairEdge, WorkerRequest, WorkerResponse } from "../lib/medpath/contracts";
import { analyzeList, type QuerySet, type RunQuery } from "../lib/medpath/findings";
import r1 from "../../queries/r1-inhibition.cypher?raw";
import r2 from "../../queries/r2-induction.cypher?raw";
import r3 from "../../queries/r3-stacked-inhibitors.cypher?raw";
import r4 from "../../queries/r4-blocked-escape-routes.cypher?raw";
import r5 from "../../queries/r5-direct-interaction.cypher?raw";
import alternatives from "../../queries/safer-alternatives.cypher?raw";
import graphMechanisms from "../../queries/graph-mechanisms.cypher?raw";
import graphPairs from "../../queries/graph-pairs.cypher?raw";
import searchMedicines from "../../queries/search-medicines.cypher?raw";
import setMedList from "../../queries/set-med-list.cypher?raw";
import writeMedList from "../../queries/write-med-list.cypher?raw";

const queries: QuerySet = { setMedList, writeMedList, r1, r2, r3, r4, r5, alternatives };

const ctx = self as unknown as DedicatedWorkerGlobalScope;
let db: RelateDb | null = null;

const run: RunQuery = (cypher, params) => {
  if (!db) throw new Error("The database is not ready yet.");
  const envelope = JSON.parse(db.execute(cypher, params ? JSON.stringify(params) : null));
  if (envelope.error) throw new Error(String(envelope.error));
  return envelope.rows ?? [];
};

function post(message: WorkerResponse) {
  ctx.postMessage(message);
}

// Optional gzip copy of the module (made by scripts/compress-wasm.mjs): about 3x smaller than the raw .wasm.
const gzipped = Object.values(
  import.meta.glob("../generated/relate_bg.wasmgz", { query: "?url", import: "default", eager: true }),
)[0] as string | undefined;

async function loadWasm(): Promise<BufferSource | string> {
  if (gzipped && typeof DecompressionStream !== "undefined") {
    try {
      const response = await fetch(gzipped);
      if (response.ok && response.body) {
        const bytes = await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
        return bytes;
      }
    } catch {
      /* fall through to the plain module */
    }
  }
  return wasmUrl;
}

async function start() {
  // Start every download at once: the seed must not wait for the 7 MB module.
  const seedRequest = fetch(`${import.meta.env.BASE_URL}seed.json`);
  seedRequest.catch(() => undefined);
  await init({ module_or_path: await loadWasm() });
  const response = await seedRequest;
  if (!response.ok) throw new Error(`Could not load the medicine data (HTTP ${response.status}).`);
  const seed = (await response.json()) as {
    counts: { drugs: number; edges: number };
    statements: { cypher: string; params: Record<string, unknown> }[];
  };
  db = new RelateDb();
  for (const statement of seed.statements) run(statement.cypher, statement.params);
  post({ type: "ready", catalogCount: seed.counts.drugs, edgeCount: seed.counts.edges });
}

ctx.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const message = event.data;
  try {
    if (message.type === "init") {
      start().catch((error: unknown) =>
        post({ type: "error", message: error instanceof Error ? error.message : String(error) }),
      );
    } else if (message.type === "search") {
      const query = message.query.trim();
      const suggestions = query ? (run(searchMedicines, { query }) as Medicine[]) : [];
      post({ type: "search-results", requestId: message.requestId, suggestions });
    } else if (message.type === "graph") {
      post({ type: "graph", requestId: message.requestId, edges: run(graphMechanisms) as MechanismEdge[] });
    } else if (message.type === "pairs") {
      post({ type: "pairs", requestId: message.requestId, pairs: run(graphPairs) as PairEdge[] });
    } else if (message.type === "analyze") {
      post({ type: "findings", requestId: message.requestId, findings: analyzeList(run, queries, message.ids) });
    }
  } catch (error) {
    const requestId = "requestId" in message ? message.requestId : undefined;
    post({
      type: "error",
      message: error instanceof Error ? error.message : String(error),
      ...(requestId === undefined ? {} : { requestId }),
    });
  }
};
