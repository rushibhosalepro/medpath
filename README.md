# MedPath

**Your medicines may be safe alone. Together, they may not be. MedPath traces how one medicine affects the enzymes that process another (Drug A blocks the liver enzyme that clears Drug B), uncovering hidden interaction risks that pairwise checks can miss, and runs entirely in your browser.**

## The graph

![What a judge sees on the first screen: the graph with an example list already highlighted, the verdict above it, and the search box on the left](docs/first-screen.png)

Open the demo and the graph is already on screen, with a blood-thinner example loaded so its paths are lit. Nothing to scroll, type or click first. The verdict and the warnings sit directly below the graph.

![The complete MedPath graph in Relate: 188 medicines, supplements and foods around the 7 liver enzymes that clear them, joined by 272 FDA and drug-label edges and 4,764 DDInter drug pairs](docs/graph.png)

The `/graph` page as a visitor sees it:

![The /graph page with its heading, the complete graph and the legend](docs/graph-page.png)

This is the complete graph from the Relate store `data/medpath.rl`, drawn by the app on its own page (`/graph`, linked from the header) so the main page stays fast. It reads straight from Relate in the browser. Each dot is a medicine, supplement or food. Each of the 7 pills is a liver enzyme. A red line means the item **blocks** the enzyme, an amber line means it **speeds it up**, and a dashed line means the enzyme **clears** the item. Two medicines are risky together when a path joins them through an enzyme. The purple haze is the 4,764 DDInter drug-pair edges between these medicines (the store holds 5,538 in total, and the rest involve drugs with no enzyme data). ATC classes are stored too but not drawn.

In the demo this graph is the first thing you see, and clicking a dot adds that medicine to your list. With a list, its edges light up:

![The same graph with a blood thinner list highlighted: warfarin, fluconazole, ciprofloxacin, metoprolol and paroxetine](docs/graph-warfarin.png)

Directly below the graph is the answer, with the path behind every warning:

