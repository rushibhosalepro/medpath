# MedPath

**Your medicines may be safe alone. Together, they may not be. MedPath finds the hidden liver-enzyme path between them, in your browser, on a Relate graph.**

[**Live demo**](https://p01--medpath-deploy--mzztlpyxqjgs.code.run/) · [**Demo video (1:50)**](https://youtu.be/bJmsUGRXGTM) · [Complete graph](https://p01--medpath-deploy--mzztlpyxqjgs.code.run/graph) · Topics: `relate`, `relate-neo4j-hackathon` · Entry for the Relate by Neo4j hackathon

> **Informational only, not medical advice.** No warning does not mean a combination is safe. Ask your pharmacist or doctor.

> **Full Relate graph (`204` substances, `272` enzyme edges, `6,002` relationships)**

> ![Full MedPath graph stored in data/medpath.rl](docs/full-graph.png)
> ![The first screen of the demo: the graph with an example list lit up, the verdict above it and the search box on the left](docs/first-screen.png)

## Use case

**The problem.** Someone takes five medicines. A lookup table says each pair is fine. But the body clears medicines through a small set of liver enzymes, and one medicine can block the enzyme that another one needs. The second medicine then builds up. A table of pairs cannot show why, and it cannot see when several medicines together close every way out.

**The user.** A caregiver looking after a parent with six or more medicines, supplements and foods (grapefruit juice and St. John's wort count). Pharmacists and AI agents are the secondary users: the pharmacist gets a clear sentence to check, the agent gets explainable context instead of guessing.

**The idea in one example.**

```
Clarithromycin --blocks--> CYP3A4 <--clears-- Simvastatin
```

Simvastatin is cleared by the liver enzyme CYP3A4. Clarithromycin blocks that enzyme, so simvastatin may build up. The enzyme in the middle is the explanation, and it is what a table of pairs leaves out.

**The part only a graph can do: the blocked escape route (R4).** Warfarin leaves the body through three enzymes: CYP2C9, CYP1A2 and CYP3A4. Fluconazole blocks CYP2C9 and CYP3A4. Ciprofloxacin blocks CYP1A2. Neither drug closes every route alone, but together they do. MedPath finds that by following paths, and shows all of them.

**What connects to what.** Medicines, supplements and foods (nodes) connect to liver enzymes (nodes) by three relationships: _blocks_, _speeds up_ and _is cleared by_. Two items on a person's list are linked when a path joins them through an enzyme. Every edge keeps its strength and its source link.

**What you do in the app.**

1. Add medicines by generic or brand name, or click a dot in the graph.
2. Read the verdict and the ranked warnings, each in plain English with a severity and its sources.
3. Open a warning to see the path and the exact Cypher that found it.
4. Copy a ready sentence to say to the pharmacist, or print the page. Same-class alternatives are listed as questions for a prescriber, not as advice.

**What it looks for.**

| Rule | Pattern                                                               | What it finds                                                  |
| ---- | --------------------------------------------------------------------- | -------------------------------------------------------------- |
| R1   | `(a)-[:INHIBITS]->(e)<-[:SUBSTRATE_OF]-(b)`                           | A blocks the enzyme that clears B                              |
| R2   | `(a)-[:INDUCES]->(e)<-[:SUBSTRATE_OF]-(b)`                            | A speeds up clearance of B, so B may stop working              |
| R3   | 2 or more list items inhibit the same enzyme of B                     | Stacked blockers                                               |
| R4   | Every enzyme that clears B is inhibited by something else on the list | **Blocked escape route**                                       |
| R5   | `(a)-[:INTERACTS_WITH]-(b)`                                           | A pair that DDInter lists directly, shown beside the mechanism |

Severity is inhibitor strength × substrate sensitivity (FDA definitions), raised to the DDInter level when DDInter also lists the pair.

**Try it in 30 seconds.** Open the live demo. A blood-thinner example is already loaded, so the graph shows its paths lit and the warnings sit directly below. Open the first warning ("Every way the body clears warfarin is blocked"), click "Show Cypher", then click any dot in the graph to add it to the list. The header link "Complete graph" opens the whole graph on its own page.

## How it uses Relate

- **Mode:** single file (`data/medpath.rl`)
- **Why this mode:** MedPath's graph is a curated, read-mostly reference dataset (FDA and DDInter edges) that changes only when the data is rebuilt, so one portable file that ships with the code (data/medpath.rl) fits better than a directory to manage or an in-memory graph that disappears when the app stops. A person's own medicine list is the only private data, and it is written to a temporary in-memory Relate database in the browser and never saved, so the file holds what is shared and nothing personal is stored.
- **What the graph models:** `Drug {id, name, synonyms, kind}` (kind: drug, food, supplement or exposure), `Enzyme`, `AtcClass` and `MedList`. Relationships: `SUBSTRATE_OF {sensitivity}`, `INHIBITS {strength}`, `INDUCES {strength}` (each with source and source URL), `INTERACTS_WITH {level}`, `IN_CLASS` and `TAKES`.

**Why Relate at all.**

- **Embedded.** Relate runs inside the page (WebAssembly), so there is no database server and no API key, and a medicine list never leaves the device. For health data that is the point, not a convenience.
- **The question is a path.** The hidden interaction is a two-hop path (drug, enzyme, drug) and the blocked escape route is a set check over paths. Both are short Cypher queries, and each warning can show the query that produced it.
- **One file.** The committed `data/medpath.rl` can be opened, queried and served to an agent by anyone, with the same graph used by the app, the tests and MCP.
- **Agent-ready.** `relate serve --mcp` gives an AI agent the same explainable paths, with errors and limits meant for agents.

Relate does the reasoning, not just the storage. Every warning is a path that a Cypher query returns, and the app only collects the list and presents the result. The same queries (`queries/*.cypher`) run in the browser, in the Python tests and over MCP.

- **In the browser.** `@relate/relate-wasm` runs in a Web Worker (`src/workers/medpath.worker.ts`). The WASM build opens an in-memory database, not a `.rl` file, so the worker replays `public/seed.json`, the Cypher statements the ETL used to build the same graph. Your list is written as a `(:MedList)-[:TAKES]->(:Drug)` subgraph at runtime and never leaves your device. There is no server and no API key.
- **For agents.** `relate serve --database data/medpath.rl --mcp 7475` exposes the same graph over MCP (`get_schema`, `read_cypher`). See [`mcp/README.md`](mcp/README.md). `node tests/mcp_smoke.mjs` starts the server and calls it.
- **Cypher used.** Multi-hop pattern matching, `EXISTS { MATCH ... }` subqueries and `all()` for R4's set coverage, `UNWIND` writes, `collect` with map projections, `CASE`.

### The graph

![The complete MedPath graph in Relate: 188 medicines, supplements and foods around the 7 liver enzymes that clear them, joined by 272 enzyme edges and 4,764 DDInter drug pairs](docs/graph.png)

Each dot is a medicine, supplement or food. Each of the 7 pills is a liver enzyme. A red line means the item **blocks** the enzyme, an amber line means it **speeds it up**, and a dashed line means the enzyme **clears** the item. The purple haze is the 4,764 DDInter drug-pair edges between these medicines (the store holds 5,538 in total; the rest involve drugs with no enzyme data). ATC classes are stored too but not drawn. The app draws this on its own page, `/graph`, so the main page stays fast.

With a list, its edges light up, and the answer sits directly below the graph:

![The graph with a blood-thinner list lit up: warfarin, fluconazole, ciprofloxacin, metoprolol and paroxetine](docs/graph-warfarin.png)

![The answer: a verdict, who is affected, and the path from fluconazole and ciprofloxacin through three enzymes to warfarin](docs/answer.png)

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
python etl/fetch_fda.py            # (optional, network) FDA CYP table -> data/raw/fda_cyp_table.csv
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

To look at the store directly:

```sh
relate -d data/medpath.rl "MATCH (a:Drug {id:'clarithromycin'})-[i:INHIBITS]->(e:Enzyme)<-[s:SUBSTRATE_OF]-(b:Drug {id:'simvastatin'}) RETURN a.name, e.name, b.name, i.strength"
```

### Deploy

The app is a TanStack Start site. The Relate graph runs in the visitor's browser, so the server only serves files and needs no database, secrets or API keys. The `Dockerfile` builds a self-contained Node server (`NITRO_PRESET=node-server`) on port 8080. On [Northflank](https://northflank.com), create a combined service from this repository, choose the Dockerfile build and expose port 8080. Locally:

```sh
NITRO_PRESET=node-server bun run build
PORT=3000 node .output/server/index.mjs
```

The default `bun run build` targets Cloudflare Workers (the Lovable setup). The 7 MB WebAssembly file is also shipped as a 2.6 MB gzip copy (`scripts/compress-wasm.mjs`), because many hosts do not compress `.wasm`.

## Where the data lives

| Path                                                  | What                                                                                                         |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `data/medpath.rl`                                     | **The persistent Relate store** (single file, committed)                                                     |
| `public/seed.json`                                    | The same graph as Cypher statements, loaded in the browser                                                   |
| `public/graph-layout.json`                            | Fixed positions for the graph drawing (`etl/layout.py`)                                                      |
| `queries/*.cypher`                                    | R1 to R5, alternatives, search, list writes and the graph views. The app and the tests run these exact files |
| `data/raw/fda_cyp_table.csv`                          | Every CYP edge in the FDA table (259 edges, 191 substances), parsed by `etl/fetch_fda.py`                    |
| `data/raw/drug_catalog_curated.csv`                   | Hand-made names, synonyms and ATC classes for the first 77 items                                             |
| `data/raw/rxnav_cache.json`                           | ATC class and brand names for the rest, from the NLM RxNav API                                               |
| `data/raw/label_routes.csv`                           | Extra clearance routes from drug labels (the FDA table lists one route per drug)                             |
| `data/raw/drug_catalog.csv`, `fda_selected_edges.csv` | Generated by `etl/import_fda.py`, then loaded by `build_graph.py`                                            |
| `data/curated/*.csv`                                  | Cleaned edges that the ETL loads                                                                             |
| `docs/*.png`                                          | Screenshots of the app used in this README                                                                   |

## Measured result

`eval/validate.py` compares what the graph predicts with DDInter (full output in [`eval/results.md`](eval/results.md)). The graph has 204 items, 6,002 relationships and 272 enzyme edges (250 from the FDA table, 22 from drug labels).

- **Strongest predictions hold up.** Of the **1,203** high-severity drug pairs the graph predicts through an enzyme and that DDInter could list, DDInter rates **924 (77%)** Major or Moderate.
- **Overall precision proxy.** Of the **2,295** moderate-or-high predictions that DDInter's download can contain, **1,557 (68%)** are listed. DDInter's download only has pairs where one drug is in ATC class A, B, D, H, L, P, R or V, so a missing pair elsewhere (for example itraconazole + midazolam) is not evidence against the graph. Counting every pair, the figure is 46%.
- **Explanations.** Where both drugs have FDA enzyme data, the graph explains **1,806 of 4,764** DDInter pairs (38%), and **750 of 1,558** Major pairs (48%). The rest involve mechanisms outside a CYP-only graph, such as pharmacodynamic effects and transporters.
- **Patterns a pair table cannot express.** **112** stacked-inhibitor groups (R3) and **15** blocked-escape-route victims (R4). For **11** of them (warfarin, aripiprazole, donepezil, duloxetine, haloperidol, olanzapine, repaglinide, risperidone, tramadol, zolpidem, eliglustat) no single item blocks every route, so it takes two or more together.

R4 counts only moderate or strong inhibitors as "blocking" a route; weak inhibitors are ignored. Tests: 9 rule tests (`tests/test_rules.py`, including clarithromycin + simvastatin and the warfarin and duloxetine blocked routes), a WASM smoke test and an MCP smoke test.

## Limits and out of scope

- Coverage: 204 medicines, supplements and foods and 7 CYP enzymes (1A2, 2B6, 2C8, 2C9, 2C19, 2D6, 3A4). Fixed-dose combinations and research probe substrates in the FDA table are skipped.
- Out of scope: dosing, kidney or liver adjustment, pharmacogenomics, pharmacodynamic effects such as QT prolongation, transporters, and broad brand-name coverage.
- Every CYP edge in the FDA table is loaded (transporter columns are not). Each edge carries its source URL. The FDA table lists each drug under the one pathway where it is an index substrate, so almost every substrate has a single route. The extra routes that R4 needs (for example R-warfarin via CYP1A2 and CYP3A4) come from drug labels, are marked `Drug label` with a DailyMed search link, and are listed in `data/raw/label_routes.csv`. Check them before relying on them.
- The FDA page is read from the Internet Archive copy (snapshot 2025-12-28) when fda.gov refuses automated requests. The parsed table is committed.
- Brand names and ATC classes for the 127 items added from the FDA table come from the NLM RxNav API and are not hand-checked.
- "Safer alternatives" are same-ATC-class drugs that don't depend on the blocked enzyme. They are a prompt for a conversation with a prescriber, not a recommendation.

## Statement of tools

- **Relate capabilities:** embedded graph store (`.rl` single file), Python client `relate-db`, `@relate/relate-wasm` in a Web Worker, Cypher, `relate serve --mcp`.
- **Third-party tools:** TanStack Start, React, Tailwind CSS, Vite, pandas, Bun, Northflank (hosting).
- **Data sources:** [FDA substrates, inhibitors and inducers table](https://www.fda.gov/drugs/drug-interactions-labeling/drug-development-and-drug-interactions-table-substrates-inhibitors-and-inducers), [FDA examples of CYP interactions](https://www.fda.gov/drugs/drug-interactions-labeling/healthcare-professionals-fdas-examples-drugs-interact-cyp-enzymes-and-transporter-systems), [NLM RxNav / RxClass](https://lhncbc.nlm.nih.gov/RxNav/) (ATC classes and brand names), [DailyMed drug labels](https://dailymed.nlm.nih.gov/) (extra clearance routes), [DDInter](https://ddinter.scbdd.com) (CC BY-NC-SA 4.0).
- **AI tools used:** the project scaffold came from Lovable, and Kiro (an AI coding agent) wrote and edited code and docs. The author reviewed the output and the data.
- **Reused code:** the UI primitives in `src/components/ui` are shadcn/ui components generated by the Lovable scaffold. All other work is dated after Nov 11.

## Licenses

Code: Apache-2.0 ([`LICENSE`](LICENSE)). Data derived from DDInter, including `data/medpath.rl` and `public/seed.json`: CC BY-NC-SA 4.0, non-commercial ([`DATA_LICENSE`](DATA_LICENSE)). FDA content is a U.S. government work; cite it.
