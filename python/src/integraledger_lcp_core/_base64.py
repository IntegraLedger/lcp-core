import base64
import binascii
import re
from collections.abc import Callable

from integraledger_lcp_core._bytes import require_bytes
from integraledger_lcp_core._refusal import Refusal

_STANDARD = re.compile(r"[A-Za-z0-9+/]*={0,2}")
_URL_SAFE = re.compile(r"[A-Za-z0-9_-]*")


def _decode(
    text: str, name: str, form: re.Pattern[str], decode: Callable[[str], bytes], encode: Callable[[bytes], str]
) -> bytes:
    """Bytes have one text in each form, the one that writing them gives. So a text of the form's own characters is
    read loosely, and refused where it is not the text that its bytes are written as."""
    if not isinstance(text, str):
        raise Refusal("wrong-type", f"{name} is read from a string")
    if form.fullmatch(text) is not None:
        try:
            data = decode(text)
        except binascii.Error:
            pass
        else:
            if encode(data) == text:
                return data
    raise Refusal("bad-form", f"not {name} in its canonical form")


def encode_base64(data: bytes) -> str:
    """Standard base64 (RFC 4648 section 4), with padding."""
    require_bytes(data, "standard base64 is written from bytes")
    return base64.b64encode(data).decode("ascii")


def decode_base64(text: str) -> bytes:
    """Bytes from standard base64 with padding. Any other spelling of the same bytes is refused."""
    return _decode(text, "standard base64", _STANDARD, base64.b64decode, encode_base64)


def encode_base64_url(data: bytes) -> str:
    """URL-safe base64 (RFC 4648 section 5), without padding."""
    require_bytes(data, "URL-safe base64 is written from bytes")
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")


def decode_base64_url(text: str) -> bytes:
    """Bytes from URL-safe base64 without padding. Any other spelling of the same bytes is refused."""
    return _decode(text, "URL-safe base64", _URL_SAFE, lambda text: base64.urlsafe_b64decode(text + "=="), encode_base64_url)
