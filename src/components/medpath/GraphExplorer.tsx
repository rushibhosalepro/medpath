import { useMemo, useState } from "react";
import type { MechanismEdge } from "@/lib/medpath/contracts";
import cypher from "../../../queries/graph-mechanisms.cypher?raw";

const ROW = 20;
const TOP = 34;
const W = 760;
const COL = { left: 10, mid: 320, right: 560 };
const NODE_W = { left: 190, mid: 110, right: 190 };

interface Props {
  edges: MechanismEdge[];
  /** Medicine ids on the user's list, drawn highlighted. */
  listIds: string[];
}

interface Placed {
  key: string;
  label: string;
  y: number;
}

/** The whole mechanism graph: who acts on an enzyme (left), the enzymes (middle), who it clears (right). */
export function GraphExplorer({ edges, listIds }: Props) {
  const [focus, setFocus] = useState<string | null>(null);
  const onList = useMemo(() => new Set(listIds), [listIds]);

  const layout = useMemo(() => {
    const enzymes = [...new Set(edges.map((e) => e.enzyme))].sort();
    const acts = edges.filter((e) => e.rel !== "SUBSTRATE_OF");
    const subs = edges.filter((e) => e.rel === "SUBSTRATE_OF");
    const names = (list: MechanismEdge[]) =>
      [...new Map(list.map((e) => [e.id, e.name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
    const place = (items: [string, string][], prefix: string): Placed[] =>
      items.map(([id, label], i) => ({ key: `${prefix}:${id}`, label, y: TOP + i * ROW }));
    const left = place(names(acts), "a");
    const right = place(names(subs), "s");
    const height = Math.max(left.length, right.length) * ROW + TOP + 10;
    const mid: Placed[] = enzymes.map((name, i) => ({
      key: `e:${name}`,
      label: name,
      y: TOP + ((i + 0.5) * (height - TOP - 10)) / enzymes.length,
    }));
    return { left, mid, right, height, byKey: new Map([...left, ...mid, ...right].map((n) => [n.key, n])) };
  }, [edges]);

  const lines = edges.map((e) => {
    const drugKey = `${e.rel === "SUBSTRATE_OF" ? "s" : "a"}:${e.id}`;
    const from = layout.byKey.get(drugKey)!;
    const to = layout.byKey.get(`e:${e.enzyme}`)!;
    const substrate = e.rel === "SUBSTRATE_OF";
    const x1 = substrate ? COL.right : COL.left + NODE_W.left;
    const x2 = substrate ? COL.mid + NODE_W.mid : COL.mid;
    const active = focus ? focus === `e:${e.enzyme}` : false;
    const mine = onList.has(e.id);
    return { e, key: `${drugKey}>${e.enzyme}`, x1, y1: from.y, x2, y2: to.y, active, mine, substrate };
  });
  const anyMine = lines.some((l) => l.mine);

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Every medicine-to-enzyme edge in the graph ({edges.length} edges). Left: items that block (red) or speed up
        (amber) an enzyme. Right: medicines that enzyme clears. Click an enzyme to isolate it. Items on your list are
        highlighted.
      </p>
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <svg
          viewBox={`0 0 ${W} ${layout.height}`}
          width="100%"
          style={{ minWidth: 640 }}
          role="img"
          aria-label="Graph of medicines, the liver enzymes that clear them, and the items that block or speed up those enzymes"
        >
          <text x={COL.left} y={18} className="fill-muted-foreground text-[11px] font-semibold">
            Blocks or speeds up
          </text>
          <text x={COL.mid} y={18} className="fill-muted-foreground text-[11px] font-semibold">
            Enzyme
          </text>
          <text x={COL.right} y={18} className="fill-muted-foreground text-[11px] font-semibold">
            Cleared by that enzyme
          </text>
          {lines.map((l) => {
            const dim = focus ? !l.active : anyMine && !l.mine;
            const colour = l.substrate ? "#64748b" : l.e.rel === "INHIBITS" ? "#dc2626" : "#d97706";
            return (
              <line
                key={l.key}
                x1={l.x1}
                y1={l.y1 - 4}
                x2={l.x2}
                y2={l.y2}
                stroke={colour}
                strokeWidth={l.mine || l.active ? 2.2 : 1}
                opacity={dim ? 0.08 : l.mine || l.active ? 0.95 : 0.4}
              >
                <title>{`${l.e.name} ${l.e.rel.replace("_", " ").toLowerCase()} ${l.e.enzyme} (${l.e.level})`}</title>
              </line>
            );
          })}
          {[...layout.left, ...layout.right].map((n) => {
            const id = n.key.slice(2);
            const side = n.key[0] === "a" ? "left" : "right";
            const touching = focus
              ? lines.some((l) => l.active && `${l.substrate ? "s" : "a"}:${l.e.id}` === n.key)
              : true;
            const mine = onList.has(id);
            return (
              <text
                key={n.key}
                x={side === "left" ? COL.left + NODE_W.left : COL.right}
                y={n.y}
                textAnchor={side === "left" ? "end" : "start"}
                dx={side === "left" ? -4 : 4}
                opacity={touching ? 1 : 0.2}
                className={mine ? "fill-primary text-[12px] font-bold" : "fill-foreground text-[11px]"}
              >
                {n.label}
              </text>
            );
          })}
          {layout.mid.map((n) => {
            const selected = focus === n.key;
            return (
              <g
                key={n.key}
                role="button"
                tabIndex={0}
                aria-pressed={selected}
                aria-label={`${n.label}, show only its edges`}
                className="cursor-pointer"
                onClick={() => setFocus(selected ? null : n.key)}
                onKeyDown={(ev) => {
                  if (ev.key === "Enter" || ev.key === " ") {
                    ev.preventDefault();
                    setFocus(selected ? null : n.key);
                  }
                }}
              >
                <rect
                  x={COL.mid}
                  y={n.y - 11}
                  width={NODE_W.mid}
                  height={22}
                  rx={11}
                  className={selected ? "fill-primary" : "fill-accent stroke-border"}
                />
                <text
                  x={COL.mid + NODE_W.mid / 2}
                  y={n.y + 4}
                  textAnchor="middle"
                  className={selected ? "fill-primary-foreground text-[12px] font-semibold" : "fill-foreground text-[12px] font-semibold"}
                >
                  {n.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <details className="rounded-lg border border-border bg-card p-3 text-sm">
        <summary className="cursor-pointer font-medium">Cypher used</summary>
        <pre className="mt-2 overflow-x-auto rounded bg-muted p-3 text-xs">{cypher.trim()}</pre>
      </details>
    </div>
  );
}
