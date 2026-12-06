import { useMemo, useState } from "react";
import type { MechanismEdge, PairEdge } from "@/lib/medpath/contracts";

export interface GraphLayout {
  width: number;
  height: number;
  enzymes: Record<string, [number, number]>;
  drugs: Record<string, [number, number]>;
}

interface Props {
  edges: MechanismEdge[];
  /** Optional DDInter drug-pair edges, drawn faintly behind the enzyme edges to show how connected the data is. */
  pairs?: PairEdge[];
  layout: GraphLayout;
  /** Medicine ids on the user's list. Their edges are drawn bold and everything else fades. */
  listIds: string[];
  /** Click a medicine to add it to (or remove it from) the list. */
  onToggle?: (id: string) => void;
  className?: string;
  /** CSS height of the drawing. The default fits the first screen; pass "auto" to use the natural aspect ratio. */
  svgHeight?: string;
}

const REL_COLOUR = { INHIBITS: "#dc2626", INDUCES: "#d97706", SUBSTRATE_OF: "#64748b" } as const;
const KIND_COLOUR = {
  drug: "#0f6b6b",
  food: "#b45309",
  supplement: "#7c3aed",
  exposure: "#475569",
} as const;
const LABELLED = 26; // always label this many of the best-connected medicines

/** The whole mechanism layer of the Relate graph: every medicine and the enzymes that clear or are changed by it. */
export function FullGraph({ edges, pairs, layout, listIds, onToggle, className, svgHeight = "clamp(440px, calc(100vh - 290px), 860px)" }: Props) {
  const [hover, setHover] = useState<string | null>(null);
  const onList = useMemo(() => new Set(listIds), [listIds]);

  const info = useMemo(() => {
    const byDrug = new Map<string, { name: string; kind: string; degree: number }>();
    for (const e of edges) {
      const current = byDrug.get(e.id) ?? { name: e.name, kind: e.kind, degree: 0 };
      current.degree += 1;
      byDrug.set(e.id, current);
    }
    const top = new Set(
      [...byDrug.entries()]
        .sort((a, b) => b[1].degree - a[1].degree || a[1].name.localeCompare(b[1].name))
        .slice(0, LABELLED)
        .map(([id]) => id),
    );
    return { byDrug, top };
  }, [edges]);

  const touched = useMemo(() => {
    const enzymes = new Set<string>();
    for (const e of edges) if (onList.has(e.id)) enzymes.add(e.enzyme);
    return enzymes;
  }, [edges, onList]);

  // Crop the drawing to where the nodes are, so the graph fills the panel instead of floating in it.
  const box = useMemo(() => {
    const points = [...Object.values(layout.drugs), ...Object.values(layout.enzymes)];
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    const x0 = Math.max(0, Math.min(...xs) - 60);
    const y0 = Math.max(0, Math.min(...ys) - 24);
    return { x: x0, y: y0, w: Math.min(layout.width, Math.max(...xs) + 90) - x0, h: Math.min(layout.height, Math.max(...ys) + 28) - y0 };
  }, [layout]);
  const drawnPairs = useMemo(
    () => (pairs ?? []).filter((e) => layout.drugs[e.a] && layout.drugs[e.b]),
    [pairs, layout],
  );
  const pairPaths = useMemo(() => {
    const out = { Major: "", Moderate: "", Minor: "" };
    for (const e of drawnPairs) {
      const from = layout.drugs[e.a]!;
      const to = layout.drugs[e.b]!;
      out[e.level] += `M${from[0]} ${from[1]}L${to[0]} ${to[1]}`;
    }
    return out;
  }, [drawnPairs, layout]);
  const pairHighlight = useMemo(() => {
    let d = "";
    for (const e of drawnPairs) {
      const both = onList.has(e.a) && onList.has(e.b);
      const touch = hover !== null && (e.a === hover || e.b === hover);
      if (!both && !touch) continue;
      const from = layout.drugs[e.a]!;
      const to = layout.drugs[e.b]!;
      d += `M${from[0]} ${from[1]}L${to[0]} ${to[1]}`;
    }
    return d;
  }, [drawnPairs, layout, onList, hover]);
  const anyList = onList.size > 0;
  const hoverEdges = hover ? edges.filter((e) => e.id === hover || e.enzyme === hover) : [];
  const hovered = new Set(hoverEdges.map((e) => e.id));
  const stats = {
    medicines: info.byDrug.size,
    enzymes: Object.keys(layout.enzymes).length,
    edges: edges.length,
  };

  return (
    <figure className={className}>
      <svg
        viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
        role="img"
        aria-label={`The Relate graph: ${stats.medicines} medicines, supplements and foods linked to ${stats.enzymes} liver enzymes by ${stats.edges} edges.`}
        className="w-full rounded-[14px] border border-border bg-card"
        style={{ height: svgHeight }}
      >
        {drawnPairs.length > 0 && (
          <g fill="none" stroke="#6d28d9" strokeWidth={0.5}>
            {/* One path per severity instead of thousands of <line> elements: the page stays fast. */}
            {(["Minor", "Moderate", "Major"] as const).map((level) => (
              <path
                key={level}
                d={pairPaths[level]}
                opacity={(level === "Major" ? 0.17 : level === "Moderate" ? 0.1 : 0.055) * (anyList || hover !== null ? 0.4 : 1)}
              />
            ))}
            {pairHighlight.length > 0 && (
              <path d={pairHighlight} strokeWidth={1.6} opacity={0.8} />
            )}
          </g>
        )}
        <g>
          {edges.map((e, i) => {
            const from = layout.drugs[e.id];
            const to = layout.enzymes[e.enzyme];
            if (!from || !to) return null;
            const mine = onList.has(e.id);
            const focus = hover !== null && (e.id === hover || e.enzyme === hover);
            const bold = mine || focus;
            const dim = (anyList || hover !== null) && !bold;
            return (
              <line
                key={`${e.id}-${e.rel}-${e.enzyme}-${i}`}
                x1={from[0]}
                y1={from[1]}
                x2={to[0]}
                y2={to[1]}
                stroke={REL_COLOUR[e.rel]}
                strokeWidth={bold ? 2.4 : 0.9}
                strokeDasharray={e.rel === "SUBSTRATE_OF" ? "4 3" : undefined}
                opacity={bold ? 0.95 : dim ? 0.06 : 0.3}
              />
            );
          })}
        </g>
        <g>
          {Object.entries(layout.drugs).map(([id, [x, y]]) => {
            const d = info.byDrug.get(id);
            if (!d) return null;
            const mine = onList.has(id);
            const focus = hover === id || hovered.has(id);
            const dim = (anyList || hover !== null) && !mine && !focus;
            const label = mine || hover === id || (info.top.has(id) && !dim);
            return (
              <g
                key={id}
                onMouseEnter={() => setHover(id)}
                onMouseLeave={() => setHover(null)}
                onClick={() => onToggle?.(id)}
                className={onToggle ? "cursor-pointer" : undefined}
                opacity={dim ? 0.25 : 1}
              >
                <circle cx={x} cy={y} r={mine ? 6.5 : 4 + Math.min(d.degree, 4) * 0.4} fill={KIND_COLOUR[d.kind as keyof typeof KIND_COLOUR] ?? KIND_COLOUR.drug} stroke={mine ? "#16232a" : "#fff"} strokeWidth={mine ? 2 : 0.8}>
                  <title>{`${d.name}${onToggle ? (mine ? " (click to remove)" : " (click to add)") : ""}`}</title>
                </circle>
                {label && (
                  <text
                    x={x > layout.width - 130 ? x - 8 : x + 8}
                    textAnchor={x > layout.width - 130 ? "end" : "start"}
                    y={y + 3.5}
                    fontSize={mine ? 15 : 12}
                    fontWeight={mine ? 700 : 500}
                    fill="#16232a"
                    style={{ paintOrder: "stroke", stroke: "#fff", strokeWidth: 3 }}
                    pointerEvents="none"
                  >
                    {d.name}
                  </text>
                )}
              </g>
            );
          })}
        </g>
        <g>
          {Object.entries(layout.enzymes).map(([name, [x, y]]) => {
            const active = touched.has(name) || hover === name;
            return (
              <g key={name} onMouseEnter={() => setHover(name)} onMouseLeave={() => setHover(null)}>
                <rect
                  x={x - 48}
                  y={y - 18}
                  width={96}
                  height={36}
                  rx={18}
                  fill={active ? "#0f6b6b" : "#e6f1f1"}
                  stroke="#0f6b6b"
                  strokeWidth={active ? 0 : 1.5}
                />
                <text x={x} y={y + 6} textAnchor="middle" fontSize={17} fontWeight={700} fill={active ? "#fff" : "#0f6b6b"} pointerEvents="none">
                  {name}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>
          <b className="text-foreground">{stats.medicines}</b> medicines, supplements and foods &middot;{" "}
          <b className="text-foreground">{stats.enzymes}</b> enzymes &middot;{" "}
          <b className="text-foreground">{stats.edges}</b> enzyme edges
          {drawnPairs.length > 0 && (
            <>
              {" "}
              &middot; <b className="text-foreground">{drawnPairs.length.toLocaleString()}</b> DDInter pairs
            </>
          )}
        </span>
        <span className="flex items-center gap-1">
          <i className="inline-block h-0.5 w-5" style={{ background: REL_COLOUR.INHIBITS }} /> blocks
        </span>
        <span className="flex items-center gap-1">
          <i className="inline-block h-0.5 w-5" style={{ background: REL_COLOUR.INDUCES }} /> speeds up
        </span>
        <span className="flex items-center gap-1">
          <i className="inline-block w-5 border-t-2 border-dashed" style={{ borderColor: REL_COLOUR.SUBSTRATE_OF }} /> cleared by
        </span>
        {drawnPairs.length > 0 && (
          <span className="flex items-center gap-1">
            <i className="inline-block h-0.5 w-5" style={{ background: "#6d28d9", opacity: 0.5 }} /> DDInter pair
          </span>
        )}
        <span className="flex items-center gap-1">
          <i className="inline-block size-2 rounded-full" style={{ background: KIND_COLOUR.drug }} /> medicine
          <i className="ml-2 inline-block size-2 rounded-full" style={{ background: KIND_COLOUR.food }} /> food
          <i className="ml-2 inline-block size-2 rounded-full" style={{ background: KIND_COLOUR.supplement }} /> supplement
        </span>
      </figcaption>
    </figure>
  );
}
