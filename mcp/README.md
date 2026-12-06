# MedPath over MCP

The same graph the web app uses (`data/medpath.rl`) can be served to any MCP client, so an AI agent gets explainable interaction context instead of guessing.

## Serve it

```sh
relate serve --database data/medpath.rl --mcp 7475 --read-only --auth none
```

`--auth none` is safe here because `serve` binds to 127.0.0.1 only. Without it the server requires a generated token (a client without it gets HTTP 401). `--read-only` keeps the committed store unchanged. The agent can still run every query below because they only read.
To let an agent write a medication list into the graph (as the web app does with `MedList` nodes), serve a copy instead:

```sh
relate clone data/medpath.rl /tmp/medpath-scratch.rl
relate serve --database /tmp/medpath-scratch.rl --mcp 7475 --auth none
```

## Connect a client

Streamable HTTP, for example in Claude Code (`.mcp.json`) or Cursor (`.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "medpath": { "type": "http", "url": "http://127.0.0.1:7475/mcp" }
  }
}
```

If your client only speaks stdio, use `relate serve --database data/medpath.rl --mcp stdio --read-only` as the command.
The HTTP endpoint is `http://127.0.0.1:7475/mcp` (checked against Relate 1.5.0).

## What the agent gets
A read-only server exposes two tools: `get_schema` and `read_cypher` (one argument, `statement`). Run `node tests/mcp_smoke.mjs` to start the server and call `read_cypher` over HTTP. It checks that fluvoxamine -> CYP1A2 -> duloxetine comes back from the committed store.
A read-only server cannot write a `MedList`. For the prompts below it is enough to put the medicine ids in the query, as in the read-only query further down. Use the scratch copy above if you want the agent to write a list and run the `queries/*.cypher` files unchanged.
## Example prompts

1. *"Check this list for hidden interactions: warfarin, fluconazole, ciprofloxacin, metoprolol, paroxetine. For each warning, give me the Drug → Enzyme ← Drug path and the source."*
   The agent runs `queries/r1-inhibition.cypher` and `queries/r4-blocked-escape-routes.cypher` after writing the list, or the equivalent read-only pattern below.
2. *"Mom takes simvastatin and drinks grapefruit juice every morning. Is there a graph path between them, and what statins don't depend on that enzyme?"*
   The agent uses `queries/r1-inhibition.cypher` and `queries/safer-alternatives.cypher` with `blockedEnzymes: ["CYP3A4"]`.
3. *"Which medicines in the graph have every one of their clearance enzymes blocked by something else in the graph?"*
   The agent adapts `queries/r4-blocked-escape-routes.cypher` without the `MedList` anchor.

## A read-only query that needs no list

```cypher
MATCH (a:Drug {id: 'clarithromycin'})-[i:INHIBITS]->(e:Enzyme)<-[s:SUBSTRATE_OF]-(b:Drug)
RETURN a.name, i.strength, e.name, b.name, s.sensitivity
ORDER BY i.score * s.sensitivityScore DESC
```

## Inspect it by hand

```sh
relate -d data/medpath.rl "MATCH (d:Drug) RETURN count(d) AS drugs"
```

Informational only, not medical advice. See the project README for scope and limits.
