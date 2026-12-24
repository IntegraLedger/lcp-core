"""Runs every case of every file in ../vectors against this package. Not part of the package: it reads files, and
the wheel does not hold it. Run from this folder: uv run python -m unittest test_vectors"""

import json
import re
import struct
import unittest
from pathlib import Path

import integraledger_lcp_core

VECTORS = Path(__file__).resolve().parent.parent / "vectors"
FILE_KEYS = ["about", "basis", "cases", "format"]
HEX = re.compile(r"(?:[0-9a-f]{2})*")


def to_bytes(value):
    if isinstance(value, str):
        if HEX.fullmatch(value) is None:
            raise AssertionError("a bytes value in a vector is lowercase hex")
        return bytes.fromhex(value)
    if not (isinstance(value, dict) and list(value) == ["notBytes"]):
        raise AssertionError("a bytes value is hex or {notBytes}")
    return value["notBytes"]


def doubles(value):
    """{"double": "<16 hex digits>"} is the binary64 value with those bits."""
    if isinstance(value, list):
        return [doubles(item) for item in value]
    if isinstance(value, dict):
        if list(value) == ["double"]:
            if re.fullmatch(r"[0-9a-f]{16}", value["double"]) is None:
                raise AssertionError("a double is 16 hex digits")
            return struct.unpack(">d", bytes.fromhex(value["double"]))[0]
        return {key: doubles(item) for key, item in value.items()}
    return value


def text(value):
    """{"repeat": [[text, count], ...]} is the string made of each text repeated its count of times, in order."""
    if isinstance(value, dict) and list(value) == ["repeat"]:
        return "".join(part * count for part, count in value["repeat"])
    return value


def discovery_in(document):
    if isinstance(document, dict) and "atrHash" in document:
        return {**document, "atrHash": to_bytes(document["atrHash"])}
    return document


def discovery_out(document):
    return {**document, "atrHash": document["atrHash"].hex()} if "atrHash" in document else document


def read_legal_context(value):
    found = integraledger_lcp_core.read_legal_context(value)
    return None if found is None else {"hash": found[0].hex(), "legalContextUrl": found[1]}


def read_hash_lcp_string(text):
    h = integraledger_lcp_core.read_hash_lcp_string(text)
    return None if h is None else h.hex()


# Each function, by the name the vectors give it: its parameter names, and the call, with its result in the vectors'
# JSON form.
FUNCTIONS = {
    "assembleAtr": (("id", "issued", "content"),
                    lambda i: integraledger_lcp_core.assemble_atr(i["id"], i["issued"], to_bytes(i["content"])).hex()),
    "hashAtr": (("atr",), lambda i: integraledger_lcp_core.hash_atr(to_bytes(i["atr"])).hex()),
    "hashesEqual": (("a", "b"), lambda i: integraledger_lcp_core.hashes_equal(to_bytes(i["a"]), to_bytes(i["b"]))),
    "writeHashHex": (("h",), lambda i: integraledger_lcp_core.write_hash_hex(to_bytes(i["h"]))),
    "readHashHex": (("text",), lambda i: integraledger_lcp_core.read_hash_hex(i["text"]).hex()),
    "writeHashLcpString": (("h",), lambda i: integraledger_lcp_core.write_hash_lcp_string(to_bytes(i["h"]))),
    "readHashLcpString": (("text",), lambda i: read_hash_lcp_string(i["text"])),
    "writeLegalContext": (("h", "legalContextUrl"),
                          lambda i: integraledger_lcp_core.write_legal_context(to_bytes(i["h"]), i["legalContextUrl"])),
    "readLegalContext": (("value",), lambda i: read_legal_context(i["value"])),
    "writeHashBytes": (("h",), lambda i: integraledger_lcp_core.write_hash_bytes(to_bytes(i["h"])).hex()),
    "readHashBytes": (("bytes",), lambda i: integraledger_lcp_core.read_hash_bytes(to_bytes(i["bytes"])).hex()),
    "canonicalJson": (("value",), lambda i: integraledger_lcp_core.canonical_json(doubles(i["value"]))),
    "readJson": (("text",), lambda i: integraledger_lcp_core.read_json(text(i["text"]))),
    "canonicalJsonDigest": (("value",),
                            lambda i: integraledger_lcp_core.canonical_json_digest(doubles(i["value"])).hex()),
    "encodeBase64": (("bytes",), lambda i: integraledger_lcp_core.encode_base64(to_bytes(i["bytes"]))),
    "decodeBase64": (("text",), lambda i: integraledger_lcp_core.decode_base64(i["text"]).hex()),
    "encodeBase64Url": (("bytes",), lambda i: integraledger_lcp_core.encode_base64url(to_bytes(i["bytes"]))),
    "decodeBase64Url": (("text",), lambda i: integraledger_lcp_core.decode_base64url(i["text"]).hex()),
    "buildDiscoveryDocument": (("document",),
                               lambda i: integraledger_lcp_core.build_discovery_document(discovery_in(i["document"]))),
    "readDiscoveryDocument": (("text",),
                              lambda i: discovery_out(integraledger_lcp_core.read_discovery_document(text(i["text"])))),
}

