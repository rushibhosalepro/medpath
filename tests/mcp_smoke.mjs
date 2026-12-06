// Starts `relate serve --mcp` on the committed store and calls a real tool over HTTP.
// Usage: node tests/mcp_smoke.mjs
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = 7491;
const server = spawn(
  "relate",
  ["serve", "--database", path.join(root, "data", "medpath.rl"), "--mcp", String(port), "--read-only", "--auth", "none"],
  { stdio: "ignore" },
);
const url = `http://127.0.0.1:${port}/mcp`;
const headers = { "content-type": "application/json", accept: "application/json, text/event-stream" };
let sessionId;
let id = 0;

async function rpc(method, params, notify = false) {
  const body = { jsonrpc: "2.0", method, ...(params ? { params } : {}), ...(notify ? {} : { id: ++id }) };
  const res = await fetch(url, {
    method: "POST",
    headers: { ...headers, ...(sessionId ? { "mcp-session-id": sessionId } : {}) },
    body: JSON.stringify(body),
  });
  sessionId ??= res.headers.get("mcp-session-id") ?? undefined;
  const text = await res.text();
  if (notify) return null;
  const data = text.split("\n").find((l) => l.startsWith("data:"));
  return JSON.parse(data ? data.slice(5) : text);
}

try {
  for (let i = 0; i < 20; i++) {
    try {
      await fetch(url, { method: "GET" });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  const init = await rpc("initialize", {
    protocolVersion: "2025-03-26",
    capabilities: {},
    clientInfo: { name: "medpath-smoke", version: "1" },
  });
  console.log("server:", init.result?.serverInfo);
  await rpc("notifications/initialized", null, true);
  const tools = await rpc("tools/list", {});
  const names = tools.result.tools.map((t) => t.name);
  console.log("tools:", names.join(", "));
  const tool = tools.result.tools.find((t) => /cypher|query/i.test(t.name));
  if (!tool) throw new Error("No query tool exposed");
  const argName = Object.keys(tool.inputSchema.properties).find((k) => /statement|query|cypher/i.test(k)) ?? "statement";
  const cypher =
    "MATCH (a:Drug {id:'fluvoxamine'})-[i:INHIBITS]->(e:Enzyme)<-[s:SUBSTRATE_OF]-(b:Drug {id:'duloxetine'}) " +
    "RETURN a.name AS perpetrator, e.name AS enzyme, b.name AS victim, i.strength AS strength";
  const call = await rpc("tools/call", { name: tool.name, arguments: { [argName]: cypher } });
  const out = JSON.stringify(call.result ?? call.error);
  console.log("result:", out.slice(0, 400));
  if (!/duloxetine/i.test(out) || !/CYP1A2/.test(out)) throw new Error("Expected fluvoxamine -> CYP1A2 -> duloxetine");
  console.log("MCP OK");
} catch (error) {
  console.error("MCP FAILED:", error);
  process.exitCode = 1;
} finally {
  server.kill();
}
