// Regenerates src/data/color-names/bestof.json from the color-name-list
// package (MIT, https://github.com/meodai/color-names).
// Run with: node scripts/build-color-names.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = JSON.parse(
  readFileSync(`${root}node_modules/color-name-list/dist/colornames.bestof.json`, "utf8"),
);

const seen = new Set();
const entries = [];
for (const { name, hex } of source) {
  const digits = String(hex).toLowerCase().replace(/^#/, "");
  if (!/^[0-9a-f]{6}$/.test(digits) || typeof name !== "string" || name.trim() === "") {
    throw new Error(`Unexpected entry: ${JSON.stringify({ name, hex })}`);
  }
  if (seen.has(digits)) continue;
  seen.add(digits);
  entries.push([name.trim(), digits]);
}

// One [name, "rrggbb"] pair per line keeps diffs readable.
const body = entries.map((entry) => JSON.stringify(entry)).join(",\n");
writeFileSync(`${root}src/data/color-names/bestof.json`, `[\n${body}\n]\n`);
console.log(`Wrote ${entries.length} color names.`);