# The name each function has in this package. Names in __all__ that are not here are types.
EXPORTED = {
    "assembleAtr": "assemble_atr", "hashAtr": "hash_atr", "hashesEqual": "hashes_equal",
    "writeHashHex": "write_hash_hex", "readHashHex": "read_hash_hex", "writeHashLcpString": "write_hash_lcp_string",
    "readHashLcpString": "read_hash_lcp_string", "writeLegalContext": "write_legal_context",
    "readLegalContext": "read_legal_context", "writeHashBytes": "write_hash_bytes", "readHashBytes": "read_hash_bytes",
    "canonicalJson": "canonical_json", "readJson": "read_json", "canonicalJsonDigest": "canonical_json_digest", "encodeBase64": "encode_base64",
    "decodeBase64": "decode_base64", "encodeBase64Url": "encode_base64url", "decodeBase64Url": "decode_base64url",
    "buildDiscoveryDocument": "build_discovery_document", "readDiscoveryDocument": "read_discovery_document",
}
TYPES = {"LegalContext", "DiscoveryDocument", "DisputeResolution", "Contact", "Refusal", "RefusalCode"}


# The words that name a refusal. A refusal passes when the error's `code` is the word the vector names.
REFUSALS = {
    "wrong-type", "wrong-length", "bad-form", "no-json-form", "not-json", "inexact-number", "byte-order-mark",
    "duplicate-member",
}


class Vectors(unittest.TestCase):
    covered: set = set()
    ran = 0

    def test_every_case(self):
        files = sorted(p for p in VECTORS.iterdir() if p.suffix != ".md")
        self.assertTrue(files, "there are vector files")
        for path in files:
            with self.subTest(file=path.name):
                self.assertEqual(path.suffix, ".json", f"{path.name} is not a vector file")
                vectors = json.loads(path.read_text(encoding="utf-8"))
                self.assertEqual(sorted(vectors), FILE_KEYS)
                self.assertTrue(vectors["cases"])
            for case in vectors["cases"]:
                with self.subTest(file=path.name, case=case.get("name")):
                    self.run_case(case)
                    Vectors.ran += 1
        print(f"\n{Vectors.ran} cases passed of {sum(len(json.loads(p.read_text(encoding='utf-8'))['cases']) for p in files)}, in {len(files)} files")

    def run_case(self, case):
        self.assertIn(sorted(case), (["function", "input", "name", "output"], ["function", "input", "name", "refusal"]))
        self.assertIn(case["function"], FUNCTIONS, "a function this runner knows")
        parameters, call = FUNCTIONS[case["function"]]
        self.assertEqual(sorted(case["input"]), sorted(parameters), "the input names the parameters")
        Vectors.covered.add(case["function"])
        if "output" in case:
            result = call(case["input"])
            self.assertEqual(result, case["output"])
            self.assertEqual(json.dumps(result, sort_keys=True), json.dumps(case["output"], sort_keys=True), "same JSON types")
            return
        self.assertIn(case["refusal"], REFUSALS, "a refusal word this runner knows")
        try:
            result = call(case["input"])
        except integraledger_lcp_core.Refusal as e:
            self.assertEqual(e.code, case["refusal"], f"refused as {e.code}, not {case['refusal']}: {e}")
        else:
            self.fail(f"expected a refusal ({case['refusal']}), got {result!r}")

    def test_numbers_of_python_alone(self):
        class Shown(float):
            def __repr__(self):
                return f"shown({float.__repr__(self)})"

        self.assertEqual(integraledger_lcp_core.canonical_json([Shown(1.5), -Shown(1e21)]), "[1.5,-1e+21]")
        with self.assertRaises(integraledger_lcp_core.Refusal) as refused:
            integraledger_lcp_core.canonical_json(10**5000)
        self.assertEqual(refused.exception.code, "inexact-number")

    def test_zz_every_export_has_a_vector(self):
        self.assertEqual(set(integraledger_lcp_core.__all__) - TYPES, set(EXPORTED.values()))
        self.assertEqual(set(FUNCTIONS), set(EXPORTED))
        self.assertEqual(Vectors.covered, set(EXPORTED))


if __name__ == "__main__":
    unittest.main()
