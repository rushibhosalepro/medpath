"""Fetch the FDA CYP substrate / inhibitor / inducer table and normalise it.

    python etl/fetch_fda.py        # network -> data/raw/fda_cyp_table.csv

Source: FDA, "FDA's Examples of Drugs that Interact with CYP Enzymes and Transporter Systems"
(Table 1). It is a U.S. government work. The page is read from fda.gov first and, if fda.gov refuses
automated requests, from the Internet Archive copy of the same page. The archive URL is printed so the
snapshot date is on record. Footnote markers are stripped; transporter columns are skipped because this
graph models CYP enzymes only.

The normalised CSV is committed, so rebuilding the graph does not need the network.
"""
from __future__ import annotations

import csv
import html
import re
import sys
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "raw" / "fda_cyp_table.csv"
PAGE = (
    "https://www.fda.gov/drugs/drug-interactions-labeling/"
    "healthcare-professionals-fdas-examples-drugs-interact-cyp-enzymes-and-transporter-systems"
)
SOURCES = [PAGE, "https://web.archive.org/web/2025/" + PAGE]

ENZYMES = {"1A2", "2B6", "2C8", "2C9", "2C19", "2D6", "3A4", "3A"}
CELL = re.compile(
    r"^(?:CYP)?(?P<enz>.+?)\s+(?P<level>strong|moderate sensitive|moderate|weak|sensitive)\s+"
    r"(?P<role>inhibitor|inducer|substrate)(?:\s+\S+)?$",
    re.I,
)


def get(url: str) -> str:
    request = Request(url, headers={"User-Agent": "Mozilla/5.0 (MedPath ETL; hackathon research)"})
    with urlopen(request, timeout=120) as response:
        return response.read().decode("utf-8", errors="ignore")


def text(fragment: str) -> str:
    fragment = re.sub(r"<br\s*/?>", " ", fragment)
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", fragment))).strip()


def clean_name(raw: str) -> str:
    """Drop footnote numbers such as 'ritonavir 14, 15, 16' or 'grapefruit juice 9'."""
    name = re.sub(r"(\s+\d+(\s*,\s*\d+)*)+$", "", raw.strip())
    return name.replace("\u2019", "'")


def enzymes_in(raw: str) -> list[str]:
    found = []
    for part in re.split(r"[;,]|\band\b", raw):
        token = re.sub(r"\s+\d+$", "", part.strip())  # '1A2 20' -> '1A2' (footnote)
        if token in ENZYMES:
            found.append("3A4" if token == "3A" else token)
    return found


def parse(page_html: str) -> list[dict[str, str]]:
    tables = re.findall(r"<table.*?</table>", page_html, re.S)
    table = next((t for t in tables if "CYP Strg INH" in t), None)
    if table is None:
        raise RuntimeError("Could not find the CYP table on the page")
    edges: dict[tuple[str, str, str], dict[str, str]] = {}
    skipped = 0
    for row in re.findall(r"<tr.*?</tr>", table, re.S)[1:]:
        cells = [text(c) for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", row, re.S)]
        if len(cells) < 9 or not cells[0]:
            continue
        drug = clean_name(cells[0])
        for cell in cells[1:9]:  # the eight CYP columns; the last two are transporters
            if not cell:
                continue
            match = CELL.match(cell)
            if not match:
                skipped += 1
                print(f"  skipped cell for {drug}: {cell!r}", file=sys.stderr)
                continue
            level = match["level"].lower()
            role = match["role"].lower()
            for enzyme in enzymes_in(match["enz"]):
                edges[(drug.lower(), role, enzyme)] = {
                    "drug": drug,
                    "role": role,
                    "enzyme": f"CYP{enzyme}",
                    "level": level,
                }
    print(f"parsed {len(edges)} CYP edges for {len({k[0] for k in edges})} substances ({skipped} cells skipped)")
    return list(edges.values())


def main() -> None:
    last: Exception | None = None
    for url in SOURCES:
        try:
            page = get(url)
            rows = parse(page)
            break
        except Exception as error:  # noqa: BLE001 - try the next source
            print(f"could not use {url}: {error}", file=sys.stderr)
            last = error
    else:
        sys.exit(f"No source worked: {last}")
    snapshot = re.search(r"web\.archive\.org/web/(\d{14})", page)
    print("source:", url, f"(snapshot {snapshot.group(1)})" if snapshot else "(live)")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=["drug", "role", "enzyme", "level"])
        writer.writeheader()
        writer.writerows(sorted(rows, key=lambda r: (r["drug"].lower(), r["role"], r["enzyme"])))
    print(f"wrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
