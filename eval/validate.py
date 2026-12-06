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
DDINTER_LETTERS = set("ABDHLPRV")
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
    atc = {r["id"]: (r["atc"] or "")[:1] for r in rows(db, "MATCH (d:Drug) RETURN d.id AS id, d.atcCode AS atc")}

    def reachable(pair: frozenset[str]) -> bool:
        """DDInter's download is split by ATC letter and only offers A, B, D, H, L, P, R and V. A pair
        is absent from those files when both drugs sit in other classes (for example J and N), so a
        missing pair is only evidence against the graph when DDInter could have listed it."""
        letters = {atc.get(i, "") for i in pair}
        return "" in letters or bool(letters & DDINTER_LETTERS)

    pairs = rows(
        db,
        "MATCH (a:Drug)-[x:INHIBITS|INDUCES]->(e:Enzyme)<-[s:SUBSTRATE_OF]-(b:Drug) WHERE a.id <> b.id AND x.score * s.sensitivityScore >= 3 "
        "RETURN a.id AS a, b.id AS b, e.name AS enzyme, type(x) AS rel, x.score * s.sensitivityScore AS score",
    )
    predicted: dict[frozenset[str], set[str]] = defaultdict(set)
    top_score: dict[frozenset[str], int] = defaultdict(int)
    for p in pairs:
        pair = frozenset((p["a"], p["b"]))
        top_score[pair] = max(top_score[pair], int(p["score"]))
        predicted[frozenset((p["a"], p["b"]))].add(f"{p['a']} {p['rel'].lower()} {p['enzyme']} (substrate: {p['b']})")

    ddinter = pd.read_csv(DIRECT, dtype=str) if DIRECT.exists() else pd.DataFrame(columns=["drug_a", "drug_b", "level"])
    listed = {frozenset((r.drug_a, r.drug_b)): r.level for r in ddinter.itertuples()}

    drug_only = {k: v for k, v in predicted.items() if all(kinds[i] == "drug" for i in k)}
    non_drug = {k: v for k, v in predicted.items() if k not in drug_only}
    confirmed = [k for k in drug_only if k in listed]
    missed = [k for k in drug_only if k not in listed]
    drug_reach = {k: v for k, v in drug_only.items() if reachable(k)}
    confirmed_reach = [k for k in drug_reach if k in listed]
    precision_reach = len(confirmed_reach) / len(drug_reach) if drug_reach else 0.0
    precision = len(confirmed) / len(drug_only) if drug_only else 0.0

    covered = [k for k in listed if k in predicted]
    coverage = len(covered) / len(listed) if listed else 0.0
    serious = {k: lv for k, lv in listed.items() if lv in ("Major", "Moderate")}
    serious_covered = [k for k in serious if k in predicted]

    # Fairer coverage: only pairs where both drugs have at least one CYP edge. The graph cannot explain a
    # pair when one side has no enzyme data at all.
    with_cyp = {
        r["id"]
        for r in rows(db, "MATCH (d:Drug)-[:SUBSTRATE_OF|INHIBITS|INDUCES]->(:Enzyme) RETURN DISTINCT d.id AS id")
    }
    eligible = {k: lv for k, lv in listed.items() if k <= with_cyp}  # both drugs have enzyme data
    eligible_major = {k: lv for k, lv in eligible.items() if lv == "Major"}
    eligible_covered = [k for k in eligible if k in predicted]
    eligible_major_covered = [k for k in eligible_major if k in predicted]
    # How trustworthy are the strongest predictions?
    high = [k for k in drug_only if top_score[k] >= 6 and reachable(k)]
    high_confirmed = [k for k in high if listed.get(k) in ("Major", "Moderate")]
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
    for r in rows(db, "MATCH (x:Drug)-[i:INHIBITS]->(e:Enzyme) WHERE i.score >= 2 RETURN x.id AS x, e.name AS e"):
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
        "## 1. Precision proxy (drug-drug R1/R2 pairs at moderate or high severity)",
        f"- Graph-predicted pairs: **{len(drug_only)}**",
        f"- Also listed by DDInter: **{len(confirmed)}** ({precision:.0%})",
        f"- Restricted to pairs DDInter's download can contain (at least one drug in ATC class A, B, D, H, L, P, R or V): "
        f"**{len(confirmed_reach)} of {len(drug_reach)}** are listed ({precision_reach:.0%})",
        f"- Not listed by DDInter: {len(missed)}. DDInter is pairwise and may rate a pair differently or omit it, "
        "so these are not necessarily wrong.",
        f"- Pairs involving foods or supplements (DDInter does not cover them): {len(non_drug)}",
        "",
        "## 2. Explainability coverage",
        f"- DDInter pairs the graph explains with an enzyme path: **{len(covered)} of {len(listed)}** ({coverage:.0%})",
        f"- Of the Major/Moderate pairs: **{len(serious_covered)} of {len(serious)}**",
        "- The rest are mechanisms outside this CYP-only graph (pharmacodynamic effects, transporters, absorption).",
        "",
        f"- Where both drugs have FDA enzyme data: **{len(eligible_covered)} of {len(eligible)}** pairs explained"
        f" ({len(eligible_covered) / max(len(eligible), 1):.0%})",
        f"- Of those, the Major pairs: **{len(eligible_major_covered)} of {len(eligible_major)}**"
        f" ({len(eligible_major_covered) / max(len(eligible_major), 1):.0%})",
        "",
        "## 2b. Strongest predictions",
        f"- High-severity graph predictions between drugs that DDInter could list: **{len(high)}**",
        f"- DDInter rates **{len(high_confirmed)}** of them Major or Moderate ({len(high_confirmed) / max(len(high), 1):.0%})",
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
