# MedPath video - recording checklist for you

Target: 1:55 total. Record each clip separately, upload raw MP4s, editing + voiceover is done after.

Setup (once): Chrome/Edge incognito, 1440x900, 100% zoom, bookmarks bar hidden.
Open https://p01--medpath-deploy--mzztlpyxqjgs.code.run/ and wait for graph to load.
Terminal font 18pt+, open in `medpath/` folder, two tabs (one for `relate serve`, one spare).
File explorer open on `medpath/data/` so `medpath.rl` is visible with its size.
Recorder: OBS or Win+G, 1080p 30fps, NO mic needed (voice is ElevenLabs later).

## Must record live (5 clips, these can't be screenshots)

### Clip A - Shot 3, the main demo (25 sec, MOST IMPORTANT)
File name: `clip-A-main-demo.mp4`
1. Start on graph with 5 example drugs lit. Slowly move cursor along red lines to CYP3A4, CYP2C9, CYP1A2 (5 sec)
2. Scroll down to red verdict bar "Check first: Ask a pharmacist" (5 sec)
3. Click open first warning "Every way the body clears warfarin is blocked", hold on path diagram (8 sec)
4. Click **Copy** on "Say this to the pharmacist" (3 sec)
- NOTE: Show Cypher toggle is CUT from this shot in the new script - do not record it here.
- If this take fails, fallback is `docs/graph-warfarin.png` (5s) + `docs/answer.png` (7s), but live is much better.

### Clip B - Shot 4, add your own (8 sec, OPTIONAL - cut first if running long)
File name: `clip-B-add-own.mp4`
1. Scroll back up. Type `zocor` in search (dropdown shows "Zocor, brand of Simvastatin"), press Enter
2. Click a dot in the graph, hold the answer updating
- NOTE: new script drops the Clear button and the Grapefruit chip. Shorter take.

### Clip C1 - Shot 5a, complete graph read from Relate (10 sec, SPONSOR SHOT)
File name: `clip-C1-complete-graph.mp4`
1. Click **Complete graph** in header
2. Hold 5 sec while cursor sweeps from CYP3A4 to the smaller clusters
3. Editor adds on-screen label: "Read from Relate, in the browser"
- If laggy, skip - we use `docs/graph-page.png` instead.

### Clip C2 - Shot 5b, Relate store queried live (10 sec, SPONSOR SHOT)
File name: `clip-C2-relate-terminal.mp4`
1. Show `data/medpath.rl` in file explorer for 2 sec
2. In terminal, run these TWO commands one after the other, hold each result:
   `relate -d data/medpath.rl "MATCH (n) RETURN labels(n)[0] AS label, count(*) AS n ORDER BY n DESC"`
   `relate -d data/medpath.rl "MATCH (a:Drug {id:'clarithromycin'})-[i:INHIBITS]->(e:Enzyme)<-[s:SUBSTRATE_OF]-(b:Drug {id:'simvastatin'}) RETURN a.name, e.name, b.name, i.strength"`
- Keep font large, make sure the word `relate` is readable. NEW: the count query runs first.

### Clip C3 - Shot 5c proof, optional (5 sec)
File name: `clip-C3-devtools-proof.mp4` (optional)
1. Open DevTools, Network tab, click a dot in the graph, show no request is sent
- This is the "Private: your list never leaves your device" proof. Cut first if short on time.

### Clip D - Shot 6, agent over MCP (20 sec, SPONSOR SHOT)
File name: `clip-D-mcp-agent.mp4`
1. Terminal tab 1, run and leave running:
   `relate serve --database data/medpath.rl --mcp 7475 --read-only --auth none`
2. In Claude Code / Cursor / Kiro (config already tested), paste:
   `Use the medpath MCP server. This person takes warfarin, fluconazole, ciprofloxacin, metoprolol and paroxetine. Using read_cypher only, find which medicine blocks which enzyme that clears which other medicine, and tell me whether every enzyme that clears warfarin is blocked by another medicine on the list. Show the path for each finding. Do not guess.`
3. Record the agent calling `read_cypher` + the returned table. Stop when agent writes its answer.
- If agent is slow, record full and we speed up 1.5x in edit.

## Do NOT record (screenshots / editor cards cover these)

| Shot | Covered by | You do nothing |
|---|---|---|
| Shot 1 hook (0:00-0:08) | `docs/first-screen.png` with slow zoom in editor | Nothing |
| Shot 2 concept card | Editor text card: Clarithromycin → CYP3A4 ← Simvastatin | Nothing |
| Shot 5c "Why Relate" card | Editor card, 4 lines appearing one by one (see script) | Nothing |
| Shot 7 results + end card | Editor cards (text in VIDEO_SCRIPT.md) | Nothing |

Say "Relate" by name on screen/captions in shots 5a, 5b, 5c and 6 so muted viewers see it.
Upload: the clips as raw MP4s (no voice, no music). I assemble + sync ElevenLabs voiceover.
