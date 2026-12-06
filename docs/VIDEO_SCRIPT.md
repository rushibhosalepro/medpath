# MedPath demo video: script and shot list

Target length **1:55** (the hackathon allows 1 to 2 minutes). About 245 spoken words, which is 1:40 read aloud, plus pauses between shots. Screen recording with a voice-over is enough. Every segment shows something real that runs.

Two things the video must make clear, because the judges score them most:
1. **Why we chose Relate** (shot 5, with the on-screen card).
2. **The Relate graph itself**: the complete graph read out of Relate, and the Relate store queried live in a terminal (shots 5 and 6).

## Before you record

| Step | Detail |
|---|---|
| Browser | Chrome or Edge, **incognito window** (so the example list loads as a first visit), 1440×900, zoom 100%, bookmarks bar hidden |
| Live site | https://p01--medpath-deploy--mzztlpyxqjgs.code.run/ . Open it, wait for the graph, then keep the tab ready |
| Terminal | Large font (18 pt or more). Open it in `medpath/`. Have two tabs: one for `relate serve`, one spare |
| File explorer | Open the `medpath/data/` folder so `medpath.rl` is visible with its size |
| MCP client | Claude Code, Cursor or Kiro with the MedPath MCP config (see shot 6) already added and tested once |
| Recorder | OBS Studio (free) or Windows Game Bar (Win+G). 1080p, 30 fps, record your voice on the same take or as a separate track |
| Editor | Clipchamp (Windows) or DaVinci Resolve. Add captions: judges often watch muted |
| Do first | Rehearse once. Close chat apps and notifications. Zoom the page so text is readable at 720p |

## Spoken script and shots

Times are targets. Read the voice-over column; the screen column says what the viewer sees.

### Shot 1: the hook (0:00 to 0:08)
- **Screen:** the live demo's first screen, already showing the graph with the blood-thinner example lit (use `docs/first-screen.png` as a still if you need to start with a title). Slow zoom toward the red verdict bar.
- **Voice:** "Five medicines. Each one passes a pairwise check. Together, one may be risky, and no table of pairs can tell you why."

### Shot 2: the idea in one picture (0:08 to 0:20)
- **Screen:** a plain text card (build it in the editor). Three boxes in a row: `Clarithromycin` → `CYP3A4 (liver enzyme)` ← `Simvastatin`. The arrow into the enzyme is red and labelled "blocks". The arrow from the enzyme to simvastatin is dashed and labelled "clears".
- **Voice:** "Your body clears medicines through liver enzymes. If one medicine blocks the enzyme another needs, the second can build up. That hidden path is the explanation, and a graph can follow it."

### Shot 3: the demo, the blocked escape route (0:20 to 0:45)
- **Screen:** live site, one continuous take.
  1. The graph with the five example medicines lit (warfarin, fluconazole, ciprofloxacin, metoprolol, paroxetine). Move the cursor along the red lines to CYP3A4, CYP2C9 and CYP1A2.
  2. Scroll down one screen to the verdict ("Check first: Ask a pharmacist before the next dose").
  3. Open the first warning, "Every way the body clears warfarin is blocked". Pause on its path diagram.
  4. Click **Copy** on "Say this to the pharmacist".
- **Voice:** "Warfarin leaves the body through three enzymes. Fluconazole blocks two of them, ciprofloxacin blocks the third. Neither closes every route alone, together they do. MedPath finds that by following paths, and gives you a sentence for the pharmacist."
- **Fallback if the live take fails:** cut between `docs/graph-warfarin.png` (hold 5 s) and `docs/answer.png` (hold 7 s).

### Shot 4: add your own (0:45 to 0:53, optional, cut first if you run long)
- **Screen:** scroll back up. Type `zocor` in the search box (the dropdown shows "Zocor, brand of Simvastatin"), press Enter, then click a dot in the graph and watch the answer update.
- **Voice:** "Search by brand name, or click a dot in the graph. The answer updates straight away."

### Shot 5: the Relate graph, and why we chose Relate (0:53 to 1:25)
This is the shot that answers the rubric's biggest question: how are you using Relate, and why.

**5a. The complete graph, read from Relate (0:53 to 1:03)**
- **Screen:** click **Complete graph** in the header. Hold for 5 s while the cursor sweeps from CYP3A4 to the smaller clusters. Add a small on-screen label: **"Read from Relate, in the browser"**. If the recording is not smooth, use `docs/graph-page.png`.
- **Voice:** "This is the whole graph, read straight out of Relate. 204 items, 7 liver enzymes, 272 enzyme edges, and in purple every drug pair DDInter lists."

**5b. The Relate store, queried live (1:03 to 1:13)**
- **Screen:** cut to the terminal. In the file explorer, show `data/medpath.rl` for 2 s. Then run these two commands, one after the other, and let each result show:
  ```
  relate -d data/medpath.rl "MATCH (n) RETURN labels(n)[0] AS label, count(*) AS n ORDER BY n DESC"
  relate -d data/medpath.rl "MATCH (a:Drug {id:'clarithromycin'})-[i:INHIBITS]->(e:Enzyme)<-[s:SUBSTRATE_OF]-(b:Drug {id:'simvastatin'}) RETURN a.name, e.name, b.name, i.strength"
  ```
- **Voice:** "The graph lives in one Relate file you can open and query. This one query is the hidden path: clarithromycin, CYP3A4, simvastatin."

**5c. Why Relate (1:13 to 1:25)**
- **Screen:** a card with four short lines, appearing one by one while you speak:
  - `Embedded: runs inside the page. No server, no API key.`
  - `Private: your list never leaves your device.`
  - `One file: data/medpath.rl, easy for anyone to open.`
  - `Cypher paths + MCP: multi-hop rules, and the same graph for agents.`
  Optional proof for 3 s under the card: open DevTools, Network tab, click a dot in the graph, show that no request is sent.
