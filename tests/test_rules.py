"""Known pairs must fire. Runs the real queries/*.cypher against data/medpath.rl.

Usage:  python tests/test_rules.py      (or: python -m pytest tests)
"""

from __future__ import annotations

import shutil
import sys
import tempfile
from pathlib import Path

import relate

ROOT = Path(__file__).resolve().parents[1]
QUERIES = ROOT / "queries"
STORE = ROOT / "data" / "medpath.rl"


def q(name: str) -> str:
    return (QUERIES / f"{name}.cypher").read_text(encoding="utf-8")


def open_db():
    # Work on a copy so tests never modify the committed store.
    tmp = Path(tempfile.mkdtemp()) / "test.rl"
    shutil.copy(STORE, tmp)
    return relate.connect(str(tmp))


def run(db, cypher: str, **params):
    return list(db.execute(cypher, params))


def set_list(db, list_id: str, ids: list[str]) -> None:
    run(db, q("set-med-list"), listId=list_id)
    run(db, q("write-med-list"), listId=list_id, ids=ids)


def findings(db, rule_file: str, ids: list[str]):
    set_list(db, "t", ids)
    return run(db, q(rule_file), listId="t")


def test_r1_clarithromycin_simvastatin():
    db = open_db()
    rows = findings(db, "r1-inhibition", ["clarithromycin", "simvastatin"])
    assert any(
        r["perpetratorId"] == "clarithromycin" and r["victimId"] == "simvastatin" and r["enzyme"] == "CYP3A4"
        for r in rows
    ), rows
    assert rows[0]["severity"] == "high"


def test_r1_grapefruit_simvastatin():
    db = open_db()
    rows = findings(db, "r1-inhibition", ["grapefruit_juice", "simvastatin"])
    assert [r["perpetratorId"] for r in rows] == ["grapefruit_juice"], rows


def test_r2_st_johns_wort_simvastatin():
    db = open_db()
    rows = findings(db, "r2-induction", ["st_johns_wort", "simvastatin"])
    assert len(rows) == 1 and rows[0]["perpetratorId"] == "st_johns_wort", rows


def test_r3_stacked_inhibitors():
    db = open_db()
    rows = findings(db, "r3-stacked-inhibitors", ["clarithromycin", "grapefruit_juice", "simvastatin"])
    assert rows and rows[0]["victimId"] == "simvastatin" and len(rows[0]["blockers"]) == 2, rows


def test_r4_blocked_escape_route():
    db = open_db()
    # warfarin clears via CYP2C9, CYP1A2 and CYP3A4. Fluconazole blocks 2C9 and 3A4,
    # ciprofloxacin blocks 1A2 -> every route in the data is blocked.
    rows = findings(db, "r4-blocked-escape-routes", ["warfarin", "fluconazole", "ciprofloxacin"])
    assert len(rows) == 1 and rows[0]["victimId"] == "warfarin", rows
    assert sorted(rows[0]["routes"]) == ["CYP1A2", "CYP2C9", "CYP3A4"], rows


def test_r4_duloxetine_needs_two_blockers():
    db = open_db()
    rows = findings(db, "r4-blocked-escape-routes", ["duloxetine", "fluvoxamine", "paroxetine"])
    assert len(rows) == 1 and rows[0]["victimId"] == "duloxetine", rows
    assert sorted(rows[0]["routes"]) == ["CYP1A2", "CYP2D6"], rows
    assert findings(db, "r4-blocked-escape-routes", ["duloxetine", "fluvoxamine"]) == []
def test_r4_not_fired_when_one_route_is_free():
    db = open_db()
    rows = findings(db, "r4-blocked-escape-routes", ["warfarin", "fluconazole"])
    assert rows == [], rows


def test_no_findings_for_unrelated_drugs():
    db = open_db()
    for rule in ("r1-inhibition", "r2-induction", "r3-stacked-inhibitors", "r4-blocked-escape-routes"):
        assert findings(db, rule, ["pravastatin", "metoprolol"]) == [], rule


def test_safer_alternative_for_simvastatin():
    db = open_db()
    rows = run(db, q("safer-alternatives"), targetId="simvastatin", blockedEnzymes=["CYP3A4"])
    names = [r["name"] for r in rows]
    assert "Pravastatin" in names and "Atorvastatin" not in names, names


if __name__ == "__main__":
    failed = 0
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            try:
                fn()
                print(f"PASS {name}")
            except Exception as exc:  # noqa: BLE001
                failed += 1
                print(f"FAIL {name}: {exc!r}")
    sys.exit(1 if failed else 0)
