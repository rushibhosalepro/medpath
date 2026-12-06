// Smoke test: replay public/seed.json in the WASM build and run a hero query.
// Usage: bun tests/wasm_smoke.mjs
import { readFileSync } from "node:fs";
import { initSync, RelateDb } from "@relate/relate-wasm";

const root = new URL("../", import.meta.url);
initSync({ module: readFileSync(new URL("node_modules/@relate/relate-wasm/relate_bg.wasm", root)) });

const seed = JSON.parse(readFileSync(new URL("public/seed.json", root), "utf8"));
const db = new RelateDb();
const run = (cypher, params) => {
  const env = JSON.parse(db.execute(cypher, params ? JSON.stringify(params) : null));
  if (env.error) throw new Error(`${env.error}\n${cypher}`);
  return env;
};

let t = performance.now();
for (const s of seed.statements) run(s.cypher, s.params);
console.log(`seed replayed in ${(performance.now() - t).toFixed(0)} ms`);

const q = (n) => readFileSync(new URL(`queries/${n}.cypher`, root), "utf8");
run(q("write-med-list"), { listId: "t", ids: ["warfarin", "fluconazole", "ciprofloxacin", "clarithromycin", "simvastatin"] });

const r1 = run(q("r1-inhibition"), { listId: "t" });
console.log("R1 rows:", r1.rows.length, JSON.stringify(r1.rows[0]));
const r4 = run(q("r4-blocked-escape-routes"), { listId: "t" });
console.log("R4 rows:", r4.rows.length, JSON.stringify(r4.rows[0]));
const s = run(q("search-medicines"), { query: "zoc" });
console.log("search 'zoc':", s.rows.map((r) => r.name));
console.log("envelope keys:", Object.keys(r1));

const g = run(q("graph-mechanisms"));
console.log("graph-mechanisms rows:", g.rows.length);
if (g.rows.length < 90) throw new Error("graph-mechanisms returned too few rows");

const pairs = run(q("graph-pairs"));
console.log("graph-pairs rows:", pairs.rows.length);
if (pairs.rows.length < 5000) throw new Error("graph-pairs returned too few rows");
