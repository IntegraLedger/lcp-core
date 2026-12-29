from typing import NotRequired, TypedDict, cast

from integraledger_lcp_core._canonical_json import canonical_json
from integraledger_lcp_core._forms import read_hash_hex, write_hash_hex
from integraledger_lcp_core._read_json import read_json
from integraledger_lcp_core._refusal import Refusal


class DisputeResolution(TypedDict, total=False):
    """How a dispute over the terms is resolved, as the discovery document says it."""

    method: str
    jurisdiction: str
    contact: str
    clauseId: str
    source: str
    catalog: str


class Contact(TypedDict, total=False):
    """Whom to reach about the terms, as the discovery document says it."""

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


# The members of the document's JSON, each with its type or, where it is an object, with its own members. `atrHash` is
# not among them: it is H's bytes in the members and hex in the JSON, and its own functions hold it.
type _Members = dict[str, type[str] | type[bool] | _Members]
_DOCUMENT: _Members = {
    "terms": str,
    "termsFormat": str,
    "acceptanceRequired": bool,
    "disputeResolution": {
        "method": str,
        "jurisdiction": str,
        "contact": str,
        "clauseId": str,
        "source": str,
        "catalog": str,
    },
    "returns": str,
    "contact": {"legal": str, "technical": str},
    "api": str,
}


def _members_of(value: object, known: _Members, path: str) -> dict[str, object]:
    """An object's members, each that is known here held to its type and every other as it is."""
    if not isinstance(value, dict):
        raise Refusal("wrong-type", f"{path} is not an object")
    members: dict[str, object] = {}
    for name, member in value.items():
        kind = known.get(name)
        if isinstance(kind, dict):
            member = _members_of(member, kind, f"{path}.{name}")
        elif kind is not None and not isinstance(member, kind):
            raise Refusal("wrong-type", f"{path}.{name} is not a {kind.__name__}")
        members[name] = member
    return members


def _document_of(value: object) -> dict[str, object]:
    document = _members_of(value, _DOCUMENT, "the discovery document")
    if "terms" not in document:
        raise Refusal("wrong-type", "the discovery document has no terms")
    return document


def build_discovery_document(document: DiscoveryDocument) -> str:
    """The discovery document's JSON text, in canonical form, with `atrHash` written as lowercase hex. A member that is
    not known here is written as it is given: the protocol lets the set grow (LCP §2.5). What `read_json` would refuse
    of the text is refused here, so that a document that is written can be read."""
    members = _document_of(document)
    if "atrHash" in members:
        members["atrHash"] = write_hash_hex(cast(bytes, members["atrHash"]))
    text = canonical_json(members)
    read_json(text)
    return text


def read_discovery_document(json: str | bytes) -> DiscoveryDocument:
    """The discovery document from its JSON text, or from the bytes of the file that holds it. A member that is not
    known here is given as it was read, and is not interpreted. What `read_json` refuses is refused here."""
    document = _document_of(read_json(json))
    if "atrHash" in document:
        document["atrHash"] = read_hash_hex(cast(str, document["atrHash"]))
    return cast(DiscoveryDocument, document)