- **Voice:** "Why Relate? It's embedded, so the whole graph runs in your browser and your medicine list never leaves your device. It's one file anyone can inspect. Cypher gives us the multi-hop paths and the blocked-route check, and the same graph serves agents over MCP."

### Shot 6: the agent angle (1:25 to 1:45)
- **Screen:**
  1. Terminal tab 1: `relate serve --database data/medpath.rl --mcp 7475 --read-only --auth none`. Leave it running.
  2. Your MCP client. Paste the prompt below. Show the agent calling `read_cypher` and the table that comes back. Stop when the agent writes its answer.
- **Voice:** "An AI agent can ask the same graph over Relate's MCP server, and get explainable paths instead of guessing."

### Shot 7: evidence and close (1:45 to 1:55)
- **Screen:** a plain results card, then the end card.
  - Results card text (large, three lines):
    `924 of 1,203 high-severity predictions that DDInter could list are rated Major or Moderate (77%)`
    `15 medicines can have every clearance route blocked`
    `No server. No API key. Informational only, not medical advice.`
  - End card: MedPath name, live demo URL, `github.com/rushibhosalepro/medpath`, tags `relate` and `relate-neo4j-hackathon`.
- **Voice:** "Checked against DDInter, 77 percent of the graph's strongest predictions are rated Major or Moderate. MedPath: find the hidden path, and ask your pharmacist."

Voice-over is about 245 words. If the cut runs over 2:00, drop shot 4 first, then the optional DevTools proof in 5c.

## The MCP prompt and what it should do (shot 6)

MCP client config (Claude Code `.mcp.json` or Cursor `.cursor/mcp.json`):

```json
{ "mcpServers": { "medpath": { "type": "http", "url": "http://127.0.0.1:7475/mcp" } } }
```

Prompt to paste:

> Use the medpath MCP server. This person takes warfarin, fluconazole, ciprofloxacin, metoprolol and paroxetine. Using read_cypher only, find which medicine blocks which enzyme that clears which other medicine, and tell me whether every enzyme that clears warfarin is blocked by another medicine on the list. Show the path for each finding. Do not guess.

The server is read-only, so the agent should use queries that name the medicines. If it needs help, these two work (checked against the committed store):

```cypher
MATCH (a:Drug)-[i:INHIBITS]->(e:Enzyme)<-[s:SUBSTRATE_OF]-(b:Drug)
WHERE a.id IN ['warfarin','fluconazole','ciprofloxacin','metoprolol','paroxetine']
  AND b.id IN ['warfarin','fluconazole','ciprofloxacin','metoprolol','paroxetine'] AND a.id <> b.id
RETURN a.name AS blocker, i.strength AS strength, e.name AS enzyme, b.name AS victim ORDER BY victim
```
Expected: paroxetine blocks CYP2D6 for metoprolol, and fluconazole and ciprofloxacin block warfarin's enzymes.

```cypher
MATCH (b:Drug {id:'warfarin'})-[:SUBSTRATE_OF]->(e:Enzyme)
OPTIONAL MATCH (x:Drug)-[i:INHIBITS]->(e)
WHERE x.id IN ['fluconazole','ciprofloxacin','metoprolol','paroxetine'] AND i.score >= 2
RETURN e.name AS enzyme, collect(x.name) AS blockers ORDER BY enzyme
```
Expected: CYP1A2 has ciprofloxacin, CYP2C9 has fluconazole, CYP3A4 has fluconazole and ciprofloxacin, so no route is free.

## Where each screenshot goes

| Asset (in `docs/`) | Use in the video | Use elsewhere |
|---|---|---|
| `first-screen.png` | Still for shot 1 if the live page is slow to load | **Devpost cover / thumbnail**, README top |
| `graph-warfarin.png` | Fallback for shot 3 | Devpost gallery image 2 |
| `answer.png` | Fallback for shot 3 | Devpost gallery image 3 |
| `graph.png` | Slow zoom under shot 5a if you want a calmer shot | Devpost gallery image 1 (the "wow" image), README |
| `graph-page.png` | Fallback for shot 5a | Devpost gallery image 4 |
| Concept card (shot 2), "Why Relate" card (5c), results card and end card (shot 7) | Make in the editor | Optional: export the "Why Relate" card as a Devpost image |

Suggested Devpost gallery order: `graph.png`, `graph-warfarin.png`, `answer.png`, `graph-page.png`, `first-screen.png`.

## Say and avoid
- Say "may build up", "may be risky" and "ask your pharmacist".
- Do not say "dangerous combination", "safe replacement", "this is safe" or "stop taking". Alternatives are questions for a prescriber.
- Say "Relate" by name each time you mean the graph engine (shots 5a, 5b, 5c and 6), so a muted viewer reading captions still sees it.
- Keep the disclaimer visible on screen at least once (the page footer and the answer both show it).

## After recording
1. Export 1080p MP4. Upload to YouTube as **unlisted** (or Vimeo) so judges need no login.
2. Paste the link into `docs/DEVPOST.md` (the "Demo video" line) and into the Devpost submission's video field. Add a "Demo video" link to the top of `README.md`.
3. Add the gallery images in the order above.
4. Post the link for public voting (LinkedIn or the Neo4j Discord) before the voting period ends.

## 60-second cut (if you need it shorter)
Shot 1 (8 s), shot 2 (10 s), shot 3 (20 s), shot 5b and 5c only (15 s), shot 7 results line (7 s). Skip shots 4, 5a and 6.
