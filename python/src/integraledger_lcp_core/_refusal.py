from typing import Literal

RefusalCode = Literal[
    "wrong-type",
    "wrong-length",
    "bad-form",
    "no-json-form",
    "not-json",
    "inexact-number",
    "byte-order-mark",
    "duplicate-member",
]
"""The fixed words that name why an input is refused."""


class Refusal(ValueError):
    """What a refused input raises. `code` is the word that names why. The message explains it and is not fixed."""

    code: str


def refused(code: RefusalCode, message: str) -> Refusal:
    refusal = Refusal(message)
    refusal.code = code
    return refusal
