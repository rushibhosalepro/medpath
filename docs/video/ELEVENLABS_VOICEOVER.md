# MedPath video - ElevenLabs voiceover pack

Paste each shot block as a SEPARATE generation in ElevenLabs (easier to time to picture).
Voice: calm documentary narrator, US or UK neutral. Suggested settings: Stability 65-75, Similarity 75, Style 20-30, Speed 1.0.
Target pace ~140 words/min. Total ~245 words ≈ 1:40 read aloud + pauses = 1:55.

Pronunciation guide (spell it this way in ElevenLabs if the default misreads):
- CYP3A4 → "CYP three A four"
- CYP2C9 → "CYP two C nine"
- CYP1A2 → "CYP one A two"
- CYP2D6 → "CYP two D six"
- Cypher → "cipher"
- DDInter → "dee dee inter"
- warfarin, fluconazole, ciprofloxacin, metoprolol, paroxetine, clarithromycin, simvastatin - check first render, respell phonetically only if wrong
- Relate → plain "Relate"

Add a 0.5s pause between sentences (ElevenLabs auto, or add "..." ). Generate 44.1kHz MP3, noise-free.

---

## Shot 1 (0:00-0:08) - file: vo-shot1-hook.mp3
Five medicines. Each one passes a pairwise check. Together, one may be risky, and no table of pairs can tell you why.

## Shot 2 (0:08-0:20) - file: vo-shot2-idea.mp3
Your body clears medicines through liver enzymes. If one medicine blocks the enzyme another needs, the second can build up. That hidden path is the explanation, and a graph can follow it.

## Shot 3 (0:20-0:45) - file: vo-shot3-demo.mp3
Warfarin leaves the body through three enzymes. Fluconazole blocks two of them, ciprofloxacin blocks the third. Neither closes every route alone, together they do. MedPath finds that by following paths, and gives you a sentence for the pharmacist.

## Shot 4 (0:45-0:53, optional) - file: vo-shot4-addown.mp3
Search by brand name, or click a dot in the graph. The answer updates straight away.

## Shot 5a (0:53-1:03) - file: vo-shot5a-graph.mp3
This is the whole graph, read straight out of Relate. Two hundred four items, seven liver enzymes, two hundred seventy-two enzyme edges, and in purple every drug pair DDInter lists.

## Shot 5b (1:03-1:13) - file: vo-shot5b-store.mp3
The graph lives in one Relate file you can open and query. This one query is the hidden path: clarithromycin, CYP three A four, simvastatin.

## Shot 5c (1:13-1:25) - file: vo-shot5c-why.mp3
Why Relate? It's embedded, so the whole graph runs in your browser and your medicine list never leaves your device. It's one file anyone can inspect. Cypher gives us the multi-hop paths and the blocked-route check, and the same graph serves agents over MCP.

## Shot 6 (1:25-1:45) - file: vo-shot6-mcp.mp3
An AI agent can ask the same graph over Relate's MCP server, and get explainable paths instead of guessing.

## Shot 7 (1:45-1:55) - file: vo-shot7-close.mp3
Checked against DDInter, seventy-seven percent of the graph's strongest predictions are rated Major or Moderate. MedPath: find the hidden path, and ask your pharmacist.

---

## Full single-take backup (if you prefer one file, then split in editor)
Five medicines. Each one passes a pairwise check. Together, one may be risky, and no table of pairs can tell you why. ... Your body clears medicines through liver enzymes. If one medicine blocks the enzyme another needs, the second can build up. That hidden path is the explanation, and a graph can follow it. ... Warfarin leaves the body through three enzymes. Fluconazole blocks two of them, ciprofloxacin blocks the third. Neither closes every route alone, together they do. MedPath finds that by following paths, and gives you a sentence for the pharmacist. ... Search by brand name, or click a dot in the graph. The answer updates straight away. ... This is the whole graph, read straight out of Relate. Two hundred four items, seven liver enzymes, two hundred seventy-two enzyme edges, and in purple every drug pair DDInter lists. ... The graph lives in one Relate file you can open and query. This one query is the hidden path: clarithromycin, CYP three A four, simvastatin. ... Why Relate? It's embedded, so the whole graph runs in your browser and your medicine list never leaves your device. It's one file anyone can inspect. Cypher gives us the multi-hop paths and the blocked-route check, and the same graph serves agents over MCP. ... An AI agent can ask the same graph over Relate's MCP server, and get explainable paths instead of guessing. ... Checked against DDInter, seventy-seven percent of the graph's strongest predictions are rated Major or Moderate. MedPath: find the hidden path, and ask your pharmacist.

## Safety wording (do not change)
Say "may build up", "may be risky", "ask your pharmacist". Never say "dangerous", "safe", "stop taking".
Say "Relate" by name in shots 5a, 5b, 5c and 6 so muted viewers reading captions still see it.
Keep the app's disclaimer visible on screen at least once.
