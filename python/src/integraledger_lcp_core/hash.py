import hashlib

from integraledger_lcp_core._refusal import refused

_HASH_LENGTH = 32


def require_hash(h: bytes) -> None:
    """Raises unless the value is exactly 32 bytes."""
    if not isinstance(h, bytes):
        raise refused("wrong-type", f"a hash is {_HASH_LENGTH} bytes; got {type(h).__name__}")
    if len(h) != _HASH_LENGTH:
        raise refused("wrong-length", f"a hash is {_HASH_LENGTH} bytes; got {len(h)} bytes")


def sha256(data: bytes) -> bytes:
    """The SHA-256 digest of the given bytes."""
    if not isinstance(data, bytes):
        raise refused("wrong-type", "SHA-256 is taken over bytes", TypeError)
    return hashlib.sha256(data).digest()


def hash_atr(atr: bytes) -> bytes:
    """H: the SHA-256 digest of exactly the given ATR bytes."""
    return sha256(atr)


def hashes_equal(a: bytes, b: bytes) -> bool:
    """Whether two hashes are the same H, compared byte for byte."""
    require_hash(a)
    require_hash(b)
    return a == b
