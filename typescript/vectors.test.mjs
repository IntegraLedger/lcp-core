// Runs every case of every file in ../vectors against this package's build. Not part of the package: it reads files,
// and `files` in package.json does not name it. Run with `pnpm test`, which builds first.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import * as core from "./dist/index.js";

const VECTORS = join(import.meta.dirname, "..", "vectors");
const FILE_KEYS = ["about", "basis", "cases", "format"];

const HEX = /^(?:[0-9a-f]{2})*$/;

function toBytes(value) {
  if (typeof value === "string") {
    assert.match(value, HEX, "a bytes value in a vector is lowercase hex");
    return new Uint8Array(Buffer.from(value, "hex"));
  }
  assert.ok(isObject(value) && Object.keys(value).join() === "notBytes", "a bytes value is hex or {notBytes}");
  return value.notBytes;
}

const hex = (bytes) => Buffer.from(bytes).toString("hex");

function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// {"double": "<16 hex digits>"} is the binary64 value with those bits.
function doubles(value) {
  if (Array.isArray(value)) {
    return value.map(doubles);
  }
  if (isObject(value)) {
    if (Object.keys(value).join() === "double") {
      assert.match(value.double, /^[0-9a-f]{16}$/);
      return new DataView(Uint8Array.from(Buffer.from(value.double, "hex")).buffer).getFloat64(0);
    }
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, doubles(v)]));
  }
  return value;
}

// {"repeat": [[text, count], ...]} is the string made of each text repeated its count of times, in order.
function text(value) {
  if (isObject(value) && Object.keys(value).join() === "repeat") {
    return value.repeat.map(([part, count]) => part.repeat(count)).join("");
  }
  return value;
}

function discoveryIn(document) {
  if (isObject(document) && "atrHash" in document) {
    return { ...document, atrHash: toBytes(document.atrHash) };
  }
  return document;
}

function discoveryOut(document) {
  return document.atrHash === undefined ? document : { ...document, atrHash: hex(document.atrHash) };
}

// Each function: its parameter names, and the call, with its result in the vectors' JSON form.
const FUNCTIONS = {
  assembleAtr: [["id", "issued", "content"], ({ id, issued, content }) => hex(core.assembleAtr({ id, issued, content: toBytes(content) }))],
  hashAtr: [["atr"], ({ atr }) => hex(core.hashAtr(toBytes(atr)))],
  hashesEqual: [["a", "b"], ({ a, b }) => core.hashesEqual(toBytes(a), toBytes(b))],
  writeHashHex: [["h"], ({ h }) => core.writeHashHex(toBytes(h))],
  readHashHex: [["text"], ({ text }) => hex(core.readHashHex(text))],
  writeHashLcpString: [["h"], ({ h }) => core.writeHashLcpString(toBytes(h))],
  readHashLcpString: [["text"], ({ text }) => {
    const h = core.readHashLcpString(text);
    return h === null ? null : hex(h);
  }],
  writeLegalContext: [["h", "legalContextUrl"], ({ h, legalContextUrl }) => core.writeLegalContext(toBytes(h), legalContextUrl)],
  readLegalContext: [["value"], ({ value }) => {
    const found = core.readLegalContext(value);
    return found === null ? null : { hash: hex(found.hash), legalContextUrl: found.legalContextUrl };
  }],
  writeHashBytes: [["h"], ({ h }) => hex(core.writeHashBytes(toBytes(h)))],
  readHashBytes: [["bytes"], ({ bytes }) => hex(core.readHashBytes(toBytes(bytes)))],
  canonicalJson: [["value"], ({ value }) => core.canonicalJson(doubles(value))],
  readJson: [["text"], (input) => core.readJson(text(input.text))],
  canonicalJsonDigest: [["value"], ({ value }) => hex(core.canonicalJsonDigest(doubles(value)))],
  encodeBase64: [["bytes"], ({ bytes }) => core.encodeBase64(toBytes(bytes))],
  decodeBase64: [["text"], ({ text }) => hex(core.decodeBase64(text))],
  encodeBase64Url: [["bytes"], ({ bytes }) => core.encodeBase64Url(toBytes(bytes))],
  decodeBase64Url: [["text"], ({ text }) => hex(core.decodeBase64Url(text))],
  buildDiscoveryDocument: [["document"], ({ document }) => core.buildDiscoveryDocument(discoveryIn(document))],
  readDiscoveryDocument: [["text"], (input) => discoveryOut(core.readDiscoveryDocument(text(input.text)))],
};

// The words that name a refusal. A refusal passes when the error's `code` is the word the vector names.
const REFUSALS = new Set([
  "wrong-type", "wrong-length", "bad-form", "no-json-form", "not-json", "inexact-number", "byte-order-mark",
  "duplicate-member",
]);

const files = readdirSync(VECTORS).filter((name) => name !== ".gitkeep" && !name.endsWith(".md"));
const covered = new Set();

for (const file of files) {
  test(file, async (t) => {
    assert.ok(file.endsWith(".json"), `${file} is not a vector file`);
    const vectors = JSON.parse(readFileSync(join(VECTORS, file), "utf8"));
    assert.deepEqual(Object.keys(vectors).sort(), FILE_KEYS, `${file} has exactly ${FILE_KEYS.join(", ")}`);
    assert.ok(vectors.cases.length > 0, `${file} has cases`);
    for (const vector of vectors.cases) {
      await t.test(vector.name, () => {
        const keys = Object.keys(vector).sort().join();
        assert.ok(keys === "function,input,name,output" || keys === "function,input,name,refusal", `case keys: ${keys}`);
        const entry = FUNCTIONS[vector.function];
        assert.ok(entry !== undefined, `no function ${vector.function} in this runner`);
        const [parameters, call] = entry;
        assert.deepEqual(Object.keys(vector.input).sort(), [...parameters].sort(), "the input names the parameters");
        covered.add(vector.function);
        if ("output" in vector) {
          assert.deepStrictEqual(call(vector.input), vector.output);
        } else {
          assert.ok(REFUSALS.has(vector.refusal), `no refusal word ${vector.refusal} in this runner`);
          assert.throws(() => call(vector.input), (e) => {
            assert.equal(e.code, vector.refusal, `refused as ${e.code}, not ${vector.refusal}: ${e.message}`);
            return true;
          });
        }
      });
    }
  });
}

test("every export has a vector and every function in this runner is exported", () => {
  const exported = Object.keys(core).sort();
  assert.deepEqual(Object.keys(FUNCTIONS).sort(), exported);
  assert.deepEqual([...covered].sort(), exported);
});
