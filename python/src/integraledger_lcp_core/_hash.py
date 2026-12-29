import hashlib

from integraledger_lcp_core._bytes import require_bytes
from integraledger_lcp_core._refusal import Refusal

_HASH_LENGTH = 32


def require_hash(h: bytes) -> None:
    """Raises unless the value is exactly 32 bytes."""
    require_bytes(h, "a hash is bytes")
    if len(h) != _HASH_LENGTH:
        raise Refusal("wrong-length", f"a hash is {_HASH_LENGTH} bytes; got {len(h)} bytes")


def hash_atr(atr: bytes) -> bytes:
    """H: the SHA-256 digest of exactly the given bytes, those of a file in any format."""
    require_bytes(atr, "H is taken over a file's bytes")
    return hashlib.sha256(atr).digest()


def hashes_equal(a: bytes, b: bytes) -> bool:
    """Whether two hashes are the same H, compared byte for byte."""
    require_hash(a)
    require_hash(b)
    return a == b
