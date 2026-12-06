// Gzip the Relate WebAssembly module into src/generated/relate_bg.wasmgz.
//
// The module is 7.3 MB and many hosts do not compress application/wasm, so it dominates the first load.
// The worker downloads this gzip copy and unpacks it with DecompressionStream (about 3x smaller on the wire).
// If the file is missing the worker falls back to the plain .wasm, so a skipped step only costs speed.
import { createReadStream, createWriteStream, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";
import { createGzip, constants } from "node:zlib";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(root, "node_modules/@relate/relate-wasm/relate_bg.wasm");
const target = resolve(root, "src/generated/relate_bg.wasmgz");

if (!existsSync(source)) {
  console.warn(`compress-wasm: ${source} not found, skipping`);
  process.exit(0);
}
if (existsSync(target) && statSync(target).mtimeMs >= statSync(source).mtimeMs) {
  process.exit(0);
}
mkdirSync(dirname(target), { recursive: true });
await pipeline(createReadStream(source), createGzip({ level: constants.Z_BEST_COMPRESSION }), createWriteStream(target));
console.log(
  `compress-wasm: ${(statSync(source).size / 1048576).toFixed(1)} MB -> ${(statSync(target).size / 1048576).toFixed(1)} MB`,
);
