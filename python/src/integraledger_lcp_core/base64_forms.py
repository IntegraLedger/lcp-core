import base64
import binascii

from integraledger_lcp_core._refusal import refused


def encode_base64(data: bytes) -> str:
    """Standard base64 (RFC 4648 section 4), with padding."""
    if not isinstance(data, bytes):
        raise refused("wrong-type", "base64 encodes bytes", TypeError)
    return base64.b64encode(data).decode("ascii")


def decode_base64(text: str) -> bytes:
    """Bytes from standard base64 with padding. Any other spelling of the same bytes is refused."""
    if not isinstance(text, str):
        raise refused("wrong-type", "standard base64 decodes a string")
    try:
        data = base64.b64decode(text, validate=True) if text.isascii() else None
    except binascii.Error as error:
        raise refused("bad-form", "not standard base64 in its canonical form") from error
    if data is None or encode_base64(data) != text:
        raise refused("bad-form", "not standard base64 in its canonical form")
    return data


def encode_base64url(data: bytes) -> str:
    """URL-safe base64 (RFC 4648 section 5), without padding."""
    if not isinstance(data, bytes):
        raise refused("wrong-type", "base64 encodes bytes", TypeError)
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")


def decode_base64url(text: str) -> bytes:
    """Bytes from URL-safe base64 without padding. Any other spelling of the same bytes is refused."""
    if not isinstance(text, str):
        raise refused("wrong-type", "URL-safe base64 decodes a string")
    if not text.isascii() or "=" in text:
        raise refused("bad-form", "not URL-safe base64 in its canonical form")
    try:
        data = base64.b64decode(text + "=" * (-len(text) % 4), altchars=b"-_", validate=True)
    except binascii.Error as error:
        raise refused("bad-form", "not URL-safe base64 in its canonical form") from error
    if encode_base64url(data) != text:
        raise refused("bad-form", "not URL-safe base64 in its canonical form")
    return data
