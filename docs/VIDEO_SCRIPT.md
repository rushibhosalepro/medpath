# MedPath demo video: script and shot list

Target length **1:50** (the hackathon allows 1 to 2 minutes). About 250 spoken words at a calm pace. Screen recording with a voice-over is enough. Every segment shows something real that runs.

## Before you record

| Step | Detail |
|---|---|
| Browser | Chrome or Edge, **incognito window** (so the example list loads as a first visit), 1440×900, zoom 100%, bookmarks bar hidden |
| Live site | https://p01--medpath-deploy--mzztlpyxqjgs.code.run/ . Open it, wait for the graph, then keep the tab ready |
| Terminal | Large font (18 pt or more). Open it in `medpath/`. Have two tabs: one for `relate serve`, one spare |
| MCP client | Claude Code, Cursor or Kiro with the MedPath MCP config (see shot 6) already added and tested once |
| Recorder | OBS Studio (free) or Windows Game Bar (Win+G). 1080p, 30 fps, record your voice on the same take or as a separate track |
| Editor | Clipchamp (Windows) or DaVinci Resolve. Add captions: judges often watch muted |
| Do first | Rehearse once. Close chat apps and notifications. Zoom the page so text is readable at 720p |

## Spoken script and shots

Times are targets. Read the voice-over column; the screen column says what the viewer sees.

### Shot 1: the hook (0:00 to 0:10)
- **Screen:** the live demo's first screen, already showing the graph with the blood-thinner example lit (use `docs/first-screen.png` as a still if you need to start with a title). Slow zoom toward the red verdict bar.
- **Voice:** "Five medicines. Each one passes a pairwise check. Together, one of them may be risky, and no table of pairs can tell you why."

### Shot 2: the idea in one picture (0:10 to 0:25)
- **Screen:** a plain text card (build it in the editor, no screenshot). Three boxes in a row: `Clarithromycin` → `CYP3A4 (liver enzyme)` ← `Simvastatin`. The arrow into the enzyme is red and labelled "blocks". The arrow from the enzyme to simvastatin is dashed and labelled "clears".
- **Voice:** "Your body clears medicines through liver enzymes. If one medicine blocks the enzyme another one needs, the second can build up. That hidden path is the explanation. A graph can follow it."

### Shot 3: the demo, the blocked escape route (0:25 to 0:55)
- **Screen:** live site, one continuous take.
  1. The graph with the five example medicines lit (warfarin, fluconazole, ciprofloxacin, metoprolol, paroxetine). Move the cursor along the red lines to CYP3A4, CYP2C9 and CYP1A2.
  2. Scroll down one screen to the verdict ("Check first: Ask a pharmacist before the next dose").
  3. Open the first warning, "Every way the body clears warfarin is blocked". Pause on its path diagram.
  4. Click **Copy** on "Say this to the pharmacist".
  5. Switch on **Show Cypher** and let the query show for two seconds.
- **Voice:** "Here, warfarin leaves the body through three enzymes. Fluconazole blocks two of them. Ciprofloxacin blocks the third. Neither drug closes every route alone, but together they do. MedPath finds that by following paths, shows the path, and gives you a sentence to read to the pharmacist. Every warning shows the Cypher that found it."
- **Fallback if the live take fails:** cut between `docs/graph-warfarin.png` (hold 5 s) and `docs/answer.png` (hold 8 s).

### Shot 4: add your own (0:55 to 1:10)
- **Screen:** scroll back to the top. Click **Clear**. In the search box type `zocor`; the dropdown shows "Zocor, brand of Simvastatin". Press Enter. Then click the **Grapefruit juice** chip. Click a dot in the graph (for example Clarithromycin) and watch the new warning appear.
- **Voice:** "You can search by brand name, add foods and supplements, or just click a dot in the graph. The answer updates straight away, in your browser."

### Shot 5: the complete graph and the Relate store (1:10 to 1:25)
- **Screen:**
  1. Click **Complete graph** in the header. Hold on the page for 4 s (the purple haze is every DDInter pair). If the recording is not smooth, use `docs/graph-page.png` instead.
  2. Cut to the terminal. Run: `relate -d data/medpath.rl "MATCH (a:Drug {id:'clarithromycin'})-[i:INHIBITS]->(e:Enzyme)<-[s:SUBSTRATE_OF]-(b:Drug {id:'simvastatin'}) RETURN a.name, e.name, b.name, i.strength"`. Show the one-row result.
- **Voice:** "This is the whole graph, from one Relate file in single-file mode. 204 items, 6,002 relationships, and every edge has a source. The browser runs the same graph with Relate's WebAssembly build, so your list never leaves your device."

### Shot 6: the agent angle (1:25 to 1:45)
- **Screen:** split view or two cuts.
  1. Terminal tab 1: `relate serve --database data/medpath.rl --mcp 7475 --read-only --auth none`. Leave it running.
  2. Your MCP client. Paste the prompt below. Show the agent calling `read_cypher` and the table that comes back. Stop when the agent writes its answer.
- **Voice:** "The same graph is available to AI agents through Relate's MCP server. This agent gets explainable paths from the graph instead of guessing."

### Shot 7: evidence and close (1:45 to 1:58)
- **Screen:** a plain results card, then the end card.
  - Results card text (large, three lines):
    `924 of 1,203 high-severity predictions that DDInter could list are rated Major or Moderate (77%)`
    `15 medicines can have every clearance route blocked`
    `No server. No API key. Informational only, not medical advice.`
  - End card: MedPath name, live demo URL, `github.com/rushibhosalepro/medpath`, tags `relate` and `relate-neo4j-hackathon`.
- **Voice:** "We checked the graph against DDInter: 77 percent of its strongest predictions are rated Major or Moderate there. MedPath: find the hidden path, and ask your pharmacist."

Word count of the voice column is about 255. If the cut is over 2:00, drop the Cypher beat in shot 3 and the grapefruit chip in shot 4.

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
| `graph.png` | Slow zoom under shot 5 if you want a calmer shot | Devpost gallery image 1 (the "wow" image), README |
| `graph-page.png` | Fallback for shot 5 | Devpost gallery image 4 |
| Concept card (shot 2), results card and end card (shot 7) | Make in the editor | Optional: export the concept card as a Devpost image |

Suggested Devpost gallery order: `graph.png`, `graph-warfarin.png`, `answer.png`, `graph-page.png`, `first-screen.png`.

## Say and avoid
- Say "may build up", "may be risky" and "ask your pharmacist".
- Do not say "dangerous combination", "safe replacement", "this is safe" or "stop taking". Alternatives are questions for a prescriber.
- Keep the disclaimer visible on screen at least once (the page footer and the answer both show it).

## After recording
1. Export 1080p MP4. Upload to YouTube as **unlisted** (or Vimeo) so judges need no login.
2. Paste the link into `docs/DEVPOST.md` (the "Demo video" line) and into the Devpost submission's video field. Add a "Demo video" link to the top of `README.md`.
3. Add the gallery images in the order above.
4. Post the link for public voting (LinkedIn or the Neo4j Discord) before the voting period ends.

## 60-second cut (if you need it shorter)
Shot 1 (8 s), shot 2 (10 s), shot 3 without Cypher (22 s), shot 5 terminal only (8 s), shot 7 results line only (8 s). Skip shots 4 and 6.
