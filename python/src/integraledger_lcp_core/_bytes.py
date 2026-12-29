from integraledger_lcp_core._refusal import Refusal


def require_bytes(value: object, what: str) -> None:
    """Raises unless the value is bytes."""
    if not isinstance(value, bytes):
        raise Refusal("wrong-type", f"{what}: a value of the type {type(value).__name__} is given")
