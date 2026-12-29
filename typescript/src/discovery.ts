import { readHashHex, writeHashHex } from "./forms.js";
import { canonicalJson, isPlainObject } from "./canonical-json.js";
import { readJson } from "./read-json.js";
import { refusal } from "./refusal.js";

/** How a dispute over the terms is resolved, as the discovery document says it. */
export interface DisputeResolution {
  method?: string;
  jurisdiction?: string;
  contact?: string;
  clauseId?: string;
  source?: string;
  catalog?: string;
}

/** Whom to reach about the terms, as the discovery document says it. */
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

type JsonObject = Record<string, unknown>;

/** Members by name, each with its type or, where it is an object, with its own members. */
interface Members {
  readonly [name: string]: "string" | "boolean" | Members;
}
/** The members of a type, so that the table below names each of them, and by the type that it has. */
type MembersOf<T> = {
  readonly [Name in keyof T]-?: NonNullable<T[Name]> extends string
    ? "string"
    : NonNullable<T[Name]> extends boolean
      ? "boolean"
      : MembersOf<NonNullable<T[Name]>>;
};
// `atrHash` is not among them: it is H's bytes in the members and hex in the JSON, and its own functions hold it.
const DOCUMENT: MembersOf<Omit<DiscoveryDocument, "atrHash">> = {
  terms: "string",
  termsFormat: "string",
  acceptanceRequired: "boolean",
  disputeResolution: {
    method: "string",
    jurisdiction: "string",
    contact: "string",
    clauseId: "string",
    source: "string",
    catalog: "string",
  },
  returns: "string",
  contact: { legal: "string", technical: "string" },
  api: "string",
};

/** An object's members, each that is known here held to its type and every other as it is. */
function membersOf(value: unknown, known: Members, path: string): JsonObject {
  if (!isPlainObject(value)) {
    throw refusal("wrong-type", `${path} is not an object`);
  }
  const members: [string, unknown][] = [];
  for (const [name, member] of Object.entries(value)) {
    const type = Object.hasOwn(known, name) ? known[name] : undefined;
    if (typeof type === "object") {
      members.push([name, membersOf(member, type, `${path}.${name}`)]);
      continue;
    }
    if (type !== undefined && typeof member !== type) {
      throw refusal("wrong-type", `${path}.${name} is not a ${type}`);
    }
    members.push([name, member]);
  }
  return Object.fromEntries(members);
}

function documentOf(value: unknown): JsonObject {
  const document = membersOf(value, DOCUMENT, "the discovery document");
  if (!Object.hasOwn(document, "terms")) {
    throw refusal("wrong-type", "the discovery document has no terms");
  }
  return document;
}

/**
 * The discovery document's JSON text, in canonical form, with `atrHash` written as lowercase hex. A member that is not
 * known here is written as it is given: the protocol lets the set grow (LCP §2.5). What `readJson` would refuse of the
 * text is refused here, so that a document that is written can be read.
 */
export function buildDiscoveryDocument(document: DiscoveryDocument): string {
  const members = documentOf(document);
  if (Object.hasOwn(members, "atrHash")) {
    members["atrHash"] = writeHashHex(members["atrHash"] as Uint8Array);
  }
  const text = canonicalJson(members);
  readJson(text);
  return text;
}

/**
 * The discovery document from its JSON text, or from the bytes of the file that holds it. A member that is not known
 * here is given as it was read, and is not interpreted. What `readJson` refuses is refused here.
 */
export function readDiscoveryDocument(json: string | Uint8Array): DiscoveryDocument & { atrHash?: Uint8Array<ArrayBuffer> } {
  const members = documentOf(readJson(json));
  if (Object.hasOwn(members, "atrHash")) {
    members["atrHash"] = readHashHex(members["atrHash"] as string);
  }
  return members as unknown as ReturnType<typeof readDiscoveryDocument>;
}
