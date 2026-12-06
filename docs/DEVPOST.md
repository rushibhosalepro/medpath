# Devpost submission text for MedPath

Copy each block into the matching Devpost field. Numbers come from `eval/results.md` and the committed graph.

## Project name
MedPath

## Tagline (under 200 characters, same as the README one-line pitch)
Your medicines may be safe alone. Together, they may not be. MedPath finds the hidden liver-enzyme path between them, in your browser, on a Relate graph.

## Try it out
- Live demo: https://p01--medpath-deploy--mzztlpyxqjgs.code.run/
- Complete graph page: https://p01--medpath-deploy--mzztlpyxqjgs.code.run/graph
- Code and persistent Relate store: https://github.com/rushibhosalepro/medpath (topics `relate`, `relate-neo4j-hackathon`; the store is `data/medpath.rl`)
- Demo video: https://youtu.be/bJmsUGRXGTM

---

## Devpost "Additional info" form (copy these exact answers)

| Field | Answer |
|---|---|
| Public GitHub repo URL | https://github.com/rushibhosalepro/medpath |
| Which Relate mode does your project use? | **Single file** |
| Path to the persistent store in your repo | `data/medpath.rl` |
| Why did you choose this mode? | MedPath's graph is a curated, read-mostly reference dataset (FDA and DDInter edges) that changes only when the data is rebuilt, so one portable file that ships with the code (data/medpath.rl) fits better than a directory to manage or an in-memory graph that disappears when the app stops. A person's own medicine list is the only private data, and it is written to a temporary in-memory Relate database in the browser and never saved, so the file holds what is shared and nothing personal is stored. |
| Confirm repo is public and Relate is running in your code | Tick the box. Relate runs in the browser (WebAssembly), in the Python build and tests, and over `relate serve --mcp`. |

The "Why did you choose this mode?" text is the same sentence pair as "Why this mode" in the README, as the form asks.

## YouTube upload

**Video:** https://youtu.be/bJmsUGRXGTM (1:50, unlisted is fine)

**Title** (under 100 characters):
```
MedPath: find the hidden liver-enzyme path between your medicines (Relate by Neo4j hackathon)
```

**Description:**
```
Your medicines may be safe alone. Together, they may not be. MedPath finds the hidden liver-enzyme path between them, in your browser, on a Relate graph.

MedPath is an entry for the Relate by Neo4j hackathon. Each medicine can pass a pairwise check and still be risky together, because one medicine can block the liver enzyme that clears another. A table of pairs cannot show that path. A graph can. MedPath builds the graph, finds the path, and shows the exact Cypher that found it. It also finds the blocked escape route: when several medicines together close every way a drug leaves the body.

Chapters
0:00 The problem
0:10 The hidden path in one picture
0:22 Demo: the blocked escape route, and adding your own medicines
0:45 The complete graph, read from Relate
0:58 Querying the Relate store
1:10 Why we chose Relate
1:27 An AI agent over Relate's MCP server
1:38 Results and close

How it uses Relate: single file store (data/medpath.rl), the WebAssembly build in the browser so a medicine list never leaves the device, Cypher for the multi-hop rules, and relate serve --mcp for agents.

Live demo: https://p01--medpath-deploy--mzztlpyxqjgs.code.run/
Code and Relate store: https://github.com/rushibhosalepro/medpath
Data: FDA table of CYP substrates, inhibitors and inducers; NLM RxNav; DailyMed drug labels; DDInter (CC BY-NC-SA 4.0).

Informational only, not medical advice. No warning does not mean a combination is safe. Ask your pharmacist or doctor.

#relate #neo4j #graphdatabase #hackathon #healthtech
```

Chapter times come from the segment lengths in the video project (`video/src/timing.ts`). Check them once in the YouTube player and adjust by a second if a chapter starts a beat early. YouTube needs each chapter to be at least 10 seconds, so "add your own" is folded into the demo chapter.

---

## Project description

### The problem
Someone takes five medicines. A lookup table says each pair is fine. But the body clears medicines through a small set of liver enzymes, and one medicine can block the enzyme that another one needs. The second medicine then builds up. A table of pairs cannot show why that happens, and it cannot see when several medicines together close every way out.

MedPath is for a caregiver looking after a parent with six or more medicines, supplements and foods. Grapefruit juice and St. John's wort count. A pharmacist is the second user: they get a clear sentence to check. An AI agent is the third: it gets explainable context instead of guessing.

