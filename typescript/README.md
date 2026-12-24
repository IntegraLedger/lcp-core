# @integraledger/lcp-core

The pure core of the
[Legal Context Protocol](https://github.com/legal-context-protocol/legal-context-protocol/blob/main/spec/legal-context-protocol-v1.md)
(LCP) in TypeScript: assemble an **Agentic Transaction Record (ATR)**, hash it to **H**, compare hashes, write and read
the forms H is written in, canonical JSON, base64, one exact JSON reader, and the seller's discovery document.

Every function is deterministic and needs no network, clock, timer, environment, file or randomness. The package has
no dependencies. It is an ES module for Node.js 24.22.1 or later, with types.

```sh
npm install @integraledger/lcp-core
```

## Use

```ts
import {
  assembleAtr, hashAtr, hashesEqual, writeHashHex, readHashHex, writeHashLcpString, readHashLcpString,
  writeLegalContext, canonicalJson, readJson, buildDiscoveryDocument, readDiscoveryDocument,
} from "@integraledger/lcp-core";

// The ATR's exact bytes: "atr: 1", "id: <id>", "issued: <issued>", an empty line, then the content unchanged.
const atr = assembleAtr({
  id: "3f2a6c1e-8b4d-4e7a-9c0f-1d2e3f4a5b6c", // yours is made at random, by crypto.randomUUID()
  issued: "2026-12-15T12:00:00Z",
  content: new TextEncoder().encode("The parties' terms.\n"),
});

// H: the SHA-256 digest of exactly those bytes, as 32 bytes.
const h = hashAtr(atr);
// Where the seller keeps these very bytes.
const link = "https://seller.example/atr/1";
console.log(writeHashHex(h));
console.log(writeHashLcpString(h));
console.log(hashesEqual(h, readHashHex(writeHashHex(h))));
console.log(readHashLcpString("lcp:ipfs:bafy"));
console.log(JSON.stringify(writeLegalContext(h, link)));

console.log(canonicalJson({ b: 1, a: [true, null, "x"] }));
try {
  readJson('{"a":1,"a":2}');
} catch (e) {
  console.log((e as { code: string }).code);
}

const text = buildDiscoveryDocument({ terms: link, atrHash: h });
console.log(text);
console.log(hashesEqual(readDiscoveryDocument(text).atrHash!, h));
```

```text
0x4dbb8970257db8d3f16c6ceac76db34894f7e7e05c0398206184a95fe0f55a39
lcp:sha256:0x4dbb8970257db8d3f16c6ceac76db34894f7e7e05c0398206184a95fe0f55a39
true
null
{"type":"sha256","value":"0x4dbb8970257db8d3f16c6ceac76db34894f7e7e05c0398206184a95fe0f55a39","legalContextUrl":"https://seller.example/atr/1"}
{"a":[true,null,"x"],"b":1}
duplicate-member
{"atrHash":"0x4dbb8970257db8d3f16c6ceac76db34894f7e7e05c0398206184a95fe0f55a39","terms":"https://seller.example/atr/1"}
true
```

## The functions

- `assembleAtr({ id, issued, content })`: the ATR's bytes. `id` is a UUID in its lowercase 8-4-4-4-12 form, `issued`
  a UTC time to the second, `YYYY-MM-DDTHH:MM:SSZ`, and `content` the parties' content as bytes. The protocol leaves an
  ATR's layout open; this one is these packages' own. Make each `id` at random, as `crypto.randomUUID()` does: H can
  stand on a public ledger, and with an `id` that can be guessed, whoever guesses the content can confirm it by H.
- `hashAtr(atr)`: H, the SHA-256 digest of exactly the given bytes. `hashesEqual(a, b)`: whether two hashes are the
  same H, byte for byte.
- `writeHashHex(h)` and `readHashHex(text)`: H as 0x-prefixed hex, 66 characters, written in lowercase and read in
  any case.
- `writeHashLcpString(h)` and `readHashLcpString(text)`: H as `lcp:sha256:0x…`. A reference of another type gives
  `null` (LCP §8.2).
- `writeLegalContext(h, legalContextUrl)` and `readLegalContext(value)`: H and the link to its ATR as the
  `legalContext` object `{ type: "sha256", value, legalContextUrl }`. Reading gives `{ hash, legalContextUrl }`, or
  `null` for a reference of another type.
- `writeHashBytes(h)` and `readHashBytes(bytes)`: H as its raw 32 bytes.
- `canonicalJson(value)` and `canonicalJsonDigest(value)`: the RFC 8785 text of a JSON value, and the SHA-256 digest
  of its UTF-8 bytes.
- `readJson(text)`: a JSON value from its text, refusing a text that could be read two ways: a byte-order mark before
  it, a whole number written in digits alone and beyond 2^53 - 1, a number beyond the largest double, or an object that
  names a member twice. Any other number is read as the nearest double.
- `encodeBase64(bytes)`, `decodeBase64(text)`: standard base64 with padding. `encodeBase64Url(bytes)`,
  `decodeBase64Url(text)`: URL-safe base64 without padding. Any other spelling of the same bytes is refused.
- `buildDiscoveryDocument(document)` and `readDiscoveryDocument(text)`: the seller's discovery document (LCP §2) as
  canonical JSON text, with `atrHash` held as H's 32 bytes and written as lowercase hex. A member it does not know is
  left out, both when it is built and when it is read. Links are taken as they are: that `terms` is `https`, as the
  protocol asks (LCP §2.4), is for you to see to, and so it is of a `legalContextUrl` (§8.1).

The types `AtrParts`, `LegalContext`, `DiscoveryDocument`, `DisputeResolution`, `Contact` and `RefusalCode` are
exported too.

## Refusals

A refused input throws an `Error` whose `code` is one of the words of `RefusalCode`: `wrong-type`, `wrong-length`,
`bad-form`, `no-json-form`, `not-json`, `inexact-number`, `byte-order-mark` or `duplicate-member`. Act on the `code`;
the message explains it and is not fixed.

## The vectors

The package ships the language-independent vectors in `vectors/`: a case for every exported function, which this
package passes. The [repository](https://github.com/IntegraLedger/lcp-core) holds the Python package beside this one,
which passes the same cases, and the [changelog](https://github.com/IntegraLedger/lcp-core/blob/main/CHANGELOG.md).

## License

[Apache License 2.0](./LICENSE).
