import { readHashHex, writeHashHex } from "./forms.js";
import { canonicalJson } from "./json.js";
import { readJson } from "./read-json.js";
import { refused } from "./refusal.js";

export interface DisputeResolution {
  method?: string;
  jurisdiction?: string;
  contact?: string;
  clauseId?: string;
  source?: string;
  catalog?: string;
}

export interface Contact {
  legal?: string;
  technical?: string;
}

/** The seller's discovery document. `atrHash` is held as H's 32 bytes. */
export interface DiscoveryDocument {
  terms: string;
  termsFormat?: string;
  atrHash?: Uint8Array;
  acceptanceRequired?: boolean;
  disputeResolution?: DisputeResolution;
  returns?: string;
  contact?: Contact;
  api?: string;
}

const DISPUTE_RESOLUTION_MEMBERS = ["method", "jurisdiction", "contact", "clauseId", "source", "catalog"] as const;
const CONTACT_MEMBERS = ["legal", "technical"] as const;
const STRING_MEMBERS = ["termsFormat", "returns", "api"] as const;

type JsonObject = Record<string, unknown>;

function requireObject(value: unknown, path: string): JsonObject {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw refused("wrong-type", `${path} is not an object`);
  }
  return value as JsonObject;
}

function requireString(value: unknown, path: string): string {
  if (typeof value !== "string") {
    throw refused("wrong-type", `${path} is not a string`);
  }
  return value;
}

function stringMembers<K extends string>(source: JsonObject, names: readonly K[], path: string): Partial<Record<K, string>> {
  const out: Partial<Record<K, string>> = {};
  for (const name of names) {
    if (source[name] !== undefined) {
      out[name] = requireString(source[name], `${path}.${name}`);
    }
  }
  return out;
}

/** The known members of a discovery document in JSON form, each checked for its type; others are ignored. */
function known(json: JsonObject): JsonObject {
  const out: JsonObject = { terms: requireString(json["terms"], "terms") };
  Object.assign(out, stringMembers(json, STRING_MEMBERS, "$"));
  if (json["atrHash"] !== undefined) {
    out["atrHash"] = requireString(json["atrHash"], "atrHash");
  }
  if (json["acceptanceRequired"] !== undefined) {
    if (typeof json["acceptanceRequired"] !== "boolean") {
      throw refused("wrong-type", "acceptanceRequired is not a boolean");
    }
    out["acceptanceRequired"] = json["acceptanceRequired"];
  }
  if (json["disputeResolution"] !== undefined) {
    const dispute = requireObject(json["disputeResolution"], "disputeResolution");
    out["disputeResolution"] = stringMembers(dispute, DISPUTE_RESOLUTION_MEMBERS, "disputeResolution");
  }
  if (json["contact"] !== undefined) {
    const contact = requireObject(json["contact"], "contact");
    out["contact"] = stringMembers(contact, CONTACT_MEMBERS, "contact");
  }
  return out;
}

/** The discovery document's JSON text, in canonical form, with `atrHash` written as lowercase hex. */
export function buildDiscoveryDocument(document: DiscoveryDocument): string {
  const json: JsonObject = { ...requireObject(document, "the discovery document") };
  if (document.atrHash !== undefined) {
    json["atrHash"] = writeHashHex(document.atrHash);
  }
  return canonicalJson(known(json));
}

/**
 * The discovery document from its JSON text. Members it does not know are ignored. Text that could be read two ways is
 * refused, as `readJson` refuses it.
 */
export function readDiscoveryDocument(text: string): DiscoveryDocument & { atrHash?: Uint8Array<ArrayBuffer> } {
  const json = known(requireObject(readJson(requireString(text, "the discovery document")), "the discovery document"));
  const document = { ...json } as JsonObject;
  if (json["atrHash"] !== undefined) {
    document["atrHash"] = readHashHex(json["atrHash"] as string);
  }
  return document as unknown as ReturnType<typeof readDiscoveryDocument>;
}
