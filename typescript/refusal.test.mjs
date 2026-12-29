// How an input is refused, and what the functions do with values that TypeScript has and the vectors cannot write.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import {
  buildDiscoveryDocument, canonicalJson, hashAtr, readDiscoveryDocument, readHashHex, readHashLcpString, readJson, writeHashBytes,
  writeHashHex,
} from "@integraledger/lcp-core";
import list from "@integraledger/lcp-core/refusals.json" with { type: "json" };

const wordOf = (call) => {
  try {
    call();
  } catch (error) {
    return error.code;
  }
  return assert.fail("nothing was refused");
};

test("the words of the type are those of the list, and the source uses each of them and refuses by no other", () => {
  const source = (name) => readFileSync(join(import.meta.dirname, "src", name), "utf8");
  const typed = [...source("refusal.ts").matchAll(/^ {2}\| "([a-z-]+)"/gm)].map(([, word]) => word);
  assert.deepEqual(typed, Object.keys(list.words));
  const others = readdirSync(join(import.meta.dirname, "src")).filter((name) => name !== "refusal.ts").map(source).join("\n");
  for (const word of typed) assert.ok(others.includes(`"${word}"`), `no source uses ${word}`);
  const given = [...others.matchAll(/\brefusal\(\s*"([^"]+)"/g)].map(([, word]) => word);
  assert.deepEqual(given.filter((word) => !typed.includes(word)), []);
});

test("what is refused throws an error that carries its word as its code", () => {
  assert.throws(() => readHashHex("0x"), (error) => error instanceof Error && error.code === "bad-form" && error.message !== "");
});

test("a value that JSON has no form for is not written", () => {
  for (const value of [undefined, { a: undefined }, [,], new Date(0), new Map(), Symbol("a"), Object(1)]) {
    assert.equal(wordOf(() => canonicalJson(value)), "no-json-form");
  }
});

test("a member given as undefined is no plain data: it is refused", () => {
  // As a member that the document knows, by its type; as any other, as a value that has no JSON form.
  for (const member of ["terms", "api", "atrHash", "contact"]) {
    const document = { terms: "t", [member]: undefined };
    assert.equal(wordOf(() => buildDiscoveryDocument(document)), "wrong-type");
  }
  for (const document of [{ terms: "t", x: undefined }, { terms: "t", contact: { fax: undefined } }]) {
    assert.equal(wordOf(() => buildDiscoveryDocument(document)), "no-json-form");
  }
});

test("what is not an object where one is asked for is refused by its word", () => {
  for (const value of [undefined, null, "x"]) {
    assert.equal(wordOf(() => buildDiscoveryDocument(value)), "wrong-type");
  }
  assert.equal(wordOf(() => readHashHex(undefined)), "wrong-type");
});

test("a message shows no more than 40 characters of an input", () => {
  const long = "9".repeat(1_000_000);
  for (const call of [
    () => readHashHex(long),
    () => readHashLcpString(long),
    () => readJson(long),
    () => readJson(`{"${long}":1,"${long}":2}`),
    () => canonicalJson({ [long]: undefined }),
    () => buildDiscoveryDocument({ terms: "t", [long]: { [long]: NaN } }),
  ]) {
    assert.throws(call, ({ message }) => message.includes("…") && !message.includes("9".repeat(41)));
  }
});

test("bytes and objects of another realm are taken, and an object of a class there is not", () => {
  const bytes = runInNewContext("new Uint8Array([97, 98, 99])");
  assert.ok(!(bytes instanceof Uint8Array));
  assert.equal(writeHashHex(hashAtr(bytes)), writeHashHex(hashAtr(new TextEncoder().encode("abc"))));
  assert.deepEqual(readJson(runInNewContext("new Uint8Array([91, 49, 93])")), [1]);
  assert.equal(canonicalJson(runInNewContext('({ b: [1], a: { c: "x" } })')), '{"a":{"c":"x"},"b":[1]}');
  for (const code of ["new Uint16Array(32)", "new Uint8Array(32).buffer", "new DataView(new ArrayBuffer(32))"]) {
    assert.equal(wordOf(() => hashAtr(runInNewContext(code))), "wrong-type");
    assert.equal(wordOf(() => readJson(runInNewContext(code))), "wrong-type");
  }
  for (const code of ["new Map()", "new Date(0)", "new (class Terms {})()"]) {
    assert.equal(wordOf(() => canonicalJson(runInNewContext(code))), "no-json-form");
  }
});

test("what is no plain object is no discovery document, and no contact or disputeResolution of one", () => {
  for (const value of [new Map([["legal", "x"]]), new Date(0), new Uint8Array(2), [], new (class Contact {})()]) {
    assert.equal(wordOf(() => buildDiscoveryDocument({ terms: "t", contact: value })), "wrong-type");
    assert.equal(wordOf(() => buildDiscoveryDocument({ terms: "t", disputeResolution: value })), "wrong-type");
  }
  const atrHash = hashAtr(new Uint8Array());
  const list = Object.assign([], { terms: "t", atrHash });
  const made = Object.assign(() => undefined, { terms: "t", atrHash });
  for (const document of [list, made, Object.assign(new Error("e"), { terms: "t" })]) {
    assert.equal(wordOf(() => buildDiscoveryDocument(document)), "wrong-type");
  }
  const plain = Object.assign(Object.create(null), { terms: "t", atrHash, contact: Object.create(null) });
  assert.equal(buildDiscoveryDocument(plain), `{"atrHash":"${writeHashHex(atrHash)}","contact":{},"terms":"t"}`);
});

test("bytes that hold nothing any more are bytes no more: their memory was handed on, or made smaller than where they stand", () => {
  const handedOn = new Uint8Array(32);
  handedOn.buffer.transfer();
  const shrunk = (offset, length) => {
    const memory = new ArrayBuffer(64, { maxByteLength: 64 });
    const bytes = new Uint8Array(memory, offset, length).fill(1);
    memory.resize(40);
    return bytes;
  };
  const elsewhere = runInNewContext(
    "const memory = new ArrayBuffer(64, { maxByteLength: 64 }); const bytes = new Uint8Array(memory, 32, 32); memory.resize(40); bytes",
  );
  for (const bytes of [handedOn, shrunk(32, 32), shrunk(16, 32), shrunk(48), elsewhere]) {
    for (const call of [() => hashAtr(bytes), () => writeHashHex(bytes), () => writeHashBytes(bytes), () => readJson(bytes)]) {
      assert.equal(wordOf(call), "wrong-type");
    }
  }
});

test("bytes that are rightly none, or lie in memory that can change its size or is shared, are bytes", () => {
  const none = hashAtr(new Uint8Array());
  const growing = new ArrayBuffer(0, { maxByteLength: 8 });
  assert.deepEqual(hashAtr(new Uint8Array(growing)), none);
  assert.deepEqual(hashAtr(new Uint8Array(new ArrayBuffer(8, { maxByteLength: 8 }), 0, 0)), none);
  const memory = new ArrayBuffer(64, { maxByteLength: 64 });
  const kept = new Uint8Array(memory, 8).fill(1);
  memory.resize(40);
  assert.deepEqual(hashAtr(kept), hashAtr(new Uint8Array(32).fill(1)));
  assert.deepEqual(hashAtr(new Uint8Array(new SharedArrayBuffer(3))), hashAtr(new Uint8Array(3)));
  const text = new Uint8Array(new ArrayBuffer(3, { maxByteLength: 8 }));
  text.set([0x5b, 0x31, 0x5d]);
  assert.deepEqual(readJson(text), [1]);
});

test("bytes are not UTF-8 where the decoder says so, of whichever realm it is, and any other error of the decoder is no refusal", () => {
  // In a process of its own: the decoder is the runtime's, which this runner uses as well.
  const script = `
    import { runInNewContext } from "node:vm";
    import { readJson } from "@integraledger/lcp-core";
    const decoderThatThrows = (error) => (globalThis.TextDecoder = class { decode() { throw error; } });
    const said = (call) => { try { call(); } catch (error) { return [error.name, error.code]; } };
    decoderThatThrows(runInNewContext("new TypeError('the encoded data was not valid')"));
    const ofAnotherRealm = said(() => readJson(new Uint8Array([0xff])));
    decoderThatThrows(new RangeError("the text is longer than a string can be"));
    console.log(JSON.stringify([ofAnotherRealm, said(() => readJson(new Uint8Array([0x31])))]));`;
  const printed = execFileSync(process.execPath, ["--input-type=module", "-e", script], { cwd: import.meta.dirname, encoding: "utf8" });
  assert.deepEqual(JSON.parse(printed), [["Error", "not-json"], ["RangeError", null]]);
});

test("the raw bytes of H are a copy", () => {
  const h = hashAtr(new Uint8Array());
  const written = writeHashBytes(h);
  written.fill(0);
  assert.notDeepEqual(h, written);
});

test("a discovery document that is read and written again loses nothing, however deep", () => {
  const deep = `${"[".repeat(1999)}${"]".repeat(1999)}`;
  const text = `{"contact":{"fax":"1"},"terms":"t","x":${deep}}`;
  assert.equal(buildDiscoveryDocument(readDiscoveryDocument(text)), text);
  assert.equal(buildDiscoveryDocument(readDiscoveryDocument(new TextEncoder().encode(text))), text);
});
