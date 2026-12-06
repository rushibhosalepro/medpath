# MedPath video — recording checklist for you

Target: 1:50 total. Record each clip separately, upload raw MP4s, editing + voiceover is done after.

Setup (once): Chrome/Edge incognito, 1440x900, 100% zoom, bookmarks bar hidden.
Open https://p01--medpath-deploy--mzztlpyxqjgs.code.run/ and wait for graph to load.
Terminal font 18pt+, open in `medpath/` folder. Recorder: OBS or Win+G, 1080p 30fps, NO mic needed (voice is ElevenLabs later).

## Must record live (4 clips, these can't be screenshots)

### Clip A — Shot 3, the main demo (30 sec, MOST IMPORTANT)
File name: `clip-A-main-demo.mp4`
1. Start on graph with 5 example drugs lit. Slowly move cursor along red lines to CYP3A4, CYP2C9, CYP1A2 (5 sec)
2. Scroll down to red verdict bar "Check first: Ask a pharmacist" (5 sec)
3. Click open first warning "Every way the body clears warfarin is blocked", hold on path diagram (8 sec)
4. Click **Copy** on "Say this to the pharmacist" (3 sec)
5. Toggle **Show Cypher**, hold query visible 3 sec
- Keep mouse slow. If this take fails, we fall back to `docs/graph-warfarin.png` + `docs/answer.png`, but live is much better for judges.

### Clip B — Shot 4, add your own (15 sec)
File name: `clip-B-add-own.mp4`
1. Scroll back to top, click **Clear**
2. Type `zocor` in search, show dropdown "Zocor, brand of Simvastatin", press Enter
3. Click **Grapefruit juice** chip
4. Click any dot in graph (e.g. Clarithromycin), hold new warning appearing

### Clip C — Shot 5, Relate terminal (15 sec, SPONSOR SHOT)
File name: `clip-C-relate-terminal.mp4`
1. First: click **Complete graph** in header, hold 4 sec (if laggy, skip — we use `docs/graph-page.png`)
2. Then in terminal, type and run:
   `relate -d data/medpath.rl "MATCH (a:Drug {id:'clarithromycin'})-[i:INHIBITS]->(e:Enzyme)<-[s:SUBSTRATE_OF]-(b:Drug {id:'simvastatin'}) RETURN a.name, e.name, b.name, i.strength"`
3. Hold the one-row result 4 sec. Make sure the word `relate` is readable.
- This shot proves the Relate single-file store. Keep font large.

### Clip D — Shot 6, agent over MCP (20 sec, SPONSOR SHOT)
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
| Shot 1 hook (0:00-0:10) | `docs/first-screen.png` with slow zoom in editor | Nothing |
| Shot 2 concept card | Editor text card: Clarithromycin → CYP3A4 ← Simvastatin | Nothing |
| Shot 5 graph fallback | `docs/graph.png`, `docs/graph-page.png` | Only if Clip C graph part is smooth, include it |
| Shot 7 results + end card | Editor cards (text in VIDEO_SCRIPT.md) | Nothing |

Upload: the 4 clips as raw MP4s (no voice, no music). I assemble + sync ElevenLabs voiceover.
