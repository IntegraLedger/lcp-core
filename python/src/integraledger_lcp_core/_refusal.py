from typing import Literal

RefusalWord = Literal[
    "wrong-type",
    "wrong-length",
    "bad-form",
    "not-json",
    "byte-order-mark",
    "duplicate-member",
    "lone-surrogate",
    "noncharacter",
    "inexact-number",
    "negative-zero",
    "no-json-form",
]
"""The words by which this package refuses. What each means is in `refusals.json`, which the package ships."""

_MOST_SHOWN = 40


class Refusal(ValueError):
    """What is raised where an input is refused. `code` is the word that says why, one of `RefusalWord`. The message
    explains it and is not fixed."""

    def __init__(self, code: RefusalWord, message: str) -> None:
        # Both are given on, since a copy of an error, or one that comes from another process, is made from them.
        super().__init__(code, message)
        self.code: RefusalWord = code
        self.message = message

    def __str__(self) -> str:
        return self.message


def shown(text: str) -> str:
    """What a message shows of an input: no more than its first 40 characters."""
    return text if len(text) <= _MOST_SHOWN else f"{text[:_MOST_SHOWN]}…"
