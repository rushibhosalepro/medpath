"""Look up ATC class and US brand names for substances that are not in the hand-made catalog.

    python etl/enrich_rxnav.py      # network -> data/raw/rxnav_cache.json

Uses the free NLM RxNav / RxClass API (public domain). Results are cached in the repo, so rebuilding the
graph does not need the network. Only single-ingredient brands are kept: a brand is dropped when RxNorm
lists more than one ingredient for it (for example a statin plus ezetimibe pill).
"""
from __future__ import annotations

import csv
import json
import sys
import time
from pathlib import Path
from urllib.error import URLError
from urllib.parse import quote
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
CACHE = RAW / "rxnav_cache.json"
BASE = "https://rxnav.nlm.nih.gov/REST"
MAX_BRANDS = 3


def get(path: str) -> dict:
    for attempt in range(3):
        try:
            time.sleep(0.07)
            with urlopen(BASE + path, timeout=30) as response:
                return json.load(response)
        except (URLError, TimeoutError, json.JSONDecodeError):
            time.sleep(1 + attempt)
    return {}


def atc_class(name: str) -> tuple[str, str] | None:
    data = get(f"/rxclass/class/byDrugName.json?drugName={quote(name)}&relaSource=ATC")
    items = data.get("rxclassDrugInfoList", {}).get("rxclassDrugInfo", [])
    classes = [i["rxclassMinConceptItem"] for i in items if i["rxclassMinConceptItem"].get("classType") == "ATC1-4"]
    single = [c for c in classes if "ombination" not in c["className"]]
    chosen = (single or classes or [None])[0]
    return (chosen["classId"], chosen["className"]) if chosen else None


def brands(name: str) -> list[str]:
    ids = get(f"/rxcui.json?name={quote(name)}&search=1").get("idGroup", {}).get("rxnormId") or []
    if not ids:
        return []
    related = get(f"/rxcui/{ids[0]}/related.json?tty=BN").get("relatedGroup", {}).get("conceptGroup", [])
    candidates = [(p["rxcui"], p["name"]) for g in related for p in g.get("conceptProperties", [])]
    kept: list[str] = []
    for rxcui, brand in candidates[:10]:
        ingredients = get(f"/rxcui/{rxcui}/related.json?tty=IN").get("relatedGroup", {}).get("conceptGroup", [])
        count = sum(len(g.get("conceptProperties", [])) for g in ingredients)
        if count == 1:
            kept.append(brand)
        if len(kept) >= MAX_BRANDS:
            break
    return kept


def main() -> None:
    names = sorted({r["drug"].lower() for r in csv.DictReader((RAW / "fda_cyp_table.csv").open(encoding="utf-8"))})
    names = [n for n in names if " and " not in n and "(" not in n]
    cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    todo = [n for n in names if n not in cache]
    print(f"{len(todo)} substances to look up ({len(cache)} cached)")
    for i, name in enumerate(todo, 1):
        atc = atc_class(name)
        cache[name] = {"atc_code": atc[0] if atc else "", "atc_name": atc[1] if atc else "", "brands": brands(name)}
        if i % 20 == 0:
            CACHE.write_text(json.dumps(cache, indent=1, sort_keys=True), encoding="utf-8")
            print(f"  {i}/{len(todo)}", file=sys.stderr)
    CACHE.write_text(json.dumps(cache, indent=1, sort_keys=True), encoding="utf-8")
    with_atc = sum(1 for v in cache.values() if v["atc_code"])
    with_brand = sum(1 for v in cache.values() if v["brands"])
    print(f"cache has {len(cache)} entries: {with_atc} with an ATC class, {with_brand} with brand names")


if __name__ == "__main__":
    main()
