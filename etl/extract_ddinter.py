"""Filter the raw DDInter CSV splits down to pairs between drugs in MedPath's catalog.

    python data/raw/fetch_sources.py     # download the raw splits once
    python etl/extract_ddinter.py        # writes data/curated/direct_interactions.csv
    python etl/build_graph.py            # rebuilds data/medpath.rl and public/seed.json

DDInter is CC BY-NC-SA 4.0 (https://ddinter.scbdd.com). The output file is derived data: see DATA_LICENSE.
"""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "curated" / "direct_interactions.csv"
SOURCE_URL = "https://ddinter.scbdd.com/"
LEVELS = {"Major", "Moderate", "Minor"}  # 'Unknown' rows carry no usable severity


def catalog_index() -> dict[str, str]:
    """Lower-cased DDInter id, name or synonym -> our drug id."""
    cat = pd.read_csv(RAW / "drug_catalog.csv", dtype=str, keep_default_na=False).iloc[:, :7]
    index: dict[str, str] = {}
    for r in cat.itertuples():
        keys = [r.name, *[s for s in r.synonyms.split("|") if s]]
        if r.ddinter_id:
            keys.append(r.ddinter_id)
        for key in keys:
            index.setdefault(key.strip().lower(), r.id)
    return index


def main() -> None:
    files = sorted((RAW / "ddinter").glob("ddinter_downloads_code_*.csv"))
    if not files:
        sys.exit("No DDInter files found. Run: python data/raw/fetch_sources.py")
    index = catalog_index()
    frames = [pd.read_csv(f, dtype=str, keep_default_na=False) for f in files]
    df = pd.concat(frames, ignore_index=True)

    def resolve(row, side: str) -> str | None:
        return index.get(row[f"DDInterID_{side}"].lower()) or index.get(row[f"Drug_{side}"].strip().lower())

    df["a"] = df.apply(lambda r: resolve(r, "A"), axis=1)
    df["b"] = df.apply(lambda r: resolve(r, "B"), axis=1)
    df = df[df["a"].notna() & df["b"].notna() & (df["a"] != df["b"]) & df["Level"].isin(LEVELS)].copy()

    # DDInter lists a pair once per split it appears in; keep one row per unordered pair, worst level wins.
    rank = {"Major": 3, "Moderate": 2, "Minor": 1}
    df["pair"] = df.apply(lambda r: "|".join(sorted([r["a"], r["b"]])), axis=1)
    df["rank"] = df["Level"].map(rank)
    df = df.sort_values("rank", ascending=False).drop_duplicates("pair")
    out = pd.DataFrame(
        {"drug_a": df["pair"].str.split("|").str[0], "drug_b": df["pair"].str.split("|").str[1], "level": df["Level"], "source_url": SOURCE_URL}
    ).sort_values(["drug_a", "drug_b"])
    out.to_csv(OUT, index=False)
    print(f"Wrote {OUT.relative_to(ROOT)}: {len(out)} pairs ({out['level'].value_counts().to_dict()})")


if __name__ == "__main__":
    main()
