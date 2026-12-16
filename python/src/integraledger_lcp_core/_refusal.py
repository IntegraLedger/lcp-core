REFUSAL_CODES = (
    "wrong-type",
    "wrong-length",
    "bad-form",
    "no-json-form",
    "not-json",
    "inexact-number",
    "byte-order-mark",
    "duplicate-member",
)
"""The fixed words that name why an input is refused. Each refusal carries one of them as its `code`."""


def refused(code: str, message: str, kind: type[Exception] = ValueError) -> Exception:
    """An error whose `code` names the refusal. The message explains it and is not fixed."""
    if code not in REFUSAL_CODES:
        raise AssertionError(f"no refusal code {code}")
    error = kind(message)
    error.code = code  # type: ignore[attr-defined]
    return error
