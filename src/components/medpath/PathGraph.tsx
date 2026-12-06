import type { Finding } from "@/lib/medpath/contracts";

interface Node {
  key: string;
  label: string;
  x: number;
  y: number;
  w: number;
  type: "drug" | "enzyme" | "victim";
}

const ROW = 52;
const PAD = 28;

function place(labels: { key: string; label: string }[], x: number, w: number, height: number, type: Node["type"]) {
  const gap = height / (labels.length + 1);
  return labels.map<Node>((item, index) => ({ ...item, x, w, y: gap * (index + 1), type }));
}

/** Drug â†’ Enzyme â† Drug, drawn from the finding's own path. */
export function PathGraph({ finding }: { finding: Finding }) {
  const direct = finding.rule === "R5";

  const inhibitors = [
    ...new Map(finding.branches.map((b) => [b.inhibitorId, { key: b.inhibitorId, label: b.inhibitorName }])).values(),
  ];
  const enzymes = direct ? [] : finding.enzymes.map((name) => ({ key: `e:${name}`, label: name }));
  const rows = Math.max(inhibitors.length, enzymes.length, 1);
  const height = Math.max(rows * ROW + PAD, 120);
  const width = 720;

  const left = place(inhibitors, 10, 170, height, "drug");
  const middle = direct ? [] : place(enzymes, 330, 120, height, "enzyme");
  const right = place([{ key: finding.victimId, label: finding.victimName }], 540, 170, height, "victim");
  const nodes = [...left, ...middle, ...right];
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  const victim = right[0]!;

  const markerId = `arrow-${finding.id.replace(/[^a-z0-9]/gi, "")}`;
  const edges: {
    from: Node;
    to: Node;
    kind: "INHIBITS" | "INDUCES" | "SUBSTRATE_OF" | "INTERACTS_WITH";
    label: string;
  }[] = [];

  if (direct) {
    const from = left[0]!;
    edges.push({ from, to: victim, kind: "INTERACTS_WITH", label: finding.ddinterLevel ?? "interacts" });
  } else {
    for (const b of finding.branches) {
      const from = byKey.get(b.inhibitorId);
      const to = byKey.get(`e:${b.enzyme}`);
      if (from && to)
        edges.push({
          from,
          to,
          kind: b.edgeKind === "INDUCES" ? "INDUCES" : "INHIBITS",
          label: `${b.edgeKind === "INDUCES" ? "speeds up" : "blocks"}${b.strength ? ` \u00b7 ${b.strength}` : ""}`,
        });
    }
    for (const e of middle) edges.push({ from: victim, to: e, kind: "SUBSTRATE_OF", label: "cleared by" });
  }

  const colour = {
    INHIBITS: "var(--sev-high)",
    INDUCES: "var(--induce)",
    SUBSTRATE_OF: "var(--muted-foreground)",
    INTERACTS_WITH: "var(--sev-moderate)",
  } as const;

  const description = direct
    ? `${inhibitors[0]?.label} interacts with ${finding.victimName}.`
    : `${finding.branches.map((b) => `${b.inhibitorName} ${b.edgeKind === "INDUCES" ? "speeds up" : "blocks"} ${b.enzyme}`).join("; ")}. ${
        finding.victimName
      } is cleared by ${finding.enzymes.join(", ")}.`;

  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={description}
        className="h-auto w-full max-w-3xl"
      >
        <defs>
          {(["INHIBITS", "INDUCES", "SUBSTRATE_OF", "INTERACTS_WITH"] as const).map((kind) => (
            <marker
              key={kind}
              id={`${markerId}-${kind}`}
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M0 0 L10 5 L0 10 z" fill={colour[kind]} />
            </marker>
          ))}
        </defs>

        {edges.map((edge, index) => {
          // Left-column edges leave from the right side; the victim's edges leave from its left side.
          const fromRight = edge.from.type !== "victim";
          const x1 = fromRight ? edge.from.x + edge.from.w : edge.from.x;
          const toLeft = edge.to.type === "enzyme" && edge.from.type === "drug";
          const x2 = edge.to.type === "victim" ? edge.to.x : toLeft ? edge.to.x : edge.to.x + edge.to.w;
          const mx = (x1 + x2) / 2;
          return (
            <g key={index}>
              <path
                d={`M ${x1} ${edge.from.y} C ${mx} ${edge.from.y}, ${mx} ${edge.to.y}, ${x2} ${edge.to.y}`}
                fill="none"
                stroke={colour[edge.kind]}
                strokeWidth={2}
                strokeDasharray={edge.kind === "SUBSTRATE_OF" || edge.kind === "INTERACTS_WITH" ? "5 4" : undefined}
                markerEnd={`url(#${markerId}-${edge.kind})`}
              />
              {edge.kind !== "SUBSTRATE_OF" && (
                <text
                  x={x1 + (x2 - x1) * 0.12}
                  y={edge.from.y - 24}
                  textAnchor="start"
                  fontSize={11}
                  fill={colour[edge.kind]}
                  style={{ paintOrder: "stroke", stroke: "var(--card)", strokeWidth: 4 }}
                >
                  {edge.label}
                </text>
              )}
            </g>
          );
        })}

        {nodes.map((node) => (
          <g key={node.key}>
            <rect
              x={node.x}
              y={node.y - 18}
              width={node.w}
              height={36}
              rx={node.type === "enzyme" ? 18 : 8}
              fill={node.type === "enzyme" ? "var(--accent)" : node.type === "victim" ? "var(--sev-moderate-soft)" : "var(--card)"}
              stroke={node.type === "enzyme" ? "var(--primary)" : "var(--border)"}
              strokeWidth={node.type === "enzyme" ? 1.5 : 1.5}
            />
            <text
              x={node.x + node.w / 2}
              y={node.y + 5}
              textAnchor="middle"
              fontSize={13}
              fontWeight={600}
              fill="var(--foreground)"
            >
              {node.label.length > 22 ? `${node.label.slice(0, 21)}\u2026` : node.label}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="mt-1 text-xs text-muted-foreground">
        {direct
          ? "Listed as a direct pair in DDInter."
          : "Red arrows block an enzyme, blue arrows speed it up, dashed arrows show which enzymes clear the affected medicine."}
      </figcaption>
    </figure>
  );
}
