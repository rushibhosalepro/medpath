# Devpost image gallery: images and captions

All seven images are in `docs/gallery/`. They are 2400 × 1600 PNG (3:2, the ratio Devpost crops best), each under 2 MB, and were captured from the live site. Upload them in this order. Devpost uses the first image as the project thumbnail, so the complete graph goes first.

| # | File | Caption (paste into the Devpost caption box) |
|---|---|---|
| 1 | `01-complete-graph.png` | The complete MedPath graph, read from a Relate store: 188 medicines, supplements and foods around the 7 liver enzymes that clear them, with 272 enzyme edges and 4,764 DDInter drug pairs in purple. |
| 2 | `02-first-screen.png` | The first screen of the demo. A blood-thinner example is already loaded, so its paths are lit in the graph, and the search box is ready for your own list. |
| 3 | `03-verdict-and-warnings.png` | The verdict and who is affected, then the ranked warnings. Each warning has a severity, a plain-English sentence and its sources. MedPath never tells anyone to stop a medicine. |
| 4 | `04-path-and-pharmacist-sentence.png` | The blocked escape route: warfarin is cleared by three liver enzymes, and fluconazole and ciprofloxacin block all three together. The path is drawn, with a ready sentence to say to the pharmacist. |
| 5 | `05-cypher-behind-every-warning.png` | Every warning shows the Cypher that found it. This is the blocked escape route query, which uses EXISTS and all() over the enzymes that clear the drug. |
| 6 | `06-why-relate.png` | How MedPath uses Relate: a single-file store, the WebAssembly build in the browser so a medicine list never leaves the device, and an MCP server for AI agents. |
| 7 | `07-how-it-works.png` | How it works: five Cypher rules, from a blocked enzyme (R1) to the blocked escape route (R4), explained in plain words. |

## Short alt text, if a field asks for it

1. Graph of 188 medicines around 7 liver enzymes, joined by red, amber and dashed lines, with a purple haze of drug pairs.
2. MedPath home page with the graph, a blood-thinner list on the left and a verdict bar.
3. A red verdict card, "Ask a pharmacist before the next dose", above a list of five warnings.
4. A path diagram: ciprofloxacin and fluconazole block three enzymes that clear warfarin, with a quote for the pharmacist.
5. The same warning with its Cypher query shown in a dark code block.
6. The "How we use Relate" section with the graph preview and three cards: single file, in your browser, ready for agents.
7. The "How it works" section with three steps and a table of the five rules.

## Video

The demo video is linked in the Devpost "Video" field: https://youtu.be/bJmsUGRXGTM . YouTube makes its own thumbnail; if you upload a custom one, use `02-first-screen.png` cropped to 16:9.

## Not captured here

A terminal image of the Relate store and an MCP agent session. If you want them in the gallery, take them from the video: pause on the `relate -d data/medpath.rl` query (the 0:58 chapter) and on the agent call (the 1:27 chapter), export at 3:2, and add the captions "The Relate store queried from the command line: clarithromycin blocks CYP3A4, which clears simvastatin." and "An AI agent reads the same graph over Relate's MCP server and gets explainable paths."
