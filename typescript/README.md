# @integraledger/lcp-core

Functions for the [Legal Context Protocol](https://legalcontextprotocol.org/)
(LCP): the SHA-256 hash (H) of a file's bytes and the forms it is written in, and the seller's discovery document.
Beside them stand exact JSON and base64. In TypeScript.

```ts
import { hashAtr, writeHashHex } from "@integraledger/lcp-core";

const file = new TextEncoder().encode("Terms of sale. One report, for 5.00 USDC. No refunds.\n");
console.log(writeHashHex(hashAtr(file)));
```

```text
0x8b337dece5764c04fc061b963a01afb2c2e4485231ab2947a089896fa8de0500
```

That is **H**, the SHA-256 of the exact bytes of a seller's terms, the Agentic Transaction Record (ATR), which may be a
file of any format.

```sh
npm install @integraledger/lcp-core
```

An ES module with no dependencies, and with types for TypeScript from version 5.7. It asks of a runtime ECMAScript 2024,
`TextEncoder` and `TextDecoder`, and nothing else, so it runs in Node.js from version 24, in browsers and in workers
alike. Each release is run, every case of the vectors, in Node.js 24.0.0 and 26, in Chrome, in Firefox, in WebKit as
Playwright builds it, and in workerd, the runtime of Cloudflare Workers. Every function answers at once, needs nothing
but its input, and gives the same output for the same input.

| | Functions |
|---|---|
| H | `hashAtr`, `hashesEqual` |
| Its forms | `writeHashHex`, `readHashHex`, `writeHashLcpString`, `readHashLcpString`, `writeLegalContext`, `readLegalContext`, `writeHashBytes`, `readHashBytes` |
| The discovery document | `buildDiscoveryDocument`, `readDiscoveryDocument` |
| JSON | `readJson`, `canonicalJson`, `canonicalJsonDigest` |
| Base64 | `encodeBase64`, `decodeBase64`, `encodeBase64Url`, `decodeBase64Url` |

**What each function does, takes and refuses, and what of it will never change, is said once, on the [page of
lcp-core](https://github.com/IntegraLedger/lcp-core#readme).** This page shows them in use.

## H and its forms

These are the protocol's, for a file of any format.

```ts
import {
  buildDiscoveryDocument, hashAtr, hashesEqual, readDiscoveryDocument, readHashHex, readHashLcpString, writeHashHex,
  writeHashLcpString, writeLegalContext,
} from "@integraledger/lcp-core";

const file = new TextEncoder().encode("Terms of sale. One report, for 5.00 USDC. No refunds.\n");
// Where the seller keeps these very bytes.
const link = "https://seller.example/terms/1";

const h = hashAtr(file); // 32 bytes
console.log(writeHashLcpString(h));
console.log(JSON.stringify(writeLegalContext(h, link)));
console.log(hashesEqual(h, readHashHex(writeHashHex(h))));
console.log(readHashLcpString("lcp:ipfs:bafy")); // of a type that is not read here

// The seller's discovery document, as text and back.
const text = buildDiscoveryDocument({ terms: link, atrHash: h });
console.log(text);
console.log(hashesEqual(readDiscoveryDocument(text).atrHash!, h));
```

```text
lcp:sha256:0x8b337dece5764c04fc061b963a01afb2c2e4485231ab2947a089896fa8de0500
{"type":"sha256","value":"0x8b337dece5764c04fc061b963a01afb2c2e4485231ab2947a089896fa8de0500","legalContextUrl":"https://seller.example/terms/1"}
true
null
{"atrHash":"0x8b337dece5764c04fc061b963a01afb2c2e4485231ab2947a089896fa8de0500","terms":"https://seller.example/terms/1"}
true
```

## JSON and refusals

What is refused throws an `Error` whose `code` is the one word that says why. Nothing but its `code` tells it from
another error. The type `RefusalWord` names the words, and `refusals.json` in the package holds what each means.

```ts
import { canonicalJson, readJson, type RefusalWord } from "@integraledger/lcp-core";

console.log(canonicalJson(readJson('{ "b": 5.00, "a": [true, null, "x"] }')));
try {
  readJson('{ "a": 1, "a": 2 }');
} catch (error) {
  console.log((error as { code: RefusalWord }).code);
}
```

```text
{"a":[true,null,"x"],"b":5}
duplicate-member
```

The writers take plain data, and of any other value only what the vectors show is promised: the
[page of lcp-core](https://github.com/IntegraLedger/lcp-core#readme) says so. Of TypeScript's own values:

- `canonicalJson` refuses `undefined`, a list with a hole, and an object of a class: `no-json-form`. It writes a
  `bigint` that a double holds.
- `buildDiscoveryDocument` writes a member that the type `DiscoveryDocument` does not name as well: give the document
  as an object of a wider type. It refuses a member that is given as `undefined`: leave the member out.
- `readJson` and `readDiscoveryDocument` take a string or a `Uint8Array`.
- Bytes that hold nothing any more are `wrong-type`: their memory was handed on, as `ArrayBuffer.prototype.transfer`
  does, or was made smaller than the place where they stand in it.
- The types `LegalContext`, `ReadLegalContext`, `DiscoveryDocument`, `DisputeResolution` and `Contact` name what the
  functions take and give.

## What ships beside the code

`@integraledger/lcp-core/refusals.json`, and the vectors by their names, as
`@integraledger/lcp-core/vectors/hash.json`, each imported `with { type: "json" }`. How the vectors are written is in
`vectors/README.md`. The [repository](https://github.com/IntegraLedger/lcp-core) holds the Python package beside this
one, which passes the same cases, and the
[changelog](https://github.com/IntegraLedger/lcp-core/blob/main/CHANGELOG.md).

## License

[Apache License 2.0](https://github.com/IntegraLedger/lcp-core/blob/main/LICENSE).
