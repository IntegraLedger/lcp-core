import json
import math
import re
from typing import Any, cast

from integraledger_lcp_core._refusal import refused

_NUMBER = re.compile(r"-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?")
_WHOLE = re.compile(r"-?(?:0|[1-9][0-9]*)")
_PLAIN = re.compile(r'[^"\\\x00-\x1f]*')
_HEX4 = re.compile(r"[0-9a-fA-F]{4}")
_LARGEST_EXACT = 2**53 - 1
_ESCAPES = {'"': '"', "\\": "\\", "/": "/", "b": "\b", "f": "\f", "n": "\n", "r": "\r", "t": "\t"}
_SPACE = " \t\n\r"


def _units(name: str) -> bytes:
    """A member name as UTF-16 code units, the form in which names are compared."""
    return name.encode("utf-16-le", "surrogatepass")


class _Reader:
    def __init__(self, text: str) -> None:
        self.text = text
        self.end = len(text)
        self.at = 0

    def not_json(self, what: str) -> Exception:
        return refused("not-json", f"the text is not JSON: {what} at {self.at}")

    def space(self) -> None:
        while self.at < self.end and self.text[self.at] in _SPACE:
            self.at += 1

    def string(self) -> str:
        text = self.text
        self.at += 1
        out: list[str] = []
        while True:
            run = cast(re.Match[str], _PLAIN.match(text, self.at))  # it takes no characters too
            out.append(run.group())
            self.at = run.end()
            if self.at >= self.end:
                raise self.not_json("a string that does not end")
            c = text[self.at]
            if c == '"':
                self.at += 1
                return self._join(out)
            if c != "\\":
                raise self.not_json("a control character in a string")
            e = text[self.at + 1] if self.at + 1 < self.end else ""
            if e == "u":
                digits = text[self.at + 2 : self.at + 6]
                if _HEX4.fullmatch(digits) is None:
                    raise self.not_json("a \\u escape without four hex digits")
                out.append(chr(int(digits, 16)))
                self.at += 6
            elif e in _ESCAPES:
                out.append(_ESCAPES[e])
                self.at += 2
            else:
                raise self.not_json("an escape JSON does not have")

    @staticmethod
    def _join(parts: list[str]) -> str:
        """The string, with each surrogate pair written as two escapes made one character, as JSON means it."""
        joined = "".join(parts)
        if not any(0xD800 <= ord(ch) <= 0xDFFF for ch in joined):
            return joined
        return joined.encode("utf-16-le", "surrogatepass").decode("utf-16-le", "surrogatepass")

    def number(self) -> int | float:
        match = _NUMBER.match(self.text, self.at)
        if match is None:
            raise self.not_json("a number expected")
        literal = match.group()
        self.at = match.end()
        if _WHOLE.fullmatch(literal) is not None:
            digits = literal.removeprefix("-")
            if len(digits) > 16 or int(digits) > _LARGEST_EXACT:
                raise refused("inexact-number", f"the whole number {literal[:40]} is too large to be held exactly")
            return int(literal)
        value = float(literal)
        if not math.isfinite(value):
            raise refused("inexact-number", f"the number {literal[:40]} is beyond the largest double")
        return value

    def name(self, names: set[bytes]) -> str:
        if self.text[self.at : self.at + 1] != '"':
            raise self.not_json("a member name expected")
        read = self.string()
        if _units(read) in names:
            raise refused("duplicate-member", f"an object names the member {json.dumps(read)} twice")
        names.add(_units(read))
        self.space()
        if self.text[self.at : self.at + 1] != ":":
            raise self.not_json("a colon expected")
        self.at += 1
        return read

    def read(self) -> object:
        text = self.text
        stack: list[list[Any]] = []
        while True:
            self.space()
            c = text[self.at : self.at + 1]
            if c == "{":
                self.at += 1
                self.space()
                if text[self.at : self.at + 1] == "}":
                    self.at += 1
                    value: object = {}
                else:
                    frame: list[Any] = [{}, set(), ""]
                    frame[2] = self.name(frame[1])
                    stack.append(frame)
                    continue
            elif c == "[":
                self.at += 1
                self.space()
                if text[self.at : self.at + 1] == "]":
                    self.at += 1
                    value = []
                else:
                    stack.append([[]])
                    continue
            elif c == '"':
                value = self.string()
            elif c == "-" or "0" <= c <= "9" and c != "":
                value = self.number()
            elif text.startswith("true", self.at):
                self.at += 4
                value = True
            elif text.startswith("false", self.at):
                self.at += 5
                value = False
            elif text.startswith("null", self.at):
                self.at += 4
                value = None
            else:
                raise self.not_json("a value expected")
            while True:
                if not stack:
                    self.space()
                    if self.at != self.end:
                        raise self.not_json("text after the value")
                    return value
                top = stack[-1]
                is_array = len(top) == 1
                if is_array:
                    top[0].append(value)
                else:
                    top[0][top[2]] = value
                self.space()
                if text[self.at : self.at + 1] == ",":
                    self.at += 1
                    if not is_array:
                        self.space()
                        top[2] = self.name(top[1])
                    break
                if text[self.at : self.at + 1] != ("]" if is_array else "}"):
                    raise self.not_json("a comma or the end of the container expected")
                self.at += 1
                stack.pop()
                value = top[0]


def read_json(text: str) -> object:
    """A JSON value (RFC 8259) from its text, refusing text that could be read two ways: a byte-order mark before it,
    a number literal whose value a double does not hold (a whole number beyond 2^53 - 1 in magnitude, or any number
    beyond the largest double), and an object that names a member twice, names being compared after unescaping.

    The text is read once, from left to right, and refused at the first fault met. Nesting of any depth is read
    without recursion."""
    if not isinstance(text, str):
        raise refused("wrong-type", "JSON text is a string")
    if text.startswith("\ufeff"):
        raise refused("byte-order-mark", "the JSON text begins with a byte-order mark")
    return _Reader(text).read()
