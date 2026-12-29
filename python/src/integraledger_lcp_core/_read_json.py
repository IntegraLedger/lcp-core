import math
import re
from decimal import Decimal
from typing import cast

from integraledger_lcp_core._bytes import require_bytes
from integraledger_lcp_core._canonical_json import SURROGATE
from integraledger_lcp_core._refusal import Refusal, RefusalWord, shown

_NUMBER = re.compile(r"-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?")
_NOUGHT = re.compile(r"-?0(?:\.0+)?(?:[eE][+-]?[0-9]+)?")
_WHOLE = re.compile(r"-?[0-9]+")
_PLAIN = re.compile(r'[^"\\\x00-\x1f]*')
_HEX4 = re.compile(r"[0-9a-fA-F]{4}")
_SPACE = re.compile(r"[ \t\n\r]*")
# What a string cannot hold: a surrogate that is not one of a pair, and what Unicode sets aside as no character.
_LAST_OF_EACH_PLANE = "".join(chr((plane << 16) + last) for plane in range(17) for last in (0xFFFE, 0xFFFF))
_UNFIT = re.compile(f"[\ud800-\udfff\ufdd0-\ufdef{_LAST_OF_EACH_PLANE}]")
_ESCAPES = {'"': '"', "\\": "\\", "/": "/", "b": "\b", "f": "\f", "n": "\n", "r": "\r", "t": "\t"}

_LARGEST_EXACT = 2**53 - 1
"""Every whole number up to this one has a double that is no other whole number's."""


def _kept(written: str, value: float) -> bool:
    """Whether a number is kept as it is written: the double it is read as, written again in its shortest form, is the
    same number. Nought is nought whatever power of ten is written after it."""
    if value == 0:
        return _NOUGHT.fullmatch(written) is not None
    return Decimal(written) == Decimal(repr(value))


