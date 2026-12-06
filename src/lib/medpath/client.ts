import type { Finding, MechanismEdge, Medicine, PairEdge, WorkerRequest, WorkerResponse } from "./contracts";

export interface MedpathClient {
  ready: Promise<{ catalogCount: number; edgeCount: number }>;
  search(query: string): Promise<Medicine[]>;
  analyze(ids: string[]): Promise<Finding[]>;
  graph(): Promise<MechanismEdge[]>;
  pairs(): Promise<PairEdge[]>;
  terminate(): void;
}

/** Starts the graph worker. Browser only: never call during server rendering. */
export function createMedpathClient(): MedpathClient {
  const worker = new Worker(new URL("../../workers/medpath.worker.ts", import.meta.url), { type: "module" });
  let nextId = 1;
  const pending = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void }>();
  let resolveReady!: (value: { catalogCount: number; edgeCount: number }) => void;
  let rejectReady!: (error: Error) => void;
  const ready = new Promise<{ catalogCount: number; edgeCount: number }>((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });
  ready.catch(() => undefined);

  worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
    const message = event.data;
    if (message.type === "ready") resolveReady({ catalogCount: message.catalogCount, edgeCount: message.edgeCount });
    else if (message.type === "error") {
      const error = new Error(message.message);
      if (message.requestId !== undefined) {
        pending.get(message.requestId)?.reject(error);
        pending.delete(message.requestId);
      } else rejectReady(error);
    } else {
      pending
        .get(message.requestId)
        ?.resolve(
          message.type === "findings" ? message.findings : message.type === "graph"
            ? message.edges
            : message.type === "pairs"
              ? message.pairs
              : message.suggestions,
        );
      pending.delete(message.requestId);
    }
  };
  worker.onerror = (event) => rejectReady(new Error(event.message || "The graph worker failed to start."));

  const send = <T>(build: (requestId: number) => WorkerRequest): Promise<T> =>
    ready.then(
      () =>
        new Promise<T>((resolve, reject) => {
          const requestId = nextId++;
          pending.set(requestId, { resolve, reject });
          worker.postMessage(build(requestId));
        }),
    );

  worker.postMessage({ type: "init" } satisfies WorkerRequest);

  return {
    ready,
    search: (query) => send<Medicine[]>((requestId) => ({ type: "search", requestId, query })),
    analyze: (ids) => send<Finding[]>((requestId) => ({ type: "analyze", requestId, ids })),
    graph: () => send<MechanismEdge[]>((requestId) => ({ type: "graph", requestId })),
    pairs: () => send<PairEdge[]>((requestId) => ({ type: "pairs", requestId })),
    terminate: () => worker.terminate(),
  };
}
