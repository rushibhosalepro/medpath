"""Build MedPath's graph.

raw CSVs -> data/curated/*.csv -> data/medpath.rl (single-file Relate store)
                               -> public/seed.json  (same statements, for the browser)

The browser cannot open a .rl file, so the ETL writes the Cypher statements it
ran as seed.json. The worker replays them, so both surfaces share one source.

Usage:  python etl/build_graph.py
"""

from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

import pandas as pd
import relate

from layout import WIDTH, HEIGHT, compute_layout

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
CURATED = ROOT / "data" / "curated"
STORE = ROOT / "data" / "medpath.rl"
SEED = ROOT / "public" / "seed.json"
LAYOUT = ROOT / "public" / "graph-layout.json"

STRENGTH_SCORE = {"strong": 3, "moderate": 2, "weak": 1}
SENSITIVITY_SCORE = {"sensitive": 3, "moderate": 2, "weak": 1}
ROLE_TO_REL = {"substrate": "SUBSTRATE_OF", "inhibitor": "INHIBITS", "inducer": "INDUCES"}
KINDS = {"drug", "food", "supplement", "exposure"}


def clean(value) -> str:
    return "" if pd.isna(value) else str(value).strip()


def load_drugs() -> pd.DataFrame:
    df = pd.read_csv(RAW / "drug_catalog.csv", dtype=str, keep_default_na=False)
    df = df.iloc[:, :7]  # tolerate stray trailing commas in hand-edited rows
    for col in df.columns:
        df[col] = df[col].str.strip()
    bad = df[~df["kind"].isin(KINDS)]
    if not bad.empty:
        sys.exit(f"Unknown kind in drug_catalog.csv: {bad[['id', 'kind']].values.tolist()}")
    if df["id"].duplicated().any():
        sys.exit(f"Duplicate drug ids: {df[df['id'].duplicated()]['id'].tolist()}")
    return df


def load_edges(drug_ids: set[str]) -> pd.DataFrame:
    df = pd.read_csv(RAW / "fda_selected_edges.csv", dtype=str, keep_default_na=False)
    for col in df.columns:
        df[col] = df[col].str.strip()
    unknown = set(df["drug_id"]) - drug_ids
    if unknown:
        sys.exit(f"Edges reference drugs missing from catalog: {sorted(unknown)}")
    if not df["role"].isin(ROLE_TO_REL).all():
        sys.exit("Unknown role in fda_selected_edges.csv")
    df["rel"] = df["role"].map(ROLE_TO_REL)
    df["strength_score"] = df["strength"].map(STRENGTH_SCORE)
    df["sens_score"] = df["sensitivity"].map(SENSITIVITY_SCORE)
    missing = df[(df["rel"] != "SUBSTRATE_OF") & df["strength_score"].isna()]
    missing = pd.concat([missing, df[(df["rel"] == "SUBSTRATE_OF") & df["sens_score"].isna()]])
    if not missing.empty:
        sys.exit(f"Edges without a usable strength/sensitivity: {missing[['drug_id', 'enzyme']].values.tolist()}")
    return df