![The answer view: a verdict, who is affected, and the warning path from fluconazole and ciprofloxacin through three enzymes to warfarin](docs/answer.png)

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
python etl/fetch_fda.py           # (optional, network) FDA CYP table -> data/raw/fda_cyp_table.csv
python etl/enrich_rxnav.py         # (optional, network) ATC class and brand names -> data/raw/rxnav_cache.json
python etl/import_fda.py           # FDA table + curated catalog -> data/raw/drug_catalog.csv and fda_selected_edges.csv
python data/raw/fetch_sources.py   # (optional, network) download DDInter CSV splits (once)
python etl/extract_ddinter.py      # filter to catalog drugs -> data/curated/direct_interactions.csv
python etl/build_graph.py          # curated CSVs -> data/medpath.rl, public/seed.json and public/graph-layout.json
python tests/test_rules.py         # known pairs must fire (e.g. clarithromycin + simvastatin)
python eval/validate.py            # metrics against DDInter -> eval/results.md
node tests/mcp_smoke.mjs           # serve the store over MCP and call read_cypher
```

You do not need to run any of this to use the app: the curated CSVs, the store and the seed are committed.

## Deploy
The app is a TanStack Start site. The Relate graph runs in the visitor's browser, so the server only serves files and needs no database, secrets or API keys. The `Dockerfile` builds a self-contained Node server (`NITRO_PRESET=node-server`) and listens on port 8080. On [Northflank](https://northflank.com), create a combined service from this repository, choose the Dockerfile build, and expose port 8080 publicly. Locally:
```sh
NITRO_PRESET=node-server bun run build
PORT=3000 node .output/server/index.mjs
```
The default `bun run build` targets Cloudflare Workers (the Lovable setup).
## Where the data lives

| Path | What |
|---|---|
| `data/raw/fda_cyp_table.csv` | Every CYP edge in the FDA table (259 edges, 191 substances), parsed by `etl/fetch_fda.py` |
| `data/raw/drug_catalog_curated.csv` | Hand-made names, synonyms and ATC classes for the first 77 items |
| `data/raw/rxnav_cache.json` | ATC class and brand names for the rest, from the NLM RxNav API |
| `data/raw/label_routes.csv` | Extra clearance routes from drug labels (the FDA table lists one route per drug) |
| `data/raw/drug_catalog.csv`, `fda_selected_edges.csv` | Generated by `etl/import_fda.py`, then loaded by `build_graph.py` |
| `data/curated/*.csv` | Cleaned edges that the ETL loads |
| `data/medpath.rl` | The persistent Relate store |
| `public/seed.json` | The same graph as Cypher statements, loaded in the browser |
| `public/graph-layout.json` | Fixed positions for the graph drawing (`etl/layout.py`) |
| `docs/*.png` | Screenshots of the app used in this README |
| `queries/*.cypher` | R1–R5, alternatives, search and list writes. The app and the tests run these exact files |

## Measured result
`eval/validate.py` compares what the graph predicts with DDInter (full output in [`eval/results.md`](eval/results.md)). The graph has 204 items, 6,002 relationships and 272 FDA or label enzyme edges.
- **Strongest predictions hold up.** Of the **1,203** high-severity drug pairs the graph predicts through an enzyme and that DDInter could list, DDInter rates **924 (77%)** Major or Moderate.
- **Overall precision proxy.** Of the **2,295** moderate-or-high predictions that DDInter's download can contain, **1,557 (68%)** are listed. DDInter's download only has pairs where one drug is in ATC class A, B, D, H, L, P, R or V, so a missing pair elsewhere (for example itraconazole + midazolam) is not evidence against the graph. Counting every pair, the figure is 46%.
- **Explanations.** Where both drugs have FDA enzyme data, the graph explains **1,806 of 4,764** DDInter pairs (38%), and **750 of 1,558** Major pairs (48%). The rest involve mechanisms outside a CYP-only graph, such as pharmacodynamic effects and transporters.
- **Patterns a pair table cannot express.** **112** stacked-inhibitor groups (R3) and **15** blocked-escape-route victims (R4). For **11** of them (warfarin, aripiprazole, donepezil, duloxetine, haloperidol, olanzapine, repaglinide, risperidone, tramadol, zolpidem, eliglustat) no single item blocks every route, so it takes two or more together.
R4 counts only moderate or strong inhibitors as "blocking" a route; weak inhibitors are ignored.
## Limits and out of scope

- Coverage: 204 medicines, supplements and foods and 7 CYP enzymes (1A2, 2B6, 2C8, 2C9, 2C19, 2D6, 3A4). Fixed-dose combinations and research probe substrates in the FDA table are skipped.
- Out of scope: dosing, kidney or liver adjustment, pharmacogenomics, pharmacodynamic effects such as QT prolongation, transporters, and broad brand-name coverage.
- Every CYP edge in the FDA table is loaded (transporter columns are not). Each edge carries its source URL. The FDA table lists each drug under the one pathway where it is an index substrate, so almost every substrate has a single route. The extra routes that R4 needs (for example R-warfarin via CYP1A2 and CYP3A4) come from drug labels, are marked `Drug label` with a DailyMed search link, and are listed in `data/raw/label_routes.csv`. Check them before relying on them.
- The FDA page is read from the Internet Archive copy (snapshot 2025-12-28) when fda.gov refuses automated requests. The parsed table is committed.
- Brand names and ATC classes for the 127 items added from the FDA table come from the NLM RxNav API and are not hand-checked.
- "Safer alternatives" are same-ATC-class drugs that don't depend on the blocked enzyme. They are a prompt for a conversation with a prescriber, not a recommendation.

## Statement of tools

- **Relate capabilities:** embedded graph store (`.rl` single file), Python client `relate-db`, `@relate/relate-wasm` in a Web Worker, Cypher, `relate serve --mcp`.
- **Third-party tools:** TanStack Start, React, Tailwind CSS, Vite, pandas, Bun.
- **Data sources:** [FDA substrates, inhibitors and inducers table](https://www.fda.gov/drugs/drug-interactions-labeling/drug-development-and-drug-interactions-table-substrates-inhibitors-and-inducers), [FDA examples of CYP interactions](https://www.fda.gov/drugs/drug-interactions-labeling/healthcare-professionals-fdas-examples-drugs-interact-cyp-enzymes-and-transporter-systems), [NLM RxNav / RxClass](https://lhncbc.nlm.nih.gov/RxNav/) (ATC classes and brand names), [DailyMed drug labels](https://dailymed.nlm.nih.gov/) (extra clearance routes), [DDInter](https://ddinter.scbdd.com) (CC BY-NC-SA 4.0).
- **AI tools used:** the project scaffold came from Lovable, and Kiro (an AI coding agent) wrote and edited code and docs. The author reviewed the output and the data.
- **Reused code:** the UI primitives in `src/components/ui` are shadcn/ui components generated by the Lovable scaffold. All other work is dated after Nov 11.

## Licenses

Code: Apache-2.0 ([`LICENSE`](LICENSE)). Data derived from DDInter, including `data/medpath.rl` and `public/seed.json`: CC BY-NC-SA 4.0, non-commercial ([`DATA_LICENSE`](DATA_LICENSE)). FDA content is a U.S. government work; cite it.
