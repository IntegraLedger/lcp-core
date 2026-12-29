# integraledger-lcp-core

Functions for the [Legal Context Protocol](https://legalcontextprotocol.org/)
(LCP): the SHA-256 hash (H) of a file's bytes and the forms it is written in, and the seller's discovery document.
Beside them stand exact JSON and base64. In Python.

```python
from integraledger_lcp_core import hash_atr, write_hash_hex

file = b"Terms of sale. One report, for 5.00 USDC. No refunds.\n"
print(write_hash_hex(hash_atr(file)))
```

```text
0x8b337dece5764c04fc061b963a01afb2c2e4485231ab2947a089896fa8de0500
```

That is **H**, the SHA-256 of the exact bytes of a seller's terms, the Agentic Transaction Record (ATR), which may be a
file of any format.

```sh
pip install integraledger-lcp-core
```

It needs Python 3.12 or later and nothing outside the standard library, and it carries types. Every function needs
nothing but its input, and gives the same output for the same input.

| | Functions |
|---|---|
| H | `hash_atr`, `hashes_equal` |
| Its forms | `write_hash_hex`, `read_hash_hex`, `write_hash_lcp_string`, `read_hash_lcp_string`, `write_legal_context`, `read_legal_context`, `write_hash_bytes`, `read_hash_bytes` |
| The discovery document | `build_discovery_document`, `read_discovery_document` |
| JSON | `read_json`, `canonical_json`, `canonical_json_digest` |
| Base64 | `encode_base64`, `decode_base64`, `encode_base64_url`, `decode_base64_url` |

**What each function does, takes and refuses, and what of it will never change, is said once, on the [page of
lcp-core](https://github.com/IntegraLedger/lcp-core#readme),** by the functions' names in TypeScript. In Python
`hashAtr` is `hash_atr`, and so with each. This page shows them in use.

## H and its forms

These are the protocol's, for a file of any format.

```python
from integraledger_lcp_core import (
    build_discovery_document, hash_atr, hashes_equal, read_discovery_document, read_hash_hex, read_hash_lcp_string,
    read_legal_context, write_hash_hex, write_hash_lcp_string, write_legal_context,
)

file = b"Terms of sale. One report, for 5.00 USDC. No refunds.\n"
# Where the seller keeps these very bytes.
link = "https://seller.example/terms/1"

h = hash_atr(file)  # 32 bytes
print(write_hash_lcp_string(h))
print(write_legal_context(h, link))
print(read_legal_context(write_legal_context(h, link)) == {"hash": h, "legalContextUrl": link})
print(hashes_equal(h, read_hash_hex(write_hash_hex(h))))
print(read_hash_lcp_string("lcp:ipfs:bafy"))  # of a type that is not read here

# The seller's discovery document, as text and back.
text = build_discovery_document({"terms": link, "atrHash": h})
print(text)
document = read_discovery_document(text)
print("atrHash" in document and hashes_equal(document["atrHash"], h))
```

```text
lcp:sha256:0x8b337dece5764c04fc061b963a01afb2c2e4485231ab2947a089896fa8de0500
{'type': 'sha256', 'value': '0x8b337dece5764c04fc061b963a01afb2c2e4485231ab2947a089896fa8de0500', 'legalContextUrl': 'https://seller.example/terms/1'}
True
True
None
{"atrHash":"0x8b337dece5764c04fc061b963a01afb2c2e4485231ab2947a089896fa8de0500","terms":"https://seller.example/terms/1"}
True
```

## JSON and refusals

What is refused raises a `Refusal`: a `ValueError` whose `code` is the one word that says why. The type `RefusalWord`
names the words, and `refusals.json` in the package holds what each means.

```python
from integraledger_lcp_core import Refusal, canonical_json, read_json

print(canonical_json(read_json('{ "b": 5.00, "a": [true, null, "x"] }')))
try:
    read_json('{ "a": 1, "a": 2 }')
except Refusal as refusal:
    print(refusal.code)
```

```text
{"a":[true,null,"x"],"b":5}
duplicate-member
```

The writers take plain data, and of any other value only what the vectors show is promised: the
[page of lcp-core](https://github.com/IntegraLedger/lcp-core#readme) says so. Of Python's own values:

- Bytes are `bytes`. A `bytearray` or a `memoryview` is `wrong-type`.
- `read_json` and `read_discovery_document` take a `str` or `bytes`.
- A function that gives nothing gives `None`. An answer of several members is a dictionary, whose members have the
  names of the page above.
- `read_json` gives an `int` for a number written in digits alone, up to 9007199254740991 on either side of 0, and a
  `float` for any other: `5` is `5`, and `5.00` is `5.0`.
- `canonical_json` writes `None`, `bool`, `int`, `float`, `str`, `list` and `dict`. It refuses a tuple, a set, `bytes`,
  and a member whose name is not a `str`: `no-json-form`.
- A `str` that holds a surrogate is not whole text, also where the two halves of a pair stand side by side in it:
  `read_json` refuses it as `lone-surrogate`, and `canonical_json` as `no-json-form`.
- `build_discovery_document` takes a member that is `None` as one that is there: `wrong-type`. A member that the type
  `DiscoveryDocument` does not name is written as it is given, and `read_discovery_document` gives it as it is read.
  For a type checker, name it in a class of your own that is built on `DiscoveryDocument`.
- The types `LegalContext`, `ReadLegalContext`, `DiscoveryDocument`, `DisputeResolution` and `Contact` name what the
  functions take and give.

## What ships beside the code

`refusals.json` and the vectors, as `vectors/hash.json`, each in the package's folder, where `importlib.resources`
finds it. How the vectors are written is in `vectors/README.md`. The
[repository](https://github.com/IntegraLedger/lcp-core) holds the TypeScript package beside this one, which passes the
same cases, and the [changelog](https://github.com/IntegraLedger/lcp-core/blob/main/CHANGELOG.md).

## License

[Apache License 2.0](https://github.com/IntegraLedger/lcp-core/blob/main/LICENSE).
