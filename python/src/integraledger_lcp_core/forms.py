import re
from typing import Literal, TypedDict

from integraledger_lcp_core._refusal import refused
from integraledger_lcp_core.hash import require_hash

_HEX_FORM = re.compile(r"0x[0-9a-fA-F]{64}")
_LCP_NAMESPACE = "lcp"
_SHA256_TYPE = "sha256"


class LegalContext(TypedDict):
    """The structured form of H: the `legalContext` object."""

    type: Literal["sha256"]
    value: str
    legalContextUrl: str


def write_hash_hex(h: bytes) -> str:
    """H as 0x-prefixed lowercase hex, 66 characters."""
    require_hash(h)
    return "0x" + h.hex()


def read_hash_hex(text: str) -> bytes:
    """H from 0x-prefixed hex of 64 digits, in any case."""
    if not isinstance(text, str):
        raise refused("wrong-type", "a hash in hex form is a string")
    if _HEX_FORM.fullmatch(text) is None:
        raise refused("bad-form", f"not a hash in 0x-prefixed hex form of 66 characters: {text!r}")
    return bytes.fromhex(text[2:])


def write_hash_lcp_string(h: bytes) -> str:
    """H as the string form `lcp:sha256:0x…`."""
    return f"{_LCP_NAMESPACE}:{_SHA256_TYPE}:{write_hash_hex(h)}"


def read_hash_lcp_string(text: str) -> bytes | None:
    """H from the string form `lcp:sha256:0x…`. A reference of any other type is ignored (LCP §8.2): the result is
    None, because no H is read from it."""
    if not isinstance(text, str):
        raise refused("wrong-type", "an lcp string form is a string", TypeError)
    parts = text.split(":", 2)
    if len(parts) != 3 or parts[0] != _LCP_NAMESPACE:
        raise refused("bad-form", f"not an lcp string form: {text}")
    if parts[1] != _SHA256_TYPE:
        return None
    return read_hash_hex(parts[2])


def write_legal_context(h: bytes, legal_context_url: str) -> LegalContext:
    """H and the link to its ATR as the structured `legalContext` object."""
    if not isinstance(legal_context_url, str):
        raise refused("wrong-type", "legalContextUrl is a string", TypeError)
    return {"type": _SHA256_TYPE, "value": write_hash_hex(h), "legalContextUrl": legal_context_url}


def read_legal_context(value: object) -> tuple[bytes, str] | None:
    """H and the link to its ATR from a structured `legalContext` object. Other members are ignored. A reference of a
    type other than sha256 is ignored (LCP §8.2): the result is None, because no H is read from it."""
    if not isinstance(value, dict):
        raise refused("wrong-type", "a legalContext is an object")
    if not isinstance(value.get("type"), str):
        raise refused("wrong-type", "the legalContext type is not a string")
    if value["type"] != _SHA256_TYPE:
        return None
    if not isinstance(value.get("value"), str):
        raise refused("wrong-type", "the legalContext value is not a string")
    if not isinstance(value.get("legalContextUrl"), str):
        raise refused("wrong-type", "the legalContext has no legalContextUrl string")
    return read_hash_hex(value["value"]), value["legalContextUrl"]


def write_hash_bytes(h: bytes) -> bytes:
    """H as its raw 32 bytes."""
    require_hash(h)
    return bytes(h)


def read_hash_bytes(data: bytes) -> bytes:
    """H from its raw 32 bytes."""
    require_hash(data)
    return bytes(data)
