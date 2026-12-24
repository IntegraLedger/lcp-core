import math
from typing import Any

from integraledger_lcp_core._refusal import refused
from integraledger_lcp_core.hash import sha256

_SHORT_ESCAPES = {'"': '\\"', "\\": "\\\\", "\b": "\\b", "\f": "\\f", "\n": "\\n", "\r": "\\r", "\t": "\\t"}


def _string(value: str, path: str) -> str:
    out = ['"']
    for ch in value:
        code = ord(ch)
        if 0xD800 <= code <= 0xDFFF:
            raise refused("no-json-form", f"{path}: the string holds a lone surrogate")
        if ch in _SHORT_ESCAPES:
            out.append(_SHORT_ESCAPES[ch])
        elif code < 0x20:
            out.append(f"\\u{code:04x}")
        else:
            out.append(ch)
    out.append('"')
    return "".join(out)


def _number(value: float, path: str) -> str:
    """A double in the form ECMAScript's Number.prototype.toString gives it."""
    if not math.isfinite(value):
        raise refused("no-json-form", f"{path}: {value} has no JSON form")
    if value == 0:
        return "0"
    if value < 0:
        return "-" + _number(-value, path)
    mantissa, _, exponent = float.__repr__(value).partition("e")
    whole, _, fraction = mantissa.partition(".")
    digits = whole + fraction
    point = len(whole) + (int(exponent) if exponent else 0)
    stripped = digits.lstrip("0")
    point -= len(digits) - len(stripped)
    s = stripped.rstrip("0")
    k, n = len(s), point
    if k <= n <= 21:
        return s + "0" * (n - k)
    if 0 < n <= 21:
        return s[:n] + "." + s[n:]
    if -6 < n <= 0:
        return "0." + "0" * (-n) + s
    e = n - 1
    sign = "+" if e > 0 else "-"
    return (s if k == 1 else s[0] + "." + s[1:]) + "e" + sign + str(abs(e))


def _path(place: tuple[Any, ...]) -> str:
    steps = []
    while place is not None:
        place, step = place
        steps.append(step)
    return "".join(reversed(steps))


def _key_order(key: str) -> bytes:
    return key.encode("utf-16-be", "surrogatepass")


def _serialize(root: object) -> str:
    """The canonical text, written without recursion: a value of any depth is written or refused the same way. A
    value that contains itself has no JSON form."""
    out: list[str] = []
    open_ids: set[int] = set()
    work: list[tuple[Any, ...]] = [("value", root, (None, "$"))]
    while work:
        item = work.pop()
        kind = item[0]
        if kind == "text":
            out.append(item[1])
            continue
        if kind == "leave":
            open_ids.discard(item[1])
            continue
        if kind == "member":
            _, record, key, place = item
            out.append(_string(key, "") + ":")
            work.append(("value", record[key], (place, f".{key}")))
            continue
        _, value, place = item
        if value is None:
            out.append("null")
        elif isinstance(value, bool):
            out.append("true" if value else "false")
        elif isinstance(value, int):
            try:
                as_double = float(value)
            except OverflowError:
                raise refused("inexact-number", f"{_path(place)}: no double is this whole number") from None
            if int(as_double) != value:
                raise refused("inexact-number", f"{_path(place)}: no double is this whole number")
            out.append(_number(as_double, ""))
        elif isinstance(value, float):
            out.append(_number(value, _path(place)) if not math.isfinite(value) else _number(value, ""))
        elif isinstance(value, str):
            out.append(_string(value, _path(place)) if _has_surrogate(value) else _string(value, ""))
        elif isinstance(value, (list, dict)):
            if id(value) in open_ids:
                raise refused("no-json-form", f"{_path(place)}: the value contains itself")
            open_ids.add(id(value))
            if isinstance(value, list):
                items: list[tuple[Any, ...]] = [("text", "[")]
                for i, element in enumerate(value):
                    if i:
                        items.append(("text", ","))
                    items.append(("value", element, (place, f"[{i}]")))
                items += [("text", "]"), ("leave", id(value))]
            else:
                for key in value:
                    if not isinstance(key, str):
                        raise refused("no-json-form", f"{_path(place)}: a member name is not a string")
                    if _has_surrogate(key):
                        _string(key, _path(place))
                items = [("text", "{")]
                for i, key in enumerate(sorted(value, key=_key_order)):
                    if i:
                        items.append(("text", ","))
                    items.append(("member", value, key, place))
                items += [("text", "}"), ("leave", id(value))]
            work.extend(reversed(items))
        else:
            raise refused("no-json-form", f"{_path(place)}: a {type(value).__name__} has no JSON form")
    return "".join(out)


def _has_surrogate(value: str) -> bool:
    return any(0xD800 <= ord(ch) <= 0xDFFF for ch in value)


def canonical_json(value: object) -> str:
    """The JSON Canonicalization Scheme (RFC 8785) text of a JSON value."""
    return _serialize(value)


def canonical_json_digest(value: object) -> bytes:
    """The SHA-256 digest of the UTF-8 bytes of a JSON value's canonical text."""
    return sha256(canonical_json(value).encode("utf-8"))
