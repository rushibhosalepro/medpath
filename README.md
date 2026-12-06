# MedPath

**Your medicines may be safe alone. Together, they may not be. MedPath traces how one medicine affects the enzymes that process another (Drug A blocks the liver enzyme that clears Drug B), uncovering hidden interaction risks that pairwise checks can miss, and runs entirely in your browser.**

Entry for the Relate by Neo4j hackathon. Topics: `relate`, `relate-neo4j-hackathon`.

> **Informational only, not medical advice.** No warning does not mean a combination is safe. Ask your pharmacist or doctor.

## Use case

A caregiver manages an elderly parent's six or more medicines, supplements and foods. Each pair may look fine in a lookup table. MedPath adds them all to one graph and finds paths through shared liver (CYP) enzymes, including the cases a pairwise table cannot express:

1. Add medicines, with autocomplete over generic names, brand names and synonyms. Foods and supplements are included (grapefruit juice, St. John's wort, curcumin, diosmin, tobacco smoke).
2. See a ranked list of warnings with a severity badge, a plain-English sentence and the source of every edge.
3. Open a warning to see the path (Drug → Enzyme ← Drug) and a collapsible "Cypher used" panel with the exact query.
4. See same-class alternatives that don't depend on the blocked enzyme, to take to a pharmacist.

| Rule | Pattern | What it finds |
|---|---|---|
| R1 | `(a)-[:INHIBITS]->(e)<-[:SUBSTRATE_OF]-(b)` | A blocks the enzyme that clears B |
| R2 | `(a)-[:INDUCES]->(e)<-[:SUBSTRATE_OF]-(b)` | A speeds up clearance of B, so B may stop working |
| R3 | 2 or more list items inhibit the same enzyme of B | Stacked inhibitors |
| R4 | Every enzyme that clears B is inhibited by something else on the list | **Blocked escape route** |
| R5 | `(a)-[:INTERACTS_WITH]-(b)` | Direct pair from DDInter, shown beside the mechanism |

Severity is inhibitor strength × substrate sensitivity (FDA definitions), raised to the DDInter level when DDInter also lists the pair.

Try the four one-click examples on the home page. "Blood thinner, blocked routes" shows R4: warfarin is cleared by CYP2C9, CYP1A2 and CYP3A4, and fluconazole plus ciprofloxacin block all three.

## How it uses Relate

- **Mode: single file.** `data/medpath.rl` is one portable, committed store holding the whole curated graph. You can open it with `relate -d data/medpath.rl`, serve it to an agent, or rebuild it from the CSVs.
- **Why this mode.** One file is easy to commit, inspect and hand to an agent. The browser app loads a seed exported from the same CSVs, so both share one source of truth.
- **Browser.** `@relate/relate-wasm` runs in-memory in a dedicated Web Worker (`src/workers/medpath.worker.ts`). It replays `public/seed.json` (the Cypher statements the ETL ran) and writes your list as a `(:MedList)-[:TAKES]->(:Drug)` subgraph at runtime. The WASM build cannot open a `.rl` file directly, which is why the seed exists. Your list stays on your device (it is also saved in `localStorage`). There is no server and no API key.
- **Agents.** `relate serve --database data/medpath.rl --mcp 7475` exposes the same graph over MCP. See [`mcp/README.md`](mcp/README.md).
- **What the graph models.** `Drug {id, name, synonyms, kind}` (kind: drug, food, supplement, exposure), `Enzyme`, `AtcClass`, `MedList`; relationships `SUBSTRATE_OF`, `INHIBITS`, `INDUCES` (each with strength or sensitivity, source and source URL), `INTERACTS_WITH {level}`, `IN_CLASS`, `TAKES`.
- **Cypher features used.** Multi-hop pattern matching, `EXISTS { MATCH ... }` subqueries and `all()` for R4's set coverage, `UNWIND`/`MERGE` writes, `collect` with map projections, `CASE`.

## Setup and run

Needs [Bun](https://bun.sh) (or Node 20+ with npm).

```sh
bun install
bun run dev        # http://localhost:8080
bun run build      # production build
bun run test       # app tests
```

Rebuild the data from source (needs Python 3.10+ and `pip install relate-db pandas`):

```sh
python data/raw/fetch_sources.py   # download DDInter CSV splits (once)
python etl/extract_ddinter.py      # filter to catalog drugs -> data/curated/direct_interactions.csv
python etl/build_graph.py          # curated CSVs -> data/medpath.rl and public/seed.json
python tests/test_rules.py         # known pairs must fire (e.g. clarithromycin + simvastatin)
python eval/validate.py            # metrics against DDInter -> eval/results.md
node tests/mcp_smoke.mjs           # serve the store over MCP and call read_cypher
```

You do not need to run any of this to use the app: the curated CSVs, the store and the seed are committed.

## Where the data lives

| Path | What |
|---|---|
| `data/raw/` | Hand-curated catalog and FDA edge transcription, plus a script that fetches DDInter |
| `data/curated/*.csv` | Cleaned edges that the ETL loads |
| `data/medpath.rl` | The persistent Relate store |
| `public/seed.json` | The same graph as Cypher statements, loaded in the browser |
| `queries/*.cypher` | R1–R5, alternatives, search and list writes. The app and the tests run these exact files |

## Measured result

`eval/validate.py` compares what the graph predicts with DDInter (full output in [`eval/results.md`](eval/results.md)):

- Of **425** drug-drug pairs the graph predicts through an enzyme, DDInter also lists **225** (53%). The other 200 are not necessarily wrong: DDInter is pairwise and may omit or rate them differently.
- The graph explains **234 of 795** DDInter pairs between catalog drugs with an enzyme path (29%). The rest involve mechanisms outside a CYP-only graph.
- **62** stacked-inhibitor groups (R3) and **7** blocked-escape-route victims (R4), **5** of which (warfarin, aripiprazole, donepezil, duloxetine, repaglinide) need two or more items together, which a pairwise table cannot express.

These numbers describe a modest catalog (77 items) and will change as it grows.

## Limits and out of scope

- Coverage is small by design: 77 common medicines, supplements and foods, 7 CYP enzymes (1A2, 2B6, 2C8, 2C9, 2C19, 2D6, 3A4) and 100 FDA-sourced substrate, inhibitor and inducer edges. Quality over coverage.
- Out of scope: dosing, kidney or liver adjustment, pharmacogenomics, pharmacodynamic effects such as QT prolongation, transporters, and broad brand-name coverage.
- The FDA edges are a hand transcription of selected examples, not the full table. Each edge carries its source URL.
- "Safer alternatives" are same-ATC-class drugs that don't depend on the blocked enzyme. They are a prompt for a conversation with a prescriber, not a recommendation.

## Statement of tools

- **Relate capabilities:** embedded graph store (`.rl` single file), Python client `relate-db`, `@relate/relate-wasm` in a Web Worker, Cypher, `relate serve --mcp`.
- **Third-party tools:** TanStack Start, React, Tailwind CSS, Vite, pandas, Bun.
- **Data sources:** [FDA substrates, inhibitors and inducers table](https://www.fda.gov/drugs/drug-interactions-labeling/drug-development-and-drug-interactions-table-substrates-inhibitors-and-inducers), [FDA examples of CYP interactions](https://www.fda.gov/drugs/drug-interactions-labeling/healthcare-professionals-fdas-examples-drugs-interact-cyp-enzymes-and-transporter-systems), [DDInter](https://ddinter.scbdd.com) (CC BY-NC-SA 4.0).
- **AI tools used:** the project scaffold came from Lovable, and Kiro (an AI coding agent) wrote and edited code and docs. The author reviewed the output and the data.
- **Reused code:** the UI primitives in `src/components/ui` are shadcn/ui components generated by the Lovable scaffold. All other work is dated after Nov 11.

## Licenses

Code: Apache-2.0 ([`LICENSE`](LICENSE)). Data derived from DDInter, including `data/medpath.rl` and `public/seed.json`: CC BY-NC-SA 4.0, non-commercial ([`DATA_LICENSE`](DATA_LICENSE)). FDA content is a U.S. government work; cite it.