class _Reader:
    def __init__(self, text: str) -> None:
        self.text = text
        self.at = 0

    def not_json(self, what: str) -> Refusal:
        return Refusal("not-json", f"the text is not JSON: {what} at {self.at}")

    def peek(self) -> str:
        """The character that is next after white space, or no text where the text ends. The place stays before it."""
        self.at = cast(re.Match[str], _SPACE.match(self.text, self.at)).end()
        return self.text[self.at : self.at + 1]

    def string(self) -> str:
        text = self.text
        self.at += 1
        parts: list[str] = []
        while True:
            plain = cast(re.Match[str], _PLAIN.match(text, self.at))
            parts.append(plain.group())
            self.at = plain.end()
            c = text[self.at : self.at + 1]
            if c == '"':
                read = self.fit("".join(parts))
                self.at += 1
                return read
            if c == "":
                raise self.not_json("a string that does not end")
            if c != "\\":
                raise self.not_json("a control character in a string")
            escape = text[self.at + 1 : self.at + 2]
            if escape == "u":
                digits = text[self.at + 2 : self.at + 6]
                if _HEX4.fullmatch(digits) is None:
                    raise self.not_json("a \\u escape without four hex digits")
                parts.append(chr(int(digits, 16)))
                self.at += 6
            elif escape in _ESCAPES:
                parts.append(_ESCAPES[escape])
                self.at += 2
            else:
                raise self.not_json("an escape JSON does not have")

    def fit(self, read: str) -> str:
        """The string, with each pair of escapes made the one character that it is, where it holds nothing unfit."""
        if SURROGATE.search(read) is not None:
            read = read.encode("utf-16-le", "surrogatepass").decode("utf-16-le", "surrogatepass")
        unfit = _UNFIT.search(read)
        if unfit is not None:
            word: RefusalWord = "noncharacter" if SURROGATE.match(unfit.group()) is None else "lone-surrogate"
            raise Refusal(word, f"the string that ends at {self.at} holds U+{ord(unfit.group()):04X}")
        return read

    def number(self) -> int | float:
        match = _NUMBER.match(self.text, self.at)
        if match is None:
            raise self.not_json("a number expected")
        literal = match.group()
        self.at = match.end()
        value = float(literal)
        if not math.isfinite(value):
            raise Refusal("inexact-number", f"the number {shown(literal)} is beyond the largest double")
        if not _kept(literal, value):
            raise Refusal("inexact-number", f"the number {shown(literal)} is not held as it is written")
        if value == 0 and literal.startswith("-"):
            raise Refusal("negative-zero", f"the number {shown(literal)} is a negative zero")
        if abs(value) <= _LARGEST_EXACT and _WHOLE.fullmatch(literal) is not None:
            return int(literal)
        return value

    def name(self, record: dict[str, object]) -> str:
        """The name of the object's next member, up to its value. Every member before it is in the object already."""
        if self.peek() != '"':
            raise self.not_json("a member name expected")
        read = self.string()
        if read in record:
            raise Refusal("duplicate-member", f"an object names the member {shown(read)!r} twice")
        if self.peek() != ":":
            raise self.not_json("a colon expected")
        self.at += 1
        return read

    def read(self) -> object:
        text = self.text
        # The lists and objects that are open, and for each object the name whose value is being read.
        opened: list[list[object] | dict[str, object]] = []
        names: list[str] = []
        while True:
            value: object
            c = self.peek()
            if c == "{":
                self.at += 1
                value = {}
                if self.peek() != "}":
                    names.append(self.name(value))
                    opened.append(value)
                    continue
                self.at += 1
            elif c == "[":
                self.at += 1
                value = []
                if self.peek() != "]":
                    opened.append(value)
                    continue
                self.at += 1
            elif c == '"':
                value = self.string()
            elif c == "-" or "0" <= c <= "9":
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
            while opened:
                held = opened[-1]
                if isinstance(held, list):
                    held.append(value)
                else:
                    held[names.pop()] = value
                c = self.peek()
                if c == ",":
                    self.at += 1
                    if isinstance(held, dict):
                        names.append(self.name(held))
                    break
                if c != ("]" if isinstance(held, list) else "}"):
                    raise self.not_json("a comma or the end of the container expected")
                self.at += 1
                value = opened.pop()
            else:
                if self.peek() != "":
                    raise self.not_json("text after the value")
                return value


def _text_of(data: bytes) -> str:
    """The text that a file's bytes are: UTF-8 and nothing else. A byte-order mark stays in it, to be refused as one."""
    require_bytes(data, "JSON is read from its text or from a file's bytes")
    try:
        return data.decode("utf-8")
    except UnicodeDecodeError as error:
        raise Refusal("not-json", "the bytes are not UTF-8, so they are not JSON text") from error


def read_json(json: str | bytes) -> object:
    """A JSON value (RFC 8259) from its text, or from the bytes of a file that holds it, which are read as UTF-8 and as
    nothing else. It refuses text that could be read two ways or could not be written again as it is: a byte-order mark
    before it, a number that is not kept as it is written, a negative zero, an object that names a member twice, names
    being compared after unescaping, and a lone surrogate or a noncharacter in a name or a string.

    A number is kept where the double it is read as, written again in its shortest form, is the same number. So a whole
    number whose double is written otherwise, a number with more digits than a double holds, one nearer to nought than a
    double reaches and one beyond the largest double are refused: such a number goes as a string.

    The text is first held to be whole Unicode text. It is then read once, from left to right, and refused at the first
    fault met; the characters of a string are looked at where it ends. Nesting of any depth is read without
    recursion."""
    text = json if isinstance(json, str) else _text_of(json)
    if SURROGATE.search(text) is not None:
        raise Refusal("lone-surrogate", "the JSON text is not whole Unicode text: it holds a surrogate itself")
    if text.startswith("\ufeff"):
        raise Refusal("byte-order-mark", "the JSON text begins with a byte-order mark")
    return _Reader(text).read()

