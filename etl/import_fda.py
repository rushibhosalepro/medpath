"""Turn the normalised FDA CYP table into the catalog and edge CSVs that build_graph.py loads.

    python etl/import_fda.py     # offline: needs only files already in data/raw/

Inputs   data/raw/fda_cyp_table.csv        every CYP edge from the FDA table (etl/fetch_fda.py)
         data/raw/drug_catalog_curated.csv  hand-made names, synonyms and ATC classes (kept as is)
         data/raw/rxnav_cache.json          ATC class and brand names for the rest (etl/enrich_rxnav.py)
         data/raw/label_routes.csv          extra clearance routes taken from drug labels (see below)
Outputs  data/raw/drug_catalog.csv
         data/raw/fda_selected_edges.csv

Why label_routes.csv exists: the FDA table lists each drug under the one pathway where it is an index
substrate, so almost every substrate has a single route. The "blocked escape route" rule (R4) needs the
other routes of drugs that are cleared by more than one enzyme. Those come from the drug labels
(clinical pharmacology section) and are recorded with their own source, never as FDA-table edges.
"""
from __future__ import annotations

import csv
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"

FDA_URL = (
    "https://www.fda.gov/drugs/drug-interactions-labeling/"
    "healthcare-professionals-fdas-examples-drugs-interact-cyp-enzymes-and-transporter-systems"
)
LABEL_URL = "https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query={name}"

ALIASES = {
    "r-venlafaxine": "venlafaxine",
    "s-venlafaxine": "venlafaxine",
    "st. john's wort": "st_johns_wort",
    "tobacco (smoking)": "tobacco_smoke",
}
FOOD_OR_SUPPLEMENT = {"grapefruit juice": "food", "curcumin": "supplement", "diosmin": "supplement"}
# Prodrugs: blocking the enzyme lowers the active form instead of raising the drug.
PRODRUG_EFFECT = {("clopidogrel", "CYP2C19"), ("codeine", "CYP2D6"), ("tramadol", "CYP2D6"), ("tamoxifen", "CYP2D6")}
# Research probe substrates, not medicines a person takes.
SKIP = {"s-mephenytoin"}
SCORE_STRENGTH = {"strong", "moderate", "weak"}


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")


def read(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8", newline="") as handle:
        return list(csv.DictReader(handle))


def main() -> None:
    curated = read(RAW / "drug_catalog_curated.csv")
    cache = json.loads((RAW / "rxnav_cache.json").read_text(encoding="utf-8"))
    table = read(RAW / "fda_cyp_table.csv")

    by_key: dict[str, dict[str, str]] = {}
    for row in curated:
        by_key[row["id"]] = row
        by_key[row["name"].lower()] = row
        for synonym in row["synonyms"].split("|"):
            if synonym.strip():
                by_key.setdefault(synonym.strip().lower(), row)

    catalog: dict[str, dict[str, str]] = {row["id"]: dict(row) for row in curated}
    ids: dict[str, str] = {}
    for fda_name in sorted({r["drug"] for r in table}):
        lowered = fda_name.lower()
        if lowered in SKIP or " and " in lowered or "(" in lowered and lowered not in ALIASES:
            continue  # fixed-dose combinations: no single ingredient to attach edges to
        row = by_key.get(ALIASES.get(lowered, "")) or by_key.get(lowered) or by_key.get(slug(fda_name))
        if row:
            ids[lowered] = row["id"]
            continue
        info = cache.get(lowered, {})
        new_id = slug(fda_name)
        display = fda_name[0].upper() + fda_name[1:]
        catalog[new_id] = {
            "id": new_id,
            "name": display,
            "synonyms": "|".join(info.get("brands", [])),
            "kind": FOOD_OR_SUPPLEMENT.get(lowered, "drug"),
            "atc_code": info.get("atc_code", ""),
            "atc_name": info.get("atc_name", ""),
            "ddinter_id": "",
        }
        ids[lowered] = new_id

    edges: dict[tuple[str, str, str], dict[str, str]] = {}
    for r in table:
        drug_id = ids.get(r["drug"].lower())
        if not drug_id:
            continue
        role, enzyme, level = r["role"], r["enzyme"], r["level"]
        row = {
            "drug_id": drug_id,
            "role": role,
            "enzyme": enzyme,
            "strength": "",
            "sensitivity": "",
            "sensitivity_score": "",
            "effect": "",
            "source": "FDA",
            "source_url": FDA_URL,
            "evidence_note": f"FDA table: {enzyme.replace('CYP', '')} {level} {role}",
        }
        if role == "substrate":
            row["sensitivity"] = "sensitive" if level == "sensitive" else "moderate"
            row["sensitivity_score"] = "3" if level == "sensitive" else "2"
            row["effect"] = "active_metabolite_may_fall" if (drug_id, enzyme) in PRODRUG_EFFECT else "levels_may_rise"
        elif level in SCORE_STRENGTH:
            row["strength"] = level
        else:
            continue
        edges[(drug_id, role, enzyme)] = row

    added = 0
    for r in read(RAW / "label_routes.csv"):
        key = (r["drug_id"], "substrate", r["enzyme"])
        if key in edges or r["drug_id"] not in catalog:
            continue
        prodrug = (r["drug_id"], r["enzyme"]) in PRODRUG_EFFECT
        edges[key] = {
            "drug_id": r["drug_id"],
            "role": "substrate",
            "enzyme": r["enzyme"],
            "strength": "",
            "sensitivity": "moderate",
            "sensitivity_score": "2",
            "effect": "active_metabolite_may_fall" if prodrug else "levels_may_rise",
            "source": "Drug label",
            "source_url": LABEL_URL.format(name=r["drug_id"].replace("_", "+")),
            "evidence_note": r["note"],
        }
        added += 1

    fields = ["id", "name", "synonyms", "kind", "atc_code", "atc_name", "ddinter_id"]
    with (RAW / "drug_catalog.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields)
        writer.writeheader()
        writer.writerows(sorted(catalog.values(), key=lambda r: r["id"]))

    edge_fields = [
        "drug_id", "role", "enzyme", "strength", "sensitivity", "sensitivity_score",
        "effect", "source", "source_url", "evidence_note",
    ]
    with (RAW / "fda_selected_edges.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=edge_fields)
        writer.writeheader()
        writer.writerows(sorted(edges.values(), key=lambda r: (r["drug_id"], r["role"], r["enzyme"])))

    by_role: dict[str, int] = {}
    for e in edges.values():
        by_role[e["role"]] = by_role.get(e["role"], 0) + 1
    print(f"catalog: {len(catalog)} items ({len(catalog) - len(curated)} new)")
    print(f"edges: {len(edges)} {by_role} ({added} from drug labels)")


if __name__ == "__main__":
    main()
