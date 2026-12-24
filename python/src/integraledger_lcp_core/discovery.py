from typing import Any, NotRequired, TypedDict, cast

from integraledger_lcp_core._refusal import refused
from integraledger_lcp_core.canonical_json import canonical_json
from integraledger_lcp_core.forms import read_hash_hex, write_hash_hex
from integraledger_lcp_core.json_text import read_json


class DisputeResolution(TypedDict, total=False):
    method: str
    jurisdiction: str
    contact: str
    clauseId: str
    source: str
    catalog: str


class Contact(TypedDict, total=False):
    legal: str
    technical: str


class DiscoveryDocument(TypedDict):
    """The seller's discovery document. `atrHash` is held as H's 32 bytes."""

    terms: str
    termsFormat: NotRequired[str]
    atrHash: NotRequired[bytes]
    acceptanceRequired: NotRequired[bool]
    disputeResolution: NotRequired[DisputeResolution]
    returns: NotRequired[str]
    contact: NotRequired[Contact]
    api: NotRequired[str]


_DISPUTE_RESOLUTION_MEMBERS = ("method", "jurisdiction", "contact", "clauseId", "source", "catalog")
_CONTACT_MEMBERS = ("legal", "technical")
_STRING_MEMBERS = ("termsFormat", "returns", "api")


def _require_object(value: object, path: str) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise refused("wrong-type", f"{path} is not an object")
    return value


def _require_string(value: object, path: str) -> str:
    if not isinstance(value, str):
        raise refused("wrong-type", f"{path} is not a string")
    return value


def _string_members(source: dict[str, Any], names: tuple[str, ...], path: str) -> dict[str, Any]:
    return {name: _require_string(source[name], f"{path}.{name}") for name in names if name in source}


def _known(document: dict[str, Any]) -> dict[str, Any]:
    """The known members of a discovery document in JSON form, each checked for its type; others are ignored."""
    out: dict[str, Any] = {"terms": _require_string(document.get("terms"), "terms")}
    out.update(_string_members(document, _STRING_MEMBERS, "$"))
    if "atrHash" in document:
        out["atrHash"] = _require_string(document["atrHash"], "atrHash")
    if "acceptanceRequired" in document:
        if not isinstance(document["acceptanceRequired"], bool):
            raise refused("wrong-type", "acceptanceRequired is not a boolean")
        out["acceptanceRequired"] = document["acceptanceRequired"]
    if "disputeResolution" in document:
        dispute = _require_object(document["disputeResolution"], "disputeResolution")
        out["disputeResolution"] = _string_members(dispute, _DISPUTE_RESOLUTION_MEMBERS, "disputeResolution")
    if "contact" in document:
        contact = _require_object(document["contact"], "contact")
        out["contact"] = _string_members(contact, _CONTACT_MEMBERS, "contact")
    return out


def build_discovery_document(document: DiscoveryDocument) -> str:
    """The discovery document's JSON text, in canonical form, with `atrHash` written as lowercase hex."""
    as_json = dict(_require_object(document, "the discovery document"))
    if "atrHash" in as_json:
        as_json["atrHash"] = write_hash_hex(as_json["atrHash"])
    return canonical_json(_known(as_json))


def read_discovery_document(text: str) -> DiscoveryDocument:
    """The discovery document from its JSON text. Members it does not know are ignored. Text that could be read two
    ways is refused, as `read_json` refuses it."""
    parsed = read_json(_require_string(text, "the discovery document"))
    document = _known(_require_object(parsed, "the discovery document"))
    if "atrHash" in document:
        document["atrHash"] = read_hash_hex(document["atrHash"])
    return cast(DiscoveryDocument, document)