### What it does
You add what is in the medicine cabinet, by generic or brand name. MedPath draws a graph of your list and tells you:

- **Which medicine blocks which enzyme, and which medicine that enzyme clears.** For example, clarithromycin blocks CYP3A4, and CYP3A4 clears simvastatin, so simvastatin may build up. The enzyme in the middle is the explanation.
- **When every way out is blocked.** Warfarin leaves the body through three enzymes. Fluconazole blocks two of them and ciprofloxacin blocks the third. Neither drug closes every route alone, but together they do. This is the blocked escape route, and a table of pairs cannot express it.
- **What to do about it, safely.** Each warning has a plain-English sentence, a severity, its sources and a ready sentence to read to the pharmacist. Same-class alternatives are listed only as questions for a prescriber. The app never tells anyone to stop a medicine, and it says that no warning does not mean a combination is safe.

### What connects to what
Medicines, supplements and foods are nodes. Liver enzymes are nodes. Three relationships join them: a medicine **blocks** an enzyme, **speeds up** an enzyme, or **is cleared by** an enzyme. Every edge carries its strength and a link to its source. Two items on a person's list are linked when a path joins them through an enzyme. The store also keeps 5,538 drug pairs that DDInter lists directly, and ATC drug classes for the alternatives.

### How it uses Relate (mode: single file)
We chose the **single file** mode (`data/medpath.rl`). The graph is a curated, read-mostly reference dataset (FDA and DDInter edges) that changes only when the data is rebuilt, so one portable file that ships with the code fits better than a directory to manage or an in-memory graph that disappears when the app stops. A person's own medicine list is the only private data, and it is written to a temporary in-memory Relate database in the browser and never saved. The same file can be opened with `relate -d data/medpath.rl`, served to an agent over MCP, and rebuilt from the CSVs in three commands.

**Why Relate at all.**

- **Embedded.** Relate runs inside the page (WebAssembly), so there is no database server and no API key, and a medicine list never leaves the device. For health data that is the point, not a convenience.
- **The question is a path.** The hidden interaction is a two-hop path (drug, enzyme, drug) and the blocked escape route is a set check over paths. Both are short Cypher queries, and each warning can show the query that produced it.
- **One file.** The committed `data/medpath.rl` can be opened, queried and served to an agent by anyone, with the same graph used by the app, the tests and MCP.
- **Agent-ready.** `relate serve --mcp` gives an AI agent the same explainable paths, with errors and limits meant for agents.

Relate is the reasoning engine, not a place to park data. Every warning is a path that a Cypher query returns. The blocked escape route uses an `EXISTS { MATCH ... }` subquery with `all()` to check that every enzyme that clears a drug is inhibited by something else on the list. The app only collects the list and presents the result.

One graph, three ways in:
1. **Persistent store.** `data/medpath.rl` (single file) is the source of truth, with 204 items, 6,002 relationships and 272 enzyme edges.
2. **Browser, no server.** `@relate/relate-wasm` runs in a Web Worker. The WASM build opens an in-memory database, so the worker replays `public/seed.json`, the Cypher statements the build used to create the same graph. Your list is written into that database as a subgraph and never leaves your device.
3. **Agents over MCP.** `relate serve --database data/medpath.rl --mcp 7475` exposes `get_schema` and `read_cypher`. `node tests/mcp_smoke.mjs` starts the server and runs a real query.

### How we built it
- **Data.** We parsed every CYP edge in the FDA table of substrates, inhibitors and inducers (259 edges for 191 substances). ATC classes and brand names come from the NLM RxNav API. 5,538 interacting pairs come from DDInter. Clearance routes beyond the single route the FDA table gives for each drug come from drug labels and are marked `Drug label` with a DailyMed link.
- **Rules.** Five Cypher rules (R1 blocked enzyme, R2 sped-up enzyme, R3 stacked blockers, R4 blocked escape route, R5 listed pair) live in `queries/*.cypher`. The app, the Python tests and MCP run those same files.
- **App.** TanStack Start and React, with the graph drawn from fixed positions that the build computes. The complete graph has its own page so the main page stays fast. The WebAssembly module ships as a gzip copy (7 MB down to 2.6 MB), which roughly halved load time on a throttled connection.
- **Deploy.** A Dockerfile builds a self-contained Node server, running on Northflank. The server holds no data and needs no keys.

