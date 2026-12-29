// Every case of ../vectors, run on Node.js. `pnpm test` builds first; runtimes.mjs runs the cases in the other runtimes.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import * as core from "@integraledger/lcp-core";
import { runCases } from "./cases.mjs";

const here = import.meta.dirname;
const root = join(here, "..");
const text = (...path) => readFileSync(join(root, ...path), "utf8");
const words = Object.keys(JSON.parse(text("refusals.json")).words);
const texts = Object.fromEntries(
  readdirSync(join(root, "vectors"))
    .filter((name) => name.endsWith(".json"))
    .map((name) => [name, text("vectors", name)]),
);
const files = Object.fromEntries(Object.entries(texts).map(([name, held]) => [name, JSON.parse(held)]));
const results = runCases(core, words, files);
const others = (results) => results.filter(({ came }) => came !== "holds");

test("every case holds, and none is left out", (t) => {
  t.diagnostic(`${results.length} cases, in ${Object.keys(files).length} files`);
  assert.deepEqual(others(results), []);
});

test("every file has its three members, and every case its own", () => {
  for (const [name, file] of Object.entries(files)) {
    assert.deepEqual(Object.keys(file), ["about", "basis", "cases"], name);
    assert.equal(new Set(file.cases.map((each) => each.name)).size, file.cases.length, `${name}: two cases have one name`);
    for (const each of file.cases) {
      assert.match(Object.keys(each).join(), /^name,function,input,(output|refusal)$/, `${name}: ${each.name}`);
    }
  }
});

test("every file can be read by the strictest reader there is: this package's own", () => {
  for (const [name, held] of Object.entries(texts)) assert.doesNotThrow(() => core.readJson(held), name);
  assert.doesNotThrow(() => core.readJson(text("refusals.json")));
});

test("every function that is exported has a case", () => {
  const covered = new Set(results.map((each) => each.function));
  assert.deepEqual([...covered].sort(), Object.keys(core).sort());
});

test("a case that is wrong is found, and one that this runner does not know is not run", () => {
  const [right] = files["hash.json"].cases;
  const file = {
    cases: [
      right,
      { ...right, output: { bytes: "00" } },
      { ...right, output: "00" },
      { ...right, refusal: "wrong-type", output: undefined },
      { ...right, refusal: "a-later-word", output: undefined },
      { ...right, function: "aLaterFunction" },
    ],
  };
  const came = runCases(core, words, { file }).map((each) => each.came);
  assert.deepEqual(came, ["holds", "fails", "fails", "fails", "not run", "not run"]);
});
