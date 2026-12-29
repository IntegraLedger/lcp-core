"""Pure functions for the Legal Context Protocol (LCP): the SHA-256 hash (H) of a file's bytes and the forms it is written
in, and the seller's discovery document. Beside them: canonical JSON, one exact JSON reader and base64."""

from integraledger_lcp_core._base64 import decode_base64, decode_base64_url, encode_base64, encode_base64_url
from integraledger_lcp_core._canonical_json import canonical_json, canonical_json_digest
from integraledger_lcp_core._discovery import (
    Contact,
    DiscoveryDocument,
    DisputeResolution,
    build_discovery_document,
    read_discovery_document,
)
from integraledger_lcp_core._forms import (
    LegalContext,
    ReadLegalContext,
    read_hash_bytes,
    read_hash_hex,
    read_hash_lcp_string,
    read_legal_context,
    write_hash_bytes,
    write_hash_hex,
    write_hash_lcp_string,
    write_legal_context,
)
from integraledger_lcp_core._hash import hash_atr, hashes_equal
from integraledger_lcp_core._read_json import read_json
from integraledger_lcp_core._refusal import Refusal, RefusalWord

__all__ = [
    "hash_atr",
    "hashes_equal",
    "write_hash_hex",
    "read_hash_hex",
    "write_hash_lcp_string",
    "read_hash_lcp_string",
    "write_legal_context",
    "read_legal_context",
    "write_hash_bytes",
    "read_hash_bytes",
    "LegalContext",
    "ReadLegalContext",
    "canonical_json",
    "canonical_json_digest",
    "read_json",
    "encode_base64",
    "decode_base64",
    "encode_base64_url",
    "decode_base64_url",
    "build_discovery_document",
    "read_discovery_document",
    "DiscoveryDocument",
    "DisputeResolution",
    "Contact",
    "Refusal",
    "RefusalWord",
]
