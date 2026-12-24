# Changelog

Every release of LCP-Core, newest first: `@integraledger/lcp-core` on npm and `integraledger-lcp-core` on PyPI, which
are released together under the same version. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/). While the version is 0.x, a minor release may remove or
rename exports and change a function's arguments or answers; a patch release does not.

## [0.2.0] - 2026-12-24

### Fixed

- Python: `canonical_json` writes a `float` of a class of its own, such as NumPy's, by its value, and not as that class
  prints itself. A whole number of thousands of digits is refused by its `code`.

### Changed

- Python: every refusal is a `Refusal`, a `ValueError` with its `code`. `wrong-type` was a `TypeError` in some functions.
- TypeScript: the bytes a function gives are typed `Uint8Array<ArrayBuffer>`, so that `crypto.subtle`, `Blob` and
  `Response` take them.
- The pages say what `readJson` refuses of numbers, that an ATR's layout is these packages' own, that a discovery
  document's unknown members are left out, and that each ATR's `id` is made at random: H can stand on a public ledger,
  and with an `id` that can be guessed, whoever guesses the content can confirm it by H.
- The pages lead to the protocol's own text.

### Added

- Python: the types come with the package (`py.typed`), and `RefusalCode` names the words.

## [0.1.0] - 2026-12-16

The first public release. The npm package's entry point answers both `import` and `require()`. The Python package
is imported as `integraledger_lcp_core`.

### Added

- `assembleAtr` / `assemble_atr`: the exact bytes of an Agentic Transaction Record, the header `atr: 1`, `id: <id>`
  and `issued: <issued>`, an empty line, then the parties' content unchanged.
- `hashAtr` / `hash_atr`: H, the SHA-256 digest of exactly those bytes; and `hashesEqual` / `hashes_equal`.
- The forms H is written in: 0x-prefixed hex, the string form `lcp:sha256:0x…`, the `legalContext` object and its raw
  32 bytes, each with its reader. A reference of a type other than `sha256` is ignored (LCP §8.2).
- `canonicalJson` / `canonical_json` (RFC 8785) and `canonicalJsonDigest` / `canonical_json_digest`.
- `readJson` / `read_json`: one JSON reader, the same in both languages, which refuses a text that could be read two
  ways: a byte-order mark, a whole number written in digits alone and beyond 2^53 - 1, a number beyond the largest
  double, or a member named twice.
- Base64 in its standard and URL-safe forms, each read in one canonical spelling only.
- `buildDiscoveryDocument` / `build_discovery_document` and `readDiscoveryDocument` / `read_discovery_document`: the
  seller's discovery document (LCP §2).
- Every refusal carries one fixed word as its `code`.
- The vectors: language-independent cases for every exported function, which both packages pass and which ship inside
  each.
