import { useMemo, useState } from "react";
import type { MechanismEdge } from "@/lib/medpath/contracts";
import cypher from "../../../queries/graph-mechanisms.cypher?raw";

const ROW = 24;
const TOP = 14;
const W = 760;
const COL = { left: 10, mid: 320, right: 560 };
const NODE_W = { left: 200, mid: 120, right: 190 };
const LEVEL_ORDER: Record<string, number> = { strong: 0, sensitive: 0, moderate: 1, weak: 2 };

interface Props {
  edges: MechanismEdge[];
  /** Medicine ids on the user's list, drawn highlighted and listed first. */
  listIds: string[];
}

interface Row {
  id: string;
  name: string;
  rel: MechanismEdge["rel"];
  level: string;
  y: number;
}

/** One enzyme at a time: who blocks or speeds it up (left) and which medicines it clears (right). */
export function GraphExplorer({ edges, listIds }: Props) {
  const onList = useMemo(() => new Set(listIds), [listIds]);
  const enzymes = useMemo(() => [...new Set(edges.map((e) => e.enzyme))].sort(), [edges]);
  const defaultEnzyme = useMemo(() => {
    const score = new Map<string, number>();
    for (const e of edges) if (onList.has(e.id)) score.set(e.enzyme, (score.get(e.enzyme) ?? 0) + 1);
    const best = [...score.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    return best ?? (enzymes.includes("CYP3A4") ? "CYP3A4" : (enzymes[0] ?? ""));
  }, [edges, onList, enzymes]);
  const [picked, setPicked] = useState<string | null>(null);
  const enzyme = picked && enzymes.includes(picked) ? picked : defaultEnzyme;

  const { left, right, height } = useMemo(() => {
    const forEnzyme = edges.filter((e) => e.enzyme === enzyme);
    const order = (a: MechanismEdge, b: MechanismEdge) =>
      Number(onList.has(b.id)) - Number(onList.has(a.id)) ||
      (LEVEL_ORDER[a.level] ?? 3) - (LEVEL_ORDER[b.level] ?? 3) ||
      a.name.localeCompare(b.name);
    const place = (list: MechanismEdge[]): Row[] =>
      list.sort(order).map((e, i) => ({ id: e.id, name: e.name, rel: e.rel, level: e.level, y: TOP + 12 + i * ROW }));
    const left = place(forEnzyme.filter((e) => e.rel !== "SUBSTRATE_OF"));
    const right = place(forEnzyme.filter((e) => e.rel === "SUBSTRATE_OF"));
    return { left, right, height: Math.max(left.length, right.length, 3) * ROW + TOP + 24 };
  }, [edges, enzyme, onList]);

  // Keep the enzyme near the top so the fan of edges is visible without scrolling a long column.
  const midY = Math.min(height / 2, 120);
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {edges.length} enzyme edges, one enzyme at a time. Left: items that block (red) or speed up (amber) it, strongest
        first. Right: medicines it clears. Items on your list come first and are highlighted.
      </p>
      <div role="group" aria-label="Choose an enzyme" className="flex flex-wrap gap-2">
        {enzymes.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === enzyme}
            onClick={() => setPicked(name)}
            className={`rounded-full border px-3 py-1 text-sm font-semibold ${
              name === enzyme
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:border-primary"
            }`}
          >
            {name}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {enzyme}: {left.length} block or speed it up, {right.length} medicines cleared by it.
      </p>
      <div className="max-h-[36rem] overflow-auto rounded-xl border border-border bg-card">
        <svg
          viewBox={`0 0 ${W} ${height}`}
          width="100%"
          style={{ minWidth: 640 }}
          role="img"
          aria-label={`${enzyme}: ${left.length} items that block or speed it up and ${right.length} medicines it clears`}
        >
          {left.map((n) => {
            const mine = onList.has(n.id);
            const colour = n.rel === "INHIBITS" ? "#dc2626" : "#d97706";
            return (
              <g key={`a:${n.id}`}>
                <line
                  x1={COL.left + NODE_W.left}
                  y1={n.y - 4}
                  x2={COL.mid}
                  y2={midY}
                  stroke={colour}
                  strokeWidth={mine ? 2.4 : n.level === "strong" ? 1.4 : 0.8}
                  opacity={mine ? 0.95 : 0.35}
                >
                  <title>{`${n.name} ${n.rel === "INHIBITS" ? "blocks" : "speeds up"} ${enzyme} (${n.level})`}</title>
                </line>
                <text
                  x={COL.left + NODE_W.left}
                  y={n.y}
                  textAnchor="end"
                  dx={-4}
                  className={mine ? "fill-primary text-[12px] font-bold" : "fill-foreground text-[11px]"}
                >
                  {n.name} <tspan className="fill-muted-foreground text-[9px]">{n.level}</tspan>
                </text>
              </g>
            );
          })}
          {right.map((n) => {
            const mine = onList.has(n.id);
            return (
              <g key={`s:${n.id}`}>
                <line
                  x1={COL.right}
                  y1={n.y - 4}
                  x2={COL.mid + NODE_W.mid}
                  y2={midY}
                  stroke="#64748b"
                  strokeWidth={mine ? 2.4 : 0.8}
                  opacity={mine ? 0.95 : 0.3}
                >
                  <title>{`${enzyme} clears ${n.name} (${n.level})`}</title>
                </line>
                <text
                  x={COL.right}
                  y={n.y}
                  dx={4}
                  className={mine ? "fill-primary text-[12px] font-bold" : "fill-foreground text-[11px]"}
                >
                  {n.name} <tspan className="fill-muted-foreground text-[9px]">{n.level}</tspan>
                </text>
              </g>
            );
          })}
          <rect x={COL.mid} y={midY - 14} width={NODE_W.mid} height={28} rx={14} className="fill-primary" />
          <text
            x={COL.mid + NODE_W.mid / 2}
            y={midY + 5}
            textAnchor="middle"
            className="fill-primary-foreground text-[13px] font-semibold"
          >
            {enzyme}
          </text>
        </svg>
      </div>
      <details className="rounded-lg border border-border bg-card p-3 text-sm">
        <summary className="cursor-pointer font-medium">Cypher used</summary>
        <pre className="mt-2 overflow-x-auto rounded bg-muted p-3 text-xs">{cypher.trim()}</pre>
      </details>
    </div>
  );
}
