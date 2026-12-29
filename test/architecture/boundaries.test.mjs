import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { posix } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = new URL("../../src/", import.meta.url);
const sources = (await readdir(fileURLToPath(root), { recursive: true }))
  .map(path => path.replaceAll("\\", "/"))
  .filter(path => path.endsWith(".ts"));

function dependencies(source) {
  // O projeto usa ESM com imports estáticos, inclusive os imports de tipos.
  const pattern = /(?:^|;)\s*(?:import|export)\s+(?:type\s+)?(?:[^;'"]*?\s+from\s+)?["']([^"']+)["']/gm;
  return Array.from(source.matchAll(pattern), match => match[1]);
}

const domains = "application/core/";
const adapters = "adapters/in/";

function allowed(file, target) {
  if (file.startsWith(domains)) return target.startsWith(domains);
  if (file.startsWith("data/")) return target.startsWith("data/");
  if (file.startsWith(adapters)) {
    return target.startsWith(adapters) || target.startsWith(domains) || target === "socket.io";
  }
  if (file === "index.ts") return target === "server.ts";
  return file === "server.ts";
}

test("fronteiras se aplicam aos tipos, módulos ESM e reexportações", () => {
  const sample = [
    'import type { A } from "fastify";',
    'import {',
    '  b,',
    '} from "./other.js";',
    'import "socket.io";',
    'export * from "../data/questions.js";',
  ].join("\n");
  assert.deepEqual(dependencies(sample), ["fastify", "./other.js", "socket.io", "../data/questions.js"]);
  assert.equal(allowed("application/core/games.ts", "fastify"), false);
  assert.equal(allowed("adapters/in/commands.ts", "data/questions.ts"), false);
});

test("somente a composição monta motor, catálogo, transporte e infraestrutura", async () => {
  for (const area of [domains, adapters, "data/", "server.ts", "index.ts"]) {
    assert.ok(sources.some(file => file.startsWith(area)), area);
  }
  for (const file of sources) {
    const source = await readFile(new URL(file, root), "utf8");
    assert.doesNotMatch(source, /\b(?:import|require)\s*\(/, file);
    for (const specifier of dependencies(source)) {
      const target = specifier.startsWith(".")
        ? posix.join(posix.dirname(file), specifier).replace(/\.js$/, ".ts")
        : specifier;
      assert.ok(allowed(file, target), [file, target].join(" → "));
    }
    if (file.startsWith(domains)) {
      assert.doesNotMatch(source, /\b(?:process|fetch|setTimeout|setInterval|Date\.now|Math\.random)\b/, file);
    }
  }
});
