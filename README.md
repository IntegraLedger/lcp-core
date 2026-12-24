# lcp-core

LCP-Core: the pure core of the [Legal Context
Protocol](https://github.com/legal-context-protocol/legal-context-protocol/blob/main/spec/legal-context-protocol-v1.md) (LCP), in TypeScript and Python, with its vectors.

Under LCP, the proof of an agreement is **H**, the SHA-256 digest of the exact bytes of an **Agentic Transaction
Record (ATR)**. These packages hold the functions about the ATR and H that every implementation needs to get exactly
right, and nothing else. They are published as a convenience, for anyone implementing the protocol.

Every function is deterministic: it needs no network, no clock, no timer, no environment, no file and no randomness,
and the same input always gives the same output. Nothing here belongs to an outside protocol or a payment rail, and
nothing reads a ledger. Each language's build refuses source that imports anything outside the language's standard
library or uses any of those.

## Packages

| Language | Package | Install | Folder |
|---|---|---|---|
| TypeScript | [`@integraledger/lcp-core`](https://www.npmjs.com/package/@integraledger/lcp-core) | `npm install @integraledger/lcp-core` | [`typescript/`](./typescript) |
| Python | [`integraledger-lcp-core`](https://pypi.org/project/integraledger-lcp-core/) | `pip install integraledger-lcp-core` | [`python/`](./python) |

Both are released together under the same version. The [changelog](./CHANGELOG.md) records each release.

## What it holds

| | TypeScript | Python |
|---|---|---|
| Assemble an ATR's exact bytes | `assembleAtr` | `assemble_atr` |
| Hash an ATR to H; compare two hashes | `hashAtr`, `hashesEqual` | `hash_atr`, `hashes_equal` |
| H as 0x-prefixed hex | `writeHashHex`, `readHashHex` | `write_hash_hex`, `read_hash_hex` |
| H as the string `lcp:sha256:0x…` | `writeHashLcpString`, `readHashLcpString` | `write_hash_lcp_string`, `read_hash_lcp_string` |
| H and the ATR's link as the `legalContext` object | `writeLegalContext`, `readLegalContext` | `write_legal_context`, `read_legal_context` |
| H as its raw 32 bytes | `writeHashBytes`, `readHashBytes` | `write_hash_bytes`, `read_hash_bytes` |
| Canonical JSON (RFC 8785) and its SHA-256 digest | `canonicalJson`, `canonicalJsonDigest` | `canonical_json`, `canonical_json_digest` |
| Read JSON text in one exact way | `readJson` | `read_json` |
| Base64, standard and URL-safe | `encodeBase64`, `decodeBase64`, `encodeBase64Url`, `decodeBase64Url` | `encode_base64`, `decode_base64`, `encode_base64url`, `decode_base64url` |
| The seller's discovery document | `buildDiscoveryDocument`, `readDiscoveryDocument` | `build_discovery_document`, `read_discovery_document` |

Each package's README shows how to call them.

## Refusals

An input that is malformed, or that could be read two ways, is refused with an error whose `code` is one fixed word:
`wrong-type`, `wrong-length`, `bad-form`, `no-json-form`, `not-json`, `inexact-number`, `byte-order-mark` or
`duplicate-member`. The message explains the refusal and is not fixed; the `code` is. A reference of a type the reader
does not recognise is not refused: it is ignored, and no H is read from it (LCP §8.2).

## The vectors

[`vectors/`](./vectors) holds language-independent cases for every exported function: what each returns for a given
input, or the word it refuses with. Both packages pass every case, and each ships a copy: the npm package in
`vectors/`, the Python wheel in `integraledger_lcp_core/vectors/`. An implementation in another language can start
from them.

## License

[Apache License 2.0](./LICENSE).