### Measured results
`eval/validate.py` compares the graph's predictions with DDInter:
- Of **1,203** high-severity drug pairs that the graph predicts and that DDInter could list, DDInter rates **924 (77%)** Major or Moderate.
- Of **2,295** moderate-or-high predictions that DDInter's download can contain, **1,557 (68%)** are listed. DDInter's download only covers ATC classes A, B, D, H, L, P, R and V, so we count a missing pair against the graph only when DDInter could have listed it. Counting every pair, the figure is 46%.
- Where both drugs have enzyme data, the graph explains **38%** of DDInter's pairs and **48%** of its Major pairs. The rest involve other mechanisms, such as effects on the heart or on transporters, which a CYP-only graph does not model.
- The graph finds **112** stacked-blocker groups and **15** medicines whose every clearance route can be blocked. For **11** of them, including warfarin, no single other item blocks every route, so it takes two or more together.

### Challenges
- **The FDA table gives each drug one route.** Our first draft had labelled warfarin's other routes as FDA data, which was wrong. We now keep FDA edges and label-derived routes apart, with different sources, and the README says which is which.
- **DDInter is not complete ground truth.** Its download omits pairs where neither drug is in the covered classes, so our first precision number looked worse than it was. We restricted the comparison to pairs DDInter could contain and report both figures.
- **Weak inhibitors.** With the full table, a weak inhibitor was closing escape routes. R4 now counts only moderate or strong inhibitors.
- **A big graph on one page.** Drawing thousands of pair lines hung the browser. We batched them into three paths and moved the complete graph to its own page.

### What we learned
The value is the explanation. A pair table can say that two medicines interact. A graph can say why, can show the third medicine involved, and can show that three medicines together shut every exit. Putting the path on screen, with its source and its Cypher, is what makes the answer something a caregiver can take to a pharmacist.

### What's next
Transporters such as P-gp, so the graph covers more than liver enzymes. Dose and kidney or liver function. A pharmacist review mode. A larger catalog. A hand check of the label-derived routes and of the brand names we took from RxNav.

### Limits we state in the app and the README
Informational only, not medical advice. No warning does not mean a combination is safe. Out of scope: dosing, kidney or liver adjustment, pharmacogenomics, effects such as QT prolongation, transporters, and broad brand coverage. Alternatives are prompts for a prescriber, not recommendations.

---

## Built with
Relate (`relate-db`, `@relate/relate-wasm`, `relate serve --mcp`), Cypher, TanStack Start, React, TypeScript, Tailwind CSS, Vite, Python, pandas, NumPy, Bun, Docker, Northflank.

## Statement of Relate capabilities used
Embedded graph store in a single `.rl` file; Cypher with multi-hop matching, `EXISTS` subqueries, `all()`, `UNWIND`, `collect` and `CASE`; the WebAssembly build in a browser Web Worker; the Python client for the build and the tests; the MCP server (`get_schema`, `read_cypher`).

## Third-party tools
TanStack Start, React, Tailwind CSS, Vite, shadcn/ui components, pandas, NumPy, Bun, Docker, Northflank, Puppeteer (for screenshots only).

## Data sources
FDA table of substrates, inhibitors and inducers (U.S. government work); FDA examples of CYP interactions; NLM RxNav and RxClass (ATC classes and brand names); DailyMed drug labels (extra clearance routes); DDInter (CC BY-NC-SA 4.0, attributed; DDInter-derived files are licensed CC BY-NC-SA 4.0).

## AI tools used
The project scaffold was generated with Lovable. Kiro, an AI coding agent, wrote and edited code, tests and documentation under the author's direction. The author reviewed the output and the data. The app itself calls no AI model and needs no API key.

## Reused code
UI primitives in `src/components/ui` are shadcn/ui components generated by the Lovable scaffold. All other work was done after Nov 11.

---

## Checklist against the hackathon requirements
- [x] Project description: use case and what connects to what (above)
- [x] Public GitHub repo with a README on how to set up and use it
- [x] GitHub topic `relate` (and `relate-neo4j-hackathon`)
- [x] Persistent Relate store: `data/medpath.rl` (single file, committed)
- [x] Working code with Relate running: browser worker, Python tests, MCP server
- [x] Demo video, 1 to 2 minutes: https://youtu.be/bJmsUGRXGTM (1:50)
- [x] README follows the template: Use case, How it uses Relate (mode and why), Setup and run, Where the data lives
- [x] Medical disclaimer in the app and the README
- [x] Data attribution (FDA, NLM, DailyMed, DDInter CC BY-NC-SA 4.0)
- [ ] Post for public voting (LinkedIn or Neo4j Discord)