def statements(drugs: pd.DataFrame, edges: pd.DataFrame) -> list[dict]:
    """Ordered Cypher statements that build the whole graph."""
    drug_rows = [
        {
            "id": r.id,
            "name": r.name,
            "synonyms": [s.strip() for s in r.synonyms.split("|") if s.strip()],
            "kind": r.kind,
            "atcCode": r.atc_code or None,
            "atcName": r.atc_name or None,
        }
        for r in drugs.itertuples()
    ]
    atc_rows = (
        drugs[drugs["atc_code"] != ""][["atc_code", "atc_name"]]
        .drop_duplicates("atc_code")
        .rename(columns={"atc_code": "code", "atc_name": "name"})
        .to_dict("records")
    )
    class_links = [{"id": d["id"], "code": d["atcCode"]} for d in drug_rows if d["atcCode"]]
    enzymes = [{"name": n} for n in sorted(edges["enzyme"].unique())]

    out: list[dict] = [
        {
            "cypher": "UNWIND $rows AS r CREATE (:Drug {id: r.id, name: r.name, synonyms: r.synonyms, "
            "kind: r.kind, atcCode: r.atcCode, atcName: r.atcName})",
            "params": {"rows": drug_rows},
        },
        {"cypher": "UNWIND $rows AS r CREATE (:Enzyme {name: r.name})", "params": {"rows": enzymes}},
        {"cypher": "UNWIND $rows AS r CREATE (:AtcClass {code: r.code, name: r.name})", "params": {"rows": atc_rows}},
        {
            "cypher": "UNWIND $rows AS r MATCH (d:Drug {id: r.id}), (c:AtcClass {code: r.code}) "
            "CREATE (d)-[:IN_CLASS]->(c)",
            "params": {"rows": class_links},
        },
    ]

    sub = edges[edges["rel"] == "SUBSTRATE_OF"]
    out.append(
        {
            "cypher": "UNWIND $rows AS r MATCH (d:Drug {id: r.drug}), (e:Enzyme {name: r.enzyme}) "
            "CREATE (d)-[:SUBSTRATE_OF {sensitivity: r.sensitivity, sensitivityScore: r.score, "
            "effect: r.effect, source: r.source, sourceUrl: r.url, note: r.note}]->(e)",
            "params": {
                "rows": [
                    {
                        "drug": r.drug_id,
                        "enzyme": r.enzyme,
                        "sensitivity": r.sensitivity,
                        "score": int(r.sens_score),
                        "effect": r.effect,
                        "source": r.source,
                        "url": r.source_url,
                        "note": r.evidence_note,
                    }
                    for r in sub.itertuples()
                ]
            },
        }
    )
    for rel in ("INHIBITS", "INDUCES"):
        part = edges[edges["rel"] == rel]
        out.append(
            {
                "cypher": f"UNWIND $rows AS r MATCH (d:Drug {{id: r.drug}}), (e:Enzyme {{name: r.enzyme}}) "
                f"CREATE (d)-[:{rel} {{strength: r.strength, score: r.score, "
                "source: r.source, sourceUrl: r.url, note: r.note}]->(e)",
                "params": {
                    "rows": [
                        {
                            "drug": r.drug_id,
                            "enzyme": r.enzyme,
                            "strength": r.strength,
                            "score": int(r.strength_score),
                            "source": r.source,
                            "url": r.source_url,
                            "note": r.evidence_note,
                        }
                        for r in part.itertuples()
                    ]
                },
            }
        )

    direct = CURATED / "direct_interactions.csv"
    if direct.exists():
        d = pd.read_csv(direct, dtype=str, keep_default_na=False)
        out.append(
            {
                "cypher": "UNWIND $rows AS r MATCH (a:Drug {id: r.a}), (b:Drug {id: r.b}) "
                "CREATE (a)-[:INTERACTS_WITH {level: r.level, source: 'DDInter', sourceUrl: r.url}]->(b)",
                "params": {
                    "rows": [
                        {"a": r.drug_a, "b": r.drug_b, "level": r.level, "url": r.source_url}
                        for r in d.itertuples()
                    ]
                },
            }
        )
    return out


def main() -> None:
    CURATED.mkdir(parents=True, exist_ok=True)
    drugs = load_drugs()
    edges = load_edges(set(drugs["id"]))

    drugs.to_csv(CURATED / "drugs.csv", index=False)
    edges.drop(columns=["rel", "strength_score", "sens_score"]).to_csv(CURATED / "enzyme_edges.csv", index=False)

    stmts = statements(drugs, edges)

    for path in (STORE, Path(str(STORE) + ".wal")):
        if path.exists():
            path.unlink()
    shutil.rmtree(STORE, ignore_errors=True) if STORE.is_dir() else None
    db = relate.connect(str(STORE))
    for s in stmts:
        list(db.execute(s["cypher"], s["params"]))  # drain the cursor so the write completes
    def one(q: str) -> int:
        return list(db.execute(q))[0]["c"]

    counts = {
        "drugs": one("MATCH (n:Drug) RETURN count(n) AS c"),
        "enzymes": one("MATCH (n:Enzyme) RETURN count(n) AS c"),
        "edges": one("MATCH ()-[r]->() RETURN count(r) AS c"),
    }
    if hasattr(db, "close"):
        db.close()

    SEED.parent.mkdir(parents=True, exist_ok=True)
    SEED.write_text(json.dumps({"version": 1, "counts": counts, "statements": stmts}, separators=(",", ":")))
    linked = edges.drop_duplicates(["drug_id", "enzyme"])
    drug_ids = sorted(set(linked["drug_id"]))
    layout = compute_layout(drug_ids, sorted(set(linked["enzyme"])), list(zip(linked["drug_id"], linked["enzyme"])))
    LAYOUT.write_text(json.dumps({"width": WIDTH, "height": HEIGHT, **layout}, separators=(",", ":")))
    print(f"Wrote {LAYOUT.relative_to(ROOT)} ({len(drug_ids)} medicines, {len(layout['enzymes'])} enzymes)")
    print(f"Built {STORE.relative_to(ROOT)}: {counts}")
    print(f"Wrote {SEED.relative_to(ROOT)} ({SEED.stat().st_size // 1024} KB, {len(stmts)} statements)")


if __name__ == "__main__":
    main()
