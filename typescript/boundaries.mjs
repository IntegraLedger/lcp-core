// Refuses the build if the source imports anything but its own files, or names what the language itself has that answers
// differently from one call to the next, or runs text as code. What a runtime adds to the language (a network call, a
// timer, a file, the environment, its own randomness) has no type here but for the two in src/runtime.d.ts: source that
// names one does not compile.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const source = join(import.meta.dirname, "src");
const IMPORT = /(?<![\w$."'`])(?:from|import)\s*\(?\s*["'](?!\.\/[\w-]+\.js["'])([^"']+)["']/g;
const NAMED = /\b(?:Date|Temporal|Intl|globalThis|eval|Function|WeakRef|FinalizationRegistry)\b|\bMath\s*\.\s*random\b|\bimport\s*\.\s*meta\b|@ts-/g;

const crossings = [];
for (const file of readdirSync(source)) {
  const text = readFileSync(join(source, file), "utf8");
  const at = (index) => `${file}:${text.slice(0, index).split("\n").length}`;
  for (const { index, 1: from } of text.matchAll(IMPORT)) crossings.push(`${at(index)} imports ${from}`);
  for (const { index, 0: name } of text.matchAll(NAMED)) crossings.push(`${at(index)} names ${name}`);
}
if (crossings.length !== 0) {
  console.error(`boundaries crossed:\n${crossings.join("\n")}`);
  process.exit(1);
}
