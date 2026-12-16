import re

from integraledger_lcp_core._refusal import refused

_UUID_FORM = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
_ISSUED_FORM = re.compile(r"([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2}):([0-9]{2})Z")


def _days_in_month(year: int, month: int) -> int:
    if month == 2:
        leap = (year % 4 == 0 and year % 100 != 0) or year % 400 == 0
        return 29 if leap else 28
    return 30 if month in (4, 6, 9, 11) else 31


def _require_issued(issued: str) -> None:
    if not isinstance(issued, str):
        raise refused("wrong-type", "issued is not a string")
    match = _ISSUED_FORM.fullmatch(issued)
    if match is None:
        raise refused("bad-form", f"issued is not a UTC date-time of the form YYYY-MM-DDTHH:MM:SSZ: {issued!r}")
    year, month, day, hour, minute, second = (int(part) for part in match.groups())
    if not (1 <= month <= 12 and 1 <= day <= _days_in_month(year, month) and hour <= 23 and minute <= 59 and second <= 59):
        raise refused("bad-form", f"issued is not a real date-time: {issued}")


def assemble_atr(id: str, issued: str, content: bytes) -> bytes:
    """The ATR's exact bytes: the UTF-8 header "atr: 1\\nid: <id>\\nissued: <issued>\\n\\n" followed by the
    content bytes unchanged."""
    if not isinstance(id, str):
        raise refused("wrong-type", "id is not a string")
    if _UUID_FORM.fullmatch(id) is None:
        raise refused("bad-form", f"id is not a UUID in canonical lowercase form: {id!r}")
    _require_issued(issued)
    if not isinstance(content, bytes):
        raise refused("wrong-type", "content is not bytes", TypeError)
    return f"atr: 1\nid: {id}\nissued: {issued}\n\n".encode("utf-8") + content
