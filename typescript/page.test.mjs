// What the two pages say, held to the build: each example compiles, runs as it stands and prints what the page prints
// under it, and the words of a refusal are explained as refusals.json explains them.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import * as core from "@integraledger/lcp-core";

const here = import.meta.dirname;
const page = (name) => readFileSync(join(here, name), "utf8");
const pages = { "../README.md": page("../README.md"), "README.md": page("README.md") };
const folder = mkdtempSync(join(here, "example-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const examples = Object.entries(pages).flatMap(([name, text]) =>
  [...text.matchAll(/^```ts\n(.*?)^```\n\n```text\n(.*?)^```$/gms)].map(([, code, said], i) => {
    const file = join(folder, `${name === "README.md" ? "typescript" : "root"}-${i + 1}.ts`);
    writeFileSync(file, code);
    return { file, said, title: `${name}, example ${i + 1}` };
  }),
);

test("every block of code and every block that shows what is printed is one of a pair", () => {
  const blocks = Object.values(pages).join("\n").match(/^```(?:ts|text)$/gm);
  assert.equal(blocks.length, 2 * examples.length);
  for (const text of Object.values(pages)) assert.ok(text.indexOf("```ts") < text.indexOf("\n## "), "a page opens with an example");
});

for (const { file, said, title } of examples) {
  test(`${title} prints what the page says`, () => {
    assert.equal(execFileSync(process.execPath, [file], { encoding: "utf8", stdio: "pipe" }), said);
  });
}

test("the examples compile, with every check of types that a developer may have on", () => {
  const compiler = join(dirname(createRequire(import.meta.url).resolve("typescript/package.json")), "bin/tsc");
  const checks =
    "--strict --exactOptionalPropertyTypes --noUncheckedIndexedAccess --noPropertyAccessFromIndexSignature --verbatimModuleSyntax";
  const how = `--ignoreConfig --noEmit ${checks} --target es2024 --module nodenext --types node`.split(" ");
  const { stdout } = spawnSync(process.execPath, [compiler, ...how, ...examples.map(({ file }) => file)], { encoding: "utf8" });
  assert.equal(stdout, "");
});

test("the package's page names every function", () => {
  for (const name of Object.keys(core)) assert.ok(pages["README.md"].includes(`\`${name}\``), name);
});

test("the page explains the words that the cases show, as the list does", () => {
  const { words } = JSON.parse(page("../refusals.json"));
  const shown = readdirSync(join(here, "../vectors"))
    .filter((name) => name.endsWith(".json"))
    .flatMap((name) => JSON.parse(page(`../vectors/${name}`)).cases)
    .map(({ refusal }) => refusal)
    .filter((word) => word !== undefined);
  const rows = Object.entries(words)
    .filter(([word]) => shown.includes(word))
    .map(([word, meaning]) => `| \`${word}\` | ${meaning} |`);
  const [, section] = /^## Refusals\n(.*?)^## /ms.exec(pages["../README.md"]);
  assert.deepEqual(section.match(/^\| `.*$/gm), rows);
});
