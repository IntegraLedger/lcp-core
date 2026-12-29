import hashlib
import json
import math
import re
from typing import Literal

from integraledger_lcp_core._refusal import Refusal, shown

SURROGATE = re.compile("[\ud800-\udfff]")

# Where a value sits: the place of what holds it, and the step from there. It is built into a path only when a refusal
# names it.
type _Place = tuple[_Place | None, str]

# What is still to be written: a text as it is, a value, or the end of a list or an object.
type _Work = tuple[Literal["text"], str] | tuple[Literal["leave"], int] | tuple[Literal["value"], object, _Place]


def _path(place: _Place | None) -> str:
    steps = []
    while place is not None:
        place, step = place
        steps.append(step)
    return shown("".join(reversed(steps)))


def _string(value: str, place: _Place, what: str) -> str:
    if SURROGATE.search(value) is not None:
        raise Refusal("no-json-form", f"{_path(place)}: {what} holds a surrogate")
    return json.dumps(value, ensure_ascii=False)


def _number(value: float) -> str:
    """A finite double in the form ECMAScript's Number.prototype.toString gives it."""
    if value == 0:
        return "0"
    if value < 0:
        return "-" + _number(-value)
    # By float's own writing: a class that is built on float may print itself in another way.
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


def _whole(value: int, place: _Place) -> str:
    try:
        double = float(value)
    except OverflowError:
        double = math.inf
    if double != value:
        raise Refusal("inexact-number", f"{_path(place)}: no double is this whole number")
    return _number(double)


def _key_order(key: str) -> bytes:
    """What a name is sorted by: its UTF-16 code units, as RFC 8785 asks, where Python sorts text by code points. A
    surrogate passes here and is refused where the name is written."""
    return key.encode("utf-16-be", "surrogatepass")


def canonical_json(value: object) -> str:
    """The JSON Canonicalization Scheme (RFC 8785) text of a JSON value. A lone surrogate has no such text and is
    refused. A negative zero is written as `0`, and a noncharacter as it is, as that scheme writes them. It is written
    without recursion: a value of any depth is written or refused the same way. A value that contains itself has no
    JSON form."""
    out: list[str] = []
    # What is being written, each by its identity. Each is held here, so that no other value takes its identity meanwhile.
    open_values: dict[int, object] = {}
    work: list[_Work] = [("value", value, (None, "$"))]
    while work:
        item = work.pop()
        if item[0] == "text":
            out.append(item[1])
            continue
        if item[0] == "leave":
            del open_values[item[1]]
            continue
        _, value, place = item
        if value is None:
            out.append("null")
        elif isinstance(value, bool):
            out.append("true" if value else "false")
        elif isinstance(value, int):
            out.append(_whole(value, place))
        elif isinstance(value, float):
            if not math.isfinite(value):
                raise Refusal("no-json-form", f"{_path(place)}: {float.__repr__(value)} has no JSON form")
            out.append(_number(value))
        elif isinstance(value, str):
            out.append(_string(value, place, "the string"))
        elif isinstance(value, (list, dict)):
            if id(value) in open_values:
                raise Refusal("no-json-form", f"{_path(place)}: the value contains itself")
            open_values[id(value)] = value
            if isinstance(value, list):
                items: list[_Work] = [("text", "[")]
                for i, element in enumerate(value):
                    if i:
                        items.append(("text", ","))
                    items.append(("value", element, (place, f"[{i}]")))
                items += [("text", "]"), ("leave", id(value))]
            else:
                if not all(isinstance(key, str) for key in value):
                    raise Refusal("no-json-form", f"{_path(place)}: a member name is not a string")
                items = [("text", "{")]
                for i, key in enumerate(sorted(value, key=_key_order)):
                    if i:
                        items.append(("text", ","))
                    items.append(("text", _string(key, place, "a member name") + ":"))
                    items.append(("value", value[key], (place, f".{key}")))
                items += [("text", "}"), ("leave", id(value))]
            work.extend(reversed(items))
        else:
            raise Refusal("no-json-form", f"{_path(place)}: a value of the type {type(value).__name__} has no JSON form")
    return "".join(out)


def canonical_json_digest(value: object) -> bytes:
    """The SHA-256 digest of the UTF-8 bytes of a JSON value's canonical text."""
    return hashlib.sha256(canonical_json(value).encode("utf-8")).digest()
