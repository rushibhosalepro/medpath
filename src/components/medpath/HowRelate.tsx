import { Bot, Database, Globe } from "lucide-react";
import type { MechanismEdge, PairEdge } from "@/lib/medpath/contracts";
import graphMechanisms from "../../../queries/graph-mechanisms.cypher?raw";
import graphPairs from "../../../queries/graph-pairs.cypher?raw";
import r1 from "../../../queries/r1-inhibition.cypher?raw";
import r4 from "../../../queries/r4-blocked-escape-routes.cypher?raw";
import { FullGraph, type GraphLayout } from "./FullGraph";

const WAYS = [
  {
    icon: Database,
    title: "One file you can open",
    mode: "Mode: single file",
    body: "The curated graph is committed as data/medpath.rl. Judges can inspect it with the Relate CLI, hand it to an agent, or rebuild it from the CSVs.",
    code: 'relate -d data/medpath.rl "MATCH (d:Drug) RETURN count(d)"',
  },
  {
    icon: Globe,
    title: "In your browser, no server",
    mode: "Relate WebAssembly",
    body: "@relate/relate-wasm runs in a Web Worker, replays the seed exported from the same CSVs, and writes your list as a MedList subgraph. Your medicines never leave the device.",
    code: "public/seed.json  ->  RelateDb.execute(cypher)",
  },
  {
    icon: Bot,
    title: "Ready for agents",
    mode: "Relate MCP",
    body: "The same file is served to Claude Code, Cursor or any MCP client, which gets explainable paths instead of guessing. Tools: get_schema and read_cypher.",
    code: "relate serve --database data/medpath.rl --mcp 7475 --read-only",
  },
];

interface Props {
  edges: MechanismEdge[];
  pairs: PairEdge[];
  listIds: string[];
  catalogCount: number | null;
  layout: GraphLayout | null;
}

export function HowRelate({ edges, pairs, listIds, catalogCount, layout }: Props) {
  const enzymes = new Set(edges.map((e) => e.enzyme)).size;
  return (
    <section id="relate" aria-labelledby="relate-heading" className="scroll-mt-6 border-t border-border">
      <div className="mx-auto max-w-[1180px] px-4 py-14">
        <h2 id="relate-heading" className="font-serif text-[30px] font-bold">
          How we use Relate
        </h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          The graph is the product, not a decoration. Every warning is a path that a Cypher query returns, and the
          same graph is reachable three ways.
        </p>
        {layout && edges.length > 0 && (
          <div className="mt-8">
            <FullGraph edges={edges} pairs={pairs} layout={layout} listIds={listIds} svgHeight="auto" />
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
              The complete graph, read from the Relate store: every medicine, the enzymes that clear or are changed by
              it, and (in purple) the pairs DDInter lists directly between these medicines. The store holds{" "}
              {pairs.length.toLocaleString()} such pairs; the rest involve drugs with no enzyme data. Hover a dot to see
              its connections, or click it to add it to your list.
            </p>
            <details className="mt-3 rounded-lg border border-border bg-card p-3 text-sm">
              <summary className="cursor-pointer font-medium">Cypher used to draw it</summary>
              <pre className="mt-2 overflow-x-auto rounded bg-muted p-3 text-xs">{graphMechanisms.trim()}</pre>
              <pre className="mt-2 overflow-x-auto rounded bg-muted p-3 text-xs">{graphPairs.trim()}</pre>
            </details>
          </div>
        )}
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {WAYS.map((way) => (
            <li key={way.title} className="flex flex-col rounded-[14px] border border-border bg-card p-5">
              <way.icon className="size-6 text-primary" aria-hidden />
              <p className="mt-3 text-xs font-bold uppercase tracking-wider text-primary">{way.mode}</p>
              <h3 className="mt-1 text-lg font-bold">{way.title}</h3>
              <p className="mt-1 flex-1 text-[15px] leading-relaxed text-muted-foreground">{way.body}</p>
              <code className="mt-3 block overflow-x-auto rounded-lg bg-muted px-3 py-2 text-xs">{way.code}</code>
            </li>
          ))}
        </ul>

        <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_1.2fr]">
          <div className="min-w-0">
            <h3 className="font-serif text-xl font-bold">What the graph models</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
              {catalogCount ?? "Dozens of"} medicines, supplements and foods, {enzymes || 7} liver enzymes and{" "}
              {edges.length || 100} FDA-sourced edges between them. Each edge keeps its strength and its source URL.
            </p>
            <pre className="mt-3 overflow-x-auto rounded-lg bg-foreground p-4 text-xs leading-relaxed text-background">
              <code>{`(:Drug)-[:INHIBITS {strength}]->(:Enzyme)
(:Drug)-[:INDUCES {strength}]->(:Enzyme)
(:Drug)-[:SUBSTRATE_OF {sensitivity}]->(:Enzyme)
(:Drug)-[:INTERACTS_WITH {level}]->(:Drug)   // DDInter
(:Drug)-[:IN_CLASS]->(:AtcClass)
(:MedList)-[:TAKES]->(:Drug)                 // written at runtime`}</code>
            </pre>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              The hidden path is two hops: <b className="text-foreground">Drug A &rarr; Enzyme &larr; Drug B</b>. A pair
              table stores A and B. It cannot store the enzyme between them, so it cannot say why, and it cannot see
              that two other drugs together close every exit.
            </p>
          </div>
          <div className="min-w-0 space-y-4">
            <div>
              <p className="mb-1 text-sm font-bold">The hidden path (R1)</p>
              <pre className="max-h-56 overflow-auto rounded-lg bg-foreground p-4 text-xs leading-relaxed text-background">
                <code>{r1.trim()}</code>
              </pre>
            </div>
            <div>
              <p className="mb-1 text-sm font-bold">The blocked escape route (R4)</p>
              <pre className="max-h-56 overflow-auto rounded-lg bg-foreground p-4 text-xs leading-relaxed text-background">
                <code>{r4.trim()}</code>
              </pre>
            </div>
            <p className="text-sm text-muted-foreground">
              These are the exact files in <code>queries/</code>. The app, the Python tests and the MCP server all run
              them unchanged.
            </p>
          </div>
        </div>

      </div>
    </section>
  );
}
