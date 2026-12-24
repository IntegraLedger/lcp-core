# integraledger-lcp-core

The pure core of the [Legal Context
Protocol](https://github.com/legal-context-protocol/legal-context-protocol/blob/main/spec/legal-context-protocol-v1.md) (LCP) in Python: assemble an **Agentic Transaction Record (ATR)**, hash
it to **H**, compare hashes, write and read the forms H is written in, canonical JSON, base64, one exact JSON reader,
and the seller's discovery document.

Every function is deterministic and needs no network, clock, timer, environment, file or randomness. The package has
no dependencies outside the standard library. It needs Python 3.12 or later. It is imported as
`integraledger_lcp_core`.

```sh
pip install integraledger-lcp-core
```

## Use

```python
import integraledger_lcp_core

# The ATR's exact bytes: "atr: 1", "id: <id>", "issued: <issued>", an empty line, then the content unchanged.
atr = integraledger_lcp_core.assemble_atr(
    "3f2a6c1e-8b4d-4e7a-9c0f-1d2e3f4a5b6c", "2026-12-15T12:00:00Z", b"The parties' terms.\n"
)

# H: the SHA-256 digest of exactly those bytes, as 32 bytes.
h = integraledger_lcp_core.hash_atr(atr)
print(integraledger_lcp_core.write_hash_hex(h))
print(integraledger_lcp_core.write_hash_lcp_string(h))
print(integraledger_lcp_core.hashes_equal(
    h, integraledger_lcp_core.read_hash_hex(integraledger_lcp_core.write_hash_hex(h))
))
print(integraledger_lcp_core.read_hash_lcp_string("lcp:ipfs:bafy"))
print(integraledger_lcp_core.write_legal_context(h, "https://seller.example/atr/1"))

print(integraledger_lcp_core.canonical_json({"b": 1, "a": [True, None, "x"]}))
try:
    integraledger_lcp_core.read_json('{"a":1,"a":2}')
except ValueError as e:
    print(e.code)

text = integraledger_lcp_core.build_discovery_document({"terms": "https://seller.example/terms", "atrHash": h})
print(text)
print(integraledger_lcp_core.hashes_equal(integraledger_lcp_core.read_discovery_document(text)["atrHash"], h))
```

```text
0x4dbb8970257db8d3f16c6ceac76db34894f7e7e05c0398206184a95fe0f55a39
lcp:sha256:0x4dbb8970257db8d3f16c6ceac76db34894f7e7e05c0398206184a95fe0f55a39
True
None
{'type': 'sha256', 'value': '0x4dbb8970257db8d3f16c6ceac76db34894f7e7e05c0398206184a95fe0f55a39', 'legalContextUrl': 'https://seller.example/atr/1'}
{"a":[true,null,"x"],"b":1}
duplicate-member
{"atrHash":"0x4dbb8970257db8d3f16c6ceac76db34894f7e7e05c0398206184a95fe0f55a39","terms":"https://seller.example/terms"}
True
```

## The functions

- `assemble_atr(id, issued, content)`: the ATR's bytes. `id` is a UUID in its lowercase 8-4-4-4-12 form, `issued` a
  UTC time to the second, `YYYY-MM-DDTHH:MM:SSZ`, and `content` the parties' content as `bytes`. Make each `id` at
  random, as `str(uuid.uuid4())` does: H is public, and with an `id` that can be guessed, whoever guesses the content
  can confirm it by H.
- `hash_atr(atr)`: H, the SHA-256 digest of exactly the given bytes. `hashes_equal(a, b)`: whether two hashes are the
  same H, byte for byte.
- `write_hash_hex(h)` and `read_hash_hex(text)`: H as 0x-prefixed hex, 66 characters, written in lowercase and read in
  any case.
- `write_hash_lcp_string(h)` and `read_hash_lcp_string(text)`: H as `lcp:sha256:0x…`. A reference of another type
  gives `None` (LCP §8.2).
- `write_legal_context(h, legal_context_url)` and `read_legal_context(value)`: H and the link to its ATR as the
  `legalContext` object `{"type": "sha256", "value": ..., "legalContextUrl": ...}`. Reading gives the tuple
  `(hash, legal_context_url)`, or `None` for a reference of another type.
- `write_hash_bytes(h)` and `read_hash_bytes(data)`: H as its raw 32 bytes.
- `canonical_json(value)` and `canonical_json_digest(value)`: the RFC 8785 text of a JSON value, and the SHA-256
  digest of its UTF-8 bytes.
- `read_json(text)`: a JSON value from its text, refusing a text that could be read two ways: a byte-order mark before
  it, a number a double does not hold exactly, or an object that names a member twice.
- `encode_base64(data)`, `decode_base64(text)`: standard base64 with padding. `encode_base64url(data)`,
  `decode_base64url(text)`: URL-safe base64 without padding. Any other spelling of the same bytes is refused.
- `build_discovery_document(document)` and `read_discovery_document(text)`: the seller's discovery document (LCP §2)
  as canonical JSON text, with `atrHash` held as H's 32 bytes and written as lowercase hex. Members it does not know
  are ignored when it is read.

The typed dictionaries `LegalContext`, `DiscoveryDocument`, `DisputeResolution` and `Contact` are exported too.

## Refusals

A refused input raises a `TypeError` or a `ValueError` whose `code` attribute is one fixed word: `wrong-type`,
`wrong-length`, `bad-form`, `no-json-form`, `not-json`, `inexact-number`, `byte-order-mark` or `duplicate-member`. Act
on the `code`; the message explains it and is not fixed.

## The vectors

The wheel ships the language-independent vectors in `integraledger_lcp_core/vectors/`: a case for every exported
function, which this package passes. The [repository](https://github.com/IntegraLedger/lcp-core) holds the TypeScript
package beside this one, which passes the same cases, and the
[changelog](https://github.com/IntegraLedger/lcp-core/blob/main/CHANGELOG.md).

## License

[Apache License 2.0](./LICENSE).
