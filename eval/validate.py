"""Validate the graph's enzyme-path predictions against DDInter.

Reports honestly whatever comes out:
  1. Precision proxy: share of graph-predicted R1/R2 drug pairs that DDInter also lists.
  2. Explainability coverage: share of DDInter pairs (between catalog drugs) that the graph explains with an enzyme path.
  3. Multi-drug patterns (R3 stacks, R4 blocked escape routes) that no pairwise table can express.

DDInter covers drugs only, so foods, supplements and exposures are excluded from 1 and 2 and reported separately.

Usage:  python eval/validate.py        (writes eval/results.md)
"""

from __future__ import annotations

import shutil
import tempfile
from collections import defaultdict
from pathlib import Path

import pandas as pd
import relate

ROOT = Path(__file__).resolve().parents[1]
STORE = ROOT / "data" / "medpath.rl"
DIRECT = ROOT / "data" / "curated" / "direct_interactions.csv"
OUT = ROOT / "eval" / "results.md"


def rows(db, cypher: str, **params):
    return list(db.execute(cypher, params))


def main() -> None:
    tmp = Path(tempfile.mkdtemp()) / "eval.rl"
    shutil.copy(STORE, tmp)
    db = relate.connect(str(tmp))

    kinds = {r["id"]: r["kind"] for r in rows(db, "MATCH (d:Drug) RETURN d.id AS id, d.kind AS kind")}
    pairs = rows(
        db,
        "MATCH (a:Drug)-[x:INHIBITS|INDUCES]->(e:Enzyme)<-[:SUBSTRATE_OF]-(b:Drug) WHERE a.id <> b.id "
        "RETURN a.id AS a, b.id AS b, e.name AS enzyme, type(x) AS rel",
    )
    predicted: dict[frozenset[str], set[str]] = defaultdict(set)
    for p in pairs:
        predicted[frozenset((p["a"], p["b"]))].add(f"{p['a']} {p['rel'].lower()} {p['enzyme']} (substrate: {p['b']})")

    ddinter = pd.read_csv(DIRECT, dtype=str) if DIRECT.exists() else pd.DataFrame(columns=["drug_a", "drug_b", "level"])
    listed = {frozenset((r.drug_a, r.drug_b)): r.level for r in ddinter.itertuples()}

    drug_only = {k: v for k, v in predicted.items() if all(kinds[i] == "drug" for i in k)}
    non_drug = {k: v for k, v in predicted.items() if k not in drug_only}
    confirmed = [k for k in drug_only if k in listed]
    missed = [k for k in drug_only if k not in listed]
    precision = len(confirmed) / len(drug_only) if drug_only else 0.0

    covered = [k for k in listed if k in predicted]
    coverage = len(covered) / len(listed) if listed else 0.0
    serious = {k: lv for k, lv in listed.items() if lv in ("Major", "Moderate")}
    serious_covered = [k for k in serious if k in predicted]

    # Multi-drug patterns possible within the catalog.
    stacks = rows(
        db,
        "MATCH (x:Drug)-[:INHIBITS]->(e:Enzyme)<-[:SUBSTRATE_OF]-(b:Drug) WHERE x.id <> b.id "
        "WITH b, e, count(DISTINCT x) AS blockers WHERE blockers >= 2 RETURN b.name AS victim, e.name AS enzyme, blockers",
    )
    routes: dict[str, set[str]] = defaultdict(set)
    for r in rows(db, "MATCH (b:Drug)-[:SUBSTRATE_OF]->(e:Enzyme) RETURN b.id AS b, e.name AS e"):
        routes[r["b"]].add(r["e"])
    inhibitors: dict[str, dict[str, set[str]]] = defaultdict(lambda: defaultdict(set))  # enzyme -> drug -> {enzyme}
    for r in rows(db, "MATCH (x:Drug)-[:INHIBITS]->(e:Enzyme) RETURN x.id AS x, e.name AS e"):
        inhibitors[r["e"]][r["x"]].add(r["e"])
    drug_blocks: dict[str, set[str]] = defaultdict(set)
    for enzyme, by_drug in inhibitors.items():
        for drug in by_drug:
            drug_blocks[drug].add(enzyme)
    r4_possible, r4_needs_two = [], []
    for victim, es in routes.items():
        if len(es) < 2:
            continue
        blockers_by_enzyme = {e: {d for d in inhibitors.get(e, {}) if d != victim} for e in es}
        if not all(blockers_by_enzyme.values()):
            continue
        r4_possible.append(victim)
        if not any(es <= drug_blocks[d] for d in set().union(*blockers_by_enzyme.values())):
            r4_needs_two.append(victim)

    lines = [
        "# Validation against DDInter",
        "",
        f"Graph: {len(kinds)} items. DDInter pairs between catalog drugs: {len(listed)}.",
        "",
        "## 1. Precision proxy (drug-drug R1/R2 pairs)",
        f"- Graph-predicted pairs: **{len(drug_only)}**",
        f"- Also listed by DDInter: **{len(confirmed)}** ({precision:.0%})",
        f"- Not listed by DDInter: {len(missed)}. DDInter is pairwise and may rate a pair differently or omit it, "
        "so these are not necessarily wrong.",
        f"- Pairs involving foods or supplements (DDInter does not cover them): {len(non_drug)}",
        "",
        "## 2. Explainability coverage",
        f"- DDInter pairs the graph explains with an enzyme path: **{len(covered)} of {len(listed)}** ({coverage:.0%})",
        f"- Of the Major/Moderate pairs: **{len(serious_covered)} of {len(serious)}**",
        "- The rest are mechanisms outside this CYP-only graph (pharmacodynamic effects, transporters, absorption).",
        "",
        "## 3. Patterns no pairwise table expresses",
        f"- R3 stacked-inhibitor groups possible in this catalog (victim, enzyme with 2+ inhibitors): **{len(stacks)}**",
        f"- R4 victims whose every clearance route can be blocked by other catalog items: **{len(r4_possible)}**",
        f"- Of those, victims where no single item blocks every route, so it takes 2+ items together: **{len(r4_needs_two)}**"
        + (f" ({', '.join(sorted(r4_needs_two))})" if r4_needs_two else ""),
        "",
        "## Pairs the graph predicts that DDInter does not list",
        *[f"- {' / '.join(sorted(k))}: {'; '.join(sorted(drug_only[k]))}" for k in sorted(missed, key=sorted)],
        "",
    ]
    text = "\n".join(lines)
    OUT.write_text(text, encoding="utf-8")
    print(text)


if __name__ == "__main__":
    main()
